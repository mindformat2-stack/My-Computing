import { useId } from 'react';
import { HOUSE_PALETTE, MoodOverlay, type CharacterSvgProps } from './svgShared';

/**
 * GearBot: Wheeled robotics companion with counter-rotating Warm Gold
 * interlocking gears and a cheerful LED smile.
 */
export function GearBotSvg({
  mood = 'idle',
  reducedMotion = false,
  className = 'h-full w-full',
  title = 'GearBot — Hardware Inventor',
}: CharacterSvgProps) {
  const uid = useId().replace(/:/g, '');
  const bgGrad = `gearbot-bg-${uid}`;
  const chassisGrad = `gearbot-chassis-${uid}`;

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
          <stop offset="100%" stopColor="#DBEAFE" />
        </radialGradient>
        <linearGradient id={chassisGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={HOUSE_PALETTE.royalMid} />
          <stop offset="100%" stopColor={HOUSE_PALETTE.royalBlue} />
        </linearGradient>
      </defs>

      <circle cx="60" cy="60" r="58" fill={`url(#${bgGrad})`} />

      {/* Left Warm Gold gear (clockwise) */}
      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="0 36 28"
            to="360 36 28"
            dur="7s"
            repeatCount="indefinite"
          />
        )}
        <circle cx="36" cy="28" r="11" fill={HOUSE_PALETTE.warmGold} stroke={HOUSE_PALETTE.deepNavy} strokeWidth="1.5" />
        <rect x="33.5" y="13" width="5" height="30" rx="2" fill={HOUSE_PALETTE.warmGold} />
        <rect x="21" y="25.5" width="30" height="5" rx="2" fill={HOUSE_PALETTE.warmGold} />
        <rect x="33.5" y="13" width="5" height="30" rx="2" transform="rotate(45 36 28)" fill={HOUSE_PALETTE.warmGold} />
        <rect x="33.5" y="13" width="5" height="30" rx="2" transform="rotate(-45 36 28)" fill={HOUSE_PALETTE.warmGold} />
        <circle cx="36" cy="28" r="5" fill={HOUSE_PALETTE.royalBlue} />
      </g>

      {/* Right interlocking Warm Gold gear (counter-clockwise) */}
      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="360 58 24"
            to="0 58 24"
            dur="5.5s"
            repeatCount="indefinite"
          />
        )}
        <circle cx="58" cy="24" r="9" fill={HOUSE_PALETTE.goldLight} stroke={HOUSE_PALETTE.deepNavy} strokeWidth="1.5" />
        <rect x="56" y="12" width="4" height="24" rx="1.5" fill={HOUSE_PALETTE.goldLight} />
        <rect x="46" y="22" width="24" height="4" rx="1.5" fill={HOUSE_PALETTE.goldLight} />
        <rect x="56" y="12" width="4" height="24" rx="1.5" transform="rotate(45 58 24)" fill={HOUSE_PALETTE.goldLight} />
        <rect x="56" y="12" width="4" height="24" rx="1.5" transform="rotate(-45 58 24)" fill={HOUSE_PALETTE.goldLight} />
        <circle cx="58" cy="24" r="4" fill={HOUSE_PALETTE.deepNavy} />
      </g>

      {/* Robotics chassis */}
      <rect
        x="26"
        y="38"
        width="68"
        height="48"
        rx="16"
        fill={`url(#${chassisGrad})`}
        stroke={HOUSE_PALETTE.crispWhite}
        strokeWidth="2.5"
      />
      <rect x="20" y="54" width="7" height="16" rx="3.5" fill={HOUSE_PALETTE.warmGold} />
      <rect x="93" y="54" width="7" height="16" rx="3.5" fill={HOUSE_PALETTE.warmGold} />

      {/* LED Faceplate */}
      <rect
        x="34"
        y="46"
        width="52"
        height="30"
        rx="10"
        fill={HOUSE_PALETTE.deepNavy}
        stroke={HOUSE_PALETTE.warmGold}
        strokeWidth="2"
      />

      {/* Glowing LED eyes */}
      <circle cx="48" cy="57" r="4.5" fill={HOUSE_PALETTE.cyanGlow} />
      <circle cx="72" cy="57" r="4.5" fill={HOUSE_PALETTE.cyanGlow} />
      <circle cx="46.8" cy="55.5" r="1.5" fill={HOUSE_PALETTE.crispWhite} />
      <circle cx="70.8" cy="55.5" r="1.5" fill={HOUSE_PALETTE.crispWhite} />

      {/* Cheerful LED dot smile */}
      <circle cx="50" cy="67" r="2" fill={HOUSE_PALETTE.goldLight} />
      <circle cx="55" cy="69.5" r="2" fill={HOUSE_PALETTE.goldLight} />
      <circle cx="60" cy="70.5" r="2" fill={HOUSE_PALETTE.goldLight} />
      <circle cx="65" cy="69.5" r="2" fill={HOUSE_PALETTE.goldLight} />
      <circle cx="70" cy="67" r="2" fill={HOUSE_PALETTE.goldLight} />

      {/* Dual wheels */}
      <rect x="34" y="88" width="18" height="14" rx="7" fill={HOUSE_PALETTE.deepNavy} stroke={HOUSE_PALETTE.warmGold} strokeWidth="2" />
      <rect x="68" y="88" width="18" height="14" rx="7" fill={HOUSE_PALETTE.deepNavy} stroke={HOUSE_PALETTE.warmGold} strokeWidth="2" />
      <circle cx="43" cy="95" r="3" fill={HOUSE_PALETTE.goldLight} />
      <circle cx="77" cy="95" r="3" fill={HOUSE_PALETTE.goldLight} />
      <rect x="48" y="92" width="24" height="6" rx="3" fill={HOUSE_PALETTE.royalBlue} />

      <MoodOverlay mood={mood} reducedMotion={reducedMotion} />
    </svg>
  );
}
