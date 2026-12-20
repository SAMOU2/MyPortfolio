import React, { useEffect } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { daysSince, profile, projects, system } from '../os/data.js';

export default function About({ win }) {
  const os = useOS();

  useEffect(() => {
    os.setWindowTitle(win.id, 'À propos de Samuel OS');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="about">
      <aside className="about-side">
        <img src="/assets/parrot-75.png" alt="Logo Samuel OS" className="about-logo" />
        <h2>Samuel OS</h2>
        <p className="about-version">Version {system.version}</p>
        <p className="about-distro">{system.distro}</p>
        <div className="about-badges">
          <span>React 18</span>
          <span>Vite</span>
          <span>Express</span>
        </div>
        <div className="about-side-actions">
          <button className="btn btn-sm" onClick={() => os.openApp('terminal', { cwd: '/home/samuel' })}>
            <Icon name="terminal" /> Terminal
          </button>
          <button className="btn btn-sm btn-ghost" onClick={() => window.location.reload()}>
            <Icon name="restart" /> Rejouer le démarrage
          </button>
        </div>
      </aside>

      <div className="about-main">
        <header className="about-head">
          <h1>Un portfolio, présenté comme un système d’exploitation.</h1>
          <p>
            Bienvenue sur <b>Samuel OS</b> : une mise en scène interactive du portfolio de{' '}
            <b>{profile.fullName}</b>, inspirée de <b>ParrotOS 7.5 « Echo »</b> (KDE Plasma 6.8,
            noyau 7.2.11). Le démarrage, le bureau,
            le terminal et les applications sont entièrement navigables — tout en restant un site web
            réalisé avec <b>React</b> et une API <b>Express</b>.
          </p>
        </header>

        <section className="about-block">
          <h3><Icon name="user" /> L’auteur</h3>
          <p>
            {profile.title} — {profile.subtitle}. Étudiant en génie logiciel à{' '}
            {profile.university}, passionné par le développement d’applications complètes et par la
            sécurité offensive. {projects.length} projets publics, {daysSince(profile.startDate)} jours
            de pratique et beaucoup de café.
          </p>
          <div className="about-actions">
            <button className="btn btn-sm" onClick={() => os.openApp('cv')}>
              <Icon name="pdf" /> Voir le CV
            </button>
            <button className="btn btn-sm btn-ghost" onClick={() => os.openApp('contact')}>
              <Icon name="mail" /> Contact
            </button>
            <button className="btn btn-sm btn-ghost" onClick={() => os.openApp('projects')}>
              <Icon name="projects" /> Projets
            </button>
          </div>
        </section>

        <section className="about-block">
          <h3><Icon name="monitor" /> Informations système</h3>
          <dl className="sys-info about-info">
            <div><dt>Distribution</dt><dd>{system.distro} · {system.arch}</dd></div>
            <div><dt>Noyau</dt><dd>{system.kernel}</dd></div>
            <div><dt>Bureau</dt><dd>{system.desktop} ({system.wm})</dd></div>
            <div><dt>Shell</dt><dd>{system.shell}</dd></div>
            <div><dt>Processeur</dt><dd>{system.cpu}</dd></div>
            <div><dt>Mémoire</dt><dd>{system.ram}</dd></div>
            <div><dt>Frontend</dt><dd>React 18 · Vite · CSS maison</dd></div>
            <div><dt>Backend</dt><dd>Node.js · Express · API /api</dd></div>
            <div><dt>Dossier personnel</dt><dd>/home/{profile.user}</dd></div>
          </dl>
        </section>

        <section className="about-block">
          <h3><Icon name="external" /> Liens</h3>
          <div className="about-links">
            <button onClick={() => os.openExternal(profile.github)}>
              <Icon name="github" /> github.com/{profile.githubUser}
            </button>
            <button onClick={() => os.openExternal(profile.linkedin)}>
              <Icon name="linkedin" /> linkedin.com/in/samou-megharba
            </button>
            <button onClick={() => os.openExternal('https://parrotsec.org/')}>
              <Icon name="globe" /> parrotsec.org
            </button>
          </div>
        </section>

        <p className="about-legal">
          Projet personnel de fan, non affilié à Parrot Security. Le logo ParrotOS 7.5 est utilisé comme
          icône du système dans un cadre de démonstration. Toutes les données affichées sont celles
          du portfolio de {profile.fullName}.
        </p>
      </div>
    </div>
  );
}
