import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { profile } from '../os/data.js';
import { useLang } from '../os/i18n.js';

/* ==========================================================================
   Navigateur — un navigateur, rien d'autre.
   • Une adresse s'ouvre dans un véritable onglet ; une recherche affiche ses
     résultats ici même, dans la fenêtre (aucun onglet ouvert).
   • Seul le clic sur un résultat ouvre la page réelle : les sites interdisent
     l'affichage dans un cadre (iframe).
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
  /* { q, loading, error, results } — la recherche vit dans la fenêtre */
  const [search, setSearch] = useState(null);
  const inputRef = useRef(null);
  const reqRef = useRef(0);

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

  /* recherche réelle : le serveur interroge DuckDuckGo, l'interface affiche
     les résultats — rien ne s'ouvre à côté */
  const runSearch = async (q) => {
    const token = reqRef.current + 1;
    reqRef.current = token;
    setSearch({ q, loading: true, error: null, results: [], source: null });
    try {
      const res = await fetch('/api/search?q=' + encodeURIComponent(q));
      const data = await res.json().catch(() => ({}));
      if (reqRef.current !== token) return;
      if (!data || !data.ok) {
        const err = new Error((data && data.error) || 'Moteur de recherche injoignable.');
        err.detail = (data && data.detail) || '';
        throw err;
      }
      setSearch({
        q,
        loading: false,
        error: null,
        source: data.source || 'DuckDuckGo',
        results: Array.isArray(data.results) ? data.results : []
      });
    } catch (err) {
      if (reqRef.current !== token) return;
      setSearch({
        q,
        loading: false,
        error: err.message || 'Moteur de recherche injoignable.',
        detail: err.detail || '',
        results: []
      });
    }
  };

  const go = (raw) => {
    const v = String(raw || '').trim();
    if (!v) return;
    if (looksLikeUrl(v)) {
      os.openExternal(toUrl(v));
      setValue('');
      return;
    }
    setValue(v);
    runSearch(v);
  };

  return (
    <div className="bw">
      <div className="bw-inner">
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
            onKeyDown={(e) => {
              if (e.key === 'Escape') setSearch(null);
            }}
          />
          <button type="submit" className="bw-go" disabled={!value.trim()}>
            {looksLikeUrl(value) ? t('Ouvrir') : t('Rechercher')}
          </button>
        </form>

        {search ? (
          <section className="bw-results" aria-live="polite">
            <header className="bw-results-head">
              <span className="bw-results-count">
                {search.loading
                  ? t('Recherche de « {q} »…', { q: search.q })
                  : t('{n} résultats pour « {q} »', {
                      n: search.results.length,
                      q: search.q
                    })}
                {!search.loading && !search.error && search.source && (
                  <span className="bw-results-src"> · {t('via {s}', { s: search.source })}</span>
                )}
              </span>
              <button className="bw-results-close" onClick={() => setSearch(null)}>
                <Icon name="back" /> {t('Raccourcis')}
              </button>
            </header>

            {search.error && (
              <div className="bw-results-error">
                <p>
                  {t(search.error)}{' '}
                  <button onClick={() => runSearch(search.q)}>{t('Réessayer')}</button>
                </p>
                {search.detail && <p className="bw-results-detail">{search.detail}</p>}
              </div>
            )}

            {search.loading && <div className="bw-loader" aria-hidden="true" />}

            {!search.loading && !search.error && (
              <ul className="bw-list">
                {search.results.map((r) => (
                  <li key={r.url}>
                    <button
                      className="bw-result"
                      onClick={() => os.openExternal(r.url)}
                      title={r.url}
                    >
                      <span className="bw-result-host">{r.host}</span>
                      <span className="bw-result-title">{r.title}</span>
                      {r.snippet && <span className="bw-result-snippet">{r.snippet}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {!search.loading && !search.error && !search.results.length && (
              <p className="bw-results-empty">{t('Aucun résultat pour « {q} ».', { q: search.q })}</p>
            )}

            <p className="bw-results-foot">
              {t('Résultats affichés ici, sans ouvrir d’onglet — un clic ouvre la page réelle.')}
            </p>
          </section>
        ) : (
          <div className="bw-shortcuts">
            {shortcuts.map((s) => (
              <button key={s.label} className="bw-card" onClick={s.run} title={s.hint}>
                <span className="bw-ico"><Icon name={s.icon} /></span>
                <b>{s.label}</b>
                <small>{s.hint}</small>
              </button>
            ))}
          </div>
        )}

      </div>
    </div>
  );
}
