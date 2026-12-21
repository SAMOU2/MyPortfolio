import React, { useEffect, useMemo, useState } from 'react';
import { useOS } from '../os/os.jsx';
import { getClient } from '../os/client.js';
import { useLang } from '../os/i18n.js';

/* Démarrage façon console : chaque ligne décrit réellement la machine du
   visiteur (système, navigateur, écran, langue, fuseau, cœurs, réseau),
   lue via les API du navigateur. Aucune valeur n'est décorative. */
function buildBoot(client) {
  if (!client) {
    return [{ cmd: 'uname -srm', out: 'lecture de la session…' }];
  }

  const osLabel = [client.os, client.osVersion].filter(Boolean).join(' ') || 'système inconnu';
  const cores = client.cores ? `${client.cores} cœurs logiques` : 'cœurs non exposés';
  const lines = [
    { cmd: 'uname -srm', out: `${osLabel}${client.arch ? ' ' + client.arch : ''} · ${client.type}` },
    {
      cmd: 'echo "$BROWSER"',
      out: [client.browser, client.browserVersion].filter(Boolean).join(' ') || 'navigateur inconnu'
    }
  ];

  if (client.screen) {
    lines.push({
      cmd: 'xdpyinfo | grep dimensions',
      out: `${client.screen.width}x${client.screen.height} px · densité ${client.screen.dpr}`
    });
  }
  if (client.languages.length) {
    lines.push({
      cmd: 'locale | grep LANG',
      out: `LANG=${client.languages[0]} · langues : ${client.languages.join(', ')}`
    });
  }
  if (client.timezone) {
    lines.push({
      cmd: 'timedatectl | grep "Time zone"',
      out: `Time zone: ${client.timezone} · ${client.time} (heure locale)`
    });
  }
  lines.push({
    cmd: 'nproc && free -h',
    out: `${cores}${client.memoryGB ? ` · ${client.memoryGB} Gio annoncés par le navigateur` : ''}`
  });

  const net = client.connection || {};
  lines.push({
    cmd: 'networkctl status | grep State',
    out: client.online === false
      ? 'hors ligne'
      : ['connecté', net.type ? net.type : '', typeof net.downlink === 'number' ? net.downlink + ' Mb/s' : '']
          .filter(Boolean)
          .join(' · ')
  });

  return lines;
}

export default function Boot({ onDone }) {
  const { t } = useLang();
  const os = useOS();
  const [progress, setProgress] = useState(0);
  const [client, setClient] = useState(null);
  const lines = useMemo(() => buildBoot(client), [client]);

  useEffect(() => {
    let alive = true;
    getClient().then((info) => {
      if (alive) setClient(info);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const durationMs = 2400;
    const start = Date.now();
    let end;
    const timer = setInterval(() => {
      const ratio = Math.min(1, (Date.now() - start) / durationMs);
      setProgress(Math.round(ratio * 100));
      if (ratio >= 1) {
        clearInterval(timer);
        end = setTimeout(onDone, 260);
      }
    }, 50);
    return () => {
      clearInterval(timer);
      clearTimeout(end);
    };
  }, [onDone]);

  const revealed = Math.min(lines.length, Math.floor((progress / 100) * (lines.length + 1)));
  const done = progress >= 100 && !!client;

  return (
    <div className="boot boot-bash">
      <div className="bash-term" role="log" aria-label={t('Démarrage du système')}>
        <div className="bash-body">
          <p className="bash-line bash-kernel">
            <span className="bash-tag">[ 0.000000 ]</span>{' '}
            <span className="bash-cmd">
              {client
                ? `samuel-os · session visiteur — ${client.os}${client.arch ? ' (' + client.arch + ')' : ''}`
                : 'samuel-os · lecture de la session…'}
            </span>
          </p>
          <p className="bash-line bash-kernel">
            <span className="bash-tag">[ 0.000000 ]</span>{' '}
            <span className="bash-cmd">
              Command line: session=visiteur{client && client.languages[0] ? ` lang=${client.languages[0]}` : ''}
              {client && client.timezone ? ` tz=${client.timezone}` : ''} samuel-os=1
            </span>
          </p>
          <p className="bash-line">
            <span className="bash-prompt">root@samuel-os</span>
            <span className="bash-path">~#</span>
            <span className="bash-cmd">bash /usr/local/bin/samuel-os-boot</span>
          </p>
          {lines.slice(0, revealed).map((l, i) => (
            <div className="bash-block" key={i}>
              <p className="bash-line">
                <span className="bash-prompt">root@samuel-os</span>
                <span className="bash-path">~#</span>
                <span className="bash-cmd">{l.cmd}</span>
              </p>
              {String(l.out)
                .split('\n')
                .map((o, k) => (
                  <p className="bash-out" key={k}>{o}</p>
                ))}
            </div>
          ))}
          {progress < 100 && <span className="bash-cursor">▍</span>}
          {done && (
            <p className="bash-status">
              <span className="bash-ok">[ OK ]</span> session prête — {os.projects.length} projets ·{' '}
              {client ? client.os : ''} · {client ? client.browser : ''}
            </p>
          )}
        </div>
      </div>

      <div className="bash-bar">
        <span style={{ width: progress + '%' }} />
      </div>
    </div>
  );
}
