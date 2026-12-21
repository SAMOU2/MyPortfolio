/* ==========================================================================
   Certifications — fichiers réellement enregistrés sur le serveur
   • POST /api/certifications  : le fichier est écrit dans uploads/certifications/
     et son entrée dans data/certifications.json, donc il reste là au
     rechargement comme au redémarrage du serveur.
   • Aucun repli « en mémoire » : si l'enregistrement échoue, on le dit.
   ========================================================================== */

/* Certificats LIVRÉS AVEC LE SITE : ce sont des fichiers du dépôt
   (public/certifications/), donc visibles par tous les visiteurs, y compris
   sur un hébergeur sans disque persistant (Vercel). Pour en ajouter un :
   déposer le fichier dans public/certifications/ et l'inscrire ici. */
export const BUILTIN_CERTIFICATIONS = [
  {
    id: 'builtin-credly',
    title: 'Certifications (Credly)',
    name: 'certifications-credly.pdf',
    kind: 'pdf',
    mime: 'application/pdf',
    size: 8217490,
    at: '2026-12-21T00:00:00.000Z',
    file: 'certifications-credly.pdf',
    url: '/certifications/certifications-credly.pdf',
    bundled: true
  }
];

export const CERT_ACCEPT = 'application/pdf,image/png,image/jpeg,image/webp';
export const CERT_MAX = 25 * 1024 * 1024;

const EXT_KIND = { pdf: 'pdf', png: 'png', jpg: 'jpg', jpeg: 'jpg', webp: 'webp' };

export function certKind(file) {
  const name = String(file?.name || '');
  const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  const byExt = EXT_KIND[ext];
  if (byExt) return byExt;
  const type = String(file?.type || '').toLowerCase();
  if (type === 'application/pdf') return 'pdf';
  if (type === 'image/png') return 'png';
  if (type === 'image/jpeg') return 'jpg';
  if (type === 'image/webp') return 'webp';
  return '';
}

export function certTitle(file) {
  return String(file?.name || 'Certificat')
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120) || 'Certificat';
}

export function formatSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} o`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} Kio`;
  return `${(n / (1024 * 1024)).toFixed(1)} Mio`;
}

export function formatDate(iso) {
  try {
    return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return '';
  }
}

export async function listCertifications() {
  const res = await fetch('/api/certifications', { headers: { Accept: 'application/json' } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(data.error || `Serveur injoignable (HTTP ${res.status}).`);
  return { items: Array.isArray(data.items) ? data.items : [], count: data.count || 0 };
}

export async function uploadCertification(file) {
  const kind = certKind(file);
  if (!kind) throw new Error('Format non pris en charge : PDF, PNG, JPEG ou WebP.');
  if (file.size > CERT_MAX) throw new Error('Certificat trop volumineux (25 Mo maximum).');

  const url =
    '/api/certifications?name=' +
    encodeURIComponent(file.name || 'certificat.' + kind) +
    '&title=' +
    encodeURIComponent(certTitle(file));

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': file.type || (kind === 'pdf' ? 'application/pdf' : 'image/' + kind) },
    body: file
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(data.error || `Enregistrement impossible (HTTP ${res.status}).`);
  return data.item;
}

export async function deleteCertification(item) {
  if (!item || !item.id) return false;
  const res = await fetch('/api/certifications/' + encodeURIComponent(item.id), { method: 'DELETE' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(data.error || `Suppression impossible (HTTP ${res.status}).`);
  return true;
}
