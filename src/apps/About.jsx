import React, { useEffect } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { profile } from '../os/data.js';
import { bytes, duration, useSystemInfo } from '../os/sysinfo.js';

export default function About({ win }) {
  const os = useOS();
  const { data: host } = useSystemInfo();

  useEffect(() => {
    os.setWindowTitle(win.id, 'À propos de Samuel OS');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="about">
      <aside className="about-side">
        <img src="/assets/sharingan.png" alt="Logo Samuel OS" className="about-logo" />
        <h2>Samuel OS</h2>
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
            <b>{profile.fullName}</b>. Le démarrage, le bureau, le terminal et les applications
            sont entièrement navigables, directement dans le navigateur.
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
            <div><dt>Distribution</dt><dd>{host ? host.host.distro : '—'}</dd></div>
            <div><dt>Noyau</dt><dd>{host ? `${host.host.kernel} · ${host.host.arch}` : '—'}</dd></div>
            <div><dt>Hôte</dt><dd>{host ? `${host.host.user}@${host.host.hostname}` : '—'}</dd></div>
            <div><dt>Shell</dt><dd>{host ? host.host.shell : '—'}</dd></div>
            <div><dt>Processeur</dt><dd>{host ? `${host.cpu.model} · ${host.cpu.cores} cœurs` : '—'}</dd></div>
            <div><dt>Mémoire</dt><dd>{host ? `${bytes(host.memory.used)} / ${bytes(host.memory.total)}` : '—'}</dd></div>
            <div><dt>Disque</dt><dd>{host ? `${bytes(host.disk.used)} / ${bytes(host.disk.total)}` : '—'}</dd></div>
            <div><dt>Uptime</dt><dd>{host ? duration(host.host.uptime) : '—'}</dd></div>
          </dl>
        </section>

        <section className="about-block">
          <h3><Icon name="info" /> Crédits</h3>
          <p>
            Logo et nom Parrot appartiennent à Parrot Security ; ils servent uniquement
            d’habillage dans ce projet personnel.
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
