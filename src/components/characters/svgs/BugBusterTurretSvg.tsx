import { useId } from 'react';
import { HOUSE_PALETTE, MoodOverlay, type CharacterSvgProps } from './svgShared';

/**
 * Bug Buster Turret: Crisp White, Royal Blue & Warm Gold cyber-shield guardian
 * dome with rotating radar dish and protective pulse ring.
 */
export function BugBusterTurretSvg({
  mood = 'idle',
  reducedMotion = false,
  className = 'h-full w-full',
  title = 'Bug Buster Turret — Cyber-Shield Guardian',
}: CharacterSvgProps) {
  const uid = useId().replace(/:/g, '');
  const bgGrad = `turret-bg-${uid}`;
  const domeGrad = `turret-dome-${uid}`;

  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label={title}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id={bgGrad} cx="50%" cy="40%" r="65%">
          <stop offset="0%" stopColor={HOUSE_PALETTE.softIce} />
          <stop offset="100%" stopColor="#DBEAFE" />
        </radialGradient>
        <linearGradient id={domeGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={HOUSE_PALETTE.crispWhite} />
          <stop offset="100%" stopColor="#DBEAFE" />
        </linearGradient>
      </defs>

      <circle cx="60" cy="60" r="58" fill={`url(#${bgGrad})`} />

      {/* Expanding protective cyber-shield pulse ring */}
      <circle
        cx="60"
        cy="62"
        r="42"
        fill="none"
        stroke={HOUSE_PALETTE.cyanGlow}
        strokeWidth="2"
        opacity="0.55"
      >
        {!reducedMotion && (
          <>
            <animate attributeName="r" values="36;48;36" dur="2.8s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.7;0.15;0.7" dur="2.8s" repeatCount="indefinite" />
          </>
        )}
      </circle>

      {/* Rotating radar dish on top */}
      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            values="-18 60 36; 18 60 36; -18 60 36"
            dur="3.2s"
            repeatCount="indefinite"
          />
        )}
        <line x1="60" y1="38" x2="60" y2="26" stroke={HOUSE_PALETTE.royalBlue} strokeWidth="3.5" strokeLinecap="round" />
        <path
          d="M44 24 Q60 12 76 24"
          fill="none"
          stroke={HOUSE_PALETTE.warmGold}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <circle cx="60" cy="19" r="3.2" fill={HOUSE_PALETTE.cyanGlow} />
      </g>

      {/* Guardian dome */}
      <path
        d="M28 74 A32 32 0 0 1 92 74 Z"
        fill={`url(#${domeGrad})`}
        stroke={HOUSE_PALETTE.royalBlue}
        strokeWidth="2.8"
      />
      {/* Royal Blue shoulder armour */}
      <path
        d="M28 74 Q36 58 46 54 L46 74 Z"
        fill={HOUSE_PALETTE.royalBlue}
      />
      <path
        d="M92 74 Q84 58 74 54 L74 74 Z"
        fill={HOUSE_PALETTE.royalBlue}
      />

      {/* Central scanner visor */}
      <rect
        x="40"
        y="48"
        width="40"
        height="18"
        rx="9"
        fill={HOUSE_PALETTE.deepNavy}
        stroke={HOUSE_PALETTE.warmGold}
        strokeWidth="2"
      />
      <circle cx="51" cy="57" r="4" fill={HOUSE_PALETTE.cyanGlow} />
      <circle cx="69" cy="57" r="4" fill={HOUSE_PALETTE.cyanGlow} />
      <rect x="57" y="55.5" width="6" height="3" rx="1.5" fill={HOUSE_PALETTE.goldLight} />

      {/* Turret pedestal base */}
      <rect
        x="24"
        y="74"
        width="72"
        height="14"
        rx="7"
        fill={HOUSE_PALETTE.royalBlue}
        stroke={HOUSE_PALETTE.crispWhite}
        strokeWidth="2"
      />
      <rect x="34" y="88" width="52" height="12" rx="6" fill={HOUSE_PALETTE.deepNavy} stroke={HOUSE_PALETTE.warmGold} strokeWidth="2" />
      <circle cx="46" cy="94" r="2.6" fill={HOUSE_PALETTE.warmGold} />
      <circle cx="60" cy="94" r="2.6" fill={HOUSE_PALETTE.cyanGlow} />
      <circle cx="74" cy="94" r="2.6" fill={HOUSE_PALETTE.warmGold} />

      <MoodOverlay mood={mood} reducedMotion={reducedMotion} />
    </svg>
  );
}
