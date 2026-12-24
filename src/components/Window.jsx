import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { genieIn, minimizeAllowed } from '../os/genie.js';
import ContextMenu from './ContextMenu.jsx';
import { useLang } from '../os/i18n.js';

export default function Window({ win }) {
  const { t } = useLang();
  const os = useOS();
  const meta = os.registry[win.appId];
  const Component = meta && meta.component;
  const [menuIndex, setMenuIndex] = useState(null);
  const [ctx, setCtx] = useState(null);
  const drag = useRef(null);
  const resizing = useRef(null);
  const raf = useRef(0);
  const isActive = os.focusedId === win.id;

  /* Restauration : la fenêtre vient de réapparaître, on rejoue le « génie » à
     l'envers depuis son bouton de la barre inférieure. `useLayoutEffect` pour
     démarrer avant la première peinture : aucun saut visible. */
  const wasMinimized = useRef(win.minimized);
  useLayoutEffect(() => {
    const was = wasMinimized.current;
    wasMinimized.current = win.minimized;
    if (!was || win.minimized || !minimizeAllowed(os.prefs)) return;
    const anim = genieIn(win.id, { prefs: os.prefs });
    if (!anim) return;
    const clear = () => anim.cancel();
    anim.addEventListener('finish', clear);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [win.minimized]);

  const menus = typeof meta?.menus === 'function' ? meta.menus(os, win) : meta?.menus;

  useEffect(() => {
    if (menuIndex === null) return;
    const close = (e) => {
      if (!e.target.closest('.win-menu-wrap')) setMenuIndex(null);
    };
    document.addEventListener('pointerdown', close, true);
    return () => document.removeEventListener('pointerdown', close, true);
  }, [menuIndex]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const startDrag = (e) => {
    if (e.button !== 0 || e.target.closest('button') || win.maximized) return;
    e.preventDefault();
    os.focusWindow(win.id);
    drag.current = { sx: e.clientX, sy: e.clientY, x: win.x, y: win.y };
    document.body.classList.add('dragging');
    const move = (ev) => {
      if (!drag.current) return;
      const dx = ev.clientX - drag.current.sx;
      const dy = ev.clientY - drag.current.sy;
      const x = Math.max(-win.w + 90, Math.min(drag.current.x + dx, window.innerWidth - 90));
      const y = Math.max(32, Math.min(drag.current.y + dy, window.innerHeight - 70));
      cancelAnimationFrame(raf.current);
      raf.current = requestAnimationFrame(() => os.moveWindow(win.id, { x, y }));
    };
    const up = () => {
      drag.current = null;
      document.body.classList.remove('dragging');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const startResize = (e) => {
    if (e.button !== 0 || win.maximized || window.innerWidth < 760) return;
    e.preventDefault();
    e.stopPropagation();
    os.focusWindow(win.id);
    resizing.current = { sx: e.clientX, sy: e.clientY, w: win.w, h: win.h };
    const move = (ev) => {
      if (!resizing.current) return;
      const w = Math.max(380, Math.min(resizing.current.w + ev.clientX - resizing.current.sx, window.innerWidth - win.x - 6));
      const h = Math.max(260, Math.min(resizing.current.h + ev.clientY - resizing.current.sy, window.innerHeight - win.y - 56));
      cancelAnimationFrame(raf.current);
      raf.current = requestAnimationFrame(() => os.moveWindow(win.id, { w, h }));
    };
    const up = () => {
      resizing.current = null;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const runItem = (item) => {
    setMenuIndex(null);
    if (item.action === 'close') os.closeWindow(win.id);
    else if (item.action === 'min') os.minimizeWindow(win.id);
    else if (item.action === 'max') os.toggleMaximize(win.id);
    else if (typeof item.run === 'function') item.run({ os, win });
    else if (item.app) os.openApp(item.app, item.args || {});
  };

  /* Raccourcis clavier : toute entrée de menu qui annonce un raccourci l'exécute vraiment. */
  useEffect(() => {
    if (!isActive) return;
    const comboOf = (e) => {
      const parts = [];
      if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
      if (e.altKey) parts.push('Alt');
      if (e.shiftKey) parts.push('Shift');
      parts.push(e.key.length === 1 ? e.key.toUpperCase() : e.key);
      return parts.join('+');
    };
    const onKey = (e) => {
      if (!e.key) return;
      const pressed = comboOf(e);
      const rows = [];
      (menus || []).forEach((m) =>
        (m.items || []).forEach((it) => {
          if (!it.sep && it.shortcut) rows.push(it);
        })
      );
      const item = rows.find((it) => it.shortcut.replace(/\s+/g, '') === pressed);
      if (!item) return;
      e.preventDefault();
      e.stopPropagation();
      runItem(item);
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  });

  useEffect(() => {
    if (menuIndex === null) return;
    const onEsc = (e) => {
      if (e.key === 'Escape') setMenuIndex(null);
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [menuIndex]);

  if (!meta) return null;

  return (
    <section
      data-win-id={win.id}
      className={
        'win app-' + win.appId +
        (isActive ? ' focused' : '') +
        (win.maximized ? ' max' : '') +
        (win.minimized ? ' minimized' : '')
      }
      style={{
        left: win.x,
        top: win.y,
        width: win.w,
        height: win.h,
        zIndex: win.z
      }}
      onPointerDown={() => os.focusWindow(win.id)}
      role="dialog"
      aria-label={win.title || meta.title}
    >
      <header
        className="win-bar"
        onPointerDown={startDrag}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setCtx({ x: e.clientX, y: e.clientY });
        }}
        onDoubleClick={(e) => {
          if (!e.target.closest('button')) os.toggleMaximize(win.id);
        }}
      >
        <div className="win-heading">
          <span className="win-heading-ico">
            <Icon name={meta.icon || 'window'} />
          </span>
          <span className="win-title">{win.title || meta.title}</span>
        </div>
        <div className="win-extra">
        </div>
        <div className="win-ctls">
          <button className="ctl min" title={t('Réduire')} onClick={() => os.minimizeWindow(win.id)} />
          <button className="ctl max" title={t('Agrandir')} onClick={() => os.toggleMaximize(win.id)} />
          <button className="ctl close" title={t('Fermer')} onClick={() => os.closeWindow(win.id)} />
        </div>
      </header>

      {menus && menus.length > 0 && (
        <div className="win-menu">
          {menus.map((m, i) => (
            <div className="win-menu-wrap" key={m.label}>
              <button
                className={'win-menu-item' + (menuIndex === i ? ' open' : '')}
                onClick={() => setMenuIndex(menuIndex === i ? null : i)}
              >
                {t(m.label)}
              </button>
              {menuIndex === i && (
                <div className="app-menu">
                  {m.items.map((item, k) =>
                    item.sep ? (
                      <div className="app-menu-sep" key={'sep' + k} />
                    ) : (
                      <button
                        key={item.label}
                        className={'app-menu-row' + (item.disabled ? ' disabled' : '')}
                        disabled={item.disabled}
                        onClick={() => runItem(item)}
                      >
                        <span>{t(item.label)}</span>
                        {item.shortcut && <kbd>{item.shortcut}</kbd>}
                      </button>
                    )
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="win-body">
        <Component win={win} />
      </div>
      <div className="win-resize" onPointerDown={startResize} aria-hidden="true" />

      {ctx && (
        <ContextMenu
          x={ctx.x}
          y={ctx.y}
          onClose={() => setCtx(null)}
          items={[
            {
              label: 'Réduire',
              icon: 'up',
              onClick: () => os.minimizeWindow(win.id)
            },
            {
              label: win.maximized ? 'Restaurer' : 'Agrandir',
              icon: win.maximized ? 'restart' : 'box',
              onClick: () => os.toggleMaximize(win.id)
            },
            { sep: true },
            {
              label: 'Fermer',
              icon: 'close',
              onClick: () => os.closeWindow(win.id)
            },
            {
              label: 'Fermer les autres',
              icon: 'trash',
              disabled: os.windows.length < 2,
              onClick: () => {
                os.windows.filter((w) => w.id !== win.id).forEach((w) => os.closeWindow(w.id));
              }
            }
          ]}
        />
      )}
    </section>
  );
}
