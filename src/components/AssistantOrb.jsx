import React from 'react';
import { useOS } from '../os/os.jsx';

/* Lanceur flottant de l'assistant : uniquement sur le bord droit de l'écran,
   à 25 % de la hauteur, avec une dérive verticale lente. L'image est la sphère
   fournie (public/assets/assistant-orb.png). */
export default function AssistantOrb() {
  const os = useOS();
  return (
    <button
      className="ai-orb"
      onClick={() => os.openApp('assistant')}
      title="Assistant Samuel — posez votre question"
      aria-label="Ouvrir l’assistant"
    >
      <img src="/assets/assistant-orb.png" alt="" />
    </button>
  );
}
