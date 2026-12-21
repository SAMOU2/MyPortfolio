import React, { useEffect } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { useLang } from '../os/i18n.js';
import { getUserName } from '../os/session.js';
import { profile } from '../os/data.js';

/* Accès rapide : une tuile par application utile au premier regard. */
const SHORTCUTS = [
  { app: 'projects', icon: 'projects', label: 'Projets', desc: '7 réalisations' },
  { app: 'terminal', icon: 'terminal', label: 'Terminal', desc: 'Shell interactif' },
  { app: 'browser', icon: 'globe', label: 'Navigateur', desc: 'Recherche & liens réels' },
  { app: 'cv', icon: 'pdf', label: 'CV', desc: 'Imprimable' },
  { app: 'contact', icon: 'mail', label: 'Contact', desc: 'Formulaire' },
  { app: 'files', icon: 'folder', label: 'Fichiers', desc: 'Dossier personnel', args: { path: '/home/samuel' } }
];

/* Trois premiers pas, dans l'ordre où on les découvre. */
const TIPS = [
  {
    icon: 'folder',
    title: 'Explorez les dossiers',
    text: 'Double-cliquez sur « Dossier personnel » pour parcourir Documents → Projets.'
  },
  {
    icon: 'terminal',
    title: 'Utilisez le terminal',
    text: 'Tapez « help » pour découvrir les commandes, « neofetch » pour le système.'
  },
  {
    icon: 'palette',
    title: 'Personnalisez le bureau',
    text: 'Clic droit sur le fond ou menu Système → Paramètres : 6 thèmes disponibles.'
  }
];

export default function Welcome({ win }) {
  const os = useOS();
  const { t } = useLang();

  useEffect(() => {
    os.setWindowTitle(win.id, 'Bienvenue');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const name = getUserName();
  const tags = [profile.title, ...profile.subtitle.split('·').map((s) => s.trim())].filter(Boolean);

  return (
    <div className="wel">
      <header className="wel-hero">
        <figure className="wel-avatar">
          <img src={profile.photo} alt={profile.display} />
        </figure>

        <div className="wel-id">
          <p className="wel-hello">{name ? `Bonjour ${name}` : t('Bonjour')}</p>
          <h1 className="wel-title">{t('je suis Samuel.')}</h1>
          <ul className="wel-tags">
            {tags.map((tag) => (
              <li className="wel-tag" key={tag}>{t(tag)}</li>
            ))}
          </ul>
          <p className="wel-text">{t(profile.tagline)}</p>
          <div className="wel-cta">
            <button className="wel-btn primary" type="button" onClick={() => os.openApp('terminal')}>
              <Icon name="terminal" /> {t('Ouvrir le terminal')}
            </button>
            <button className="wel-btn" type="button" onClick={() => os.openApp('projects')}>
              <Icon name="projects" /> {t('Voir les projets')}
            </button>
          </div>
        </div>
      </header>

      <section className="wel-section">
        <h2>{t('Accès rapide')}</h2>
        <div className="wel-shortcuts">
          {SHORTCUTS.map((s) => (
            <button
              key={s.app}
              type="button"
              className="wel-shortcut"
              onClick={() => os.openApp(s.app, s.args || {})}
            >
              <span className="wel-shortcut-ico"><Icon name={s.icon} /></span>
              <span className="wel-shortcut-txt">
                <b>{t(s.label)}</b>
                <small>{t(s.desc)}</small>
              </span>
              <Icon name="forward" className="wel-arrow" />
            </button>
          ))}
        </div>
      </section>

      <section className="wel-section">
        <h2>{t('Trois façons de commencer')}</h2>
        <ol className="wel-tips">
          {TIPS.map((tip, i) => (
            <li className="wel-tip" key={tip.title}>
              <span className="wel-tip-ico"><Icon name={tip.icon} /></span>
              <span className="wel-tip-num">{String(i + 1).padStart(2, '0')}</span>
              <b>{t(tip.title)}</b>
              <p>{t(tip.text)}</p>
            </li>
          ))}
        </ol>
      </section>

      <footer className="wel-foot">
        <div className="wel-foot-actions">
          <button className="link-btn" type="button" onClick={() => os.openApp('about')}>
            <Icon name="info" /> {t('À propos')}
          </button>
          <button className="link-btn" type="button" onClick={() => os.closeWindow(win.id)}>
            {t('Fermer')}
          </button>
        </div>
      </footer>
    </div>
  );
}
