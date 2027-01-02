import { useId } from 'react';
import { HOUSE_PALETTE, MoodOverlay, type CharacterSvgProps } from './svgShared';

/**
 * Pixelina: Digital artist character with a Royal Blue beret, glowing Warm Gold
 * stylus, and orbiting pixel sparkles.
 */
export function PixelinaSvg({
  mood = 'idle',
  reducedMotion = false,
  className = 'h-full w-full',
  title = 'Pixelina — Digital Artist',
}: CharacterSvgProps) {
  const uid = useId().replace(/:/g, '');
  const bgGrad = `pixelina-bg-${uid}`;
  const beretGrad = `pixelina-beret-${uid}`;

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
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="100%" stopColor="#DBEAFE" />
        </radialGradient>
        <linearGradient id={beretGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={HOUSE_PALETTE.royalMid} />
          <stop offset="100%" stopColor={HOUSE_PALETTE.royalBlue} />
        </linearGradient>
      </defs>

      <circle cx="60" cy="60" r="58" fill={`url(#${bgGrad})`} />

      {/* Orbiting pixel sparkles */}
      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="0 60 60"
            to="360 60 60"
            dur="12s"
            repeatCount="indefinite"
          />
        )}
        <rect x="14" y="54" width="7" height="7" rx="1.5" fill={HOUSE_PALETTE.warmGold} />
        <rect x="97" y="42" width="6" height="6" rx="1.5" fill={HOUSE_PALETTE.cyanGlow} />
        <rect x="24" y="24" width="5.5" height="5.5" rx="1" fill={HOUSE_PALETTE.royalMid} />
      </g>

      {/* Artist smock */}
      <path
        d="M32 104 Q36 82 60 82 Q84 82 88 104 Z"
        fill={HOUSE_PALETTE.royalBlue}
        stroke={HOUSE_PALETTE.crispWhite}
        strokeWidth="2"
      />
      <circle cx="52" cy="94" r="3.5" fill={HOUSE_PALETTE.warmGold} />
      <circle cx="60" cy="91" r="3.5" fill={HOUSE_PALETTE.cyanGlow} />
      <circle cx="68" cy="94" r="3.5" fill={HOUSE_PALETTE.crispWhite} />

      {/* Head */}
      <circle
        cx="58"
        cy="58"
        r="25"
        fill={HOUSE_PALETTE.crispWhite}
        stroke={HOUSE_PALETTE.royalBlue}
        strokeWidth="2.4"
      />

      {/* Royal Blue beret */}
      <path
        d="M27 46 Q38 22 66 25 Q88 28 84 44 Q62 39 27 46 Z"
        fill={`url(#${beretGrad})`}
        stroke={HOUSE_PALETTE.crispWhite}
        strokeWidth="2"
      />
      <path d="M55 24 L59 18" stroke={HOUSE_PALETTE.warmGold} strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="71" cy="35" r="3.5" fill={HOUSE_PALETTE.warmGold} />

      {/* Expressive eyes */}
      <circle cx="49" cy="58" r="4" fill={HOUSE_PALETTE.deepNavy} />
      <circle cx="67" cy="58" r="4" fill={HOUSE_PALETTE.deepNavy} />
      <circle cx="47.8" cy="56.6" r="1.4" fill={HOUSE_PALETTE.crispWhite} />
      <circle cx="65.8" cy="56.6" r="1.4" fill={HOUSE_PALETTE.crispWhite} />

      {/* Warm smile */}
      <path d="M51 69 Q58 75 65 69" fill="none" stroke={HOUSE_PALETTE.royalBlue} strokeWidth="2.4" strokeLinecap="round" />

      {/* Glowing Warm Gold digital stylus */}
      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            values="-6 92 78; 6 92 78; -6 92 78"
            dur="2.4s"
            repeatCount="indefinite"
          />
        )}
        <rect
          x="87"
          y="54"
          width="7.5"
          height="36"
          rx="3.5"
          transform="rotate(24 91 72)"
          fill={HOUSE_PALETTE.warmGold}
          stroke={HOUSE_PALETTE.deepNavy}
          strokeWidth="1.5"
        />
        <polygon points="97,50 103,45 101,53" fill={HOUSE_PALETTE.cyanGlow} />
      </g>

      <MoodOverlay mood={mood} reducedMotion={reducedMotion} />
    </svg>
  );
}
