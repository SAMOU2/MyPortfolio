import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import {
  daysSince,
  findProjectByUrl,
  profile,
  stats,
} from '../os/data.js';
import { Sparkline } from '../components/Charts.jsx';

const HOME = {
  id: 'home',
  kind: 'home',
  title: 'Accueil — Megharba Samou',
  url: 'https://samou2.github.io/',
  icon: 'globe'
};
const LIVE = {
  id: 'live',
  kind: 'live',
  title: 'Live Research',
  url: 'https://samou2.github.io/#recherche',
  icon: 'chart'
};
const PROJECTS_PAGE = {
  id: 'projects-page',
  kind: 'projects',
  title: 'Projets',
  url: 'https://samou2.github.io/#projets',
  icon: 'projects'
};
const CONTACT_PAGE = {
  id: 'contact-page',
  kind: 'contact',
  title: 'Contact',
  url: 'https://samou2.github.io/#contact',
  icon: 'mail'
};

const projectTab = (p) => ({
  id: 'project:' + p.id,
  kind: 'project',
  projectId: p.id,
  title: p.short + ' — ' + profile.website,
  url: p.links.site || 'https://samou2.github.io/',
  icon: 'globe'
});

const externalTab = (url) => ({
  id: 'ext:' + url,
  kind: 'external',
  title: url.replace(/^https?:\/\//, '').slice(0, 32),
  url,
  icon: 'globe'
});

const newTabDef = () => ({
  id: 'newtab:' + Date.now(),
  kind: 'newtab',
  title: 'Nouvel onglet',
  url: 'samou2://nouvel-onglet',
  icon: 'plus'
});

function initialTabs(args, list) {
  const base = [HOME, LIVE];
  if (args?.project) {
    const p = list.find((x) => x.id === args.project);
    if (p) base.push(projectTab(p));
  } else if (args?.remote) {
    const byUrl =
      list.find(
        (x) =>
          (x.links && x.links.site && args.remote.startsWith(x.links.site)) ||
          (x.links && x.links.repo && args.remote.startsWith(x.links.repo))
      ) || findProjectByUrl(args.remote);
    base.push(byUrl ? projectTab(byUrl) : externalTab(args.remote));
  }
  return base;
}

function NewTabPage({ os, tabs, setActive, siteTab, openProject, webSearch, profile }) {
  const [query, setQuery] = useState('');
  const projects = os.projects;
  const inputRef = useRef(null);

  /* le champ est utilisable au clavier dès l'ouverture (comme un vrai navigateur) */
  useEffect(() => {
    const t = setTimeout(() => inputRef.current && inputRef.current.focus(), 60);
    return () => clearTimeout(t);
  }, []);

  /* « / » ou Ctrl+K met le focus dans la recherche, sauf si on écrit déjà ailleurs */
  useEffect(() => {
    const onKey = (e) => {
      const el = e.target;
      const typing =
        el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
      if (typing || e.altKey) return;
      if (e.key === '/' || ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k')) {
        e.preventDefault();
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  const norm = (v) =>
    String(v)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

  const pages = [
    { id: 'home', label: 'Accueil', sub: 'Présentation & recherche', icon: 'home', keys: 'accueil home portfolio index samuel', run: () => siteTab('home') },
    { id: 'live', label: 'Live Research', sub: 'Recherche en cours', icon: 'chart', keys: 'live recherche research veille', run: () => siteTab('live') },
    { id: 'projects', label: 'Projets', sub: `${projects.length} réalisations`, icon: 'projects', keys: 'projets projets-page realisations travaux', run: () => siteTab('projects-page') },
    { id: 'contact', label: 'Contact', sub: 'Formulaire & coordonnées', icon: 'mail', keys: 'contact mail email ecrire joindre', run: () => siteTab('contact-page') },
    { id: 'cv', label: 'CV', sub: 'Parcours complet', icon: 'pdf', keys: 'cv curriculum parcours resume', run: () => os.openApp('cv') },
    { id: 'github', label: 'GitHub', sub: '@' + profile.githubUser, icon: 'github', keys: 'github code depot repo', run: () => os.openExternal(profile.github) }
  ];

  const value = query.trim();
  const matches = value
    ? projects
        .filter((p) =>
          norm([p.name, p.short, p.catLabel, p.desc, p.stack.join(' ')].join(' ')).includes(norm(value))
        )
        .slice(0, 4)
    : [];
  const pageMatch = value ? pages.find((p) => norm(p.keys).includes(norm(value))) : null;

  const search = (e) => {
    e.preventDefault();
    if (!value) return;
    if (pageMatch) pageMatch.run();
    else if (matches[0]) openProject(matches[0].id);
    else webSearch(value);
  };

  const recent = tabs
    .filter((t) => t.kind !== 'newtab')
    .slice(-4)
    .reverse();

  return (
    <div className="site newtab">
      <div className="newtab-inner">
        <div className="newtab-brand">
          <img src="/assets/sharingan.png" alt="" className="newtab-logo" />
          <div>
            <b>samou2.github.io</b>
            <span>Portfolio de Megharba Samou</span>
          </div>
        </div>

        <form className="newtab-search" onSubmit={search}>
          <Icon name="search" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher sur le site ou sur le Web…"
            aria-label="Rechercher sur le site ou sur le Web"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck="false"
          />
          {query && (
            <button type="button" className="newtab-clear" onClick={() => setQuery('')} title="Effacer">
              ×
            </button>
          )}
          <button type="submit" className="newtab-go">Aller</button>
        </form>

        {value && (
          <div className="newtab-results">
            {pageMatch && (
              <button className="newtab-result" onClick={pageMatch.run}>
                <Icon name={pageMatch.icon} />
                <span><b>{pageMatch.label}</b><small>Page du site</small></span>
              </button>
            )}
            {matches.map((p) => (
              <button key={p.id} className="newtab-result" onClick={() => openProject(p.id)}>
                <Icon name="projects" />
                <span><b>{p.short}</b><small>{p.catLabel} · {p.stack.slice(0, 2).join(', ')}</small></span>
              </button>
            ))}
            {!pageMatch && matches.length === 0 && (
              <p className="newtab-none">Rien sur le site pour « {value} » — lancez la recherche web.</p>
            )}
            <button className="newtab-result newtab-web" onClick={() => webSearch(value)}>
              <Icon name="search" />
              <span>
                <b>Rechercher « {value} » sur le Web</b>
                <small>DuckDuckGo · s’ouvre dans un vrai onglet</small>
              </span>
            </button>
          </div>
        )}

        {!value && (
          <>
            <div className="newtab-block">
              <div className="newtab-block-head">
                <span>Le Web</span>
                <small>s’ouvre dans un vrai onglet</small>
              </div>
              <div className="newtab-ext">
                {[
                  ['Google', 'https://www.google.com/'],
                  ['Wikipédia', 'https://fr.wikipedia.org/'],
                  ['YouTube', 'https://www.youtube.com/'],
                  ['GitHub', 'https://github.com/']
                ].map(([label, url]) => (
                  <button key={label} className="newtab-extlink" onClick={() => os.openExternal(url)}>
                    <Icon name="external" /> {label}
                  </button>
                ))}
              </div>
            </div>

            {recent.length > 0 && (
              <div className="newtab-block">
                <div className="newtab-block-head"><span>Pages récentes</span></div>
                <div className="newtab-recent">
                  {recent.map((t) => (
                    <button
                      key={t.id}
                      className="newtab-recent-row"
                      onClick={() => setActive(t.id)}
                      title={t.url}
                    >
                      <Icon name={t.icon || 'globe'} />
                      <span>{t.title}</span>
                      <small>{t.url.replace(/^https?:\/\//, '').replace(/\/$/, '')}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        <div className="newtab-foot">
          <span>samou2.github.io</span>
        </div>
      </div>
    </div>
  );

}

export default function Browser({ win }) {
  const os = useOS();
  /* projets fournis par le contexte : les projets ajoutés apparaissent ici aussi */
  const projects = os.projects;
  const [tabs, setTabs] = useState(() => initialTabs(win.args, projects));
  const [active, setActive] = useState(() => {
    const initial = initialTabs(win.args, projects);
    return initial[initial.length - 1].id;
  });
  const [back, setBack] = useState([]);
  const [fwd, setFwd] = useState([]);
  const [refresh, setRefresh] = useState(0);
  const lastArgs = useRef(win.args);

  const openTab = (tab) => {
    setTabs((prev) => (prev.some((t) => t.id === tab.id) ? prev : [...prev, tab]));
    setBack((b) => [...b, active]);
    setFwd([]);
    setActive(tab.id);
  };

  const openProject = (id) => {
    const p = projects.find((x) => x.id === id);
    if (p) openTab(projectTab(p));
  };

  const closeTab = (id) => {
    setTabs((prev) => {
      if (prev.length === 1) return prev;
      const next = prev.filter((t) => t.id !== id);
      if (active === id) {
        const idx = prev.findIndex((t) => t.id === id);
        setActive(next[Math.max(0, idx - 1)].id);
      }
      return next;
    });
  };

  useEffect(() => {
    if (lastArgs.current === win.args) return;
    lastArgs.current = win.args;
    if (win.args?.project) openProject(win.args.project);
    else if (win.args?.remote) {
      const p = findProjectByUrl(win.args.remote);
      openTab(p ? projectTab(p) : externalTab(win.args.remote));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [win.args]);

  const current = tabs.find((t) => t.id === active) || tabs[0];
  const [addr, setAddr] = useState((current && current.url) || '');

  useEffect(() => {
    setAddr((current && current.url) || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, refresh]);

  const webSearch = (q) => {
    const term = String(q || '').trim();
    if (!term) return;
    const url = 'https://duckduckgo.com/?q=' + encodeURIComponent(term);
    openTab(externalTab(url));
    os.openExternal(url);
  };

  const goAddress = (e) => {
    e && e.preventDefault();
    const v = addr.trim();
    if (!v) return;
    if (/^samou2:\/\//i.test(v) || /^nouvel-onglet$/i.test(v)) {
      openTab(newTabDef());
      return;
    }
    const host = v.replace(/^https?:\/\//i, '').split(/[/?#]/)[0].toLowerCase();
    if (host === 'samou2.github.io' || host === 'samou2.github.io.') {
      openTab(HOME);
      return;
    }
    const looksLikeUrl =
      /^https?:\/\//i.test(v) || /^[\w-]+(\.[\w-]+)+([/?#].*)?$/.test(v);
    if (looksLikeUrl) {
      const url = /^https?:\/\//i.test(v) ? v : 'https://' + v;
      openTab(externalTab(url));
      os.openExternal(url);
      return;
    }
    webSearch(v);
  };

  useEffect(() => {
    os.setWindowTitle(win.id, 'Navigateur — ' + (current?.title || profile.website));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id]);

  const goBack = () => {
    if (!back.length) return;
    const prev = back[back.length - 1];
    setBack((b) => b.slice(0, -1));
    setFwd((f) => [...f, active]);
    setActive(prev);
  };
  const goForward = () => {
    if (!fwd.length) return;
    const next = fwd[fwd.length - 1];
    setFwd((f) => f.slice(0, -1));
    setBack((b) => [...b, active]);
    setActive(next);
  };

  const siteTab = (id) => {
    const map = { home: HOME, live: LIVE, 'projects-page': PROJECTS_PAGE, 'contact-page': CONTACT_PAGE };
    const tab = map[id];
    if (!tab) return;
    if (tabs.some((t) => t.id === id)) {
      setActive(id);
    } else {
      openTab(tab);
    }
  };

  const SiteBar = ({ activeId }) => (
    <header className="site-bar">
      <button className="site-brand" onClick={() => siteTab('home')}>
        <span className="site-logo">MS</span>
        <span className="site-name">megharba samou</span>
      </button>
      <nav className="site-nav">
        <button className={activeId === 'home' ? 'on' : ''} onClick={() => siteTab('home')}>Accueil</button>
        <button className={activeId === 'live' ? 'on' : ''} onClick={() => siteTab('live')}>Live Research</button>
        <button className={activeId === 'projects-page' ? 'on' : ''} onClick={() => siteTab('projects-page')}>Projets</button>
        <button className={activeId === 'contact-page' ? 'on' : ''} onClick={() => siteTab('contact-page')}>Contact</button>
      </nav>
      <span className="site-live"><i /> en ligne</span>
    </header>
  );

  const SiteFoot = () => (
    <footer className="site-foot">
      <span>© 2026 {profile.fullName} — {profile.location}</span>
      <span>{profile.github.replace('https://', '')} · {profile.linkedin.replace('https://www.', '')}</span>
    </footer>
  );

  const ProjectCard = ({ p }) => (
    <button className="site-card" onClick={() => openProject(p.id)}>
      <span className="site-card-ico"><Icon name={p.icon} /></span>
      <span className="site-card-cat">{p.catLabel}</span>
      <strong>{p.short}</strong>
      <span className="site-card-desc">{p.desc}</span>
      <span className="site-card-stack">{p.stack.slice(0, 3).join(' · ')}</span>
    </button>
  );

  const HomePage = () => (
    <div className="site">
      <SiteBar activeId="home" />
      <section className="site-hero">
        <p className="site-kicker">PORTFOLIO · GÉNIE LOGICIEL &amp; CYBERSÉCURITÉ</p>
        <h1>{profile.fullName}</h1>
        <p className="site-role">{profile.title} · {profile.subtitle}</p>
        <p className="site-lead">{profile.bio}</p>
        <div className="site-cta">
          <button className="site-btn primary" onClick={() => siteTab('projects-page')}>Voir les projets</button>
          <button className="site-btn" onClick={() => siteTab('contact-page')}>Me contacter</button>
          <a className="site-btn ghost" href="/assets/CV_Megharba_Samou.pdf" download>Télécharger le CV</a>
        </div>
        <dl className="site-stats">
          <div><dt>{projects.length}</dt><dd>projets</dd></div>
          <div><dt>{stats.years}</dt><dd>années d’expérience</dd></div>
          <div><dt>{stats.pulls}</dt><dd>pull requests</dd></div>
          <div><dt>{daysSince(profile.startDate)}</dt><dd>jours de code</dd></div>
        </dl>
      </section>

      <section className="site-section">
        <div className="site-section-head">
          <h2>Projets récents</h2>
          <button className="site-link" onClick={() => siteTab('projects-page')}>Tout voir →</button>
        </div>
        <div className="site-grid">
          {projects.slice(0, 6).map((p) => (
            <ProjectCard p={p} key={p.id} />
          ))}
        </div>
      </section>

      <section className="site-section site-split">
        <div>
          <h2>Compétences</h2>
          <div className="site-tags">
            {['Java', 'Python', 'C', 'JavaScript', 'SQL', 'PHP', 'Cybersécurité', 'Oracle DB', 'Linux', 'Git', 'DeepSeek'].map((s) => (
              <span key={s}>{s}</span>
            ))}
          </div>
        </div>
        <div>
          <h2>En ce moment</h2>
          <div className="site-live-box">
            <span className="live-dot" />
            <div>
              <b>Recherche &amp; développement</b>
              <p>DorkLS, SQLI Scanner et StockVison évoluent chaque semaine.</p>
              <button className="site-link" onClick={() => siteTab('live')}>Suivre le flux →</button>
            </div>
          </div>
        </div>
      </section>

      <SiteFoot />
    </div>
  );

  const LivePage = () => (
    <div className="site">
      <SiteBar activeId="live" />
      <section className="site-section">
        <p className="site-kicker">FLUX DE DÉVELOPPEMENT</p>
        <h1 className="site-h1">Live Research</h1>
        <p className="site-lead">
          État en direct de mes projets : avancement, versions et dernières activités.
        </p>
        <div className="live-grid">
          {projects.map((p, i) => (
            <article className="live-card" key={p.id}>
              <div className="live-head">
                <span className="live-dot" />
                <h3>{p.name}</h3>
                {p.date && <time>{p.date}</time>}
              </div>
              <p>{p.desc}</p>
              {p.progress != null && (
                <>
                  <div className="live-progress"><i style={{ width: p.progress + '%' }} /></div>
                  <div className="live-meta">
                    {p.version && <span>{p.version}</span>}
                    <span>{p.progress} %</span>
                  </div>
                </>
              )}
              <Sparkline seed={i + 2} color={i % 3 === 0 ? '#3ddc84' : i % 3 === 1 ? '#00d2ff' : '#c06ee6'} />
              {p.feed && p.feed.length > 0 && (
                <div className="live-feed">
                  {p.feed.slice(0, 3).map(([time, label]) => (
                    <div key={time + label}><span>{time}</span>{label}</div>
                  ))}
                </div>
              )}
              <div className="live-actions">
                <button className="site-link" onClick={() => openProject(p.id)}>Fiche complète →</button>
                {p.links.site && (
                  <button className="site-link" onClick={() => os.openExternal(p.links.site)}>Site officiel ↗</button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
      <SiteFoot />
    </div>
  );

  const ProjectsPage = () => (
    <div className="site">
      <SiteBar activeId="projects-page" />
      <section className="site-section">
        <p className="site-kicker">RÉALISATIONS</p>
        <h1 className="site-h1">Logiciels &amp; projets majeurs</h1>
        <p className="site-lead">{projects.length} projets menés de la base de données à l’interface.</p>
        <div className="site-grid">
          {projects.map((p) => (
            <ProjectCard p={p} key={p.id} />
          ))}
        </div>
      </section>
      <SiteFoot />
    </div>
  );

  const ProjectPage = ({ p }) => (
    <div className="site">
      <SiteBar activeId={'project:' + p.id} />
      <section className="proj-hero">
        <p className="site-kicker">{p.version ? `${p.catLabel} · ${p.version}` : p.catLabel}</p>
        <h1 className="site-h1">{p.name}</h1>
        <p className="site-role">{p.stack.join(' · ')}</p>
        <div className="site-cta">
          {p.links.site && (
            <button className="site-btn primary" onClick={() => os.openExternal(p.links.site)}>
              Ouvrir le site officiel ↗
            </button>
          )}
          {p.links.repo && (
            <button className="site-btn" onClick={() => os.openExternal(p.links.repo)}>
              Code source GitHub ↗
            </button>
          )}
          <button className="site-btn ghost" onClick={() => siteTab('projects-page')}>← Tous les projets</button>
        </div>
      </section>

      <div className="proj-body">
        <div className="proj-main">
          <p>{p.long}</p>
          <h3>Fonctionnalités</h3>
          <ul className="site-list">
            {p.features.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
          {p.progress != null && (
            <>
              <h3>Avancement</h3>
              <div className="live-progress big"><i style={{ width: p.progress + '%' }} /></div>
              <div className="live-meta">
                {p.date && <span>Dernière mise à jour : {p.date}</span>}
                <span>{p.progress} %</span>
              </div>
            </>
          )}
        </div>
        <aside className="proj-aside">
          <h4>Fiche technique</h4>
          <dl className="site-dl">
            {p.version && <div><dt>Version</dt><dd>{p.version}</dd></div>}
            <div><dt>Catégorie</dt><dd>{p.catLabel}</dd></div>
            <div><dt>Stack</dt><dd>{p.stack.join(', ')}</dd></div>
            {p.progress != null && <div><dt>Avancement</dt><dd>{p.progress} %</dd></div>}
          </dl>
          {p.feed && p.feed.length > 0 && (
            <>
              <h4>Activité récente</h4>
              <div className="live-feed">
                {p.feed.map(([time, label]) => (
                  <div key={time + label}><span>{time}</span>{label}</div>
                ))}
              </div>
            </>
          )}
          <Sparkline seed={p.id.length + 3} color="#3ddc84" height={70} />
        </aside>
      </div>
      <SiteFoot />
    </div>
  );

  const ContactPage = () => (
    <div className="site">
      <SiteBar activeId="contact-page" />
      <section className="site-section">
        <p className="site-kicker">DISPONIBLE POUR UN STAGE OU UN POSTE</p>
        <h1 className="site-h1">Contactez-moi</h1>
        <p className="site-lead">
          Une question, un projet, une opportunité ? Le plus simple reste l’e-mail.
        </p>
        <div className="contact-site-grid">
          <button className="contact-tile" onClick={() => (window.location.href = 'mailto:' + profile.email)}>
            <Icon name="mail" /><b>E-mail</b><span>{profile.email}</span>
          </button>
          <button className="contact-tile" onClick={() => os.openExternal(profile.github)}>
            <Icon name="github" /><b>GitHub</b><span>{profile.githubUser}</span>
          </button>
          <button className="contact-tile" onClick={() => os.openExternal(profile.linkedin)}>
            <Icon name="linkedin" /><b>LinkedIn</b><span>samou megharba</span>
          </button>
          <button className="contact-tile" onClick={() => os.openApp('contact')}>
            <Icon name="contact" /><b>Formulaire</b><span>Message direct</span>
          </button>
        </div>
        <div className="site-cta">
          <button className="site-btn primary" onClick={() => os.openApp('contact')}>Ouvrir le formulaire de contact</button>
          <a className="site-btn" href={'tel:' + profile.phoneRaw}>{profile.phone}</a>
        </div>
      </section>
      <SiteFoot />
    </div>
  );

  const ExternalPage = ({ url }) => {
    const clean = url.replace(/^https?:\/\//, '');
    const host = clean.split('/')[0];
    return (
      <div className="site site-external">
        <div className="ext-card">
          <span className="ext-ico"><Icon name="globe" /></span>
          <h2>{host}</h2>
          <p>
            Les sites réels ne peuvent pas être affichés dans cette fenêtre (protection des cadres
            des navigateurs). <b>{clean}</b> s’ouvre dans un véritable onglet.
          </p>
          <button className="site-btn primary" onClick={() => os.openExternal(url)}>
            Ouvrir {host} ↗
          </button>
          <button className="site-btn" onClick={() => os.openExternal('https://duckduckgo.com/?q=' + encodeURIComponent(host))}>
            Chercher « {host} » sur le Web
          </button>
        </div>
      </div>
    );
  };

  let page = null;
  if (current.kind === 'home') page = <HomePage />;
  else if (current.kind === 'live') page = <LivePage />;
  else if (current.kind === 'projects') page = <ProjectsPage />;
  else if (current.kind === 'project') {
    const p = projects.find((x) => x.id === current.projectId);
    page = p ? <ProjectPage p={p} /> : <ProjectsPage />;
  } else if (current.kind === 'contact') page = <ContactPage />;
  else if (current.kind === 'external') page = <ExternalPage url={current.url} />;
  else
    page = (
      <NewTabPage
        os={os}
        tabs={tabs}
        setActive={setActive}
        siteTab={siteTab}
        openProject={openProject}
        webSearch={webSearch}
        profile={profile}
      />
    );

  return (
    <div className="br">
      <div className="br-tabbar">
        <div className="br-tabs">
          {tabs.map((t) => (
            <div
              key={t.id}
              className={'br-tab' + (active === t.id ? ' active' : '')}
              onClick={() => setActive(t.id)}
              role="tab"
              aria-selected={active === t.id}
            >
              <span className="br-fav"><Icon name={t.icon} /></span>
              <span className="br-tabtitle">{t.title}</span>
              <button
                className="br-tabclose"
                title="Fermer l’onglet"
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(t.id);
                }}
              >
                ×
              </button>
            </div>
          ))}
          <button className="br-newtab" onClick={() => openTab(newTabDef())} title="Nouvel onglet">+</button>
        </div>
      </div>

      <div className="br-toolbar">
        <button className="tb-btn" onClick={goBack} disabled={!back.length} title="Précédent">
          <Icon name="back" />
        </button>
        <button className="tb-btn" onClick={goForward} disabled={!fwd.length} title="Suivant">
          <Icon name="forward" />
        </button>
        <button className="tb-btn" onClick={() => setRefresh((r) => r + 1)} title="Actualiser">
          <Icon name="refresh" />
        </button>
        <form className="br-url" onSubmit={goAddress}>
          <Icon name={current.url.startsWith('https') ? 'lock' : 'globe'} />
          <input
            value={addr}
            onChange={(e) => setAddr(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            placeholder="Adresse ou recherche web…"
            aria-label="Adresse ou recherche web"
            spellCheck="false"
            autoComplete="off"
          />
        </form>
        <button className="btn btn-sm" onClick={() => os.openExternal(current.url)} title="Ouvrir dans un vrai navigateur">
          <Icon name="external" /> Ouvrir
        </button>
      </div>

      <div className="br-page" key={refresh + ':' + current.id}>
        {page}
      </div>

      <div className="br-status">
        <span>{current.url.startsWith('https') ? 'Page interne' : 'Page locale'}</span>
        <span className="ed-spacer" />
        <span>{current.url}</span>
      </div>
    </div>
  );
}
