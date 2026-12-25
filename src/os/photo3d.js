/* ==========================================================================
   Photo 3D — d'une photo à un objet trois dimensions.
   • la photo est lue pixel par pixel : sa **luminance** devient une hauteur,
     donc un relief (les zones claires ressortent, les sombres s'enfoncent) ;
   • le fond uniforme de la photo est **reconnu et découpé** : l'objet a une
     vraie silhouette, avec un **dos plat** et des **parois** — ce n'est plus
     une plaque ondulée, on tourne autour d'un objet ;
   • la scène est présentée comme un studio : fond en dégradé, **ombre douce**
     sous l'objet, lumière à trois sources (clair principal, remplissage,
     contour) et rotation lente automatique ;
   • « Télécharger » écrit un vrai fichier **OBJ** (sommets + couleurs),
     lisible dans Blender, MeshLab, Windows 3D Viewer, etc.
   Aucune bibliothèque : ni three.js, ni dépendance — seulement des maths.
   ========================================================================== */

export const GRID_MAX = 256; // sommets par côté au maximum (finesse du relief et de la silhouette)
export const DEPTH = 0.12; // profondeur par défaut : un objet lisible, photo fidèle
/* dos plat : z avant échelle. Le shader multiplie par « relief » — l'épaisseur
   de l'objet suit donc le réglage, et le dos reste parfaitement plan. */
export const BACK_Z = -1;
/* dos uni : un graphite sobre, sans photo. Recoller la photo à plat au dos
   cassait l'illusion — on croyait voir deux objets différents en tournant. */
export const BACK_HI = [64, 76, 94]; // haut du dos, il capte un peu de lumière
export const BACK_LO = [42, 52, 66]; // bas du dos — reste visible sur le fond studio
/* teinte du dos le long de la photo (v = 0 en haut) */
export function backColor(v) {
  const t = v < 0 ? 0 : v > 1 ? 1 : v;
  return [
    BACK_HI[0] + (BACK_LO[0] - BACK_HI[0]) * t,
    BACK_HI[1] + (BACK_LO[1] - BACK_HI[1]) * t,
    BACK_HI[2] + (BACK_LO[2] - BACK_HI[2]) * t
  ];
}

/* luminance perçue (0 → 1), pondération Rec. 601 */
export function luminance(r, g, b) {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/* --------------------------------------------------------------------------
   Découpe de silhouette
   Le tour de la photo est presque toujours du fond : on le sème, puis on
   grandit de proche en proche (14 par pas de couleur) — un fond dégradé suit,
   un objet net arrête net. Sans découpe possible, on renvoie null et la
   photo reste une plaque complète : jamais de trou inventé.
   -------------------------------------------------------------------------- */
export function silhouetteMask(cols, rows, colors, alpha = null, opts = {}) {
  /* pas local : à la nouvelle grille (4 px par cellule), le ciel lisse
     (écarts ~3) passe, la mer houleuse (écarts ~9) est bloquée */
  const { step = 8, tol = 46 } = opts;
  const n = cols * rows;
  if (!colors || n < 16) return null;
  const ring = Math.max(1, Math.min(2, Math.floor(Math.min(cols, rows) / 3)));

  /* couleur moyenne du tour de la photo */
  let sr = 0;
  let sg = 0;
  let sb = 0;
  let sn = 0;
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      if (i >= ring && i < cols - ring && j >= ring && j < rows - ring) continue;
      const k = j * cols + i;
      sr += colors[k * 3];
      sg += colors[k * 3 + 1];
      sb += colors[k * 3 + 2];
      sn += 1;
    }
  }
  if (!sn) return null;
  const mr = sr / sn;
  const mg = sg / sn;
  const mb = sb / sn;
  const diff = (k, r, g, b) =>
    Math.max(
      Math.abs(colors[k * 3] - r),
      Math.abs(colors[k * 3 + 1] - g),
      Math.abs(colors[k * 3 + 2] - b)
    );

  /* texture locale (écart-type d'une fenêtre 5×5) : le fond lisse est
     semé, une surface texturée du tour (mer, gravier) ne l'est pas —
     sinon le fond houleux serait mangé avec le ciel */
  const sigma = new Float32Array(n);
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      let sr2 = 0;
      let sg2 = 0;
      let sb2 = 0;
      let sr2b = 0;
      let sg2b = 0;
      let sb2b = 0;
      let m = 0;
      for (let dj = -2; dj <= 2; dj += 1) {
        for (let di = -2; di <= 2; di += 1) {
          const x = i + di;
          const y = j + dj;
          if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
          const q = (y * cols + x) * 3;
          const r = colors[q];
          const g = colors[q + 1];
          const b = colors[q + 2];
          sr2 += r;
          sg2 += g;
          sb2 += b;
          sr2b += r * r;
          sg2b += g * g;
          sb2b += b * b;
          m += 1;
        }
      }
      if (m < 4) continue;
      const vr = sr2b / m - (sr2 / m) * (sr2 / m);
      const vg = sg2b / m - (sg2 / m) * (sg2 / m);
      const vb = sb2b / m - (sb2 / m) * (sb2 / m);
      sigma[j * cols + i] = Math.sqrt(Math.max(0, (vr + vg + vb) / 3));
    }
  }

  const bg = new Uint8Array(n);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;
  const push = (k) => {
    if (bg[k]) return;
    bg[k] = 1;
    queue[tail] = k;
    tail += 1;
  };

  /* graines : le tour de la photo proche de la couleur moyenne ET lisse,
     ou tout pixel transparent (PNG découpé d'avance) */
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const k = j * cols + i;
      const outside = i < ring || i >= cols - ring || j < ring || j >= rows - ring;
      const transparent = alpha && alpha[k] < 120;
      const smooth = sigma[k] <= 12;
      if (transparent || (outside && smooth && diff(k, mr, mg, mb) <= tol)) push(k);
    }
  }

  /* croissance régionale : de voisin en voisin, sans diagonale */
  while (head < tail) {
    const k = queue[head];
    head += 1;
    const ki = k % cols;
    const kj = (k / cols) | 0;
    const r = colors[k * 3];
    const g = colors[k * 3 + 1];
    const b = colors[k * 3 + 2];
    const around = [
      [ki + 1, kj],
      [ki - 1, kj],
      [ki, kj + 1],
      [ki, kj - 1]
    ];
    for (let a = 0; a < 4; a += 1) {
      const ni = around[a][0];
      const nj = around[a][1];
      if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
      const nk = nj * cols + ni;
      if (bg[nk]) continue;
      if (alpha && alpha[nk] < 120) {
        push(nk);
        continue;
      }
      if (diff(nk, r, g, b) <= step) push(nk);
    }
  }

  /* nettoyage : majorité 3×3, deux passes — le bruit ne perce pas la silhouette */
  let cur = bg;
  for (let pass = 0; pass < 2; pass += 1) {
    const next = new Uint8Array(n);
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        let c = 0;
        let t = 0;
        for (let dj = -1; dj <= 1; dj += 1) {
          for (let di = -1; di <= 1; di += 1) {
            const x = i + di;
            const y = j + dj;
            if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
            t += 1;
            if (cur[y * cols + x]) c += 1;
          }
        }
        next[j * cols + i] = c * 2 >= t ? 1 : 0;
      }
    }
    cur = next;
  }

  /* ouverture (érosion puis dilatation) : les fins filaments tombent —
     un morceau de ciel collé aux cheveux n'a que deux cellules de large —
     tandis que les masses (sujet, plage) sont restaurées à l'identique */
  {
    const er = new Uint8Array(n);
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const k = j * cols + i;
        if (!cur[k]) continue;
        let keep = 1;
        if (i === 0 || j === 0 || i === cols - 1 || j === rows - 1) keep = 0;
        else if (!cur[k - 1] || !cur[k + 1] || !cur[k - cols] || !cur[k + cols]) keep = 0;
        er[k] = keep;
      }
    }
    const di = new Uint8Array(n);
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const k = j * cols + i;
        if (er[k]) {
          di[k] = 1;
          continue;
        }
        if (i > 0 && er[k - 1]) di[k] = 1;
        else if (i < cols - 1 && er[k + 1]) di[k] = 1;
        else if (j > 0 && er[k - cols]) di[k] = 1;
        else if (j < rows - 1 && er[k + cols]) di[k] = 1;
      }
    }
    cur = di;
  }

  /* couleur du fond : tout ce qui a la couleur du tour de la photo, de
     texture LISSE et qui touche le fond devient fond — un morceau de ciel
     collé à la tête disparaît, la mer (texturée) et le sujet restent. */
  {
    const q = new Int32Array(n);
    let head = 0;
    let tail = 0;
    for (let k = 0; k < n; k += 1) {
      if (!cur[k]) continue;
      q[tail] = k;
      tail += 1;
    }
    while (head < tail) {
      const k = q[head];
      head += 1;
      const ki = k % cols;
      const kj = (k / cols) | 0;
      const around = [
        [ki + 1, kj],
        [ki - 1, kj],
        [ki, kj + 1],
        [ki, kj - 1]
      ];
      for (let a = 0; a < 4; a += 1) {
        const ni = around[a][0];
        const nj = around[a][1];
        if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
        const nk = nj * cols + ni;
        if (cur[nk]) continue;
        if (diff(nk, mr, mg, mb) <= tol && sigma[nk] <= 12) {
          cur[nk] = 1;
          q[tail] = nk;
          tail += 1;
        }
      }
    }
  }

  /* les tout petits trous fermés sont des artefacts de nettoyage : on les
     rebouche. Les grands trous (l'espace entre le bras et le corps) restent
     des trous — on voit à travers, comme sur l'objet réel */
  {
    const reach = new Uint8Array(n);
    const q = new Int32Array(n);
    let head = 0;
    let tail = 0;
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const k = j * cols + i;
        const border = i === 0 || j === 0 || i === cols - 1 || j === rows - 1;
        if (cur[k] && border && !reach[k]) {
          reach[k] = 1;
          q[tail] = k;
          tail += 1;
        }
      }
    }
    while (head < tail) {
      const k = q[head];
      head += 1;
      const ki = k % cols;
      const kj = (k / cols) | 0;
      const around = [
        [ki + 1, kj],
        [ki - 1, kj],
        [ki, kj + 1],
        [ki, kj - 1]
      ];
      for (let a = 0; a < 4; a += 1) {
        const ni = around[a][0];
        const nj = around[a][1];
        if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
        const nk = nj * cols + ni;
        if (!cur[nk] || reach[nk]) continue;
        reach[nk] = 1;
        q[tail] = nk;
        tail += 1;
      }
    }
    /* composantes de fond enfermées */
    const seen = new Uint8Array(n);
    const small = Math.max(4, Math.round(n * 0.015));
    for (let start = 0; start < n; start += 1) {
      if (!cur[start] || reach[start] || seen[start]) continue;
      const part = [];
      let top = 0;
      const st = [start];
      seen[start] = 1;
      top = 1;
      while (top > 0) {
        top -= 1;
        const k = st[top];
        part.push(k);
        const ki = k % cols;
        const kj = (k / cols) | 0;
        const around = [
          [ki + 1, kj],
          [ki - 1, kj],
          [ki, kj + 1],
          [ki, kj - 1]
        ];
        for (let a = 0; a < 4; a += 1) {
          const ni = around[a][0];
          const nj = around[a][1];
          if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
          const nk = nj * cols + ni;
          if (!cur[nk] || reach[nk] || seen[nk]) continue;
          seen[nk] = 1;
          st[top] = nk;
          top += 1;
        }
      }
      if (part.length <= small) for (let i2 = 0; i2 < part.length; i2 += 1) cur[part[i2]] = 0;
    }
  }

  /* découpe trop petite pour compter : on garde la plaque complète */
  let bgCount = 0;
  for (let k = 0; k < n; k += 1) if (cur[k]) bgCount += 1;
  if (bgCount < n * 0.08) return null;

  /* une seule pièce : un morceau de fond séparé (bande de ciel, reflet)
     ne devient pas un îlot qui flotte à côté de l'objet */
  const comp = new Int32Array(n).fill(-1);
  const stack = new Int32Array(n);
  let best = -1;
  let bestSize = 0;
  let compCount = 0;
  for (let start = 0; start < n; start += 1) {
    if (cur[start] || comp[start] >= 0) continue;
    let size = 0;
    let top = 0;
    stack[top] = start;
    top += 1;
    comp[start] = compCount;
    while (top > 0) {
      top -= 1;
      const k = stack[top];
      size += 1;
      const ki = k % cols;
      const kj = (k / cols) | 0;
      const around = [
        [ki + 1, kj],
        [ki - 1, kj],
        [ki, kj + 1],
        [ki, kj - 1]
      ];
      for (let a = 0; a < 4; a += 1) {
        const ni = around[a][0];
        const nj = around[a][1];
        if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
        const nk = nj * cols + ni;
        if (cur[nk] || comp[nk] >= 0) continue;
        comp[nk] = compCount;
        stack[top] = nk;
        top += 1;
      }
    }
    if (size > bestSize) {
      bestSize = size;
      best = compCount;
    }
    compCount += 1;
  }

  /* rien (ou presque) à découper : on garde la plaque complète */
  if (bestSize < n * 0.15 || bestSize > n * 0.97) return null;
  const mask = new Uint8Array(n);
  for (let k = 0; k < n; k += 1) mask[k] = comp[k] === best ? 1 : 0;
  return mask;
}

/* ImageData → grille de hauteurs, de couleurs et de silhouette (cols × rows) */
/* carte (profondeur, luminosité…) -> grille de cellules du maillage, bilinéaire,
   centres alignés : `depth` vient du modèle, `null` garde la luminance de la photo */
export function resampleMap(map, sw, sh, cols, rows) {
  const out = new Float32Array(cols * rows);
  if (sw === cols && sh === rows) {
    out.set(map);
    return out;
  }
  for (let j = 0; j < rows; j += 1) {
    const sy = Math.min(sh - 1, Math.max(0, ((j + 0.5) / rows) * sh - 0.5));
    const y0 = Math.floor(sy);
    const y1 = Math.min(sh - 1, y0 + 1);
    const fy = sy - y0;
    for (let i = 0; i < cols; i += 1) {
      const sx = Math.min(sw - 1, Math.max(0, ((i + 0.5) / cols) * sw - 0.5));
      const x0 = Math.floor(sx);
      const x1 = Math.min(sw - 1, x0 + 1);
      const fx = sx - x0;
      const a = map[y0 * sw + x0];
      const b = map[y0 * sw + x1];
      const c = map[y1 * sw + x0];
      const d = map[y1 * sw + x1];
      out[j * cols + i] = (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy;
    }
  }
  return out;
}

/* `depth` : carte de profondeur { data, width, height } issue du modèle local
   (src/os/depth.js) — le relief suit la géométrie réelle de la scène au lieu de
   suivre la clarté. Absente ou invalide, on retombe sur la luminance. */
export function heightField(image, cols = GRID_MAX, cap = GRID_MAX * GRID_MAX, depth = null) {
  const { data, width, height } = image;
  const dmap =
    depth && depth.data && depth.width > 1 && depth.height > 1 ? depth : null;
  /* grille bornée en cellules, ratio de la photo préservé */
  let grid = Math.max(2, Math.round(cols));
  let rows = Math.max(2, Math.round((grid * height) / Math.max(1, width)));
  if (grid * rows > cap) {
    grid = Math.max(16, Math.floor(Math.sqrt((cap * width) / Math.max(1, height))));
    rows = Math.max(2, Math.round((grid * height) / Math.max(1, width)));
    if (grid * rows > cap) rows = Math.max(2, Math.floor(cap / grid));
  }
  cols = grid;
  const field = {
    cols,
    rows,
    h: new Float32Array(cols * rows),
    c: new Uint8ClampedArray(cols * rows * 3),
    mask: null
  };
  const alpha = new Uint8Array(cols * rows);
  for (let j = 0; j < rows; j += 1) {
    const sy = Math.min(height - 1, Math.floor(((j + 0.5) / rows) * height));
    for (let i = 0; i < cols; i += 1) {
      const sx = Math.min(width - 1, Math.floor(((i + 0.5) / cols) * width));
      const p = (sy * width + sx) * 4;
      const k = j * cols + i;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      alpha[k] = data[p + 3] === undefined ? 255 : data[p + 3];
      /* moyenne sur un petit voisinage pour adoucir les marches */
      let sum = 0;
      let n = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const x = Math.min(width - 1, Math.max(0, sx + dx));
          const y = Math.min(height - 1, Math.max(0, sy + dy));
          const q = (y * width + x) * 4;
          sum += luminance(data[q], data[q + 1], data[q + 2]);
          n += 1;
        }
      }
      field.h[k] = sum / n;
      field.c[k * 3] = r;
      field.c[k * 3 + 1] = g;
      field.c[k * 3 + 2] = b;
    }
  }
  /* profondeur mesurée par le modèle : elle remplace la luminance comme hauteur,
     tout le reste du pipeline (silhouette, lissage, aplatissements) s'applique pareil */
  if (dmap) field.h.set(resampleMap(dmap.data, dmap.width, dmap.height, cols, rows));
  /* silhouette du sujet (null = garder le rectangle) */
  field.mask = silhouetteMask(cols, rows, field.c, alpha);
  /* relief lisible : lissage puis normalisation du contraste.
     la carte du modèle est rendue par niveaux (sortie quantifiée) : deux passes
     de plus cassent ces paliers sans effacer le galbe des surfaces */
  blurHeights(field.h, cols, rows, dmap ? 5 : 3);
  normalizeHeights(field.h, field.mask);
  flattenBorders(field.h, cols, rows);
  /* bords du sujet nets : le relief ne déforme pas la silhouette */
  if (field.mask) flattenCutEdges(field.h, cols, rows, field.mask);
  /* ciel traité comme ciel : le fond (flood de la découpe) devient un
     plan reculé — ciel et nuages ne fabriquent plus de bosses nées de
     la clarté, seul le sujet garde son relief */
  if (field.mask) {
    for (let k = 0; k < field.h.length; k += 1) if (!field.mask[k]) field.h[k] = 0;
  }
  return field;
}

/* lissage séparable : une photo brute donne un relief bruité (effet « pointillés ») */
function blurHeights(h, cols, rows, passes = 3) {
  const tmp = new Float32Array(h.length);
  for (let pass = 0; pass < passes; pass += 1) {
    /* horizontal */
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const a = h[j * cols + Math.max(0, i - 1)];
        const b = h[j * cols + i];
        const c = h[j * cols + Math.min(cols - 1, i + 1)];
        tmp[j * cols + i] = (a + 2 * b + c) / 4;
      }
    }
    /* vertical */
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const a = tmp[Math.max(0, j - 1) * cols + i];
        const b = tmp[j * cols + i];
        const c = tmp[Math.min(rows - 1, j + 1) * cols + i];
        h[j * cols + i] = (a + 2 * b + c) / 4;
      }
    }
  }
}

/* le bord de la photo reste plat : la silhouette reste un rectangle net,
   au lieu d'une découpe ondulée par le relief */
function flattenBorders(h, cols, rows) {
  const mx = Math.max(1, Math.round(cols * 0.07));
  const my = Math.max(1, Math.round(rows * 0.07));
  const smooth = (t) => t * t * (3 - 2 * t);
  for (let j = 0; j < rows; j += 1) {
    const fy = smooth(Math.min(1, Math.min(j, rows - 1 - j) / my));
    for (let i = 0; i < cols; i += 1) {
      const fx = smooth(Math.min(1, Math.min(i, cols - 1 - i) / mx));
      const m = Math.min(fx, fy);
      const k = j * cols + i;
      h[k] = 0.5 + (h[k] - 0.5) * m;
    }
  }
}

/* étale les hauteurs du SUJET sur toute la plage : le fond découpé (souvent
   très sombre) ne vole pas le contraste au sujet, et rien ne déborde de [0,1] */
function normalizeHeights(h, mask) {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < h.length; i += 1) {
    if (mask && !mask[i]) continue;
    if (h[i] < min) min = h[i];
    if (h[i] > max) max = h[i];
  }
  const span = max - min;
  /* seuil bas : même une photo terne (ciel voilé, capture claire) doit
     donner un relief lisible — sinon elle s'affiche « sans 3D » */
  if (span > 0.006) {
    for (let i = 0; i < h.length; i += 1) h[i] = (h[i] - min) / span;
  }
  if (mask) {
    for (let i = 0; i < h.length; i += 1) {
      if (h[i] < 0) h[i] = 0;
      else if (h[i] > 1) h[i] = 1;
    }
  }
}

/* le long de la découpe, le relief descend en douceur vers le plan de
   fond : la photo garde une silhouette nette au lieu d'un mur brutal */
function flattenCutEdges(h, cols, rows, mask, reach = 3) {
  const n = cols * rows;
  const dist = new Int32Array(n).fill(-1);
  const q = new Int32Array(n);
  let head = 0;
  let tail = 0;
  for (let k = 0; k < n; k += 1) {
    if (mask[k]) continue;
    dist[k] = 0;
    q[tail] = k;
    tail += 1;
  }
  if (!tail) return; // pas de découpe : les bords rectangulaires sont gérés ailleurs
  while (head < tail) {
    const k = q[head];
    head += 1;
    const ki = k % cols;
    const kj = (k / cols) | 0;
    const d = dist[k] + 1;
    const around = [
      [ki + 1, kj],
      [ki - 1, kj],
      [ki, kj + 1],
      [ki, kj - 1]
    ];
    for (let a = 0; a < 4; a += 1) {
      const ni = around[a][0];
      const nj = around[a][1];
      if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
      const nk = nj * cols + ni;
      if (!mask[nk] || dist[nk] >= 0) continue;
      dist[nk] = d;
      q[tail] = nk;
      tail += 1;
    }
  }
  const smooth = (t) => t * t * (3 - 2 * t);
  for (let k = 0; k < n; k += 1) {
    if (!mask[k]) continue;
    const d = dist[k];
    if (d < 1 || d >= reach) continue;
    const m = smooth(d / reach);
    h[k] = h[k] * m;
  }
}

/* grille → maillage d'OBJET fermant :
   • face avant  : le relief texturé de la photo, entière ;
   • dos plat    : un graphite uni, à BACK_Z (deux triangles) — l'arrière
                   d'un objet, pas une seconde impression de la photo ;
   • parois      : le pourtour qui relie les deux, de la photo au graphite —
                   l'épaisseur se voit quand on tourne, sans jamais de trou.
   Le drapeau par sommet « tex » (1 = photo, 0 = dos uni) pilote le shader GPU,
   le rendu logiciel et les couleurs de l'OBJ : les trois restent identiques. */
export function meshFromField(field, depth = DEPTH) {
  const { cols, rows, h, c } = field;
  const ratio = rows / cols;
  const V = [];
  const U = [];
  const N = [];
  const C = [];
  const I = [];
  const AO = [];
  const T = [];
  const front = new Int32Array(cols * rows).fill(-1);
  const stepX = 1 / Math.max(1, cols - 1);
  const stepY = ratio / Math.max(1, rows - 1);
  const px = (i) => i * stepX - 0.5;
  const py = (j) => (0.5 - j / Math.max(1, rows - 1)) * ratio;
  const pu = (i) => i / Math.max(1, cols - 1);
  const pv = (j) => j / Math.max(1, rows - 1);

  /* t = 1 : sommet texturé (photo) ; t = 0 : sommet du dos uni, qui prend la
     teinte graphite — l'OBJ exporté montre donc la même chose que l'écran */
  const push = (x, y, z, u, v, nx, ny, nz, k, a = 1, t = 1) => {
    V.push(x, y, z);
    U.push(u, v);
    N.push(nx, ny, nz);
    if (t > 0.5) C.push(c[k * 3], c[k * 3 + 1], c[k * 3 + 2]);
    else {
      const bk = backColor(v);
      C.push(bk[0], bk[1], bk[2]);
    }
    AO.push(a);
    T.push(t);
    return V.length / 3 - 1;
  };

  /* ombres de contact (cavités) : chaque sommet est comparé à la moyenne
     de son voisinage — un creux s'assombrit, une bossaison reste claire.
     Le relief se lit même de face, sans changer la photo elle-même. */
  const aoG = new Float32Array(cols * rows);
  {
    const R = 2;
    const GAIN = 1.7;
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        let sum = 0;
        let n = 0;
        for (let dj = -R; dj <= R; dj += 1) {
          const jj = j + dj < 0 ? 0 : j + dj >= rows ? rows - 1 : j + dj;
          for (let di = -R; di <= R; di += 1) {
            const ii = i + di < 0 ? 0 : i + di >= cols ? cols - 1 : i + di;
            sum += h[jj * cols + ii];
            n += 1;
          }
        }
        const diff = sum / n - h[j * cols + i];
        aoG[j * cols + i] = 1 - Math.min(0.55, Math.max(0, diff * GAIN));
      }
    }
  }

  /* La photo ENTIERE forme un objet solide : aucune cellule n'est
     supprimée, donc aucun trou quand on tourne (le ciel découpé était
     un passage à travers l'objet — « la version détruite »). Le sujet
     ressort par ses hauteurs : le fond, plus sombre que lui, est aplati
     par la normalisation et forme un plan reculé, pas un vide. */
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const k = j * cols + i;
      const x = px(i);
      const y = py(j);
      const u = pu(i);
      const v = pv(j);
      /* normale = pente de la hauteur (face avant) */
      const hl = h[j * cols + Math.max(0, i - 1)];
      const hr = h[j * cols + Math.min(cols - 1, i + 1)];
      const hu = h[Math.max(0, j - 1) * cols + i];
      const hd = h[Math.min(rows - 1, j + 1) * cols + i];
      const clamp = (t) => (t > 2.5 ? 2.5 : t < -2.5 ? -2.5 : t);
      const sx = clamp(((hr - hl) / (2 * stepX)) * depth * 2.2);
      const sy = clamp(((hd - hu) / (2 * stepY)) * depth * 2.2);
      const len = Math.hypot(sx, sy, 1) || 1;
      front[k] = push(x, y, h[k] - 0.5, u, v, -sx / len, sy / len, 1 / len, k, aoG[k]);
    }
  }

  /* dos : un plan exact — 4 coins et deux triangles suffisent (le z est
     constant, l'interpolation perspective donne le même rendu que la
     grille complète, pour un millième des facettes) */
  const backC = [
    push(px(0), py(0), BACK_Z, 0, 0, 0, 0, -1, 0, 1, 0),
    push(px(cols - 1), py(0), BACK_Z, 1, 0, 0, 0, -1, cols - 1, 1, 0),
    push(px(0), py(rows - 1), BACK_Z, 0, 1, 0, 0, -1, (rows - 1) * cols, 1, 0),
    push(px(cols - 1), py(rows - 1), BACK_Z, 1, 1, 0, 0, -1, rows * cols - 1, 1, 0)
  ];

  /* faces avant : chaque cellule, sans exception — la surface est
     continue d'un bout à l'autre de la photo */
  for (let j = 0; j < rows - 1; j += 1) {
    for (let i = 0; i < cols - 1; i += 1) {
      const a = j * cols + i;
      const b = a + 1;
      const d = a + cols;
      const e = d + 1;
      I.push(front[a], front[d], front[b], front[b], front[d], front[e]);
    }
  }
  /* dos : deux triangles (sens inverse de l'avant) */
  I.push(backC[0], backC[1], backC[2], backC[1], backC[3], backC[2]);

  /* parois : uniquement le pourtour rectangulaire de la photo. Le devant
     est continu (soms partagés) : il n'existe aucun mur interne — les
     anciennes parois de découpe étirent les pixels du bord en rayures
     quand on tournait l'objet. */
  const addWall = (i, j, dir) => {
    let i0;
    let j0;
    let i1;
    let j1;
    let ox;
    let oy;
    if (dir === 0) {
      i0 = i + 1; j0 = j; i1 = i + 1; j1 = j + 1; ox = 1; oy = 0;
    } else if (dir === 1) {
      i0 = i; j0 = j; i1 = i; j1 = j + 1; ox = -1; oy = 0;
    } else if (dir === 2) {
      i0 = i; j0 = j; i1 = i + 1; j1 = j; ox = 0; oy = 1;
    } else {
      i0 = i; j0 = j + 1; i1 = i + 1; j1 = j + 1; ox = 0; oy = -1;
    }
    const k0 = j0 * cols + i0;
    const k1 = j1 * cols + i1;
    if (front[k0] < 0 || front[k1] < 0) return;
    const nl = Math.hypot(ox, oy) || 1;
    const nx = ox / nl;
    const ny = oy / nl;
    const x0 = px(i0);
    const y0 = py(j0);
    const x1 = px(i1);
    const y1 = py(j1);
    const z0 = h[k0] - 0.5;
    const z1 = h[k1] - 0.5;
    const u0 = pu(i0);
    const v0 = pv(j0);
    const u1 = pu(i1);
    const v1 = pv(j1);
    /* sommets dédiés : la paroi a sa propre normale (à plat, vers l'extérieur) ;
       l'ombre de contact suit le relief du bord, puis remise à 1 sur le dos */
    const w0 = push(x0, y0, z0, u0, v0, nx, ny, 0, k0, aoG[k0]);
    const w1 = push(x1, y1, z1, u1, v1, nx, ny, 0, k1, aoG[k1]);
    const w2 = push(x1, y1, BACK_Z, u1, v1, nx, ny, 0, k1, 1, 0);
    const w3 = push(x0, y0, BACK_Z, u0, v0, nx, ny, 0, k0, 1, 0);
    /* orientation : la normale géométrique doit pointer vers l'extérieur */
    const ax = x1 - x0;
    const ay = y1 - y0;
    const az = z1 - z0;
    const bx = x1 - x0;
    const by = y1 - y0;
    const bz = BACK_Z - z0;
    const cx = ay * bz - az * by;
    const cy = az * bx - ax * bz;
    if (cx * nx + cy * ny >= 0) I.push(w0, w1, w2, w0, w2, w3);
    else I.push(w0, w3, w2, w0, w2, w1);
  };

  for (let j = 0; j < rows - 1; j += 1) {
    for (let i = 0; i < cols - 1; i += 1) {
      if (i === 0) addWall(i, j, 1);
      if (i === cols - 2) addWall(i, j, 0);
      if (j === 0) addWall(i, j, 2);
      if (j === rows - 2) addWall(i, j, 3);
    }
  }

  return {
    cols,
    rows,
    ratio,
    depth,
    vertices: new Float32Array(V),
    uvs: new Float32Array(U),
    normals: new Float32Array(N),
    indices: new (I.length > 65535 ? Uint32Array : Uint16Array)(I),
    colors: new Uint8ClampedArray(C),
    ao: new Float32Array(AO),
    tex: new Float32Array(T),
    heights: h,
    vcount: V.length / 3
  };
}

/* fichier OBJ : sommets colorés (v x y z r g b) + facettes triangles */
export function objFromMesh(mesh, { scale = 240, depth = mesh.depth || DEPTH } = {}) {
  const { vertices, colors, indices, cols, rows } = mesh;
  const vcount = mesh.vcount || vertices.length / 3;
  const out = [
    '# Photo 3D — modele genere par Samuel OS (portfolio de MEGHARBA SAMOU)',
    '# sommets : couleur par sommet (r g b dans 0-1), facettes : triangles',
    '# objet ferme : face avant en relief, dos uni (graphite), parois = epaisseur',
    `# grille : ${cols} x ${rows} — ${vcount} sommets`,
    ''
  ];
  const fmt = (n) => (Math.abs(n) < 1e-6 ? '0' : n.toFixed(4).replace(/0+$/, '').replace(/\.$/, ''));
  for (let k = 0; k < vcount; k += 1) {
    out.push(
      `v ${fmt(vertices[k * 3] * scale)} ${fmt(vertices[k * 3 + 1] * scale)} ${fmt(
        vertices[k * 3 + 2] * depth * scale
      )} ${(colors[k * 3] / 255).toFixed(3)} ${(colors[k * 3 + 1] / 255).toFixed(3)} ${(
        colors[k * 3 + 2] / 255
      ).toFixed(3)}`
    );
  }
  for (let t = 0; t < indices.length; t += 3) {
    out.push(`f ${indices[t] + 1} ${indices[t + 1] + 1} ${indices[t + 2] + 1}`);
  }
  return out.join('\n') + '\n';
}

/* ==========================================================================
   Caméra, studio et rendu de secours
   La scène est d'abord confiée à la carte graphique (WebGL). Si un pilote
   refuse de dessiner, on la rend ici, en JavaScript : la photo reste visible,
   sans dépendre de la carte graphique.
   ========================================================================== */

export const FOV = (40 * Math.PI) / 180; // champ de vision de la caméra
export const CAM_DIST = 3.0; // recul de la caméra

/* matrices 4×4 en colonnes */
export const perspective = (fovy, aspect, near, far) => {
  const f = 1 / Math.tan(fovy / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0
  ]);
};

export const mul4 = (a, b) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c += 1) {
    for (let r = 0; r < 4; r += 1) {
      let s = 0;
      for (let k = 0; k < 4; k += 1) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  }
  return o;
};

export const rotY = (a) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
};

export const rotX = (a) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
};

export const scaleM = (s) => new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]);
export const translateZ = (z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, z, 1]);

/* caméra : place l'objet au centre, à la bonne taille pour la fenêtre */
export function camera(aspect, yaw, pitch, ratio, zoom = 1) {
  const rot = mul4(rotX(pitch), rotY(yaw));
  const visH = 2 * CAM_DIST * Math.tan(FOV / 2);
  const visW = visH * aspect;
  const s = Math.min(visW * 0.82, (visH * 0.80) / Math.max(0.05, ratio)) * zoom;
  const mvp = mul4(perspective(FOV, aspect, 0.1, 20), mul4(translateZ(-CAM_DIST), mul4(rot, scaleM(s))));
  return { mvp, rot };
}

/* fond du studio : dégradé radial, centre clair → bords sombres.
   Le shader WebGL et le rendu logiciel partagent EXACTEMENT cette formule. */
export function studioColor(u, v) {
  const dx = u - 0.5;
  const dy = v - 0.5;
  let d = Math.sqrt(dx * dx + dy * dy) / 0.62;
  if (d > 1) d = 1;
  const t = d * d * (3 - 2 * d);
  return [Math.round(20 - 13 * t), Math.round(28 - 18 * t), Math.round(36 - 22 * t)];
}

/* lumières du studio, reprises à l'identique dans le shader :
   clair principal (gauche haute), remplissage (contre-jour doux) */
const KEY = [-0.5, 0.65, 0.8];
const FILL = [0.6, -0.25, 0.45];
const norm3 = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/* ombre douce : un ovale noir transparent posé sous l'objet, sans z-buffer
   (l'objet est toujours dessiné par-dessus) */
function paintShadow(out, width, height, ratio, pitch, zoom) {
  const { mvp } = camera(width / height, 0, 0, ratio, zoom);
  const yBot = -(ratio / 2) * Math.cos(pitch) - 0.06;
  const quad = [
    [-0.95, -0.45, 0, 0],
    [0.95, -0.45, 1, 0],
    [0.95, 0.45, 1, 1],
    [-0.95, 0.45, 0, 1]
  ];
  const sx = [];
  const sy = [];
  for (let q = 0; q < 4; q += 1) {
    const qx = quad[q][0];
    const qz = quad[q][1];
    const cx = mvp[0] * qx + mvp[4] * yBot + mvp[8] * qz + mvp[12];
    const cy = mvp[1] * qx + mvp[5] * yBot + mvp[9] * qz + mvp[13];
    const cw = mvp[3] * qx + mvp[7] * yBot + mvp[11] * qz + mvp[15];
    if (cw <= 1e-6) return;
    sx.push((cx * (1 / cw) * 0.5 + 0.5) * width);
    sy.push((1 - (cy * (1 / cw) * 0.5 + 0.5)) * height);
  }
  const tris = [
    [0, 1, 2],
    [0, 2, 3]
  ];
  for (let t = 0; t < 2; t += 1) {
    const ia = tris[t][0];
    const ib = tris[t][1];
    const ic = tris[t][2];
    const x0 = sx[ia];
    const y0 = sy[ia];
    const x1 = sx[ib];
    const y1 = sy[ib];
    const x2 = sx[ic];
    const y2 = sy[ic];
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(area) < 1e-9) continue;
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    const maxX = Math.min(width - 1, Math.ceil(Math.max(x0, x1, x2)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const maxY = Math.min(height - 1, Math.ceil(Math.max(y0, y1, y2)));
    const ua = quad[ia][2];
    const va = quad[ia][3];
    const ub = quad[ib][2];
    const vb = quad[ib][3];
    const uc = quad[ic][2];
    const vc = quad[ic][3];
    for (let py = minY; py <= maxY; py += 1) {
      const cyy = py + 0.5;
      for (let px = minX; px <= maxX; px += 1) {
        const cxx = px + 0.5;
        const w0 = ((x1 - cxx) * (y2 - cyy) - (x2 - cxx) * (y1 - cyy)) / area;
        const w1 = ((x2 - cxx) * (y0 - cyy) - (x0 - cxx) * (y2 - cyy)) / area;
        const w2 = ((x0 - cxx) * (y1 - cyy) - (x1 - cxx) * (y0 - cyy)) / area;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const u = w0 * ua + w1 * ub + w2 * uc;
        const v = w0 * va + w1 * vb + w2 * vc;
        const r = Math.hypot(u - 0.5, v - 0.5) * 2;
        let k = (r - 0.15) / 0.85;
        if (k < 0) k = 0;
        else if (k > 1) k = 1;
        const soft = k * k * (3 - 2 * k);
        const alpha = (1 - soft) * 0.45;
        const o = (py * width + px) * 4;
        const keep = 1 - alpha;
        out[o] *= keep;
        out[o + 1] *= keep;
        out[o + 2] *= keep;
      }
    }
  }
}

/* rendu logiciel : fond studio + ombre, puis triangles texturés, triés par
   profondeur, avec culling des faces tournées vers l'arrière */
export function renderRelief(mesh, photo, width, height, { yaw, pitch, depth = DEPTH, zoom = 1 }) {
  const out = new Uint8ClampedArray(width * height * 4);
  /* fond : le même dégradé que le shader */
  for (let y = 0; y < height; y += 1) {
    const v = (y + 0.5) / height;
    for (let x = 0; x < width; x += 1) {
      const col = studioColor((x + 0.5) / width, v);
      const o = (y * width + x) * 4;
      out[o] = col[0];
      out[o + 1] = col[1];
      out[o + 2] = col[2];
      out[o + 3] = 255;
    }
  }
  if (!mesh || !width || !height) return out;

  const { mvp, rot } = camera(width / height, yaw, pitch, mesh.ratio, zoom);
  const { vertices, uvs, normals, indices, colors } = mesh;
  const n = mesh.vcount || vertices.length / 3;
  const sx = new Float32Array(n);
  const sy = new Float32Array(n);
  const invw = new Float32Array(n);
  const zc = new Float32Array(n);
  const lit = new Float32Array(n);
  const spec = new Float32Array(n);
  const aoA = mesh.ao && mesh.ao.length === n ? mesh.ao : null;
  const texA = mesh.tex && mesh.tex.length === n ? mesh.tex : null;
  const key = norm3(KEY);
  const fill = norm3(FILL);
  const half = norm3([key[0], key[1], key[2] + 1]);

  for (let k = 0; k < n; k += 1) {
    const x = vertices[k * 3];
    const y = vertices[k * 3 + 1];
    const z = vertices[k * 3 + 2] * depth;
    const cx = mvp[0] * x + mvp[4] * y + mvp[8] * z + mvp[12];
    const cy = mvp[1] * x + mvp[5] * y + mvp[9] * z + mvp[13];
    const cz = mvp[2] * x + mvp[6] * y + mvp[10] * z + mvp[14];
    const cw = mvp[3] * x + mvp[7] * y + mvp[11] * z + mvp[15];
    const iw = cw > 1e-6 ? 1 / cw : 0;
    invw[k] = iw;
    zc[k] = cz * iw;
    sx[k] = (cx * iw * 0.5 + 0.5) * width;
    sy[k] = (1 - (cy * iw * 0.5 + 0.5)) * height;
    const nx = normals[k * 3];
    const ny = normals[k * 3 + 1];
    const nz = normals[k * 3 + 2];
    const wx = rot[0] * nx + rot[4] * ny + rot[8] * nz;
    const wy = rot[1] * nx + rot[5] * ny + rot[9] * nz;
    const wz = rot[2] * nx + rot[6] * ny + rot[10] * nz;
    const d1 = Math.max(0, Math.min(1, wx * key[0] + wy * key[1] + wz * key[2]));
    const d2 = Math.max(0, Math.min(1, wx * fill[0] + wy * fill[1] + wz * fill[2]));
    lit[k] = 0.55 + 0.52 * d1 + 0.16 * d2;
    const dh = Math.max(0, Math.min(1, wx * half[0] + wy * half[1] + wz * half[2]));
    spec[k] = Math.pow(dh, 30) * 56; // reflet, déjà exprimé en 0-255
  }

  paintShadow(out, width, height, mesh.ratio, pitch, zoom);

  const zbuf = new Float32Array(width * height).fill(Infinity);
  const tw = photo && photo.width ? photo.width : 0;
  const th = photo && photo.height ? photo.height : 0;
  const tex = tw ? photo.data : null;

  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t];
    const b = indices[t + 1];
    const c = indices[t + 2];
    if (!invw[a] || !invw[b] || !invw[c]) continue;
    /* pas de culling : le shader GPU dessine toutes les faces, le repli
       logiciel doit faire pareil — un triangle vu en coupe était retiré
       et laissait passer le fond (aiguilles noires) à sa place */
    const x0 = sx[a], y0 = sy[a], x1 = sx[b], y1 = sy[b], x2 = sx[c], y2 = sy[c];
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (area > -1e-9 && area < 1e-9) continue;
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    const maxX = Math.min(width - 1, Math.ceil(Math.max(x0, x1, x2)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const maxY = Math.min(height - 1, Math.ceil(Math.max(y0, y1, y2)));
    /* barycentrique sous la forme K + cxx·D : deux multiplications de
       moins par coordonnée et par pixel — le repli logiciel reste dans
       son budget de temps */
    const inv = 1 / area;
    /* triangle entièrement dos (t=0) : aucune lecture de texture, et un
       triangle entièrement avant : aucun mélange — le mélange par pixel ne
       concerne que les parois, où la photo vire au graphite */
    const tsum = texA ? texA[a] + texA[b] + texA[c] : 3;
    const plain = tsum === 0;
    const C0 = x1 * y2 - x2 * y1;
    const D0 = y1 - y2;
    const E0 = x2 - x1;
    const C1 = x2 * y0 - x0 * y2;
    const D1 = y2 - y0;
    const E1 = x0 - x2;
    const C2 = x0 * y1 - x1 * y0;
    const D2 = y0 - y1;
    const E2 = x1 - x0;
    for (let py = minY; py <= maxY; py += 1) {
      const cyy = py + 0.5;
      const K0 = C0 + cyy * E0;
      const K1 = C1 + cyy * E1;
      const K2 = C2 + cyy * E2;
      for (let px = minX; px <= maxX; px += 1) {
        const cxx = px + 0.5;
        const w0 = (K0 + cxx * D0) * inv;
        const w1 = (K1 + cxx * D1) * inv;
        const w2 = (K2 + cxx * D2) * inv;
        /* epsilon : un centre de pixel pile sur l'arête partagée doit
           être accepté par au moins un des deux triangles (l'arrondi du
           produit par l'inverse diffère d'une unité ulp de la division) */
        if (w0 < -1e-7 || w1 < -1e-7 || w2 < -1e-7) continue;
        const o = py * width + px;
        const zz = w0 * zc[a] + w1 * zc[b] + w2 * zc[c];
        if (zz >= zbuf[o]) continue;
        const iw = w0 * invw[a] + w1 * invw[b] + w2 * invw[c];
        if (!iw) continue;
        zbuf[o] = zz;
        const li = w0 * lit[a] + w1 * lit[b] + w2 * lit[c];
        const sp = w0 * spec[a] + w1 * spec[b] + w2 * spec[c];
        let r;
        let g;
        let b2;
        if (tw && !plain) {
          const u = (w0 * uvs[a * 2] * invw[a] + w1 * uvs[b * 2] * invw[b] + w2 * uvs[c * 2] * invw[c]) / iw;
          const v = (w0 * uvs[a * 2 + 1] * invw[a] + w1 * uvs[b * 2 + 1] * invw[b] + w2 * uvs[c * 2 + 1] * invw[c]) / iw;
          let tx = (u * tw) | 0;
          let ty = (v * th) | 0;
          if (tx < 0) tx = 0;
          else if (tx >= tw) tx = tw - 1;
          if (ty < 0) ty = 0;
          else if (ty >= th) ty = th - 1;
          const ti = (ty * tw + tx) * 4;
          r = tex[ti];
          g = tex[ti + 1];
          b2 = tex[ti + 2];
          if (texA && tsum < 3) {
            /* paroi : la tranche vire de la photo (sommet avant) au graphite
               (sommet du dos), exactement comme le mélange du shader */
            const tv = w0 * texA[a] + w1 * texA[b] + w2 * texA[c];
            const kr = w0 * colors[a * 3] + w1 * colors[b * 3] + w2 * colors[c * 3];
            const kg =
              w0 * colors[a * 3 + 1] + w1 * colors[b * 3 + 1] + w2 * colors[c * 3 + 1];
            const kb =
              w0 * colors[a * 3 + 2] + w1 * colors[b * 3 + 2] + w2 * colors[c * 3 + 2];
            r = r + (kr - r) * (1 - tv);
            g = g + (kg - g) * (1 - tv);
            b2 = b2 + (kb - b2) * (1 - tv);
          }
        } else {
          /* dos uni (ou pas de photo lisible) : la couleur du sommet suffit */
          r = w0 * colors[a * 3] + w1 * colors[b * 3] + w2 * colors[c * 3];
          g = w0 * colors[a * 3 + 1] + w1 * colors[b * 3 + 1] + w2 * colors[c * 3 + 1];
          b2 = w0 * colors[a * 3 + 2] + w1 * colors[b * 3 + 2] + w2 * colors[c * 3 + 2];
        }
        /* ombres de contact : les creux assombrissent la photo */
        const av = aoA ? w0 * aoA[a] + w1 * aoA[b] + w2 * aoA[c] : 1;
        out[o * 4] = (r * li + sp) * av;
        out[o * 4 + 1] = (g * li + sp) * av;
        out[o * 4 + 2] = (b2 * li + sp) * av;
        out[o * 4 + 3] = 255;
      }
    }
  }
  return out;
}
