import React, { useEffect, useState } from 'react';
import { getUserName } from '../os/session.js';

/* « Bonjour <prénom> » : le texte s'écrit lettre par lettre, reste un
   instant, puis se dissout avant l'ouverture du bureau. */
export default function Greeting({ name, onDone }) {
  const who = (name || getUserName() || '').trim();
  const text = who ? `Bonjour, ${who}` : 'Bonjour';
  const [count, setCount] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (count < text.length) {
      const t = setTimeout(() => setCount((c) => c + 1), 45);
      return () => clearTimeout(t);
    }
    const leave = setTimeout(() => setLeaving(true), 550);
    const done = setTimeout(onDone, 1350);
    return () => {
      clearTimeout(leave);
      clearTimeout(done);
    };
  }, [count, text.length, onDone]);

  return (
    <div className={'greeting' + (leaving ? ' leaving' : '')} role="status" aria-live="polite">
      <div className="greeting-halo" />
      <p className="greeting-text">
        {text.split('').slice(0, count).map((ch, i) => (
          <span key={i} className="greet-char" style={{ '--i': i }}>
            {ch === ' ' ? '\u00A0' : ch}
          </span>
        ))}
        {!leaving && <span className="greet-caret" />}
      </p>
      <p className="greeting-sub">{who ? 'Votre session est prête' : 'Bienvenue'}</p>
    </div>
  );
}
