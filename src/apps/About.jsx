import React, { useEffect } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { profile } from '../os/data.js';
import { bytes, duration, useSystemInfo } from '../os/sysinfo.js';
import { useLang } from '../os/i18n.js';

export default function About({ win }) {
  const { t } = useLang();
  const os = useOS();
  const { data: host } = useSystemInfo();

  useEffect(() => {
    os.setWindowTitle(win.id, 'À propos de Samou Megharba');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="about">
      <aside className="about-side">
        <img src="/assets/samuel-circle-192.png" alt={t('Photo de Samou Megharba')} className="about-logo" />
        <h2>Samou Megharba</h2>
        <div className="about-side-actions">
          <button className="btn btn-sm" onClick={() => os.openApp('terminal', { cwd: '/home/samuel' })}>
            <Icon name="terminal" /> Terminal
          </button>
          <button className="btn btn-sm btn-ghost" onClick={() => window.location.reload()}>
            <Icon name="restart" />{t('Rejouer le démarrage')}</button>
        </div>
      </aside>

      <div className="about-main">
        <section className="about-block">
          <h3><Icon name="user" /> {t('L’auteur')}</h3>
          <p>
            {t(
              '{title} — {subtitle}. Software engineering student at {uni}, passionate about building complete applications and about offensive security. Complete applications, analysis tools and a lot of coffee.',
              {
                title: t(profile.title),
                subtitle: t(profile.subtitle),
                uni: t(profile.university)
              }
            )}
          </p>
        </section>

        <section className="about-block">
          <h3><Icon name="monitor" />{t('Informations système')}</h3>
          <dl className="sys-info about-info">
            <div><dt>{t('Distribution')}</dt><dd>{host ? host.host.distro : '—'}</dd></div>
            <div><dt>{t('Noyau')}</dt><dd>{host ? `${host.host.kernel} · ${host.host.arch}` : '—'}</dd></div>
            <div><dt>{t('Hôte')}</dt><dd>{host ? `${host.host.user}@${host.host.hostname}` : '—'}</dd></div>
            <div><dt>{t('Shell')}</dt><dd>{host ? host.host.shell : '—'}</dd></div>
            <div><dt>{t('Processeur')}</dt><dd>{host ? `${host.cpu.model} · ${host.cpu.cores} cœurs` : '—'}</dd></div>
            <div><dt>{t('Mémoire')}</dt><dd>{host ? `${bytes(host.memory.used)} / ${bytes(host.memory.total)}` : '—'}</dd></div>
            <div><dt>{t('Disque')}</dt><dd>{host ? `${bytes(host.disk.used)} / ${bytes(host.disk.total)}` : '—'}</dd></div>
            <div><dt>Uptime</dt><dd>{host ? duration(host.host.uptime) : '—'}</dd></div>
          </dl>
        </section>

      </div>
    </div>
  );
}
