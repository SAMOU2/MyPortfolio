import React, { useEffect, useMemo, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { useLang } from '../os/i18n.js';
import { categories } from '../os/data.js';
import {
  CERT_ACCEPT,
  deleteCertification,
  formatDate,
  formatSize,
  listCertifications,
  uploadCertification
} from '../os/certifications.js';

/* icône attribuée à un projet ajouté, selon sa catégorie */
const ICON_BY_CAT = {
  dev: 'code',
  cyber: 'shield',
  ai: 'bot',
  data: 'chart',
  compiler: 'code',
  blockchain: 'lock'
};

const EMPTY_FORM = {
  name: '',
  cat: 'dev',
  stack: '',
  desc: '',
  long: '',
  features: '',
  site: '',
  repo: ''
};

export default function Projects({ win }) {
  const os = useOS();
  const { t } = useLang();
  /* collection complète : projets du dépôt + projets ajoutés (persistés) */
  const projects = os.projects;
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [form, setForm] = useState(null);
  /* certificats enregistrés sur le serveur (ils restent d'une visite à l'autre) */
  const [certs, setCerts] = useState([]);
  const [certState, setCertState] = useState('loading'); // loading | ready | error
  const [certError, setCertError] = useState('');
  const [certBusy, setCertBusy] = useState(false);
  const [viewing, setViewing] = useState(null);

  useEffect(() => {
    os.setWindowTitle(win.id, `Projets — ${projects.length} éléments`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects.length]);

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const submitProject = (e) => {
    e.preventDefault();
    if (!form) return;
    const name = form.name.trim();
    const desc = form.desc.trim();
    if (!name || !desc) {
      os.toast('Champs manquants', 'Un nom et une description sont nécessaires.', 'warning');
      return;
    }
    const cat = form.cat || 'dev';
    const catLabel = (categories.find((c) => c.id === cat) || {}).label || 'Développement';
    const project = {
      id: 'p' + Date.now(),
      custom: true,
      name,
      short: name.length > 18 ? name.slice(0, 17) + '…' : name,
      cat,
      catLabel,
      icon: ICON_BY_CAT[cat] || 'code',
      stack: form.stack.split(',').map((x) => x.trim()).filter(Boolean),
      desc,
      long: form.long.trim() || desc,
      features: form.features.split('\n').map((x) => x.trim()).filter(Boolean),
      links: { site: form.site.trim() || null, repo: form.repo.trim() || null }
    };
    os.addProject(project);
    os.toast('Projet ajouté', `${name} rejoint la collection.`, 'projects');
    setForm(null);
    setFilter('all');
    setQuery('');
  };

  const removeCustom = (p) => {
    os.removeProject(p.id);
    os.toast('Projet retiré', `${p.name} a été supprimé de la collection.`, 'trash');
  };

  useEffect(() => {
    let alive = true;
    listCertifications()
      .then((data) => {
        if (!alive) return;
        setCerts(data.items);
        setCertState('ready');
        setCertError('');
      })
      .catch((err) => {
        if (!alive) return;
        setCertState('error');
        setCertError(err.message || 'Certificats illisibles.');
      });
    return () => {
      alive = false;
    };
  }, []);

  /* Échap ferme l'aperçu du certificat */
  useEffect(() => {
    if (!viewing) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setViewing(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewing]);

  const importCerts = async (files) => {
    const list = Array.from(files || []);
    if (!list.length) return;
    setCertBusy(true);
    const added = [];
    const failed = [];
    for (const file of list) {
      try {
        added.push(await uploadCertification(file));
      } catch (err) {
        failed.push(`${file.name} — ${err.message}`);
      }
    }
    if (added.length) {
      setCerts((prev) => [...added, ...prev]);
      setCertState('ready');
      setCertError('');
      os.toast(
        t('Certificat enregistré'),
        t('{n} fichier écrit sur le serveur.', { n: added.length }),
        'check'
      );
    }
    if (failed.length) {
      os.toast(t('Import impossible'), failed[0], 'warning');
    }
    setCertBusy(false);
  };

  const removeCert = async (cert) => {
    if (!window.confirm(t('Supprimer « {t} » ? Le fichier sera effacé du serveur.', { t: cert.title }))) return;
    try {
      await deleteCertification(cert);
      setCerts((prev) => prev.filter((c) => c.id !== cert.id));
      os.toast(t('Certificat supprimé'), t('{t} a été effacé du serveur.', { t: cert.title }), 'trash');
    } catch (err) {
      os.toast(t('Suppression impossible'), err.message, 'warning');
    }
  };

  const list = useMemo(() => {
    return projects.filter((p) => {
      const okCat = filter === 'all' || p.cat === filter;
      const q = query.trim().toLowerCase();
      const okQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.stack.join(' ').toLowerCase().includes(q) ||
        p.desc.toLowerCase().includes(q);
      return okCat && okQuery;
    });
  }, [projects, filter, query]);

  return (
    <div className="pj">
      <header className="pj-head">
        <div>
          <h2>Logiciels &amp; projets majeurs</h2>
          <p className="muted">
            {projects.length} projets · Java, C, Python, PHP, Solidity · 2023 — 2026
          </p>
        </div>
        <div className="pj-head-actions">
          <label className="pj-search">
            <Icon name="search" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('Rechercher un projet…')}
              aria-label={t('Rechercher un projet')}
            />
          </label>
          <button
            className="btn btn-sm btn-primary pj-new"
            onClick={() => setForm({ ...EMPTY_FORM })}
            title="Ajouter un projet à la collection"
          >
            <Icon name="plus" /> Nouveau projet
          </button>
        </div>
      </header>

      <div className="pj-filters">
        {categories.map((c) => (
          <button
            key={c.id}
            className={'chip' + (filter === c.id ? ' active' : '')}
            onClick={() => setFilter(c.id)}
          >
            {c.label}
          </button>
        ))}
        <span className="pj-count">{list.length} résultat{list.length > 1 ? 's' : ''}</span>
      </div>

      <div className="pj-grid">
        {list.map((p) => (
          <article className={'pj-card' + (p.custom ? ' custom' : '')} key={p.id}>
            <div className="pj-top">
              <span className="pj-ico"><Icon name={p.icon} /></span>
              <div className="pj-titles">
                <span className="pj-cat">{p.catLabel}</span>
                <h3>{p.name}</h3>
              </div>
              {p.version && <span className="pj-version">{p.version}</span>}
            </div>

            <p className="pj-desc">{p.desc}</p>

            <div className="pj-stack">
              {p.stack.map((s) => (
                <span className="tag" key={s}>{s}</span>
              ))}
            </div>

            {p.progress != null && (
              <div className="pj-progress" title={p.progress + ' %'}>
                <span className="pj-bar"><i style={{ width: p.progress + '%' }} /></span>
                <b>{p.progress} %</b>
              </div>
            )}

            <div className="pj-actions">
              {p.links.site && (
                <button className="btn btn-sm btn-ghost" onClick={() => os.openExternal(p.links.site)}>
                  <Icon name="external" /> Site
                </button>
              )}
              {p.links.repo && (
                <button className="btn btn-sm btn-ghost" onClick={() => os.openExternal(p.links.repo)}>
                  <Icon name="github" /> GitHub
                </button>
              )}
              {p.custom && (
                <button
                  className="btn btn-sm btn-ghost pj-remove"
                  onClick={() => removeCustom(p)}
                  title="Retirer ce projet de la collection"
                >
                  <Icon name="trash" /> Retirer
                </button>
              )}
            </div>

            <details className="pj-more">
              <summary>Détails &amp; journal</summary>
              <p>{p.long}</p>
              <ul>
                {p.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              {p.feed && p.feed.length > 0 && (
                <div className="pj-feed">
                  {p.feed.map(([time, label]) => (
                    <div key={time + label} className="pj-feed-item">
                      <span>{time}</span>
                      {label}
                    </div>
                  ))}
                </div>
              )}
            </details>
          </article>
        ))}
        {list.length === 0 && (
          <div className="pj-empty">
            <Icon name="search" />
            <p>Aucun projet ne correspond à cette recherche.</p>
          </div>
        )}
      </div>

      <section className="cert" aria-labelledby="cert-title">
        <header className="cert-head">
          <div>
            <h2 id="cert-title">{t('Certifications')}</h2>
            <p className="muted">
              {certState === 'loading'
                ? t('Lecture des certificats enregistrés…')
                : certError
                  ? t('Certificats indisponibles : {e}', { e: certError })
                  : t(
                      certs.length > 1
                        ? '{n} certificats enregistrés sur le serveur — conservés d’une visite à l’autre.'
                        : '{n} certificat enregistré sur le serveur — conservé d’une visite à l’autre.',
                      { n: certs.length }
                    )}
            </p>
          </div>
          <label className={'btn btn-sm btn-primary cert-add' + (certBusy ? ' busy' : '')}>
            <Icon name="upload" /> {certBusy ? t('Import…') : t('Importer')}
            <input
              type="file"
              className="cert-file"
              accept={CERT_ACCEPT}
              multiple
              aria-label={t('Importer')}
              onChange={(e) => {
                const files = e.target.files;
                e.target.value = '';
                importCerts(files);
              }}
            />
          </label>
        </header>

        {certState === 'ready' && certs.length === 0 && (
          <p className="cert-empty">
            <Icon name="pdf" />
            <span>
              {t(
                'Aucun certificat pour l’instant. « Importer » accepte un PDF ou une image (PNG, JPEG, WebP, 25 Mo maximum) : le fichier est écrit sur le serveur et reste là au rechargement.'
              )}
            </span>
          </p>
        )}

        <div className="cert-grid">
          {certs.map((c) => (
            <article className="cert-card" key={c.id}>
              <button
                type="button"
                className="cert-open"
                onClick={() => setViewing(c)}
                title={`Ouvrir ${c.title}`}
              >
                <span className={'cert-thumb ' + c.kind}>
                  {c.kind === 'pdf' ? <Icon name="pdf" /> : <img src={c.url} alt="" loading="lazy" />}
                </span>
                <span className="cert-txt">
                  <b>{c.title}</b>
                  <small>
                    {c.kind === 'pdf' ? 'PDF' : c.kind.toUpperCase()} · {formatSize(c.size)}
                  </small>
                  <small className="cert-date">{formatDate(c.at)}</small>
                </span>
              </button>
              <button
                type="button"
                className="cert-del"
                onClick={() => removeCert(c)}
                title={t('Supprimer ce certificat')}
              >
                <Icon name="trash" />
              </button>
            </article>
          ))}
        </div>
      </section>

      {viewing && (
        <div
          className="cert-view-layer"
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewing(null);
          }}
        >
          <div className="cert-view" role="dialog" aria-modal="true" aria-label={viewing.title}>
            <header className="cert-view-head">
              <h3>{viewing.title}</h3>
              <div className="cert-view-actions">
                <a className="btn btn-sm btn-ghost" href={viewing.url} target="_blank" rel="noreferrer">
                  <Icon name="external" /> {t('Nouvel onglet')}
                </a>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setViewing(null)}>
                  <Icon name="close" /> {t('Fermer')}
                </button>
              </div>
            </header>
            {viewing.kind === 'pdf' ? (
              <iframe className="cert-frame" src={viewing.url} title={viewing.title} />
            ) : (
              <img className="cert-img" src={viewing.url} alt={viewing.title} />
            )}
          </div>
        </div>
      )}

      {form && (
        <div
          className="pj-modal-layer"
          onClick={(e) => {
            if (e.target === e.currentTarget) setForm(null);
          }}
        >
          <form className="pj-modal" onSubmit={submitProject} aria-label="Nouveau projet">
            <header className="pj-modal-head">
              <h3>Nouveau projet</h3>
              <button
                type="button"
                className="pj-modal-x"
                onClick={() => setForm(null)}
                title="Fermer"
              >
                <Icon name="close" />
              </button>
            </header>

            <div className="pj-modal-body">
              <label className="field">
                <span>Nom du projet *</span>
                <input
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  placeholder="Ex. Scanner de ports"
                  required
                />
              </label>

              <div className="pj-modal-row">
                <label className="field">
                  <span>Catégorie</span>
                  <select value={form.cat} onChange={(e) => setField('cat', e.target.value)}>
                    {categories
                      .filter((c) => c.id !== 'all')
                      .map((c) => (
                        <option key={c.id} value={c.id}>{c.label}</option>
                      ))}
                  </select>
                </label>
                <label className="field">
                  <span>Technologies (séparées par des virgules)</span>
                  <input
                    value={form.stack}
                    onChange={(e) => setField('stack', e.target.value)}
                    placeholder="Python, Docker, PostgreSQL"
                  />
                </label>
              </div>

              <label className="field">
                <span>Description courte *</span>
                <input
                  value={form.desc}
                  onChange={(e) => setField('desc', e.target.value)}
                  placeholder="Ce que fait le projet, en une phrase"
                  required
                />
              </label>

              <label className="field">
                <span>Détails</span>
                <textarea
                  rows="3"
                  value={form.long}
                  onChange={(e) => setField('long', e.target.value)}
                  placeholder="Contexte, architecture, résultats…"
                />
              </label>

              <label className="field">
                <span>Fonctionnalités (une par ligne)</span>
                <textarea
                  rows="3"
                  value={form.features}
                  onChange={(e) => setField('features', e.target.value)}
                  placeholder="Scan multi-threadé&#10;Export JSON"
                />
              </label>

              <div className="pj-modal-row">
                <label className="field">
                  <span>Site (URL)</span>
                  <input
                    type="url"
                    value={form.site}
                    onChange={(e) => setField('site', e.target.value)}
                    placeholder="https://…"
                  />
                </label>
                <label className="field">
                  <span>Dépôt GitHub (URL)</span>
                  <input
                    type="url"
                    value={form.repo}
                    onChange={(e) => setField('repo', e.target.value)}
                    placeholder="https://github.com/…"
                  />
                </label>
              </div>
            </div>

            <footer className="pj-modal-foot">
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setForm(null)}>
                Annuler
              </button>
              <button type="submit" className="btn btn-sm btn-primary">
                <Icon name="plus" /> Ajouter le projet
              </button>
            </footer>
          </form>
        </div>
      )}
    </div>
  );
}
