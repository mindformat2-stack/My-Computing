import { useId } from 'react';
import { HOUSE_PALETTE, MoodOverlay, type CharacterSvgProps } from './svgShared';

/**
 * Maze Rover: Six-wheeled coding rover with sweeping Warm Gold sensor beam and
 * bouncy wheel suspension.
 */
export function MazeRoverSvg({
  mood = 'idle',
  reducedMotion = false,
  className = 'h-full w-full',
  title = 'Maze Rover — Algorithm Explorer',
}: CharacterSvgProps) {
  const uid = useId().replace(/:/g, '');
  const bgGrad = `rover-bg-${uid}`;
  const beamGrad = `rover-beam-${uid}`;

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
        <linearGradient id={beamGrad} x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor={HOUSE_PALETTE.warmGold} stopOpacity="0.65" />
          <stop offset="100%" stopColor={HOUSE_PALETTE.goldLight} stopOpacity="0" />
        </linearGradient>
      </defs>

      <circle cx="60" cy="60" r="58" fill={`url(#${bgGrad})`} />

      {/* Sweeping Warm Gold sensor beam */}
      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            values="-12 72 34; 14 72 34; -12 72 34"
            dur="3s"
            repeatCount="indefinite"
          />
        )}
        <polygon points="72,34 114,20 114,48" fill={`url(#${beamGrad})`} />
      </g>

      {/* Bouncy chassis + sensor mast */}
      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="translate"
            values="0 0; 0 -2.5; 0 0"
            dur="1.6s"
            repeatCount="indefinite"
          />
        )}

        {/* Sensor mast & dual camera head */}
        <rect x="55" y="34" width="8" height="22" rx="3" fill={HOUSE_PALETTE.royalBlue} />
        <rect
          x="40"
          y="22"
          width="38"
          height="19"
          rx="8"
          fill={HOUSE_PALETTE.deepNavy}
          stroke={HOUSE_PALETTE.warmGold}
          strokeWidth="2.2"
        />
        <circle cx="52" cy="31.5" r="4.5" fill={HOUSE_PALETTE.cyanGlow} />
        <circle cx="66" cy="31.5" r="4.5" fill={HOUSE_PALETTE.goldLight} />
        <circle cx="50.8" cy="30.2" r="1.4" fill={HOUSE_PALETTE.crispWhite} />
        <circle cx="64.8" cy="30.2" r="1.4" fill={HOUSE_PALETTE.crispWhite} />

        {/* Main rover chassis */}
        <rect
          x="22"
          y="54"
          width="76"
          height="26"
          rx="10"
          fill={HOUSE_PALETTE.royalBlue}
          stroke={HOUSE_PALETTE.crispWhite}
          strokeWidth="2.4"
        />
        <rect x="30" y="60" width="38" height="14" rx="5" fill={HOUSE_PALETTE.crispWhite} />
        <rect x="35" y="64" width="12" height="6" rx="2" fill={HOUSE_PALETTE.warmGold} />
        <rect x="51" y="64" width="12" height="6" rx="2" fill={HOUSE_PALETTE.cyanGlow} />
        <circle cx="84" cy="67" r="5" fill={HOUSE_PALETTE.warmGold} />

        {/* Suspension struts */}
        <line x1="34" y1="80" x2="34" y2="88" stroke={HOUSE_PALETTE.warmGold} strokeWidth="3.2" />
        <line x1="60" y1="80" x2="60" y2="88" stroke={HOUSE_PALETTE.warmGold} strokeWidth="3.2" />
        <line x1="86" y1="80" x2="86" y2="88" stroke={HOUSE_PALETTE.warmGold} strokeWidth="3.2" />
      </g>

      {/* Six-wheeled rocker-bogie visual (3 front-side wheels + 3 back-offset rims) */}
      {[34, 60, 86].map((cx) => (
        <g key={cx}>
          <circle cx={cx - 4} cy="90" r="8.5" fill={HOUSE_PALETTE.slateNavy} opacity="0.65" />
          <circle cx={cx} cy="92" r="10" fill={HOUSE_PALETTE.deepNavy} stroke={HOUSE_PALETTE.warmGold} strokeWidth="2.2" />
          <circle cx={cx} cy="92" r="3.6" fill={HOUSE_PALETTE.goldLight} />
        </g>
      ))}

      <MoodOverlay mood={mood} reducedMotion={reducedMotion} />
    </svg>
  );
}
