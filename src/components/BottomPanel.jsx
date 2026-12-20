import React, { useEffect, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { profile } from '../os/data.js';
import ContextMenu from './ContextMenu.jsx';

export default function BottomPanel() {
  const os = useOS();
  const [now, setNow] = useState(new Date());
  const [ctx, setCtx] = useState(null);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(t);
  }, []);

  const wins = os.windows.filter((w) => w.ws === os.workspace);

  return (
    <footer className="panel bottom">
      <button
        className="panel-mini"
        onClick={() => os.minimizeAll(os.workspace)}
        title="Afficher le bureau"
      >
        <Icon name="monitor" />
      </button>

      <div className="tasklist">
        {wins.length === 0 && <span className="tasklist-empty">Aucune fenêtre ouverte</span>}
        {wins.map((w) => {
          const meta = os.registry[w.appId];
          return (
            <button
              key={w.id}
              className={
                'task' + (os.focusedId === w.id ? ' active' : '') + (w.minimized ? ' min' : '')
              }
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setCtx({ x: e.clientX, y: e.clientY, win: w });
              }}
              onClick={() => {
                if (os.focusedId === w.id && !w.minimized) os.minimizeWindow(w.id);
                else {
                  os.restoreWindow(w.id);
                  os.focusWindow(w.id);
                }
              }}
              title={w.title || meta?.title}
            >
              <Icon name={meta?.icon || 'window'} />
              <span className="task-title">{w.title || meta?.title}</span>
              <span
                className="task-close"
                role="button"
                tabIndex={-1}
                aria-label="Fermer"
                onClick={(e) => {
                  e.stopPropagation();
                  os.closeWindow(w.id);
                }}
              >
                ×
              </span>
            </button>
          );
        })}
      </div>

      <div className="panel-right">
        <button
          className="tray-btn"
          title="Corbeille"
          onClick={() => os.openApp('files', { path: '/corbeille' })}
        >
          <Icon name="trash" />
        </button>
        <span className="user-tag">
          <Icon name="user" />
          {profile.user}@{profile.host}
        </span>
        <span className="bottom-clock">
          {now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>

      {ctx && (
        <ContextMenu
          x={ctx.x}
          y={ctx.y}
          onClose={() => setCtx(null)}
          items={[
            {
              label: ctx.win.minimized ? 'Restaurer' : 'Réduire',
              icon: ctx.win.minimized ? 'window' : 'up',
              onClick: () =>
                ctx.win.minimized ? os.restoreWindow(ctx.win.id) : os.minimizeWindow(ctx.win.id)
            },
            {
              label: 'Agrandir / Restaurer',
              icon: 'box',
              onClick: () => os.toggleMaximize(ctx.win.id)
            },
            { sep: true },
            {
              label: 'Fermer',
              icon: 'close',
              onClick: () => os.closeWindow(ctx.win.id)
            }
          ]}
        />
      )}
    </footer>
  );
}
