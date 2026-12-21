/* ==========================================================================
   Réparation d'un GIF — certains exports n'embarquent pas de bloc de boucle :
   l'animation joue une fois puis reste figée sur la dernière image. On insère
   l'extension « NETSCAPE2.0 » (boucle infinie) juste après la table de couleurs
   globale, sans toucher aux images ni aux trames.
   ========================================================================== */

export const GIF_LOOP_BLOCK = [
  0x21, 0xff, 0x0b,
  /* « NETSCAPE2.0 » */
  0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
  /* sous-bloc : boucle, compteur 0 = infini */
  0x03, 0x01, 0x00, 0x00, 0x00
];

function hasAscii(bytes, text) {
  const code = text.split('').map((c) => c.charCodeAt(0));
  const last = bytes.length - code.length;
  outer: for (let i = 0; i <= last; i += 1) {
    for (let j = 0; j < code.length; j += 1) {
      if (bytes[i + j] !== code[j]) continue outer;
    }
    return true;
  }
  return false;
}

/* renvoie les mêmes octets si le GIF boucle déjà (ou n'est pas un GIF) */
export function ensureGifLoopBytes(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (!bytes || bytes.length < 14) return bytes;
  const signature = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5]);
  if (signature !== 'GIF89a' && signature !== 'GIF87a') return bytes;
  if (hasAscii(bytes, 'NETSCAPE2.0') || hasAscii(bytes, 'ANIMEXTS1.0')) return bytes;

  /* 13 octets d'entête, puis la table de couleurs globale si elle est présente */
  const packed = bytes[10];
  let offset = 13;
  if (packed & 0x80) offset += 3 * (1 << ((packed & 0x07) + 1));
  if (offset >= bytes.length) return bytes;

  const out = new Uint8Array(bytes.length + GIF_LOOP_BLOCK.length);
  out.set(bytes.subarray(0, offset), 0);
  out.set(GIF_LOOP_BLOCK, offset);
  out.set(bytes.subarray(offset), offset + GIF_LOOP_BLOCK.length);
  /* un fichier qui reçoit une extension doit être étiqueté GIF89a */
  out[4] = 0x39; /* 9 */
  out[5] = 0x61; /* a */
  return out;
}

export const isGifFile = (file) =>
  !!file && (/gif/i.test(file.type || '') || /\.gif$/i.test(file.name || ''));
