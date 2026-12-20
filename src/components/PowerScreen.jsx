import React, { useState } from 'react';
import Icon from '../os/icons.jsx';
import { profile } from '../os/data.js';

export function OffScreen() {
  return (
    <div className="power-screen off">
      <img src="/assets/parrot.png" alt="" className="power-logo" />
      <h1>Système arrêté</h1>
      <p>Merci de votre visite. Il est maintenant possible de fermer cet onglet.</p>
      <div className="power-actions">
        <button className="btn btn-primary" onClick={() => window.location.reload()}>
          <Icon name="power" /> Rallumer
        </button>
        <a className="btn btn-ghost" href={'mailto:' + profile.email}>
          <Icon name="mail" /> Écrire à Samuel
        </a>
      </div>
      <span className="power-credit">Samuel OS · Parrot GNU/Linux 6.2</span>
    </div>
  );
}

export function SleepScreen({ onWake }) {
  const [t] = useState(() => new Date());
  return (
    <div className="power-screen sleep" onClick={onWake}>
      <div className="sleep-moon">
        <Icon name="clock" />
      </div>
      <h1>Veille</h1>
      <p>Cliquez n’importe où pour réveiller la session.</p>
      <span className="sleep-time">
        {t.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
      </span>
    </div>
  );
}
