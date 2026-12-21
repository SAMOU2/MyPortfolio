import React, { useEffect } from 'react';
import { useLang } from '../os/i18n.js';

/* Écran de chargement minimal : un anneau qui tourne, et rien d'autre. Aucun
   mot, aucun bloc gris — le passage de « Bonjour, <prénom> » au bureau se fait
   en silence, le temps que l'interface se monte. */
export default function Skeleton({ onDone, duration = 900 }) {
  const { t } = useLang();
  useEffect(() => {
    const timer = setTimeout(() => onDone && onDone(), duration);
    return () => clearTimeout(timer);
  }, [onDone, duration]);

  return (
    <div className="skeleton" role="status" aria-busy="true" aria-label={t('Chargement')}>
      <span className="sk-ring" aria-hidden="true" />
    </div>
  );
}
