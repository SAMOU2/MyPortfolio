/* ==========================================================================
   Fichiers texte du bureau : lecture / écriture réelle
   Les modifications faites dans l'éditeur sont conservées dans le navigateur
   (localStorage) et visibles partout : terminal (cat, less), tailles, éditeur.
   ========================================================================== */
import { text } from './data.js';

const KEY = 'samuel-os-files-v1';

const readStore = () => {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) || '{}') || {};
  } catch {
    return {};
  }
};

const writeStore = (store) => {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* stockage indisponible : la modification reste en mémoire */
  }
};

/* Rejoue les modifications enregistrées au démarrage. */
export function restoreFiles() {
  const store = readStore();
  Object.keys(store).forEach((path) => {
    if (typeof store[path] === 'string') text[path] = store[path];
  });
}

export function readText(path) {
  return text[path] != null ? text[path] : null;
}

export function saveText(path, content) {
  text[path] = content;
  const store = readStore();
  store[path] = content;
  writeStore(store);
}

export function isEdited(path) {
  return Object.prototype.hasOwnProperty.call(readStore(), path);
}

export function resetText(path) {
  const store = readStore();
  delete store[path];
  writeStore(store);
}
