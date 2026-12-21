/* ==========================================================================
   Animation « génie » des fenêtres.

   Porté du module Windhawk « MacOS Minimize Animation » d'Abdullah Masood :
   la fenêtre s'étire vers le bas jusqu'à son bouton de la barre inférieure,
   puis s'y effondre en se pinçant ; la restauration joue exactement l'inverse.

   Le module d'origine est un crochet C++ (DWM, Direct2D, fenêtres fantômes)
   qui n'a aucun équivalent dans un navigateur. On en reprend donc la
   géométrie — la courbe du « lampadaire » de CalculateLampVertexMacOS, la
   découpe 0,3 / 0,7 du temps, le fondu des derniers 18 % et le réglage de
   durée (450 ms par défaut, borné entre 50 et 2000 ms) — et on la trace avec
   les transformations CSS et l'API Web Animations, sur l'élément `.win`
   lui-même : aucune image intermédiaire à capturer.
   ========================================================================== */

/* Bornes du module d'origine (duration_ms : 50 … 2000). On reste sous la
   seconde pour ne jamais retarder l'action de l'utilisateur. */
export const GENIE_RANGE = { min: 150, max: 1200, step: 50, default: 450 };

/* Part du temps passée à descendre vers la cible (`split` du module). */
const SPLIT = 0.3;
/* Nombre d'images-clés : assez pour que la courbe soit lisse, assez peu pour
   ne pas saturer le fil de composition. */
const STEPS = 18;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - (1 - t) * (1 - t);
/* Nombre arrondi : un transform court se compare mieux image par image. */
const num = (v, d = 3) => Number(v.toFixed(d));

export function genieDuration(prefs) {
  const ms = Number(prefs && prefs.genieMs);
  const value = Number.isFinite(ms) && ms > 0 ? ms : GENIE_RANGE.default;
  return clamp(value, GENIE_RANGE.min, GENIE_RANGE.max);
}

/* Les animations ne se jouent que si l'utilisateur les a gardées, si le système
   ne réclame pas moins de mouvement, et si le navigateur sait animer. */
export function animationsAllowed(prefs) {
  if (typeof window === 'undefined' || typeof Element === 'undefined') return false;
  if (prefs && prefs.animations === false) return false;
  try {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return false;
    }
  } catch {
    /* pas de media queries : on continue */
  }
  return typeof Element.prototype.animate === 'function';
}

/* `genie` = réduction/restauration, `genieClose` = fermeture (optionnelle,
   comme le réglage « close animation » du module). */
export const minimizeAllowed = (prefs) => !!prefs && prefs.genie !== false && animationsAllowed(prefs);
export const closeAllowed = (prefs) => !!prefs && prefs.genieClose !== false && animationsAllowed(prefs);

const toRect = (r) =>
  r ? { x: r.x, y: r.y, w: r.width, h: r.height } : { x: 0, y: 0, w: 0, h: 0 };

export const elementRect = (el) => toRect(el.getBoundingClientRect());

export const windowElement = (id) =>
  typeof document === 'undefined' ? null : document.querySelector(`.win[data-win-id="${id}"]`);

/* La cible d'une réduction : le bouton de la fenêtre dans la barre inférieure
   (l'équivalent du bouton de la barre des tâches que le module localise par
   UI Automation) ; à défaut, le centre de la barre. */
export function dockRect(id) {
  const vw = typeof window === 'undefined' ? 1280 : window.innerWidth;
  const vh = typeof window === 'undefined' ? 720 : window.innerHeight;
  if (typeof document === 'undefined') return { x: vw / 2 - 18, y: vh - 40, w: 36, h: 28 };
  const task = document.querySelector(`.task[data-win-id="${id}"]`);
  if (task) return toRect(task.getBoundingClientRect());
  const bar = document.querySelector('.panel.bottom');
  if (bar) {
    const r = toRect(bar.getBoundingClientRect());
    return { x: r.x + r.w / 2 - 18, y: r.y + 6, w: 36, h: 28 };
  }
  return { x: vw / 2 - 18, y: vh - 40, w: 36, h: 28 };
}

/* Fermeture : un bord de l'écran, au choix (réglage « close direction » du
   module, « up » par défaut). */
export function edgeRect(dir) {
  const vw = typeof window === 'undefined' ? 1280 : window.innerWidth;
  const vh = typeof window === 'undefined' ? 720 : window.innerHeight;
  const w = 36;
  const h = 28;
  if (dir === 'down') return { x: vw / 2 - w / 2, y: vh - h, w, h };
  if (dir === 'left') return { x: 0, y: vh / 2 - h / 2, w, h };
  if (dir === 'right') return { x: vw - w, y: vh / 2 - h / 2, w, h };
  return { x: vw / 2 - w / 2, y: 0, w, h };
}

/* --------------------------------------------------------------------------
   Géométrie d'une image : où se trouve la fenêtre à l'instant p (0 → 1).

   Phase 1 (0 → 0,3) : le haut ne bouge pas, le bas descend jusqu'à la cible et
                       la largeur se pince légèrement.
   Phase 2 (0,3 → 1) : le haut la suit, la boîte se réduit à la taille de la
                       cible, avec le balancement latéral du « lampadaire ».
   -------------------------------------------------------------------------- */
export function genieBox(from, to, p) {
  const k = Math.min(1, p / SPLIT);
  const j = p <= SPLIT ? 0 : (p - SPLIT) / (1 - SPLIT);
  const ke = easeOut(k);
  const je = smooth(j);

  const fromBottom = from.y + from.h;
  const bottomNow = lerp(fromBottom, to.y + to.h, ke);
  const topNow = lerp(from.y, to.y, je);
  const hNow = Math.max(1, bottomNow - topNow);
  const wNow = Math.max(1, lerp(lerp(from.w, from.w * 0.86, ke), to.w, je));

  const fromCx = from.x + from.w / 2;
  const toCx = to.x + to.w / 2;
  /* Le balancement du module : amplitude liée à la distance à parcourir. */
  const sway = Math.sin(p * Math.PI) * ((fromCx - toCx) / 14) * ke;
  const cxNow = lerp(fromCx, toCx, je) + sway;

  return { x: cxNow - wNow / 2, y: topNow, w: wNow, h: hNow };
}

/* Silhouette en entonnoir : les coins du haut gardent la largeur de la
   fenêtre, les bords se resserrent jusqu'au col de la cible. */
function genieClip(from, to, p, box) {
  const blend = smooth(Math.min(1, p / 0.6));
  const neck = clamp(to.w / Math.max(1, box.w), 0.05, 0.62);
  const center = clamp((to.x + to.w / 2 - box.x) / Math.max(1, box.w), 0.08, 0.92);
  const left = lerp(0, center - neck / 2, blend);
  const right = lerp(1, center + neck / 2, blend);

  const pts = [];
  const SEG = 6;
  for (let s = 0; s <= SEG; s++) {
    const t = s / SEG;
    pts.push(`${num(lerp(0, left * 100, Math.pow(t, 1.9)), 2)}% ${num(t * 100, 2)}%`);
  }
  for (let s = 0; s <= SEG; s++) {
    const t = 1 - s / SEG;
    pts.push(`${num(lerp(100, right * 100, Math.pow(t, 1.9)), 2)}% ${num(t * 100, 2)}%`);
  }
  return `polygon(${pts.join(', ')})`;
}

/* Images-clés de la réduction : de la fenêtre entière (p = 0) à la cible
   écrasée (p = 1). */
export function genieFrames(from, to, steps = STEPS) {
  const frames = [];
  for (let i = 0; i <= steps; i++) {
    const p = num(i / steps, 4);
    const box = genieBox(from, to, p);
    /* Les 18 % finaux s'éteignent : la fenêtre n'est plus qu'un reflet dans
       son bouton (bande de fondu du moteur « classique »). */
    const opacity = p > 0.82 ? num(Math.max(0, (1 - p) / 0.18), 3) : 1;
    frames.push({
      offset: p,
      /* origine en haut à gauche : la boîte calculée est en coordonnées écran */
      transformOrigin: '0 0',
      transform:
        `translate3d(${num(box.x - from.x)}px, ${num(box.y - from.y)}px, 0) ` +
        `scale(${num(box.w / Math.max(1, from.w), 5)}, ${num(box.h / Math.max(1, from.h), 5)})`,
      clipPath: genieClip(from, to, p, box),
      opacity
    });
  }
  return frames;
}

/* La restauration joue les mêmes images à l'envers, de la cible vers la
   fenêtre entière. */
export function reverseFrames(frames) {
  return frames
    .slice()
    .reverse()
    .map((f) => ({ ...f, offset: num(1 - f.offset, 4) }));
}

function play(el, frames, duration) {
  if (!el || !frames || !frames.length) return null;
  try {
    return el.animate(frames, { duration, easing: 'linear', fill: 'both' });
  } catch {
    /* navigateur sans Web Animations : l'action se fait sans effet */
    return null;
  }
}

/* Réduction / fermeture : l'animation de sortie, terminée ou annulée par
   l'appelant (qui masque ensuite la fenêtre). */
export function genieOut(id, { prefs, mode = 'minimize' } = {}) {
  const el = windowElement(id);
  if (!el) return null;
  const from = elementRect(el);
  /* fenêtre déjà masquée (bouton d'une fenêtre réduite) : rien à animer */
  if (from.w < 2 || from.h < 2) return null;
  const to = mode === 'close' ? edgeRect(prefs && prefs.genieDir) : dockRect(id);
  return play(el, genieFrames(from, to), genieDuration(prefs));
}

/* Sorties en vol, une par fenêtre : réduire puis restaurer aussitôt ne doit pas
   laisser la réduction s'appliquer après coup. */
const running = new Map();

/* Annule la sortie en cours d'une fenêtre SANS exécuter son action (utilisé
   quand l'utilisateur restaure la fenêtre avant la fin de l'animation). */
export function cancelOut(id) {
  const anim = running.get(id);
  if (!anim) return false;
  running.delete(id);
  try {
    anim.cancel();
  } catch {
    /* déjà terminée */
  }
  return true;
}

/* Joue la sortie puis exécute `onDone` (masquer / fermer). Renvoie false quand
   rien n'a été animé : l'appelant applique alors son action tout de suite. */
export function runOut(id, { prefs, mode = 'minimize', onDone } = {}) {
  const done = typeof onDone === 'function' ? onDone : () => {};
  const allowed = mode === 'close' ? closeAllowed(prefs) : minimizeAllowed(prefs);
  if (!allowed || running.has(id)) {
    done();
    return false;
  }
  const anim = genieOut(id, { prefs, mode });
  if (!anim) {
    done();
    return false;
  }
  running.set(id, anim);
  anim.addEventListener('finish', () => {
    running.delete(id);
    anim.cancel();
    done();
  });
  anim.addEventListener('cancel', () => running.delete(id));
  return true;
}

/* Restauration : à appeler une fois la fenêtre redevenue visible. */
export function genieIn(id, { prefs } = {}) {
  cancelOut(id);
  const el = windowElement(id);
  if (!el) return null;
  const from = elementRect(el);
  if (from.w < 2 || from.h < 2) return null;
  const frames = reverseFrames(genieFrames(from, dockRect(id)));
  return play(el, frames, genieDuration(prefs));
}
