import React, { useEffect, useMemo, useState } from 'react';
import { projects, profile } from '../os/data.js';
import { bytes, duration, useSystemInfo } from '../os/sysinfo.js';

/* Démarrage façon console : les commandes et leurs sorties viennent du serveur
   (bash + Express). Aucune ligne n'est décorative. */
function buildBoot(host) {
  if (!host || !host.host) {
    return [
      { cmd: 'uname -srm', out: 'lecture du noyau…' },
      { cmd: 'hostname', out: 'lecture de l’hôte…' }
    ];
  }
  const h = host.host;
  const net = host.network || {};
  const iface = (net.interfaces || []).find((i) => i.name === net.interface);
  const shortDistro = h.distro.replace(/\s*\(.*\)$/, '');

  const lines = [
    { cmd: 'uname -srm', out: `${h.platform === 'win32' ? 'MINGW64_NT' : 'Linux'} ${h.kernel} ${h.arch}` },
    { cmd: 'hostname', out: h.hostname },
    { cmd: 'cat /etc/os-release | grep ^PRETTY_NAME', out: `PRETTY_NAME="${shortDistro}"` }
  ];

  if (net.interface && net.ip) {
    lines.push({
      cmd: 'ip -4 -o addr show scope global',
      out: `${net.interface}    inet ${net.ip}${net.prefix != null ? '/' + net.prefix : ''}${iface && iface.mac ? '    link/ether ' + iface.mac : ''}`
    });
  }
  if (net.gateway) lines.push({ cmd: 'ip route | grep default', out: `default via ${net.gateway} dev ${net.interface}` });
  if (net.dns && net.dns.length) lines.push({ cmd: 'cat /etc/resolv.conf | grep nameserver', out: net.dns.map((d) => 'nameserver ' + d).join('\n') });

  const disk = host.disk || {};
  if (disk.total) {
    lines.push({
      cmd: 'df -h /',
      out: `${(disk.filesystem || '/dev/root').padEnd(12, ' ')} ${bytes(disk.total)}   ${bytes(disk.used)}   ${bytes(disk.avail)}   ${disk.percent}%   /`
    });
  }
  if (host.memory) {
    lines.push({
      cmd: 'free -h | head -2',
      out: `Mem: ${bytes(host.memory.used)} utilisés / ${bytes(host.memory.total)}`
    });
  }
  lines.push({ cmd: 'uptime -p', out: `up ${duration(h.uptime)}, ${host.cpu.cores} cœurs` });
  lines.push({ cmd: 'echo "$USER@$(hostname)"', out: `${h.user}@${h.hostname}` });

  return lines;
}

export default function Boot({ onDone }) {
  const [progress, setProgress] = useState(0);
  const { data: host } = useSystemInfo();
  const lines = useMemo(() => buildBoot(host), [host]);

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
  const done = progress >= 100 && host;
  const shortHost = host && host.host ? host.host.hostname : 'connexion…';

  return (
    <div className="boot boot-bash">
      <button className="boot-skip" onClick={onDone} title="Passer le démarrage">
        Passer ⏭
      </button>

      <div className="bash-term" role="log" aria-label="Démarrage du système">
        <div className="bash-body">
          <p className="bash-line bash-kernel">
            <span className="bash-tag">[ 0.000000 ]</span>{' '}
            <span className="bash-cmd">
              {host && host.host
                ? `Linux version ${host.host.kernel} (${host.host.arch}) — ${host.host.distro.replace(/\s*\(.*\)$/, '')}`
                : 'Linux version — lecture du noyau…'}
            </span>
          </p>
          <p className="bash-line bash-kernel">
            <span className="bash-tag">[ 0.000000 ]</span>{' '}
            <span className="bash-cmd">Command line: BOOT_IMAGE=/vmlinuz root=/dev/root rw quiet samuel-os=1</span>
          </p>
          <p className="bash-line">
            <span className="bash-prompt">root@{shortHost}</span>
            <span className="bash-path">~#</span>
            <span className="bash-cmd">bash /usr/local/bin/samuel-os-boot</span>
          </p>
          {lines.slice(0, revealed).map((l, i) => (
            <div className="bash-block" key={i}>
              <p className="bash-line">
                <span className="bash-prompt">root@{shortHost}</span>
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
              <span className="bash-ok">[ OK ]</span> session prête — {projects.length} projets ·{' '}
              {host.host.distro.replace(/\s*\(.*\)$/, '')} · noyau {host.host.kernel}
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
