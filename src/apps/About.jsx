import React, { useEffect } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { profile, system } from '../os/data.js';

export default function About({ win }) {
  const os = useOS();

  useEffect(() => {
    os.setWindowTitle(win.id, 'À propos de Samuel OS');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="about">
      <aside className="about-side">
        <img src="/assets/sharingan.png" alt="Logo Samuel OS" className="about-logo" />
        <h2>Samuel OS</h2>
        <p className="about-version">Version {system.version}</p>
        <p className="about-distro">{system.distro}</p>
        <div className="about-badges">
          <span>{system.distro.split(' ')[0]} {system.version}</span>
          <span>KDE Plasma</span>
          <span>Wayland</span>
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
            le terminal et les applications sont entièrement navigables, directement dans le
            navigateur.
          </p>
        </header>

        <section className="about-block">
          <h3><Icon name="user" /> L’auteur</h3>
          <p>
            {profile.title} — {profile.subtitle}. Étudiant en génie logiciel à{' '}
            {profile.university}, passionné par le développement d’applications complètes et par la
            sécurité offensive. Applications complètes, outils d’analyse et beaucoup de café.
          </p>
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
          </dl>
        </section>

        <section className="about-block">
          <h3><Icon name="info" /> Crédits</h3>
          <p>
            Interface inspirée de <b>ParrotOS 7.5 « Echo »</b>. Logo et nom Parrot appartiennent à
            Parrot Security ; ils servent uniquement d’habillage dans ce projet de démonstration.
          </p>
        </section>

        <p className="about-legal">
          Projet personnel de fan, non affilié à Parrot Security ni aux ayants droit de Naruto.
          « ParrotOS » est un habillage de démonstration ; le Sharingan est un hommage à l’univers
          de Masashi Kishimoto. Toutes les données affichées sont celles du portfolio de{' '}
          {profile.fullName}.
        </p>
      </div>
    </div>
  );
}
