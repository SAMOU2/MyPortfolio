import React, { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { isMobile, useOS } from '../os/os.jsx';
import ContextMenu from './ContextMenu.jsx';
import { useLang } from '../os/i18n.js';

const ITEMS = [
  { id: 'home', label: 'Dossier personnel', icon: 'folder', app: 'files', args: { path: '/home/samuel' }, tint: 'dir' },
  { id: 'computer', label: 'Ordinateur', icon: 'monitor', app: 'files', args: { path: '/' }, tint: 'sys' },
  { id: 'projects', label: 'Projets', icon: 'projects', app: 'projects', tint: 'proj' },
  { id: 'certifications', label: 'Certifications', icon: 'award', app: 'certifications', tint: 'cert' },
  { id: 'browser', label: 'Navigateur', icon: 'globe', app: 'browser', tint: 'web' },
  { id: 'terminal', label: 'Terminal', icon: 'terminal', app: 'terminal', tint: 'term' },
  { id: 'cv', label: 'CV.pdf', icon: 'pdf', app: 'cv', tint: 'pdf' },
  { id: 'contact', label: 'Contact', icon: 'contact', app: 'contact', tint: 'contact' },
  { id: 'photo3d', label: 'Photo 3D', icon: 'box', app: 'photo3d', tint: 'contact' },
  { id: 'network', label: 'Réseau', icon: 'network', app: 'network', tint: 'net' },
  { id: 'trash', label: 'Corbeille', icon: 'trash', app: 'files', args: { path: '/corbeille' }, tint: 'trash' }
];

const POSITIONS_KEY = 'samuel-os:desktop-icon-positions';
const ICON_HEIGHT = 94;
const TOP = 42;
const BOTTOM = 54;
const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

const viewportNow = () => ({
  width: typeof window === 'undefined' ? 1024 : Math.max(1, Number(window.innerWidth) || 1024),
  height: typeof window === 'undefined' ? 768 : Math.max(1, Number(window.innerHeight) || 768)
});

const metrics = (viewport) => {
  const mobile = viewport.width <= 760;
  const columns = viewport.width <= 520 ? 3 : 4;
  return {
    columns,
    itemWidth: mobile ? Math.max(1, Math.min(84, (viewport.width - 20) / columns)) : 84,
    rowHeight: mobile ? 90 : 94
  };
};

/* La grille d'origine reste la disposition par défaut. Les icônes déjà
   déplacées conservent leurs coordonnées, recadrées après un redimensionnement. */
const defaultPosition = (index, viewport) => {
  const m = metrics(viewport);
  if (viewport.width <= 760) {
    const columnWidth = (viewport.width - 20) / m.columns;
    return {
      x: 10 + (index % m.columns) * columnWidth + (columnWidth - m.itemWidth) / 2,
      y: TOP + Math.floor(index / m.columns) * m.rowHeight,
      width: m.itemWidth
    };
  }
  const rows = Math.max(1, Math.floor((viewport.height - TOP - BOTTOM) / 94));
  return {
    x: 10 + Math.floor(index / rows) * 88,
    y: TOP + (index % rows) * 94,
    width: 84
  };
};

const clampPosition = (position, viewport) => {
  const m = metrics(viewport);
  const maxX = Math.max(6, viewport.width - m.itemWidth - 6);
  const maxY = Math.max(36, viewport.height - ICON_HEIGHT - 48);
  const x = Number(position && position.x);
  const y = Number(position && position.y);
  return {
    x: clamp(Number.isFinite(x) ? x : 6, 6, maxX),
    y: clamp(Number.isFinite(y) ? y : TOP, 36, maxY),
    width: m.itemWidth
  };
};

const positionOverlaps = (a, b, height) =>
  a.x < b.x + b.width + 2 &&
  a.x + a.width + 2 > b.x &&
  a.y < b.y + height + 2 &&
  a.y + height + 2 > b.y;

/* Les positions choisies par l'utilisateur sont prioritaires. Les icônes de
   la grille se décalent seulement si une collision apparaît après un
   redimensionnement, plutôt que de se superposer. */
const avoidOverlaps = (desired, placed, viewport) => {
  const m = metrics(viewport);
  const height = m.rowHeight - 4;
  if (!placed.some((p) => positionOverlaps(desired, p, height))) return desired;
  const maxX = Math.max(6, viewport.width - m.itemWidth - 6);
  const maxY = Math.max(36, viewport.height - ICON_HEIGHT - 48);
  const candidates = [desired];
  const stepX = m.itemWidth + 8;
  const stepY = Math.max(24, Math.floor(m.rowHeight / 2));
  for (let y = 36; y <= maxY; y += stepY) {
    for (let x = 6; x <= maxX; x += stepX) {
      candidates.push({ x, y, width: m.itemWidth });
    }
  }
  candidates.sort((a, b) =>
    (a.x - desired.x) ** 2 + (a.y - desired.y) ** 2 -
    ((b.x - desired.x) ** 2 + (b.y - desired.y) ** 2)
  );
  return candidates.find((candidate) =>
    !placed.some((p) => positionOverlaps(candidate, p, height))
  ) || desired;
};

const readPositions = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(POSITIONS_KEY) || '{}');
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
    return Object.fromEntries(
      Object.entries(saved)
        .filter(([id, p]) =>
          ITEMS.some((item) => item.id === id) &&
          p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y))
        )
        .map(([id, p]) => [id, { x: Number(p.x), y: Number(p.y) }])
    );
  } catch {
    return {};
  }
};

export default function DesktopIcons() {
  const os = useOS();
  const { t } = useLang();
  const [selected, setSelected] = useState(null);
  const [menu, setMenu] = useState(null);
  const [overrides, setOverrides] = useState(readPositions);
  const [viewport, setViewport] = useState(viewportNow);
  const [dragPosition, setDragPosition] = useState(null);
  const dragRef = useRef(null);
  const suppressClick = useRef(null);
  const overridesRef = useRef(overrides);
  const viewportRef = useRef(viewport);
  overridesRef.current = overrides;
  viewportRef.current = viewport;

  useEffect(() => {
    const update = () => setViewport(viewportNow());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  useEffect(() => () => {
    if (dragRef.current) dragRef.current.cleanup();
  }, []);

  const positions = useMemo(() => {
    const result = {};
    const placed = [];
    const entries = ITEMS.map((item, index) => ({ item, index }))
      .sort((a, b) => Number(Boolean(overrides[b.item.id])) - Number(Boolean(overrides[a.item.id])));
    entries.forEach(({ item, index }) => {
      const desired = clampPosition(overrides[item.id] || defaultPosition(index, viewport), viewport);
      const position = avoidOverlaps(desired, placed, viewport);
      placed.push(position);
      result[item.id] = position;
    });
    return result;
  }, [overrides, viewport]);

  const open = (item) => {
    os.openApp(item.app, item.args || {});
  };

  const commitPosition = (id, position) => {
    const next = { ...overridesRef.current, [id]: { x: position.x, y: position.y } };
    overridesRef.current = next;
    setOverrides(next);
    try {
      localStorage.setItem(POSITIONS_KEY, JSON.stringify(next));
    } catch {
      /* le glisser reste utilisable si le stockage est indisponible */
    }
  };

  const startDrag = (e, item) => {
    if (e.button !== 0 || dragRef.current) return;
    const origin = positions[item.id];
    const state = {
      id: item.id,
      pointerId: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      origin,
      current: origin,
      moved: false,
      cleanup: null
    };
    const move = (ev) => {
      if (dragRef.current !== state) return;
      if (state.pointerId != null && ev.pointerId != null && state.pointerId !== ev.pointerId) return;
      const dx = ev.clientX - state.sx;
      const dy = ev.clientY - state.sy;
      if (!state.moved && Math.hypot(dx, dy) < 6) return;
      state.moved = true;
      if (ev.cancelable) ev.preventDefault();
      const next = clampPosition(
        { x: state.origin.x + dx, y: state.origin.y + dy },
        viewportRef.current
      );
      state.current = next;
      setDragPosition({ id: item.id, ...next });
    };
    const finish = (ev, cancelled) => {
      if (dragRef.current !== state) return;
      if (state.pointerId != null && ev.pointerId != null && state.pointerId !== ev.pointerId) return;
      state.cleanup();
      dragRef.current = null;
      if (state.moved) {
        suppressClick.current = item.id;
        if (!cancelled) commitPosition(item.id, state.current);
        window.setTimeout(() => {
          if (suppressClick.current === item.id) suppressClick.current = null;
        }, 300);
      }
      setDragPosition(null);
    };
    const up = (ev) => finish(ev, false);
    const cancel = (ev) => finish(ev, true);
    state.cleanup = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      document.body.classList.remove('dragging-icons');
    };
    dragRef.current = state;
    setSelected(item.id);
    document.body.classList.add('dragging-icons');
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
  };

  return (
    <div className="desktop-icons free" aria-label={t('Icônes du bureau')}>
      {ITEMS.map((item) => {
        const current = dragPosition && dragPosition.id === item.id ? dragPosition : positions[item.id];
        return (
          <button
            key={item.id}
            data-icon-id={item.id}
            className={
              'dicon' +
              (selected === item.id ? ' sel' : '') +
              (dragPosition && dragPosition.id === item.id ? ' dragging' : '')
            }
            style={{ left: current.x, top: current.y, width: current.width }}
            onPointerDown={(e) => startDrag(e, item)}
            onClick={() => {
              if (suppressClick.current === item.id) return;
              setSelected(item.id);
              if (isMobile()) open(item);
            }}
            onDoubleClick={() => {
              if (suppressClick.current !== item.id) open(item);
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setSelected(item.id);
              setMenu({ x: e.clientX, y: e.clientY, item });
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') open(item);
            }}
            title={t(item.label) + ' — ' + t('double-clic pour ouvrir')}
          >
            <span className={'dicon-tile tint-' + item.tint}>
              <Icon name={item.icon} />
            </span>
            <span className="dicon-label">{t(item.label)}</span>
          </button>
        );
      })}

      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={[
            { label: t('Ouvrir'), icon: menu.item.icon, onClick: () => open(menu.item) },
            menu.item.args?.path && {
              label: t('Afficher dans Fichiers'),
              icon: 'folder',
              onClick: () => os.openApp('files', menu.item.args)
            },
            { sep: true },
            {
              label: t('Propriétés'),
              icon: 'info',
              onClick: () =>
                os.toast(menu.item.label, 'Raccourci du bureau — double-clic pour ouvrir.', 'info')
            }
          ]}
        />
      )}
    </div>
  );
}
