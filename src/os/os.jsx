import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState
} from 'react';
import { initialNotifications, themes, wallpapers, projects as baseProjects } from './data.js';
import { closeAllowed, genieRunning, minimizeAllowed, runOut } from './genie.js';

const OSContext = createContext(null);
export const useOS = () => useContext(OSContext);

const PREFS_KEY = 'samuel-os:prefs';
const DEFAULT_PREFS = {
  theme: 'echo',
  wallpaper: 'samuel-photo',
  prevWallpaper: null,
  showIcons: true,
  animations: true,
  blur: true,
  clock24: true,
  customWalls: [],
  hiddenWalls: [],
  customProjects: [],
  /* modifications persistantes des projets intégrés, indexées par identifiant */
  projectEdits: {},
  /* réglage partagé par Photo 3D et l'indicateur de l'Assistant */
  aiDepth: false,
  volume: 80,
  muted: false,
  brightness: 100,
  nightLight: false,
  dnd: false,
  events: [],
  /* animation de réduction des fenêtres */
  genie: true,
  genieMs: 300,
  genieV: 2,
  genieClose: true,
  genieDir: 'up',
  v: 7
};

/* v2 : thème cyan et nouveau fond par défaut
   v8 : le fond par défaut devient la photo du portfolio */
const PREFS_VERSION = 8;

/* Le fond choisi n'est remplacé que s'il n'existe vraiment plus (galerie ou
   fond importé) : un identifiant encore valable est conservé tel quel, pour ne
   jamais échanger le fond de l'utilisateur à son insu. */
const DEFAULT_WALLPAPER = 'samuel-photo';
/* ancien fond par défaut : seuls les profils restés dessus (ou sans choix)
   passent à la photo ; un fond choisi à la main ou importé est conservé. */
const PREVIOUS_DEFAULT_WALLPAPER = 'parrot75';
const normalizeWallpaper = (id, customWalls) => {
  if (!id) return DEFAULT_WALLPAPER;
  const known =
    wallpapers.some((w) => w.id === id) ||
    (Array.isArray(customWalls) && customWalls.some((w) => w.id === id));
  return known ? id : DEFAULT_WALLPAPER;
};

/* 450 ms était l'ancienne durée par défaut : on la ramène une seule fois à
   300 ms, sans toucher au reste des réglages (thème, fond, etc.). */
const GENIE_VERSION = 2;
function migrateGenie(p) {
  if (!p || p.genieV === GENIE_VERSION) return p;
  return {
    ...p,
    genieMs: Number(p.genieMs) === 450 ? DEFAULT_PREFS.genieMs : p.genieMs,
    genieV: GENIE_VERSION
  };
}

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const saved = JSON.parse(raw);
    if (saved.v !== PREFS_VERSION) {
      return migrateGenie({
        ...DEFAULT_PREFS,
        ...saved,
        theme: 'echo',
        wallpaper: normalizeWallpaper(
          !saved.wallpaper || saved.wallpaper === PREVIOUS_DEFAULT_WALLPAPER
            ? DEFAULT_WALLPAPER
            : saved.wallpaper,
          Array.isArray(saved.customWalls) ? saved.customWalls : []
        ),
        customWalls: Array.isArray(saved.customWalls) ? saved.customWalls : [],
        v: PREFS_VERSION
      });
    }
    return migrateGenie({ ...DEFAULT_PREFS, ...saved });
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export const isMobile = () => typeof window !== 'undefined' && window.innerWidth < 760;

export function openExternal(url) {
  if (!url) return;
  window.open(url, '_blank', 'noopener,noreferrer');
}

let toastSeq = 0;

function windowsReducer(state, action) {
  switch (action.type) {
    case 'open': {
      const { appId, meta, args = {}, opts = {}, vw, vh, ws } = action;
      /* opts.fresh : ouvre toujours une fenêtre supplémentaire (menu « Nouvelle fenêtre ») */
      const baseKey = meta.keyOf ? meta.keyOf(args) : appId;
      const key = opts.fresh ? baseKey + '#' + (state.seq + 1) : baseKey;
      const existingIndex = state.wins.findIndex((w) => w.key === key);
      const z = state.z + 1;

      if (existingIndex !== -1) {
        const wins = state.wins.slice();
        wins[existingIndex] = {
          ...wins[existingIndex],
          args,
          minimized: false,
          z
        };
        return { ...state, wins, z };
      }

      const mobile = vw < 760;
      const topH = 32;
      const botH = 44;
      const w = Math.max(360, Math.min(opts.w || meta.width || 900, vw - 24));
      const h = Math.max(280, Math.min(opts.h || meta.height || 580, vh - topH - botH - 16));
      let x = Math.round((vw - w) / 2) + ((state.seq % 4) * 26) - 40;
      let y = Math.round(topH + (vh - topH - botH - h) / 2) + ((state.seq % 4) * 20) - 30;
      if (typeof opts.x === 'number') x = opts.x;
      if (typeof opts.y === 'number') y = opts.y;
      x = Math.max(6, Math.min(x, vw - w - 6));
      y = Math.max(topH + 6, Math.min(y, vh - botH - h - 6));

      /* version portable (petit écran) : la fenêtre s'ouvre RÉDUITE et
         flottante, avec une marge de bureau autour — jamais plein écran.
         Elle s'agrandit au besoin depuis ses boutons. */
      let rect = { x, y, w, h };
      if (mobile) {
        const capW = Math.round((vw - 16) * 0.92);
        const capH = Math.round((vh - topH - botH - 16) * 0.92);
        const mw = Math.max(240, Math.min(opts.w || meta.width || 900, capW));
        const mh = Math.max(220, Math.min(opts.h || meta.height || 580, capH));
        rect = {
          x: Math.max(8, Math.round((vw - mw) / 2)),
          y: topH + Math.max(8, Math.round((vh - topH - botH - mh) / 2)),
          w: mw,
          h: mh
        };
      }

      const win = {
        id: 'w' + (state.seq + 1),
        key,
        appId,
        args,
        ...rect,
        z,
        minimized: false,
        maximized: false,
        ws,
        title: meta.title
      };

      return { wins: [...state.wins, win], z, seq: state.seq + 1 };
    }
    case 'close':
      return { ...state, wins: state.wins.filter((w) => w.id !== action.id) };
    case 'close-all':
      return { ...state, wins: state.wins.filter((w) => w.ws !== action.ws) };
    case 'focus': {
      const z = state.z + 1;
      return {
        ...state,
        z,
        wins: state.wins.map((w) =>
          w.id === action.id ? { ...w, z, minimized: false } : w
        )
      };
    }
    case 'minimize':
      return {
        ...state,
        wins: state.wins.map((w) => (w.id === action.id ? { ...w, minimized: true } : w))
      };
    case 'restore':
      return {
        ...state,
        wins: state.wins.map((w) => (w.id === action.id ? { ...w, minimized: false } : w))
      };
    case 'toggle-max':
      return {
        ...state,
        wins: state.wins.map((w) =>
          w.id === action.id ? { ...w, maximized: !w.maximized } : w
        )
      };
    case 'reflow': {
      const { vw, vh } = action;
      const topH = 32;
      const botH = 44;
      return {
        ...state,
        wins: state.wins.map((w) => {
          if (w.maximized) return w;
          const maxW = Math.max(240, vw - 12);
          const maxH = Math.max(200, vh - topH - botH - 12);
          const ww = Math.max(220, Math.min(w.w, maxW));
          const hh = Math.max(160, Math.min(w.h, maxH));
          const x = Math.max(4, Math.min(w.x, vw - ww - 4));
          const y = Math.max(topH + 4, Math.min(w.y, vh - botH - hh - 4));
          if (ww === w.w && hh === w.h && x === w.x && y === w.y) return w;
          return { ...w, x, y, w: ww, h: hh };
        })
      };
    }
    case 'rect':
      return {
        ...state,
        wins: state.wins.map((w) => (w.id === action.id ? { ...w, ...action.rect } : w))
      };
    case 'title':
      return {
        ...state,
        wins: state.wins.map((w) => (w.id === action.id ? { ...w, title: action.title } : w))
      };
    case 'args':
      return {
        ...state,
        wins: state.wins.map((w) => (w.id === action.id ? { ...w, args: action.args } : w))
      };
    case 'minimize-all':
      return {
        ...state,
        wins: state.wins.map((w) => (w.ws === action.ws ? { ...w, minimized: true } : w))
      };
    default:
      return state;
  }
}

export function OSProvider({ registry, children, onLock, onPowerOff, onRestart, onSleep }) {
  const [state, dispatch] = useReducer(windowsReducer, { wins: [], z: 100, seq: 0 });
  const [workspace, setWorkspace] = useState(1);
  const [prefs, setPrefsState] = useState(loadPrefs);
  const [toasts, setToasts] = useState([]);
  const [notifications, setNotifications] = useState(initialNotifications);
  const timers = useRef({});
  const workRef = useRef(workspace);
  workRef.current = workspace;

  /* thème & options d'affichage */
  useEffect(() => {
    const theme = themes.find((t) => t.id === prefs.theme) || themes[0];
    const root = document.documentElement;
    root.dataset.theme = theme.id;
    root.style.setProperty('--accent', theme.accent);
    root.style.setProperty('--accent-2', theme.accent2);
    root.classList.toggle('no-anim', !prefs.animations);
    /* luminosité et veilleuse réelles : filtre appliqué au bureau */
    root.style.setProperty('--screen-dim', String(Math.max(0.2, (prefs.brightness ?? 100) / 100)));
    root.style.setProperty('--screen-warm', prefs.nightLight ? '0.35' : '0');
    root.classList.toggle('night-light', Boolean(prefs.nightLight));
    root.classList.toggle('no-blur', !prefs.blur);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      /* stockage indisponible */
    }
  }, [prefs]);

  /* fenêtres réactives : on recale chaque fenêtre dans la vue au redimensionnement */
  useEffect(() => {
    const reflow = () =>
      dispatch({ type: 'reflow', vw: window.innerWidth, vh: window.innerHeight });
    window.addEventListener('resize', reflow);
    window.addEventListener('orientationchange', reflow);
    reflow();
    return () => {
      window.removeEventListener('resize', reflow);
      window.removeEventListener('orientationchange', reflow);
    };
  }, []);

  const setPrefs = useCallback((patch) => {
    setPrefsState((prev) => {
      const next = { ...prev, ...patch, v: PREFS_VERSION };
      /* on mémorise le fond quitté : « Revenir au fond précédent » */
      if (patch.wallpaper && patch.wallpaper !== prev.wallpaper) {
        next.prevWallpaper = prev.wallpaper || null;
      }
      return next;
    });
  }, []);

  const resetPrefs = useCallback(() => setPrefsState({ ...DEFAULT_PREFS }), []);

  /* projets ajoutés depuis l'application Projets : ils vivent dans les préférences,
     donc ils survivent au rechargement comme les autres réglages */
  const addProject = useCallback((project) => {
    setPrefsState((prev) => ({
      ...prev,
      customProjects: [...(prev.customProjects || []), project],
      v: PREFS_VERSION
    }));
  }, []);

  /* Modifier un projet ajouté met à jour sa fiche ; modifier un projet intégré
     enregistre seulement les champs changés, sans dupliquer ni effacer sa
     géométrie, son journal ou ses liens non édités. */
  const updateProject = useCallback((id, changes) => {
    setPrefsState((prev) => {
      const customProjects = prev.customProjects || [];
      if (customProjects.some((p) => p.id === id)) {
        return {
          ...prev,
          customProjects: customProjects.map((p) => (p.id === id ? { ...p, ...changes, id } : p)),
          v: PREFS_VERSION
        };
      }
      if (!baseProjects.some((p) => p.id === id)) return prev;
      const saved = prev.projectEdits && typeof prev.projectEdits === 'object' ? prev.projectEdits : {};
      return {
        ...prev,
        projectEdits: { ...saved, [id]: { ...(saved[id] || {}), ...changes } },
        v: PREFS_VERSION
      };
    });
  }, []);

  const removeProject = useCallback((id) => {
    setPrefsState((prev) => ({
      ...prev,
      customProjects: (prev.customProjects || []).filter((p) => p.id !== id),
      v: PREFS_VERSION
    }));
  }, []);

  const projects = useMemo(() => {
    const saved = prefs.projectEdits && typeof prefs.projectEdits === 'object' ? prefs.projectEdits : {};
    const integrated = baseProjects.map((p) => (saved[p.id] ? { ...p, ...saved[p.id], id: p.id } : p));
    return [...integrated, ...(prefs.customProjects || [])];
  }, [prefs.customProjects, prefs.projectEdits]);

  const openApp = useCallback(
    (appId, args = {}, opts = {}) => {
      const meta = registry[appId];
      if (!meta) {
        console.warn('Application inconnue :', appId);
        return;
      }
      dispatch({
        type: 'open',
        appId,
        meta,
        args,
        opts,
        vw: window.innerWidth,
        vh: window.innerHeight,
        ws: workRef.current
      });
    },
    [registry]
  );

  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const winsRef = useRef(state.wins);
  winsRef.current = state.wins;
  /* Sortie animée d'une fenêtre : le « génie » joue, PUIS l'action demandée
     s'applique (masquer / fermer). Sans animation possible — préférence
     coupée, mouvement réduit, navigateur sans Web Animations — l'action part
     tout de suite, exactement comme avant. */
  const playOut = useCallback((id, mode, done) => {
    runOut(id, { prefs: prefsRef.current, mode, onDone: done });
  }, []);

  /* Groupe (réduire tout / fermer tout) : léger décalage, puis une seule mise à jour. */
  const playGroup = useCallback(
    (ids, mode, done) => {
      const visible = ids.filter((id) => document.querySelector(`.win[data-win-id="${id}"]`));
      if (!visible.length) {
        done();
        return;
      }
      let left = visible.length;
      visible.forEach((id, i) => {
        window.setTimeout(() => {
          playOut(id, mode, () => {
            left -= 1;
            if (left === 0) done();
          });
        }, i * 24);
      });
    },
    [playOut]
  );

  const closeWindow = useCallback(
    (id) => playOut(id, 'close', () => dispatch({ type: 'close', id })),
    [playOut]
  );
  const focusWindow = useCallback((id) => dispatch({ type: 'focus', id }), []);
  const minimizeWindow = useCallback(
    (id) => playOut(id, 'minimize', () => dispatch({ type: 'minimize', id })),
    [playOut]
  );
  const restoreWindow = useCallback((id) => dispatch({ type: 'restore', id }), []);
  const toggleMaximize = useCallback((id) => dispatch({ type: 'toggle-max', id }), []);
  const moveWindow = useCallback(
    (id, rect) => dispatch({ type: 'rect', id, rect }),
    []
  );
  const setWindowTitle = useCallback((id, title) => dispatch({ type: 'title', id, title }), []);
  const setWindowArgs = useCallback((id, args) => dispatch({ type: 'args', id, args }), []);
  const closeAll = useCallback(
    (ws) => {
      const ids = winsRef.current.filter((w) => w.ws === ws).map((w) => w.id);
      if (!closeAllowed(prefsRef.current)) {
        dispatch({ type: 'close-all', ws });
        return;
      }
      playGroup(ids, 'close', () => dispatch({ type: 'close-all', ws }));
    },
    [playGroup]
  );
  const minimizeAll = useCallback(
    (ws) => {
      const ids = winsRef.current.filter((w) => w.ws === ws && !w.minimized).map((w) => w.id);
      if (!minimizeAllowed(prefsRef.current)) {
        dispatch({ type: 'minimize-all', ws });
        return;
      }
      playGroup(ids, 'minimize', () => dispatch({ type: 'minimize-all', ws }));
    },
    [playGroup]
  );

  const toast = useCallback((title, body, icon = 'info') => {
    /* « Ne pas déranger » : plus aucune bulle, les notifications restent dans la liste */
    if (prefsRef.current.dnd) return;
    const id = ++toastSeq;
    setToasts((list) => [...list.slice(-4), { id, title, body, icon }]);
    window.clearTimeout(timers.current[id]);
    timers.current[id] = window.setTimeout(() => {
      setToasts((list) => list.filter((t) => t.id !== id));
      delete timers.current[id];
    }, 4600);
  }, []);

  const notify = useCallback(
    (n) => {
      const entry = {
        id: 'n' + Date.now() + Math.random().toString(16).slice(2, 6),
        time: 'à l’instant',
        icon: 'info',
        ...n
      };
      setNotifications((list) => [entry, ...list]);
      toast(entry.title, entry.body, entry.icon);
    },
    [toast]
  );

  const clearNotifications = useCallback(() => setNotifications([]), []);

  useEffect(() => {
    return () => {
      Object.values(timers.current).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const focusedId = useMemo(() => {
    const list = state.wins.filter((w) => !w.minimized && w.ws === workspace);
    if (!list.length) return null;
    return list.reduce((a, b) => (a.z > b.z ? a : b)).id;
  }, [state.wins, workspace]);

  const value = {
    registry,
    windows: state.wins,
    workspace,
    setWorkspace,
    focusedId,
    openApp,
    closeWindow,
    focusWindow,
    minimizeWindow,
    restoreWindow,
    genieRunning,
    toggleMaximize,
    moveWindow,
    setWindowTitle,
    setWindowArgs,
    closeAll,
    minimizeAll,
    prefs,
    setPrefs,
    resetPrefs,
    projects,
    addProject,
    updateProject,
    removeProject,
    toasts,
    toast,
    notifications,
    notify,
    clearNotifications,
    themes,
    wallpapers,
    openExternal,
    lock: onLock,
    powerOff: onPowerOff,
    restart: onRestart,
    sleep: onSleep
  };

  return <OSContext.Provider value={value}>{children}</OSContext.Provider>;
}

export default OSProvider;
