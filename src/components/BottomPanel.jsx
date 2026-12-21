import React, { useEffect, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { useTrash } from '../os/media.js';
import { useLang } from '../os/i18n.js';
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

/* Mini-graphe d'état façon « moniteur de charge » de Kali / XFCE :
   une barre par relevé, verte puis orange puis rouge selon la pression. */
const SPARK_POINTS = 28;

function levelColor(percent) {
  const v = Number(percent);
  if (!Number.isFinite(v)) return '#2b3a41';
  if (v >= 85) return '#d9584a';
  if (v >= 60) return '#e8b04b';
  return '#3ddc84';
}

/* Vrai graphe (courbe + aire), façon moniteur de charge : l'échelle verticale
   se cale sur la variation réelle, sinon une mémoire stable donnerait une
   ligne plate illisible. */
function Sparkline({ values, color }) {
  const W = 100;
  const H = 30;
  const pts = values.length > 1 ? values : [values[0] || 0, values[0] || 0];
  const low = Math.min(...pts);
  const high = Math.max(...pts);
  /* marge proportionnelle à la variation, avec un minimum lisible : une
     mémoire très stable reste une courbe, pas un trait plat au hasard */
  const pad = Math.max(0.6, (high - low) * 0.6);
  let lo = Math.max(0, low - pad);
  let hi = Math.min(100, high + pad);
  if (hi - lo < 2) {
    const mid = (hi + lo) / 2;
    lo = Math.max(0, mid - 1);
    hi = Math.min(100, mid + 1);
  }
  const span = hi - lo || 1;
  const step = W / (pts.length - 1);
  const coords = pts.map((value, i) => [i * step, H - ((value - lo) / span) * H]);
  const line = coords
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ');
  const [lastX, lastY] = coords[coords.length - 1];
  return (
    <svg className="bs-graph" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="bs-graph-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.5" />
          <stop offset="100%" stopColor={color} stopOpacity="0.03" />
        </linearGradient>
      </defs>
      <line
        x1="0"
        y1={H / 2}
        x2={W}
        y2={H / 2}
        stroke="rgba(255, 255, 255, 0.09)"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <path d={`${line} L${W},${H} L0,${H} Z`} fill="url(#bs-graph-fill)" />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={lastX} cy={lastY} r="2" fill={color} />
    </svg>
  );
}

export default function BottomPanel() {
  const os = useOS();
  const { t } = useLang();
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
  const trash = useTrash();
  const trashCount = trash.length;

  /* État réel de la machine, relevé toutes les 6 s pour alimenter le graphe. */
  const sys = useSystemInfo(6000);
  const mem = sys.data && sys.data.memory ? sys.data.memory : null;
  const up = sys.data && sys.data.host ? sys.data.host.uptime : null;

  const [history, setHistory] = useState([]);

  /* pourcentage non arrondi : c'est lui qui donne une courbe vivante */
  const percent = mem && mem.total ? (mem.used / mem.total) * 100 : null;

  useEffect(() => {
    if (percent === null) return;
    setHistory((prev) =>
      prev.length === 0
        ? Array(SPARK_POINTS).fill(percent)
        : [...prev.slice(-(SPARK_POINTS - 1)), percent]
    );
  }, [percent]);

  /* fenêtre glissante : les 28 dernières mesures */
  const points = history.length ? history : Array(SPARK_POINTS).fill(0);
  const currentPercent = percent === null ? 0 : percent;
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
        title={t('Afficher le bureau')}
      >
        <Icon name="monitor" />
      </button>

      <div className="tasklist">
        {wins.length === 0 && <span className="tasklist-empty">{t('Aucune fenêtre ouverte')}</span>}
        {wins.map((w) => {
          const meta = os.registry[w.appId];
          return (
            <button
              key={w.id}
              data-win-id={w.id}
              className={
                'task' + (os.focusedId === w.id ? ' active' : '') + (w.minimized ? ' min' : '')
              }
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setCtx({ x: e.clientX, y: e.clientY, win: w });
              }}
              onClick={() => {
                /* pendant une réduction en cours, un clic restaure : jamais deux
                   demandes concurrentes sur la même fenêtre */
                const busy = os.genieRunning ? os.genieRunning(w.id) : false;
                if (os.focusedId === w.id && !w.minimized && !busy) os.minimizeWindow(w.id);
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
                aria-label={t('Fermer')}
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
          title={t('Corbeille')}
          onClick={() => os.openApp('files', { path: '/corbeille' })}
        >
          <Icon name="trash" />
          {trashCount > 0 && <span className="tray-count">{trashCount}</span>}
        </button>
        <button
          className={'bottom-state' + (mem ? '' : ' off')}
          onClick={() => os.openApp('system')}
          title={
            mem
              ? `Mémoire ${bytes(mem.used)} / ${bytes(mem.total)} (${mem.percent} %) · En marche depuis ${shortUptime(up)} · ${wins.length} fenêtre(s) ouverte(s)`
              : 'Mesures système indisponibles — ouvrir le moniteur'
          }
          aria-label={t('État du système : mémoire, charge et uptime (graphe)')}
        >
          <Icon name="monitor" />
          <Sparkline values={points} color={levelColor(currentPercent)} />
          <span className="bs-ram">{mem ? bytes(mem.used, 1) : '—'}</span>
          <span className="bs-sep">·</span>
          <span className="bs-up">{mem ? shortUptime(up) : 'hors ligne'}</span>
        </button>
        <button
          className={'bottom-clock-btn' + (calOpen ? ' active' : '')}
          onClick={() => setCalOpen((o) => !o)}
          title={dateStr + ' · ' + timeStr}
          aria-label={t('Date, heure et calendrier')}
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
