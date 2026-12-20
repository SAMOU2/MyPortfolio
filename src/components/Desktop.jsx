import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import TopPanel from './TopPanel.jsx';
import BottomPanel from './BottomPanel.jsx';
import DesktopIcons from './DesktopIcons.jsx';
import Window from './Window.jsx';
import RinneganWallpaper from './RinneganWallpaper.jsx';
import Toasts from './Toasts.jsx';

export default function Desktop() {
  const os = useOS();
  const [menu, setMenu] = useState(null);
  const [entering, setEntering] = useState(true);
  const opened = useRef(false);
  const wall = os.wallpapers.find((w) => w.id === os.prefs.wallpaper) || os.wallpapers[0];

  /* le perroquet termine son vol puis laisse place au bureau */
  useEffect(() => {
    const t = setTimeout(() => setEntering(false), 1250);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    const t = setTimeout(() => {
      let seen = false;
      try {
        seen = sessionStorage.getItem('samuel-os:welcome') === '1';
        sessionStorage.setItem('samuel-os:welcome', '1');
      } catch {
        seen = false;
      }
      if (!seen) os.openApp('welcome');
      try {
        if (sessionStorage.getItem('samuel-os:release75') !== '1') {
          sessionStorage.setItem('samuel-os:release75', '1');
          setTimeout(
            () =>
              os.toast(
                'ParrotOS 7.5 est disponible',
                'Noyau 7.2.11 · KDE Plasma 6.8 — votre système est à jour.',
                'info'
              ),
            700
          );
        }
      } catch {
        /* stockage indisponible */
      }
    }, 550);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [menu]);

  const visible = os.windows
    .filter((w) => w.ws === os.workspace)
    .sort((a, b) => a.z - b.z);

  return (
    <div
      className={'desktop' + (entering ? ' entering' : '')}
      onContextMenu={(e) => {
        if (e.target.closest('.win, .panel, .desktop-icons')) return;
        e.preventDefault();
        setMenu({ x: e.clientX, y: e.clientY });
      }}
      onPointerDown={(e) => {
        if (!e.target.closest('.desktop-menu')) setMenu(null);
      }}
    >
      {wall.animated ? (
        <RinneganWallpaper />
      ) : (
        <div className="wallpaper" style={{ background: wall.css }} />
      )}
      <div className="wallpaper-vignette" />

      {entering && (
        <div className="entry-bird" aria-hidden="true">
          <span className="entry-trail" />
          <img src="/assets/parrot-75.png" alt="" />
        </div>
      )}

      <TopPanel />

      {os.prefs.showIcons && <DesktopIcons />}

      <div className="windows">
        {visible.map((w) => (
          <Window key={w.id} win={w} />
        ))}
      </div>

      <BottomPanel />
      <Toasts />

      {menu && (
        <div
          className="desktop-menu"
          style={{
            left: Math.min(menu.x, window.innerWidth - 250),
            top: Math.min(menu.y, window.innerHeight - 300)
          }}
        >
          <button
            className="drop-row"
            onClick={() => {
              os.openApp('terminal', { cwd: '/home/samuel' });
              setMenu(null);
            }}
          >
            <Icon name="terminal" /> <span>Ouvrir un terminal ici</span>
          </button>
          <button
            className="drop-row"
            onClick={() => {
              os.openApp('files', { path: '/home/samuel' });
              setMenu(null);
            }}
          >
            <Icon name="folder" /> <span>Ouvrir les fichiers</span>
          </button>
          <div className="app-menu-sep" />
          <button
            className="drop-row"
            onClick={() => {
              os.openApp('settings');
              setMenu(null);
            }}
          >
            <Icon name="palette" /> <span>Changer le fond d’écran</span>
          </button>
          <button
            className="drop-row"
            onClick={() => {
              os.openApp('settings');
              setMenu(null);
            }}
          >
            <Icon name="gear" /> <span>Paramètres</span>
          </button>
          <button
            className="drop-row"
            onClick={() => {
              os.openApp('about');
              setMenu(null);
            }}
          >
            <Icon name="info" /> <span>À propos de Samuel OS</span>
          </button>
          <div className="app-menu-sep" />
          <button
            className="drop-row"
            onClick={() => {
              os.toast('Bureau actualisé', 'Les icônes sont à jour.', 'refresh');
              setMenu(null);
            }}
          >
            <Icon name="refresh" /> <span>Actualiser le bureau</span>
          </button>
          <button
            className="drop-row"
            onClick={() => {
              setMenu(null);
              window.location.reload();
            }}
          >
            <Icon name="restart" /> <span>Rejouer le démarrage</span>
          </button>
        </div>
      )}

      <div className="desktop-watermark" aria-hidden="true">
        <img src="/assets/parrot-75.png" alt="" />
        <span>Samuel OS 1.0 · Parrot GNU/Linux</span>
      </div>
    </div>
  );
}
