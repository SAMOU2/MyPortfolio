import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { useLang } from '../os/i18n.js';
import {
  GRID_MAX,
  DEPTH,
  camera,
  heightField,
  meshFromField,
  objFromMesh,
  renderRelief
} from '../os/photo3d.js';

/* Photo 3D : on importe une photo, sa lumière devient un relief, et on la fait
   tourner à la souris. « Télécharger » donne le vrai modèle OBJ, couleurs
   comprises.

   Le rendu passe d'abord par la carte graphique (WebGL) : un seul appel de
   dessin, donc aucune couture entre les facettes. Si le pilote refuse de
   dessiner — on le vérifie en relisant les pixels — la même scène est rendue
   en JavaScript (src/os/photo3d.js) : l'application montre toujours la photo. */
const TEX_MAX = 1024; // taille maximale de la texture
const CPU_MAX = 620; // largeur maximale du rendu logiciel
const START = { yaw: -0.18, pitch: -0.16, depth: DEPTH };
const CLEAR = [7, 11, 15]; // couleur de fond du canevas
/* rotation automatique : un balancement de ±20° qui montre le relief sans
   jamais présenter la photo de profil (où elle disparaîtrait) */
const sway = (t) => Math.sin(t) * 0.35;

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
  const vs = make(gl.VERTEX_SHADER, VERT);
  if (!vs.shader) return { prog: null, log: vs.log };
  const fs = make(gl.FRAGMENT_SHADER, FRAG);
  if (!fs.shader) return { prog: null, log: fs.log };
  const prog = gl.createProgram();
  gl.attachShader(prog, vs.shader);
  gl.attachShader(prog, fs.shader);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    return { prog: null, log: String(gl.getProgramInfoLog(prog) || 'link') };
  }
  return { prog, log: '' };
};

export default function Photo3D({ win }) {
  const os = useOS();
  const { t } = useLang();
  const glCanvasRef = useRef(null);
  const cpuCanvasRef = useRef(null);
  const fileRef = useRef(null);
  const drag = useRef(null);
  const view = useRef({ yaw: START.yaw, pitch: START.pitch, depth: START.depth, spin: true, zoom: 1 });
  const phase = useRef(0); // rotation automatique (sans re-rendu React)
  const dirty = useRef(true);

  const [mesh, setMesh] = useState(null); // maillage fin (affichage + OBJ)
  const [cpuMesh, setCpuMesh] = useState(null); // maillage allégé (rendu logiciel)
  const [tex, setTex] = useState(null);
  const [name, setName] = useState('');
  const [src, setSrc] = useState('');
  const [yaw, setYaw] = useState(START.yaw);
  const [pitch, setPitch] = useState(START.pitch);
  const [depth, setDepth] = useState(START.depth);
  const [spin, setSpin] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState(false);
  const [cpu, setCpu] = useState(false); // repli : rendu en JavaScript

  useEffect(() => {
    os.setWindowTitle(win.id, t('Photo 3D'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* l'état des réglages alimente la boucle de rendu sans la relancer */
  useEffect(() => {
    view.current = { yaw, pitch, depth, spin, zoom };
    dirty.current = true;
  }, [yaw, pitch, depth, spin, zoom]);

  /* ----------------------------- rendu WebGL ----------------------------- */
  useEffect(() => {
    if (cpu) return undefined;
    const canvas = glCanvasRef.current;
    if (!canvas) return undefined;
    let gl = null;
    try {
      gl = canvas.getContext('webgl', { antialias: true, alpha: false, depth: true });
    } catch {
      gl = null;
    }
    if (!gl) {
      setCpu(true); // pas de carte graphique : on rendra en JavaScript
      return undefined;
    }

    const built = buildProgram(gl);
    if (!built.prog) {
      setCpu(true);
      return undefined;
    }
    const prog = built.prog;
    gl.useProgram(prog);

    const aPos = gl.getAttribLocation(prog, 'aPos');
    const aUV = gl.getAttribLocation(prog, 'aUV');
    const aNrm = gl.getAttribLocation(prog, 'aNrm');
    const uMVP = gl.getUniformLocation(prog, 'uMVP');
    const uRot = gl.getUniformLocation(prog, 'uRot');
    const uDepth = gl.getUniformLocation(prog, 'uDepth');
    const uTex = gl.getUniformLocation(prog, 'uTex');
    if (aPos < 0 || aUV < 0) {
      setCpu(true);
      return undefined;
    }

    /* maillage : trois tampons de sommets et le tampon d'indices */
    let buffers = null;
    if (mesh) {
      const make = (data) => {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        return b;
      };
      const posBuf = make(mesh.vertices);
      const uvBuf = make(mesh.uvs);
      const nrmBuf = make(mesh.normals);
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

    /* texture : la photo elle-même (≤ 1024 px) */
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
    gl.clearColor(CLEAR[0] / 255, CLEAR[1] / 255, CLEAR[2] / 255, 1);

    const draw = () => {
      const w = canvas.width || 1;
      const h = canvas.height || 1;
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!buffers) return;

      const v = view.current;
      const { mvp, rot } = camera(w / h, v.yaw + sway(phase.current), v.pitch, mesh.ratio, v.zoom);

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

    /* vérification : si la carte graphique n'a rien écrit, on passe au
       rendu logiciel plutôt que de laisser un rectangle noir */
    let checked = false;
    const verify = () => {
      if (checked || !buffers) return;
      checked = true;
      const w = canvas.width || 0;
      const h = canvas.height || 0;
      if (w < 16 || h < 16) return;
      try {
        const size = 48;
        const px = new Uint8Array(size * size * 4);
        gl.readPixels(
          Math.max(0, Math.floor(w / 2) - size / 2),
          Math.max(0, Math.floor(h / 2) - size / 2),
          size,
          size,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          px
        );
        let drawn = false;
        for (let i = 0; i < px.length; i += 4) {
          if (
            Math.abs(px[i] - CLEAR[0]) > 6 ||
            Math.abs(px[i + 1] - CLEAR[1]) > 6 ||
            Math.abs(px[i + 2] - CLEAR[2]) > 6
          ) {
            drawn = true;
            break;
          }
        }
        if (!drawn) setCpu(true);
      } catch {
        setCpu(true);
      }
    };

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
    let frames = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const v = view.current;
      if (!v.spin && !dirty.current) return; // rien ne bouge : aucun calcul
      dirty.current = false;
      if (v.spin) phase.current += 0.012;
      draw();
      frames += 1;
      if (frames === 2) verify();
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
  }, [mesh, tex, cpu]);

  /* ---------------------- rendu logiciel (repli) ------------------------- */
  useEffect(() => {
    if (!cpu) return undefined;
    const canvas = cpuCanvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const photo = tex && tex.getContext ? tex.getContext('2d') : null;
    let pixels = null;
    if (photo && tex.width && tex.height) {
      try {
        pixels = photo.getImageData(0, 0, tex.width, tex.height);
      } catch {
        pixels = null;
      }
    }

    const off = document.createElement('canvas');
    const octx = off.getContext('2d');

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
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

    const draw = () => {
      const v = view.current;
      const aspect = (canvas.clientWidth || 640) / (canvas.clientHeight || 400);
      const w = Math.max(80, Math.min(CPU_MAX, Math.round(canvas.clientWidth || CPU_MAX)));
      const h = Math.max(60, Math.round(w / aspect));
      off.width = w;
      off.height = h;
      const data = renderRelief(cpuMesh, pixels, w, h, {
        yaw: v.yaw + sway(phase.current),
        pitch: v.pitch,
        depth: v.depth,
        zoom: v.zoom
      });
      if (!octx || !octx.putImageData) return;
      let image = null;
      if (typeof ImageData === 'function') {
        try {
          image = new ImageData(data, w, h);
        } catch {
          image = null;
        }
      }
      if (!image && octx.createImageData) {
        image = octx.createImageData(w, h);
        if (image && image.data) image.data.set(data);
      }
      if (!image || !image.data) return; // navigateur sans manipulation d'images
      octx.putImageData(image, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, 0, 0, w, h, 0, 0, canvas.width, canvas.height);
    };

    let raf = 0;
    let last = 0;
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const v = view.current;
      if (!v.spin && !dirty.current) return;
      if (now - last < 70) return; // le rendu logiciel est plus lent : ~14 im/s
      last = now;
      dirty.current = false;
      if (v.spin) phase.current += 0.05;
      draw();
    };
    dirty.current = true;
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      if (observer) observer.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [cpu, cpuMesh, tex]);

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
      /* maillage allégé, pour le rendu logiciel */
      setCpuMesh(meshFromField(heightField(data, Math.min(96, cols))));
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

  /* -------------------------------- zoom -------------------------------- */
  /* la molette zoome directement sur la photo : aucun bouton à chercher */
  const stageRef = useRef(null);
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const step = Math.exp(-e.deltaY * 0.0016);
      setZoom((z) => Math.max(0.45, Math.min(2.8, z * step)));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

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
      <div className="p3d-stage" ref={stageRef}>
        <canvas
          ref={glCanvasRef}
          className={'p3d-canvas' + (cpu ? ' off' : '')}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerLeave={onUp}
          aria-label={t('Aperçu 3D de la photo')}
          role="img"
        />
        <canvas
          ref={cpuCanvasRef}
          className={'p3d-canvas p3d-cpu' + (cpu ? '' : ' off')}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerLeave={onUp}
          aria-label={t('Aperçu 3D de la photo')}
          role="img"
        />
        {!mesh && (
          <div className="p3d-empty">
            <Icon name="box" />
            <p>{t('Importez une photo : sa lumière devient du relief, en 3D.')}</p>
          </div>
        )}
      </div>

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

        <label className="p3d-depth" title={t('Profondeur du relief')}>
          <span className="p3d-depth-name">{t('Relief')}</span>
          <input
            type="range"
            min="0.02"
            max="0.35"
            step="0.005"
            value={depth}
            style={{ '--val': Math.round(((depth - 0.02) / 0.33) * 100) }}
            onChange={(e) => setDepth(Number(e.target.value))}
            aria-label={t('Profondeur du relief')}
          />
          <span className="p3d-depth-val">{Math.round(((depth - 0.02) / 0.33) * 100)} %</span>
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
            setZoom(1);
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
          ? t('{n} sommets · {f} facettes · glissez pour tourner, molette pour zoomer.', {
              n: mesh.cols * mesh.rows,
              f: (mesh.cols - 1) * (mesh.rows - 1)
            })
          : t('La photo reste sur votre appareil : rien n’est envoyé au serveur.')}
        {mesh && ' ' + t('Le relief suit les lumières : les zones claires ressortent, les sombres s’enfoncent.')}
      </p>
    </div>
  );
}
