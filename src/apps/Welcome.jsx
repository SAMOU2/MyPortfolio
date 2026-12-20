import React, { useEffect } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { profile, projects, system } from '../os/data.js';

const TIPS = [
  { icon: 'folder', title: 'Explorez les dossiers', text: 'Double-cliquez sur « Dossier personnel » pour parcourir Documents → Projets.' },
  { icon: 'terminal', title: 'Utilisez le terminal', text: 'Tapez « help » pour découvrir les commandes, « neofetch » pour le système.' },
  { icon: 'palette', title: 'Personnalisez le bureau', text: 'Clic droit sur le fond ou menu Système → Apparence : 6 thèmes disponibles.' }
];

const SHORTCUTS = [
  { app: 'projects', icon: 'projects', label: 'Projets', desc: '7 réalisations' },
  { app: 'terminal', icon: 'terminal', label: 'Terminal', desc: 'Shell interactif' },
  { app: 'browser', icon: 'globe', label: 'Navigateur', desc: 'Le site du portfolio' },
  { app: 'cv', icon: 'pdf', label: 'CV', desc: 'Imprimable' },
  { app: 'contact', icon: 'mail', label: 'Contact', desc: 'Formulaire' },
  { app: 'files', icon: 'folder', label: 'Fichiers', desc: '/home/samuel' }
];

export default function Welcome({ win }) {
  const os = useOS();

  useEffect(() => {
    os.setWindowTitle(win.id, 'Bienvenue dans Samuel OS');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="wel">
      <header className="wel-top">
        <div className="wel-avatar">
          <img src={profile.photo} alt={profile.display} />
          <span className="wel-status" />
        </div>
        <div className="wel-intro">
          <p className="wel-kicker">SESSION OUVERTE · {system.distro}</p>
          <h1>Bonjour, je suis Samuel.</h1>
          <p className="wel-role">{profile.title} · {profile.subtitle}</p>
          <p className="wel-text">{profile.tagline}</p>
          <div className="wel-links">
            <button className="link-btn" onClick={() => os.openExternal(profile.github)}>
              <Icon name="github" /> github.com/{profile.githubUser}
            </button>
            <button className="link-btn" onClick={() => os.openExternal(profile.linkedin)}>
              <Icon name="linkedin" /> LinkedIn
            </button>
            <span className="wel-loc"><Icon name="pin" /> {profile.location}</span>
          </div>
        </div>
      </header>

      <div className="wel-body">
        <section className="wel-section">
          <h2>Bienvenue dans mon portfolio</h2>
          <p>
            Vous ne visitez pas une page : vous démarrez un système. Ce bureau, son terminal et ses{' '}
            {projects.length} projets sont une façon différente de présenter mon parcours
            d’ingénieur en génie logiciel et ma passion pour la cybersécurité. Tout est cliquable,
            explorable et — je l’espère — agréable à parcourir.
          </p>
          <div className="wel-shortcuts">
            {SHORTCUTS.map((s) => (
              <button
                key={s.app}
                className="wel-shortcut"
                onClick={() =>
                  os.openApp(s.app, s.app === 'files' ? { path: '/home/samuel' } : {})
                }
              >
                <span className="wel-shortcut-ico"><Icon name={s.icon} /></span>
                <span>
                  <b>{s.label}</b>
                  <small>{s.desc}</small>
                </span>
                <Icon name="forward" className="wel-arrow" />
              </button>
            ))}
          </div>
        </section>

        <section className="wel-section">
          <h2>Trois façons de commencer</h2>
          <div className="wel-tips">
            {TIPS.map((t) => (
              <div className="wel-tip" key={t.title}>
                <span className="wel-tip-ico"><Icon name={t.icon} /></span>
                <b>{t.title}</b>
                <p>{t.text}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <footer className="wel-foot">
        <span>Samuel OS {system.version} · React + Express · inspiré de Parrot GNU/Linux</span>
        <div className="wel-foot-actions">
          <button className="link-btn" onClick={() => os.openApp('about')}>
            <Icon name="info" /> À propos
          </button>
          <button className="link-btn" onClick={() => os.closeWindow(win.id)}>
            Fermer
          </button>
        </div>
      </footer>
    </div>
  );
}
