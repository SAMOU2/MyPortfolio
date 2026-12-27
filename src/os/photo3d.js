/* ==========================================================================
   Photo 3D — d'une photo à un objet trois dimensions.
   • la photo est lue pixel par pixel : sa **luminance** devient une hauteur,
     donc un relief (les zones claires ressortent, les sombres s'enfoncent) ;
   • le fond uniforme de la photo est **reconnu et découpé** : l'objet a une
     vraie silhouette, un **dos à l'endroit** et une **tranche** qui ferme l'objet — ce n'est plus
     une plaque ondulée, on tourne autour d'un objet ;
   • la scène est présentée comme un studio : fond en dégradé, **ombre douce**
     sous l'objet, lumière à trois sources (clair principal, remplissage,
     contour) et rotation lente automatique ;
   • « Télécharger » écrit un vrai fichier **OBJ** (sommets + couleurs),
     lisible dans Blender, MeshLab, Windows 3D Viewer, etc.
   Aucune bibliothèque : ni three.js, ni dépendance — seulement des maths.
   ========================================================================== */

export const GRID_MAX = 256; // sommets par côté au maximum (finesse du relief et de la silhouette)
/* ==========================================================================
   MATIÈRE — une seule source de vérité
   Le rendu WebGL (calculé par fragment) et le rendu logiciel (calculé par
   sommet) sont deux rasteriseurs DIFFÉRENTS : dès qu'un coefficient est écrit
   deux fois, ils finissent par montrer deux objets différents. Les valeurs
   sont donc déclarées ici, et le code GLSL est GÉNÉRÉ depuis ces mêmes valeurs
   par glslSurface() — l'application n'écrit plus sa propre formule de lumière.
   ========================================================================== */

/* à quoi appartient un sommet : la face imprimée, le verso, la tranche */
export const SURF = { FACE: 0, BACK: 1, RIM: 2 };

export const MATERIAL = {
  /* lumière : ambiant + clé adoucie + remplissage + lumière de contour */
  base: 0.5,
  key: 0.52,
  fill: 0.16,
  wrap: 0.1, /* half-lambert : sans cela le terminateur est brutal, avec trop
                de gain l'objet devient plat — mesuré à 0,25 les creux se
                relevaient trop et le modelé disparaissait */
  edge: 0.2, /* liseré : sépare l'objet du fond sans ombre portée */
  edgePow: 2.5,
  /* reflet : la face est un tirage brillant, le dos un vinyle mat, la tranche
     n'est pas imprimée — elle reste mate */
  spec: 0.22,
  specBack: 0.07,
  specCut: 0.04,
  specPow: 30,
  /* verso : la même image vue à travers le support — dé-saturée, tiédie,
     légèrement foncée. Elle reste LISIBLE (un panneau uni ne compterait pas
     comme du volume) sans dupliquer la face au pixel près */
  backMix: 0.45,
  backTint: [0.86, 0.84, 0.8],
  backShade: 0.9,
  /* tranche : blanc cassé de découpe, rapporté au bord réel de la photo */
  cutMix: 0.6
};

/* Le bloc de calcul GLSL, écrit depuis MATERIAL — pas recopié à la main.
   `n` = normale en vue, `vMat.xy` = (poids verso, poids tranche) interpolés,
   `uCut` = couleur de découpe. Attend L1, L2, V, vUV, vAO, uTex déjà déclarés. */
export function glslSurface(M = MATERIAL) {
  /* '3' est un entier en GLSL ES : pow(float, int) est refusé par le
     compilateur, donc tout nombre entier reçoit un '.0' — sinon le shader
     tombe au chargement et l'écran devient noir */
  const f = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v));
  return [
    '    float d1 = max(dot(n, L1), 0.0);',
    '    float d2 = max(dot(n, L2), 0.0);',
    '    float d1w = (d1 + ' + f(M.wrap) + ') / (1.0 + ' + f(M.wrap) + ');',
    '    float edge = pow(1.0 - clamp(n.z, 0.0, 1.0), ' + f(M.edgePow) + ');',
    '    float lit = ' + f(M.base) + ' + ' + f(M.key) + ' * d1w + ' + f(M.fill) + ' * d2 + ' + f(M.edge) + ' * edge;',
    '    float specK = mix(mix(' + f(M.spec) + ', ' + f(M.specBack) + ', vMat.x), ' + f(M.specCut) + ', vMat.y);',
    '    float sp = pow(max(dot(n, normalize(L1 + V)), 0.0), ' + f(M.specPow) + ') * specK;',
    '    vec4 t = texture2D(uTex, vUV);',
    '    vec3 c = t.rgb;',
    '    float lum = dot(c, vec3(0.299, 0.587, 0.114));',
    '    vec3 back = vec3(lum) * vec3(' + f(M.backTint[0]) + ', ' + f(M.backTint[1]) + ', ' + f(M.backTint[2]) + ') * ' + f(M.backShade) + ';',
    '    c = mix(c, back, vMat.x);',
    '    c = mix(c, uCut, vMat.y);',
    '    gl_FragColor = vec4((c * lit + vec3(sp)) * vAO, 1.0);'
  ].join('\n');
}

/* Grille du rendu logiciel de secours : le sticker est un volume fermé, donc
   deux fois plus de sommets qu'une surface seule. 96² cells mesurent 35 ms en
   médiane et 52 ms au pire sur une image 900×600, budget 60 ms tenu ; la carte
   graphique, elle, garde GRID_MAX. */
export const CPU_GRID = 96;
export const DEPTH = 0.12; // profondeur par défaut : un objet lisible, photo fidèle
/* Façon « sticker » (comme les autocollants 3D découpés au laser) : le dos est
   la **même surface, reprise dans le même gabarit et reculée vers l'arrière** —
   empreinte identique, épaisseur constante partout : ni plaque plate, ni lentille
   déformée, ni intérieur creux quand on tourne, et surtout pas cette seconde
   paroi texturée qui doublonnait le sujet quand on décalait le dos le long de sa
   normale. Le dos porte la photo lisible à l'endroit (UV retournées) et son
   relief en creux, comme une pièce emboutie.
   STICKER_T : cette épaisseur, exprimée en largeur de photo (0,06 = 6 %),
   indépendante du réglage « Relief ». */
export const STICKER_T = 0.06;
/* Ampleur du bombage du dos, 1 = miroir parfait de la face. Un miroir complet
   rend un objet épais de (STICKER_T + 2 · relief) au sommet du sujet : à 0,55 le
   dos reste clearly bombé mais l'objet tient dans le cadre quand on le tourne. */
export const STICKER_DOME = 0.55;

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
  /* l'ombre portée n'est pas une bosse : sur la luminance seule, on retire la
     part très basse fréquence du signal avant d'étirer le contraste */
  separateShading(field.h, cols, rows, dmap ? 1 : 0.45);
  normalizeHeights(field.h, field.mask);
  /* aucune falaille : 10 % de la hauteur par cellule, la falaise devient rampe */
  /* aucune falaille. La borne est une PENTE, pas un pas absolu : une cellule
     vaut 1 / cols de la largeur et le relief complet vaut `depth`, donc imposer
     0,03 par cellule sur une grille de 256 interdit les pentes proches de 45°
     qui font se replier la coque sur elle-même — alors que la même valeur sur
     une petite grille écraserait un relief parfaitement net. */
  limitSlope(field.h, cols, rows, Math.min(0.5, 5.8 / Math.max(cols, rows)));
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

/* pente maximale par cellule.
   Une carte de luminance (ou un masque de silhouette) produit des falaises :
   une cellule passe du fond au sommet en un seul pas. Trois conséquences, toutes
   visibles : la coque se replie sur elle-même à l'oblique (points noirs quand le
   rendu écarte les faces détournées), le contour fait des marches d'escalier, et
   l'ombre portée devient un gradin. On borne donc la différence entre deux
   cellules voisines, en plusieurs passes : la falaise devient une rampe, la
   silhouette garde sa place, et le sujet ne perd pas sa hauteur moyenne. */
function limitSlope(h, cols, rows, maxStep, passes = 3) {
  if (!(maxStep > 0)) return;
  const n = cols * rows;
  const tmp = new Float32Array(n);
  for (let p = 0; p < passes; p += 1) {
    tmp.set(h);
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const k = j * cols + i;
        let v = tmp[k];
        if (i > 0) {
          const d = v - tmp[k - 1];
          if (d > maxStep) v = tmp[k - 1] + maxStep;
          else if (d < -maxStep) v = tmp[k - 1] - maxStep;
        }
        if (i < cols - 1) {
          const d = v - tmp[k + 1];
          if (d > maxStep) v = Math.min(v, tmp[k + 1] + maxStep);
          else if (d < -maxStep) v = Math.max(v, tmp[k + 1] - maxStep);
        }
        if (j > 0) {
          const d = v - tmp[k - cols];
          if (d > maxStep) v = Math.min(v, tmp[k - cols] + maxStep);
          else if (d < -maxStep) v = Math.max(v, tmp[k - cols] - maxStep);
        }
        if (j < rows - 1) {
          const d = v - tmp[k + cols];
          if (d > maxStep) v = Math.min(v, tmp[k + cols] + maxStep);
          else if (d < -maxStep) v = Math.max(v, tmp[k + cols] - maxStep);
        }
        h[k] = v;
      }
    }
  }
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
/* Aplatir le bord au PLAN MÉDIAN (0,5). Impressionnant au premier essai : le
   ramener à 0 rendait la tranche exactement STICKER_T de profil — mais le
   remblai devient une falaise, des facettes se retournent, l'élimination des
   faces arrière laisse alors voir à travers l'objet (vide mesuré, photo claire :
   bande noire le long du bord sur la vue de dos). Le plan médian coûte plus épais
   à l'arête, et garde le volume étanche : c'est le bon échange. */
const BORDER_LEVEL = 0.5;

function flattenBorders(h, cols, rows, level = BORDER_LEVEL) {
  const mx = Math.max(1, Math.round(cols * 0.07));
  const my = Math.max(1, Math.round(rows * 0.07));
  const smooth = (t) => t * t * (3 - 2 * t);
  for (let j = 0; j < rows; j += 1) {
    const fy = smooth(Math.min(1, Math.min(j, rows - 1 - j) / my));
    for (let i = 0; i < cols; i += 1) {
      const fx = smooth(Math.min(1, Math.min(i, cols - 1 - i) / mx));
      const m = Math.min(fx, fy);
      const k = j * cols + i;
      h[k] = level + (h[k] - level) * m;
    }
  }
}

/* étale les hauteurs du SUJET sur toute la plage : le fond découpé (souvent
   très sombre) ne vole pas le contraste au sujet, et rien ne déborde de [0,1] */
/* séparer la FORME de l'OMBRAGE.
   Une ombre portée, un vignettage ou un ciel voilé sont des dégradés larges et
   doux : la luminance y voit une hauteur, et l'objet se couvre de ballons
   terrassés qui n'existent pas dans la scène. Un flou très large isole cette
   part « fondée » ; on n'en garde qu'une fraction (keepLow) — assez pour que le
   sujet reste une masse distincte, pas assez pour que son ombre devienne un relief.
   Les arêtes, elles, survivent intactes : c'est elles qui donnent la forme.
   Avec une carte de profondeur mesurée, il n'y a pas d'ombrage à retirer :
   keepLow vaut 1, la carte est laissée telle quelle. */
function separateShading(h, cols, rows, keepLow) {
  if (!(keepLow < 1)) return;
  const low = Float32Array.from(h);
  blurHeights(low, cols, rows, 14);
  for (let i = 0; i < h.length; i += 1) h[i] = keepLow * low[i] + (h[i] - low[i]);
}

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

/* grille → maillage de SURFACE en relief :
   • une seule face, celle de la photo, entière ;
   • vue des DEUX côtés : le shader GPU comme le rendu logiciel retournent la
     normale quand on regarde le verso, donc le dos est éclairé lui aussi —
     le relief se lit en tournant, sans jamais de panneau derrière ;
   • aucun trou : chaque cellule est remplie, le fond de l'image est simplement
     plus enfoncé que le sujet.
   C'est aussi ce que produit l'OBJ : la surface seule, recto-verso. */
/* ============================================================ ORIENTATION
   Le maillage est monté pièce par pièce (face, dos, tranche) : il peut être
   fermé tout en ayant deux faces voisines qui parcourent l'arête partagée dans
   le MÊME sens. L'objet n'a alors plus d'« extérieur » défini : l'élimination
   des faces détournées perce des fentes, et l'OBJ importé ailleurs a des
   normales retournées. La passe ci-dessous répare cela une fois pour toutes :

   1. soudure des sommets par position (la tranche duplique les siens) ;
   2. parcours des faces adjacentes, en inversant celles qu'il faut pour que
      chaque arête soit parcourue en sens opposés par ses deux faces ;
   3. aucune inversion globale : la convention du recto est déjà celle du
      rasteriseur, on ne touche qu'aux incohérences locales.
   Renvoie le nombre de faces encore incohérentes (0 = volume clos et orienté). */
export function orientMesh(vertices, indices, vcount) {
  const faces = Math.floor(indices.length / 3);
  /* 1. soudure */
  const weld = new Map();
  const w = new Int32Array(vcount);
  let wid = 0;
  for (let k = 0; k < vcount; k += 1) {
    const key =
      Math.round(vertices[k * 3] * 1e4) +
      '|' +
      Math.round(vertices[k * 3 + 1] * 1e4) +
      '|' +
      Math.round(vertices[k * 3 + 2] * 1e4);
    let id = weld.get(key);
    if (id === undefined) {
      id = wid;
      weld.set(key, id);
      wid += 1;
    }
    w[k] = id;
  }
  /* 2. paires de faces qui partagent une arête, avec le sens de chacun */
  const seen = new Map();
  const faceA = [];
  const faceB = [];
  const dirA = [];
  const dirB = [];
  for (let t = 0; t < faces; t += 1) {
    const a = w[indices[t * 3]];
    const b = w[indices[t * 3 + 1]];
    const c = w[indices[t * 3 + 2]];
    const tri = [a, b, c];
    for (let e = 0; e < 3; e += 1) {
      const p = tri[e];
      const q = tri[(e + 1) % 3];
      const dir = p < q ? 1 : -1;
      const key = (p < q ? p : q) * wid + (p < q ? q : p);
      const prev = seen.get(key);
      if (prev === undefined) seen.set(key, t * 2 + (dir === 1 ? 0 : 1));
      else {
        seen.delete(key);
        faceA.push(prev >> 1);
        faceB.push(t);
        dirA.push(prev % 2 === 0 ? 1 : -1);
        dirB.push(dir);
      }
    }
  }
  const adj = new Array(faces);
  for (let i = 0; i < faceA.length; i += 1) {
    if (!adj[faceA[i]]) adj[faceA[i]] = [];
    adj[faceA[i]].push(i << 1);
    if (!adj[faceB[i]]) adj[faceB[i]] = [];
    adj[faceB[i]].push((i << 1) | 1);
  }
  const sign = new Int8Array(faces);
  const queue = new Int32Array(faces);
  let conflicts = 0;
  for (let start = 0; start < faces; start += 1) {
    if (sign[start] !== 0) continue;
    sign[start] = 1;
    let head = 0;
    let tail = 0;
    queue[tail] = start;
    tail += 1;
    while (head < tail) {
      const f = queue[head];
      head += 1;
      const list = adj[f];
      if (!list) continue;
      for (let j = 0; j < list.length; j += 1) {
        const li = list[j] >> 1;
        const mine = list[j] & 1;
        const other = mine === 0 ? faceB[li] : faceA[li];
        const dSelf = mine === 0 ? dirA[li] : dirB[li];
        const dOther = mine === 0 ? dirB[li] : dirA[li];
        /* signe[f] * dSelf + signe[other] * dOther doit faire 0 */
        const want = -sign[f] * dSelf * dOther;
        if (sign[other] === 0) {
          sign[other] = want;
          queue[tail] = other;
          tail += 1;
        } else if (sign[other] !== want) conflicts += 1;
      }
    }
  }
  let flipped = 0;
  for (let t = 0; t < faces; t += 1) {
    if (sign[t] === -1) {
      const tmp = indices[t * 3 + 1];
      indices[t * 3 + 1] = indices[t * 3 + 2];
      indices[t * 3 + 2] = tmp;
      flipped += 1;
    }
  }
  orientMesh.flipped = flipped;
  return conflicts;
}

/* Vérification indépendante du volume clos : soudure, arêtes non partagées
   (trou), arêtes parcourues deux fois dans le même sens (face retournée),
   faces isolées. Utilisé par le test de fumée — le drapeau `closed` seul ne
   prouve rien. */
export function meshReport(mesh) {
  const V = mesh.vertices;
  const vcount = mesh.vcount || V.length / 3;
  /* soudure complète d'abord : la clé d'une arête dépend du nombre total de
     sommets soudus, il doit être fixe avant de compter */
  const weld = new Map();
  const w = new Int32Array(vcount);
  let wid = 0;
  for (let k = 0; k < vcount; k += 1) {
    const key =
      Math.round(V[k * 3] * 1e4) +
      '|' +
      Math.round(V[k * 3 + 1] * 1e4) +
      '|' +
      Math.round(V[k * 3 + 2] * 1e4);
    let id = weld.get(key);
    if (id === undefined) {
      id = wid;
      weld.set(key, id);
      wid += 1;
    }
    w[k] = id;
  }
  const E = new Map();
  const faces = Math.floor(mesh.indices.length / 3);
  for (let t = 0; t < faces; t += 1) {
    const tri = [w[mesh.indices[t * 3]], w[mesh.indices[t * 3 + 1]], w[mesh.indices[t * 3 + 2]]];
    for (let e = 0; e < 3; e += 1) {
      const p = tri[e];
      const q = tri[(e + 1) % 3];
      const key = (p < q ? p : q) * wid + (p < q ? q : p);
      E.set(key, (E.get(key) || 0) + (p < q ? 1 : -1));
    }
  }
  let open = 0;
  let same = 0;
  for (const v of E.values()) {
    if (v === 0) continue;
    if (Math.abs(v) === 1) open += 1;
    else same += 1;
  }
  return { welded: wid, edges: E.size, open, flipped: same, faces };
}

export function meshFromField(field, depth = DEPTH) {
  const { cols, rows, h, c } = field;
  const ratio = rows / cols;
  const V = [];
  const U = [];
  const N = [];
  const C = [];
  const I = [];
  const AO = [];
  const nxA = new Float32Array(cols * rows);
  const nyA = new Float32Array(cols * rows);
  const nzA = new Float32Array(cols * rows);
  const stepX = 1 / Math.max(1, cols - 1);
  const stepY = ratio / Math.max(1, rows - 1);
  const px = (i) => i * stepX - 0.5;
  const py = (j) => (0.5 - j / Math.max(1, rows - 1)) * ratio;
  const pu = (i) => i / Math.max(1, cols - 1);
  const pv = (j) => j / Math.max(1, rows - 1);

  /* couleur de la tranche : un blanc cassé de découpe vinyle, mélangé au bord
     réel de la photo — une tranche purement grise ferait plaquage, une tranche
     prise au pixel du bord (comme avant) étirait la photo sur la coupe */
  const tone = MATERIAL.backTint;
  let br = 0;
  let bg = 0;
  let bb = 0;
  let bn = 0;
  for (let j = 0; j < rows; j += 1) {
    const k0 = j * cols;
    for (const k of [k0, k0 + cols - 1]) {
      br += c[k * 3];
      bg += c[k * 3 + 1];
      bb += c[k * 3 + 2];
      bn += 1;
    }
  }
  for (let i = 0; i < cols; i += 1) {
    const k0 = (rows - 1) * cols + i;
    for (const k of [i, k0]) {
      br += c[k * 3];
      bg += c[k * 3 + 1];
      bb += c[k * 3 + 2];
      bn += 1;
    }
  }
  const cm = MATERIAL.cutMix;
  const cutColor = bn
    ? [
        Math.round(cm * tone[0] * 255 + (1 - cm) * (br / bn)),
        Math.round(cm * tone[1] * 255 + (1 - cm) * (bg / bn)),
        Math.round(cm * tone[2] * 255 + (1 - cm) * (bb / bn))
      ]
    : [Math.round(tone[0] * 255), Math.round(tone[1] * 255), Math.round(tone[2] * 255)];

  /* matière par sommet : (poids verso, poids tranche) — le shader comme le
     rendu logiciel lisent ces deux nombres, rien n'est déduit de la géométrie */
  const MAT = [];
  const push = (x, y, z, u, v, nx, ny, nz, k, a = 1, mb = 0, mc = 0) => {
    V.push(x, y, z);
    U.push(u, v);
    N.push(nx, ny, nz);
    if (mc > 0) {
      C.push(cutColor[0], cutColor[1], cutColor[2]);
    } else if (mb > 0) {
      /* le dos reçoit la teinte dès la couleur du sommet : l'export OBJ et le
         repli sans texture n'ont pas de shader, sans cela le dos y serait la
         face clonée au pixel près */
      const k3 = k * 3;
      const lum = 0.299 * c[k3] + 0.587 * c[k3 + 1] + 0.114 * c[k3 + 2];
      C.push(
        c[k3] + (lum * tone[0] * MATERIAL.backShade - c[k3]) * mb,
        c[k3 + 1] + (lum * tone[1] * MATERIAL.backShade - c[k3 + 1]) * mb,
        c[k3 + 2] + (lum * tone[2] * MATERIAL.backShade - c[k3 + 2]) * mb
      );
    } else {
      C.push(c[k * 3], c[k * 3 + 1], c[k * 3 + 2]);
    }
    AO.push(a);
    MAT.push(mb, mc);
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
      nxA[k] = -sx / len;
      nyA[k] = sy / len;
      nzA[k] = 1 / len;
      push(x, y, h[k] - 0.5, u, v, nxA[k], nyA[k], nzA[k], k, aoG[k]);
    }
  }



  /* chaque cellule, sans exception. Les sommets étant poussés dans l'ordre de la
     grille, l'indice du sommet d'une cellule est son index de grille : la surface
     reste continue d'un bout à l'autre de la photo, et c'est la même face que
     l'on regarde des deux côtés — il n'y a plus de panneau de fond. */
  for (let j = 0; j < rows - 1; j += 1) {
    for (let i = 0; i < cols - 1; i += 1) {
      const a = j * cols + i;
      const b = a + 1;
      const d = a + cols;
      const e = d + 1;
      I.push(a, d, b, b, d, e);
    }
  }

  /* ---------- dos : le relief en miroir, objet gonflé des deux côtés ----------
     Façon autocollant 3D bombé (le rendu que donnent les générateurs type
     Rodin / Meshy, à cette différence près qu'ils INVENTENT le dos, alors qu'ici
     il est déduit). La face et le dos sont les deux moitiés d'une lentille :

       face : z = (h − 0,5) · relief        → bosse vers l'avant
       dos  : z = −(h − 0,5) · relief − C   → bosse vers l'arrière

     Le dos est donc la **même hauteur reprise en sens inverse** autour d'un plan
     médian : au-dessus du relief la matière est épaisse, sur le fond plat elle
     redevient une découpe fine de STICKER_T. C'est ce qui fait un objet lisible
     et arrondi quand on le retourne, au lieu d'une plaque ou d'une coque creuse.

     Deux propriétés qu'on ne sacrifie PAS, elles coûtent cher à retrouver :
     • LE DOS NE BOUGE PAS LATÉRALEMENT. Décaler le dos le long de sa normale
       (nx, ny inclus) donne une épaisseur perpendiculaire parfaite mais fait
       sortir le dos de l'empreinte de la face partout où la pente est forte : vu
       de trois quarts, on voyait une seconde paroi texturée, doublon fantôme du
       sujet. Même (x, y) ici : empreintes identiques par construction, à tout
       angle, impossible de fantômer.
     • L'OBJET RESTE FERMÉ ET SANS PINCEMENT. Épaisseur rendue = STICKER_T +
       (1 + STICKER_DOME) · h · relief : exactement STICKER_T là où la photo est
       plate (h = 0), jamais en dessous, donc aucune arête où les deux coques se
       toucheraient. */
  const backI = new Int32Array(cols * rows);
  const dome = STICKER_DOME;
  /* z est plus tard multiplié par le réglage « Relief » : divisé ici, le décrochage
     se lit en largeur de photo à l'écran, quel que soit le curseur (sinon
     l'épaisseur du fond dépendrait du réglage, comme au premier essai) */
  const dz = 1 / Math.max(0.02, depth);
  /* décrochage du plan médian réglé pour que l'épaisseur rendue VALE exactement
     STICKER_T là où la photo est plate (h = 0) :
       épaisseur(h) = STICKER_T + (1 + dome) · h · relief
     fine comme une découpe sur le fond, maximale au sommet du sujet. */
  const off = STICKER_T * dz + (1 + dome) / 2;
  /* le dos en une seule expression : la tranche doit souder exactement les mêmes
     nombres, sinon le volume se rouvre. La loi reste le miroir du relief autour
     du plan médian — prendre h = 0,5 comme référence (pour « affiner » l'arête
     de profil) aplatit le dos sous le sujet et rend une plaque : le bombage
     validé au round 111 disparaît. L'arête est donc fine sur le fond découpé
     (h = 0 → exactement STICKER_T) et épaisse là où un sujet touche vraiment la
     ligne de coupe, ce qu'une découpe réelle fait aussi. */
  const backZ = (f) => -f * dome - off;
  /* coordonnées du dos pré-calculées : la tranche doit souder exactement les
     mêmes nombres, sinon le volume se rouvre */
  const bz = new Float32Array(cols * rows);
  for (let k = 0; k < cols * rows; k += 1) {
    bz[k] = backZ(h[k] - 0.5);
  }
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const k = j * cols + i;
      backI[k] = push(
        px(i),
        py(j),
        bz[k],
        1 - pu(i),
        pv(j),
        -nxA[k],
        -nyA[k],
        -nzA[k],
        k,
        aoG[k],
        MATERIAL.backMix,
        0
      );
    }
  }
  /* triangles du dos : ordre inverse (la face regarde vers l'arrière) */
  for (let j = 0; j < rows - 1; j += 1) {
    for (let i = 0; i < cols - 1; i += 1) {
      const a = j * cols + i;
      const b = a + 1;
      const d = a + cols;
      const e = d + 1;
      I.push(backI[a], backI[b], backI[d], backI[b], backI[e], backI[d]);
    }
  }

  /* ---------- pourtour : la tranche qui ferme le sticker ----------
     deux triangles par arête de bord, normale sortante, entre la face avant et
     la face arrière. Le maillage ainsi obtenu est fermé : aucun rayon ne le
     traverse, donc le rendu logiciel peut écarter les faces cachées. */
  const rim = (k0, k1) => {
    const i0 = k0 % cols;
    const j0 = (k0 - i0) / cols;
    const i1 = k1 % cols;
    const j1 = (k1 - i1) / cols;
    const x0 = px(i0);
    const y0 = py(j0);
    const x1 = px(i1);
    const y1 = py(j1);
    const zf0 = h[k0] - 0.5;
    const zf1 = h[k1] - 0.5;
    /* les deux coques ayant la même empreinte, la tranche est un mur vertical
       de hauteur constante : coupe franche, comme un autocollant découpé */
    /* le dos partage l'empreinte de la face : seuls les z diffèrent */
    const xb0 = x0;
    const yb0 = y0;
    const xb1 = x1;
    const yb1 = y1;
    const zb0 = bz[k0];
    const zb1 = bz[k1];
    const ex = x1 - x0;
    const ey = y1 - y0;
    const el = Math.hypot(ex, ey) || 1;
    let nx = ey / el;
    let ny = -ex / el;
    /* la normale pointe vers l'extérieur du cadre (le centre est en 0,0) */
    if (nx * (x0 + x1) + ny * (y0 + y1) < 0) {
      nx = -nx;
      ny = -ny;
    }
    const u0 = pu(i0);
    const u1 = pu(i1);
    const v0 = pv(j0);
    const v1 = pv(j1);
    /* la tranche n'est pas imprimée : poids découpe à 1. Le liseré reçoit la
       lumière, le fond de la découpe reste dans l'ombre — c'est ce dégradé qui
       donne de l'épaisseur à l'arête (un gris plat ferait plaque) */
    /* l'arête ne reprend PAS l'AO de surface : le bandeau aplati du bord est lu
       comme une falaise par le calcul de cavités, et la tranche ressortait noire
       sur une photo claire. Son dégradé vient de sa propre orientation : liseré
       éclairé, fond de découpe dans l'ombre. */
    const aF0 = 0.92;
    const aF1 = 0.92;
    const aB0 = 0.6;
    const aB1 = 0.6;
    const p0 = push(x0, y0, zf0, u0, v0, nx, ny, 0, k0, aF0, 0, 1);
    const p1 = push(x1, y1, zf1, u1, v1, nx, ny, 0, k1, aF1, 0, 1);
    const p2 = push(xb1, yb1, zb1, 1 - u1, v1, nx, ny, 0, k1, aB1, 0, 1);
    const p3 = push(xb0, yb0, zb0, 1 - u0, v0, nx, ny, 0, k0, aB0, 0, 1);
    /* orientation : le produit vectoriel doit pointer du même côté que nx,ny */
    const cxv = ey * (zb0 - zf0);
    const cyv = -(ex * (zb0 - zf0));
    if (cxv * nx + cyv * ny >= 0) I.push(p0, p2, p1, p0, p3, p2);
    else I.push(p0, p1, p2, p0, p2, p3);
  };
  for (let i = 0; i < cols - 1; i += 1) {
    rim(i, i + 1);
    rim((rows - 1) * cols + i, (rows - 1) * cols + i + 1);
  }
  for (let j = 0; j < rows - 1; j += 1) {
    rim(j * cols, j * cols + cols);
    rim(j * cols + cols - 1, j * cols + cols * 2 - 1);
  }

  const IndexArray = V.length / 3 > 65535 ? Uint32Array : Uint16Array;
  const indices = new IndexArray(I);
  /* fermer ne suffit pas : il faut que « dehors » veuille dire la même chose
     partout, sinon l'élimination des faces détournées perce des fentes */
  orientMesh(V, indices, V.length / 3);
  const mesh = {
    cols,
    rows,
    ratio,
    depth,
    vertices: new Float32Array(V),
    uvs: new Float32Array(U),
    normals: new Float32Array(N),
    mat: new Float32Array(MAT),
    cutColor,
    indices,
    colors: new Uint8ClampedArray(C),
    ao: new Float32Array(AO),
    heights: h,
    vcount: V.length / 3
  };
  /* `closed` vient de la vérification réelle, plus d'un drapeau déclaré */
  /* épaisseur maximale réellement rendue (au sommet du relief) : sert à
     reculer la caméra quand l'objet est gros, sinon la tranche sort du cadre */
  mesh.thickness = STICKER_T + (1 + dome) * depth;
  /* l'objet n'est pas centré sur z = 0 (il part vers l'arrière) : sans ça, la
     rotation le fait osciller hors cadre sans que la boîte le prévoie */
  mesh.zoff = (0.5 + backZ(0.5)) / 2 * depth;
  const report = meshReport(mesh);
  mesh.open = report.open;
  mesh.flipped = report.flipped;
  mesh.closed = report.open === 0 && report.flipped === 0;
  return mesh;
}

/* fichier OBJ : sommets colorés (v x y z r g b) + facettes triangles */
export function objFromMesh(mesh, { scale = 240, depth = mesh.depth || DEPTH } = {}) {
  const { vertices, colors, indices, cols, rows } = mesh;
  const isSneaker = mesh.kind === 'sneaker';
  const zDepth = isSneaker ? 1 : depth;
  const vcount = mesh.vcount || vertices.length / 3;
  const out = [
    `# ${isSneaker ? 'Basket paramétrique' : 'Photo 3D'} — modele genere par Samuel OS (portfolio de MEGHARBA SAMOU)`,
    '# sommets : couleur par sommet (r g b dans 0-1), facettes : triangles',
    isSneaker
      ? '# volume ferme, semelle plane, ouverture creuse et faces symmetriques'
      : '# surface en relief, vue des deux cotes (pas de fond plat, pas de paroi)',
    isSneaker ? `# maillage parametrique — ${vcount} sommets` : `# grille : ${cols} x ${rows} — ${vcount} sommets`,
    ''
  ];
  const fmt = (n) => (Math.abs(n) < 1e-6 ? '0' : n.toFixed(4).replace(/0+$/, '').replace(/\.$/, ''));
  for (let k = 0; k < vcount; k += 1) {
    out.push(
      `v ${fmt(vertices[k * 3] * scale)} ${fmt(vertices[k * 3 + 1] * scale)} ${fmt(
        vertices[k * 3 + 2] * zDepth * scale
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

/* ---------------------------------------------------------------------------
   Tampon de dessin. Une tablette 1488 × 1136 en densité 2 réclamerait 3,8 Mpx
   au canvas WebGL — multipliés par 4 pour le multisampling, soit plus de 100 Mo
   de tampon couleur + profondeur. Sur GPU mobile (et sur iPadOS, dont le budget par
   surface est serré), l'allocation échoue ou retombe sur un tampon de fortune :
   à l'écran, des bandes et des traits « arrachés », jamais visibles sur un
   poste de travail. Le plafond porte donc sur le NOMBRE de pixels du tampon, pas
   seulement sur la densité. Le relief est limité de toute façon par la texture
   du modèle (336 à 518 px de large) : au-delà, des pixels supplémentaires
   coûtent de la mémoire sans rendre plus net.
   --------------------------------------------------------------------------- */
export const MAX_SURFACE_PX_TOUCH = 1_400_000;
export const MAX_SURFACE_PX_DESKTOP = 3_200_000;

/* Le tampon réellement alloué peut être plus petit que celui demandé : les
   GPU mobiles (et les navigateurs sous contrainte mémoire) rognent la
   résolution du canvas WebGL. Peindre avec un viewport calculé sur la taille
   *demandée* laisse des bandes non peintes et décale toute l'image — les
   « traits » que l'on voit à l'écran, et jamais sur un poste de travail. On
   aligne donc la boîte du canvas sur le tampon réel avant chaque dessin. */
export function syncBuffer(canvas, gl) {
  const bw = gl && gl.drawingBufferWidth ? gl.drawingBufferWidth : 0;
  const bh = gl && gl.drawingBufferHeight ? gl.drawingBufferHeight : 0;
  if (!bw || !bh) return { w: canvas.width || 1, h: canvas.height || 1 };
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  return { w: bw, h: bh };
}

export function isTouch(win) {
  const w = win || (typeof window !== 'undefined' ? window : null);
  return !!(w && w.matchMedia && w.matchMedia('(pointer: coarse)').matches);
}

/* Facteur de densité à appliquer à la boîte CSS pour rester sous le plafond.
   Jamais sous 0,5 : en dessous, la silhouette et les textes deviennent flous. */
export function surfaceScale(cssW, cssH, dpr, touch, cap = 1.5) {
  const w = Math.max(1, cssW || 0);
  const h = Math.max(1, cssH || 0);
  const budget = touch ? MAX_SURFACE_PX_TOUCH : MAX_SURFACE_PX_DESKTOP;
  const fit = Math.sqrt(budget / (w * h));
  const wanted = Math.max(1, Math.min(dpr || 1, cap));
  return Math.max(0.5, Math.min(wanted, fit));
}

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
export function camera(aspect, yaw, pitch, ratio, zoom = 1, spread = 0, zoff = 0) {
  const rot = mul4(rotX(pitch), rotY(yaw));
  const visH = 2 * CAM_DIST * Math.tan(FOV / 2);
  const visW = visH * aspect;
  /* Cadrage : la boîte englobante de l'objet, APRÈS rotation.
     Avant, on ne regardait que la largeur et la hauteur de la photo : un objet
     plat cadré de face tenait, mais dès qu'on le pivotait, les coins sortaient
     du cadre (mesuré 1,37 sur 1 — hors écran), et une coque bombée présente en
     plus son épaisseur de profil.
     ex / ey = demi-extents projetés d'un pavé (0,5 × ratio/2 × épaisseur/2)
     tourné par rot : somme des |coef| de la ligne concernée fois chaque extent.
     spread = 0 ramène exactement à l'ancienne formule, donc aucun cadrage
     d'objet plat ne change par accident. */
  const hx = 0.5;
  const hy = Math.max(0.05, ratio) / 2;
  const hz = Math.max(0, spread / 2 + Math.abs(zoff));
  const g = (i, j) => rot[j * 4 + i];
  const ex = Math.abs(g(0, 0)) * hx + Math.abs(g(0, 1)) * hy + Math.abs(g(0, 2)) * hz;
  const ey = Math.abs(g(1, 0)) * hx + Math.abs(g(1, 1)) * hy + Math.abs(g(1, 2)) * hz;
  const ez = Math.abs(g(2, 0)) * hx + Math.abs(g(2, 1)) * hy + Math.abs(g(2, 2)) * hz;
  const s0 = Math.min((visW * 0.41) / ex, (visH * 0.4) / ey);
  /* perspective : la partie la plus proche de l'objectif grossit, et c'est elle
     qui sortait du cadre objet tourné (mesuré 1,29 sur 1 de demi-cadre). Le
     terme vaut 1 pour un objet plat vu de face, donc rien ne change avant. */
  const s = (s0 / (1 + (ez * s0) / CAM_DIST)) * zoom;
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
function paintShadow(out, width, height, ratio, pitch, zoom, spread = 0) {
  const { mvp } = camera(width / height, 0, 0, ratio, zoom, spread);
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

/* rendu logiciel : fond studio + ombre, puis triangles texturés triés par
   profondeur. Toutes les faces sont dessinées, comme dans le shader : la
   profondeur fait le tri, aucune facette écartée ne peut donc laisser passer
   le fond à travers l'objet */
export function renderRelief(mesh, photo, width, height, { yaw, pitch, depth = DEPTH, zoom = 1, scratch = null }) {
  /* Tampons réutilisés quand l'appelant les fournit. À 900 × 600, une seule image
     rejette ~2,2 Mo de sortie + 2,2 Mo de z-buffer + ~300 ko de tableaux de
     sommets : sur un téléphone, ce ramasse-miettes à chaque image suffit à faire
     décrocher l'affichage. Sans `scratch`, le comportement reste exactement celui
     d'avant — chaque appel rend son propre tampon, donc deux rendus peuvent être
     gardés côte à côte (les tests le font). */
  const pxLen = width * height * 4;
  const out =
    scratch && scratch.out && scratch.out.length === pxLen ? scratch.out : new Uint8ClampedArray(pxLen);
  if (scratch) scratch.out = out;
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

  const zDepth = mesh.kind === 'sneaker' ? 1 : depth;
  const spread = mesh.thickness || 0;
  const zoff = mesh.zoff || 0;
  const { mvp, rot } = camera(width / height, yaw, pitch, mesh.ratio, zoom, spread, zoff);
  const { vertices, uvs, normals, indices, colors } = mesh;
  const n = mesh.vcount || vertices.length / 3;
  let vx = scratch && scratch.vx && scratch.vx.n === n ? scratch.vx : null;
  if (!vx) {
    vx = {
      n,
      sx: new Float32Array(n),
      sy: new Float32Array(n),
      invw: new Float32Array(n),
      zc: new Float32Array(n),
      lit: new Float32Array(n),
      spec: new Float32Array(n)
    };
    if (scratch) scratch.vx = vx;
  }
  const { sx, sy, invw, zc, lit, spec } = vx;
  /* matière par sommet : le rendu logiciel reprend la table MATERIAL, la même
     que celle qui génère le shader — sinon les deux rasteriseurs divergent */
  const M = MATERIAL;
  const matA = mesh.mat || new Float32Array(n * 2);
  const cutC = mesh.cutColor || [220, 214, 204];
  const aoA = mesh.ao && mesh.ao.length === n ? mesh.ao : null;
  const cl01 = (t) => (t > 1 ? 1 : t < 0 ? 0 : t);
  /* puissance 30 en multiplications : deux fois plus rapide que Math.pow, et
     elle est appelée deux fois par sommet (recto + verso) */
  const pow30 = (x) => {
    const x2 = x * x;
    const x4 = x2 * x2;
    const x8 = x4 * x4;
    const x16 = x8 * x8;
    return x16 * x8 * x4 * x2;
  };
  const key = norm3(KEY);
  const fill = norm3(FILL);
  const half = norm3([key[0], key[1], key[2] + 1]);

  for (let k = 0; k < n; k += 1) {
    const x = vertices[k * 3];
    const y = vertices[k * 3 + 1];
    const z = vertices[k * 3 + 2] * zDepth;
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
    const r1 = wx * key[0] + wy * key[1] + wz * key[2];
    const r2 = wx * fill[0] + wy * fill[1] + wz * fill[2];
    const rh = wx * half[0] + wy * half[1] + wz * half[2];
    /* même formule que glslSurface() : ambiant + clé adoucie + remplissage +
       liseré de contour — le liseré est ce qui détache l'objet du fond */
    const ew = 1 - cl01(wz);
    lit[k] =
      M.base +
      M.key * ((cl01(r1) + M.wrap) / (1 + M.wrap)) +
      M.fill * cl01(r2) +
      M.edge * ew * ew * Math.sqrt(ew);
    /* le reflet dépend de la surface : tirage brillant devant, vinyle mat au
       dos, découpe mate sur la tranche — 56 = 0,22 × 255 comme avant */
    const mbk = matA[k * 2];
    const mck = matA[k * 2 + 1];
    const specK = mck > 0 ? M.specCut : mbk > 0 ? M.specBack : M.spec;
    spec[k] = pow30(cl01(rh)) * specK * 255; // reflet, déjà exprimé en 0-255
  }

  paintShadow(out, width, height, mesh.ratio, pitch, zoom, spread);

  const zbuf =
    scratch && scratch.zbuf && scratch.zbuf.length === width * height
      ? scratch.zbuf
      : new Float32Array(width * height);
  if (scratch) scratch.zbuf = zbuf;
  zbuf.fill(Infinity);
  const tw = photo && photo.width ? photo.width : 0;
  const th = photo && photo.height ? photo.height : 0;
  const tex = tw ? photo.data : null;

  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t];
    const b = indices[t + 1];
    const c = indices[t + 2];
    if (!invw[a] || !invw[b] || !invw[c]) continue;
    /* aucune face écartée, comme le shader (qui dessine les deux côtés) : le tri
       par profondeur suffit, et c'est le seul qui ne troue pas ce maillage.
       Mesuré ce round : l'élimination d'après la normale lissée laissait passer
       le fond à travers l'objet (jusqu'à 4 508 pixels sur une vue de 300 × 200,
       bande noire le long du bord en vue de dos) ; remplacée par l'orientation
       réelle du triangle à l'écran, elle en laisse encore — la coque bombée est
       auto-intersectée dans les fortes pentes, donc une facette « arrière » peut
       être la plus proche. Coût assumé : ~5 ms de plus à 900 × 600 (25 → 30 ms)
       sur le seul rendu de secours, contre un objet percé. */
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
    /* face ou verso ? la normale moyenne du triangle dit de quel côté on le
       regarde — le triangle garde le même ordre, seul l'éclairage change */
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
        if (tw) {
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
        } else {
          /* pas de photo lisible : la couleur du sommet suffit à montrer l'objet */
          r = w0 * colors[a * 3] + w1 * colors[b * 3] + w2 * colors[c * 3];
          g = w0 * colors[a * 3 + 1] + w1 * colors[b * 3 + 1] + w2 * colors[c * 3 + 1];
          b2 = w0 * colors[a * 3 + 2] + w1 * colors[b * 3 + 2] + w2 * colors[c * 3 + 2];
        }
        /* matière, dans le même ordre que glslSurface() : verso dé-saturé et
           tiédi, puis tranche non imprimée.
           ATTENTION : dans cette boucle `b` est l'INDICE DU SOMMET, le canal
           bleu s'appelle b2 — lire b pour la luminance donnait ~20 000 et un
           dos saturé en blanc (constaté sur les captures de test). */
        const mb = w0 * matA[a * 2] + w1 * matA[b * 2] + w2 * matA[c * 2];
        if (mb > 0.002) {
          const lum = 0.299 * r + 0.587 * g + 0.114 * b2;
          r += (lum * M.backTint[0] * M.backShade - r) * mb;
          g += (lum * M.backTint[1] * M.backShade - g) * mb;
          b2 += (lum * M.backTint[2] * M.backShade - b2) * mb;
        }
        const mc = w0 * matA[a * 2 + 1] + w1 * matA[b * 2 + 1] + w2 * matA[c * 2 + 1];
        if (mc > 0.002) {
          r += (cutC[0] - r) * mc;
          g += (cutC[1] - g) * mc;
          b2 += (cutC[2] - b2) * mc;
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
