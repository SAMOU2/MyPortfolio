import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../os/icons.jsx';
import { useLang } from '../os/i18n.js';

/* Menu contextuel générique, façon système d'exploitation : il s'ouvre au
   clic droit, se ferme ailleurs, avec Échap, au redimensionnement ou au
   défilement, et reste toujours dans l'écran. */
export default function ContextMenu({ x, y, items, onClose }) {
  const { t } = useLang();
  useEffect(() => {
    const close = () => onClose();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [onClose]);

  const rows = (items || []).filter(Boolean);
  const height = rows.reduce((sum, it) => sum + (it.sep ? 9 : 30), 12);
  const left = Math.max(6, Math.min(x, window.innerWidth - 262));
  const top = Math.max(6, Math.min(y, window.innerHeight - height - 6));

  return createPortal(
    <div
      className="desktop-menu ctx-menu"
      style={{ left, top }}
      role="menu"
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {rows.map((it, i) =>
        it.sep ? (
          <div key={'sep' + i} className="app-menu-sep" />
        ) : (
          <button
            key={it.label + i}
            className={'drop-row' + (it.danger ? ' danger' : '')}
            disabled={it.disabled}
            role="menuitem"
            onClick={() => {
              onClose();
              if (typeof it.onClick === 'function') it.onClick();
            }}
          >
            <Icon name={it.icon || 'file'} /> <span>{t(it.label)}</span>
            {it.hint && <kbd className="ctx-hint">{it.hint}</kbd>}
          </button>
        )
      )}
    </div>,
    document.body
  );
}
