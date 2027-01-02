import { useId } from 'react';
import { HOUSE_PALETTE, MoodOverlay, type CharacterSvgProps } from './svgShared';

/**
 * Owlbert: Round-spectacled mascot in Royal Blue & Warm Gold with gentle
 * head-tilt and slow eye-blink for 20-20-20 eye-rule wellness tips.
 */
export function OwlbertSvg({
  mood = 'wellness',
  reducedMotion = false,
  className = 'h-full w-full',
  title = 'Owlbert — Screen-Smart Wellness Guide',
}: CharacterSvgProps) {
  const uid = useId().replace(/:/g, '');
  const bgGrad = `owlbert-bg-${uid}`;
  const bodyGrad = `owlbert-body-${uid}`;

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
          <stop offset="100%" stopColor="#E0F2FE" />
        </radialGradient>
        <linearGradient id={bodyGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={HOUSE_PALETTE.royalMid} />
          <stop offset="100%" stopColor={HOUSE_PALETTE.royalBlue} />
        </linearGradient>
      </defs>

      <circle cx="60" cy="60" r="58" fill={`url(#${bgGrad})`} />

      {/* Torso */}
      <ellipse
        cx="60"
        cy="86"
        rx="28"
        ry="22"
        fill={`url(#${bodyGrad})`}
        stroke={HOUSE_PALETTE.crispWhite}
        strokeWidth="2"
      />
      <ellipse cx="60" cy="89" rx="17" ry="15" fill={HOUSE_PALETTE.crispWhite} opacity="0.92" />
      <path d="M51 86 Q60 92 69 86" fill="none" stroke={HOUSE_PALETTE.warmGold} strokeWidth="2" strokeLinecap="round" />
      <path d="M53 94 Q60 99 67 94" fill="none" stroke={HOUSE_PALETTE.royalMid} strokeWidth="2" strokeLinecap="round" />

      {/* Head with gentle tilt */}
      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            values="0 60 54; -4 60 54; 0 60 54; 4 60 54; 0 60 54"
            dur="5.2s"
            repeatCount="indefinite"
          />
        )}

        {/* Ear tufts */}
        <polygon points="30,40 34,20 49,33" fill={HOUSE_PALETTE.royalBlue} stroke={HOUSE_PALETTE.warmGold} strokeWidth="1.6" />
        <polygon points="90,40 86,20 71,33" fill={HOUSE_PALETTE.royalBlue} stroke={HOUSE_PALETTE.warmGold} strokeWidth="1.6" />

        {/* Round head */}
        <ellipse
          cx="60"
          cy="52"
          rx="32"
          ry="26"
          fill={`url(#${bodyGrad})`}
          stroke={HOUSE_PALETTE.crispWhite}
          strokeWidth="2.2"
        />

        {/* Crisp white facial disc */}
        <circle cx="47" cy="52" r="13" fill={HOUSE_PALETTE.crispWhite} />
        <circle cx="73" cy="52" r="13" fill={HOUSE_PALETTE.crispWhite} />

        {/* Slow-blinking eyes */}
        <ellipse cx="47" cy="52" rx="5.2" ry="5.8" fill={HOUSE_PALETTE.deepNavy}>
          {!reducedMotion && (
            <animate
              attributeName="ry"
              values="5.8;5.8;0.6;5.8;5.8"
              keyTimes="0;0.82;0.88;0.94;1"
              dur="4.8s"
              repeatCount="indefinite"
            />
          )}
        </ellipse>
        <ellipse cx="73" cy="52" rx="5.2" ry="5.8" fill={HOUSE_PALETTE.deepNavy}>
          {!reducedMotion && (
            <animate
              attributeName="ry"
              values="5.8;5.8;0.6;5.8;5.8"
              keyTimes="0;0.82;0.88;0.94;1"
              dur="4.8s"
              repeatCount="indefinite"
            />
          )}
        </ellipse>
        <circle cx="45.4" cy="50" r="1.8" fill={HOUSE_PALETTE.crispWhite} />
        <circle cx="71.4" cy="50" r="1.8" fill={HOUSE_PALETTE.crispWhite} />

        {/* Round Warm Gold spectacles */}
        <circle cx="47" cy="52" r="12.5" fill="none" stroke={HOUSE_PALETTE.warmGold} strokeWidth="2.8" />
        <circle cx="73" cy="52" r="12.5" fill="none" stroke={HOUSE_PALETTE.warmGold} strokeWidth="2.8" />
        <line x1="59.5" y1="52" x2="60.5" y2="52" stroke={HOUSE_PALETTE.warmGold} strokeWidth="2.8" />

        {/* Beak */}
        <polygon points="56,59 64,59 60,67" fill={HOUSE_PALETTE.warmGold} stroke={HOUSE_PALETTE.deepNavy} strokeWidth="1.4" />
      </g>

      <MoodOverlay mood={mood} reducedMotion={reducedMotion} />
    </svg>
  );
}
