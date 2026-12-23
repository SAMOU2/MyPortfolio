/* ==========================================================================
   Photo 3D — d'une photo à un modèle 3D.
   • la photo est lue pixel par pixel : sa **luminance** devient une hauteur,
     donc un relief (les zones claires ressortent, les sombres s'enfoncent) ;
   • le relief est dessiné par la carte graphique (WebGL) : une seule image
     texturée, lisse, sans quadrillage — et bien plus légère à l'écran ;
   • « Télécharger » écrit un vrai fichier **OBJ** (sommets + couleurs),
     lisible dans Blender, MeshLab, Windows 3D Viewer, etc.
   Aucune bibliothèque : ni three.js, ni dépendance — seulement des maths.
   ========================================================================== */

export const GRID_MAX = 200; // sommets par côté au maximum (finesse du relief)
export const DEPTH = 0.32; // profondeur par défaut du relief (fraction de la largeur)

/* luminance perçue (0 → 1), pondération Rec. 601 */
export function luminance(r, g, b) {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/* ImageData → grille de hauteurs et de couleurs (cols × rows) */
export function heightField(image, cols = GRID_MAX) {
  const { data, width, height } = image;
  const rows = Math.max(2, Math.round((cols * height) / width));
  const field = { cols, rows, h: new Float32Array(cols * rows), c: new Uint8ClampedArray(cols * rows * 3) };
  for (let j = 0; j < rows; j += 1) {
    const sy = Math.min(height - 1, Math.floor(((j + 0.5) / rows) * height));
    for (let i = 0; i < cols; i += 1) {
      const sx = Math.min(width - 1, Math.floor(((i + 0.5) / cols) * width));
      const p = (sy * width + sx) * 4;
      const k = j * cols + i;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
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
  /* relief lisible : deux passes de lissage puis normalisation du contraste */
  blurHeights(field.h, cols, rows);
  normalizeHeights(field.h);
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

/* étale les hauteurs sur toute la plage : le relief se voit sur une photo terne */
function normalizeHeights(h) {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < h.length; i += 1) {
    if (h[i] < min) min = h[i];
    if (h[i] > max) max = h[i];
  }
  const span = max - min;
  if (span < 0.02) return;
  for (let i = 0; i < h.length; i += 1) h[i] = (h[i] - min) / span;
}

/* grille → maillage prêt pour la carte graphique :
   sommets (x, y, z), coordonnées de texture, normales et triangles */
export function meshFromField(field, depth = DEPTH) {
  const { cols, rows, h, c } = field;
  const ratio = rows / cols;
  const n = cols * rows;
  const vertices = new Float32Array(n * 3);
  const uvs = new Float32Array(n * 2);
  const normals = new Float32Array(n * 3);
  const indices = new (n > 65535 ? Uint32Array : Uint16Array)((cols - 1) * (rows - 1) * 6);
  const stepX = 1 / Math.max(1, cols - 1);
  const stepY = ratio / Math.max(1, rows - 1);

  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const k = j * cols + i;
      vertices[k * 3] = i * stepX - 0.5;
      vertices[k * 3 + 1] = (0.5 - j / Math.max(1, rows - 1)) * ratio;
      vertices[k * 3 + 2] = h[k] - 0.5;
      uvs[k * 2] = i / Math.max(1, cols - 1);
      uvs[k * 2 + 1] = j / Math.max(1, rows - 1); // 0 = haut de la photo

      /* normale = pente de la hauteur (la lumière venant de la gauche,
         les faces tournées vers elle s'éclairent) */
      const hl = h[j * cols + Math.max(0, i - 1)];
      const hr = h[j * cols + Math.min(cols - 1, i + 1)];
      const hu = h[Math.max(0, j - 1) * cols + i];
      const hd = h[Math.min(rows - 1, j + 1) * cols + i];
      const clamp = (v) => (v > 2.5 ? 2.5 : v < -2.5 ? -2.5 : v);
      const sx = clamp(((hr - hl) / (2 * stepX)) * depth);
      const sy = clamp(((hd - hu) / (2 * stepY)) * depth);
      const len = Math.hypot(sx, sy, 1) || 1;
      normals[k * 3] = -sx / len;
      normals[k * 3 + 1] = sy / len;
      normals[k * 3 + 2] = 1 / len;
    }
  }

  let t = 0;
  for (let j = 0; j < rows - 1; j += 1) {
    for (let i = 0; i < cols - 1; i += 1) {
      const a = j * cols + i;
      const b = a + 1;
      const c2 = a + cols;
      const d = c2 + 1;
      indices[t] = a;
      indices[t + 1] = c2;
      indices[t + 2] = b;
      indices[t + 3] = b;
      indices[t + 4] = c2;
      indices[t + 5] = d;
      t += 6;
    }
  }

  return { cols, rows, ratio, depth, vertices, uvs, normals, indices, colors: c, heights: h };
}

/* fichier OBJ : sommets colorés (v x y z r g b) + facettes quads */
export function objFromMesh(mesh, { scale = 240, depth = mesh.depth || DEPTH } = {}) {
  const { cols, rows, vertices, colors } = mesh;
  const out = [
    '# Photo 3D — modele genere par Samuel OS (portfolio de MEGHARBA SAMOU)',
    '# sommets : couleur par sommet (r g b dans 0-1), facettes : quads',
    `# grille : ${cols} x ${rows}`,
    ''
  ];
  const fmt = (n) => (Math.abs(n) < 1e-6 ? '0' : n.toFixed(4).replace(/0+$/, '').replace(/\.$/, ''));
  for (let k = 0; k < cols * rows; k += 1) {
    out.push(
      `v ${fmt(vertices[k * 3] * scale)} ${fmt(vertices[k * 3 + 1] * scale)} ${fmt(
        vertices[k * 3 + 2] * depth * scale
      )} ${(colors[k * 3] / 255).toFixed(3)} ${(colors[k * 3 + 1] / 255).toFixed(3)} ${(
        colors[k * 3 + 2] / 255
      ).toFixed(3)}`
    );
  }
  for (let j = 0; j < rows - 1; j += 1) {
    for (let i = 0; i < cols - 1; i += 1) {
      const a = j * cols + i + 1;
      const b = a + 1;
      const c2 = a + cols + 1;
      const d = a + cols;
      out.push(`f ${a} ${b} ${c2} ${d}`);
    }
  }
  return out.join('\n') + '\n';
}
