import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { profile } from '../os/data.js';
import { useLang } from '../os/i18n.js';

/* ==========================================================================
   Navigateur — un navigateur, rien d'autre.
   • Un champ d'adresse / de recherche, et des raccourcis vers les vraies pages.
   • Les sites réels ne peuvent pas être affichés dans un cadre (les sites
     interdisent l'iframe) : chaque page s'ouvre dans un véritable onglet.
   ========================================================================== */

const clean = (v) => String(v || '').replace(/^https?:\/\//i, '').replace(/\/+$/, '');
const SITE = 'https://' + clean(profile.website || profile.domain || 'samoumegharba.com');

/* une saisie est une adresse si elle a un domaine et aucun espace */
const looksLikeUrl = (v) => {
  const s = String(v || '').trim();
  if (!s || /\s/.test(s)) return false;
  if (/^https?:\/\//i.test(s)) return true;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(s);
};

const toUrl = (v) => {
  const s = String(v || '').trim();
  if (/^https?:\/\//i.test(s)) return s;
  if (looksLikeUrl(s)) return 'https://' + s;
  return 'https://duckduckgo.com/?q=' + encodeURIComponent(s);
};

export default function Browser({ win }) {
  const os = useOS();
  const { t } = useLang();
  const [value, setValue] = useState('');
  const inputRef = useRef(null);

  const shortcuts = [
    { label: 'Portfolio', hint: clean(SITE), icon: 'globe', run: () => os.openExternal(SITE) },
    {
      label: 'GitHub',
      hint: '@' + (profile.githubUser || 'samou2'),
      icon: 'github',
      run: () => os.openExternal(profile.github)
    },
    {
      label: 'LinkedIn',
      hint: 'samou megharba',
      icon: 'linkedin',
      run: () => os.openExternal(profile.linkedin)
    },
    { label: 'DuckDuckGo', hint: 'recherche', icon: 'search', run: () => os.openExternal('https://duckduckgo.com') },
    {
      label: 'CV (PDF)',
      hint: 'Megharba Samou',
      icon: 'pdf',
      run: () => os.openExternal('/assets/CV_Megharba_Samou.pdf')
    }
  ];

  /* le champ est prêt à la frappe dès l'ouverture */
  useEffect(() => {
    const t = setTimeout(() => inputRef.current && inputRef.current.focus(), 60);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    os.setWindowTitle(win.id, 'Navigateur');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ouverture demandée depuis le bureau : un lien, ou un projet (son site) */
  useEffect(() => {
    const args = win.args || {};
    if (args.remote) os.openExternal(args.remote);
    else if (args.project) {
      const p = os.projects.find((x) => x.id === args.project);
      const url = p && p.links ? p.links.site || p.links.repo : null;
      if (url) os.openExternal(url);
      else os.openApp('projects', { project: args.project });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [win.args]);

  const go = (raw) => {
    const v = String(raw || '').trim();
    if (!v) return;
    os.openExternal(toUrl(v));
    setValue('');
  };

  return (
    <div className="bw">
      <div className="bw-inner">
        <h1 className="bw-title">
          <Icon name="globe" /> {t('Navigateur')}
        </h1>

        <form
          className="bw-form"
          onSubmit={(e) => {
            e.preventDefault();
            go(value);
          }}
        >
          <Icon name="search" />
          <input
            ref={inputRef}
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={t('Rechercher sur le Web ou saisir une adresse…')}
            aria-label={t('Adresse ou recherche web')}
            autoComplete="off"
            spellCheck="false"
            enterKeyHint="go"
          />
          <button type="submit" className="bw-go" disabled={!value.trim()}>
            {t('Ouvrir')}
          </button>
        </form>

        <div className="bw-shortcuts">
          {shortcuts.map((s) => (
            <button key={s.label} className="bw-card" onClick={s.run} title={s.hint}>
              <span className="bw-ico"><Icon name={s.icon} /></span>
              <b>{s.label}</b>
              <small>{s.hint}</small>
            </button>
          ))}
        </div>

        <p className="bw-note">
          {t(
            'Les pages s’ouvrent dans un véritable onglet du navigateur : les sites réels refusent l’affichage dans un cadre. Rien n’est simulé ici — adresses et recherches sont réelles.'
          )}
        </p>
      </div>
    </div>
  );
}
