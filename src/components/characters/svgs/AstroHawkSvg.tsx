import { useId } from 'react';
import { HOUSE_PALETTE, MoodOverlay, type CharacterSvgProps } from './svgShared';

/**
 * AstroHawk: Futuristic aerodynamic mascot with Royal Blue & Gold flight visor
 * and subtle wing-hover motion.
 */
export function AstroHawkSvg({
  mood = 'idle',
  reducedMotion = false,
  className = 'h-full w-full',
  title = 'AstroHawk — Mission Navigator',
}: CharacterSvgProps) {
  const uid = useId().replace(/:/g, '');
  const bgGrad = `astrohawk-bg-${uid}`;
  const suitGrad = `astrohawk-suit-${uid}`;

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
        <linearGradient id={suitGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={HOUSE_PALETTE.royalMid} />
          <stop offset="100%" stopColor={HOUSE_PALETTE.royalBlue} />
        </linearGradient>
      </defs>

      <circle cx="60" cy="60" r="58" fill={`url(#${bgGrad})`} />

      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="translate"
            values="0 0; 0 -4; 0 0"
            dur="2.6s"
            repeatCount="indefinite"
          />
        )}

        {/* Left aerodynamic wing */}
        <g>
          {!reducedMotion && (
            <animateTransform
              attributeName="transform"
              type="rotate"
              values="0 42 74; -7 42 74; 0 42 74"
              dur="2.2s"
              repeatCount="indefinite"
            />
          )}
          <path
            d="M42 72 L12 56 L18 76 L38 84 Z"
            fill={HOUSE_PALETTE.royalBlue}
            stroke={HOUSE_PALETTE.warmGold}
            strokeWidth="1.8"
          />
          <path d="M18 63 L36 74" stroke={HOUSE_PALETTE.goldLight} strokeWidth="2" strokeLinecap="round" />
        </g>

        {/* Right aerodynamic wing */}
        <g>
          {!reducedMotion && (
            <animateTransform
              attributeName="transform"
              type="rotate"
              values="0 78 74; 7 78 74; 0 78 74"
              dur="2.2s"
              repeatCount="indefinite"
            />
          )}
          <path
            d="M78 72 L108 56 L102 76 L82 84 Z"
            fill={HOUSE_PALETTE.royalBlue}
            stroke={HOUSE_PALETTE.warmGold}
            strokeWidth="1.8"
          />
          <path d="M102 63 L84 74" stroke={HOUSE_PALETTE.goldLight} strokeWidth="2" strokeLinecap="round" />
        </g>

        {/* Flight suit torso */}
        <path
          d="M40 76 L80 76 L74 102 L46 102 Z"
          fill={HOUSE_PALETTE.crispWhite}
          stroke={HOUSE_PALETTE.royalBlue}
          strokeWidth="2.2"
        />
        <polygon points="52,78 68,78 60,94" fill={HOUSE_PALETTE.warmGold} />

        {/* Crest */}
        <polygon points="48,30 60,15 72,30" fill={HOUSE_PALETTE.warmGold} />
        <polygon points="54,30 60,20 66,30" fill={HOUSE_PALETTE.royalBlue} />

        {/* Helmeted head */}
        <path
          d="M34 52 Q36 28 60 28 Q84 28 86 52 Q84 74 60 78 Q36 74 34 52 Z"
          fill={`url(#${suitGrad})`}
          stroke={HOUSE_PALETTE.crispWhite}
          strokeWidth="2.2"
        />

        {/* Sleek flight visor */}
        <path
          d="M37 47 Q60 40 83 47 L79 60 Q60 55 41 60 Z"
          fill={HOUSE_PALETTE.deepNavy}
          stroke={HOUSE_PALETTE.warmGold}
          strokeWidth="2"
        />
        {/* Glowing HUD optics */}
        <polygon points="45,51 56,53 54,57 44,55" fill={HOUSE_PALETTE.cyanGlow} />
        <polygon points="75,51 64,53 66,57 76,55" fill={HOUSE_PALETTE.cyanGlow} />

        {/* Golden aerodynamic beak */}
        <polygon
          points="53,61 67,61 60,72"
          fill={HOUSE_PALETTE.warmGold}
          stroke={HOUSE_PALETTE.deepNavy}
          strokeWidth="1.5"
        />
      </g>

      <MoodOverlay mood={mood} reducedMotion={reducedMotion} />
    </svg>
  );
}
