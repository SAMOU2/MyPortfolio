import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { themes, wallpapers } from '../os/data.js';
import { bytes, useSystemInfo } from '../os/sysinfo.js';

const DEFAULT_WALLPAPER = 'parrot75';
import { deleteMedia, uploadMedia } from '../os/media.js';
import { LANGUAGES, useLang } from '../os/i18n.js';
import { GENIE_RANGE } from '../os/genie.js';

const SECTIONS = [
  { id: 'appearance', label: 'Apparence', icon: 'palette' },
  { id: 'wallpaper', label: 'Fond d’écran', icon: 'image' },
  { id: 'desktop', label: 'Bureau', icon: 'monitor' },
  { id: 'animations', label: 'Animations', icon: 'play' },
  { id: 'language', label: 'Langue', icon: 'globe' },
  { id: 'about', label: 'À propos', icon: 'info' }
];

function Toggle({ on, onClick }) {
  return (
    <button
      className="switch-row"
      onClick={onClick}
      aria-pressed={on}
      type="button"
    >
      <span className={'switch' + (on ? ' on' : '')}><i /></span>
    </button>
  );
}

export default function Settings({ win }) {
  const os = useOS();
  const { data: host } = useSystemInfo();
  const { lang, setLang, t } = useLang();
  const { prefs, setPrefs, resetPrefs } = os;
  const [section, setSection] = useState((win && win.args && win.args.section) || 'appearance');
  const [importingWall, setImportingWall] = useState(false);
  const wallInput = useRef(null);

  useEffect(() => {
    os.setWindowTitle(win.id, 'Paramètres');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);

  /* animation « génie » : durée bornée comme dans le module d'origine */
  const genieMs = Math.max(
    GENIE_RANGE.min,
    Math.min(GENIE_RANGE.max, Number(prefs.genieMs) || GENIE_RANGE.default)
  );
  const genieDir = prefs.genieDir || 'up';

  const customWalls = prefs.customWalls || [];
  const hiddenWalls = Array.isArray(prefs.hiddenWalls) ? prefs.hiddenWalls : [];
  const allWalls = [...wallpapers, ...customWalls].filter((w) => !hiddenWalls.includes(w.id));
  const activeWall = allWalls.find((w) => w.id === prefs.wallpaper) || allWalls[0] || null;
  /* le fond quitté en dernier, s'il existe encore : un clic pour y revenir */
  const prevWall =
    prefs.prevWallpaper && prefs.prevWallpaper !== (activeWall && activeWall.id)
      ? allWalls.find((w) => w.id === prefs.prevWallpaper) || null
      : null;

  const importWallpaper = async (files) => {
    const file = files && files[0];
    if (!file) return;
    if (!/^(image|video)\//.test(file.type || '')) {
      os.toast('Import impossible', 'Choisissez une image ou une vidéo (PNG, JPEG, WebP, MP4, WebM…).', 'warning');
      return;
    }
    setImportingWall(true);
    try {
      const item = await uploadMedia(file);
      const entry = {
        id: 'wall-' + item.id,
        name: item.name.replace(/\.[^.]+$/, ''),
        thumb: item.url,
        css: `url('${item.url}') center / cover no-repeat, #050308`,
        video: item.kind === 'video' ? item.url : null,
        custom: true,
        media: item
      };
      setPrefs({ customWalls: [...customWalls, entry], wallpaper: entry.id });
      os.toast(
        'Fond d’écran importé',
        item.local
          ? 'Conservé pour cette session seulement (service indisponible).'
          : `${item.name} · enregistré dans Images`,
        'success'
      );
    } catch (err) {
      os.toast('Import impossible', err.message, 'warning');
    }
    setImportingWall(false);
  };

  const removeWallpaper = async (w) => {
    if (w.media) await deleteMedia(w.media);
    const nextCustom = w.custom ? customWalls.filter((x) => x.id !== w.id) : customWalls;
    const nextHidden = w.custom ? hiddenWalls : [...hiddenWalls, w.id];
    const remaining = [...wallpapers, ...nextCustom].filter((x) => !nextHidden.includes(x.id));
    setPrefs({
      customWalls: nextCustom,
      hiddenWalls: nextHidden,
      ...(prefs.wallpaper === w.id ? { wallpaper: (remaining[0] || { id: DEFAULT_WALLPAPER }).id } : {})
    });
    os.toast(
      'Fond d’écran supprimé',
      w.custom ? `${w.name} · fichier retiré des médias` : `${w.name} · retiré de la galerie`,
      'trash'
    );
  };

  const restoreWallpapers = () => {
    setPrefs({ hiddenWalls: [] });
    os.toast('Fonds restaurés', 'Tous les fonds intégrés sont de nouveau proposés.', 'refresh');
  };

  return (
    <div className="set">
      <aside className="set-side">
        <div className="set-side-title">{t('Paramètres')}</div>
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            className={'set-nav' + (section === s.id ? ' active' : '')}
            onClick={() => setSection(s.id)}
          >
            <Icon name={s.icon} />
            {t(s.label)}
          </button>
        ))}
      </aside>

      <div className="set-main">
        {section === 'appearance' && (
          <>
            <header className="set-head">
              <h2>{t('Thème global')}</h2>
              <p>{t('Choisissez l’apparence du bureau. Le thème s’applique immédiatement.')}</p>
            </header>
            <div className="theme-grid">
              {themes.map((t) => (
                <button
                  key={t.id}
                  className={'theme-card' + (prefs.theme === t.id ? ' active' : '')}
                  onClick={() => setPrefs({ theme: t.id })}
                >
                  <span className="theme-prev" style={{ background: t.bg }}>
                    <span className="tp-bar" style={{ background: t.accent }} />
                    <span className="tp-win" style={{ borderColor: t.accent + 'aa' }}>
                      <span className="tp-side" style={{ background: t.accent + '2e' }} />
                      <span className="tp-body">
                        <i style={{ background: t.accent }} />
                        <i style={{ background: t.accent2 }} />
                        <i style={{ background: t.accent + '66' }} />
                      </span>
                    </span>
                    <span className="tp-dock" style={{ background: t.accent + '44' }} />
                  </span>
                  <span className="theme-meta">
                    <b>{t.name}</b>
                    <small>{t.desc}</small>
                  </span>
                  {prefs.theme === t.id && (
                    <span className="theme-check"><Icon name="check" /></span>
                  )}
                </button>
              ))}
            </div>
            <div className="set-block">
              <h3>{t('Couleurs d’accent')}</h3>
              <div className="set-row">
                <span className="set-key">{t('Accent principal')}</span>
                <span className="swatch" style={{ background: 'var(--accent)' }} />
                <span className="set-val">var(--accent)</span>
              </div>
              <div className="set-row">
                <span className="set-key">{t('Accent secondaire')}</span>
                <span className="swatch" style={{ background: 'var(--accent-2)' }} />
                <span className="set-val">var(--accent-2)</span>
              </div>
            </div>
          </>
        )}

        {section === 'wallpaper' && (
          <>
            <header className="set-head">
              <h2>{t('Fond d’écran')}</h2>
              <p>{t('Sélectionnez un fond pour le bureau, ou importez votre propre image.')}</p>
            </header>

            <div className="wp-actions">
              <button
                className="btn btn-sm"
                onClick={() => wallInput.current?.click()}
                disabled={importingWall}
              >
                <Icon name="upload" /> {importingWall ? 'Import…' : 'Importer un fond'}
              </button>
              <input
                ref={wallInput}
                type="file"
                accept="image/*,video/*"
                hidden
                onChange={(e) => {
                  importWallpaper(e.target.files);
                  e.target.value = '';
                }}
              />
              <span className="wp-actions-hint">{t('Image ou vidéo (MP4, WebM) — votre fond est conservé et rangé dans vos médias.')}</span>
            </div>

            {prevWall && (
              <div className="wp-undo">
                <button
                  className="btn btn-sm"
                  onClick={() => setPrefs({ wallpaper: prevWall.id })}
                  title={'Remettre « ' + prevWall.name + ' » sur le bureau'}
                >
                  <Icon name="refresh" /> Revenir au fond précédent · {prevWall.name}
                </button>
                <span className="wp-actions-hint">{t('Un fond importé s’applique tout de suite ; ce bouton remet celui d’avant.')}</span>
              </div>
            )}

            <div className="wp-grid">
              {allWalls.map((w) => (
                <div
                  key={w.id}
                  className={
                    'wp-card wp-item' +
                    (w.custom ? ' wp-custom' : '') +
                    (activeWall && activeWall.id === w.id ? ' active' : '')
                  }
                  role="button"
                  tabIndex={0}
                  title={w.name}
                  onClick={() => setPrefs({ wallpaper: w.id })}
                  onKeyDown={(e) => e.key === 'Enter' && setPrefs({ wallpaper: w.id })}
                >
                  {w.video ? (
                    <span className="wp-prev">
                      <video src={w.video} muted loop autoPlay playsInline preload="metadata" />
                    </span>
                  ) : (
                    <span className="wp-prev" style={{ background: w.css, backgroundSize: 'cover' }} />
                  )}
                  <span className="wp-name">{w.name}</span>
                  <button
                    className="wp-del"
                    title={'Supprimer « ' + w.name + ' »'}
                    aria-label={'Supprimer ' + w.name}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeWallpaper(w);
                    }}
                  >
                    <Icon name="trash" />
                  </button>
                  {activeWall && activeWall.id === w.id && (
                    <span className="theme-check"><Icon name="check" /></span>
                  )}
                </div>
              ))}
              {!allWalls.length && (
                <p className="muted wp-empty">{t('Plus aucun fond d’écran. Importez une image ou restaurez les fonds intégrés.')}</p>
              )}
            </div>

            {hiddenWalls.length > 0 && (
              <div className="wp-restore">
                <span className="muted">
                  {hiddenWalls.length} fond{hiddenWalls.length > 1 ? 's' : ''} intégré
                  {hiddenWalls.length > 1 ? 's' : ''} masqué{hiddenWalls.length > 1 ? 's' : ''}.
                </span>
                <button className="btn btn-sm btn-ghost" onClick={restoreWallpapers}>
                  <Icon name="refresh" />{t('Restaurer les fonds supprimés')}</button>
              </div>
            )}

            <div className="set-block">
              <h3>{t('Couleurs d’accent')}</h3>
              <div className="set-row">
                <span className="set-key">{t('Accent principal')}</span>
                <span className="swatch" style={{ background: 'var(--accent)' }} />
                <span className="set-val">var(--accent)</span>
              </div>
              <div className="set-row">
                <span className="set-key">{t('Accent secondaire')}</span>
                <span className="swatch" style={{ background: 'var(--accent-2)' }} />
                <span className="set-val">var(--accent-2)</span>
              </div>
            </div>
          </>
        )}


        {section === 'desktop' && (
          <>
            <header className="set-head">
              <h2>Bureau</h2>
              <p>{t('Comportement de la session.')}</p>
            </header>
            <div className="set-block">
              <div className="set-row toggle">
                <span>
                  <b>{t('Icônes du bureau')}</b>
                  <small>{t('Afficher les raccourcis sur le fond d’écran')}</small>
                </span>
                <Toggle on={prefs.showIcons} onClick={() => setPrefs({ showIcons: !prefs.showIcons })} />
              </div>
              <div className="set-row toggle">
                <span>
                  <b>{t('Animations')}</b>
                  <small>{t('Transitions des fenêtres et effets visuels')}</small>
                </span>
                <Toggle on={prefs.animations} onClick={() => setPrefs({ animations: !prefs.animations })} />
              </div>
              <div className="set-row toggle">
                <span>
                  <b>{t('Effet de flou')}</b>
                  <small>{t('Transparence floutée des panneaux et fenêtres')}</small>
                </span>
                <Toggle on={prefs.blur} onClick={() => setPrefs({ blur: !prefs.blur })} />
              </div>
              <div className="set-row toggle">
                <span>
                  <b>{t('Horloge 24 heures')}</b>
                  <small>{t('Format de l’heure dans la barre supérieure')}</small>
                </span>
                <Toggle on={prefs.clock24} onClick={() => setPrefs({ clock24: !prefs.clock24 })} />
              </div>
            </div>
            <div className="set-block">
              <h3>Réinitialisation</h3>
              <p className="muted">{t('Restaure tous les réglages par défaut de la session.')}</p>
              <button
                className="btn btn-ghost"
                onClick={() => {
                  resetPrefs();
                  os.toast('Paramètres réinitialisés', 'Les réglages d’origine sont restaurés.', 'refresh');
                }}
              >
                <Icon name="refresh" />{t('Tout réinitialiser')}</button>
            </div>
          </>
        )}

        {section === 'animations' && (
          <>
            <header className="set-head">
              <h2>{t('Animations')}</h2>
              <p>
                {t('Réduction animée : la fenêtre entière rétrécit vers son bouton de la barre inférieure, avec un léger fondu, puis revient en place à la restauration.')}
              </p>
            </header>
            <div className="set-block">
              <h3>{t('Réduction et restauration')}</h3>
              <div className="set-row toggle">
                <span>
                  <b>{t('Réduction animée')}</b>
                  <small>
                    {t('Réduire une fenêtre la fait rétrécir vers son bouton de la barre inférieure, sans jamais la découper ; la restaurer rejoue l’inverse.')}
                  </small>
                </span>
                <Toggle
                  on={prefs.genie !== false}
                  onClick={() => setPrefs({ genie: prefs.genie === false })}
                />
              </div>
              <div className="set-row toggle">
                <span>
                  <b>{t('Durée')}</b>
                  <small>{t('Temps de la réduction et de la restauration.')}</small>
                </span>
                <span className="set-range">
                  <input
                    type="range"
                    min={GENIE_RANGE.min}
                    max={GENIE_RANGE.max}
                    step={GENIE_RANGE.step}
                    value={genieMs}
                    disabled={prefs.genie === false}
                    aria-label={t('Durée')}
                    onChange={(e) => setPrefs({ genieMs: Number(e.target.value) })}
                  />
                  <em>{genieMs} ms</em>
                </span>
              </div>
            </div>
            <div className="set-block">
              <h3>{t('Fermeture')}</h3>
              <div className="set-row toggle">
                <span>
                  <b>{t('Fermeture animée')}</b>
                  <small>{t('La fenêtre s’effondre vers un bord de l’écran quand on la ferme.')}</small>
                </span>
                <Toggle
                  on={prefs.genieClose !== false}
                  onClick={() => setPrefs({ genieClose: prefs.genieClose === false })}
                />
              </div>
              <div className="set-row toggle">
                <span>
                  <b>{t('Direction de fermeture')}</b>
                  <small>{t('Bord vers lequel la fenêtre s’effondre.')}</small>
                </span>
                <select
                  className="set-select"
                  value={genieDir}
                  disabled={prefs.genieClose === false}
                  aria-label={t('Direction de fermeture')}
                  onChange={(e) => setPrefs({ genieDir: e.target.value })}
                >
                  <option value="up">{t('Haut')}</option>
                  <option value="down">{t('Bas')}</option>
                  <option value="left">{t('Gauche')}</option>
                  <option value="right">{t('Droite')}</option>
                </select>
              </div>
            </div>
            <div className="set-block">
              <h3>{t('Mouvement réduit')}</h3>
              <p className="muted set-note">
                {t('Si le système demande moins de mouvement (prefers-reduced-motion), ou si les animations sont coupées dans « Bureau », les fenêtres se réduisent instantanément.')}
              </p>
            </div>
          </>
        )}

        {section === 'language' && (
          <>
            <header className="set-head">
              <h2>{t('Langue de l’interface')}</h2>
              <p>
                {t('Choisissez la langue de tout le bureau : menus, applications et messages.')}
              </p>
            </header>
            <div className="lang-grid">
              {LANGUAGES.map((l) => (
                <button
                  key={l.id}
                  className={'lang-card' + (lang === l.id ? ' active' : '')}
                  onClick={() => {
                    setLang(l.id);
                    os.toast(
                      l.id === 'en' ? 'Language: English' : 'Langue : français',
                      l.id === 'en'
                        ? 'The whole desktop is now in English.'
                        : 'Tout le bureau est de nouveau en français.',
                      'success'
                    );
                  }}
                  aria-pressed={lang === l.id}
                >
                  <span className="lang-flag">{l.flag}</span>
                  <b>{l.id === 'fr' ? 'Français' : 'English'}</b>
                  <small>{l.id === 'fr' ? 'Langue d’origine' : 'Interface en anglais'}</small>
                </button>
              ))}
            </div>
          </>
        )}

        {section === 'about' && (
          <>
            <header className="set-head">
              <h2>{t('À propos')}</h2>
              <p>{t('Informations sur la session et sur ce portfolio.')}</p>
            </header>
            <div className="set-block">
              <dl className="sys-info">
                <div><dt>Distribution</dt><dd>{host ? host.host.distro : '—'}</dd></div>
                <div><dt>{t('Noyau')}</dt><dd>{host ? `${host.host.kernel} · ${host.host.arch}` : '—'}</dd></div>
                <div><dt>{t('Hôte')}</dt><dd>{host ? `${host.host.user}@${host.host.hostname}` : '—'}</dd></div>
                <div><dt>Shell</dt><dd>{host ? host.host.shell : '—'}</dd></div>
                <div><dt>{t('Processeur')}</dt><dd>{host ? `${host.cpu.model} (${host.cpu.cores})` : '—'}</dd></div>
                <div><dt>Mémoire</dt><dd>{host ? `${bytes(host.memory.used)} / ${bytes(host.memory.total)}` : '—'}</dd></div>
                <div><dt>Disque</dt><dd>{host ? `${bytes(host.disk.used)} / ${bytes(host.disk.total)}` : '—'}</dd></div>
              </dl>
            </div>
            <div className="set-block">
              <button className="btn btn-primary" onClick={() => os.openApp('about')}>
                <Icon name="info" />{t('Ouvrir « À propos de Samou Megharba »')}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
