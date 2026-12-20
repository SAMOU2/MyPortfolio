import React, { useEffect, useMemo, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { categories, projects } from '../os/data.js';

export default function Projects({ win }) {
  const os = useOS();
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    os.setWindowTitle(win.id, `Projets — ${projects.length} éléments`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
  }, [filter, query]);

  return (
    <div className="pj">
      <header className="pj-head">
        <div>
          <h2>Logiciels &amp; projets majeurs</h2>
          <p className="muted">
            {projects.length} projets · Java, C, Python, PHP, Solidity · 2023 — 2026
          </p>
        </div>
        <label className="pj-search">
          <Icon name="search" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un projet…"
            aria-label="Rechercher un projet"
          />
        </label>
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
          <article className="pj-card" key={p.id}>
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
              <button className="btn btn-sm btn-primary" onClick={() => os.openApp('browser', { project: p.id })}>
                <Icon name="globe" /> Fiche projet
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
    </div>
  );
}
