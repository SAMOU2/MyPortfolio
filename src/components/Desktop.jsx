import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import TopPanel from './TopPanel.jsx';
import { useLang } from '../os/i18n.js';
import BottomPanel from './BottomPanel.jsx';
import DesktopIcons from './DesktopIcons.jsx';
import Window from './Window.jsx';
import EyesWallpaper from './EyesWallpaper.jsx';
import ContextMenu from './ContextMenu.jsx';
import Toasts from './Toasts.jsx';
import Snowfall from './Snowfall.jsx';
import AssistantOrb from './AssistantOrb.jsx';
import Intro from './Intro.jsx';
import { useSystemInfo } from '../os/sysinfo.js';

export default function Desktop() {
  const os = useOS();
  const { t } = useLang();
  const [menu, setMenu] = useState(null);
  const [entering, setEntering] = useState(true);
  const [snow, setSnow] = useState(null);
  const snowTimer = useRef(null);
  const snowActive = useRef(false);
  const snowSeq = useRef(0);
  const { data: host } = useSystemInfo();
  const hidden = (os.prefs && os.prefs.hiddenWalls) || [];
  const allWalls = [...os.wallpapers, ...((os.prefs && os.prefs.customWalls) || [])].filter(
    (w) => !hidden.includes(w.id)
  );
  /* si l'utilisateur a tout supprimé, on garde un fond de secours à l'écran */
  const wall =
    allWalls.find((w) => w.id === os.prefs.wallpaper) || allWalls[0] || os.wallpapers[0];
  /* un fond animé (GIF) est affiché une seule fois : pas de copie floue en
     dessous, qui doublerait le décodage et pouvait figer l'animation */
  const animWall = !!wall && (/\.gif(\?|$)/i.test(String(wall.thumb || '')) ||
    /gif/i.test(String((wall.media && wall.media.mime) || '')));

  /* le bureau apparaît en fondu après la connexion */
  useEffect(() => {
    const t = setTimeout(() => setEntering(false), 1250);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => () => {
    window.clearTimeout(snowTimer.current);
    snowActive.current = false;
  }, []);

  const triggerSnow = (x) => {
    /* Un nouveau contact pendant la rafale ne doit pas repousser son arrêt. */
    if (snowActive.current) return;
    snowActive.current = true;
    const id = ++snowSeq.current;
    setSnow({ id, x });
    snowTimer.current = window.setTimeout(() => {
      snowActive.current = false;
      snowTimer.current = null;
      setSnow(null);
    }, 3600);
  };

  /* notification de session remplie avec les mesures réelles du serveur */
  const notified = useRef(false);
  useEffect(() => {
    if (!host || !host.host || notified.current) return;
    notified.current = true;
    try {
      if (sessionStorage.getItem('samuel-os:host-notice') === '1') return;
      sessionStorage.setItem('samuel-os:host-notice', '1');
    } catch {
      /* stockage indisponible */
    }
    const t = setTimeout(
      () =>
        os.toast(
          host.host.hostname,
          `${host.host.distro} · noyau ${host.host.kernel} · ${host.cpu.cores} cœurs`,
          'info'
        ),
      900
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host]);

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
        /* les champs de saisie gardent le menu natif (copier/coller) */
        if (e.target.closest('.panel, input, textarea, [contenteditable="true"]')) return;
        e.preventDefault();
        setMenu({ x: e.clientX, y: e.clientY });
      }}
      onPointerDown={(e) => {
        if (!e.target.closest('.desktop-menu')) setMenu(null);
      }}
    >
      {wall.animated ? (
        <EyesWallpaper />
      ) : wall.video ? (
        <video
          className="wallpaper-video"
          src={wall.video}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
        />
      ) : wall.custom && wall.thumb && animWall ? (
        /* fond animé : une seule image, entière, sur un fond sombre */
        <div className="wallpaper-fit wp-anim">
          <img className="wp-fg" src={wall.thumb} alt="" />
        </div>
      ) : (wall.custom || wall.fit) && wall.thumb ? (
        /* fond importé ou photo du portfolio : l'image entière (contain) sur un
           flou d'elle-même, jamais recadrée */
        <div className="wallpaper-fit">
          <img className="wp-bg" src={wall.thumb} alt="" aria-hidden="true" />
          <img className="wp-fg" src={wall.thumb} alt="" />
        </div>
      ) : (
        <div className="wallpaper" style={{ background: wall.css }} />
      )}
      <div className="wallpaper-vignette" />

      <TopPanel onSnow={triggerSnow} />

      {os.prefs.showIcons && <DesktopIcons />}

      <Intro />

      <div className="windows">
        {visible.map((w) => (
          <Window key={w.id} win={w} />
        ))}
      </div>

      <AssistantOrb />

      <BottomPanel />
      <Toasts />
      {snow && <Snowfall key={snow.id} originX={snow.x} />}

      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={[
            {
              label: t('Ouvrir un terminal ici'),
              icon: 'terminal',
              onClick: () => os.openApp('terminal', { cwd: '/home/samuel' })
            },
            {
              label: t('Ouvrir les fichiers'),
              icon: 'folder',
              onClick: () => os.openApp('files', { path: '/home/samuel' })
            },
            { sep: true },
            {
              label: t('Fond d’écran et apparence…'),
              icon: 'image',
              onClick: () => os.openApp('settings')
            },
            {
              label: t('Moniteur système'),
              icon: 'chart',
              onClick: () => os.openApp('system')
            },
            { sep: true },
            {
              label: t('Actualiser le bureau'),
              icon: 'refresh',
              onClick: () => window.location.reload()
            },
            {
              label: t('Verrouiller la session'),
              icon: 'lock',
              onClick: () => os.lock && os.lock()
            },
            {
              label: t('À propos de Samou Megharba'),
              icon: 'info',
              onClick: () => os.openApp('about')
            }
          ]}
        />
      )}

    </div>
  );
}
