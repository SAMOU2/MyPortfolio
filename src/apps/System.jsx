import React, { useEffect, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { profile, projects, techChart, stats, daysSince } from '../os/data.js';
import { Donut } from '../components/Charts.jsx';
import { bytes, duration, useConnectionTest, useSystemInfo } from '../os/sysinfo.js';

export default function SystemApp({ win }) {
  const os = useOS();
  const { data: host, error: hostError, reload } = useSystemInfo(6000);
  const { data: test, run } = useConnectionTest();

  useEffect(() => {
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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

  const uptime = host && host.host ? duration(host.host.uptime) : '—';
  const cpuPercent = host && host.cpu ? host.cpu.percent : 0;
  const memPercent = host && host.memory ? host.memory.percent : 0;
  const diskPercent = host && host.disk ? host.disk.percent : 0;
  const coreCount = host && host.cpu ? host.cpu.cores : 0;

  return (
    <div className="sys">
      <header className="sys-head">
        <div className="sys-title">
          <span className="sys-ico"><Icon name="chart" /></span>
          <div>
            <h2>Moniteur système</h2>
          </div>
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
          <h3><Icon name="cpu" /> Ressources mesurées</h3>
          <div className="meters">
            <div className="meter">
              <div className="meter-head"><span>Processeur</span><b>{cpuPercent} %</b></div>
              <div className="meter-bar"><i style={{ width: cpuPercent + '%' }} /></div>
              <small>
                {host ? `${host.cpu.model} · ${coreCount} cœurs · charge ${host.cpu.load.join(' / ')}` : hostError || '—'}
              </small>
            </div>
            <div className="meter">
              <div className="meter-head"><span>Mémoire</span><b>{memPercent} %</b></div>
              <div className="meter-bar"><i style={{ width: memPercent + '%' }} /></div>
              <small>
                {host ? `${bytes(host.memory.used)} / ${bytes(host.memory.total)}` : '—'}
              </small>
            </div>
            <div className="meter">
              <div className="meter-head"><span>Disque</span><b>{diskPercent} %</b></div>
              <div className="meter-bar"><i style={{ width: diskPercent + '%' }} /></div>
              <small>
                {host ? `${bytes(host.disk.used)} / ${bytes(host.disk.total)} · ${host.disk.filesystem || host.disk.mount}` : '—'}
              </small>
            </div>
            <div className="meter">
              <div className="meter-head"><span>Réseau</span><b>{test ? `${test.reachable}/${test.total}` : '—'}</b></div>
              <div className="meter-bar">
                <i style={{ width: test ? Math.round((test.reachable / test.total) * 100) + '%' : '0%' }} />
              </div>
              <small>
                {host && host.network && host.network.interface
                  ? `${host.network.interface} · ${host.network.ip} · latence ${test && test.averageMs != null ? test.averageMs + ' ms' : '—'}`
                  : 'aucune interface mesurée'}
              </small>
            </div>
          </div>
          <p className="sys-note">
            Relevés exécutés sur le serveur (<code>bash</code> : <code>/proc</code>, <code>df</code>,{' '}
            <code>uname</code>) puis transmis par Express — rafraîchis toutes les 6 s.
          </p>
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
            <div>
              <dt>Utilisateur</dt>
              <dd>{host ? `${host.host.user}@${host.host.hostname}` : `${profile.user}@${profile.host}`}</dd>
            </div>
            <div><dt>Système</dt><dd>{host ? host.host.distro : '—'}</dd></div>
            <div><dt>Noyau</dt><dd>{host ? `${host.host.kernel} · ${host.host.arch}` : '—'}</dd></div>
            <div><dt>Shell</dt><dd>{host ? host.host.shell : '—'}</dd></div>
            <div><dt>Processeur</dt><dd>{host ? host.cpu.model : '—'}</dd></div>
            <div><dt>Mémoire</dt><dd>{host ? `${bytes(host.memory.total)} · ${coreCount} cœurs` : '—'}</dd></div>
            <div>
              <dt>Réseau</dt>
              <dd>
                {host && host.network.interface
                  ? `${host.network.interface} · ${host.network.ip}${host.network.prefix ? '/' + host.network.prefix : ''}`
                  : '—'}
              </dd>
            </div>
            <div><dt>Passerelle</dt><dd>{host && host.network.gateway ? host.network.gateway : '—'}</dd></div>
            <div><dt>DNS</dt><dd>{host && host.network.dns.length ? host.network.dns.join(' · ') : '—'}</dd></div>
            <div><dt>Node du serveur</dt><dd>{host ? host.host.node : '—'}</dd></div>
            <div><dt>Uptime serveur</dt><dd>{uptime}</dd></div>
            <div><dt>Messages reçus</dt><dd>{api?.messages ?? '—'}</dd></div>
          </dl>
          <div className="sys-actions">
            <button
              className="btn btn-sm btn-ghost"
              onClick={() => {
                reload();
                run();
              }}
            >
              <Icon name="refresh" /> Actualiser les mesures
            </button>
          </div>
        </section>

        <section className="sys-panel">
          <h3><Icon name="shield" /> État de la session</h3>
          <div className="sys-health">
            <div className={'health-row' + (host ? ' ok' : '')}>
              <Icon name={host ? 'check' : 'warning'} />
              <span>Mesures système</span>
              <b>{host ? 'disponibles' : hostError ? 'indisponibles' : '…'}</b>
            </div>
            <div className={'health-row' + (api?.status === 'online' ? ' ok' : '')}>
              <Icon name={api?.status === 'online' ? 'check' : 'warning'} />
              <span>API du portfolio</span>
              <b>{api?.status === 'online' ? 'en ligne' : 'hors ligne'}</b>
            </div>
            <div className={'health-row' + (test && test.reachable ? ' ok' : '')}>
              <Icon name={test && test.reachable ? 'check' : 'warning'} />
              <span>Connexions sortantes</span>
              <b>{test ? `${test.reachable}/${test.total}` : '—'}</b>
            </div>
            <div className={'health-row' + (host && host.network.interface ? ' ok' : '')}>
              <Icon name={host && host.network.interface ? 'check' : 'warning'} />
              <span>Interface réseau</span>
              <b>{host && host.network.interface ? host.network.interface : 'aucune'}</b>
            </div>
          </div>
          <p className="sys-note">
            Moniteur alimenté par les relevés réels du serveur : uptime {uptime}, noyau{' '}
            {host ? host.host.kernel : '—'}. Aucune valeur n’est simulée.
          </p>
          <div className="sys-actions">
            <button className="btn btn-sm btn-primary" onClick={() => os.openApp('terminal', { cwd: '/home/samuel' })}>
              <Icon name="terminal" /> Ouvrir le terminal
            </button>
            <button className="btn btn-sm btn-ghost" onClick={() => os.openApp('network')}>
              <Icon name="network" /> Réseau
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
