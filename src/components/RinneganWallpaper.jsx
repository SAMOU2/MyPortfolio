import React, { useId } from 'react';

/* Fond d'écran animé « Rinnegan » : iris violet aux anneaux concentriques,
   ondes qui se propagent et halo qui respire. Rendu en SVG, aucune image
   externe — il fonctionne hors ligne et se met en pause si l'utilisateur
   préfère réduire les animations. */
export default function RinneganWallpaper({ preview = false }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const radii = [62, 92, 124, 158, 194, 232, 272, 314];

  return (
    <div className={'rinnegan-wall' + (preview ? ' preview' : '')} aria-hidden="true">
      <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" focusable="false">
        <defs>
          <radialGradient id={'rb' + uid} cx="50%" cy="45%" r="72%">
            <stop offset="0%" stopColor="#3a1656" />
            <stop offset="34%" stopColor="#1d0b2e" />
            <stop offset="68%" stopColor="#0a0614" />
            <stop offset="100%" stopColor="#040309" />
          </radialGradient>
          <radialGradient id={'ri' + uid} cx="50%" cy="47%" r="60%">
            <stop offset="0%" stopColor="#0b0512" />
            <stop offset="34%" stopColor="#4c2a7a" />
            <stop offset="68%" stopColor="#8b6fc4" />
            <stop offset="92%" stopColor="#6a4aa6" />
            <stop offset="100%" stopColor="#2a1846" />
          </radialGradient>
          <radialGradient id={'rg' + uid} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(161, 111, 255, 0.5)" />
            <stop offset="55%" stopColor="rgba(120, 72, 210, 0.16)" />
            <stop offset="100%" stopColor="rgba(60, 30, 110, 0)" />
          </radialGradient>
          <radialGradient id={'rp' + uid} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(226, 196, 255, 0.55)" />
            <stop offset="60%" stopColor="rgba(120, 70, 190, 0.18)" />
            <stop offset="100%" stopColor="rgba(120, 70, 190, 0)" />
          </radialGradient>
          <filter id={'rf' + uid} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>

        <rect width="1920" height="1080" fill={'url(#rb' + uid + ')'} />

        <g className="rin-stars">
          {[
            [220, 180, 1.6], [420, 300, 1.1], [1540, 220, 1.4], [1710, 520, 1.2],
            [300, 780, 1.3], [1650, 840, 1.1], [1180, 150, 1], [760, 900, 1.2],
            [1480, 660, 1.5], [540, 560, 0.9], [990, 880, 1], [140, 460, 1.1]
          ].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#c9b4ff" opacity="0.35" className={'rin-star s' + (i % 4)} />
          ))}
        </g>

        <g className="rin-eye" transform="translate(960 540)">
          <circle className="rin-halo" r="440" fill={'url(#rg' + uid + ')'} />
          <circle className="rin-halo inner" r="300" fill={'url(#rp' + uid + ')'} />

          <g className="rin-rings">
            {radii.map((r, i) => (
              <circle
                key={r}
                r={r}
                fill="none"
                stroke="#b79cf0"
                strokeWidth={i < 2 ? 2.2 : 1.5}
                opacity={0.42 - i * 0.038}
              />
            ))}
            {radii.map((r, i) => (
              <circle
                key={'g' + r}
                r={r + 1.5}
                fill="none"
                stroke="#e6d7ff"
                strokeWidth="0.7"
                opacity={0.22 - i * 0.02}
              />
            ))}
          </g>

          <circle className="rin-iris" r="150" fill={'url(#ri' + uid + ')'} />
          <circle r="150" fill="none" stroke="#efe2ff" strokeWidth="1.6" opacity="0.45" />
          <circle r="132" fill="none" stroke="#3a2358" strokeWidth="1.2" opacity="0.55" />
          <circle className="rin-pupil" r="36" fill="#08040f" />
          <circle r="36" fill="none" stroke="#c9b0ff" strokeWidth="1.2" opacity="0.5" />
          <circle r="9" fill="#d9c4ff" opacity="0.35" />

          <g className="rin-ripples" filter={'url(#rf' + uid + ')'}>
            <circle r="150" fill="none" stroke="#b48cff" strokeWidth="2" />
            <circle r="150" fill="none" stroke="#b48cff" strokeWidth="2" />
            <circle r="150" fill="none" stroke="#b48cff" strokeWidth="2" />
          </g>
        </g>

        <g className="rin-dust">
          {[
            [360, 420, 3], [1520, 380, 2.4], [1250, 760, 2.8], [640, 720, 2.2], [980, 200, 2]
          ].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#9d7ce0" opacity="0.3" className={'rin-mote m' + i} />
          ))}
        </g>
      </svg>
    </div>
  );
}
