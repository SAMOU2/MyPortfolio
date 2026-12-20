/* Identité de la session : le visiteur saisit son prénom à la connexion. */
const KEY = 'samuel-os:user';

export function getUserName() {
  try {
    return (sessionStorage.getItem(KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setUserName(name) {
  const clean = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 24);
  try {
    if (clean) sessionStorage.setItem(KEY, clean);
    else sessionStorage.removeItem(KEY);
  } catch {
    /* stockage indisponible */
  }
  return clean;
}
