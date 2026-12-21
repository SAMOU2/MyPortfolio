import React, { useEffect } from 'react';

/* Écran squelette : la forme du bureau (barres, icônes, fenêtre) apparaît en
   blocs pendant que l'interface se monte, juste après « Bonjour, <prénom> ». */
export default function Skeleton({ onDone, duration = 900 }) {
  useEffect(() => {
    const timer = setTimeout(() => onDone && onDone(), duration);
    return () => clearTimeout(timer);
  }, [onDone, duration]);

  return (
    <div className="skeleton" role="status" aria-busy="true" aria-live="polite">
      <span className="sk-sr">Chargement de l’interface…</span>

      <div className="sk-top">
        <i className="sk-dot" />
        <i className="sk-line" />
        <i className="sk-line" />
        <i className="sk-line" />
        <span className="sk-spacer" />
        <i className="sk-pill" />
      </div>

      <div className="sk-icons">
        {Array.from({ length: 9 }).map((_, i) => (
          <span className="sk-icon" key={i} style={{ animationDelay: i * 60 + 'ms' }}>
            <i />
            <b />
          </span>
        ))}
      </div>

      <div className="sk-win">
        <div className="sk-win-bar">
          <i className="sk-dot" />
          <i className="sk-line" />
          <span className="sk-spacer" />
          <i className="sk-dot" />
        </div>
        <div className="sk-win-body">
          <i className="sk-block sk-wide" />
          <i className="sk-block" />
          <i className="sk-block sk-short" />
          <i className="sk-block sk-wide" />
        </div>
      </div>

      <div className="sk-bottom">
        <i className="sk-line" />
        <span className="sk-spacer" />
        <i className="sk-pill" />
      </div>
    </div>
  );
}
