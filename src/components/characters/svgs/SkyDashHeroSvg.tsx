import { useId } from 'react';
import { HOUSE_PALETTE, MoodOverlay, type CharacterSvgProps } from './svgShared';

/**
 * Sky Dash Hero: Jetpack explorer in a Royal Blue & Warm Gold flight suit with
 * soft pulsing thruster glow.
 */
export function SkyDashHeroSvg({
  mood = 'idle',
  reducedMotion = false,
  className = 'h-full w-full',
  title = 'Sky Dash Hero — Network Ranger',
}: CharacterSvgProps) {
  const uid = useId().replace(/:/g, '');
  const bgGrad = `skydash-bg-${uid}`;
  const flameGrad = `skydash-flame-${uid}`;

  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label={title}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id={bgGrad} cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor={HOUSE_PALETTE.softIce} />
          <stop offset="100%" stopColor="#DBEAFE" />
        </radialGradient>
        <linearGradient id={flameGrad} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={HOUSE_PALETTE.goldLight} />
          <stop offset="65%" stopColor={HOUSE_PALETTE.warmGold} />
          <stop offset="100%" stopColor={HOUSE_PALETTE.warmGold} stopOpacity="0" />
        </linearGradient>
      </defs>

      <circle cx="60" cy="60" r="58" fill={`url(#${bgGrad})`} />

      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="translate"
            values="0 0; 0 -5; 0 0"
            dur="2.2s"
            repeatCount="indefinite"
          />
        )}

        {/* Jetpack canisters */}
        <rect x="30" y="60" width="12" height="28" rx="6" fill={HOUSE_PALETTE.warmGold} stroke={HOUSE_PALETTE.royalBlue} strokeWidth="1.8" />
        <rect x="78" y="60" width="12" height="28" rx="6" fill={HOUSE_PALETTE.warmGold} stroke={HOUSE_PALETTE.royalBlue} strokeWidth="1.8" />

        {/* Soft pulsing thruster flames */}
        <path d="M32 88 Q36 106 40 88 Z" fill={`url(#${flameGrad})`}>
          {!reducedMotion && (
            <animate attributeName="opacity" values="0.65;1;0.65" dur="0.7s" repeatCount="indefinite" />
          )}
        </path>
        <path d="M80 88 Q84 106 88 88 Z" fill={`url(#${flameGrad})`}>
          {!reducedMotion && (
            <animate attributeName="opacity" values="1;0.65;1" dur="0.7s" repeatCount="indefinite" />
          )}
        </path>

        {/* Flight suit body */}
        <rect
          x="41"
          y="64"
          width="38"
          height="32"
          rx="14"
          fill={HOUSE_PALETTE.royalBlue}
          stroke={HOUSE_PALETTE.crispWhite}
          strokeWidth="2.2"
        />
        <polygon points="52,72 68,72 60,86" fill={HOUSE_PALETTE.warmGold} />
        <circle cx="60" cy="77" r="2.8" fill={HOUSE_PALETTE.cyanGlow} />

        {/* Flight helmet */}
        <circle
          cx="60"
          cy="44"
          r="24"
          fill={HOUSE_PALETTE.crispWhite}
          stroke={HOUSE_PALETTE.royalBlue}
          strokeWidth="2.8"
        />
        {/* Royal Blue helmet stripe */}
        <path d="M55 20 L65 20 L63 32 L57 32 Z" fill={HOUSE_PALETTE.warmGold} />

        {/* Curved flight visor */}
        <rect
          x="41"
          y="35"
          width="38"
          height="20"
          rx="10"
          fill={HOUSE_PALETTE.deepNavy}
          stroke={HOUSE_PALETTE.warmGold}
          strokeWidth="2"
        />
        <circle cx="52" cy="45" r="3.8" fill={HOUSE_PALETTE.cyanGlow} />
        <circle cx="68" cy="45" r="3.8" fill={HOUSE_PALETTE.cyanGlow} />
        <path d="M54 51 Q60 54 66 51" fill="none" stroke={HOUSE_PALETTE.goldLight} strokeWidth="1.8" strokeLinecap="round" />
      </g>

      <MoodOverlay mood={mood} reducedMotion={reducedMotion} />
    </svg>
  );
}
