import React, { useEffect, useState } from 'react';
import { projects } from '../os/data.js';
import { useSystemInfo } from '../os/sysinfo.js';

/* étapes réelles : noyau, hôte et interface lus sur le serveur (bash) */
function buildSteps(host) {
  if (!host || !host.host) {
    return [
      'Lecture du système…',
      'Montage du dossier personnel…',
      'Connexion au service du portfolio…',
      'Préparation des projets…',
      'Prêt.'
    ];
  }
  const net = host.network || {};
  const lines = [
    `Démarrage du noyau ${host.host.kernel}…`,
    `Montage de ${host.host.distro}…`
  ];
  if (net.interface && net.ip) lines.push(`Interface ${net.interface} · ${net.ip}${net.prefix ? '/' + net.prefix : ''}`);
  else lines.push(`Hôte ${host.host.hostname}…`);
  lines.push('Connexion au service du portfolio…', 'Préparation des projets…', 'Prêt.');
  return lines;
}

/* Démarrage direct : plus de menu GRUB ni de choix techniques, juste
   l'écran de démarrage puis la connexion. */
export default function Boot({ onDone }) {
  const [progress, setProgress] = useState(0);
  const [step, setStep] = useState(0);
  const { data: host } = useSystemInfo();
  const steps = buildSteps(host);
  const distroName = host && host.host ? host.host.distro.replace(/\s*\(.*\)$/, '') : null;

  useEffect(() => {
    const duration = 2200;
    const start = Date.now();
    let end;
    const timer = setInterval(() => {
      const ratio = Math.min(1, (Date.now() - start) / duration);
      setProgress(Math.round(ratio * 100));
      setStep(Math.min(steps.length - 1, Math.floor(ratio * steps.length)));
      if (ratio >= 1) {
        clearInterval(timer);
        end = setTimeout(onDone, 240);
      }
    }, 50);
    return () => {
      clearInterval(timer);
      clearTimeout(end);
    };
  }, [onDone]);

  return (
    <div className="boot">
      <button className="boot-skip" onClick={onDone} title="Passer le démarrage">
        Passer ⏭
      </button>

      <div className="splash">
        <div className="splash-glow" />
        <div className="splash-bird">
          <span className="splash-ring" aria-hidden="true" />
          <img src="/assets/sharingan.png" alt="" className="splash-logo" />
        </div>
        <h1 className="splash-title">{distroName || 'Samuel OS'}</h1>
        <p className="splash-sub">
          {host && host.host
            ? `noyau ${host.host.kernel} · ${host.host.arch} · hôte ${host.host.hostname}`
            : 'lecture des informations du système…'}
        </p>
        <div className="splash-bar">
          <span style={{ width: progress + '%' }} />
        </div>
        <div className="splash-step">
          {steps[Math.min(step, steps.length - 1)]}{' '}
          <span className="splash-count">{projects.length} projets</span>
        </div>
      </div>
    </div>
  );
}
