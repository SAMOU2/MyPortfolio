/* ==========================================================================
   Médiathèque — import et lecture des images, sons et vidéos.
   • Les fichiers sont envoyés au service local (/api/upload) et rangés dans
     ~/Images, ~/Musique ou ~/Vidéos selon leur type.
   • Si l'API n'est pas joignable (site statique), on garde les fichiers
     dans la session du navigateur (blob) pour que l'import reste utilisable.
   ========================================================================== */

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

export async function uploadMedia(file) {
  const kind = kindOfFile(file);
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

export async function deleteMedia(item) {
  if (!item) return false;
  if (item.local) {
    const i = local.findIndex((m) => m.id === item.id);
    if (i !== -1) local.splice(i, 1);
    try {
      URL.revokeObjectURL(item.url);
    } catch {
      /* déjà révoquée */
    }
    notify();
    return true;
  }
  const res = await fetch('/api/media/' + encodeURIComponent(item.id), { method: 'DELETE' });
  if (!res.ok) return false;
  notify();
  return true;
}
