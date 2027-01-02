import { useId } from 'react';
import { HOUSE_PALETTE, MoodOverlay, type CharacterSvgProps } from './svgShared';

/**
 * DataPanda: Panda data-scientist wearing Royal Blue & Gold spectacles with
 * blinking eyes and a floating miniature bar-chart hologram.
 */
export function DataPandaSvg({
  mood = 'idle',
  reducedMotion = false,
  className = 'h-full w-full',
  title = 'DataPanda — Data Analyst',
}: CharacterSvgProps) {
  const uid = useId().replace(/:/g, '');
  const bgGrad = `datapanda-bg-${uid}`;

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
          <stop offset="100%" stopColor="#FEF3C7" />
        </radialGradient>
      </defs>

      <circle cx="60" cy="60" r="58" fill={`url(#${bgGrad})`} />

      {/* Ears */}
      <circle cx="32" cy="34" r="12" fill={HOUSE_PALETTE.deepNavy} />
      <circle cx="88" cy="34" r="12" fill={HOUSE_PALETTE.deepNavy} />
      <circle cx="32" cy="34" r="5.5" fill={HOUSE_PALETTE.royalBlue} />
      <circle cx="88" cy="34" r="5.5" fill={HOUSE_PALETTE.royalBlue} />

      {/* Lab coat shoulders */}
      <path
        d="M28 104 Q32 82 60 82 Q88 82 92 104 Z"
        fill={HOUSE_PALETTE.royalBlue}
        stroke={HOUSE_PALETTE.crispWhite}
        strokeWidth="2"
      />
      <polygon points="52,82 68,82 60,99" fill={HOUSE_PALETTE.warmGold} />

      {/* Panda head */}
      <ellipse
        cx="60"
        cy="58"
        rx="33"
        ry="29"
        fill={HOUSE_PALETTE.crispWhite}
        stroke={HOUSE_PALETTE.royalBlue}
        strokeWidth="2.4"
      />

      {/* Dark eye patches */}
      <ellipse cx="45" cy="56" rx="10" ry="8.5" transform="rotate(-14 45 56)" fill={HOUSE_PALETTE.deepNavy} />
      <ellipse cx="75" cy="56" rx="10" ry="8.5" transform="rotate(14 75 56)" fill={HOUSE_PALETTE.deepNavy} />

      {/* Blinking eyes */}
      <ellipse cx="46" cy="56" rx="3.4" ry="4" fill={HOUSE_PALETTE.crispWhite}>
        {!reducedMotion && (
          <animate
            attributeName="ry"
            values="4;4;0.5;4;4"
            keyTimes="0;0.84;0.88;0.92;1"
            dur="4.4s"
            repeatCount="indefinite"
          />
        )}
      </ellipse>
      <ellipse cx="74" cy="56" rx="3.4" ry="4" fill={HOUSE_PALETTE.crispWhite}>
        {!reducedMotion && (
          <animate
            attributeName="ry"
            values="4;4;0.5;4;4"
            keyTimes="0;0.84;0.88;0.92;1"
            dur="4.4s"
            repeatCount="indefinite"
          />
        )}
      </ellipse>
      <circle cx="46.8" cy="55.5" r="1.6" fill={HOUSE_PALETTE.royalMid} />
      <circle cx="74.8" cy="55.5" r="1.6" fill={HOUSE_PALETTE.royalMid} />

      {/* Royal Blue & Gold spectacles */}
      <circle cx="45" cy="56" r="11" fill="none" stroke={HOUSE_PALETTE.warmGold} strokeWidth="2.6" />
      <circle cx="75" cy="56" r="11" fill="none" stroke={HOUSE_PALETTE.warmGold} strokeWidth="2.6" />
      <line x1="56" y1="56" x2="64" y2="56" stroke={HOUSE_PALETTE.royalBlue} strokeWidth="2.6" />

      {/* Nose and smile */}
      <ellipse cx="60" cy="67" rx="4.8" ry="3.2" fill={HOUSE_PALETTE.deepNavy} />
      <path d="M53 73 Q60 78 67 73" fill="none" stroke={HOUSE_PALETTE.deepNavy} strokeWidth="2.2" strokeLinecap="round" />

      {/* Floating miniature bar-chart hologram */}
      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="translate"
            values="0 0; 0 -3; 0 0"
            dur="2.4s"
            repeatCount="indefinite"
          />
        )}
        <rect
          x="84"
          y="64"
          width="26"
          height="22"
          rx="5"
          fill={HOUSE_PALETTE.deepNavy}
          fillOpacity="0.9"
          stroke={HOUSE_PALETTE.cyanGlow}
          strokeWidth="1.4"
        />
        <rect x="89" y="75" width="4" height="7" rx="1" fill={HOUSE_PALETTE.cyanGlow} />
        <rect x="95" y="71" width="4" height="11" rx="1" fill={HOUSE_PALETTE.warmGold} />
        <rect x="101" y="68" width="4" height="14" rx="1" fill={HOUSE_PALETTE.emeraldGlow} />
      </g>

      <MoodOverlay mood={mood} reducedMotion={reducedMotion} />
    </svg>
  );
}
