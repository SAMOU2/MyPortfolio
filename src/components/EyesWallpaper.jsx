import React, { useId } from 'react';

/* Les deux yeux du fond d'écran, dessinés en SVG pour pouvoir les animer :
   le Sharingan tourne dans le sens horaire, le Rinnegan fait onduler ses
   anneaux, et les paupières clignent régulièrement. */

const TOMOE = [
  'M7.1 -46.2 L8.9 -47.5 L10.8 -48.8 L12.8 -49.9 L15.0 -51.0 L17.3 -52.0 L19.7 -52.8 L22.2 -53.6 L24.9 -54.2 L27.6 -54.7 L30.5 -55.0 L33.4 -55.2 L36.5 -55.3 L39.6 -55.2 L42.7 -54.9 L45.9 -54.4 L49.2 -53.7 L52.5 -52.9 L55.8 -51.9 L59.1 -50.6 L62.4 -49.2 L65.7 -47.6 L69.0 -45.7 L72.2 -43.7 L75.4 -41.5 L78.5 -39.0 L81.6 -36.4 L84.6 -33.5 L87.5 -30.5 L90.2 -27.3 L92.9 -23.8 L95.4 -20.2 L97.8 -16.4 L100.0 -12.5 L102.0 -8.4 L103.9 -4.1 L105.5 0.4 L107.0 5.0 L108.3 9.7 L109.3 14.5 L110.3 19.4 L110.3 14.4 L109.9 9.4 L109.3 4.5 L108.5 -0.4 L107.4 -5.2 L106.2 -9.9 L104.8 -14.5 L103.1 -19.0 L101.3 -23.4 L99.3 -27.7 L97.2 -31.8 L94.8 -35.8 L92.3 -39.7 L89.7 -43.5 L86.9 -47.1 L83.9 -50.5 L80.9 -53.8 L77.7 -56.9 L74.3 -59.9 L70.9 -62.6 L67.4 -65.2 L63.7 -67.6 L60.0 -69.9 L56.2 -71.9 L52.4 -73.7 L48.5 -75.4 L44.5 -76.8 L40.5 -78.1 L36.5 -79.1 L32.5 -80.0 L28.4 -80.6 L24.4 -81.1 L20.3 -81.4 L16.3 -81.4 L12.3 -81.3 L8.3 -81.0 L4.4 -80.5 L0.5 -79.7 L-3.3 -78.9 L-7.1 -77.8 Z',
  'M36.5 29.3 L36.8 33.7 L36.8 36.0 L36.7 38.5 L36.4 40.9 L35.9 43.5 L35.3 46.1 L34.5 48.7 L33.5 51.3 L32.4 53.9 L31.1 56.6 L29.6 59.2 L28.0 61.8 L26.2 64.4 L24.1 67.0 L22.0 69.4 L19.6 71.9 L17.0 74.2 L14.3 76.5 L11.4 78.6 L8.3 80.7 L5.1 82.6 L1.7 84.4 L-1.8 86.0 L-5.5 87.5 L-9.3 88.9 L-13.2 90.0 L-17.3 91.0 L-21.5 91.8 L-25.8 92.4 L-30.2 92.7 L-34.6 92.9 L-39.2 92.8 L-43.8 92.5 L-48.4 92.0 L-53.1 91.2 L-57.8 90.2 L-62.5 88.9 L-67.2 87.4 L-72.0 85.8 L-67.6 88.4 L-63.1 90.5 L-58.5 92.4 L-53.9 94.1 L-49.2 95.6 L-44.6 96.9 L-39.9 98.0 L-35.1 98.8 L-30.4 99.4 L-25.7 99.9 L-21.0 100.1 L-16.4 100.1 L-11.8 99.8 L-7.2 99.4 L-2.7 98.8 L1.8 98.0 L6.2 96.9 L10.5 95.7 L14.7 94.3 L18.8 92.7 L22.8 91.0 L26.7 89.0 L30.5 86.9 L34.1 84.7 L37.7 82.2 L41.0 79.7 L44.3 77.0 L47.4 74.2 L50.3 71.2 L53.0 68.1 L55.6 64.9 L58.1 61.7 L60.3 58.3 L62.4 54.8 L64.3 51.3 L66.0 47.7 L67.5 44.0 L68.8 40.3 L70.0 36.5 L70.9 32.7 Z',
  'M-43.6 17.0 L-45.6 16.1 L-47.6 15.1 L-49.6 13.9 L-51.6 12.5 L-53.6 11.0 L-55.6 9.4 L-57.5 7.5 L-59.4 5.5 L-61.2 3.4 L-62.9 1.1 L-64.6 -1.3 L-66.1 -3.9 L-67.5 -6.7 L-68.9 -9.6 L-70.1 -12.6 L-71.1 -15.7 L-72.0 -19.0 L-72.8 -22.4 L-73.4 -25.8 L-73.8 -29.4 L-74.0 -33.1 L-74.1 -36.9 L-74.0 -40.7 L-73.6 -44.6 L-73.1 -48.5 L-72.3 -52.5 L-71.3 -56.5 L-70.1 -60.5 L-68.7 -64.5 L-67.1 -68.5 L-65.2 -72.5 L-63.1 -76.4 L-60.8 -80.3 L-58.2 -84.2 L-55.5 -87.9 L-52.4 -91.6 L-49.2 -95.2 L-45.7 -98.6 L-42.1 -101.9 L-38.3 -105.2 L-42.7 -102.8 L-46.8 -99.9 L-50.8 -96.9 L-54.6 -93.7 L-58.2 -90.5 L-61.6 -87.0 L-64.9 -83.5 L-68.0 -79.8 L-70.9 -76.1 L-73.6 -72.2 L-76.1 -68.2 L-78.5 -64.2 L-80.6 -60.1 L-82.5 -55.9 L-84.2 -51.7 L-85.7 -47.4 L-87.0 -43.1 L-88.1 -38.8 L-89.0 -34.4 L-89.7 -30.1 L-90.2 -25.7 L-90.5 -21.4 L-90.5 -17.1 L-90.4 -12.8 L-90.1 -8.5 L-89.5 -4.3 L-88.8 -0.2 L-87.9 3.9 L-86.8 7.9 L-85.5 11.9 L-84.1 15.7 L-82.4 19.5 L-80.6 23.1 L-78.7 26.6 L-76.5 30.0 L-74.3 33.3 L-71.9 36.5 L-69.3 39.5 L-66.6 42.3 L-63.8 45.0 Z'
];

const RINGS = [22, 42, 62, 82, 102, 120, 134];

export default function EyesWallpaper({ preview = false }) {
  const raw = useId();
  const uid = raw.replace(/[^a-zA-Z0-9]/g, '');
  const gid = (name) => `${name}-${uid}`;
  const eyePath = 'M-256 0 Q0 -152 256 0 Q0 122 -256 0 Z';

  const Eye = ({ side, kind, cx, cy, delay }) => (
    <g transform={`translate(${cx} ${cy})`}>
      {/* orbite et paupière */}
      <ellipse cx="0" cy="-4" rx="318" ry="188" fill={`url(#${gid('skin')})`} />
      <path d="M-292 -12 Q-150 -196 40 -206 Q214 -214 300 -64" fill="none" stroke="#0c0810" strokeWidth="10" opacity="0.35" />
      <path d="M-268 44 Q-120 150 90 158 Q236 160 300 74" fill="none" stroke="#0c0810" strokeWidth="8" opacity="0.25" />
      <ellipse cx="0" cy="0" rx="268" ry="136" fill="url(#{gid('socket')})" opacity="0.5" />

      <g className={'blink blink-' + side} style={{ animationDelay: delay }}>
        <clipPath id={`clip-${uid}-${side}`}>
          <path d={eyePath} />
        </clipPath>
        <g clipPath={`url(#clip-${uid}-${side})`}>
          <path d={eyePath} fill={`url(#${gid('sclera')}-${kind})`} />
          <g className="iris-look">
            <g className={'iris-spin' + (kind === 'rin' ? ' slow' : '')}>
              <circle r="138" fill={`url(#${gid('iris')}-${kind})`} />
              {kind === 'sha' ? (
                <>
                  {TOMOE.map((d, i) => (
                    <path key={i} d={d} fill="#120509" transform="scale(1)" />
                  ))}
                </>
              ) : (
                <>
                  {RINGS.map((r, i) => (
                    <circle key={r} r={r} fill="none" stroke="#7d5aa6" strokeWidth="1.6" opacity={0.55 - i * 0.045} />
                  ))}
                  <circle r="135" fill="none" stroke="#e5c9f5" strokeWidth="1.2" opacity="0.35" />
                </>
              )}
              <circle r={kind === 'sha' ? 34 : 16} fill="#0a050c" />
              {kind === 'sha' && <circle r="34" fill="none" stroke="#ff7a5c" strokeWidth="1.4" opacity="0.5" />}
            </g>
          </g>
          <ellipse cx="-58" cy="-66" rx="32" ry="19" fill="#ffffff" opacity="0.22" transform="rotate(-24 -58 -66)" />
          <circle cx="34" cy="42" r="9" fill="#ffffff" opacity="0.14" />
          {kind === 'rin' && (
            <g className="rin-waves" transform="translate(0 6)">
              <circle r="20" fill="none" stroke="#c79bf0" strokeWidth="2" />
              <circle r="20" fill="none" stroke="#c79bf0" strokeWidth="2" />
            </g>
          )}
        </g>
        {/* cils et ligne de paupière */}
        <path d={eyePath} fill="none" stroke="#0b060e" strokeWidth="9" strokeLinejoin="round" />
        <path d="M-250 0 Q-150 -60 40 -70 Q170 -74 250 0" fill="none" stroke="#090409" strokeWidth="4" opacity="0.55" />
      </g>

      {/* plis du coin externe */}
      <path d="M250 0 q26 -10 40 -26 M-250 0 q-24 -12 -38 -28" stroke="#0c0810" strokeWidth="5" fill="none" opacity="0.35" strokeLinecap="round" />
    </g>
  );

  return (
    <div className={'eyes-wall' + (preview ? ' preview' : '')} aria-hidden="true">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" focusable="false">
        <defs>
          <radialGradient id={gid('socket')} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#07040b" stopOpacity="0.85" />
            <stop offset="70%" stopColor="#0a0610" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#0a0610" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={gid('bg')} cx="50%" cy="46%" r="78%">
            <stop offset="0%" stopColor="#150a17" />
            <stop offset="52%" stopColor="#08040b" />
            <stop offset="100%" stopColor="#020103" />
          </radialGradient>
          <radialGradient id={gid('skin')} cx="50%" cy="44%" r="62%">
            <stop offset="0%" stopColor="#4a3450" />
            <stop offset="52%" stopColor="#241826" />
            <stop offset="82%" stopColor="#120b17" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#050308" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={gid('sclera') + '-sha'} cx="50%" cy="46%" r="70%">
            <stop offset="0%" stopColor="#efd9e6" />
            <stop offset="70%" stopColor="#dbb7cd" />
            <stop offset="100%" stopColor="#a984a8" />
          </radialGradient>
          <radialGradient id={gid('sclera') + '-rin'} cx="50%" cy="46%" r="70%">
            <stop offset="0%" stopColor="#eddcf7" />
            <stop offset="68%" stopColor="#d3b4e4" />
            <stop offset="100%" stopColor="#9a71b1" />
          </radialGradient>
          <radialGradient id={gid('iris') + '-sha'} cx="46%" cy="40%" r="62%">
            <stop offset="0%" stopColor="#ff7a5c" />
            <stop offset="40%" stopColor="#e63a26" />
            <stop offset="78%" stopColor="#b51812" />
            <stop offset="100%" stopColor="#5f0809" />
          </radialGradient>
          <radialGradient id={gid('iris') + '-rin'} cx="46%" cy="40%" r="64%">
            <stop offset="0%" stopColor="#e7ccf6" />
            <stop offset="42%" stopColor="#c39ce2" />
            <stop offset="78%" stopColor="#9a72bd" />
            <stop offset="100%" stopColor="#5c3f78" />
          </radialGradient>
          <radialGradient id={gid('glow') + '-sha'} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(230, 58, 38, 0.32)" />
            <stop offset="100%" stopColor="rgba(230, 58, 38, 0)" />
          </radialGradient>
          <radialGradient id={gid('glow') + '-rin'} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(160, 110, 210, 0.32)" />
            <stop offset="100%" stopColor="rgba(160, 110, 210, 0)" />
          </radialGradient>
        </defs>

        <rect width="1600" height="900" fill={`url(#${gid('bg')})`} />
        <ellipse cx="470" cy="430" rx="430" ry="300" fill={`url(#${gid('glow')}-sha)`} />
        <ellipse cx="1150" cy="430" rx="430" ry="300" fill={`url(#${gid('glow')}-rin)`} />

        <Eye side="l" kind="sha" cx={470} cy={430} delay="0s" />
        <Eye side="r" kind="rin" cx={1150} cy={430} delay="0.09s" />
      </svg>
    </div>
  );
}
