import React, { useEffect, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { profile, techChart, stats, daysSince } from '../os/data.js';
import { Donut } from '../components/Charts.jsx';
import { getClient } from '../os/client.js';
import { getUserName } from '../os/session.js';
import {
  bytes,
  duration,
  powerPollMs,
  useConnectionTest,
  useSystemInfo
} from '../os/sysinfo.js';
import { useLang } from '../os/i18n.js';

export default function SystemApp({ win }) {
  const { t } = useLang();
  const os = useOS();
  /* le mode d'énergie choisi dans le centre de contrôle change réellement
     la fréquence de lecture des mesures du serveur */
  const { data: host, error: hostError, reload } = useSystemInfo(powerPollMs(os.prefs.powerMode));
  const { data: test, run } = useConnectionTest();

  useEffect(() => {
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [api, setApi] = useState(null);
  /* informations réelles de l'appareil du visiteur (API du navigateur) */
  const [client, setClient] = useState(null);
  const [visitor, setVisitor] = useState('');

  useEffect(() => {
    let alive = true;
    getClient()
      .then((c) => alive && setClient(c))
      .catch(() => {});
    setVisitor(getUserName() || profile.display);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    os.setWindowTitle(win.id, 'Moniteur système');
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
  const cpuPercent = host && host.cpu ? Number(host.cpu.percent) || 0 : 0;
  const cpuText = cpuPercent.toLocaleString(undefined, { maximumFractionDigits: 1 });
  const memPercent = host && host.memory ? host.memory.percent : 0;
  const diskPercent = host && host.disk ? host.disk.percent : 0;
  const coreCount = host && host.cpu ? host.cpu.cores : 0;

  return (
    <div className="sys">
      <header className="sys-head">
        <div className="sys-title">
          <span className="sys-ico"><Icon name="chart" /></span>
          <div>
            <h2>{t('Moniteur système')}</h2>
          </div>
        </div>
      </header>

      <div className="sys-stats">
        <div className="stat-card">
          <span className="stat-ico"><Icon name="projects" /></span>
          <b>{os.projects.length}</b>
          <span>Projets</span>
        </div>
        <div className="stat-card">
          <span className="stat-ico"><Icon name="book" /></span>
          <b>{stats.years}</b>
          <span>{t('Années d’étude')}</span>
        </div>
        <div className="stat-card">
          <span className="stat-ico"><Icon name="github" /></span>
          <b>{stats.pulls}</b>
          <span>Pull requests</span>
        </div>
        <div className="stat-card">
          <span className="stat-ico"><Icon name="clock" /></span>
          <b>{daysSince(profile.startDate)}</b>
          <span>{t('Jours d’expérience')}</span>
        </div>
      </div>

      <div className="sys-grid">
        <section className="sys-panel">
          <h3><Icon name="cpu" />{t('Ressources mesurées')}</h3>
          <div className="meters">
            <div className="meter">
              <div className="meter-head"><span>{t('Processeur')}</span><b>{cpuText} %</b></div>
              <div className="meter-bar"><i style={{ width: Math.max(0, Math.min(100, cpuPercent)) + '%' }} /></div>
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
        </section>

        <section className="sys-panel">
          <h3><Icon name="palette" />{t('Technologies utilisées')}</h3>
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
          <h3><Icon name="monitor" />{t('Informations système')}</h3>
          <dl className="sys-info">
            <div>
              <dt>{t('Serveur (hôte)')}</dt>
              <dd>{host ? `${host.host.user}@${host.host.hostname}` : '—'}</dd>
            </div>
            <div><dt>Système</dt><dd>{host ? host.host.distro : '—'}</dd></div>
            <div><dt>{t('Noyau')}</dt><dd>{host ? `${host.host.kernel} · ${host.host.arch}` : '—'}</dd></div>
            <div><dt>Shell</dt><dd>{host ? host.host.shell : '—'}</dd></div>
            <div><dt>{t('Processeur')}</dt><dd>{host ? host.cpu.model : '—'}</dd></div>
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
            <div><dt>{t('Node du serveur')}</dt><dd>{host ? host.host.node : '—'}</dd></div>
            <div><dt>{t('Uptime serveur')}</dt><dd>{uptime}</dd></div>
            <div><dt>{t('Messages reçus')}</dt><dd>{api?.messages ?? '—'}</dd></div>
          </dl>
          <div className="sys-actions">
            <button
              className="btn btn-sm btn-ghost"
              onClick={() => {
                reload();
                run();
              }}
            >
              <Icon name="refresh" />{t('Actualiser les mesures')}</button>
          </div>
        </section>

        <section className="sys-panel">
          <h3><Icon name="user" />{t('Votre machine (visiteur)')}</h3>
          <dl className="sys-info">
            <div>
              <dt>{t('Utilisateur')}</dt>
              <dd>{visitor || '—'}</dd>
            </div>
            <div>
              <dt>Système</dt>
              <dd>{client ? [client.os, client.osVersion].filter(Boolean).join(' ') || '—' : '—'}</dd>
            </div>
            <div>
              <dt>Navigateur</dt>
              <dd>{client ? [client.browser, client.browserVersion].filter(Boolean).join(' ') || '—' : '—'}</dd>
            </div>
            <div>
              <dt>{t('Écran')}</dt>
              <dd>
                {client && client.screen
                  ? `${client.screen.width}×${client.screen.height} px · densité ${client.screen.dpr}`
                  : '—'}
              </dd>
            </div>
            <div>
              <dt>{t('Cœurs logiques')}</dt>
              <dd>{client && client.cores ? client.cores : 'non exposés'}</dd>
            </div>
            <div>
              <dt>{t('Mémoire (navigateur)')}</dt>
              <dd>{client && client.memoryGB ? `≈ ${client.memoryGB} Gio` : 'non exposée'}</dd>
            </div>
            <div>
              <dt>{t('Fuseau horaire')}</dt>
              <dd>{client && client.timezone ? client.timezone : '—'}</dd>
            </div>
            <div>
              <dt>{t('Langues')}</dt>
              <dd>{client && client.languages.length ? client.languages.join(' · ') : '—'}</dd>
            </div>
          </dl>
        </section>

        <section className="sys-panel">
          <h3><Icon name="shield" />{t('État de la session')}</h3>
          <div className="sys-health">
            <div className={'health-row' + (host ? ' ok' : '')}>
              <Icon name={host ? 'check' : 'warning'} />
              <span>{t('Mesures système')}</span>
              <b>{host ? 'disponibles' : hostError ? 'indisponibles' : '…'}</b>
            </div>
            <div className={'health-row' + (api?.status === 'online' ? ' ok' : '')}>
              <Icon name={api?.status === 'online' ? 'check' : 'warning'} />
              <span>{t('API du portfolio')}</span>
              <b>{api?.status === 'online' ? 'en ligne' : 'hors ligne'}</b>
            </div>
            <div className={'health-row' + (test && test.reachable ? ' ok' : '')}>
              <Icon name={test && test.reachable ? 'check' : 'warning'} />
              <span>{t('Connexions sortantes')}</span>
              <b>{test ? `${test.reachable}/${test.total}` : '—'}</b>
            </div>
            <div className={'health-row' + (host && host.network.interface ? ' ok' : '')}>
              <Icon name={host && host.network.interface ? 'check' : 'warning'} />
              <span>{t('Interface réseau')}</span>
              <b>{host && host.network.interface ? host.network.interface : 'aucune'}</b>
            </div>
          </div>
          <div className="sys-actions">
            <button className="btn btn-sm btn-primary" onClick={() => os.openApp('terminal', { cwd: '/home/samuel' })}>
              <Icon name="terminal" />{t('Ouvrir le terminal')}</button>
            <button className="btn btn-sm btn-ghost" onClick={() => os.openApp('network')}>
              <Icon name="network" /> Réseau
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
