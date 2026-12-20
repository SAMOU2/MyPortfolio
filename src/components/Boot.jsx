import React, { useEffect, useState } from 'react';
import { projects } from '../os/data.js';

const SPLASH_STEPS = [
  'Démarrage du noyau 7.2.11…',
  'Montage du dossier personnel…',
  'Initialisation de KDE Plasma 6.8…',
  'Connexion au service du portfolio…',
  'Préparation des projets…',
  'Prêt.'
];

/* Démarrage direct : plus de menu GRUB ni de choix techniques, juste
   l'écran de démarrage puis la connexion. */
export default function Boot({ onDone }) {
  const [progress, setProgress] = useState(0);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const duration = 2200;
    const start = Date.now();
    let end;
    const timer = setInterval(() => {
      const ratio = Math.min(1, (Date.now() - start) / duration);
      setProgress(Math.round(ratio * 100));
      setStep(Math.min(SPLASH_STEPS.length - 1, Math.floor(ratio * SPLASH_STEPS.length)));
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
        <h1 className="splash-title">ParrotOS 7.5</h1>
        <p className="splash-sub">Echo · KDE Plasma 6.8</p>
        <div className="splash-bar">
          <span style={{ width: progress + '%' }} />
        </div>
        <div className="splash-step">
          {SPLASH_STEPS[step]} <span className="splash-count">{projects.length} projets</span>
        </div>
      </div>
    </div>
  );
}
