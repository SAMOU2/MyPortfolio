import React, { useEffect, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { profile, projects, system, techChart, stats, daysSince } from '../os/data.js';
import { Donut } from '../components/Charts.jsx';

function useMeter(base, spread) {
  const [value, setValue] = useState(base);
  useEffect(() => {
    const t = setInterval(() => {
      setValue(Math.max(6, Math.min(96, base + (Math.random() - 0.5) * spread)));
    }, 1800);
    return () => clearInterval(t);
  }, [base, spread]);
  return Math.round(value);
}

export default function SystemApp({ win }) {
  const os = useOS();
  const cpu = useMeter(27, 30);
  const ram = useMeter(41, 16);
  const net = useMeter(8, 22);
  const [api, setApi] = useState(null);

  useEffect(() => {
    os.setWindowTitle(win.id, 'Moniteur système — Samuel OS');
    let alive = true;
    fetch('/api/status')
      .then((r) => r.json())
      .then((d) => alive && setApi(d))
      .catch(() => alive && setApi({ status: 'offline' }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const uptime = api?.uptimeSeconds
    ? `${Math.floor(api.uptimeSeconds / 3600)} h ${String(Math.floor((api.uptimeSeconds % 3600) / 60)).padStart(2, '0')} min`
    : '—';

  return (
    <div className="sys">
      <header className="sys-head">
        <div className="sys-title">
          <span className="sys-ico"><Icon name="chart" /></span>
          <div>
            <h2>Moniteur système</h2>
            <p>Samuel OS · {system.distro}</p>
          </div>
        </div>
        <div className={'api-pill ' + (api?.status === 'online' ? 'on' : api ? 'off' : '')}>
          <i />
          {api ? (api.status === 'online' ? 'Service du portfolio en ligne' : 'API hors ligne') : 'Connexion à l’API…'}
        </div>
      </header>

      <div className="sys-stats">
        <div className="stat-card">
          <span className="stat-ico"><Icon name="projects" /></span>
          <b>{projects.length}</b>
          <span>Projets</span>
        </div>
        <div className="stat-card">
          <span className="stat-ico"><Icon name="book" /></span>
          <b>{stats.years}</b>
          <span>Années d’étude</span>
        </div>
        <div className="stat-card">
          <span className="stat-ico"><Icon name="github" /></span>
          <b>{stats.pulls}</b>
          <span>Pull requests</span>
        </div>
        <div className="stat-card">
          <span className="stat-ico"><Icon name="clock" /></span>
          <b>{daysSince(profile.startDate)}</b>
          <span>Jours d’expérience</span>
        </div>
      </div>

      <div className="sys-grid">
        <section className="sys-panel">
          <h3><Icon name="cpu" /> Ressources</h3>
          <div className="meters">
            <div className="meter">
              <div className="meter-head"><span>Processeur</span><b>{cpu} %</b></div>
              <div className="meter-bar"><i style={{ width: cpu + '%' }} /></div>
              <small>{system.cpu}</small>
            </div>
            <div className="meter">
              <div className="meter-head"><span>Mémoire</span><b>{ram} %</b></div>
              <div className="meter-bar"><i style={{ width: ram + '%' }} /></div>
              <small>{((ram / 100) * 16).toFixed(1).replace('.', ',')} Gio / 16 Gio</small>
            </div>
            <div className="meter">
              <div className="meter-head"><span>Réseau</span><b>{net} %</b></div>
              <div className="meter-bar"><i style={{ width: net + '%' }} /></div>
              <small>wlan0 · 42,6 Mio/s</small>
            </div>
            <div className="meter">
              <div className="meter-head"><span>Disque</span><b>38 %</b></div>
              <div className="meter-bar"><i style={{ width: '38%' }} /></div>
              <small>186 Gio / 512 Gio · NVMe</small>
            </div>
          </div>
        </section>

        <section className="sys-panel">
          <h3><Icon name="palette" /> Technologies utilisées</h3>
          <div className="donut-wrap">
            <Donut data={techChart} size={196} thickness={24} />
            <ul className="donut-legend">
              {techChart.map((t) => (
                <li key={t.label}>
                  <span style={{ background: t.color }} />
                  {t.label}
                  <b>{t.value} %</b>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="sys-panel">
          <h3><Icon name="monitor" /> Informations système</h3>
          <dl className="sys-info">
            <div><dt>Utilisateur</dt><dd>{profile.user}@{profile.host}</dd></div>
            <div><dt>Système</dt><dd>{system.distro}</dd></div>
            <div><dt>Noyau</dt><dd>{system.kernel}</dd></div>
            <div><dt>Bureau</dt><dd>{system.desktop} · {system.wm}</dd></div>
            <div><dt>Shell</dt><dd>{system.shell}</dd></div>
            <div><dt>Processeur</dt><dd>{system.cpu}</dd></div>
            <div><dt>Mémoire</dt><dd>{system.ram}</dd></div>
            <div><dt>Disque</dt><dd>{system.disk}</dd></div>
            <div><dt>Interface</dt><dd>Samuel OS 7.5</dd></div>
            <div><dt>Services</dt><dd>Portfolio · Node {api?.node || '—'}</dd></div>
            <div><dt>Uptime serveur</dt><dd>{uptime}</dd></div>
            <div><dt>Messages reçus</dt><dd>{api?.messages ?? '—'}</dd></div>
          </dl>
        </section>

        <section className="sys-panel">
          <h3><Icon name="shield" /> État de la session</h3>
          <div className="sys-health">
            <div className="health-row ok"><Icon name="check" /><span>Pare-feu</span><b>Actif</b></div>
            <div className="health-row ok"><Icon name="check" /><span>AnonSurf</span><b>Inactif (démo)</b></div>
            <div className="health-row ok"><Icon name="check" /><span>Portfolio</span><b>Opérationnel</b></div>
            <div className="health-row ok"><Icon name="check" /><span>Service du portfolio</span><b>{api?.status === 'online' ? 'En ligne' : 'Hors ligne'}</b></div>
          </div>
          <p className="sys-note">
            Ce système est une mise en scène du portfolio de {profile.fullName}. Aucune analyse
            réseau réelle n’est effectuée.
          </p>
          <div className="sys-actions">
            <button className="btn btn-sm btn-primary" onClick={() => os.openApp('terminal', { cwd: '/home/samuel' })}>
              <Icon name="terminal" /> Ouvrir le terminal
            </button>
            <button className="btn btn-sm btn-ghost" onClick={() => os.openApp('about')}>
              <Icon name="info" /> À propos
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
