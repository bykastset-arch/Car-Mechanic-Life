import React from 'react';

export type PortraitId = 'player' | 'emp_1' | 'emp_2' | 'emp_3' | 'emp_4' | 'emp_5';

interface PortraitSpec {
  bg1: string;
  bg2: string;
  skin: string;
  skinShade: string;
  hair: string;
  eye: string;
  shirt: string;
  overalls: string;
  cap: string;
  accent: string;
  beard?: boolean;
  stubble?: boolean;
  glasses?: boolean;
  smile: number;
}

const PORTRAITS: Record<PortraitId, PortraitSpec> = {
  player: {
    bg1: '#1e293b',
    bg2: '#0f172a',
    skin: '#e5b899',
    skinShade: '#c99371',
    hair: '#2f2017',
    eye: '#3b6ea5',
    shirt: '#d97706',
    overalls: '#1e40af',
    cap: '#0f172a',
    accent: '#f59e0b',
    stubble: true,
    smile: 1,
  },
  emp_1: {
    bg1: '#143326',
    bg2: '#0c1f17',
    skin: '#e3b595',
    skinShade: '#c28c6c',
    hair: '#2b1d14',
    eye: '#5c3d2e',
    shirt: '#d97706',
    overalls: '#15803d',
    cap: '#14532d',
    accent: '#eab308',
    beard: true,
    smile: 0.7,
  },
  emp_2: {
    bg1: '#3b1d12',
    bg2: '#1f100b',
    skin: '#ebc2a4',
    skinShade: '#cb9978',
    hair: '#4b3621',
    eye: '#3b6d4a',
    shirt: '#334155',
    overalls: '#c2410c',
    cap: '#7c2d12',
    accent: '#cbd5e1',
    stubble: true,
    smile: 1.2,
  },
  emp_3: {
    bg1: '#0c2a42',
    bg2: '#091826',
    skin: '#dcb092',
    skinShade: '#bc8a6a',
    hair: '#1e2430',
    eye: '#2f659c',
    shirt: '#e2e8f0',
    overalls: '#0369a1',
    cap: '#0c4a6e',
    accent: '#38bdf8',
    glasses: true,
    smile: 0.6,
  },
  emp_4: {
    bg1: '#2e1065',
    bg2: '#1a0a3b',
    skin: '#e7bda0',
    skinShade: '#c69574',
    hair: '#4a2511',
    eye: '#6d4c41',
    shirt: '#f59e0b',
    overalls: '#6d28d9',
    cap: '#4c1d95',
    accent: '#fbbf24',
    stubble: true,
    smile: 0.9,
  },
  emp_5: {
    bg1: '#0f3d38',
    bg2: '#092421',
    skin: '#deb192',
    skinShade: '#bc8a6a',
    hair: '#1f2937',
    eye: '#2d6a6a',
    shirt: '#e2e8f0',
    overalls: '#0f766e',
    cap: '#134e4a',
    accent: '#2dd4bf',
    glasses: true,
    beard: true,
    smile: 0.8,
  },
};

interface CharacterPortraitProps {
  id: string;
  size?: number;
  className?: string;
}

export const CharacterPortrait: React.FC<CharacterPortraitProps> = ({
  id,
  size = 48,
  className = '',
}) => {
  const key = (id in PORTRAITS ? id : 'player') as PortraitId;
  const p = PORTRAITS[key];
  const gid = `portrait-bg-${key}-${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      className={`rounded-xl shrink-0 border border-white/15 shadow-md ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={p.bg1} />
          <stop offset="100%" stopColor={p.bg2} />
        </linearGradient>
      </defs>

      {/* Backdrop */}
      <rect width="80" height="80" rx="14" fill={`url(#${gid})`} />
      <circle cx="40" cy="34" r="28" fill="rgba(255,255,255,0.05)" />

      {/* Shoulders & shirt + mechanic overalls */}
      <path d="M12 80 Q14 58 40 58 Q66 58 68 80 Z" fill={p.shirt} />
      <path d="M22 80 L25 60 L34 60 L34 80 Z" fill={p.overalls} />
      <path d="M46 80 L46 60 L55 60 L58 80 Z" fill={p.overalls} />
      <rect x="26" y="67" width="28" height="13" fill={p.overalls} />
      <circle cx="30" cy="68" r="2" fill={p.accent} />
      <circle cx="50" cy="68" r="2" fill={p.accent} />

      {/* Neck */}
      <rect x="33" y="48" width="14" height="14" rx="5" fill={p.skinShade} />

      {/* Ears */}
      <ellipse cx="22" cy="38" rx="3.4" ry="5.5" fill={p.skinShade} />
      <ellipse cx="58" cy="38" rx="3.4" ry="5.5" fill={p.skinShade} />

      {/* Head */}
      <rect x="24" y="18" width="32" height="36" rx="15" fill={p.skin} />
      {/* Subtle face cheek warmth */}
      <circle cx="30" cy="40" r="4" fill="rgba(218,108,96,0.22)" />
      <circle cx="50" cy="40" r="4" fill="rgba(218,108,96,0.22)" />

      {/* Hair sides */}
      <path d="M24 27 Q23 36 25 40 L27 38 L27 28 Z" fill={p.hair} />
      <path d="M56 27 Q57 36 55 40 L53 38 L53 28 Z" fill={p.hair} />

      {/* Beard or Stubble */}
      {p.beard ? (
        <path
          d="M25 41 Q26 55 40 56 Q54 55 55 41 L51 43 Q47 48 40 48 Q33 48 29 43 Z"
          fill={p.hair}
        />
      ) : p.stubble ? (
        <path
          d="M26 42 Q27 54 40 55 Q53 54 54 42 Q47 49 40 49 Q33 49 26 42 Z"
          fill="rgba(42,28,20,0.18)"
        />
      ) : null}

      {/* Eyebrows */}
      <path d="M28 31 Q33 28.5 37 31" stroke={p.hair} strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M43 31 Q47 28.5 52 31" stroke={p.hair} strokeWidth="2.4" strokeLinecap="round" fill="none" />

      {/* Eyes with sclera, colored iris, pupil & catchlights */}
      {[32.5, 47.5].map((ex) => (
        <g key={ex}>
          <ellipse cx={ex} cy="35.5" rx="4.2" ry="2.8" fill="#f8fafc" />
          <circle cx={ex} cy="35.7" r="2.2" fill={p.eye} />
          <circle cx={ex} cy="35.7" r="1.1" fill="#090d16" />
          <circle cx={ex - 0.8} cy="34.9" r="0.7" fill="#ffffff" />
          <path
            d={`M${ex - 4.4} 35.1 Q${ex} 32.3 ${ex + 4.4} 35.1`}
            stroke="#1f1612"
            strokeWidth="1.2"
            fill="none"
          />
        </g>
      ))}

      {/* Nose */}
      <path d="M40 34.5 L38.6 41 Q40 42.5 41.6 41" stroke="rgba(92,50,38,0.45)" strokeWidth="1.4" strokeLinecap="round" fill="none" />

      {/* Smile */}
      <path
        d={`M34 45.5 Q40 ${47.5 + p.smile * 2.4} 46 45.5`}
        stroke="#7c3f34"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />

      {/* Safety glasses (emp_3) */}
      {p.glasses && (
        <g>
          <rect x="26.5" y="31.5" width="12.5" height="8" rx="2.5" fill="rgba(186,230,253,0.28)" stroke="#0f172a" strokeWidth="1.5" />
          <rect x="41" y="31.5" width="12.5" height="8" rx="2.5" fill="rgba(186,230,253,0.28)" stroke="#0f172a" strokeWidth="1.5" />
          <line x1="39" y1="35" x2="41" y2="35" stroke="#0f172a" strokeWidth="1.5" />
        </g>
      )}

      {/* Mechanic Cap */}
      <path d="M22 27 Q23 11 40 11 Q57 11 58 27 Z" fill={p.cap} />
      <path d="M20 26 Q40 21 60 26 Q54 29 40 28 Q26 29 20 26 Z" fill={p.cap} />
      <rect x="34.5" y="15" width="11" height="6.5" rx="1.8" fill={p.accent} />
      <rect x="23" y="24.5" width="34" height="2" fill="rgba(255,255,255,0.16)" />
    </svg>
  );
};
