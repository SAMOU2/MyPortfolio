import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import {
  FOLDER_LABELS,
  KIND_LABELS,
  deleteMedia,
  folderLabel,
  humanMediaSize,
  listMedia,
  uploadMediaList
} from '../os/media.js';
import { useLang } from '../os/i18n.js';

const KIND_ICON = { image: 'image', audio: 'music', video: 'film' };

/* 16 barres : chacune suit une bande de fréquences réelle du son en cours */
const BAR_COUNT = 16;

export default function Media({ win }) {
  const { t } = useLang();
  const os = useOS();
  const [items, setItems] = useState([]);
  const [currentId, setCurrentId] = useState(win.args?.id || null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [broken, setBroken] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const inputRef = useRef(null);
  const mediaEl = useRef(null);
  const audioCtx = useRef(null);
  const analyser = useRef(null);
  const sourceEl = useRef(null);
  const barsRef = useRef([]);
  const rafRef = useRef(0);
  const volume = os.prefs.volume == null ? 80 : os.prefs.volume;
  const muted = Boolean(os.prefs.muted);

  const load = useCallback(async () => {
    const list = await listMedia();
    setItems(list);
    setLoading(false);
    return list;
  }, []);

  useEffect(() => {
    os.setWindowTitle(win.id, 'Lecteur multimédia');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
    const refresh = () => load();
    window.addEventListener('samuel:media-changed', refresh);
    return () => window.removeEventListener('samuel:media-changed', refresh);
  }, [load]);

  /* Spectre réel : le son est branché sur un AnalyserNode, les barres lisent
     les fréquences effectivement jouées (plus d'animation décorative). */
  const ensureAnalyser = useCallback(() => {
    const el = mediaEl.current;
    if (!el || el.tagName !== 'AUDIO') return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx.current) {
      audioCtx.current = new Ctx();
      analyser.current = audioCtx.current.createAnalyser();
      analyser.current.fftSize = 128;
      analyser.current.smoothingTimeConstant = 0.72;
    }
    if (sourceEl.current !== el) {
      try {
        const source = audioCtx.current.createMediaElementSource(el);
        source.connect(analyser.current);
        analyser.current.connect(audioCtx.current.destination);
        sourceEl.current = el;
      } catch {
        /* élément déjà branché à un autre contexte */
      }
    }
    if (audioCtx.current.state === 'suspended') {
      audioCtx.current.resume().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const data = new Uint8Array(64);
    let last = 0;
    const tick = (time) => {
      rafRef.current = requestAnimationFrame(tick);
      if (time - last < 60) return;
      last = time;
      const el = mediaEl.current;
      const playing = el && el.tagName === 'AUDIO' && !el.paused && analyser.current;
      if (playing) {
        analyser.current.getByteFrequencyData(data);
        const usable = Math.floor(data.length * 0.72);
        const step = usable / BAR_COUNT;
        barsRef.current.forEach((bar, i) => {
          if (!bar) return;
          let sum = 0;
          const from = Math.floor(i * step);
          const to = Math.max(from + 1, Math.floor((i + 1) * step));
          for (let k = from; k < to; k++) sum += data[k] || 0;
          const level = Math.round((sum / (to - from) / 255) * 100);
          bar.style.height = Math.max(6, level) + '%';
        });
      } else {
        barsRef.current.forEach((bar) => {
          if (bar) bar.style.height = '6%';
        });
      }
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  useEffect(
    () => () => {
      try {
        if (audioCtx.current) audioCtx.current.close();
      } catch {
        /* contexte déjà fermé */
      }
      audioCtx.current = null;
      analyser.current = null;
      sourceEl.current = null;
    },
    []
  );

  const current = useMemo(
    () => items.find((i) => i.id === currentId) || items[0] || null,
    [items, currentId]
  );

  /* le volume du panneau s'applique vraiment à la lecture en cours */
  useEffect(() => {
    if (!mediaEl.current) return;
    try {
      mediaEl.current.volume = muted ? 0 : Math.min(1, Math.max(0, volume / 100));
    } catch {
      /* élément pas encore prêt */
    }
  }, [volume, muted, current && current.id]);


  useEffect(() => {
    setBroken(false);
  }, [current?.id, attempt]);

  const importFiles = async (files) => {
    if (!files || !files.length) return;
    setBusy(true);
    const { done, errors } = await uploadMediaList(files);
    const list = await load();
    setBusy(false);
    if (done.length) {
      const first = done[0];
      const fresh = list.find((i) => i.id === first.id) || first;
      setCurrentId(fresh.id);
      const folders = [...new Set(done.map((d) => folderLabel(d.folder)))].join(', ');
      os.toast(
        done.length > 1 ? `${done.length} fichiers importés` : 'Fichier importé',
        `${folders} · ${done.map((d) => d.name).join(', ')}`.slice(0, 140),
        'success'
      );
    }
    if (errors.length) {
      os.toast('Import impossible', errors[0].message, 'warning');
    }
  };

  const remove = async (item) => {
    if (!item) return;
    const ok = await deleteMedia(item);
    if (!ok) {
      os.toast('Suppression impossible', 'Le serveur n’a pas répondu.', 'warning');
      return;
    }
    os.toast('Média supprimé', item.name, 'info');
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    if (currentId === item.id) setCurrentId(null);
  };

  const demoName = win.args?.demoName;

  return (
    <div className="media">
      <header className="media-head">
        <span className="media-head-ico">
          <Icon name={current ? KIND_ICON[current.kind] : 'film'} />
        </span>
        <div className="media-head-txt">
          <b>{current ? current.name : 'Lecteur multimédia'}</b>
          <small>
            {current
              ? `${KIND_LABELS[current.kind]} · ${humanMediaSize(current.size)}`
              : 'Images, sons et vidéos de votre session'}
          </small>
        </div>
        <button className="btn btn-sm" onClick={() => inputRef.current?.click()} disabled={busy}>
          <Icon name="upload" /> {busy ? 'Import…' : 'Importer'}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*,audio/*,video/*"
          multiple
          hidden
          onChange={(e) => {
            importFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </header>

      <div className="media-body">
        <div className="media-stage">
          {loading ? (
            <div className="media-empty">
              <span className="media-spinner" />
              <p>{t('Chargement de la médiathèque…')}</p>
            </div>
          ) : !current ? (
            <div className="media-empty">
              <span className="media-empty-ico"><Icon name="film" /></span>
              <h3>{demoName ? `« ${demoName} » est un exemple` : 'Aucun média pour le moment'}</h3>
              <p>
                Importez une vidéo, un son ou une image : le fichier est rangé automatiquement
                dans <b>Vidéos</b>, <b>Musique</b> ou <b>Images</b>.
              </p>
              <button className="btn btn-primary" onClick={() => inputRef.current?.click()}>
                <Icon name="upload" /> Importer un média
              </button>
            </div>
          ) : current.kind === 'video' ? (
            <video
              key={current.id + ':' + attempt}
              className="media-video"
              ref={mediaEl}
              src={current.url}
              controls
              autoPlay
              playsInline
              onLoadedData={() => setBroken(false)}
              onError={() => setBroken(true)}
            />
          ) : current.kind === 'audio' ? (
            <div className="media-audio">
              <div className="media-cover">
                <Icon name="music" />
                <span className="media-bars" aria-hidden="true">
                  {Array.from({ length: BAR_COUNT }, (_, i) => (
                    <i key={i} ref={(el) => { barsRef.current[i] = el; }} />
                  ))}
                </span>
              </div>
              <div className="media-audio-meta">
                <b>{current.name}</b>
                <small>{humanMediaSize(current.size)} · {current.mime || 'audio'}</small>
              </div>
              <audio
                key={current.id + ':' + attempt}
                ref={mediaEl}
                src={current.url}
                controls
                autoPlay
                onPlay={ensureAnalyser}
                onLoadedData={() => {
                  setBroken(false);
                  ensureAnalyser();
                }}
                onError={() => setBroken(true)}
              />
            </div>
          ) : (
            <img
              key={current.id + ':' + attempt}
              className="media-image"
              src={current.url}
              alt={current.name}
              onLoad={() => setBroken(false)}
              onError={() => setBroken(true)}
            />
          )}

          {broken && (
            <div className="media-broken">
              <Icon name="warning" />
              <div className="media-broken-txt">
                <b>{t('Lecture impossible dans ce navigateur')}</b>
                <span>
                  {current?.local
                    ? 'Le fichier importé pour cette session n’est plus accessible — réimportez-le.'
                    : 'Le format ou le codec n’est pas pris en charge. Essayez MP4 (H.264), WebM, MP3, OGG ou WAV.'}
                </span>
                <button className="btn btn-sm btn-ghost" onClick={() => setAttempt((a) => a + 1)}>
                  <Icon name="refresh" /> Réessayer
                </button>
              </div>
            </div>
          )}

          {busy && (
            <div className="media-busy">
              <span className="media-spinner" />
              <span>{t('Import en cours…')}</span>
            </div>
          )}
        </div>

        <aside className="media-playlist">
          <div className="media-playlist-head">
            <span>Médiathèque</span>
            <small>{items.length}</small>
          </div>
          {items.length === 0 ? (
            <p className="media-playlist-empty">{t('Vos imports apparaîtront ici.')}</p>
          ) : (
            <ul>
              {items.map((item) => (
                <li key={item.id} className={'media-item' + (current && current.id === item.id ? ' active' : '')}>
                  <button className="media-item-main" onClick={() => setCurrentId(item.id)} title={item.name}>
                    <span className={'media-item-ico k-' + item.kind}><Icon name={KIND_ICON[item.kind]} /></span>
                    <span className="media-item-txt">
                      <b>{item.name}</b>
                      <small>
                        {KIND_LABELS[item.kind]} · {humanMediaSize(item.size)}
                        {item.local ? ' · session' : ''}
                      </small>
                    </span>
                  </button>
                  <button className="media-item-del" onClick={() => remove(item)} title="Supprimer">
                    <Icon name="trash" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>

      <footer className="media-foot">
        <span>Import automatique : images → {FOLDER_LABELS.image}</span>
        <span>audio → {FOLDER_LABELS.audio}</span>
        <span>vidéos → {FOLDER_LABELS.video}</span>
      </footer>
    </div>
  );
}
