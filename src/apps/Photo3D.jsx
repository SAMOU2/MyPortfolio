import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { useLang } from '../os/i18n.js';
import { GRID_MAX, heightField, meshFromField, objFromMesh, project } from '../os/photo3d.js';

/* Photo 3D : on importe une photo, elle devient un relief en trois dimensions
   (sa luminance sert de hauteur), qu'on fait tourner à la souris — et qu'on
   peut télécharger en vrai modèle OBJ, couleurs comprises. */
const W = 960;
const H = 560;

export default function Photo3D({ win }) {
  const os = useOS();
  const { t } = useLang();
  const canvasRef = useRef(null);
  const fileRef = useRef(null);
  const frame = useRef(0);
  const drag = useRef(null);

  const [mesh, setMesh] = useState(null);
  const [name, setName] = useState('');
  const [src, setSrc] = useState('');
  const [yaw, setYaw] = useState(-0.18);
  const [pitch, setPitch] = useState(-0.16);
  const [depth, setDepth] = useState(0.42);
  const [spin, setSpin] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    os.setWindowTitle(win.id, t('Photo 3D'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------- rendu : peintre, du fond vers l'avant ---------------- */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);

    let raf = 0;
    let angle = yaw;

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      /* fond discret, pour que le relief se détache */
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#0a1218');
      grad.addColorStop(1, '#070d12');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      if (!mesh) return;
      const { cols, rows, ratio, vertices, colors } = mesh;
      const scale = Math.min(W * 0.62, (H * 0.78) / ratio);
      const cx = W / 2;
      const cy = H / 2;
      const pts = new Float32Array(cols * rows * 3);
      for (let k = 0; k < cols * rows; k += 1) {
        const [px, py, pz] = project(
          vertices[k * 3],
          vertices[k * 3 + 1],
          (vertices[k * 3 + 2] / 0.42) * depth,
          angle,
          pitch,
          scale,
          cx,
          cy
        );
        pts[k * 3] = px;
        pts[k * 3 + 1] = py;
        pts[k * 3 + 2] = pz;
      }
      /* facettes triées de la plus lointaine à la plus proche */
      const quads = [];
      for (let j = 0; j < rows - 1; j += 1) {
        for (let i = 0; i < cols - 1; i += 1) {
          const a = j * cols + i;
          const b = a + 1;
          const c = a + cols;
          const d = c + 1;
          quads.push([a, b, d, c, (pts[a * 3 + 2] + pts[b * 3 + 2] + pts[c * 3 + 2] + pts[d * 3 + 2]) / 4]);
        }
      }
      quads.sort((p, q) => q[4] - p[4]);

      for (const [a, b, c, d] of quads) {
        const k = a * 3;
        const shade = 0.62 + 0.38 * (1 - Math.min(1, Math.max(0, (pts[k + 2] + 0.5) / 1.4)));
        const fill = `rgb(${Math.round(colors[k] * shade)},${Math.round(
          colors[k + 1] * shade
        )},${Math.round(colors[k + 2] * shade)})`;
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(pts[a * 3], pts[a * 3 + 1]);
        ctx.lineTo(pts[b * 3], pts[b * 3 + 1]);
        ctx.lineTo(pts[d * 3], pts[d * 3 + 1]);
        ctx.lineTo(pts[c * 3], pts[c * 3 + 1]);
        ctx.closePath();
        ctx.fill();
        /* un contour de la même couleur ferme les coutures entre facettes
           (sinon la grille apparaît en pointillés) */
        ctx.strokeStyle = fill;
        ctx.lineWidth = 1;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
    };

    const loop = () => {
      if (spin) angle += 0.006;
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [mesh, yaw, pitch, depth, spin]);

  /* ------------------------------ import ------------------------------- */
  const importPhoto = (file) => {
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      os.toast(t('Import impossible'), t('Choisissez une image (PNG, JPEG, WebP).'), 'warning');
      return;
    }
    setBusy(true);
    /* la miniature de la photo d'origine aide à comprendre le relief */
    const reader = new FileReader();
    reader.onload = () => setSrc(String(reader.result || ''));
    reader.readAsDataURL(file);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const cols = Math.min(GRID_MAX, Math.max(32, Math.round(img.width / 6)));
      const small = document.createElement('canvas');
      small.width = cols;
      small.height = Math.max(2, Math.round((cols * img.height) / img.width));
      const sctx = small.getContext('2d');
      sctx.drawImage(img, 0, 0, small.width, small.height);
      const data = sctx.getImageData(0, 0, small.width, small.height);
      setMesh(meshFromField(heightField(data, cols)));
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
    /* le fichier reprend la profondeur réglée à l'écran */
    const scaled = {
      ...mesh,
      vertices: mesh.vertices.map((v, i) => (i % 3 === 2 ? (v / 0.42) * depth : v))
    };
    const obj = objFromMesh(scaled);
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
    drag.current = { x: e.clientX, y: e.clientY, yaw, pitch };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (!drag.current) return;
    setSpin(false);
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
        style={{ width: '100%', height: 'auto', aspectRatio: W + ' / ' + H }}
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
            max="0.9"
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
            setYaw(-0.18);
            setPitch(-0.16);
            setDepth(0.42);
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
