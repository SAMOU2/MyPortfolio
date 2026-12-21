import React, { useEffect, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { profile, listDir } from '../os/data.js';
import { useSystemInfo, bytes } from '../os/sysinfo.js';
import ContextMenu from './ContextMenu.jsx';
import CalendarDrop from './CalendarDrop.jsx';

/* Durée compacte pour la barre du bas : « 3 j 4 h », « 2 h 14 », « 12 min ». */
function shortUptime(seconds) {
  const s = Number(seconds);
  if (!Number.isFinite(s) || s <= 0) return '—';
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  if (days > 0) return `${days} j ${hours} h`;
  if (hours > 0) return `${hours} h ${String(minutes).padStart(2, '0')}`;
  return `${minutes} min`;
}

export default function BottomPanel() {
  const os = useOS();
  const [now, setNow] = useState(new Date());
  const [ctx, setCtx] = useState(null);
  const [calOpen, setCalOpen] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  /* le menu du panneau haut peut demander l'ouverture du calendrier */
  useEffect(() => {
    const open = () => setCalOpen(true);
    document.addEventListener('samuel-os:calendar', open);
    return () => document.removeEventListener('samuel-os:calendar', open);
  }, []);

  useEffect(() => {
    if (!calOpen) return undefined;
    const close = (e) => {
      if (!e.target.closest('.cal-drop, .bottom-clock-btn')) setCalOpen(false);
    };
    const key = (e) => e.key === 'Escape' && setCalOpen(false);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', key);
    };
  }, [calOpen]);

  const wins = os.windows.filter((w) => w.ws === os.workspace);
  const trashCount = listDir('/corbeille').length;

  /* État réel de la machine (mémoire vive + uptime), rafraîchi toutes les 30 s. */
  const sys = useSystemInfo(30000);
  const mem = sys.data && sys.data.memory ? sys.data.memory : null;
  const up = sys.data && sys.data.host ? sys.data.host.uptime : null;
  const timeStr = now.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: !os.prefs.clock24
  });
  const dateStr = now.toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  });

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
          className="tray-btn tray-trash"
          title="Corbeille"
          onClick={() => os.openApp('files', { path: '/corbeille' })}
        >
          <Icon name="trash" />
          {trashCount > 0 && <span className="tray-count">{trashCount}</span>}
        </button>
        <span className="user-tag">
          <Icon name="user" />
          {profile.user}@{profile.host}
        </span>
        <button
          className={'bottom-state' + (mem ? '' : ' off')}
          onClick={() => os.openApp('system')}
          title={
            mem
              ? `Mémoire ${bytes(mem.used)} / ${bytes(mem.total)} (${mem.percent} %) · En marche depuis ${shortUptime(up)} · ${wins.length} fenêtre(s) ouverte(s)`
              : 'Mesures système indisponibles — ouvrir le moniteur'
          }
          aria-label="État du système : mémoire et uptime"
        >
          <Icon name="monitor" />
          <span className="bs-ram">{mem ? bytes(mem.used, 1) : '—'}</span>
          <span className="bs-sep">·</span>
          <span className="bs-up">{mem ? shortUptime(up) : 'hors ligne'}</span>
        </button>
        <button
          className={'bottom-clock-btn' + (calOpen ? ' active' : '')}
          onClick={() => setCalOpen((o) => !o)}
          title={dateStr + ' · ' + timeStr}
          aria-label="Date, heure et calendrier"
          aria-expanded={calOpen}
        >
          <span className="bc-date">{dateStr}</span>
          <b>{timeStr}</b>
        </button>
      </div>

      {calOpen && <CalendarDrop onClose={() => setCalOpen(false)} />}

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
