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

/* Nom de domaine affiché (marque du navigateur, barre d'adresse) et adresse
   réellement déployée, tous deux issus des données du profil. */
const clean = (v, fallback) =>
  String(v || fallback)
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
const SITE_HOST = clean(profile.domain, clean(profile.website, 'samoumegharba.com'));
const SITE_URL = 'https://' + SITE_HOST;
const REAL_HOST = clean(profile.website, SITE_HOST);
const REAL_URL = 'https://' + REAL_HOST;

const HOME = {
  id: 'home',
  kind: 'home',
  title: 'Accueil — Megharba Samou',
  url: SITE_URL + '/',
  icon: 'globe'
};
const LIVE = {
  id: 'live',
  kind: 'live',
  title: 'Live Research',
  url: SITE_URL + '/#recherche',
  icon: 'chart'
};
const PROJECTS_PAGE = {
  id: 'projects-page',
  kind: 'projects',
  title: 'Projets',
  url: SITE_URL + '/#projets',
  icon: 'projects'
};
const CONTACT_PAGE = {
  id: 'contact-page',
  kind: 'contact',
  title: 'Contact',
  url: SITE_URL + '/#contact',
  icon: 'mail'
};

const projectTab = (p) => ({
  id: 'project:' + p.id,
  kind: 'project',
  projectId: p.id,
  title: p.short + ' — ' + profile.website,
  url: p.links.site || REAL_URL + '/',
  icon: 'globe'
});

const externalTab = (url) => ({
  id: 'ext:' + url,
  kind: 'external',
  title: url.replace(/^https?:\/\//, '').slice(0, 32),
  url,
  icon: 'globe'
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

export default function Browser({ win }) {
  const os = useOS();
  /* projets fournis par le contexte : les projets ajoutés apparaissent ici aussi */
  const projects = os.projects;
  /* une seule page à la fois : ni onglets, ni barre d'adresse, ni historique */
  const [current, setCurrent] = useState(() => {
    const initial = initialTabs(win.args, projects);
    return win.args ? initial[initial.length - 1] : HOME;
  });
  const lastArgs = useRef(win.args);

  const openProject = (id) => {
    const p = projects.find((x) => x.id === id);
    if (p) setCurrent(projectTab(p));
  };

  useEffect(() => {
    os.setWindowTitle(win.id, 'Navigateur — ' + (current?.title || profile.website));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id]);

  /* navigation demandée depuis le bureau (fiche d'un projet, lien externe) */
  useEffect(() => {
    if (lastArgs.current === win.args) return;
    lastArgs.current = win.args;
    if (win.args?.project) openProject(win.args.project);
    else if (win.args?.remote) {
      const p = findProjectByUrl(win.args.remote);
      setCurrent(p ? projectTab(p) : externalTab(win.args.remote));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [win.args]);

  const siteTab = (id) => {
    const map = { home: HOME, live: LIVE, 'projects-page': PROJECTS_PAGE, 'contact-page': CONTACT_PAGE };
    if (map[id]) setCurrent(map[id]);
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
  else page = <HomePage />;

  return (
    <div className="br br-bare">
      <div className="br-page" key={current.id}>
        {page}
      </div>
    </div>
  );
}
