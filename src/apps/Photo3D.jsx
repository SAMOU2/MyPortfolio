import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { useLang } from '../os/i18n.js';
import { GRID_MAX, DEPTH, heightField, meshFromField, objFromMesh } from '../os/photo3d.js';

/* Photo 3D : on importe une photo, sa lumière devient un relief, la carte
   graphique le dessine en une seule fois (texture + maillage) — donc une image
   lisse et nette, pas une mosaïque de facettes. « Télécharger » donne le vrai
   modèle OBJ, couleurs comprises. */
const TEX_MAX = 1024; // taille maximale de la texture envoyée à la carte
const CAM_DIST = 2.6;
const FOV = (40 * Math.PI) / 180;
const START = { yaw: -0.18, pitch: -0.16, depth: DEPTH };

/* ------------------------- petites matrices 4×4 ------------------------- */
const perspective = (fovy, aspect, near, far) => {
  const f = 1 / Math.tan(fovy / 2);
  const nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
};
const mul = (a, b) => {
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
const rotY = (a) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
};
const rotX = (a) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
};
const scaleM = (s) => new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]);
const translateZ = (z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, z, 1]);

/* ------------------------------ shaders -------------------------------- */
/* sources en ASCII pur : certains pilotes refusent les accents dans un shader */
const VERT = [
  'attribute vec3 aPos;',
  'attribute vec2 aUV;',
  'attribute vec3 aNrm;',
  'uniform mat4 uMVP;',
  'uniform mat3 uRot;',
  'uniform float uDepth;',
  'varying vec2 vUV;',
  'varying float vLit;',
  'varying float vSpec;',
  'void main() {',
  '  gl_Position = uMVP * vec4(aPos.x, aPos.y, aPos.z * uDepth, 1.0);',
  '  vUV = aUV;',
  '  vec3 n = normalize(uRot * aNrm);',
  '  vec3 L = normalize(vec3(-0.45, 0.65, 0.85));',
  '  vec3 V = vec3(0.0, 0.0, 1.0);',
  '  vLit = clamp(dot(n, L), 0.0, 1.0);',
  '  vSpec = pow(clamp(dot(n, normalize(L + V)), 0.0, 1.0), 26.0);',
  '}'
].join('\n');

const FRAG = [
  'precision mediump float;',
  'uniform sampler2D uTex;',
  'varying vec2 vUV;',
  'varying float vLit;',
  'varying float vSpec;',
  'void main() {',
  '  vec4 c = texture2D(uTex, vUV);',
  '  vec3 col = c.rgb * (0.72 + 0.46 * vLit) + vec3(vSpec * 0.30);',
  '  gl_FragColor = vec4(col, 1.0);',
  '}'
].join('\n');

/* version de secours, encore plus simple : texture + relief, sans eclairage */
const VERT_SIMPLE = [
  'attribute vec3 aPos;',
  'attribute vec2 aUV;',
  'uniform mat4 uMVP;',
  'uniform float uDepth;',
  'varying vec2 vUV;',
  'void main() {',
  '  gl_Position = uMVP * vec4(aPos.x, aPos.y, aPos.z * uDepth, 1.0);',
  '  vUV = aUV;',
  '}'
].join('\n');

const FRAG_SIMPLE = [
  'precision mediump float;',
  'uniform sampler2D uTex;',
  'varying vec2 vUV;',
  'void main() {',
  '  gl_FragColor = vec4(texture2D(uTex, vUV).rgb * 0.95, 1.0);',
  '}'
].join('\n');

/* compile + link, en gardant le journal pour pouvoir l'afficher si ca casse */
const buildProgram = (gl) => {
  const make = (type, source) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      return { shader: null, log: String(gl.getShaderInfoLog(sh) || 'shader refuse') };
    }
    return { shader: sh, log: '' };
  };
  const link = (vsrc, fsrc) => {
    const vs = make(gl.VERTEX_SHADER, vsrc);
    if (!vs.shader) return { prog: null, log: 'vertex: ' + vs.log };
    const fs = make(gl.FRAGMENT_SHADER, fsrc);
    if (!fs.shader) return { prog: null, log: 'fragment: ' + fs.log };
    const prog = gl.createProgram();
    gl.attachShader(prog, vs.shader);
    gl.attachShader(prog, fs.shader);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      return { prog: null, log: 'link: ' + String(gl.getProgramInfoLog(prog) || '') };
    }
    return { prog: prog, log: '' };
  };
  /* on essaie la version complète (éclairage), puis une version simple :
     l'essentiel est de toujours voir le relief */
  const full = link(VERT, FRAG);
  if (full.prog) return { prog: full.prog, log: '', simple: false };
  const basic = link(VERT_SIMPLE, FRAG_SIMPLE);
  if (basic.prog) return { prog: basic.prog, log: full.log, simple: true };
  return { prog: null, log: basic.log || full.log };
};

export default function Photo3D({ win }) {
  const os = useOS();
  const { t } = useLang();
  const canvasRef = useRef(null);
  const fileRef = useRef(null);
  const drag = useRef(null);
  const view = useRef({ yaw: START.yaw, pitch: START.pitch, depth: START.depth, spin: true });
  const phase = useRef(0); // rotation automatique (sans re-rendu React)
  const dirty = useRef(true);

  const [mesh, setMesh] = useState(null);
  const [tex, setTex] = useState(null);
  const [name, setName] = useState('');
  const [src, setSrc] = useState('');
  const [yaw, setYaw] = useState(START.yaw);
  const [pitch, setPitch] = useState(START.pitch);
  const [depth, setDepth] = useState(START.depth);
  const [spin, setSpin] = useState(true);
  const [busy, setBusy] = useState(false);
  const [glError, setGlError] = useState('');

  useEffect(() => {
    os.setWindowTitle(win.id, t('Photo 3D'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* l'état des réglages alimente la boucle de rendu sans la relancer */
  useEffect(() => {
    view.current = { yaw, pitch, depth, spin };
    dirty.current = true;
  }, [yaw, pitch, depth, spin]);

  /* ----------------------------- rendu WebGL ----------------------------- */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    let gl = null;
    try {
      gl = canvas.getContext('webgl', { antialias: true, alpha: false, depth: true });
    } catch {
      gl = null;
    }
    if (!gl) {
      setGlError('WebGL indisponible');
      return undefined;
    }
    setGlError('');
    const built = buildProgram(gl);
    if (!built.prog) {
      setGlError(built.log);
      return undefined;
    }
    const prog = built.prog;
    gl.useProgram(prog);

    const aPos = gl.getAttribLocation(prog, 'aPos');
    const aUV = gl.getAttribLocation(prog, 'aUV');
    const aNrm = gl.getAttribLocation(prog, 'aNrm'); // -1 en mode simplifié
    const uMVP = gl.getUniformLocation(prog, 'uMVP');
    const uRot = gl.getUniformLocation(prog, 'uRot');
    const uDepth = gl.getUniformLocation(prog, 'uDepth');
    const uTex = gl.getUniformLocation(prog, 'uTex');

    /* maillage : trois tampons + un tampon d'indices, téléversés une fois */
    let buffers = null;
    if (mesh) {
      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
      const uvBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.uvs, gl.STATIC_DRAW);
      const nrmBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, nrmBuf);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.normals, gl.STATIC_DRAW);
      const idxBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      buffers = {
        posBuf,
        uvBuf,
        nrmBuf,
        idxBuf,
        count: mesh.indices.length,
        type: mesh.indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT
      };
    }

    /* texture : la photo elle-même, en pleine résolution (≤ 1024 px) */
    let texture = null;
    if (tex) {
      texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(uTex, 0);
    }

    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(0.027, 0.043, 0.059, 1);

    const draw = () => {
      const w = canvas.width || 1;
      const h = canvas.height || 1;
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!buffers) return;

      const v = view.current;
      const aspect = w / h;
      const visH = 2 * CAM_DIST * Math.tan(FOV / 2);
      const visW = visH * aspect;
      const s = Math.min(visW * 0.86, (visH * 0.84) / mesh.ratio);
      const rot = mul(rotX(v.pitch), rotY(v.yaw + phase.current));
      const mvp = mul(
        perspective(FOV, aspect, 0.1, 20),
        mul(translateZ(-CAM_DIST), mul(rot, scaleM(s)))
      );

      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.posBuf);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.uvBuf);
      gl.enableVertexAttribArray(aUV);
      gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 0, 0);
      if (aNrm >= 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers.nrmBuf);
        gl.enableVertexAttribArray(aNrm);
        gl.vertexAttribPointer(aNrm, 3, gl.FLOAT, false, 0, 0);
      }

      gl.uniformMatrix4fv(uMVP, false, mvp);
      if (uRot) {
        gl.uniformMatrix3fv(
          uRot,
          false,
          new Float32Array([rot[0], rot[1], rot[2], rot[4], rot[5], rot[6], rot[8], rot[9], rot[10]])
        );
      }
      gl.uniform1f(uDepth, v.depth);
      if (texture) gl.bindTexture(gl.TEXTURE_2D, texture);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.idxBuf);
      gl.drawElements(gl.TRIANGLES, buffers.count, buffers.type, 0);
    };

    /* taille du dessin = taille réelle à l'écran (net sur écran dense) */
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.round((canvas.clientWidth || 640) * dpr));
      const h = Math.max(1, Math.round((canvas.clientHeight || 400) * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      dirty.current = true;
    };
    resize();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (observer) observer.observe(canvas);
    window.addEventListener('resize', resize);

    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const v = view.current;
      if (!v.spin && !dirty.current) return; // rien ne bouge : aucun calcul
      dirty.current = false;
      if (v.spin) phase.current += 0.006;
      draw();
    };
    dirty.current = true;
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      if (observer) observer.disconnect();
      window.removeEventListener('resize', resize);
      if (buffers) {
        gl.deleteBuffer(buffers.posBuf);
        gl.deleteBuffer(buffers.uvBuf);
        gl.deleteBuffer(buffers.nrmBuf);
        gl.deleteBuffer(buffers.idxBuf);
      }
      if (texture) gl.deleteTexture(texture);
      gl.deleteProgram(prog);
    };
  }, [mesh, tex]);

  /* ------------------------------ import ------------------------------- */
  const importPhoto = (file) => {
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      os.toast(t('Import impossible'), t('Choisissez une image (PNG, JPEG, WebP).'), 'warning');
      return;
    }
    setBusy(true);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      /* la photo est réduite à 1024 px : assez net à l'écran, et légère */
      const k = Math.min(1, TEX_MAX / Math.max(img.width, img.height));
      const cw = Math.max(2, Math.round(img.width * k));
      const ch = Math.max(2, Math.round(img.height * k));
      const texCanvas = document.createElement('canvas');
      texCanvas.width = cw;
      texCanvas.height = ch;
      const tctx = texCanvas.getContext('2d');
      tctx.imageSmoothingQuality = 'high';
      tctx.drawImage(img, 0, 0, cw, ch);

      /* le relief se calcule sur cette même image, aucun envoi au serveur */
      const data = tctx.getImageData(0, 0, cw, ch);
      const cols = Math.min(GRID_MAX, Math.max(48, Math.round(cw / 7)));
      setMesh(meshFromField(heightField(data, cols)));
      setTex(texCanvas);
      try {
        setSrc(texCanvas.toDataURL('image/jpeg', 0.82));
      } catch {
        setSrc('');
      }
      setName(file.name);
      URL.revokeObjectURL(url);
      setBusy(false);
      os.toast(t('Photo convertie en 3D'), t('Faites glisser pour tourner le relief.'), 'check');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setBusy(false);
      os.toast(t('Import impossible'), t('Cette image ne peut pas être lue.'), 'warning');
    };
    img.src = url;
  };

  /* ---------------------------- téléchargement -------------------------- */
  const download = () => {
    if (!mesh) {
      os.toast(t('Rien à télécharger'), t('Importez d’abord une photo.'), 'warning');
      return;
    }
    /* le fichier reprend le relief réglé à l'écran */
    const obj = objFromMesh(mesh, { depth });
    const blob = new Blob([obj], { type: 'model/obj' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (name.replace(/\.[^.]+$/, '') || 'photo') + '-3d.obj';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    os.toast(
      t('Modèle 3D téléchargé'),
      t('{n} sommets, {f} facettes — fichier OBJ avec les couleurs.', {
        n: mesh.cols * mesh.rows,
        f: (mesh.cols - 1) * (mesh.rows - 1)
      }),
      'download'
    );
  };

  /* ------------------------------ rotation ------------------------------ */
  const onDown = (e) => {
    drag.current = { x: e.clientX, y: e.clientY, yaw: view.current.yaw, pitch: view.current.pitch };
    if (spin) {
      /* on fige la rotation en cours : la vue ne saute pas */
      setYaw(view.current.yaw + phase.current);
      phase.current = 0;
      setSpin(false);
    }
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (!drag.current) return;
    setYaw(drag.current.yaw + (e.clientX - drag.current.x) * 0.008);
    setPitch(Math.max(-1.1, Math.min(1.1, drag.current.pitch + (e.clientY - drag.current.y) * 0.006)));
  };
  const onUp = () => {
    drag.current = null;
  };

  return (
    <div className="p3d">
      <canvas
        ref={canvasRef}
        className="p3d-canvas"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerLeave={onUp}
        aria-label={t('Aperçu 3D de la photo')}
        role="img"
      />

      {glError && src && (
        <img className="p3d-flat" src={src} alt={t('Photo d’origine')} />
      )}

      {glError && (
        <p className="p3d-nogl">
          {t('La 3D ne s’affiche pas sur ce navigateur. Le modèle OBJ reste téléchargeable.')}{' '}
          <span className="p3d-gl-log">{glError}</span>
        </p>
      )}

      {!mesh && (
        <div className="p3d-empty">
          <Icon name="box" />
          <p>{t('Importez une photo : sa lumière devient du relief, en 3D.')}</p>
        </div>
      )}

      <div className="p3d-bar">
        {src && (
          <span className="p3d-src-wrap" title={t('Photo d’origine')}>
            <img className="p3d-src" src={src} alt={t('Photo d’origine')} />
            <span className="p3d-arrow" aria-hidden="true">
              →
            </span>
          </span>
        )}
        <label className="btn btn-sm btn-primary">
          <Icon name="upload" /> {busy ? t('Conversion…') : t('Importer une photo')}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const file = (e.target.files || [])[0];
              e.target.value = '';
              importPhoto(file);
            }}
          />
        </label>

        <label className="p3d-depth">
          {t('Relief')}
          <input
            type="range"
            min="0.05"
            max="0.8"
            step="0.01"
            value={depth}
            onChange={(e) => setDepth(Number(e.target.value))}
          />
        </label>

        <button
          className={'btn btn-sm btn-ghost' + (spin ? ' on' : '')}
          onClick={() => setSpin((s) => !s)}
          title={t('Rotation automatique')}
        >
          <Icon name="refresh" /> {spin ? t('Rotation auto') : t('Rotation arrêtée')}
        </button>

        <button
          className="btn btn-sm btn-ghost"
          onClick={() => {
            phase.current = 0;
            setYaw(START.yaw);
            setPitch(START.pitch);
            setDepth(START.depth);
          }}
        >
          <Icon name="back" /> {t('Vue de départ')}
        </button>

        <button className="btn btn-sm btn-primary p3d-dl" onClick={download}>
          <Icon name="download" /> {t('Télécharger la 3D')}
        </button>
      </div>

      <p className="p3d-note">
        {mesh
          ? t('{n} sommets · {f} facettes · glissez pour tourner, molette non requise.', {
              n: mesh.cols * mesh.rows,
              f: (mesh.cols - 1) * (mesh.rows - 1)
            })
          : t('La photo reste sur votre appareil : rien n’est envoyé au serveur.')}
        {mesh && ' ' + t('Le relief suit les lumières : les zones claires ressortent, les sombres s’enfoncent.')}
      </p>
    </div>
  );
}
