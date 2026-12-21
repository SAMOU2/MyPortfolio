/* ==========================================================================
   Médiathèque — import et lecture des images, sons et vidéos.
   • Les fichiers sont envoyés au service local (/api/upload) et rangés dans
     ~/Images, ~/Musique ou ~/Vidéos selon leur type.
   • Si l'API n'est pas joignable (site statique), on garde les fichiers
     dans la session du navigateur (blob) pour que l'import reste utilisable.
   ========================================================================== */

import { useEffect, useSyncExternalStore } from 'react';
import { ensureGifLoopBytes, isGifFile } from './gif.js';

export const MEDIA_FOLDERS = {
  image: '/home/samuel/Images',
  audio: '/home/samuel/Musique',
  video: '/home/samuel/Vidéos'
};

export const KIND_LABELS = { image: 'Image', audio: 'Audio', video: 'Vidéo' };

/* noms affichés dans l'interface — on garde les chemins réels pour la navigation */
export const FOLDER_LABELS = { image: 'Images', audio: 'Musique', video: 'Vidéos' };

export function folderLabel(kindOrPath) {
  const kind = MEDIA_FOLDERS[kindOrPath]
    ? kindOrPath
    : Object.keys(MEDIA_FOLDERS).find((k) => MEDIA_FOLDERS[k] === kindOrPath);
  return FOLDER_LABELS[kind] || 'Dossier personnel';
}

const EXT_KIND = {
  jpg: 'image', jpeg: 'image', png: 'image', webp: 'image', gif: 'image', avif: 'image', svg: 'image',
  mp3: 'audio', ogg: 'audio', oga: 'audio', wav: 'audio', flac: 'audio', m4a: 'audio', aac: 'audio', opus: 'audio',
  mp4: 'video', webm: 'video', mov: 'video', mkv: 'video', ogv: 'video'
};

/* fichiers importés localement quand le serveur n'est pas disponible */
const local = [];
/* corbeille : le serveur déplace les fichiers, le repli local garde les siens */
const localTrash = [];
let trashCache = [];
const trashSubs = new Set();

function emitTrash() {
  trashSubs.forEach((fn) => fn());
}

function setTrashCache(next) {
  trashCache = next;
  emitTrash();
  notify();
}

export function subscribeTrash(fn) {
  trashSubs.add(fn);
  return () => trashSubs.delete(fn);
}

export function trashSnapshot() {
  return trashCache;
}

export async function listTrash() {
  let remote = [];
  try {
    const res = await fetch('/api/trash');
    if (res.ok) {
      const data = await res.json();
      remote = data.items || [];
    }
  } catch {
    /* API injoignable : on garde le repli local */
  }
  setTrashCache([...localTrash, ...remote]);
  return trashCache;
}

/* nombre d'éléments, sans requête : utile pour les badges de la barre */
export function trashCount() {
  return trashCache.length;
}

export function kindOfFile(file) {
  if (!file) return null;
  const byMime = String(file.type || '').split('/')[0];
  if (MEDIA_FOLDERS[byMime]) return byMime;
  const ext = String(file.name || '').split('.').pop().toLowerCase();
  return EXT_KIND[ext] || null;
}

export function humanMediaSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return n + ' o';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1).replace('.', ',') + ' Kio';
  if (n < 1024 * 1024 * 1024) return (n / 1024 / 1024).toFixed(1).replace('.', ',') + ' Mio';
  return (n / 1024 / 1024 / 1024).toFixed(2).replace('.', ',') + ' Gio';
}

function notify() {
  try {
    window.dispatchEvent(new CustomEvent('samuel:media-changed'));
  } catch {
    /* pas de window (SSR) */
  }
}

function sortItems(items) {
  return items.slice().sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

export function localItems() {
  return sortItems(local);
}

export async function listMedia() {
  try {
    const res = await fetch('/api/media');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    return sortItems([...(data.items || []), ...local]);
  } catch {
    return localItems();
  }
}

/* un GIF sans bloc de boucle reste figé sur sa dernière image : on le répare
   avant l'envoi (le fichier d'origine sur le disque n'est pas modifié) */
async function loopedFile(file) {
  if (!isGifFile(file) || typeof file.arrayBuffer !== 'function') return file;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const fixed = ensureGifLoopBytes(bytes);
    if (fixed === bytes) return file;
    return new File([fixed], file.name, { type: 'image/gif', lastModified: file.lastModified });
  } catch {
    return file;
  }
}

export async function uploadMedia(file) {
  const kind = kindOfFile(file);
  file = await loopedFile(file);
  if (!kind) {
    throw new Error('Format non pris en charge : choisissez une image, un son ou une vidéo.');
  }

  try {
    const res = await fetch('/api/upload?name=' + encodeURIComponent(file.name || 'fichier'), {
      method: 'POST',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) throw new Error(data.error || 'Import impossible.');
    notify();
    return data.item;
  } catch (err) {
    /* repli local : le fichier reste lisible pendant la session */
    if (/Format non pris en charge/.test(String(err.message))) throw err;
    const item = {
      id: 'local-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      name: file.name || 'fichier',
      kind,
      mime: file.type || '',
      size: file.size || 0,
      at: new Date().toISOString(),
      url: URL.createObjectURL(file),
      local: true,
      folder: MEDIA_FOLDERS[kind]
    };
    local.push(item);
    notify();
    return item;
  }
}

export async function uploadMediaList(files) {
  const list = Array.from(files || []);
  const done = [];
  const errors = [];
  for (const file of list) {
    try {
      done.push(await uploadMedia(file));
    } catch (err) {
      errors.push({ file: file.name, message: err.message });
    }
  }
  return { done, errors };
}

/* Supprimer = déplacer dans la corbeille (réversible). */
export async function deleteMedia(item) {
  if (!item) return false;
  if (item.local) {
    const i = local.findIndex((m) => m.id === item.id);
    if (i !== -1) local.splice(i, 1);
    if (!localTrash.some((t) => t.id === item.id)) {
      localTrash.unshift({ ...item, deletedAt: new Date().toISOString(), local: true });
    }
    setTrashCache([...localTrash, ...trashCache.filter((t) => t.local !== true)]);
    notify();
    return true;
  }
  try {
    const res = await fetch('/api/media/' + encodeURIComponent(item.id), { method: 'DELETE' });
    if (!res.ok) return false;
  } catch {
    return false;
  }
  notify();
  await listTrash();
  return true;
}

/* Restaurer un élément de la corbeille */
export async function restoreTrash(entry) {
  if (!entry) return false;
  if (entry.local) {
    const i = localTrash.findIndex((t) => t.id === entry.id);
    if (i === -1) return false;
    const [item] = localTrash.splice(i, 1);
    if (!local.some((m) => m.id === item.id)) local.unshift(item);
    setTrashCache([...localTrash, ...trashCache.filter((t) => t.local !== true)]);
    return true;
  }
  try {
    const res = await fetch('/api/trash/' + encodeURIComponent(entry.id) + '/restore', { method: 'POST' });
    if (!res.ok) return false;
  } catch {
    return false;
  }
  await listTrash();
  return true;
}

/* Effacer définitivement un élément */
export async function purgeTrash(entry) {
  if (!entry) return false;
  if (entry.local) {
    const i = localTrash.findIndex((t) => t.id === entry.id);
    if (i !== -1) {
      const [item] = localTrash.splice(i, 1);
      try {
        URL.revokeObjectURL(item.url);
      } catch {
        /* déjà révoquée */
      }
    }
    setTrashCache([...localTrash, ...trashCache.filter((t) => t.local !== true)]);
    return true;
  }
  try {
    const res = await fetch('/api/trash/' + encodeURIComponent(entry.id), { method: 'DELETE' });
    if (!res.ok) return false;
  } catch {
    return false;
  }
  await listTrash();
  return true;
}

/* Vider la corbeille */
export async function emptyTrash() {
  localTrash.splice(0, localTrash.length).forEach((item) => {
    try {
      URL.revokeObjectURL(item.url);
    } catch {
      /* déjà révoquée */
    }
  });
  try {
    await fetch('/api/trash', { method: 'DELETE' });
  } catch {
    /* API injoignable : le repli local est déjà vidé */
  }
  await listTrash();
  return true;
}

let trashLoaded = false;

/* Liste réactive de la corbeille : badges, barre des tâches, fenêtre Fichiers. */
export function useTrash() {
  const items = useSyncExternalStore(subscribeTrash, trashSnapshot, trashSnapshot);
  useEffect(() => {
    if (trashLoaded) return;
    trashLoaded = true;
    /* chargé après le démarrage : le badge ne doit pas retarder l'animation */
    const t = setTimeout(() => listTrash(), 1200);
    return () => clearTimeout(t);
  }, []);
  return items;
}
