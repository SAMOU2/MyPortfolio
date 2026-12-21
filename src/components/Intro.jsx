import React, { useEffect, useState } from 'react';
import { useLang } from '../os/i18n.js';
import { profile } from '../os/data.js';

/* Petite phrase de présentation posée sur le bureau au premier regard :
   elle se pose en fondu, reste le temps de la lire, puis se dissipe comme un
   souffle. Aucune fenêtre à fermer — un clic la renvoie tout de suite. */
const HOLD = 6200; // temps de lecture
const LEAVE = 900; // durée de la dissipation

export default function Intro() {
  const { t } = useLang();
  const [phase, setPhase] = useState(() => {
    try {
      if (sessionStorage.getItem('samuel-os:intro') === '1') return 'gone';
      sessionStorage.setItem('samuel-os:intro', '1');
    } catch {
      /* stockage indisponible : la phrase s'affiche quand même */
    }
    return 'in';
  });

  useEffect(() => {
    if (phase === 'gone') return undefined;
    const ms = phase === 'in' ? HOLD : LEAVE;
    const id = setTimeout(() => setPhase(phase === 'in' ? 'out' : 'gone'), ms);
    return () => clearTimeout(id);
  }, [phase]);

  if (phase === 'gone') return null;

  return (
    <div
      className={'intro' + (phase === 'out' ? ' leaving' : '')}
      role="status"
      aria-live="polite"
      onClick={() => phase === 'in' && setPhase('out')}
    >
      <span className="intro-dot" aria-hidden="true" />
      <p>{t(profile.tagline)}</p>
    </div>
  );
}
