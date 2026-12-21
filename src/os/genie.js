/* ==========================================================================
   Animation de réduction des fenêtres.

   Réduire une fenêtre la fait rétrécir vers son bouton de la barre inférieure,
   en gardant la fenêtre ENTIÈRE visible (aucun découpage, aucun masque) ; un
   léger fondu termine la course. La restauration rejoue exactement l'inverse.

   Tout passe par une simple transformation `translate + scale` sur l'élément
   `.win` (origine en haut à gauche), entre le rectangle réel de la fenêtre et
   celui de son bouton dans la barre : le contenu suit la fenêtre au lieu d'être
   tronqué, et rien n'est écrit dans `left/top/width/height`, donc la position
   et la taille de la fenêtre sont intactes à la fin (y compris déplacée ou
   agrandie).
   ========================================================================== */

/* Durée réglable ; 300 ms par défaut (assez court pour ne pas retarder
   l'action, assez long pour être lisible). */
export const GENIE_RANGE = { min: 150, max: 1200, step: 50, default: 300 };

/* Image-clés : une toutes les ~16 ms à 300 ms, assez pour une courbe lisse. */
const STEPS = 20;

/* Part du trajet pendant laquelle la fenêtre reste pleinement opaque ; elle
   s'éteint ensuite jusqu'à disparaître dans son bouton. */
const FADE_FROM = 0.65;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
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

/* `genie` = réduction/restauration, `genieClose` = fermeture (optionnelle). */
export const minimizeAllowed = (prefs) => !!prefs && prefs.genie !== false && animationsAllowed(prefs);
export const closeAllowed = (prefs) => !!prefs && prefs.genieClose !== false && animationsAllowed(prefs);

const toRect = (r) =>
  r ? { x: r.x, y: r.y, w: r.width, h: r.height } : { x: 0, y: 0, w: 0, h: 0 };

export const elementRect = (el) => toRect(el.getBoundingClientRect());

export const windowElement = (id) =>
  typeof document === 'undefined' ? null : document.querySelector(`.win[data-win-id="${id}"]`);

/* La cible d'une réduction : le bouton de la fenêtre dans la barre inférieure ;
   à défaut, le centre de la barre. */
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

/* Fermeture : un bord de l'écran, au choix (« up » par défaut). */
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
   Rectangle de la fenêtre à l'instant p (0 → 1).

   Rétrécissement HOMOTHÉTIQUE : la largeur et la hauteur gardent leur rapport,
   donc le contenu n'est ni écrasé ni grossi dans un sens seulement. Le centre
   glisse de celui de la fenêtre vers celui du bouton, et l'échelle finale est
   celle qui fait tenir la fenêtre dans le bouton.
   -------------------------------------------------------------------------- */
export function genieBox(from, to, p) {
  const e = smooth(clamp(p, 0, 1));
  /* échelle finale : la fenêtre tient dans le bouton, jamais agrandie */
  const endScale = clamp(
    Math.min(to.w / Math.max(1, from.w), to.h / Math.max(1, from.h)),
    0.02,
    1
  );
  const scale = lerp(1, endScale, e);
  const w = from.w * scale;
  const h = from.h * scale;
  const cx = lerp(from.x + from.w / 2, to.x + to.w / 2, e);
  const cy = lerp(from.y + from.h / 2, to.y + to.h / 2, e);
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

/* Opacité : pleine pendant la majeure partie du trajet, puis léger fondu
   jusqu'à disparaître dans le bouton. */
function genieOpacity(p) {
  if (p <= FADE_FROM) return 1;
  return num(Math.max(0, 1 - (p - FADE_FROM) / (1 - FADE_FROM)), 3);
}

/* Images-clés de la réduction : de la fenêtre entière (p = 0) à la cible
   (p = 1). Aucun `clip-path`, aucun masque : seule la transformation change,
   donc la fenêtre reste entière du début à la fin. */
export function genieFrames(from, to, steps = STEPS) {
  const frames = [];
  for (let i = 0; i <= steps; i++) {
    const p = num(i / steps, 4);
    const box = genieBox(from, to, p);
    const scale = num(box.w / Math.max(1, from.w), 5);
    frames.push({
      offset: p,
      /* origine en haut à gauche : la boîte calculée est en coordonnées écran */
      transformOrigin: '0 0',
      transform:
        `translate3d(${num(box.x - from.x)}px, ${num(box.y - from.y)}px, 0) ` +
        `scale(${scale}, ${scale})`,
      opacity: genieOpacity(p)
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

/* --------------------------------------------------------------------------
   Une seule animation vivante par fenêtre (réduction OU restauration).

   Des clics rapides sur réduire/restaurer ne peuvent donc pas laisser la
   fenêtre coincée : la nouvelle demande annule la précédente, l'élément
   retrouve son style naturel (l'annulation retire le `fill`), et l'état React
   est toujours mis à jour — soit après l'animation, soit tout de suite.
   -------------------------------------------------------------------------- */
const active = new Map(); // id → { anim, kind: 'out' | 'in' }

export function cancelAnim(id) {
  const entry = active.get(id);
  if (!entry) return false;
  active.delete(id);
  try {
    entry.anim.cancel();
  } catch {
    /* déjà terminée */
  }
  return true;
}

/* Compatibilité : annule la sortie en cours sans exécuter son action. */
export const cancelOut = cancelAnim;

/* Une animation est-elle en vol pour cette fenêtre ? (le clic sur le bouton de
   la barre s'en sert pour restaurer au lieu de réduire une seconde fois) */
export const genieRunning = (id) => active.has(id);

/* La fenêtre est-elle vraiment masquée (ou détruite) ? */
function isGone(el) {
  if (!el || !el.isConnected) return true;
  try {
    const view = el.ownerDocument && el.ownerDocument.defaultView;
    return !!view && view.getComputedStyle(el).display === 'none';
  } catch {
    return false;
  }
}

/* Animations déjà terminées mais encore en remplissage, en attente du masquage
   effectif de leur fenêtre (id → { anim, el }). */
const released = new Map();

/* Laisse le remplissage de l'animation (dernière image : rétrécie et
   transparente) jusqu'à ce que la fenêtre soit réellement masquée, PUIS retire
   l'animation. L'annuler dès la fin du mouvement rendrait la fenêtre en grand
   le temps que React applique l'état — c'est ce qui faisait clignoter la
   fenêtre un dixième de seconde après la réduction. */
function releaseWhenHidden(id, el, anim) {
  released.set(id, { anim, el });
  let tries = 0;
  const step = () => {
    if (isGone(el) || tries++ > 120) {
      if (released.get(id) && released.get(id).anim === anim) released.delete(id);
      try {
        anim.cancel();
      } catch {
        /* déjà retirée */
      }
      return;
    }
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(step);
    else setTimeout(step, 16);
  };
  step();
}

/* Un nouveau mouvement sur la même fenêtre : on retire d'abord le remplissage
   en attente, sinon il reviendrait s'appliquer à la fin du suivant (fenêtre
   redevenue invisible). */
function cancelReleased(id) {
  const entry = released.get(id);
  if (!entry) return;
  released.delete(id);
  try {
    entry.anim.cancel();
  } catch {
    /* déjà retirée */
  }
}

function track(id, anim, kind, onFinish) {
  active.set(id, { anim, kind });
  const drop = () => {
    if (active.get(id) && active.get(id).anim === anim) active.delete(id);
  };
  anim.addEventListener('finish', () => {
    drop();
    if (typeof onFinish === 'function') onFinish();
  });
  anim.addEventListener('cancel', drop);
  return anim;
}

/* Joue la sortie puis exécute `onDone` (masquer / fermer). Renvoie false quand
   rien n'a été animé : l'appelant applique alors son action tout de suite. */
export function runOut(id, { prefs, mode = 'minimize', onDone } = {}) {
  const done = typeof onDone === 'function' ? onDone : () => {};
  const allowed = mode === 'close' ? closeAllowed(prefs) : minimizeAllowed(prefs);

  /* Une sortie est déjà en vol (double clic) : on applique l'action tout de
     suite, en laissant l'animation finir de remplir son rôle (la fenêtre est
     déjà devenue invisible) au lieu de la retirer d'un coup. */
  const current = active.get(id);
  if (current) {
    if (current.kind === 'out') {
      const el = windowElement(id);
      active.delete(id);
      done();
      if (el) releaseWhenHidden(id, el, current.anim);
      return false;
    }
    /* une restauration en vol : on l'annule, une sortie repart juste après */
    cancelAnim(id);
  }
  if (!allowed) {
    done();
    return false;
  }

  const el = windowElement(id);
  if (!el) {
    done();
    return false;
  }
  /* remplissage en attente retiré, puis mise à jour forcée avant de mesurer */
  cancelReleased(id);
  void el.offsetWidth;
  const from = elementRect(el);
  /* fenêtre déjà masquée (bouton d'une fenêtre réduite) : rien à animer */
  if (from.w < 2 || from.h < 2) {
    done();
    return false;
  }

  const to = mode === 'close' ? edgeRect(prefs && prefs.genieDir) : dockRect(id);
  const anim = play(el, genieFrames(from, to), genieDuration(prefs));
  if (!anim) {
    done();
    return false;
  }
  track(id, anim, 'out', () => {
    /* 1. l'action d'abord (masquer / fermer) ; 2. l'animation n'est retirée
       qu'une fois la fenêtre réellement masquée : la fenêtre garde sa
       dernière image (rétrécie, transparente) et ne réapparaît jamais en grand.
       Une fois retirée, elle retrouve sa place et sa taille exactes (déplacée
       ou agrandie, peu importe). */
    done();
    releaseWhenHidden(id, el, anim);
  });
  return true;
}

/* Restauration : à appeler une fois la fenêtre redevenue visible. Joue
   l'animation inverse ; une animation en cours est d'abord annulée. */
export function genieIn(id, { prefs } = {}) {
  cancelAnim(id);
  cancelReleased(id);
  const el = windowElement(id);
  if (!el) return null;
  void el.offsetWidth;
  const from = elementRect(el);
  if (from.w < 2 || from.h < 2) return null;
  const frames = reverseFrames(genieFrames(from, dockRect(id)));
  const anim = play(el, frames, genieDuration(prefs));
  if (!anim) return null;
  track(id, anim, 'in', () => anim.cancel());
  return anim;
}

/* Sortie « nue » : utilisée par les tests et les appels directs éventuels. */
export function genieOut(id, { prefs, mode = 'minimize' } = {}) {
  const el = windowElement(id);
  if (!el) return null;
  const from = elementRect(el);
  if (from.w < 2 || from.h < 2) return null;
  const to = mode === 'close' ? edgeRect(prefs && prefs.genieDir) : dockRect(id);
  return play(el, genieFrames(from, to), genieDuration(prefs));
}
