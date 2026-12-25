/* Profondeur estimée localement — Depth Anything V2 Small (Vision Transformer,
   export ONNX quantifié int8, 27 Mo, licence Apache-2.0 : public/models/NOTICE.md).

   Tout se passe sur la machine : le modèle est téléchargé une seule fois depuis
   notre propre site, puis l'image est analysée par onnxruntime-web (wasm).
   Aucune photo n'est envoyée sur un serveur.

   Le module sépare le calcul (fonctions pures, testables sans navigateur) du
   chargement : runDepth(session, image) reçoit une session déjà ouverte, ainsi
   les tests peuvent vérifier le vrai chemin de calcul. */

const PATCH = 14; /* le ViT découpe l'image en patchs de 14 px : les côtés doivent rester des multiples de 14 */
const INPUT = 518; /* côté long cible : la taille native du modèle */
const MIN_INPUT = PATCH * 8;
const MAX_INPUT = 1022;
const MEAN = [0.485, 0.456, 0.406]; /* normalisation ImageNet, attendue par l'encodeur */
const STD = [0.229, 0.224, 0.225];

const base = () =>
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || '/';

/* uniquement pour les tests hors navigateur (Node) : adresser le modèle et le
   moteur ailleurs que sur le site ; en production, laisser vide */
const overrides = {};
export function configureDepth(opts = {}) {
  Object.assign(overrides, opts);
}

/* le modèle est servi par le site lui-même (jamais un CDN : l'app reste autonome) */
export const MODEL_URL = () => overrides.modelUrl || `${base()}models/depth-vits-q8.onnx`;

/* --------------------------- le calcul, sans dépendance ------------------ */

/* taille d'entrée du modèle : côté long ~target, côtés multiples de 14,
   proportions de la photo conservées (rien n'est écrasé ni recadré) */
export function depthInputSize(width, height, target = INPUT) {
  if (!(width > 0) || !(height > 0)) {
    throw new Error(`Image invalide : ${width} x ${height}`);
  }
  const t = Math.min(MAX_INPUT, Math.max(MIN_INPUT, target));
  const scale = t / Math.max(width, height);
  /* arrondi au multiple de 14 le plus proche : rien n'est rogné, rien n'écrasé */
  const snap = (s) => Math.max(PATCH, Math.round((s * scale) / PATCH) * PATCH);
  return { width: snap(width), height: snap(height) };
}

/* redimensionnement bilinéaire RGBA (mémoire tamponUint8Clamped ou Uint8Array) */
export function resizeRGBA(src, sw, sh, dw, dh) {
  const out = new Uint8ClampedArray(dw * dh * 4);
  const xs = sw / dw;
  const ys = sh / dh;
  for (let y = 0; y < dh; y += 1) {
    const sy = Math.min(sh - 1, Math.max(0, (y + 0.5) * ys - 0.5));
    const y0 = Math.floor(sy);
    const y1 = Math.min(sh - 1, y0 + 1);
    const fy = sy - y0;
    for (let x = 0; x < dw; x += 1) {
      const sx = Math.min(sw - 1, Math.max(0, (x + 0.5) * xs - 0.5));
      const x0 = Math.floor(sx);
      const x1 = Math.min(sw - 1, x0 + 1);
      const fx = sx - x0;
      const o = (y * dw + x) * 4;
      for (let c = 0; c < 4; c += 1) {
        const a = src[(y0 * sw + x0) * 4 + c];
        const b = src[(y0 * sw + x1) * 4 + c];
        const d = src[(y1 * sw + x0) * 4 + c];
        const e = src[(y1 * sw + x1) * 4 + c];
        out[o + c] = (a + (b - a) * fx) + ((d + (e - d) * fx) - (a + (b - a) * fx)) * fy;
      }
    }
  }
  return out;
}

/* RGBA -> tenseur NCHW normalisé (trois plans de H*W flottants) */
export function toTensor(rgba, width, height) {
  const n = width * height;
  const chw = new Float32Array(3 * n);
  for (let i = 0; i < n; i += 1) {
    for (let c = 0; c < 3; c += 1) {
      const v = (rgba[i * 4 + c] ?? 0) / 255;
      chw[c * n + i] = (v - MEAN[c]) / STD[c];
    }
  }
  return chw;
}

/* étale la profondeur brute sur [0,1] : le relief exploite toute la plage.
   Sortie uniforme -> carte plate (rien à étirer). */
export function normalizeDepth(raw) {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < raw.length; i += 1) {
    const v = raw[i];
    if (Number.isFinite(v)) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  const out = new Float32Array(raw.length);
  const range = max - min;
  if (!(range > 1e-9)) return out;
  for (let i = 0; i < raw.length; i += 1) out[i] = (raw[i] - min) / range;
  return out;
}

/* ------------------------------- exécution ------------------------------- */

let ortPromise = null;
let sessionPromise = null;

/* onnxruntime-web n'est chargé que si l'utilisateur demande l'IA : la Photo 3D
   reste légère tant qu'on ne touche pas au bouton */
async function getOrt() {
  if (!ortPromise) {
    ortPromise = (async () => {
      const ort = await import('onnxruntime-web/wasm'); /* wasm seul : pas de WebGL/WebGPU inutiles, moitié moins de poids */
      const env = ort.env.wasm;
      /* en production, le bundler a publié le .wasm avec l'application : rien à
         configurer. En développement, c'est le serveur Vite qui sert le fichier
         du paquet (sinon l'adresse calculée renvoie une page, pas du wasm). */
      if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.DEV) {
        env.wasmPaths = '/node_modules/onnxruntime-web/dist/';
      }
      if (overrides.wasmPaths) env.wasmPaths = overrides.wasmPaths;
      if (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) {
        /* threads si le navigateur les autorise (SharedArrayBuffer), sinon 1 */
        env.numThreads = Math.max(1, Math.min(4, navigator.hardwareConcurrency));
      }
      env.proxy = false; /* pas de worker : l'analyse tourne dans la page */
      return ort;
    })();
  }
  return ortPromise;
}

/* télécharge le modèle en signalant l'avancement (27 Mo, une fois, puis la réponse
   vient du cache HTTP) */
async function fetchModel(onProgress) {
  const res = await fetch(MODEL_URL(), { cache: 'force-cache' });
  if (!res.ok) throw new Error(`Modèle indisponible (réponse ${res.status})`);
  /* le proxy peut retirer content-length : on affiche alors les octets reçus,
     jamais un pourcentage inventé */
  const total = Number(res.headers.get('content-length')) || 0;
  if (!res.body) {
    const once = await res.arrayBuffer();
    onProgress({ state: 'model', pct: 100, bytes: once.byteLength, total: once.byteLength });
    return once;
  }
  const reader = res.body.getReader();
  const chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onProgress({
      state: 'model',
      pct: total ? Math.min(99, Math.round((got / total) * 100)) : 0,
      bytes: got,
      total
    });
  }
  const buf = new Uint8Array(got);
  let o = 0;
  for (const ch of chunks) {
    buf.set(ch, o);
    o += ch.length;
  }
  return buf.buffer;
}

/* ouvre la session (mise en mémoire : une seule fois par page) */
export function loadSession(onProgress = () => {}) {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const ort = await getOrt();
      onProgress({ state: 'model', pct: 0 });
      const bytes = await fetchModel(onProgress);
      onProgress({ state: 'load', pct: 100 });
      return ort.InferenceSession.create(bytes, {
        executionProviders: ['wasm'],
        graphOptimizationLevel: 'all'
      });
    })().catch((err) => {
      sessionPromise = null; /* un échec ne doit pas empoisonner les essais suivants */
      throw err;
    });
  }
  return sessionPromise;
}

/* une image RGBA -> carte de profondeur normalisée { data, width, height }
   (grand = près de l'objectif : c'est une disparity relative) */
export async function runDepth(session, image) {
  const ort = await getOrt();
  const { data, width, height } = image;
  const size = depthInputSize(width, height);
  const resized = resizeRGBA(data, width, height, size.width, size.height);
  const chw = toTensor(resized, size.width, size.height);
  const inputName = session.inputNames[0] || 'pixel_values';
  const feeds = {
    [inputName]: new ort.Tensor('float32', chw, [1, 3, size.height, size.width])
  };
  const results = await session.run(feeds);
  const outName = session.outputNames && session.outputNames[0];
  const tensor = results.predicted_depth || (outName && results[outName]);
  if (!tensor || !tensor.data || !tensor.data.length) {
    throw new Error('Le modèle n’a rien renvoyé.');
  }
  const dims = tensor.dims || [1, size.height, size.width];
  const mw = dims[dims.length - 1] || size.width;
  const mh = dims[dims.length - 2] || size.height;
  return { data: normalizeDepth(tensor.data), width: mw, height: mh };
}

/* accès commode : session + calcul, avec avance signalée à l'appelant */
export async function estimateDepth(image, onProgress = () => {}) {
  onProgress({ state: 'queue', pct: 0 });
  const session = await loadSession(onProgress);
  onProgress({ state: 'run', pct: 0 });
  const map = await runDepth(session, image);
  onProgress({ state: 'done', pct: 100 });
  return map;
}

/* pourquoi ça a échoué, en français, pour le message à l'écran */
export function depthErrorMessage(err) {
  const msg = String((err && err.message) || err || '');
  if (/404|indisponible/i.test(msg)) return msg.replace(/Modèle indisponible.*/, 'Modèle indisponible.');
  if (/failed to fetch|networkerror/i.test(msg)) return 'Téléchargement du modèle impossible — vérifiez la connexion.';
  if (/WebAssembly|wasm/i.test(msg)) return 'Le moteur de calcul n’a pas pu démarrer sur ce navigateur.';
  if (/memory|allocat/i.test(msg)) return 'Mémoire insuffisante pour charger le modèle.';
  return msg.slice(0, 160) || 'Estimation de profondeur impossible.';
}
