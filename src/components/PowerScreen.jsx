import React, { useEffect, useState } from 'react';
import Icon from '../os/icons.jsx';
import { profile } from '../os/data.js';
import { useLang } from '../os/i18n.js';

export function OffScreen() {
  const { t } = useLang();
  return (
    <div className="power-screen off">
      <img src="/assets/samuel-circle-192.png" alt="" className="power-logo" />
      <h1>{t('Système arrêté')}</h1>
      <p>{t('Merci de votre visite. Il est maintenant possible de fermer cet onglet.')}</p>
      <div className="power-actions">
        <button className="btn btn-primary" onClick={() => window.location.reload()}>
          <Icon name="power" /> Rallumer
        </button>
        <a className="btn btn-ghost" href={'mailto:' + profile.email}>
          <Icon name="mail" />{t('Écrire à Samuel')}</a>
      </div>
    </div>
  );
}

export function SleepScreen({ onWake }) {
  const { t, lang } = useLang();
  /* l'horloge de veille avance vraiment (elle était figée à l'ouverture) */
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div
      className="power-screen sleep"
      onClick={onWake}
      role="button"
      tabIndex={0}
      aria-label={t('Réveiller la session')}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onWake();
      }}
    >
      <div className="sleep-moon">
        <Icon name="clock" />
      </div>
      <h1>{t('Veille')}</h1>
      <p>{t('Cliquez n’importe où pour réveiller la session.')}</p>
      <span className="sleep-time">
        {now.toLocaleTimeString(lang === 'en' ? 'en-GB' : 'fr-FR', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        })}
      </span>
    </div>
  );
}
