import React, { useEffect, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { profile } from '../os/data.js';

export default function BottomPanel() {
  const os = useOS();
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(t);
  }, []);

  const wins = os.windows.filter((w) => w.ws === os.workspace);

  return (
    <footer className="panel bottom">
      <div className="ws-list" aria-label="Espaces de travail">
        {[1, 2, 3, 4].map((n) => (
          <button
            key={n}
            className={'ws-btn' + (os.workspace === n ? ' active' : '')}
            onClick={() => os.setWorkspace(n)}
            title={'Espace de travail ' + n}
          >
            {n}
            {os.windows.some((w) => w.ws === n) && <i className="ws-dot" />}
          </button>
        ))}
      </div>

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
    </footer>
  );
}
