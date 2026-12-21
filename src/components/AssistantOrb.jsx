import React from 'react';
import { useOS } from '../os/os.jsx';

/* Lanceur flottant de l'assistant : uniquement sur le bord droit de l'écran,
   à 25 % de la hauteur, avec une dérive verticale lente. L'image est la sphère
   fournie, animée (public/assets/assistant-orb.gif, 48 trames, fond
   transparent) ; sur petit écran on garde la version fixe (PNG) pour ne pas
   télécharger l'animation. */
export default function AssistantOrb() {
  const os = useOS();
  return (
    <button
      className="ai-orb"
      onClick={() => os.openApp('assistant')}
      title="Assistant Samuel — posez votre question"
      aria-label="Ouvrir l’assistant"
    >
      <picture>
        <source media="(max-width: 760px)" srcSet="/assets/assistant-orb.png" />
        <img src="/assets/assistant-orb.gif" alt="" width="364" height="364" />
      </picture>
    </button>
  );
}
