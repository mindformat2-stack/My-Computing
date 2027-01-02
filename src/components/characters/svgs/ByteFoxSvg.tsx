import { useId } from 'react';
import { HOUSE_PALETTE, MoodOverlay, type CharacterSvgProps } from './svgShared';

/**
 * ByteFox: Geometric Royal Blue & Gold cyber-fox with blinking visor optics,
 * subtle ear twitch, and tail sway.
 */
export function ByteFoxSvg({
  mood = 'idle',
  reducedMotion = false,
  className = 'h-full w-full',
  title = 'ByteFox — Code Scout',
}: CharacterSvgProps) {
  const uid = useId().replace(/:/g, '');
  const bgGrad = `bytefox-bg-${uid}`;
  const furGrad = `bytefox-fur-${uid}`;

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
        <linearGradient id={furGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={HOUSE_PALETTE.royalMid} />
          <stop offset="100%" stopColor={HOUSE_PALETTE.royalBlue} />
        </linearGradient>
      </defs>

      <circle cx="60" cy="60" r="58" fill={`url(#${bgGrad})`} />

      {/* Geometric swaying tail */}
      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            values="-5 80 86; 6 80 86; -5 80 86"
            dur="2.6s"
            repeatCount="indefinite"
          />
        )}
        <polygon
          points="78,88 106,74 102,94 82,98"
          fill={HOUSE_PALETTE.royalBlue}
          stroke={HOUSE_PALETTE.crispWhite}
          strokeWidth="1.5"
        />
        <polygon points="96,79 106,74 103,87" fill={HOUSE_PALETTE.warmGold} />
      </g>

      {/* Body collar */}
      <polygon
        points="42,80 78,80 84,104 36,104"
        fill={HOUSE_PALETTE.deepNavy}
        stroke={HOUSE_PALETTE.warmGold}
        strokeWidth="2"
      />
      <polygon points="50,80 70,80 60,96" fill={HOUSE_PALETTE.crispWhite} />

      {/* Left ear with subtle twitch */}
      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            values="0 38 40; -7 38 40; 0 38 40; 0 38 40"
            keyTimes="0;0.12;0.24;1"
            dur="4.4s"
            repeatCount="indefinite"
          />
        )}
        <polygon points="28,48 33,18 52,36" fill={`url(#${furGrad})`} stroke={HOUSE_PALETTE.crispWhite} strokeWidth="1.8" />
        <polygon points="33,42 36,25 46,36" fill={HOUSE_PALETTE.warmGold} />
      </g>

      {/* Right ear */}
      <polygon points="92,48 87,18 68,36" fill={`url(#${furGrad})`} stroke={HOUSE_PALETTE.crispWhite} strokeWidth="1.8" />
      <polygon points="87,42 84,25 74,36" fill={HOUSE_PALETTE.warmGold} />

      {/* Geometric fox head */}
      <polygon
        points="26,52 44,34 76,34 94,52 80,78 60,86 40,78"
        fill={`url(#${furGrad})`}
        stroke={HOUSE_PALETTE.crispWhite}
        strokeWidth="2"
      />
      {/* Crisp white cheeks */}
      <polygon points="28,54 46,62 60,84 40,77" fill={HOUSE_PALETTE.crispWhite} opacity="0.92" />
      <polygon points="92,54 74,62 60,84 80,77" fill={HOUSE_PALETTE.crispWhite} opacity="0.92" />

      {/* Cyber visor strip */}
      <polygon
        points="35,48 85,48 80,62 40,62"
        fill={HOUSE_PALETTE.deepNavy}
        stroke={HOUSE_PALETTE.warmGold}
        strokeWidth="1.8"
      />

      {/* Blinking visor optics */}
      <rect x="44" y="52" width="11" height="5.5" rx="2.5" fill={HOUSE_PALETTE.cyanGlow}>
        {!reducedMotion && (
          <animate
            attributeName="height"
            values="5.5;5.5;0.8;5.5;5.5"
            keyTimes="0;0.82;0.86;0.9;1"
            dur="3.8s"
            repeatCount="indefinite"
          />
        )}
      </rect>
      <rect x="65" y="52" width="11" height="5.5" rx="2.5" fill={HOUSE_PALETTE.cyanGlow}>
        {!reducedMotion && (
          <animate
            attributeName="height"
            values="5.5;5.5;0.8;5.5;5.5"
            keyTimes="0;0.82;0.86;0.9;1"
            dur="3.8s"
            repeatCount="indefinite"
          />
        )}
      </rect>

      {/* Nose & smile */}
      <polygon points="56,72 64,72 60,77" fill={HOUSE_PALETTE.deepNavy} />
      <path d="M55 79 Q60 83 65 79" fill="none" stroke={HOUSE_PALETTE.royalBlue} strokeWidth="2" strokeLinecap="round" />

      <MoodOverlay mood={mood} reducedMotion={reducedMotion} />
    </svg>
  );
}
