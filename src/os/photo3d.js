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
export const DEPTH = 0.12; // profondeur par défaut : un léger relief, photo fidèle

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
  /* relief lisible : lissage puis normalisation du contraste */
  blurHeights(field.h, cols, rows);
  normalizeHeights(field.h);
  flattenBorders(field.h, cols, rows);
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
      const sx = clamp(((hr - hl) / (2 * stepX)) * depth * 2.2);
      const sy = clamp(((hd - hu) / (2 * stepY)) * depth * 2.2);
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

/* ==========================================================================
   Caméra et rendu de secours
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

/* caméra : place le relief au centre, à la bonne taille pour la fenêtre */
export function camera(aspect, yaw, pitch, ratio, zoom = 1) {
  const rot = mul4(rotX(pitch), rotY(yaw));
  const visH = 2 * CAM_DIST * Math.tan(FOV / 2);
  const visW = visH * aspect;
  const s = Math.min(visW * 0.82, (visH * 0.80) / Math.max(0.05, ratio)) * zoom;
  const mvp = mul4(perspective(FOV, aspect, 0.1, 20), mul4(translateZ(-CAM_DIST), mul4(rot, scaleM(s))));
  return { mvp, rot };
}

/* lumières du shader, reprises à l'identique pour le rendu logiciel */
const LIGHT = [-0.45, 0.65, 0.85];

/* rendu logiciel : triangles texturés, triés par profondeur, dans une image RGBA */
export function renderRelief(mesh, photo, width, height, { yaw, pitch, depth = DEPTH, zoom = 1 }) {
  const out = new Uint8ClampedArray(width * height * 4);
  out.fill(0);
  for (let i = 0; i < width * height; i += 1) {
    out[i * 4] = 7;
    out[i * 4 + 1] = 11;
    out[i * 4 + 2] = 15;
    out[i * 4 + 3] = 255;
  }
  if (!mesh || !photo || !width || !height) return out;

  const { mvp, rot } = camera(width / height, yaw, pitch, mesh.ratio, zoom);
  const { vertices, uvs, normals, indices, colors, cols, rows } = mesh;
  const n = cols * rows;
  const sx = new Float32Array(n);
  const sy = new Float32Array(n);
  const invw = new Float32Array(n);
  const zc = new Float32Array(n);
  const lit = new Float32Array(n);
  const spec = new Float32Array(n);
  const ln = Math.hypot(LIGHT[0], LIGHT[1], LIGHT[2]);
  const lx = LIGHT[0] / ln;
  const ly = LIGHT[1] / ln;
  const lz = LIGHT[2] / ln;
  const hx = lx;
  const hy = ly;
  const hz = lz + 1;
  const hn = Math.hypot(hx, hy, hz);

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
    lit[k] = 0.72 + 0.46 * Math.max(0, Math.min(1, wx * lx + wy * ly + wz * lz));
    const d = Math.max(0, Math.min(1, (wx * hx + wy * hy + wz * hz) / hn));
    spec[k] = Math.pow(d, 26) * 76; // reflet, déjà exprimé en 0-255
  }

  const zbuf = new Float32Array(width * height).fill(Infinity);
  const tw = photo.width;
  const th = photo.height;
  const tex = photo.data;
  const outOfView = [];
  for (let k = 0; k < n; k += 1) if (!invw[k]) outOfView.push(k);

  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t];
    const b = indices[t + 1];
    const c = indices[t + 2];
    if (!invw[a] || !invw[b] || !invw[c]) continue;
    const x0 = sx[a], y0 = sy[a], x1 = sx[b], y1 = sy[b], x2 = sx[c], y2 = sy[c];
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (area > -1e-9 && area < 1e-9) continue;
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    const maxX = Math.min(width - 1, Math.ceil(Math.max(x0, x1, x2)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const maxY = Math.min(height - 1, Math.ceil(Math.max(y0, y1, y2)));
    for (let py = minY; py <= maxY; py += 1) {
      const cyy = py + 0.5;
      for (let px = minX; px <= maxX; px += 1) {
        const cxx = px + 0.5;
        const w0 = ((x1 - cxx) * (y2 - cyy) - (x2 - cxx) * (y1 - cyy)) / area;
        const w1 = ((x2 - cxx) * (y0 - cyy) - (x0 - cxx) * (y2 - cyy)) / area;
        const w2 = ((x0 - cxx) * (y1 - cyy) - (x1 - cxx) * (y0 - cyy)) / area;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const o = py * width + px;
        const zz = w0 * zc[a] + w1 * zc[b] + w2 * zc[c];
        if (zz >= zbuf[o]) continue;
        zbuf[o] = zz;
        const iw = w0 * invw[a] + w1 * invw[b] + w2 * invw[c];
        if (!iw) continue;
        const u = (w0 * uvs[a * 2] * invw[a] + w1 * uvs[b * 2] * invw[b] + w2 * uvs[c * 2] * invw[c]) / iw;
        const v = (w0 * uvs[a * 2 + 1] * invw[a] + w1 * uvs[b * 2 + 1] * invw[b] + w2 * uvs[c * 2 + 1] * invw[c]) / iw;
        let tx = (u * tw) | 0;
        let ty = (v * th) | 0;
        if (tx < 0) tx = 0;
        else if (tx >= tw) tx = tw - 1;
        if (ty < 0) ty = 0;
        else if (ty >= th) ty = th - 1;
        const ti = (ty * tw + tx) * 4;
        const li = w0 * lit[a] + w1 * lit[b] + w2 * lit[c];
        const sp = w0 * spec[a] + w1 * spec[b] + w2 * spec[c];
        out[o * 4] = tex[ti] * li + sp;
        out[o * 4 + 1] = tex[ti + 1] * li + sp;
        out[o * 4 + 2] = tex[ti + 2] * li + sp;
        out[o * 4 + 3] = 255;
      }
    }
  }
  /* les couleurs des sommets servent de repère visuel si la photo manque */
  if (!tw && colors) {
    for (let k = 0; k < n; k += 1) {
      const px = Math.round(sx[k]);
      const py = Math.round(sy[k]);
      if (px < 0 || py < 0 || px >= width || py >= height) continue;
      const o = (py * width + px) * 4;
      out[o] = colors[k * 3];
      out[o + 1] = colors[k * 3 + 1];
      out[o + 2] = colors[k * 3 + 2];
    }
  }
  return out;
}
