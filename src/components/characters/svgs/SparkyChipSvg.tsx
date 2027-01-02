import { useId } from 'react';
import { HOUSE_PALETTE, MoodOverlay, type CharacterSvgProps } from './svgShared';

/**
 * SparkyChip: Smiling microchip mascot with glowing Warm Gold circuit pins and
 * a pulsing core heartbeat.
 */
export function SparkyChipSvg({
  mood = 'idle',
  reducedMotion = false,
  className = 'h-full w-full',
  title = 'SparkyChip — Circuit Guide',
}: CharacterSvgProps) {
  const uid = useId().replace(/:/g, '');
  const bgGrad = `sparky-bg-${uid}`;
  const chipGrad = `sparky-chip-${uid}`;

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
        <linearGradient id={chipGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={HOUSE_PALETTE.royalMid} />
          <stop offset="100%" stopColor={HOUSE_PALETTE.deepNavy} />
        </linearGradient>
      </defs>

      <circle cx="60" cy="60" r="58" fill={`url(#${bgGrad})`} />

      {/* Circuit pins on all 4 sides */}
      <g fill={HOUSE_PALETTE.warmGold} stroke={HOUSE_PALETTE.deepNavy} strokeWidth="1.2">
        {/* Top pins */}
        <rect x="40" y="16" width="6" height="14" rx="2.5" />
        <rect x="57" y="16" width="6" height="14" rx="2.5" />
        <rect x="74" y="16" width="6" height="14" rx="2.5" />
        {/* Bottom pins */}
        <rect x="40" y="90" width="6" height="14" rx="2.5" />
        <rect x="57" y="90" width="6" height="14" rx="2.5" />
        <rect x="74" y="90" width="6" height="14" rx="2.5" />
        {/* Left pins */}
        <rect x="16" y="40" width="14" height="6" rx="2.5" />
        <rect x="16" y="57" width="14" height="6" rx="2.5" />
        <rect x="16" y="74" width="14" height="6" rx="2.5" />
        {/* Right pins */}
        <rect x="90" y="40" width="14" height="6" rx="2.5" />
        <rect x="90" y="57" width="14" height="6" rx="2.5" />
        <rect x="90" y="74" width="14" height="6" rx="2.5" />
      </g>

      {/* Main microchip package */}
      <rect
        x="28"
        y="28"
        width="64"
        height="64"
        rx="14"
        fill={`url(#${chipGrad})`}
        stroke={HOUSE_PALETTE.warmGold}
        strokeWidth="3"
      />

      {/* Inner pulsing core frame */}
      <rect
        x="36"
        y="36"
        width="48"
        height="48"
        rx="9"
        fill="none"
        stroke={HOUSE_PALETTE.cyanGlow}
        strokeWidth="1.8"
        opacity="0.7"
      >
        {!reducedMotion && (
          <animate attributeName="opacity" values="0.35;0.95;0.35" dur="1.8s" repeatCount="indefinite" />
        )}
      </rect>

      {/* Sparky eyes */}
      <circle cx="49" cy="54" r="5" fill={HOUSE_PALETTE.goldLight} />
      <circle cx="71" cy="54" r="5" fill={HOUSE_PALETTE.goldLight} />
      <circle cx="49" cy="54" r="2.2" fill={HOUSE_PALETTE.deepNavy} />
      <circle cx="71" cy="54" r="2.2" fill={HOUSE_PALETTE.deepNavy} />
      <circle cx="47.8" cy="52.5" r="1" fill={HOUSE_PALETTE.crispWhite} />
      <circle cx="69.8" cy="52.5" r="1" fill={HOUSE_PALETTE.crispWhite} />

      {/* Smiling mouth */}
      <path d="M50 67 Q60 75 70 67" fill="none" stroke={HOUSE_PALETTE.crispWhite} strokeWidth="2.8" strokeLinecap="round" />

      {/* Heartbeat core spark */}
      <polygon points="60,39 62.5,44 60,49 57.5,44" fill={HOUSE_PALETTE.warmGold}>
        {!reducedMotion && (
          <animate attributeName="opacity" values="0.5;1;0.5" dur="1.4s" repeatCount="indefinite" />
        )}
      </polygon>

      <MoodOverlay mood={mood} reducedMotion={reducedMotion} />
    </svg>
  );
}
