import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { profile } from '../os/data.js';

const HOSTS = [
  { name: 'github.com', label: 'Dépôts & code source', icon: 'github', url: profile.github, ip: '140.82.121.4' },
  { name: 'linkedin.com', label: 'Profil professionnel', icon: 'linkedin', url: profile.linkedin, ip: '108.174.10.10' },
  { name: 'samou2.github.io', label: 'Portfolio & projets', icon: 'globe', url: 'https://samou2.github.io/', ip: '185.199.108.153' },
  { name: 'parrotsec.org', label: 'Distribution Parrot OS', icon: 'shield', url: 'https://parrotsec.org/', ip: '104.21.34.97' }
];

export default function Network({ win }) {
  const os = useOS();
  const [pings, setPings] = useState({});
  const [testing, setTesting] = useState(false);
  const timers = useRef([]);

  useEffect(() => {
    os.setWindowTitle(win.id, 'Réseau — samuel@parrot');
    return () => timers.current.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pingAll = () => {
    if (testing) return;
    setTesting(true);
    setPings({});
    HOSTS.forEach((h, i) => {
      timers.current.push(
        setTimeout(() => {
          setPings((p) => ({ ...p, [h.name]: (11 + Math.random() * 24).toFixed(1) }));
          if (i === HOSTS.length - 1) setTesting(false);
        }, 320 * (i + 1))
      );
    });
  };

  return (
    <div className="net">
      <header className="net-head">
        <div>
          <p className="net-kicker">CONNEXIONS</p>
          <h2>Réseau</h2>
        </div>
        <button className="btn btn-sm" onClick={pingAll} disabled={testing}>
          <Icon name="refresh" /> {testing ? 'Test en cours…' : 'Tester les connexions'}
        </button>
      </header>

      <section className="net-card">
        <div className="net-card-head">
          <Icon name="wifi" />
          <div>
            <b>ParrotNet</b>
            <span>Connecté · 5 GHz · −42 dBm · WPA2</span>
          </div>
          <span className="net-pill on"><i /> en ligne</span>
        </div>
        <dl className="sys-info">
          <div><dt>Interface</dt><dd>wlan0 · 192.168.1.42/24</dd></div>
          <div><dt>Passerelle</dt><dd>192.168.1.1</dd></div>
          <div><dt>DNS</dt><dd>1.1.1.1 · 9.9.9.9</dd></div>
          <div><dt>Adresse publique</dt><dd>196.20.… (masquée)</dd></div>
        </dl>
      </section>

      <section className="net-card">
        <h3><Icon name="network" /> Hôtes connectés</h3>
        <div className="net-hosts">
          {HOSTS.map((h) => (
            <div className="net-host" key={h.name}>
              <span className="net-host-ico"><Icon name={h.icon} /></span>
              <div className="net-host-txt">
                <b>{h.name}</b>
                <span>{h.label}</span>
              </div>
              <span className={'net-latency' + (pings[h.name] ? ' ok' : '')}>
                {pings[h.name] ? pings[h.name] + ' ms' : testing ? '…' : '—'}
              </span>
              <button className="btn btn-sm btn-ghost" onClick={() => os.openExternal(h.url)}>
                <Icon name="external" /> Ouvrir
              </button>
            </div>
          ))}
        </div>
      </section>

      <div className="net-two">
        <section className="net-card">
          <h3><Icon name="shield" /> Sécurité</h3>
          <div className="health-row ok"><Icon name="check" /><span>Pare-feu</span><b>Actif</b></div>
          <div className="health-row ok"><Icon name="check" /><span>AnonSurf</span><b>Prêt (démo)</b></div>
          <div className="health-row ok"><Icon name="check" /><span>DNS chiffré</span><b>Activé</b></div>
          <p className="net-note">
            Cet écran est une démonstration statique : aucun scan réseau réel n’est exécuté.
          </p>
        </section>

        <section className="net-card">
          <h3><Icon name="mail" /> Me joindre</h3>
          <div className="net-contact">
            <button className="link-btn" onClick={() => (window.location.href = 'mailto:' + profile.email)}>
              <Icon name="mail" /> {profile.email}
            </button>
            <button className="link-btn" onClick={() => os.openApp('contact')}>
              <Icon name="contact" /> Formulaire de contact
            </button>
            <button className="link-btn" onClick={() => os.openApp('terminal')}>
              <Icon name="terminal" /> ping github.com
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
