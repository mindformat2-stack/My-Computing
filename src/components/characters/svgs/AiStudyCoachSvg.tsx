import { useId } from 'react';
import { HOUSE_PALETTE, MoodOverlay, type CharacterSvgProps } from './svgShared';

/**
 * AI Study Coach: Floating holographic crystal/orb mentor with rotating
 * Royal Blue & Warm Gold orbital rings and friendly expressive eyes.
 */
export function AiStudyCoachSvg({
  mood = 'idle',
  reducedMotion = false,
  className = 'h-full w-full',
  title = 'AI Study Coach — Computing Mentor',
}: CharacterSvgProps) {
  const uid = useId().replace(/:/g, '');
  const bgGrad = `coach-bg-${uid}`;
  const orbGrad = `coach-orb-${uid}`;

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
        <radialGradient id={orbGrad} cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor={HOUSE_PALETTE.royalBright} />
          <stop offset="55%" stopColor={HOUSE_PALETTE.royalBlue} />
          <stop offset="100%" stopColor={HOUSE_PALETTE.deepNavy} />
        </radialGradient>
      </defs>

      <circle cx="60" cy="60" r="58" fill={`url(#${bgGrad})`} />

      {/* Outer Warm Gold orbital ring */}
      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="0 60 60"
            to="360 60 60"
            dur="11s"
            repeatCount="indefinite"
          />
        )}
        <ellipse
          cx="60"
          cy="60"
          rx="46"
          ry="20"
          transform="rotate(-24 60 60)"
          fill="none"
          stroke={HOUSE_PALETTE.warmGold}
          strokeWidth="2.6"
        />
        <circle cx="102" cy="42" r="4" fill={HOUSE_PALETTE.warmGold} />
      </g>

      {/* Counter-rotating Royal Blue orbital ring */}
      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="360 60 60"
            to="0 60 60"
            dur="9s"
            repeatCount="indefinite"
          />
        )}
        <ellipse
          cx="60"
          cy="60"
          rx="44"
          ry="18"
          transform="rotate(28 60 60)"
          fill="none"
          stroke={HOUSE_PALETTE.royalMid}
          strokeWidth="2.2"
          strokeDasharray="6 4"
        />
        <circle cx="20" cy="42" r="3.5" fill={HOUSE_PALETTE.cyanGlow} />
      </g>

      {/* Floating holographic crystal/orb mentor core */}
      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="translate"
            values="0 0; 0 -4; 0 0"
            dur="2.8s"
            repeatCount="indefinite"
          />
        )}

        {/* Faceted outer diamond glow */}
        <polygon
          points="60,22 92,60 60,98 28,60"
          fill={HOUSE_PALETTE.cyanGlow}
          fillOpacity="0.18"
          stroke={HOUSE_PALETTE.goldLight}
          strokeWidth="1.5"
        />

        {/* Luminous orb */}
        <circle
          cx="60"
          cy="60"
          r="27"
          fill={`url(#${orbGrad})`}
          stroke={HOUSE_PALETTE.crispWhite}
          strokeWidth="2.4"
        />

        {/* Specular highlight */}
        <path
          d="M44 44 Q60 36 74 44"
          fill="none"
          stroke={HOUSE_PALETTE.crispWhite}
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.5"
        />

        {/* Friendly expressive eyes */}
        <ellipse cx="50" cy="57" rx="4.4" ry="5.2" fill={HOUSE_PALETTE.cyanBright}>
          {!reducedMotion && (
            <animate
              attributeName="ry"
              values="5.2;5.2;0.7;5.2;5.2"
              keyTimes="0;0.84;0.88;0.92;1"
              dur="4.2s"
              repeatCount="indefinite"
            />
          )}
        </ellipse>
        <ellipse cx="70" cy="57" rx="4.4" ry="5.2" fill={HOUSE_PALETTE.cyanBright}>
          {!reducedMotion && (
            <animate
              attributeName="ry"
              values="5.2;5.2;0.7;5.2;5.2"
              keyTimes="0;0.84;0.88;0.92;1"
              dur="4.2s"
              repeatCount="indefinite"
            />
          )}
        </ellipse>
        <circle cx="48.8" cy="55.2" r="1.5" fill={HOUSE_PALETTE.crispWhite} />
        <circle cx="68.8" cy="55.2" r="1.5" fill={HOUSE_PALETTE.crispWhite} />

        {/* Friendly smile */}
        <path d="M52 68 Q60 74 68 68" fill="none" stroke={HOUSE_PALETTE.goldLight} strokeWidth="2.4" strokeLinecap="round" />
      </g>

      <MoodOverlay mood={mood} reducedMotion={reducedMotion} />
    </svg>
  );
}
