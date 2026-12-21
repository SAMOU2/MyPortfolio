import React, { useEffect, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { useLang } from '../os/i18n.js';

export default function ImageViewer({ win }) {
  const { t } = useLang();
  const os = useOS();
  const src = win.args?.src || '/assets/samuel.jpg';
  const title = win.args?.title || src.split('/').pop();
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    os.setWindowTitle(win.id, title + ' — Visionneuse d’images');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title]);

  return (
    <div className="iv">
      <div className="iv-toolbar">
        <button className="btn btn-sm btn-ghost" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}>−</button>
        <button className="btn btn-sm btn-ghost" onClick={() => setZoom(1)}>{Math.round(zoom * 100)} %</button>
        <button className="btn btn-sm btn-ghost" onClick={() => setZoom((z) => Math.min(3, z + 0.25))}>+</button>
        <span className="ed-spacer" />
        <span className="iv-size">{title}</span>
        <button className="btn btn-sm" onClick={() => os.openExternal(src)}>
          <Icon name="external" /> Ouvrir
        </button>
      </div>
      <div className="iv-stage">
        <img
          className="iv-img"
          src={src}
          alt={title}
          style={{ transform: `scale(${zoom})` }}
        />
      </div>
      <div className="iv-status">
        <span>{title}</span>
        <span className="ed-spacer" />
        <span>{t('Photo de profil · Samuel')}</span>
      </div>
    </div>
  );
}
