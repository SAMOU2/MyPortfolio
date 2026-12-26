import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import ContextMenu from './ContextMenu.jsx';
import {
  useConnectionTest,
  useNetworkInfo,
  useSystemInfo,
  POWER_MODES,
  powerPollMs
} from '../os/sysinfo.js';
import { getUserName } from '../os/session.js';
import { useTrash } from '../os/media.js';
import { useLang } from '../os/i18n.js';

const PLACES = [
  { label: 'Dossier personnel', icon: 'home', path: '/home/samuel' },
  { label: 'Bureau', icon: 'monitor', path: '/home/samuel/Bureau' },
  { label: 'Documents', icon: 'text', path: '/home/samuel/Documents' },
  { label: 'Téléchargements', icon: 'download', path: '/home/samuel/Téléchargements' },
  { label: 'Images', icon: 'image', path: '/home/samuel/Images' },
  { label: 'Système de fichiers', icon: 'disk', path: '/' }
];


export default function TopPanel({ onSnow }) {
  const os = useOS();
  const [panel, setPanel] = useState(null);
  const [anchor, setAnchor] = useState(0);
  const [search, setSearch] = useState('');
  const [audioOut, setAudioOut] = useState('');
  const powerMode = os.prefs.powerMode || 'balanced';
  const { data: net } = useNetworkInfo(30000);
  /* la fréquence réelle des relevés suit le mode d'énergie choisi */
  const { data: host } = useSystemInfo(powerPollMs(powerMode));
  const { data: connTest, run: runConnTest } = useConnectionTest();
  const { t } = useLang();

  /* volume, luminosité, veilleuse et « ne pas déranger » sont réels et persistés */
  const volume = os.prefs.volume == null ? 80 : os.prefs.volume;
  const muted = Boolean(os.prefs.muted);
  const setVolume = (v) => os.setPrefs({ volume: Math.max(0, Math.min(100, Number(v))), muted: false });
  const setMuted = (next) => os.setPrefs({ muted: typeof next === 'function' ? next(muted) : next });

  /* nom affiché : celui saisi à la connexion, sinon un libellé neutre */
  const sessionUser = getUserName() || 'Invité';
  /* le sélecteur ne liste que les bureaux réellement utilisés (plus celui affiché) */
  const wsList = [...new Set([os.workspace, ...os.windows.map((w) => Number(w.ws) || 1)])].sort(
    (a, b) => a - b
  );

  const battery = host && host.power ? host.power.battery : null;
  const ac = host && host.power ? host.power.ac : null;
  const governor = host && host.power && host.power.profile ? host.power.profile.governor : null;
  const bluetooth = host ? host.bluetooth : null;
  const primary = net ? net.primary : null;
  /* lecture réelle du périphérique de sortie audio du navigateur */
  useEffect(() => {
    let alive = true;
    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : null;
    if (!md || typeof md.enumerateDevices !== 'function') return undefined;
    md.enumerateDevices()
      .then((list) => {
        if (!alive) return;
        const outs = list.filter((d) => d.kind === 'audiooutput');
        const named = outs.find((d) => d.label);
        setAudioOut(named ? named.label : outs.length ? 'Sortie audio de l’appareil' : '');
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const audioName = audioOut || 'Sortie audio du navigateur';

  /* Bluetooth : état réellement lu sur le serveur, aucune bascule inventée */
  const showBluetooth = () => {
    if (!bluetooth) {
      os.toast('Bluetooth', 'Mesure en cours…', 'info');
      return;
    }
    if (!bluetooth.available) {
      os.toast(
        'Bluetooth indisponible',
        'Aucun contrôleur Bluetooth détecté sur la machine du serveur.',
        'warning'
      );
      return;
    }
    os.toast(
      'Bluetooth',
      `${bluetooth.powered ? 'Allumé' : 'Éteint'}${bluetooth.name ? ' · ' + bluetooth.name : ''}`,
      'network'
    );
  };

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

  const trash = useTrash();
  const trashCount = trash.length;

  const openApp = (id, args) => {
    os.openApp(id, args);
    setPanel(null);
  };

  return (
    <header
      className="panel top"
      ref={rootRef}
      onPointerEnter={(e) => {
        /* la souris déclenche la neige dès qu'elle touche la barre */
        if (e.pointerType === 'mouse' && !e.target.closest?.('.panel-drop')) {
          onSnow?.(e.clientX, e.clientY);
        }
      }}
      onPointerDown={(e) => {
        /* au tactile, le contact suffit ; le clic souris n'est plus requis */
        if (e.pointerType !== 'mouse' && !(e.button > 0) && !e.target.closest?.('.panel-drop')) {
          onSnow?.(e.clientX, e.clientY);
        }
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        setPanel(null);
        setCtx({ x: e.clientX, y: e.clientY });
      }}
    >
      <button className="brand-btn" onClick={(e) => toggle('apps', e)} title={t('Menu principal')} aria-label={t('Menu principal')}>
        <img src="/assets/samuel-circle-64.png" alt="" />
      </button>

      <nav className="panel-menus">
        <button className={'panel-btn' + (panel === 'apps' ? ' active' : '')} onClick={(e) => toggle('apps', e)}>
          {t('Applications')}
        </button>
        <button className={'panel-btn' + (panel === 'places' ? ' active' : '')} onClick={(e) => toggle('places', e)}>
          {t('Places')}
        </button>
        <button
          className={'panel-btn system-btn' + (panel === 'system' ? ' active' : '')}
          onClick={(e) => toggle('system', e)}
        >
          {t('Système')}
        </button>
      </nav>

      <div className="panel-title">
        {/* le nom saisi à la connexion remplace l'identifiant technique du serveur */}
        <span className="panel-session">{sessionUser}</span>
      </div>

      <div className="panel-tray">
        <div className="ws-pager" aria-label={t('Espaces de travail')}>
          {wsList.map((n) => (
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
          {wsList.length < 9 && (
            <button
              className="ws-btn ws-add"
              onClick={() => os.setWorkspace(wsList[wsList.length - 1] + 1)}
              title={'Nouvel espace de travail ' + (wsList[wsList.length - 1] + 1)}
              aria-label={t('Nouvel espace de travail')}
            >
              +
            </button>
          )}
        </div>

        <div className="tray-pill">
          <button
            className={'tray-btn bright-btn' + (panel === 'bright' ? ' active' : '')}
            title={t('Luminosité')}
            aria-label={t('Luminosité')}
            onClick={(e) => toggle('bright', e)}
          >
            <Icon name="sun" />
          </button>
          <button
            className={'tray-btn' + (panel === 'net' ? ' active' : '')}
            title={t('Réseau')}
            onClick={(e) => toggle('net', e)}
          >
            <Icon name="wifi" />
          </button>
          <button
            className={'tray-btn' + (panel === 'vol' ? ' active' : '')}
            title={t('Volume')}
            onClick={(e) => toggle('vol', e)}
          >
            <Icon name={muted || volume === 0 ? 'mute' : 'volume'} />
          </button>

          {/* Aucune batterie exposée : un simple tiret, jamais l'icône
              d'extinction (elle vit dans son propre bouton, juste à côté). */}
          <button
            className={'tray-battery cc-btn' + (panel === 'cc' ? ' active' : '')}
            title={
              battery
                ? `Batterie ${battery.percent ?? '—'} % · ${battery.state || 'état inconnu'}`
                : ac && ac.online
                  ? 'Sur secteur'
                  : t('Centre de contrôle')
            }
            aria-label={t('Centre de contrôle')}
            onClick={(e) => toggle('cc', e)}
          >
            {battery && <Icon name="battery" />}
            <span>
              {battery
                ? battery.percent != null
                  ? battery.percent + ' %'
                  : '—'
                : ac && ac.online
                  ? t('secteur')
                  : '—'}
            </span>
          </button>

          <button
            className={'tray-btn' + (panel === 'notif' ? ' active' : '')}
            title={os.prefs.dnd ? t('Notifications (ne pas déranger)') : t('Notifications')}
            onClick={(e) => toggle('notif', e)}
          >
            <Icon name={os.prefs.dnd ? 'bell-off' : 'bell'} />
            {!os.prefs.dnd && os.notifications.length > 0 && (
              <span className="tray-badge">{os.notifications.length}</span>
            )}
          </button>

          <button
            className={'tray-btn' + (panel === 'power' ? ' active' : '')}
            title={t('Éteindre')}
            onClick={(e) => toggle('power', e)}
          >
            <Icon name="power" />
          </button>

          <button
            className="tray-btn tray-trash"
            title={t('Corbeille')}
            onClick={() => openApp('files', { path: '/corbeille' })}
          >
            <Icon name="trash" />
            {trashCount > 0 && <span className="tray-count">{trashCount}</span>}
          </button>

          <button
            className={'tray-btn tray-more' + (panel === 'more' ? ' active' : '')}
            title={t('Toutes les commandes du panneau')}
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
          <div className="drop-label">{t('Panneau')}</div>
          <button className="drop-row" onClick={() => openApp('assistant')}>
            <Icon name="bot" /> <span>{t('Assistant Samuel')}</span>
          </button>
          <button className="drop-row" onClick={(e) => toggle('notif', e)}>
            <Icon name={os.prefs.dnd ? 'bell-off' : 'bell'} />{' '}
            <span>{t('Notifications')}{os.notifications.length ? ` (${os.notifications.length})` : ''}</span>
          </button>
          <button className="drop-row" onClick={(e) => toggle('net', e)}>
            <Icon name="wifi" /> <span>{t('Réseau')}</span>
          </button>
          <button className="drop-row" onClick={(e) => toggle('vol', e)}>
            <Icon name={muted || volume === 0 ? 'mute' : 'volume'} /> <span>{t('Volume')}</span>
          </button>
          <button className="drop-row" onClick={(e) => toggle('bright', e)}>
            <Icon name="sun" /> <span>{t('Luminosité')}</span>
          </button>
          <button
            className="drop-row"
            onClick={() => {
              setPanel(null);
              document.dispatchEvent(new CustomEvent('samuel-os:calendar'));
            }}
          >
            <Icon name="calendar" /> <span>{t('Calendrier')}</span>
          </button>
          <button className="drop-row" onClick={(e) => toggle('cc', e)}>
            <Icon name="config" /> <span>{t('Centre de contrôle')}</span>
          </button>
          <button className="drop-row" onClick={() => openApp('files', { path: '/corbeille' })}>
            <Icon name="trash" /> <span>{t('Corbeille')}{trashCount ? ` (${trashCount})` : ''}</span>
          </button>
          <div className="app-menu-sep" />
          <button className="drop-row" onClick={() => openApp('settings')}>
            <Icon name="gear" /> <span>{t('Paramètres')}</span>
          </button>
          <button className="drop-row" onClick={(e) => toggle('power', e)}>
            <Icon name="power" /> <span>{t('Éteindre')}</span>
          </button>
        </div>
      )}

      {panel === 'apps' && (
        <div className="panel-drop menu-apps" style={{ left: Math.max(6, Math.min(anchor, window.innerWidth - 380)) }}>
          <div className="drop-search">
            <Icon name="search" />
            <input
              autoFocus
              placeholder={t('Rechercher une application…')}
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
                  <div className="drop-label">{t(group)}</div>
                  <div className="app-grid">
                    {filtered.map((app) => (
                      <button key={app.id} className="app-tile" onClick={() => openApp(app.id)}>
                        <span className={'app-tile-ico tint-' + (app.tint || 'app')}>
                          <Icon name={app.icon} />
                        </span>
                        <span>{t(app.title)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="drop-foot">
            <button className="drop-foot-btn" onClick={() => openApp('settings')}>
              <Icon name="gear" /> {t('Paramètres')}
            </button>
            <button className="drop-foot-btn" onClick={() => openApp('about')}>
              <Icon name="info" /> {t('À propos')}
            </button>
          </div>
        </div>
      )}

      {panel === 'places' && (
        <div className="panel-drop menu-places" style={{ left: Math.max(6, Math.min(anchor, window.innerWidth - 290)) }}>
          <div className="drop-label">{t('Accès rapide')}</div>
          {PLACES.map((p) => (
            <button key={p.path} className="drop-row" onClick={() => openApp('files', { path: p.path })}>
              <Icon name={p.icon} />
              <span>{t(p.label)}</span>
            </button>
          ))}
          <div className="app-menu-sep" />
          <button className="drop-row" onClick={() => openApp('files', { path: '/corbeille' })}>
            <Icon name="trash" />
            <span>{t('Corbeille')}</span>
          </button>
          <button className="drop-row" onClick={() => openApp('network')}>
            <Icon name="network" />
            <span>{t('Réseau')}</span>
          </button>
        </div>
      )}

      {panel === 'system' && (
        <div className="panel-drop menu-system" style={{ left: Math.max(6, Math.min(anchor, window.innerWidth - 300)) }}>
          <button className="drop-row" onClick={() => openApp('system')}>
            <Icon name="chart" /> <span>{t('Moniteur système')}</span>
          </button>
          <button className="drop-row" onClick={() => openApp('settings')}>
            <Icon name="palette" /> <span>{t('Paramètres')}</span>
          </button>
          <button className="drop-row" onClick={() => openApp('terminal')}>
            <Icon name="terminal" /> <span>{t('Terminal')}</span>
          </button>
          <button className="drop-row" onClick={() => openApp('about')}>
            <Icon name="info" /> <span>{t('À propos de Samou Megharba')}</span>
          </button>
          <div className="app-menu-sep" />
          <button className="drop-row" onClick={() => { setPanel(null); os.lock(); }}>
            <Icon name="lock" /> <span>{t('Verrouiller la session')}</span>
          </button>
          <button className="drop-row" onClick={() => { setPanel(null); os.sleep(); }}>
            <Icon name="clock" /> <span>Suspendre</span>
          </button>
          <button className="drop-row" onClick={() => { setPanel(null); os.restart(); }}>
            <Icon name="restart" /> <span>{t('Redémarrer')}</span>
          </button>
          <button className="drop-row danger" onClick={() => { setPanel(null); os.powerOff(); }}>
            <Icon name="power" /> <span>{t('Éteindre')}</span>
          </button>
        </div>
      )}

      {panel === 'notif' && (
        <div className="panel-drop tray-drop notif-drop">
          <div className="drop-head">
            <strong>{t('Notifications')}</strong>
            <button className="link-btn" onClick={os.clearNotifications}>{t('Tout effacer')}</button>
          </div>
          <div className="notif-list">
            {os.notifications.length === 0 && <p className="empty-note">{t('Aucune notification.')}</p>}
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
              <dt>{t('Hôtes joignables')}</dt>
              <dd>{connTest ? `${connTest.reachable}/${connTest.total} · ${connTest.averageMs} ms` : '—'}</dd>
            </div>
          </dl>
          <div className="drop-actions">
            <button className="btn btn-sm" onClick={() => { runConnTest(); }} disabled={!net}>
              <Icon name="refresh" /> Tester
            </button>
            <button className="btn btn-sm btn-ghost" onClick={() => openApp('network')}>
              <Icon name="external" />{t('Ouvrir Réseau')}</button>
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
            aria-label={t('Volume')}
          />
          <button className="drop-row" onClick={() => setMuted((m) => !m)}>
            <Icon name={muted ? 'volume' : 'mute'} />
            <span>{muted ? 'Réactiver le son' : 'Couper le son'}</span>
          </button>
          <button className="drop-row" onClick={testSound}>
            <Icon name="play" />
            <span>{t('Écouter le volume')}</span>
          </button>
          <p className="vol-note">{t('S’applique réellement aux médias lus dans le bureau (Lecteur multimédia).')}</p>
        </div>
      )}

      {panel === 'bright' && (
        <div className="panel-drop tray-drop bright-drop">
          <div className="drop-head">
            <strong>{t('Luminosité')}</strong>
            <span className="bright-val">{os.prefs.brightness ?? 100} %</span>
          </div>
          <div className="cc-slider">
            <div className="cc-slider-in">
              <span className="cc-in-ico"><Icon name="sun" /></span>
              <input
                type="range"
                min="20"
                max="100"
                value={os.prefs.brightness ?? 100}
                style={{ '--val': os.prefs.brightness ?? 100 }}
                onChange={(e) => os.setPrefs({ brightness: Number(e.target.value) })}
                aria-label={t('Luminosité')}
              />
            </div>
          </div>
          <button
            className={'cc-row cc-row-btn' + (os.prefs.nightLight ? ' on' : '')}
            aria-pressed={Boolean(os.prefs.nightLight)}
            onClick={() => os.setPrefs({ nightLight: !os.prefs.nightLight })}
            title={t('Veilleuse')}
          >
            <Icon name="eye" />
            <span>{t('Veilleuse')}</span>
            <b>{os.prefs.nightLight ? t('Activée') : t('Désactivée')}</b>
          </button>
          <button className="drop-row" onClick={(e) => toggle('cc', e)}>
            <Icon name="config" /> <span>{t('Centre de contrôle')}</span>
          </button>
        </div>
      )}

      {panel === 'cc' && (
        <div className="panel-drop tray-drop cc-drop">
          <div className="cc-grid">
            <button className="cc-tile" onClick={() => openApp('network')} title={t('Ouvrir le détail du réseau')}>
              <span className={'cc-ico' + (primary && primary.up ? ' on' : '')}>
                <Icon name="wifi" />
              </span>
              <span className="cc-txt">
                <b>{primary ? primary.name : net ? 'Réseau' : 'Mesure…'}</b>
                <small>
                  {primary
                    ? primary.prefix != null
                      ? `${primary.ip}/${primary.prefix}`
                      : primary.ip
                    : net
                      ? 'aucune interface active'
                      : 'lecture du serveur…'}
                </small>
              </span>
            </button>

            <button className="cc-tile" onClick={showBluetooth} title={t('État réel du Bluetooth')}>
              <span className={'cc-ico' + (bluetooth && bluetooth.powered ? ' on' : '')}>
                <Icon name="bluetooth" />
              </span>
              <span className="cc-txt">
                <b>Bluetooth</b>
                <small>
                  {bluetooth ? (bluetooth.available ? (bluetooth.powered ? 'Allumé' : 'Éteint') : 'Indisponible') : '…'}
                </small>
              </span>
            </button>

            <button
              className={'cc-tile' + (os.prefs.dnd ? ' on' : '')}
              title={t('Ne pas déranger')}
              aria-pressed={Boolean(os.prefs.dnd)}
              onClick={() => os.setPrefs({ dnd: !os.prefs.dnd })}
            >
              <span className={'cc-ico' + (os.prefs.dnd ? ' on' : '')}>
                <Icon name={os.prefs.dnd ? 'bell-off' : 'bell'} />
              </span>
              <span className="cc-txt">
                <b>{t('Ne pas déranger')}</b>
                <small>{os.prefs.dnd ? 'Activé' : 'Désactivé'}</small>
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
                <b>{t('Veilleuse')}</b>
                <small>{os.prefs.nightLight ? 'Activée' : 'Désactivée'}</small>
              </span>
            </button>
          </div>

          <div className="cc-quick">
            <button className="cc-quick-btn" onClick={() => openApp('terminal')} title={t('Ouvrir le terminal')}>
              <Icon name="terminal" />
              <span>Terminal</span>
            </button>
            <button
              className="cc-quick-btn"
              onClick={() => openApp('files', { path: '/home/samuel' })}
              title={t('Ouvrir les fichiers')}
            >
              <Icon name="folder" />
              <span>Fichiers</span>
            </button>
            <button className="cc-quick-btn" onClick={() => openApp('system')} title={t('Ouvrir le moniteur système')}>
              <Icon name="chart" />
              <span>Moniteur</span>
            </button>
            <button className="cc-quick-btn" onClick={() => openApp('settings')} title={t('Ouvrir les paramètres')}>
              <Icon name="gear" />
              <span>Réglages</span>
            </button>
          </div>

          <div className="cc-slider">
            <div className="cc-slider-head">
              <span>Affichage</span>
              <b>{os.prefs.brightness ?? 100} %</b>
            </div>
            <div className="cc-slider-in">
              <span className="cc-in-ico"><Icon name="sun" /></span>
              <input
                type="range"
                min="20"
                max="100"
                value={os.prefs.brightness ?? 100}
                style={{ '--val': os.prefs.brightness ?? 100 }}
                onChange={(e) => os.setPrefs({ brightness: Number(e.target.value) })}
                aria-label={t('Luminosité')}
              />
            </div>
          </div>

          <div className="cc-slider">
            <div className="cc-slider-head">
              <span>Son</span>
              <b>{muted ? 'Muet' : volume + ' %'}</b>
            </div>
            <div className="cc-slider-in">
              <span className="cc-in-ico"><Icon name={muted || volume === 0 ? 'mute' : 'volume'} /></span>
              <input
                type="range"
                min="0"
                max="100"
                value={muted ? 0 : volume}
                style={{ '--val': muted ? 0 : volume }}
                onChange={(e) => setVolume(e.target.value)}
                aria-label={t('Volume')}
              />
            </div>
            <div className="cc-dev">
              <span className="cc-dev-name" title={audioName}>
                {audioName}
              </span>
              <button className="cc-mini" onClick={testSound} title={t('Écouter le volume actuel')}>
                <Icon name="play" /> Écouter
              </button>
            </div>
            <button className="link-btn cc-mute" onClick={() => setMuted((m) => !m)}>
              <Icon name={muted ? 'volume' : 'mute'} /> {muted ? 'Réactiver le son' : 'Couper le son'}
            </button>
          </div>

          <button className="cc-row cc-row-btn" onClick={() => openApp('system')} title={t('Ouvrir le moniteur système')}>
            <Icon name={battery ? 'battery' : 'power'} />
            <span>Énergie</span>
            <b>
              {battery
                ? `${battery.percent != null ? battery.percent + ' %' : '—'}${battery.state ? ' · ' + battery.state : ''}`
                : ac && ac.online
                  ? 'secteur'
                  : 'aucune batterie'}
            </b>
          </button>

          <div className="cc-sec">
            <div className="cc-slider-head">
              <span>{t('Profil d’alimentation')}</span>
              <b>{governor ? governor + ' (serveur)' : 'non exposé'}</b>
            </div>
            <div className="cc-seg" role="group" aria-label={t('Rythme des relevés du moniteur')}>
              {POWER_MODES.map((m) => (
                <button
                  key={m.id}
                  className={'cc-seg-btn' + (powerMode === m.id ? ' on' : '')}
                  onClick={() => os.setPrefs({ powerMode: m.id })}
                  aria-pressed={powerMode === m.id}
                >
                  {t(m.label)}
                </button>
              ))}
            </div>
            <p className="cc-sec-note">
              Relevés du moniteur : toutes les {powerPollMs(powerMode) / 1000} s
            </p>
          </div>

          <div className="drop-actions cc-foot">
            <button className="btn btn-sm btn-ghost" onClick={() => openApp('settings')}>
              <Icon name="gear" />{t('Plus de réglages')}</button>
            <button className="btn btn-sm btn-ghost" onClick={() => { setPanel(null); os.lock(); }}>
              <Icon name="lock" />{t('Verrouiller')}</button>
            <button className="btn btn-sm btn-ghost" onClick={() => { setPanel(null); os.powerOff(); }}>
              <Icon name="power" />{t('Éteindre')}</button>
          </div>
        </div>
      )}

      {panel === 'power' && (
        <div className="panel-drop tray-drop power-drop">
          <button className="drop-row" onClick={() => { setPanel(null); os.lock(); }}>
            <Icon name="lock" /> <span>{t('Verrouiller')}</span>
          </button>
          <button className="drop-row" onClick={() => { setPanel(null); os.sleep(); }}>
            <Icon name="clock" /> <span>Suspendre</span>
          </button>
          <button className="drop-row" onClick={() => { setPanel(null); os.restart(); }}>
            <Icon name="restart" /> <span>{t('Redémarrer')}</span>
          </button>
          <button className="drop-row danger" onClick={() => { setPanel(null); os.powerOff(); }}>
            <Icon name="power" /> <span>{t('Éteindre')}</span>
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
