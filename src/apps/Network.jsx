import React, { useEffect } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { profile } from '../os/data.js';
import { clock, useConnectionTest, useNetworkInfo } from '../os/sysinfo.js';

export default function Network({ win }) {
  const os = useOS();
  const { data: net, error: netError, loading, reload } = useNetworkInfo();
  const { data: test, error: testError, testing, run } = useConnectionTest();

  useEffect(() => {
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (net && net.hostname) os.setWindowTitle(win.id, `Réseau — ${net.hostname}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [net && net.hostname]);

  const primary = net && net.primary;
  const online = Boolean(primary && primary.up && primary.ip);
  const dns = (net && net.dns) || [];
  const results = (test && test.results) || [];
  const measured = net ? clock(net.measuredAt) : null;

  return (
    <div className="net">
      <header className="net-head">
        <div>
          <p className="net-kicker">CONNEXIONS · MESURES RÉELLES</p>
          <h2>Réseau</h2>
        </div>
        <button
          className="btn btn-sm"
          onClick={() => {
            reload();
            run();
          }}
          disabled={testing || loading}
        >
          <Icon name="refresh" /> {testing ? 'Test en cours…' : 'Tester les connexions'}
        </button>
      </header>

      {(netError || testError) && (
        <section className="net-card net-error">
          <h3><Icon name="warning" /> Service de mesure indisponible</h3>
          <p className="net-note">
            {netError || testError} — les valeurs affichées proviennent du serveur Express ; lancez-le
            avec <code>npm start</code> pour obtenir les informations de la machine.
          </p>
        </section>
      )}

      <section className="net-card">
        <div className="net-card-head">
          <Icon name="network" />
          <div>
            <b>{net ? net.hostname : loading ? 'Lecture du système…' : 'Machine du serveur'}</b>
            <span>
              {net
                ? `${net.distro} · noyau ${net.kernel}`
                : netError
                  ? 'mesure indisponible'
                  : 'requête en cours'}
            </span>
          </div>
          <span className={'net-pill' + (online ? '' : ' off')}>
            <i /> {net ? (online ? 'en ligne' : 'hors ligne') : '…'}
          </span>
        </div>
        <dl className="sys-info">
          <div>
            <dt>Interface</dt>
            <dd>{primary ? `${primary.name} · ${primary.ip}/${primary.prefix}` : '—'}</dd>
          </div>
          <div><dt>Adresse MAC</dt><dd>{primary && primary.mac ? primary.mac : '—'}</dd></div>
          <div><dt>Passerelle</dt><dd>{net && net.gateway ? net.gateway : 'aucune route par défaut'}</dd></div>
          <div><dt>DNS</dt><dd>{dns.length ? dns.join(' · ') : 'aucun serveur configuré'}</dd></div>
          <div><dt>Wi-Fi</dt><dd>{net && net.wifi ? net.wifi.ssid : 'aucune interface sans fil'}</dd></div>
          <div>
            <dt>Mesuré à</dt>
            <dd>{measured || '—'}</dd>
          </div>
        </dl>
      </section>

      <section className="net-card">
        <h3>
          <Icon name="network" /> Hôtes testés
          {test && (
            <span className="net-summary">
              {test.reachable}/{test.total} joignables · moyenne {test.averageMs ?? '—'} ms
            </span>
          )}
        </h3>
        <div className="net-hosts">
          {(results.length ? results : []).map((h) => (
            <div className="net-host" key={h.host}>
              <span className="net-host-ico"><Icon name={h.icon} /></span>
              <div className="net-host-txt">
                <b>{h.host}</b>
                <span>
                  {h.ip ? h.ip : h.ok ? 'résolu' : h.error || 'injoignable'} · {h.label}
                </span>
              </div>
              <span className={'net-latency' + (h.ok ? ' ok' : ' bad')}>
                {h.ok ? h.ms + ' ms' : testing ? '…' : 'échec'}
              </span>
              <button className="btn btn-sm btn-ghost" onClick={() => os.openExternal(h.url)}>
                <Icon name="external" /> Ouvrir
              </button>
            </div>
          ))}
          {!results.length && (
            <p className="net-note">
              {testing
                ? 'Résolution DNS et poignée de main TCP en cours sur le serveur…'
                : testError
                  ? 'Le test n’a pas pu être exécuté : ' + testError
                  : 'Aucune mesure pour le moment.'}
            </p>
          )}
        </div>
        {test && (
          <p className="net-note">
            Test réel exécuté côté serveur : résolution DNS puis connexion TCP sur le port 443 de
            chaque hôte · {clock(test.testedAt)} · durée {test.durationMs} ms.
          </p>
        )}
      </section>

      <div className="net-two">
        <section className="net-card">
          <h3><Icon name="shield" /> État mesuré</h3>
          <div className={'health-row' + (online ? ' ok' : '')}>
            <Icon name={online ? 'check' : 'warning'} />
            <span>Interface réseau</span>
            <b>{online ? 'active' : 'inactive'}</b>
          </div>
          <div className={'health-row' + (dns.length ? ' ok' : '')}>
            <Icon name={dns.length ? 'check' : 'warning'} />
            <span>Résolveurs DNS</span>
            <b>{dns.length ? dns.length + ' configuré(s)' : 'aucun'}</b>
          </div>
          <div className={'health-row' + (test && test.reachable ? ' ok' : '')}>
            <Icon name={test && test.reachable ? 'check' : 'warning'} />
            <span>Hôtes joignables</span>
            <b>{test ? `${test.reachable}/${test.total}` : '—'}</b>
          </div>
          <div className={'health-row' + (test && test.averageMs ? ' ok' : '')}>
            <Icon name="clock" />
            <span>Latence moyenne</span>
            <b>{test && test.averageMs != null ? test.averageMs + ' ms' : '—'}</b>
          </div>
          <p className="net-note">
            Valeurs lues sur la machine du serveur (bash : <code>ip</code>, <code>cat</code>,
            <code>uname</code>) puis transmises par Express — aucune donnée n’est simulée.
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
            <button className="link-btn" onClick={() => os.openApp('terminal', { cwd: '/home/samuel' })}>
              <Icon name="terminal" /> Terminal réseau (ip, ping, nmap)
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
