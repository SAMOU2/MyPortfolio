import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { isMobile, useOS } from '../os/os.jsx';
import {
  listDir,
  parentPath,
  joinPath,
  home,
  humanSize,
  resolvePath
} from '../os/data.js';
import {
  MEDIA_FOLDERS,
  deleteMedia,
  folderLabel,
  humanMediaSize,
  listMedia,
  uploadMediaList
} from '../os/media.js';
import ContextMenu from '../components/ContextMenu.jsx';
import { bytes, useSystemInfo } from '../os/sysinfo.js';

const PLACES = [
  { label: 'Dossier personnel', icon: 'home', path: '/home/samuel' },
  { label: 'Bureau', icon: 'monitor', path: '/home/samuel/Bureau' },
  { label: 'Documents', icon: 'text', path: '/home/samuel/Documents' },
  { label: 'Téléchargements', icon: 'download', path: '/home/samuel/Téléchargements' },
  { label: 'Images', icon: 'image', path: '/home/samuel/Images' },
  { label: 'Musique', icon: 'play', path: '/home/samuel/Musique' },
  { label: 'Vidéos', icon: 'camera', path: '/home/samuel/Vidéos' }
];

function nodeIcon(node) {
  if (node.type === 'dir') return { icon: 'folder', tint: 'dir' };
  const map = {
    text: ['text', 'txt'],
    md: ['md', 'md'],
    url: ['url', 'url'],
    image: ['image', 'img'],
    pdf: ['pdf', 'pdf'],
    archive: ['archive', 'arc'],
    app: ['terminal', 'app'],
    media: ['play', 'media'],
    config: ['config', 'cfg'],
    contact: ['contact', 'vcf'],
    lock: ['lock', 'lock'],
    binary: ['file', 'bin'],
    code: ['code', 'code']
  };
  if (node.icon && map[node.icon]) return { icon: map[node.icon][0], tint: map[node.icon][1] };
  if (node.icon) return { icon: node.icon, tint: 'file' };
  if (node.kind && map[node.kind]) return { icon: map[node.kind][0], tint: map[node.kind][1] };
  return { icon: 'file', tint: 'file' };
}

export default function Files({ win }) {
  const os = useOS();
  const { data: host } = useSystemInfo();
  const initial = win.args?.path || '/home/samuel';
  const [path, setPath] = useState(initial);
  const [history, setHistory] = useState([initial]);
  const [hi, setHi] = useState(0);
  const [selected, setSelected] = useState(null);
  const [ctx, setCtx] = useState(null);
  const [filter, setFilter] = useState('');
  const [showHidden, setShowHidden] = useState(false);
  const [media, setMedia] = useState([]);
  const [importing, setImporting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef(null);

  const nav = useCallback(
    (target) => {
      if (!target) target = '/';
      if (target !== '/corbeille' && !resolvePath(target)) {
        os.toast('Dossier introuvable', target, 'warning');
        return;
      }
      setPath(target);
      setSelected(null);
      setFilter('');
      setHistory((h) => [...h.slice(0, hi + 1), target]);
      setHi((i) => i + 1);
    },
    [hi, os]
  );

  const go = (delta) => {
    const next = hi + delta;
    if (next < 0 || next >= history.length) return;
    setHi(next);
    setPath(history[next]);
    setSelected(null);
  };

  const openNode = (node, full) => {
    if (node.type === 'dir') {
      nav(full);
      return;
    }
    if (node.media) {
      if (node.media.kind === 'image') os.openApp('image', { src: node.media.url, title: node.name });
      else os.openApp('media', { id: node.media.id });
      return;
    }
    if (node.open) {
      os.openApp(node.open.app, node.open.args || {});
      return;
    }
    if (node.app) {
      os.openApp(node.app, {});
      return;
    }
    if (node.toast) {
      os.toast(node.name, node.toast, 'info');
      return;
    }
    if (node.url) {
      os.openExternal(node.url);
      return;
    }
    os.toast(node.name, 'Aucune application associée à ce type de fichier.', 'warning');
  };

  const mediaKind = Object.keys(MEDIA_FOLDERS).find((k) => MEDIA_FOLDERS[k] === path);

  const items = useMemo(() => {
    if (path === '/corbeille') return [];
    let list = listDir(path, showHidden);
    if (mediaKind) {
      const existing = new Set(list.map((n) => n.name));
      media
        .filter((m) => m.kind === mediaKind)
        .forEach((m) => {
          let name = m.name;
          let n = 2;
          while (existing.has(name)) name = m.name.replace(/(\.[^.]+)?$/, ` (${n++})$1`);
          existing.add(name);
          list.push({
            name,
            type: 'file',
            kind: mediaKind === 'image' ? 'image' : 'media',
            media: m,
            size: humanMediaSize(m.size)
          });
        });
    }
    if (filter) {
      const f = filter.toLowerCase();
      list = list.filter((n) => n.name.toLowerCase().includes(f));
    }
    return list.slice().sort((a, b) => {
      if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
      return a.name.localeCompare(b.name, 'fr');
    });
  }, [path, filter, showHidden, media, mediaKind]);

  useEffect(() => {
    let alive = true;
    const refresh = () => listMedia().then((l) => alive && setMedia(l));
    refresh();
    window.addEventListener('samuel:media-changed', refresh);
    return () => {
      alive = false;
      window.removeEventListener('samuel:media-changed', refresh);
    };
  }, []);

  const importFiles = async (files) => {
    if (!files || !files.length) return;
    setImporting(true);
    const { done, errors } = await uploadMediaList(files);
    setImporting(false);
    if (done.length) {
      const folders = [...new Set(done.map((d) => d.folder))];
      os.toast(
        done.length > 1 ? `${done.length} fichiers importés` : 'Fichier importé',
        [...new Set(done.map((d) => folderLabel(d.folder)))].join(', '),
        'success'
      );
      const list = await listMedia();
      setMedia(list);
      if (folders.length === 1 && folders[0] !== path) nav(folders[0]);
    }
    if (errors.length) os.toast('Import impossible', errors[0].message, 'warning');
  };

  useEffect(() => {
    const onImport = (e) => {
      if (e.detail?.id !== win.id) return;
      fileRef.current?.click();
    };
    window.addEventListener('samuel:files-import', onImport);
    return () => window.removeEventListener('samuel:files-import', onImport);
  }, [win.id]);

  useEffect(() => {
    const where = path === '/corbeille' ? 'Corbeille' : path === home ? 'Dossier personnel' : path.split('/').pop();
    os.setWindowTitle(win.id, 'Fichiers — ' + where);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  useEffect(() => {
    const p = win.args?.path;
    if (p && p !== path) nav(p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [win.args]);

  /* raccourcis pilotés par les menus de la fenêtre */
  useEffect(() => {
    const terminal = (e) => {
      if (e.detail?.id !== win.id) return;
      os.openApp('terminal', { cwd: path });
    };
    const hidden = (e) => {
      if (e.detail?.id !== win.id) return;
      setShowHidden((s) => !s);
    };
    const goTo = (e) => {
      if (e.detail?.id !== win.id) return;
      nav(e.detail.path);
    };
    window.addEventListener('samuel:files-terminal', terminal);
    window.addEventListener('samuel:files-hidden', hidden);
    window.addEventListener('samuel:files-goto', goTo);
    return () => {
      window.removeEventListener('samuel:files-terminal', terminal);
      window.removeEventListener('samuel:files-hidden', hidden);
      window.removeEventListener('samuel:files-goto', goTo);
    };
  }, [nav, os, path, win.id]);

  const inHome = path === home || path.startsWith(home + '/');
  const parts = path === '/corbeille' || path === '/' ? [] : path.split('/').filter(Boolean);
  const shownParts = inHome ? parts.slice(home.split('/').filter(Boolean).length) : parts;
  const dirCount = items.filter((n) => n.type === 'dir').length;
  const fileCount = items.length - dirCount;

  const choose = (name) => {
    setSelected(name);
  };

  return (
    <div className="fm">
      <aside className="fm-side">
        <div className="fm-side-title">Places</div>
        <div className="fm-places">
          {PLACES.map((p) => (
            <button
              key={p.path}
              className={'fm-place' + (path === p.path ? ' active' : '')}
              onClick={() => nav(p.path)}
            >
              <span className="fm-place-ico"><Icon name={p.icon} /></span>
              <span className="fm-place-lbl">{p.label}</span>
            </button>
          ))}
        </div>
        <div className="fm-side-title">Périphériques</div>
        <button className={'fm-place' + (path === '/' ? ' active' : '')} onClick={() => nav('/')}>
          <span className="fm-place-ico"><Icon name="disk" /></span>
          <span className="fm-place-lbl">Système de fichiers</span>
        </button>
        <button className={'fm-place' + (path === '/corbeille' ? ' active' : '')} onClick={() => nav('/corbeille')}>
          <span className="fm-place-ico"><Icon name="trash" /></span>
          <span className="fm-place-lbl">Corbeille</span>
        </button>
        {host && host.disk && host.disk.total > 0 && (
          <div className="fm-side-foot">
            <span>{bytes(host.disk.total)}</span>
            <div className="fm-disk"><i style={{ width: host.disk.percent + '%' }} /></div>
            <small>{bytes(host.disk.used)} utilisés</small>
          </div>
        )}
      </aside>

      <div
        className={'fm-main' + (dragOver ? ' drop-target' : '')}
        onDragOver={(e) => {
          e.preventDefault();
          if (!dragOver) setDragOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          importFiles(e.dataTransfer.files);
        }}
        onContextMenu={(e) => {
          if (e.target.closest('.file-item')) return;
          e.preventDefault();
          setCtx({ x: e.clientX, y: e.clientY, node: null });
        }}
      >
        <div className="fm-toolbar">
          <button className="tb-btn" onClick={() => go(-1)} disabled={hi <= 0} title="Précédent">
            <Icon name="back" />
          </button>
          <button className="tb-btn" onClick={() => go(1)} disabled={hi >= history.length - 1} title="Suivant">
            <Icon name="forward" />
          </button>
          <button className="tb-btn" onClick={() => nav(parentPath(path))} title="Dossier parent">
            <Icon name="up" />
          </button>
          <button className="tb-btn" onClick={() => nav('/home/samuel')} title="Dossier personnel">
            <Icon name="home" />
          </button>
          <button
            className={'tb-btn' + (showHidden ? ' active' : '')}
            onClick={() => setShowHidden((s) => !s)}
            title="Afficher les fichiers cachés"
          >
            <Icon name="eye" />
          </button>
          <button
            className={'tb-btn tb-import' + (importing ? ' active' : '')}
            onClick={() => fileRef.current?.click()}
            title="Importer une image, un son ou une vidéo"
            disabled={importing}
          >
            <Icon name="upload" />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,audio/*,video/*"
            multiple
            hidden
            onChange={(e) => {
              importFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <span className="tb-sep" />
          <label className="fm-search">
            <Icon name="search" />
            <input
              type="search"
              value={filter}
              placeholder="Rechercher dans ce dossier…"
              onChange={(e) => setFilter(e.target.value)}
            />
          </label>
        </div>

        <div className="fm-crumbs">
          <button className="crumb" onClick={() => nav(inHome ? home : '/')}>
            {inHome ? 'Dossier personnel' : 'Ordinateur'}
          </button>
          {shownParts.map((part, i) => {
            const offset = parts.length - shownParts.length;
            const target = '/' + parts.slice(0, offset + i + 1).join('/');
            return (
              <React.Fragment key={target}>
                <span className="crumb-sep">›</span>
                <button
                  className={'crumb' + (i === shownParts.length - 1 ? ' current' : '')}
                  onClick={() => i < shownParts.length - 1 && nav(target)}
                >
                  {part}
                </button>
              </React.Fragment>
            );
          })}
          {path === '/corbeille' && (
            <>
              <span className="crumb-sep">›</span>
              <button className="crumb current">Corbeille</button>
            </>
          )}
        </div>

        <div className="fm-grid-wrap">
          {path === '/corbeille' ? (
            <div className="fm-empty">
              <div className="fm-empty-ico"><Icon name="trash" /></div>
              <h3>La corbeille est vide</h3>
              <p>Aucun fichier supprimé. Le portfolio est en sécurité.</p>
            </div>
          ) : items.length === 0 ? (
            <div className="fm-empty">
              <div className="fm-empty-ico"><Icon name="folder" /></div>
              <h3>Ce dossier est vide</h3>
              <p>Essayez Documents → Projets.</p>
            </div>
          ) : (
            <div className="fm-grid" tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && selected) {
                  const node = items.find((n) => n.name === selected);
                  if (node) openNode(node, joinPath(path, node.name));
                }
                if (e.key === 'Backspace') {
                  e.preventDefault();
                  nav(parentPath(path));
                }
              }}
            >
              {items.map((node) => {
                const full = joinPath(path, node.name);
                const meta = nodeIcon(node);
                const info = node.type === 'dir' ? 'dossier' : node.hidden ? 'caché' : humanSize(node);
                return (
                  <button
                    key={node.name}
                    className={'file-item' + (selected === node.name ? ' sel' : '')}
                    onClick={() => {
                      if (isMobile()) openNode(node, full);
                      else choose(node.name);
                    }}
                    onDoubleClick={() => openNode(node, full)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      choose(node.name);
                      setCtx({ x: e.clientX, y: e.clientY, node, full });
                    }}
                    title={node.name}
                  >
                    <span className={'file-tile t-' + meta.tint}>
                      <Icon name={meta.icon} />
                    </span>
                    <span className="file-name">{node.name}</span>
                    <span className="file-meta">{info}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {dragOver && (
          <div className="fm-drop">
            <Icon name="upload" />
            <b>Déposez pour importer</b>
            <span>Images → Images · Sons → Musique · Vidéos → Vidéos</span>
          </div>
        )}

        <div className="fm-status">
          <span>
            {path === '/corbeille'
              ? 'Corbeille vide'
              : importing
                ? 'Import en cours…'
                : `${dirCount} dossier${dirCount > 1 ? 's' : ''}, ${fileCount} fichier${fileCount > 1 ? 's' : ''}`}
          </span>
          <span className="fm-selinfo">{selected || ''}</span>
        </div>
      </div>

      {ctx && (
        <ContextMenu
          x={ctx.x}
          y={ctx.y}
          onClose={() => setCtx(null)}
          items={
            ctx.node
              ? [
                  {
                    label: ctx.node.type === 'dir' ? 'Ouvrir le dossier' : 'Ouvrir',
                    icon: ctx.node.type === 'dir' ? 'folder' : 'file',
                    onClick: () => openNode(ctx.node, ctx.full)
                  },
                  ctx.node.media && {
                    label: 'Ouvrir dans le lecteur',
                    icon: 'play',
                    onClick: () => openNode(ctx.node, ctx.full)
                  },
                  { sep: true },
                  ctx.node.media && {
                    label: 'Supprimer',
                    icon: 'trash',
                    danger: true,
                    onClick: async () => {
                      const ok = await deleteMedia(ctx.node.media);
                      if (!ok) {
                        os.toast('Suppression impossible', 'Le service n’a pas répondu.', 'warning');
                        return;
                      }
                      os.toast('Média supprimé', ctx.node.name, 'info');
                      const list = await listMedia();
                      setMedia(list);
                    }
                  },
                  {
                    label: 'Copier le nom',
                    icon: 'copy',
                    onClick: () => {
                      try {
                        navigator.clipboard?.writeText(ctx.node.name);
                      } catch {
                        /* presse-papiers indisponible */
                      }
                      os.toast('Nom copié', ctx.node.name, 'info');
                    }
                  },
                  {
                    label: 'Propriétés',
                    icon: 'info',
                    onClick: () =>
                      os.toast(
                        ctx.node.name,
                        (ctx.node.type === 'dir' ? 'Dossier' : 'Fichier') +
                          (ctx.node.size ? ' · ' + ctx.node.size : ''),
                        'info'
                      )
                  }
                ]
              : [
                  {
                    label: 'Importer un média',
                    icon: 'upload',
                    onClick: () => fileRef.current?.click()
                  },
                  {
                    label: 'Actualiser',
                    icon: 'refresh',
                    onClick: async () => setMedia(await listMedia())
                  },
                  { sep: true },
                  {
                    label: 'Dossier parent',
                    icon: 'up',
                    onClick: () => nav(parentPath(path))
                  },
                  {
                    label: 'Ouvrir un terminal ici',
                    icon: 'terminal',
                    onClick: () => os.openApp('terminal', { cwd: path })
                  }
                ]
          }
        />
      )}
    </div>
  );
}
