import React, { useMemo } from 'react';

/* Une rafale purement visuelle : aucune image, aucune dépendance et aucun
   pointer-events, pour ne jamais intercepter les contrôles du bureau. */
export default function Snowfall({ originX = 0 }) {
  const flakes = useMemo(() => {
    const width = typeof window === 'undefined' ? 1024 : window.innerWidth || 1024;
    const numericOrigin = Number(originX);
    const center = Number.isFinite(numericOrigin)
      ? Math.max(0, Math.min(100, (numericOrigin / width) * 100))
      : 50;
    return Array.from({ length: 42 }, (_, index) => ({
      id: index,
      x: Math.max(0, Math.min(100, center + (Math.random() - 0.5) * 34)),
      size: 3 + Math.random() * 5,
      delay: Math.random() * 0.65,
      duration: 1.8 + Math.random() * 1.5,
      drift: -35 + Math.random() * 70,
      opacity: 0.45 + Math.random() * 0.5
    }));
  }, [originX]);

  return (
    <div className="snowfall" aria-hidden="true">
      {flakes.map((flake) => (
        <i
          key={flake.id}
          className="snowflake"
          style={{
            '--x': `${flake.x}%`,
            '--size': `${flake.size}px`,
            '--delay': `${flake.delay}s`,
            '--duration': `${flake.duration}s`,
            '--drift': `${flake.drift}px`,
            '--opacity': flake.opacity
          }}
        />
      ))}
    </div>
  );
}
