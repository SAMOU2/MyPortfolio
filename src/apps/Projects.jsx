import React, { useEffect, useMemo, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { useLang } from '../os/i18n.js';
import { categories } from '../os/data.js';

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

/* Le même formulaire sert à ajouter et à modifier : les valeurs affichées
   dans la fiche sont celles qui préremplissent réellement les champs. */
const formFromProject = (p) => ({
  id: p.id,
  name: p.name || '',
  cat: p.cat || 'dev',
  stack: (p.stack || []).join(', '),
  desc: p.desc || '',
  long: p.long || '',
  features: (p.features || []).join('\n'),
  site: p.links?.site || '',
  repo: p.links?.repo || ''
});

export default function Projects({ win }) {
  const os = useOS();
  const { t } = useLang();
  /* collection complète : projets du dépôt + projets ajoutés (persistés) */
  const projects = os.projects;
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [form, setForm] = useState(null);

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
    const original = form.id ? projects.find((p) => p.id === form.id) : null;
    const nameChanged = !original || name !== original.name;
    const catChanged = !original || cat !== original.cat;
    const catLabel = (categories.find((c) => c.id === cat) || {}).label || 'Développement';
    const shortName = name.length > 18 ? name.slice(0, 17) + '…' : name;
    const changes = {
      name,
      /* si le nom ou la catégorie n'a pas changé, ne pas effacer les
         libellés et pictogramme propres au projet intégré */
      short: nameChanged ? shortName : original.short || shortName,
      cat,
      catLabel: catChanged ? catLabel : original.catLabel || catLabel,
      icon: catChanged ? ICON_BY_CAT[cat] || 'code' : original.icon || ICON_BY_CAT[cat] || 'code',
      stack: form.stack.split(',').map((x) => x.trim()).filter(Boolean),
      desc,
      long: form.long.trim() || desc,
      features: form.features.split('\n').map((x) => x.trim()).filter(Boolean),
      links: {
        ...(original?.links || {}),
        site: form.site.trim() || null,
        repo: form.repo.trim() || null
      }
    };
    if (form.id) {
      os.updateProject(form.id, changes);
      os.toast(t('Projet modifié'), t('{name} a été mis à jour.', { name }), 'check');
    } else {
      os.addProject({ id: 'p' + Date.now(), custom: true, ...changes });
      os.toast('Projet ajouté', `${name} rejoint la collection.`, 'projects');
    }
    setForm(null);
    setFilter('all');
    setQuery('');
  };

  const editProject = (p) => setForm(formFromProject(p));

  const removeCustom = (p) => {
    os.removeProject(p.id);
    os.toast('Projet retiré', `${p.name} a été supprimé de la collection.`, 'trash');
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
          <h2>{t('Logiciels & projets majeurs')}</h2>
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
            title={t('Ajouter un projet à la collection')}
          >
            <Icon name="plus" />{t('Nouveau projet')}</button>
        </div>
      </header>

      <div className="pj-filters">
        {categories.map((c) => (
          <button
            key={c.id}
            className={'chip' + (filter === c.id ? ' active' : '')}
            onClick={() => setFilter(c.id)}
          >
            {t(c.label)}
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
                <span className="pj-cat">{t(p.catLabel)}</span>
                <h3>{p.name}</h3>
              </div>
              {p.version && <span className="pj-version">{p.version}</span>}
            </div>

            <p className="pj-desc">{t(p.desc)}</p>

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
              <button
                className="btn btn-sm btn-ghost pj-edit"
                onClick={() => editProject(p)}
                title={t('Modifier ce projet')}
              >
                <Icon name="edit" />{t('Modifier')}
              </button>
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
                  title={t('Retirer ce projet de la collection')}
                >
                  <Icon name="trash" />{t('Retirer')}</button>
              )}
            </div>

            <details className="pj-more">
              <summary>{t('Détails & journal')}</summary>
              <p>{t(p.long)}</p>
              <ul>
                {p.features.map((f) => (
                  <li key={f}>{t(f)}</li>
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
            <p>{t('Aucun projet ne correspond à cette recherche.')}</p>
          </div>
        )}
      </div>

      {form && (
        <div
          className="pj-modal-layer"
          onClick={(e) => {
            if (e.target === e.currentTarget) setForm(null);
          }}
        >
          <form
            className="pj-modal"
            data-mode={form.id ? 'edit' : 'add'}
            onSubmit={submitProject}
            aria-label={t(form.id ? 'Modifier le projet' : 'Nouveau projet')}
          >
            <header className="pj-modal-head">
              <h3>{t(form.id ? 'Modifier le projet' : 'Nouveau projet')}</h3>
              <button
                type="button"
                className="pj-modal-x"
                onClick={() => setForm(null)}
                title={t('Fermer')}
              >
                <Icon name="close" />
              </button>
            </header>

            <div className="pj-modal-body">
              <label className="field">
                <span>{t('Nom du projet *')}</span>
                <input
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  placeholder={t('Ex. Scanner de ports')}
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
                        <option key={c.id} value={c.id}>{t(c.label)}</option>
                      ))}
                  </select>
                </label>
                <label className="field">
                  <span>{t('Technologies (séparées par des virgules)')}</span>
                  <input
                    value={form.stack}
                    onChange={(e) => setField('stack', e.target.value)}
                    placeholder="Python, Docker, PostgreSQL"
                  />
                </label>
              </div>

              <label className="field">
                <span>{t('Description courte *')}</span>
                <input
                  value={form.desc}
                  onChange={(e) => setField('desc', e.target.value)}
                  placeholder={t('Ce que fait le projet, en une phrase')}
                  required
                />
              </label>

              <label className="field">
                <span>Détails</span>
                <textarea
                  rows="3"
                  value={form.long}
                  onChange={(e) => setField('long', e.target.value)}
                  placeholder={t('Contexte, architecture, résultats…')}
                />
              </label>

              <label className="field">
                <span>{t('Fonctionnalités (une par ligne)')}</span>
                <textarea
                  rows="3"
                  value={form.features}
                  onChange={(e) => setField('features', e.target.value)}
                  placeholder="Scan multi-threadé&#10;Export JSON"
                />
              </label>

              <div className="pj-modal-row">
                <label className="field">
                  <span>{t('Site (URL)')}</span>
                  <input
                    type="url"
                    value={form.site}
                    onChange={(e) => setField('site', e.target.value)}
                    placeholder="https://…"
                  />
                </label>
                <label className="field">
                  <span>{t('Dépôt GitHub (URL)')}</span>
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
                <Icon name={form.id ? 'check' : 'plus'} />
                {t(form.id ? 'Enregistrer les modifications' : 'Ajouter le projet')}
              </button>
            </footer>
          </form>
        </div>
      )}
    </div>
  );
}
