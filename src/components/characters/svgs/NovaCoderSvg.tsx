import { useId } from 'react';
import { HOUSE_PALETTE, MoodOverlay, type CharacterSvgProps } from './svgShared';

/**
 * NovaCoder: Confident coder wearing a Royal Blue & Gold visor headset with
 * floating holographic </> code brackets.
 */
export function NovaCoderSvg({
  mood = 'idle',
  reducedMotion = false,
  className = 'h-full w-full',
  title = 'NovaCoder — Systems Explorer',
}: CharacterSvgProps) {
  const uid = useId().replace(/:/g, '');
  const bgGrad = `novacoder-bg-${uid}`;
  const visorGrad = `novacoder-visor-${uid}`;

  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label={title}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id={bgGrad} cx="50%" cy="38%" r="65%">
          <stop offset="0%" stopColor={HOUSE_PALETTE.softIce} />
          <stop offset="100%" stopColor="#CBD5E1" />
        </radialGradient>
        <linearGradient id={visorGrad} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={HOUSE_PALETTE.deepNavy} />
          <stop offset="50%" stopColor={HOUSE_PALETTE.royalBlue} />
          <stop offset="100%" stopColor={HOUSE_PALETTE.deepNavy} />
        </linearGradient>
      </defs>

      <circle cx="60" cy="60" r="58" fill={`url(#${bgGrad})`} />

      {/* Tech hoodie */}
      <path
        d="M28 106 Q34 80 60 80 Q86 80 92 106 Z"
        fill={HOUSE_PALETTE.royalBlue}
        stroke={HOUSE_PALETTE.warmGold}
        strokeWidth="2"
      />
      <path d="M48 82 L60 98 L72 82" fill="none" stroke={HOUSE_PALETTE.goldLight} strokeWidth="2.4" />

      {/* Headset band */}
      <path
        d="M31 54 A29 29 0 0 1 89 54"
        fill="none"
        stroke={HOUSE_PALETTE.royalBlue}
        strokeWidth="6"
        strokeLinecap="round"
      />
      <rect x="25" y="47" width="9" height="19" rx="4.5" fill={HOUSE_PALETTE.warmGold} />
      <rect x="86" y="47" width="9" height="19" rx="4.5" fill={HOUSE_PALETTE.warmGold} />

      {/* Head */}
      <circle
        cx="60"
        cy="56"
        r="24"
        fill={HOUSE_PALETTE.crispWhite}
        stroke={HOUSE_PALETTE.royalBlue}
        strokeWidth="2.4"
      />

      {/* Styled navy hair swoop */}
      <path
        d="M36 48 Q45 28 68 31 Q82 33 84 48 Q68 38 36 48 Z"
        fill={HOUSE_PALETTE.deepNavy}
      />

      {/* Royal Blue & Gold visor */}
      <rect
        x="37"
        y="48"
        width="46"
        height="15"
        rx="7.5"
        fill={`url(#${visorGrad})`}
        stroke={HOUSE_PALETTE.warmGold}
        strokeWidth="2"
      />
      <line x1="45" y1="55.5" x2="55" y2="55.5" stroke={HOUSE_PALETTE.cyanGlow} strokeWidth="2.8" strokeLinecap="round" />
      <line x1="65" y1="55.5" x2="75" y2="55.5" stroke={HOUSE_PALETTE.cyanGlow} strokeWidth="2.8" strokeLinecap="round" />

      {/* Confident smile */}
      <path d="M52 70 Q60 75 68 70" fill="none" stroke={HOUSE_PALETTE.deepNavy} strokeWidth="2.4" strokeLinecap="round" />

      {/* Floating holographic </> brackets */}
      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="translate"
            values="0 0; 0 -4; 0 0"
            dur="2.4s"
            repeatCount="indefinite"
          />
        )}
        <rect
          x="36"
          y="12"
          width="48"
          height="16"
          rx="8"
          fill={HOUSE_PALETTE.deepNavy}
          fillOpacity="0.92"
          stroke={HOUSE_PALETTE.cyanGlow}
          strokeWidth="1.4"
        />
        <text
          x="60"
          y="23.5"
          textAnchor="middle"
          fontFamily="monospace"
          fontSize="11"
          fontWeight="700"
          fill={HOUSE_PALETTE.goldLight}
        >
          {'</>'}
        </text>
      </g>

      <MoodOverlay mood={mood} reducedMotion={reducedMotion} />
    </svg>
  );
}
