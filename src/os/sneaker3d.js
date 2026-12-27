/* Basket paramétrique, calculée entièrement sur l'appareil.
   Le modèle utilise les mêmes tampons que Photo 3D : vertices, UV, normales,
   couleurs et indices. Aucun fichier externe, aucune photo envoyée. */
import { meshReport, orientMesh } from './photo3d.js';

export const SNEAKER_COLORS = {
  upper: [29, 78, 216], // bleu royal
  toe: [20, 201, 202], // turquoise
  stripe: [249, 115, 22], // orange
  midsole: [244, 244, 238], // semelle blanche
  outsole: [38, 42, 49], // semelle noire, lisible sur le fond studio
  interior: [20, 28, 38],
  lace: [235, 239, 241],
  tongue: [37, 99, 235],
  accent: [148, 163, 184]
};

export const SNEAKER_CELLS = {
  upper: 0,
  toe: 1,
  stripe: 2,
  midsole: 3,
  outsole: 4,
  interior: 5,
  lace: 6,
  tongue: 7,
  accent: 8
};

export const SNEAKER_DIMENSIONS = {
  length: 1,
  height: 0.48,
  width: 0.41,
  soleHeight: 0.09,
  openingDepth: 0.11
};

const TAU = Math.PI * 2;
const UPPER_BOTTOM = 0.082;
const OPENING = { x: -0.2, rx: 0.17, rz: 0.105, depth: SNEAKER_DIMENSIONS.openingDepth };
const ATLAS_COLS = 16;
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const smooth = (v) => {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
};
const signedPow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);

/* Profil latéral : talon haut, col creusé, empeak bas et avant arrondi.
   Les points sont interpolés avec une pente continue, sans marche brutale. */
const PROFILE = [
  [0, 0.29],
  [0.1, 0.4],
  [0.22, 0.43],
  [0.34, 0.35],
  [0.5, 0.29],
  [0.68, 0.22],
  [0.84, 0.16],
  [1, 0.12]
];

function profileAt(x) {
  const t = clamp(x + 0.5);
  for (let i = 0; i < PROFILE.length - 1; i += 1) {
    const a = PROFILE[i];
    const b = PROFILE[i + 1];
    if (t <= b[0] || i === PROFILE.length - 2) {
      const f = smooth((t - a[0]) / Math.max(1e-6, b[0] - a[0]));
      return a[1] + (b[1] - a[1]) * f;
    }
  }
  return PROFILE[PROFILE.length - 1][1];
}

function widthAt(x) {
  const t = clamp(x + 0.5);
  const end = Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.34);
  const base = 0.135 + 0.045 * Math.sin(Math.PI * t) + 0.015 * t;
  return Math.max(0.018, base * end);
}

function openingDepression(x, z, arc) {
  if (arc <= 0) return 0;
  const r = Math.hypot((x - OPENING.x) / OPENING.rx, z / OPENING.rz);
  if (r >= 1) return 0;
  const bowl = 1 - smooth((r - 0.42) / 0.58);
  return OPENING.depth * bowl * Math.pow(arc, 0.35);
}

/* Hauteur de la surface supérieure du volume en D, avant l'insertion sombre. */
function upperSurfaceY(x, z) {
  const w = Math.max(0.001, widthAt(x));
  const q = clamp(Math.abs(z) / w);
  const arc = Math.sqrt(Math.max(0, 1 - q * q));
  const y = UPPER_BOTTOM + (profileAt(x) - UPPER_BOTTOM) * arc;
  return y - openingDepression(x, z, arc);
}

/* Une palette horizontale : un décalage vertical du texture ne change jamais
   la couleur d'une zone. Les marges évitent toute bavure entre deux matières. */
function cellUV(cell, u = 0.5, v = 0.5) {
  const pad = 0.12;
  return [
    (cell + pad + (1 - 2 * pad) * clamp(u)) / ATLAS_COLS,
    pad + (1 - 2 * pad) * clamp(v)
  ];
}

function signedVolume(vertices, indices) {
  let volume = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t] * 3;
    const b = indices[t + 1] * 3;
    const c = indices[t + 2] * 3;
    const ax = vertices[a];
    const ay = vertices[a + 1];
    const az = vertices[a + 2];
    const bx = vertices[b];
    const by = vertices[b + 1];
    const bz = vertices[b + 2];
    const cx = vertices[c];
    const cy = vertices[c + 1];
    const cz = vertices[c + 2];
    volume += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
  }
  return volume;
}

function computeNormals(vertices, indices, count) {
  const normals = new Float32Array(count * 3);
  for (let t = 0; t < indices.length; t += 3) {
    const ia = indices[t] * 3;
    const ib = indices[t + 1] * 3;
    const ic = indices[t + 2] * 3;
    const ux = vertices[ib] - vertices[ia];
    const uy = vertices[ib + 1] - vertices[ia + 1];
    const uz = vertices[ib + 2] - vertices[ia + 2];
    const vx = vertices[ic] - vertices[ia];
    const vy = vertices[ic + 1] - vertices[ia + 1];
    const vz = vertices[ic + 2] - vertices[ia + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    for (const k of [ia, ib, ic]) {
      normals[k] += nx;
      normals[k + 1] += ny;
      normals[k + 2] += nz;
    }
  }
  for (let k = 0; k < count; k += 1) {
    const i = k * 3;
    const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= len;
    normals[i + 1] /= len;
    normals[i + 2] /= len;
  }
  return normals;
}

class Part {
  constructor(name, color, cell) {
    this.name = name;
    this.color = color;
    this.cell = cell;
    this.vertices = [];
    this.uvs = [];
    this.colors = [];
    this.indices = [];
  }

  vertex(x, y, z, u = 0.5, v = 0.5) {
    const index = this.vertices.length / 3;
    this.vertices.push(x, y, z);
    this.uvs.push(...cellUV(this.cell, u, v));
    this.colors.push(...this.color);
    return index;
  }

  triangle(a, b, c) {
    this.indices.push(a, b, c);
  }

  quad(a, b, c, d) {
    this.triangle(a, b, c);
    this.triangle(a, c, d);
  }

  finalize() {
    const count = this.vertices.length / 3;
    /* Répare d'abord les arêtes incohérentes à l'intérieur de la pièce, puis
       oriente toute la pièce vers l'extérieur grâce à son volume signé. */
    orientMesh(this.vertices, this.indices, count);
    if (signedVolume(this.vertices, this.indices) < 0) {
      for (let t = 0; t < this.indices.length; t += 3) {
        const tmp = this.indices[t + 1];
        this.indices[t + 1] = this.indices[t + 2];
        this.indices[t + 2] = tmp;
      }
    }
    this.normals = computeNormals(this.vertices, this.indices, count);
    return this;
  }
}

function appendParts(parts) {
  const vertices = [];
  const uvs = [];
  const normals = [];
  const colors = [];
  const indices = [];
  const metadata = [];
  for (const part of parts) {
    const offset = vertices.length / 3;
    const startFace = indices.length / 3;
    vertices.push(...part.vertices);
    uvs.push(...part.uvs);
    normals.push(...part.normals);
    colors.push(...part.colors);
    for (const index of part.indices) indices.push(index + offset);
    metadata.push({
      name: part.name,
      startVertex: offset,
      vertexCount: part.vertices.length / 3,
      startFace,
      faceCount: part.indices.length / 3
    });
  }
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let k = 0; k < vertices.length / 3; k += 1) {
    minY = Math.min(minY, vertices[k * 3 + 1]);
    maxY = Math.max(maxY, vertices[k * 3 + 1]);
    minZ = Math.min(minZ, vertices[k * 3 + 2]);
    maxZ = Math.max(maxZ, vertices[k * 3 + 2]);
  }
  /* Centre la boîte sans changer les proportions ni la planéité de la semelle. */
  const yCenter = (minY + maxY) / 2;
  const zCenter = (minZ + maxZ) / 2;
  for (let k = 0; k < vertices.length / 3; k += 1) {
    vertices[k * 3 + 1] -= yCenter;
    vertices[k * 3 + 2] -= zCenter;
  }
  const height = maxY - minY;
  const width = maxZ - minZ;
  const vcount = vertices.length / 3;
  const IndexArray = vcount > 65535 ? Uint32Array : Uint16Array;
  const mesh = {
    kind: 'sneaker',
    cols: 1,
    rows: 1,
    ratio: height,
    depth: 1,
    thickness: width,
    zoff: 0,
    vertices: new Float32Array(vertices),
    uvs: new Float32Array(uvs),
    normals: new Float32Array(normals),
    colors: new Uint8ClampedArray(colors),
    indices: new IndexArray(indices),
    mat: new Float32Array(vcount * 2),
    ao: new Float32Array(vcount).fill(1),
    cutColor: SNEAKER_COLORS.midsole,
    vcount,
    dimensions: { length: 1, height, width },
    baseY: -height / 2,
    openingDepth: OPENING.depth,
    parts: metadata
  };
  const report = meshReport(mesh);
  mesh.open = report.open;
  mesh.flipped = report.flipped;
  mesh.closed = report.open === 0 && report.flipped === 0;
  return mesh;
}

function makeUpper({
  name = 'upper',
  xStart = -0.5,
  xEnd = 0.5,
  stations = 72,
  arcSegments = 28,
  bottomSegments = 4,
  offset = 0,
  color = SNEAKER_COLORS.upper,
  cell = SNEAKER_CELLS.upper,
  depress = true
} = {}) {
  const part = new Part(name, color, cell);
  const rings = [];
  const ringLength = arcSegments + bottomSegments;
  for (let i = 0; i <= stations; i += 1) {
    const x = xStart + ((xEnd - xStart) * i) / stations;
    const w = widthAt(x) + offset;
    const top = profileAt(x) + offset;
    const bottom = UPPER_BOTTOM + offset;
    const ring = [];
    /* Arc supérieur de la section en D, du côté droit au côté gauche. */
    for (let j = 0; j <= arcSegments; j += 1) {
      const a = (Math.PI * j) / arcSegments;
      const z = w * Math.cos(a);
      const arc = Math.sin(a);
      let y = bottom + (top - bottom) * arc;
      if (depress && arc > 0) y -= openingDepression(x, z, arc);
      ring.push(part.vertex(x, y, z, x + 0.5, j / arcSegments));
    }
    /* Fond plat de la section : il vient se loger dans la semelle. */
    for (let j = 1; j < bottomSegments; j += 1) {
      const z = -w + (2 * w * j) / bottomSegments;
      ring.push(part.vertex(x, bottom, z, x + 0.5, (arcSegments + j) / ringLength));
    }
    rings.push(ring);
  }
  for (let i = 0; i < stations; i += 1) {
    for (let j = 0; j < ringLength; j += 1) {
      const k = (j + 1) % ringLength;
      part.quad(rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]);
    }
  }
  const cap = (ring, x, top, bottom) => {
    const center = part.vertex(x, (top + bottom) / 2, 0, 0.5, 0.5);
    for (let j = 0; j < ring.length; j += 1) {
      part.triangle(center, ring[j], ring[(j + 1) % ring.length]);
    }
  };
  cap(rings[0], xStart, profileAt(xStart) + offset, UPPER_BOTTOM + offset);
  cap(rings[rings.length - 1], xEnd, profileAt(xEnd) + offset, UPPER_BOTTOM + offset);
  return part.finalize();
}

let soleOutlineCache = null;
function soleOutline() {
  if (soleOutlineCache) return soleOutlineCache;
  const points = [];
  const count = 64;
  for (let i = 0; i < count; i += 1) {
    const a = (TAU * i) / count;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const x = 0.5 * signedPow(c, 0.72);
    const t = clamp(x + 0.5);
    const w = 0.16 + 0.035 * Math.sin(Math.PI * t) + 0.012 * t;
    const z = w * signedPow(s, 0.82);
    points.push({ x, z });
  }
  soleOutlineCache = points;
  return points;
}

function makeSoleLayer(y0, y1, color, cell, name) {
  const part = new Part(name, color, cell);
  const outline = soleOutline();
  const lower = [];
  const upper = [];
  for (let i = 0; i < outline.length; i += 1) {
    const { x, z } = outline[i];
    lower.push(part.vertex(x, y0, z, x + 0.5, i / outline.length));
    upper.push(part.vertex(x, y1, z, x + 0.5, i / outline.length));
  }
  for (let i = 0; i < outline.length; i += 1) {
    const j = (i + 1) % outline.length;
    part.quad(lower[i], lower[j], upper[j], upper[i]);
  }
  const bottomCenter = part.vertex(0, y0, 0, 0.5, 0.5);
  const topCenter = part.vertex(0, y1, 0, 0.5, 0.5);
  for (let i = 0; i < outline.length; i += 1) {
    const j = (i + 1) % outline.length;
    part.triangle(bottomCenter, lower[j], lower[i]);
    part.triangle(topCenter, upper[i], upper[j]);
  }
  return part.finalize();
}

function makeEllipsoid(name, center, radii, color, cell, segments = 24, rings = 12) {
  const part = new Part(name, color, cell);
  const [cx, cy, cz] = center;
  const [rx, ry, rz] = radii;
  const top = part.vertex(cx, cy + ry, cz, 0.5, 0);
  const rows = [];
  for (let j = 1; j < rings; j += 1) {
    const phi = (Math.PI * j) / rings;
    const row = [];
    for (let i = 0; i < segments; i += 1) {
      const theta = (TAU * i) / segments;
      row.push(
        part.vertex(
          cx + rx * Math.sin(phi) * Math.cos(theta),
          cy + ry * Math.cos(phi),
          cz + rz * Math.sin(phi) * Math.sin(theta),
          i / segments,
          j / rings
        )
      );
    }
    rows.push(row);
  }
  const bottom = part.vertex(cx, cy - ry, cz, 0.5, 1);
  for (let i = 0; i < segments; i += 1) {
    const j = (i + 1) % segments;
    part.triangle(top, rows[0][i], rows[0][j]);
    part.triangle(bottom, rows[rows.length - 1][j], rows[rows.length - 1][i]);
  }
  for (let r = 0; r < rows.length - 1; r += 1) {
    for (let i = 0; i < segments; i += 1) {
      const j = (i + 1) % segments;
      part.quad(rows[r][i], rows[r + 1][i], rows[r + 1][j], rows[r][j]);
    }
  }
  return part.finalize();
}

function makeCylinderZ(name, x, y, z0, z1, radius, color, cell, segments = 12) {
  const part = new Part(name, color, cell);
  const rings = [[], []];
  for (let end = 0; end < 2; end += 1) {
    const z = end === 0 ? z0 : z1;
    for (let i = 0; i < segments; i += 1) {
      const a = (TAU * i) / segments;
      rings[end].push(part.vertex(x + radius * Math.cos(a), y + radius * Math.sin(a), z, i / segments, end));
    }
  }
  for (let i = 0; i < segments; i += 1) {
    const j = (i + 1) % segments;
    part.quad(rings[0][i], rings[0][j], rings[1][j], rings[1][i]);
  }
  const c0 = part.vertex(x, y, z0, 0.5, 0.5);
  const c1 = part.vertex(x, y, z1, 0.5, 0.5);
  for (let i = 0; i < segments; i += 1) {
    const j = (i + 1) % segments;
    part.triangle(c0, rings[0][j], rings[0][i]);
    part.triangle(c1, rings[1][i], rings[1][j]);
  }
  return part.finalize();
}

function sidePoint(x, y, side, offset) {
  const bottom = UPPER_BOTTOM;
  const top = profileAt(x);
  const q = clamp((y - bottom) / Math.max(0.001, top - bottom));
  const z = widthAt(x) * Math.sqrt(Math.max(0, 1 - q * q));
  return side * (z + offset);
}

function makeSideStripe(side, config, index) {
  const part = new Part(`stripe-${side < 0 ? 'left' : 'right'}-${index}`, SNEAKER_COLORS.stripe, SNEAKER_CELLS.stripe);
  const stations = 24;
  const rings = [];
  for (let i = 0; i <= stations; i += 1) {
    const f = i / stations;
    const x = config.start + (config.end - config.start) * f;
    const bottom = UPPER_BOTTOM;
    const top = profileAt(x);
    const mid = bottom + (top - bottom) * config.frac + config.slope * (x - config.start);
    const y0 = clamp(mid - 0.009, bottom + 0.006, top - 0.022);
    const y1 = clamp(mid + 0.009, y0 + 0.006, top - 0.006);
    const outer0 = sidePoint(x, y0, side, 0.007);
    const outer1 = sidePoint(x, y1, side, 0.007);
    const inner0 = sidePoint(x, y0, side, -0.003);
    const inner1 = sidePoint(x, y1, side, -0.003);
    const u = f;
    rings.push([
      part.vertex(x, y0, outer0, u, 0),
      part.vertex(x, y1, outer1, u, 0.33),
      part.vertex(x, y1, inner1, u, 0.66),
      part.vertex(x, y0, inner0, u, 1)
    ]);
  }
  for (let i = 0; i < stations; i += 1) {
    for (let j = 0; j < 4; j += 1) {
      const k = (j + 1) % 4;
      part.quad(rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]);
    }
  }
  part.quad(rings[0][0], rings[0][1], rings[0][2], rings[0][3]);
  const last = rings[rings.length - 1];
  part.quad(last[3], last[2], last[1], last[0]);
  return part.finalize();
}

function makeCollarInsert() {
  const part = new Part('recessed-opening', SNEAKER_COLORS.interior, SNEAKER_CELLS.interior);
  const segments = 48;
  const rings = 12;
  const lift = 0.012;
  const thickness = 0.02;
  const topCenter = part.vertex(OPENING.x, upperSurfaceY(OPENING.x, 0) + lift, 0, 0.5, 0.5);
  const bottomCenter = part.vertex(OPENING.x, upperSurfaceY(OPENING.x, 0) + lift - thickness, 0, 0.5, 0.5);
  const topRings = [];
  const bottomRings = [];
  for (let r = 1; r <= rings; r += 1) {
    const rr = r / rings;
    const topRing = [];
    const bottomRing = [];
    for (let i = 0; i < segments; i += 1) {
      const a = (TAU * i) / segments;
      const x = OPENING.x + OPENING.rx * rr * Math.cos(a);
      const z = OPENING.rz * rr * Math.sin(a);
      const y = upperSurfaceY(x, z) + lift;
      const u = (Math.cos(a) + 1) / 2;
      topRing.push(part.vertex(x, y, z, u, rr));
      bottomRing.push(part.vertex(x, y - thickness, z, u, rr));
    }
    topRings.push(topRing);
    bottomRings.push(bottomRing);
  }
  for (let i = 0; i < segments; i += 1) {
    const j = (i + 1) % segments;
    part.triangle(topCenter, topRings[0][i], topRings[0][j]);
    part.triangle(bottomCenter, bottomRings[0][j], bottomRings[0][i]);
  }
  for (let r = 0; r < rings - 1; r += 1) {
    for (let i = 0; i < segments; i += 1) {
      const j = (i + 1) % segments;
      part.quad(topRings[r][i], topRings[r][j], topRings[r + 1][j], topRings[r + 1][i]);
      part.quad(bottomRings[r][i], bottomRings[r + 1][i], bottomRings[r + 1][j], bottomRings[r][j]);
    }
  }
  const last = rings - 1;
  for (let i = 0; i < segments; i += 1) {
    const j = (i + 1) % segments;
    part.quad(topRings[last][i], bottomRings[last][i], bottomRings[last][j], topRings[last][j]);
  }
  return part.finalize();
}

function makeCollarRim() {
  const part = new Part('collar-rim', SNEAKER_COLORS.tongue, SNEAKER_CELLS.tongue);
  const segments = 64;
  const radial = 10;
  const radius = 0.007;
  const rings = [];
  for (let i = 0; i < segments; i += 1) {
    const a = (TAU * i) / segments;
    const x = OPENING.x + OPENING.rx * Math.cos(a);
    const z = OPENING.rz * Math.sin(a);
    const y = upperSurfaceY(x, z) + 0.014;
    let dx = Math.cos(a) / OPENING.rx;
    let dz = Math.sin(a) / OPENING.rz;
    const dl = Math.hypot(dx, dz) || 1;
    dx /= dl;
    dz /= dl;
    const ring = [];
    for (let j = 0; j < radial; j += 1) {
      const b = (TAU * j) / radial;
      const ro = Math.cos(b) * radius;
      ring.push(part.vertex(x + dx * ro, y + Math.sin(b) * radius, z + dz * ro, i / segments, j / radial));
    }
    rings.push(ring);
  }
  for (let i = 0; i < segments; i += 1) {
    const ni = (i + 1) % segments;
    for (let j = 0; j < radial; j += 1) {
      const nj = (j + 1) % radial;
      part.quad(rings[i][j], rings[i][nj], rings[ni][nj], rings[ni][j]);
    }
  }
  return part.finalize();
}

/* Texture palette locale : maille fine sur le tissu, liserés sur la semelle et
   lacets. Chaque zone est dessinée dans sa propre bande, avec une marge. */
export function createSneakerTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const cellW = canvas.width / ATLAS_COLS;
  const palette = [
    SNEAKER_COLORS.upper,
    SNEAKER_COLORS.toe,
    SNEAKER_COLORS.stripe,
    SNEAKER_COLORS.midsole,
    SNEAKER_COLORS.outsole,
    SNEAKER_COLORS.interior,
    SNEAKER_COLORS.lace,
    SNEAKER_COLORS.tongue,
    SNEAKER_COLORS.accent
  ];
  const rgb = (c) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
  for (let cell = 0; cell < ATLAS_COLS; cell += 1) {
    const color = palette[cell] || SNEAKER_COLORS.accent;
    const x0 = cell * cellW;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, 0, cellW, canvas.height);
    ctx.clip();
    ctx.fillStyle = rgb(color);
    ctx.fillRect(x0, 0, cellW, canvas.height);
    if (cell === SNEAKER_CELLS.upper || cell === SNEAKER_CELLS.toe || cell === SNEAKER_CELLS.tongue) {
      /* maille tissée régulière, sans bruit aléatoire qui créerait des pics */
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      for (let y = 4; y < canvas.height; y += 8) {
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x0 + cellW, y);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.10)';
      for (let x = x0 + 4; x < x0 + cellW; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
    } else if (cell === SNEAKER_CELLS.midsole) {
      ctx.strokeStyle = 'rgba(80,90,100,0.13)';
      for (let y = 18; y < canvas.height; y += 24) {
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x0 + cellW, y);
        ctx.stroke();
      }
    } else if (cell === SNEAKER_CELLS.outsole) {
      ctx.strokeStyle = 'rgba(255,255,255,0.10)';
      for (let y = 12; y < canvas.height; y += 28) {
        ctx.beginPath();
        ctx.moveTo(x0 + 8, y);
        ctx.lineTo(x0 + cellW - 8, y + 8);
        ctx.stroke();
      }
    } else if (cell === SNEAKER_CELLS.interior) {
      const gradient = ctx.createRadialGradient(x0 + cellW / 2, canvas.height / 2, 4, x0 + cellW / 2, canvas.height / 2, canvas.height * 0.7);
      gradient.addColorStop(0, 'rgba(70,85,100,0.35)');
      gradient.addColorStop(1, 'rgba(0,0,0,0.35)');
      ctx.fillStyle = gradient;
      ctx.fillRect(x0, 0, cellW, canvas.height);
    } else if (cell === SNEAKER_CELLS.lace) {
      ctx.strokeStyle = 'rgba(80,90,100,0.18)';
      for (let y = -cellW; y < canvas.height + cellW; y += 14) {
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x0 + cellW, y + cellW);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  canvas.procedural = true;
  return canvas;
}

export function createSneakerMesh() {
  const parts = [
    makeSoleLayer(0, 0.035, SNEAKER_COLORS.outsole, SNEAKER_CELLS.outsole, 'outsole-flat-base'),
    makeSoleLayer(0.035, SNEAKER_DIMENSIONS.soleHeight, SNEAKER_COLORS.midsole, SNEAKER_CELLS.midsole, 'continuous-midsole'),
    makeUpper(),
    makeUpper({
      name: 'turquoise-toe-cap',
      xStart: 0.2,
      stations: 28,
      arcSegments: 28,
      offset: 0.004,
      color: SNEAKER_COLORS.toe,
      cell: SNEAKER_CELLS.toe,
      depress: false
    }),
    makeCollarInsert(),
    makeCollarRim()
  ];
  const tongueX = 0.04;
  const tongueY = upperSurfaceY(tongueX, 0) + 0.012;
  parts.push(
    makeEllipsoid('tongue', [tongueX, tongueY, 0], [0.17, 0.025, 0.065], SNEAKER_COLORS.tongue, SNEAKER_CELLS.tongue)
  );
  for (const x of [-0.07, -0.015, 0.04, 0.095, 0.15]) {
    const q = clamp(1 - Math.pow((x - tongueX) / 0.17, 2));
    const y = tongueY + 0.025 * Math.sqrt(q) + 0.006;
    parts.push(makeCylinderZ(`lace-${x}`, x, y, -0.065, 0.065, 0.007, SNEAKER_COLORS.lace, SNEAKER_CELLS.lace));
  }
  const stripes = [
    { start: -0.38, end: -0.04, frac: 0.38, slope: 0.12 },
    { start: -0.3, end: 0.08, frac: 0.53, slope: 0.1 },
    { start: -0.2, end: 0.16, frac: 0.68, slope: 0.06 }
  ];
  for (const side of [-1, 1]) {
    stripes.forEach((config, index) => parts.push(makeSideStripe(side, config, index)));
  }
  return appendParts(parts);
}
