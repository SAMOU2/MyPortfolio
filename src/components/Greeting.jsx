import React, { useEffect, useRef, useState } from 'react';
import { getUserName } from '../os/session.js';

/* « Bonjour <prénom> » : le texte s'écrit lettre par lettre, reste un
   instant, puis se dissout avant l'ouverture du bureau. */
export default function Greeting({ name, onDone }) {
  const who = (name || getUserName() || '').trim();
  const text = who ? `Bonjour, ${who}` : 'Bonjour';
  const [count, setCount] = useState(0);
  const [leaving, setLeaving] = useState(false);
  /* la fonction de fin ne doit pas relancer l'effet à chaque rendu du parent */
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    if (count < text.length) {
      const t = setTimeout(() => setCount((c) => c + 1), 45);
      return () => clearTimeout(t);
    }
    /* « Bonjour, <prénom> » reste lisible un instant, puis s'efface */
    const leave = setTimeout(() => setLeaving(true), 900);
    const done = setTimeout(() => doneRef.current && doneRef.current(), 1200);
    return () => {
      clearTimeout(leave);
      clearTimeout(done);
    };
  }, [count, text.length]);

  return (
    <div className={'greeting' + (leaving ? ' leaving' : '')} role="status" aria-live="polite">
      <div className="greeting-halo" />
      <p className="greeting-text">
        {/* les lettres apparaissent avec la frappe : aucune animation CSS
            n'est nécessaire, donc le texte ne peut pas rester invisible */}
        {text.slice(0, count)}
        {!leaving && <span className="greet-caret" />}
      </p>
    </div>
  );
}
