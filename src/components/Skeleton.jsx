import React, { useEffect } from 'react';

/* Écran de chargement minimal : un anneau qui tourne et une ligne discrète,
   dans le style de la phase en cours (aucun bloc gris). Il s'affiche entre
   « Bonjour, <prénom> » et le bureau, le temps que l'interface se monte. */
export default function Skeleton({ onDone, duration = 900 }) {
  useEffect(() => {
    const timer = setTimeout(() => onDone && onDone(), duration);
    return () => clearTimeout(timer);
  }, [onDone, duration]);

  return (
    <div className="skeleton" role="status" aria-busy="true" aria-live="polite">
      <span className="sk-ring" aria-hidden="true" />
      <span className="sk-label">Chargement de l’interface…</span>
    </div>
  );
}
