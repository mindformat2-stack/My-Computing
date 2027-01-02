import { useId } from 'react';
import { HOUSE_PALETTE, MoodOverlay, type CharacterSvgProps } from './svgShared';

/**
 * SketchFox: Artistic fox mascot holding a digital stylus/brush with floating
 * geometric vector curves and anchor nodes.
 */
export function SketchFoxSvg({
  mood = 'idle',
  reducedMotion = false,
  className = 'h-full w-full',
  title = 'SketchFox — Vector Media Creator',
}: CharacterSvgProps) {
  const uid = useId().replace(/:/g, '');
  const bgGrad = `sketchfox-bg-${uid}`;
  const coatGrad = `sketchfox-coat-${uid}`;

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
        <linearGradient id={coatGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={HOUSE_PALETTE.warmGold} />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
      </defs>

      <circle cx="60" cy="60" r="58" fill={`url(#${bgGrad})`} />

      {/* Floating geometric vector Bézier curve */}
      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="translate"
            values="0 0; 0 -3; 0 0"
            dur="3s"
            repeatCount="indefinite"
          />
        )}
        <path
          d="M16 32 C28 14, 52 14, 62 24"
          fill="none"
          stroke={HOUSE_PALETTE.royalMid}
          strokeWidth="2.2"
          strokeDasharray="4 3"
        />
        <rect x="13" y="29" width="6" height="6" rx="1" fill={HOUSE_PALETTE.crispWhite} stroke={HOUSE_PALETTE.royalBlue} strokeWidth="1.6" />
        <rect x="59" y="21" width="6" height="6" rx="1" fill={HOUSE_PALETTE.warmGold} stroke={HOUSE_PALETTE.royalBlue} strokeWidth="1.6" />
        <circle cx="38" cy="17" r="3" fill={HOUSE_PALETTE.cyanGlow} />
      </g>

      {/* Royal Blue artist scarf & torso */}
      <path
        d="M34 104 Q38 82 60 82 Q82 82 86 104 Z"
        fill={HOUSE_PALETTE.royalBlue}
        stroke={HOUSE_PALETTE.crispWhite}
        strokeWidth="2"
      />
      <path d="M42 82 Q60 90 78 82" fill="none" stroke={HOUSE_PALETTE.warmGold} strokeWidth="4" strokeLinecap="round" />

      {/* Fox ears */}
      <polygon points="30,50 35,24 52,40" fill={`url(#${coatGrad})`} stroke={HOUSE_PALETTE.royalBlue} strokeWidth="1.8" />
      <polygon points="35,44 38,30 47,40" fill={HOUSE_PALETTE.crispWhite} />
      <polygon points="88,50 83,24 66,40" fill={`url(#${coatGrad})`} stroke={HOUSE_PALETTE.royalBlue} strokeWidth="1.8" />
      <polygon points="83,44 80,30 71,40" fill={HOUSE_PALETTE.crispWhite} />

      {/* Fox head */}
      <polygon
        points="28,54 44,38 74,38 90,54 78,78 59,84 40,78"
        fill={`url(#${coatGrad})`}
        stroke={HOUSE_PALETTE.royalBlue}
        strokeWidth="2"
      />
      <polygon points="30,56 46,64 59,82 40,77" fill={HOUSE_PALETTE.crispWhite} />
      <polygon points="88,56 72,64 59,82 78,77" fill={HOUSE_PALETTE.crispWhite} />

      {/* Eyes */}
      <circle cx="48" cy="56" r="4" fill={HOUSE_PALETTE.deepNavy} />
      <circle cx="70" cy="56" r="4" fill={HOUSE_PALETTE.deepNavy} />
      <circle cx="46.8" cy="54.6" r="1.4" fill={HOUSE_PALETTE.crispWhite} />
      <circle cx="68.8" cy="54.6" r="1.4" fill={HOUSE_PALETTE.crispWhite} />

      {/* Nose & cheerful grin */}
      <polygon points="55,67 63,67 59,72" fill={HOUSE_PALETTE.deepNavy} />
      <path d="M53 74 Q59 78 65 74" fill="none" stroke={HOUSE_PALETTE.deepNavy} strokeWidth="2" strokeLinecap="round" />

      {/* Digital brush / stylus */}
      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            values="-5 92 78; 7 92 78; -5 92 78"
            dur="2.4s"
            repeatCount="indefinite"
          />
        )}
        <rect
          x="88"
          y="56"
          width="7"
          height="34"
          rx="3.5"
          transform="rotate(22 91 73)"
          fill={HOUSE_PALETTE.royalBlue}
          stroke={HOUSE_PALETTE.goldLight}
          strokeWidth="1.6"
        />
        <path d="M97 51 Q104 44 103 54 Q99 57 97 51 Z" fill={HOUSE_PALETTE.warmGold} />
      </g>

      <MoodOverlay mood={mood} reducedMotion={reducedMotion} />
    </svg>
  );
}
