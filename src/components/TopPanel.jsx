import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import ContextMenu from './ContextMenu.jsx';
import { clock, useConnectionTest, useNetworkInfo, useSystemInfo } from '../os/sysinfo.js';
import { listDir } from '../os/data.js';

/* clé locale AAAA-MM-JJ (pas de décalage UTC) */
const dayKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const MONTHS_FR = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'
];

const PLACES = [
  { label: 'Dossier personnel', icon: 'home', path: '/home/samuel' },
  { label: 'Bureau', icon: 'monitor', path: '/home/samuel/Bureau' },
  { label: 'Documents', icon: 'text', path: '/home/samuel/Documents' },
  { label: 'Téléchargements', icon: 'download', path: '/home/samuel/Téléchargements' },
  { label: 'Images', icon: 'image', path: '/home/samuel/Images' },
  { label: 'Système de fichiers', icon: 'disk', path: '/' }
];


export default function TopPanel() {
  const os = useOS();
  const [panel, setPanel] = useState(null);
  const [anchor, setAnchor] = useState(0);
  const [now, setNow] = useState(new Date());
  const [search, setSearch] = useState('');
  const [calMonth, setCalMonth] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(() => dayKey(new Date()));
  const [eventForm, setEventForm] = useState({ open: false, title: '', time: '09:00' });
  const { data: net } = useNetworkInfo(30000);
  const { data: host } = useSystemInfo(20000);
  const { data: connTest, run: runConnTest } = useConnectionTest();

  /* volume, luminosité, veilleuse et « ne pas déranger » sont réels et persistés */
  const volume = os.prefs.volume == null ? 80 : os.prefs.volume;
  const muted = Boolean(os.prefs.muted);
  const setVolume = (v) => os.setPrefs({ volume: Math.max(0, Math.min(100, Number(v))), muted: false });
  const setMuted = (next) => os.setPrefs({ muted: typeof next === 'function' ? next(muted) : next });

  const battery = host && host.power ? host.power.battery : null;
  const ac = host && host.power ? host.power.ac : null;
  const governor = host && host.power && host.power.profile ? host.power.profile.governor : null;
  const bluetooth = host ? host.bluetooth : null;
  const primary = net ? net.primary : null;
  const events = Array.isArray(os.prefs.events) ? os.prefs.events : [];

  const eventsOf = (key) => events.filter((e) => e.date === key).sort((a, b) => a.time.localeCompare(b.time));
  const addEvent = () => {
    const title = eventForm.title.trim();
    if (!title) {
      os.toast('Événement vide', 'Donnez un titre à votre événement.', 'warning');
      return;
    }
    const entry = {
      id: 'ev' + Date.now(),
      title,
      date: selectedDay,
      time: eventForm.time || '09:00'
    };
    os.setPrefs({ events: [...events, entry] });
    setEventForm({ open: false, title: '', time: '09:00' });
    os.toast('Événement ajouté', `${entry.title} · ${entry.date} à ${entry.time}`, 'calendar');
  };
  const removeEvent = (id) => os.setPrefs({ events: events.filter((e) => e.id !== id) });

  /* petit bip réel au volume courant pour entendre le réglage */
  const testSound = () => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 660;
      gain.gain.value = muted ? 0 : (volume / 100) * 0.15;
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.18);
      setTimeout(() => ctx.close && ctx.close(), 400);
    } catch {
      os.toast('Son indisponible', 'Ce navigateur ne permet pas la lecture audio ici.', 'warning');
    }
  };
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

  const trashCount = listDir('/corbeille').length;

  const monthLabel = `${MONTHS_FR[calMonth.getMonth()]} ${calMonth.getFullYear()}`;
  const firstDay = (new Date(calMonth.getFullYear(), calMonth.getMonth(), 1).getDay() + 6) % 7;
  const daysInMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 0).getDate();
  const todayKey = dayKey(now);
  const shiftMonth = (delta) =>
    setCalMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));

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
        {host && host.host && (
          <span className="panel-session">
            {host.host.user}@{host.host.hostname}
          </span>
        )}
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

        <div className="tray-pill">
          <button className="tray-btn assistant-btn" title="Assistant Samuel" onClick={() => openApp('assistant')}>
            <Icon name="bot" />
          </button>
          <button
            className={'tray-btn cc-btn' + (panel === 'cc' ? ' active' : '')}
            title="Centre de contrôle"
            onClick={(e) => toggle('cc', e)}
          >
            <Icon name="config" />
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

          <button
            className={'tray-clock' + (panel === 'cal' ? ' active' : '')}
            onClick={(e) => toggle('cal', e)}
            title={dateStr + ' · ' + timeStr}
          >
            <span className="tray-date">{dateStr}</span>
            <b>{timeStr}</b>
          </button>

          <button
            className={'tray-battery' + (panel === 'cc' ? ' active' : '')}
            title={
              battery
                ? `Batterie ${battery.percent ?? '—'} % · ${battery.state || 'état inconnu'}`
                : ac && ac.online
                  ? 'Sur secteur'
                  : 'Aucune batterie détectée'
            }
            onClick={(e) => toggle('cc', e)}
          >
            <Icon name={battery ? 'battery' : 'power'} />
            <span>{battery ? (battery.percent != null ? battery.percent + ' %' : '—') : ac && ac.online ? 'secteur' : '—'}</span>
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
            className={'tray-btn' + (panel === 'power' ? ' active' : '')}
            title="Éteindre"
            onClick={(e) => toggle('power', e)}
          >
            <Icon name="power" />
          </button>

          <button
            className="tray-btn tray-trash"
            title="Corbeille"
            onClick={() => openApp('files', { path: '/corbeille' })}
          >
            <Icon name="trash" />
            {trashCount > 0 && <span className="tray-count">{trashCount}</span>}
          </button>

          <button
            className={'tray-btn tray-more' + (panel === 'more' ? ' active' : '')}
            title="Toutes les commandes du panneau"
            onClick={(e) => toggle('more', e)}
          >
            <Icon name={panel === 'more' ? 'up' : 'down'} />
          </button>
        </div>
      </div>


      {panel === 'more' && (
        <div
          className="panel-drop menu-more"
          style={{ left: Math.max(6, Math.min(anchor - 200, window.innerWidth - 300)) }}
        >
          <div className="drop-label">Panneau</div>
          <button className="drop-row" onClick={() => openApp('assistant')}>
            <Icon name="bot" /> <span>Assistant Samuel</span>
          </button>
          <button className="drop-row" onClick={(e) => toggle('notif', e)}>
            <Icon name="bell" /> <span>Notifications{os.notifications.length ? ` (${os.notifications.length})` : ''}</span>
          </button>
          <button className="drop-row" onClick={(e) => toggle('net', e)}>
            <Icon name="wifi" /> <span>Réseau</span>
          </button>
          <button className="drop-row" onClick={(e) => toggle('vol', e)}>
            <Icon name={muted || volume === 0 ? 'mute' : 'volume'} /> <span>Volume</span>
          </button>
          <button className="drop-row" onClick={(e) => toggle('cal', e)}>
            <Icon name="calendar" /> <span>Calendrier</span>
          </button>
          <button className="drop-row" onClick={(e) => toggle('cc', e)}>
            <Icon name="config" /> <span>Centre de contrôle</span>
          </button>
          <button className="drop-row" onClick={() => openApp('files', { path: '/corbeille' })}>
            <Icon name="trash" /> <span>Corbeille{trashCount ? ` (${trashCount})` : ''}</span>
          </button>
          <div className="app-menu-sep" />
          <button className="drop-row" onClick={() => openApp('settings')}>
            <Icon name="gear" /> <span>Paramètres</span>
          </button>
          <button className="drop-row" onClick={(e) => toggle('power', e)}>
            <Icon name="power" /> <span>Éteindre</span>
          </button>
        </div>
      )}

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
            <Icon name="palette" /> <span>Paramètres</span>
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
            <Icon name={primary ? 'network' : 'warning'} />
            <div>
              <b>{primary ? `${primary.name} · ${primary.ip}` : net ? 'Aucune interface active' : 'Mesure en cours…'}</b>
              <span>
                {net
                  ? net.wifi
                    ? `Wi-Fi ${net.wifi.ssid} · ${net.distro}`
                    : `${net.gateway ? 'Passerelle ' + net.gateway : 'Pas de passerelle'} · ${net.dns.length} DNS`
                  : 'lecture du serveur…'}
              </span>
            </div>
            <span className={'net-pill' + (primary && primary.up ? '' : ' off')}>
              <i /> {primary && primary.up ? 'connecté' : 'hors ligne'}
            </span>
          </div>
          <dl className="sys-info net-mini">
            <div><dt>Interface</dt><dd>{primary ? `${primary.name} · ${primary.mac}` : '—'}</dd></div>
            <div><dt>Adresse</dt><dd>{primary ? `${primary.ip}/${primary.prefix}` : '—'}</dd></div>
            <div><dt>DNS</dt><dd>{net && net.dns.length ? net.dns.join(' · ') : '—'}</dd></div>
            <div>
              <dt>Hôtes joignables</dt>
              <dd>{connTest ? `${connTest.reachable}/${connTest.total} · ${connTest.averageMs} ms` : '—'}</dd>
            </div>
          </dl>
          <div className="drop-actions">
            <button className="btn btn-sm" onClick={() => { runConnTest(); }} disabled={!net}>
              <Icon name="refresh" /> Tester
            </button>
            <button className="btn btn-sm btn-ghost" onClick={() => openApp('network')}>
              <Icon name="external" /> Ouvrir Réseau
            </button>
          </div>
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
            style={{ '--val': muted ? 0 : volume }}
            onChange={(e) => setVolume(e.target.value)}
            aria-label="Volume"
          />
          <button className="drop-row" onClick={() => setMuted((m) => !m)}>
            <Icon name={muted ? 'volume' : 'mute'} />
            <span>{muted ? 'Réactiver le son' : 'Couper le son'}</span>
          </button>
          <button className="drop-row" onClick={testSound}>
            <Icon name="play" />
            <span>Écouter le volume</span>
          </button>
          <p className="vol-note">
            S’applique réellement aux médias lus dans Samuel OS (Lecteur multimédia).
          </p>
        </div>
      )}

      {panel === 'cal' && (
        <div className="panel-drop tray-drop cal-drop">
          <div className="cal-top">
            <b className="cal-clock">{timeStr}</b>
            <span>{now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
          </div>
          <div className="cal-head">
            <button className="cal-nav" onClick={() => shiftMonth(-1)} title="Mois précédent">
              <Icon name="back" />
            </button>
            <span>{monthLabel}</span>
            <button className="cal-nav" onClick={() => shiftMonth(1)} title="Mois suivant">
              <Icon name="forward" />
            </button>
            <button className="cal-nav today" onClick={() => { setCalMonth(new Date()); setSelectedDay(todayKey); }} title="Aujourd’hui">
              aujourd’hui
            </button>
          </div>
          <div className="cal-grid">
            {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => (
              <span className="cal-dow" key={i}>{d}</span>
            ))}
            {Array.from({ length: firstDay }).map((_, i) => (
              <span key={'b' + i} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const date = new Date(calMonth.getFullYear(), calMonth.getMonth(), i + 1);
              const key = dayKey(date);
              const has = events.some((e) => e.date === key);
              return (
                <button
                  key={'d' + i}
                  className={
                    'cal-day' +
                    (key === todayKey ? ' today' : '') +
                    (key === selectedDay ? ' selected' : '') +
                    (has ? ' has-events' : '')
                  }
                  onClick={() => setSelectedDay(key)}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <div className="cal-events">
            <div className="cal-events-head">
              <span>Événements, {new Date(selectedDay + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</span>
              <button
                className="link-btn"
                onClick={() => setEventForm((f) => ({ ...f, open: !f.open }))}
              >
                + Nouvel événement
              </button>
            </div>
            {eventsOf(selectedDay).length === 0 && <p className="empty-note">Aucun événement.</p>}
            {eventsOf(selectedDay).map((e) => (
              <div className="cal-event" key={e.id}>
                <span className="cal-event-time">{e.time}</span>
                <span className="cal-event-title">{e.title}</span>
                <button className="cal-event-del" title="Supprimer" onClick={() => removeEvent(e.id)}>
                  <Icon name="close" />
                </button>
              </div>
            ))}
            {eventForm.open && (
              <form
                className="cal-event-form"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  addEvent();
                }}
              >
                <input
                  value={eventForm.title}
                  onChange={(e) => setEventForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Titre de l’événement"
                  aria-label="Titre de l’événement"
                />
                <input
                  type="time"
                  value={eventForm.time}
                  onChange={(e) => setEventForm((f) => ({ ...f, time: e.target.value }))}
                  aria-label="Heure"
                />
                <button className="btn btn-sm" type="submit">Ajouter</button>
              </form>
            )}
          </div>
        </div>
      )}

      {panel === 'cc' && (
        <div className="panel-drop tray-drop cc-drop">
          <div className="cc-grid">
            <button className="cc-tile" onClick={() => openApp('network')}>
              <span className={'cc-ico' + (primary && primary.up ? ' on' : '')}>
                <Icon name="wifi" />
              </span>
              <span className="cc-txt">
                <b>{primary ? primary.name : 'Réseau'}</b>
                <small>
                  {primary
                    ? primary.prefix != null
                      ? `${primary.ip}/${primary.prefix}`
                      : primary.ip
                    : 'non mesuré'}
                </small>
              </span>
            </button>
            <button
              className="cc-tile"
              onClick={() =>
                bluetooth && bluetooth.available
                  ? os.toast(
                      'Bluetooth',
                      bluetooth.powered
                        ? `Allumé${bluetooth.name ? ' · ' + bluetooth.name : ''}`
                        : 'Éteint sur le serveur',
                      'network'
                    )
                  : os.toast(
                      'Bluetooth indisponible',
                      'Aucun contrôleur Bluetooth détecté sur la machine du serveur.',
                      'warning'
                    )
              }
            >
              <span className={'cc-ico' + (bluetooth && bluetooth.powered ? ' on' : '')}>
                <Icon name="network" />
              </span>
              <span className="cc-txt">
                <b>Bluetooth</b>
                <small>{bluetooth ? (bluetooth.available ? (bluetooth.powered ? 'Allumé' : 'Éteint') : 'Indisponible') : '…'}</small>
              </span>
            </button>
            <button
              className={'cc-tile' + (os.prefs.dnd ? ' on' : '')}
              onClick={() => os.setPrefs({ dnd: !os.prefs.dnd })}
            >
              <span className={'cc-ico' + (os.prefs.dnd ? ' on' : '')}>
                <Icon name="mute" />
              </span>
              <span className="cc-txt">
                <b>Ne pas déranger</b>
                <small>{os.prefs.dnd ? 'Activé · bulles coupées' : 'Désactivé'}</small>
              </span>
            </button>
            <button
              className={'cc-tile' + (os.prefs.nightLight ? ' on' : '')}
              onClick={() => os.setPrefs({ nightLight: !os.prefs.nightLight })}
            >
              <span className={'cc-ico' + (os.prefs.nightLight ? ' on' : '')}>
                <Icon name="eye" />
              </span>
              <span className="cc-txt">
                <b>Veilleuse</b>
                <small>{os.prefs.nightLight ? 'Activée · écran chaud' : 'Désactivée'}</small>
              </span>
            </button>
          </div>

          <div className="cc-slider">
            <div className="cc-slider-head">
              <span><Icon name="monitor" /> Luminosité</span>
              <b>{os.prefs.brightness ?? 100} %</b>
            </div>
            <input
              type="range"
              min="20"
              max="100"
              value={os.prefs.brightness ?? 100}
              style={{ '--val': os.prefs.brightness ?? 100 }}
              onChange={(e) => os.setPrefs({ brightness: Number(e.target.value) })}
              aria-label="Luminosité"
            />
          </div>

          <div className="cc-slider">
            <div className="cc-slider-head">
              <span><Icon name={muted || volume === 0 ? 'mute' : 'volume'} /> Son</span>
              <b>{muted ? 'Muet' : volume + ' %'}</b>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={muted ? 0 : volume}
              style={{ '--val': muted ? 0 : volume }}
              onChange={(e) => setVolume(e.target.value)}
              aria-label="Volume"
            />
            <div className="cc-slider-foot">
              <button className="link-btn" onClick={() => setMuted((m) => !m)}>
                <Icon name={muted ? 'volume' : 'mute'} /> {muted ? 'Réactiver' : 'Couper'}
              </button>
              <button className="link-btn" onClick={testSound}>
                <Icon name="play" /> Écouter
              </button>
            </div>
          </div>

          <div className="cc-row">
            <Icon name={battery ? 'battery' : 'power'} />
            <span>{battery ? 'Batterie' : ac ? 'Alimentation secteur' : 'Énergie'}</span>
            <b>
              {battery
                ? `${battery.percent != null ? battery.percent + ' %' : '—'}${battery.state ? ' · ' + battery.state : ''}`
                : ac && ac.online
                  ? 'branché'
                  : 'aucune batterie'}
            </b>
          </div>
          <div className="cc-row">
            <Icon name="cpu" />
            <span>Profil d’alimentation</span>
            <b>{governor ? governor + ' (serveur)' : 'non exposé'}</b>
          </div>

          <div className="drop-actions cc-foot">
            <button className="btn btn-sm btn-ghost" onClick={() => openApp('settings')}>
              <Icon name="gear" /> Plus de réglages
            </button>
            <button className="btn btn-sm btn-ghost" onClick={() => { setPanel(null); os.lock(); }}>
              <Icon name="lock" /> Verrouiller
            </button>
            <button className="btn btn-sm btn-ghost" onClick={() => { setPanel(null); os.powerOff(); }}>
              <Icon name="power" /> Éteindre
            </button>
          </div>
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
