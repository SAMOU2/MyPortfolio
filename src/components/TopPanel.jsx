import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { profile } from '../os/data.js';
import ContextMenu from './ContextMenu.jsx';

const PLACES = [
  { label: 'Dossier personnel', icon: 'home', path: '/home/samuel' },
  { label: 'Bureau', icon: 'monitor', path: '/home/samuel/Bureau' },
  { label: 'Documents', icon: 'text', path: '/home/samuel/Documents' },
  { label: 'Téléchargements', icon: 'download', path: '/home/samuel/Téléchargements' },
  { label: 'Images', icon: 'image', path: '/home/samuel/Images' },
  { label: 'Système de fichiers', icon: 'disk', path: '/' }
];

const NETWORKS = [
  { ssid: 'ParrotNet', signal: 4, secure: true, active: true },
  { ssid: 'Freebox-Samuel', signal: 3, secure: true },
  { ssid: 'Université-ABM', signal: 2, secure: false },
  { ssid: 'eduroam', signal: 2, secure: true }
];

export default function TopPanel() {
  const os = useOS();
  const [panel, setPanel] = useState(null);
  const [anchor, setAnchor] = useState(0);
  const [now, setNow] = useState(new Date());
  const [search, setSearch] = useState('');
  const [volume, setVolume] = useState(72);
  const [muted, setMuted] = useState(false);
  const [session, setSession] = useState(true);
  const [ctx, setCtx] = useState(null);
  const rootRef = useRef(null);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!panel) return;
    const close = (e) => {
      if (!e.target.closest('.panel-drop, .panel-btn, .tray-btn, .brand-btn, .ws-btn')) setPanel(null);
    };
    const key = (e) => e.key === 'Escape' && setPanel(null);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', key);
    };
  }, [panel]);

  const toggle = (name, e) => {
    if (panel === name) {
      setPanel(null);
      return;
    }
    if (e && e.currentTarget) {
      const r = e.currentTarget.getBoundingClientRect();
      setAnchor(r.left);
    }
    setSearch('');
    setPanel(name);
  };

  const apps = Object.entries(os.registry)
    .filter(([, meta]) => meta.inMenu !== false)
    .map(([id, meta]) => ({ id, ...meta }));

  const grouped = apps.reduce((acc, app) => {
    const g = app.group || 'Applications';
    (acc[g] = acc[g] || []).push(app);
    return acc;
  }, {});

  const timeStr = now.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: !os.prefs.clock24
  });
  const dateStr = now.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });

  const monthLabel = now.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const firstDay = (new Date(now.getFullYear(), now.getMonth(), 1).getDay() + 6) % 7;
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

  const openApp = (id, args) => {
    os.openApp(id, args);
    setPanel(null);
  };

  return (
    <header
      className="panel top"
      ref={rootRef}
      onContextMenu={(e) => {
        e.preventDefault();
        setPanel(null);
        setCtx({ x: e.clientX, y: e.clientY });
      }}
    >
      <button className="brand-btn" onClick={(e) => toggle('apps', e)} title="Menu Samuel OS" aria-label="Menu principal">
        <img src="/assets/sharingan.png" alt="" />
      </button>

      <nav className="panel-menus">
        <button className={'panel-btn' + (panel === 'apps' ? ' active' : '')} onClick={(e) => toggle('apps', e)}>
          Applications
        </button>
        <button className={'panel-btn' + (panel === 'places' ? ' active' : '')} onClick={(e) => toggle('places', e)}>
          Places
        </button>
        <button
          className={'panel-btn system-btn' + (panel === 'system' ? ' active' : '')}
          onClick={(e) => toggle('system', e)}
        >
          Système
        </button>
      </nav>

      <div className="panel-title">
        <span className="panel-session">{profile.user}@{profile.host}</span>
      </div>

      <div className="panel-tray">
        <div className="ws-pager" aria-label="Espaces de travail">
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
        <button className="tray-btn assistant-btn" title="Assistant Samuel" onClick={() => openApp('assistant')}>
          <Icon name="bot" />
        </button>
        <button
          className={'tray-btn' + (panel === 'notif' ? ' active' : '')}
          title="Notifications"
          onClick={(e) => toggle('notif', e)}
        >
          <Icon name="bell" />
          {os.notifications.length > 0 && <span className="tray-badge">{os.notifications.length}</span>}
        </button>
        <button
          className={'tray-btn' + (panel === 'net' ? ' active' : '')}
          title="Réseau"
          onClick={(e) => toggle('net', e)}
        >
          <Icon name="wifi" />
        </button>
        <button
          className={'tray-btn' + (panel === 'vol' ? ' active' : '')}
          title="Volume"
          onClick={(e) => toggle('vol', e)}
        >
          <Icon name={muted || volume === 0 ? 'mute' : 'volume'} />
        </button>
        <div className="tray-battery" title="Batterie">
          <Icon name="battery" />
          <span>87 %</span>
        </div>
        <button
          className={'tray-clock' + (panel === 'cal' ? ' active' : '')}
          onClick={(e) => toggle('cal', e)}
          title="Calendrier"
        >
          <b>{timeStr}</b>
          <span>{dateStr}</span>
        </button>
        <button
          className={'tray-btn' + (panel === 'power' ? ' active' : '')}
          title="Éteindre"
          onClick={(e) => toggle('power', e)}
        >
          <Icon name="power" />
        </button>
      </div>

      {panel === 'apps' && (
        <div className="panel-drop menu-apps" style={{ left: Math.max(6, Math.min(anchor, window.innerWidth - 380)) }}>
          <div className="drop-search">
            <Icon name="search" />
            <input
              autoFocus
              placeholder="Rechercher une application…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="drop-scroll">
            {Object.entries(grouped).map(([group, list]) => {
              const filtered = list.filter((a) => a.title.toLowerCase().includes(search.toLowerCase()));
              if (!filtered.length) return null;
              return (
                <div className="drop-group" key={group}>
                  <div className="drop-label">{group}</div>
                  <div className="app-grid">
                    {filtered.map((app) => (
                      <button key={app.id} className="app-tile" onClick={() => openApp(app.id)}>
                        <span className={'app-tile-ico tint-' + (app.tint || 'app')}>
                          <Icon name={app.icon} />
                        </span>
                        <span>{app.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="drop-foot">
            <button className="drop-foot-btn" onClick={() => openApp('settings')}>
              <Icon name="gear" /> Paramètres
            </button>
            <button className="drop-foot-btn" onClick={() => openApp('about')}>
              <Icon name="info" /> À propos
            </button>
          </div>
        </div>
      )}

      {panel === 'places' && (
        <div className="panel-drop menu-places" style={{ left: Math.max(6, Math.min(anchor, window.innerWidth - 290)) }}>
          <div className="drop-label">Accès rapide</div>
          {PLACES.map((p) => (
            <button key={p.path} className="drop-row" onClick={() => openApp('files', { path: p.path })}>
              <Icon name={p.icon} />
              <span>{p.label}</span>
            </button>
          ))}
          <div className="app-menu-sep" />
          <button className="drop-row" onClick={() => openApp('files', { path: '/corbeille' })}>
            <Icon name="trash" />
            <span>Corbeille</span>
          </button>
          <button className="drop-row" onClick={() => openApp('network')}>
            <Icon name="network" />
            <span>Réseau</span>
          </button>
        </div>
      )}

      {panel === 'system' && (
        <div className="panel-drop menu-system" style={{ left: Math.max(6, Math.min(anchor, window.innerWidth - 300)) }}>
          <button className="drop-row" onClick={() => openApp('system')}>
            <Icon name="chart" /> <span>Moniteur système</span>
          </button>
          <button className="drop-row" onClick={() => openApp('settings')}>
            <Icon name="palette" /> <span>Apparence & paramètres</span>
          </button>
          <button className="drop-row" onClick={() => openApp('terminal')}>
            <Icon name="terminal" /> <span>Terminal</span>
          </button>
          <button className="drop-row" onClick={() => openApp('about')}>
            <Icon name="info" /> <span>À propos de Samuel OS</span>
          </button>
          <div className="app-menu-sep" />
          <button className="drop-row" onClick={() => { setPanel(null); os.lock(); }}>
            <Icon name="lock" /> <span>Verrouiller la session</span>
          </button>
          <button className="drop-row" onClick={() => { setPanel(null); os.sleep(); }}>
            <Icon name="clock" /> <span>Suspendre</span>
          </button>
          <button className="drop-row" onClick={() => { setPanel(null); os.restart(); }}>
            <Icon name="restart" /> <span>Redémarrer</span>
          </button>
          <button className="drop-row danger" onClick={() => { setPanel(null); os.powerOff(); }}>
            <Icon name="power" /> <span>Éteindre</span>
          </button>
        </div>
      )}

      {panel === 'notif' && (
        <div className="panel-drop tray-drop notif-drop">
          <div className="drop-head">
            <strong>Notifications</strong>
            <button className="link-btn" onClick={os.clearNotifications}>Tout effacer</button>
          </div>
          <div className="notif-list">
            {os.notifications.length === 0 && <p className="empty-note">Aucune notification.</p>}
            {os.notifications.map((n) => (
              <div className="notif" key={n.id}>
                <span className="notif-ico"><Icon name={n.icon || 'info'} /></span>
                <div>
                  <b>{n.title}</b>
                  <p>{n.body}</p>
                  <time>{n.time}</time>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {panel === 'net' && (
        <div className="panel-drop tray-drop net-drop">
          <div className="net-status">
            <Icon name="wifi" />
            <div>
              <b>{session ? 'ParrotNet' : 'Hors ligne'}</b>
              <span>{session ? 'Connexion sécurisée · 5 GHz · −42 dBm' : 'Aucune connexion'}</span>
            </div>
          </div>
          <button className="switch-row" onClick={() => setSession((s) => !s)}>
            <span>Wi-Fi</span>
            <span className={'switch' + (session ? ' on' : '')}><i /></span>
          </button>
          <div className="drop-label">Réseaux disponibles</div>
          {NETWORKS.map((n) => (
            <button
              key={n.ssid}
              className={'drop-row net-row' + (n.active ? ' active' : '')}
              onClick={() => {
                os.notify({ title: 'Réseau', body: `Connexion à « ${n.ssid} »…`, icon: 'wifi' });
                os.openExternal;
              }}
            >
              <Icon name="wifi" />
              <span>{n.ssid}</span>
              <span className="net-bars">{'▮'.repeat(n.signal)}{'▯'.repeat(4 - n.signal)}</span>
              {n.secure && <Icon name="lock" className="net-lock" />}
            </button>
          ))}
        </div>
      )}

      {panel === 'vol' && (
        <div className="panel-drop tray-drop vol-drop">
          <div className="vol-head">
            <Icon name={muted || volume === 0 ? 'mute' : 'volume'} />
            <span>{muted ? 'Muet' : volume + ' %'}</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={muted ? 0 : volume}
            onChange={(e) => {
              setVolume(Number(e.target.value));
              setMuted(false);
            }}
            aria-label="Volume"
          />
          <button className="drop-row" onClick={() => setMuted((m) => !m)}>
            <Icon name={muted ? 'volume' : 'mute'} />
            <span>{muted ? 'Réactiver le son' : 'Couper le son'}</span>
          </button>
          <p className="vol-note">Sortie : Haut-parleurs internes · PipeWire</p>
        </div>
      )}

      {panel === 'cal' && (
        <div className="panel-drop tray-drop cal-drop">
          <div className="cal-head">
            <span>{monthLabel}</span>
            <span className="cal-time">{timeStr}</span>
          </div>
          <div className="cal-grid">
            {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => (
              <span className="cal-dow" key={i}>{d}</span>
            ))}
            {Array.from({ length: firstDay }).map((_, i) => (
              <span key={'b' + i} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => (
              <span
                key={'d' + i}
                className={'cal-day' + (i + 1 === now.getDate() ? ' today' : '')}
              >
                {i + 1}
              </span>
            ))}
          </div>
          <div className="cal-foot">{now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
        </div>
      )}

      {panel === 'power' && (
        <div className="panel-drop tray-drop power-drop">
          <button className="drop-row" onClick={() => { setPanel(null); os.lock(); }}>
            <Icon name="lock" /> <span>Verrouiller</span>
          </button>
          <button className="drop-row" onClick={() => { setPanel(null); os.sleep(); }}>
            <Icon name="clock" /> <span>Suspendre</span>
          </button>
          <button className="drop-row" onClick={() => { setPanel(null); os.restart(); }}>
            <Icon name="restart" /> <span>Redémarrer</span>
          </button>
          <button className="drop-row danger" onClick={() => { setPanel(null); os.powerOff(); }}>
            <Icon name="power" /> <span>Éteindre</span>
          </button>
        </div>
      )}

      {ctx && (
        <ContextMenu
          x={ctx.x}
          y={ctx.y}
          onClose={() => setCtx(null)}
          items={[
            {
              label: 'Paramètres',
              icon: 'palette',
              onClick: () => os.openApp('settings')
            },
            {
              label: 'Fond d’écran',
              icon: 'image',
              onClick: () => os.openApp('settings', { section: 'wallpaper' })
            },
            { sep: true },
            {
              label: 'Tout réduire',
              icon: 'window',
              onClick: () => os.minimizeAll(os.workspace)
            },
            {
              label: 'Moniteur système',
              icon: 'chart',
              onClick: () => os.openApp('system')
            },
            { sep: true },
            { label: 'Verrouiller', icon: 'lock', onClick: () => os.lock() }
          ]}
        />
      )}
    </header>
  );
}
