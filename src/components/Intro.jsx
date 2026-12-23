import React, { useEffect, useMemo, useState } from 'react';
import { useLang } from '../os/i18n.js';
import { profile } from '../os/data.js';

/* Petite phrase de présentation posée sur le bureau au premier regard :
   elle se pose en fondu, reste le temps de la lire, puis **s'évapore lettre
   par lettre** (chaque caractère part avec son propre angle, un léger flou et
   un peu de retard) avant que la bulle ne s'efface. Aucune fenêtre à fermer —
   un clic la renvoie tout de suite. */
const HOLD = 4000; // temps de lecture
const STAGGER = 12; // retard cumulé entre deux lettres (ms)
const LETTER = 1400; // durée de l'évaporation d'une lettre (doit suivre le CSS)
const AFTER = 800; // temps laissé à la bulle une fois la dernière lettre partie

export default function Intro() {
  const { t } = useLang();
  const text = t(profile.tagline);
  const [phase, setPhase] = useState(() => {
    try {
      if (sessionStorage.getItem('samuel-os:intro') === '1') return 'gone';
      sessionStorage.setItem('samuel-os:intro', '1');
    } catch {
      /* stockage indisponible : la phrase s'affiche quand même */
    }
    return 'in';
  });

  /* découpage en mots puis lettres : chaque lettre reçoit une direction
     aléatoire, calculée une seule fois pour ne pas bouger à chaque rendu */
  const words = useMemo(() => {
    const rand = (min, max) => min + Math.random() * (max - min);
    let index = 0;
    return text.split(' ').map((word) => ({
      key: word + index,
      letters: Array.from(word).map((char) => ({
        char,
        delay: index++ * STAGGER,
        x: rand(-10, 50),
        y: rand(-70, -20),
        r: rand(-30, 30)
      }))
    }));
  }, [text]);

  const total = words.reduce((n, w) => n + w.letters.length, 0);

  useEffect(() => {
    if (phase === 'gone') return undefined;
    const last = (total - 1) * STAGGER + LETTER + AFTER;
    const ms = phase === 'in' ? HOLD : phase === 'evap' ? last : 700;
    const id = setTimeout(
      () => setPhase(phase === 'in' ? 'evap' : phase === 'evap' ? 'partie' : 'gone'),
      ms
    );
    return () => clearTimeout(id);
  }, [phase, total]);

  if (phase === 'gone') return null;

  return (
    <div
      className={
        'intro' + (phase === 'evap' ? ' evapore' : '') + (phase === 'partie' ? ' partie' : '')
      }
      role="status"
      aria-live="polite"
      onClick={() => phase === 'in' && setPhase('evap')}
    >
      <span className="intro-dot" aria-hidden="true" />
      <p aria-label={text}>
        {words.map((w, wi) => (
          <React.Fragment key={w.key}>
            <span className="mot" aria-hidden="true">
              {w.letters.map((l) => (
                <span
                  key={l.delay}
                  className="lettre"
                  style={{
                    '--x': l.x + 'px',
                    '--y': l.y + 'px',
                    '--r': l.r + 'deg',
                    transitionDelay: l.delay + 'ms'
                  }}
                >
                  {l.char}
                </span>
              ))}
            </span>
            {wi < words.length - 1 ? ' ' : null}
          </React.Fragment>
        ))}
      </p>
    </div>
  );
}
