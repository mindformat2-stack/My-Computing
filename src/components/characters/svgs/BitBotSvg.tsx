import { useId } from 'react';
import { HOUSE_PALETTE, MoodOverlay, type CharacterSvgProps } from './svgShared';

/**
 * BitBot: Rounded Royal Blue & Gold robot with glowing cyan visor eyes,
 * antenna pulse, and gentle harmonic float.
 */
export function BitBotSvg({
  mood = 'idle',
  reducedMotion = false,
  className = 'h-full w-full',
  title = 'BitBot — Logic Companion',
}: CharacterSvgProps) {
  const uid = useId().replace(/:/g, '');
  const bodyGrad = `bitbot-body-${uid}`;
  const visorGrad = `bitbot-visor-${uid}`;
  const bgGrad = `bitbot-bg-${uid}`;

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
        <linearGradient id={bodyGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={HOUSE_PALETTE.royalMid} />
          <stop offset="100%" stopColor={HOUSE_PALETTE.royalBlue} />
        </linearGradient>
        <linearGradient id={visorGrad} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={HOUSE_PALETTE.slateNavy} />
          <stop offset="100%" stopColor={HOUSE_PALETTE.deepNavy} />
        </linearGradient>
      </defs>

      <circle cx="60" cy="60" r="58" fill={`url(#${bgGrad})`} />

      {/* Ground shadow */}
      <ellipse cx="60" cy="104" rx="22" ry="4.5" fill={HOUSE_PALETTE.royalBlue} opacity="0.18">
        {!reducedMotion && (
          <animate attributeName="rx" values="22;18;22" dur="2.8s" repeatCount="indefinite" />
        )}
      </ellipse>

      {/* Harmonic floating robot group */}
      <g>
        {!reducedMotion && (
          <animateTransform
            attributeName="transform"
            type="translate"
            values={mood === 'celebrate' ? '0 0; 0 -6; 0 0' : '0 0; 0 -3.5; 0 0'}
            dur={mood === 'celebrate' ? '1.2s' : '2.8s'}
            repeatCount="indefinite"
          />
        )}

        {/* Antenna */}
        <line
          x1="60"
          y1="28"
          x2="60"
          y2="16"
          stroke={HOUSE_PALETTE.royalBlue}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <circle cx="60" cy="14" r="5.5" fill={HOUSE_PALETTE.warmGold} stroke={HOUSE_PALETTE.crispWhite} strokeWidth="1.5">
          {!reducedMotion && (
            <animate attributeName="r" values="5;6.5;5" dur="1.8s" repeatCount="indefinite" />
          )}
        </circle>
        <circle cx="60" cy="14" r="9" fill={HOUSE_PALETTE.goldLight} opacity="0.3">
          {!reducedMotion && (
            <animate attributeName="opacity" values="0.15;0.5;0.15" dur="1.8s" repeatCount="indefinite" />
          )}
        </circle>

        {/* Ear pods */}
        <rect x="21" y="45" width="9" height="18" rx="4.5" fill={HOUSE_PALETTE.warmGold} />
        <rect x="90" y="45" width="9" height="18" rx="4.5" fill={HOUSE_PALETTE.warmGold} />

        {/* Rounded head */}
        <rect
          x="27"
          y="28"
          width="66"
          height="50"
          rx="22"
          fill={`url(#${bodyGrad})`}
          stroke={HOUSE_PALETTE.crispWhite}
          strokeWidth="2.5"
        />

        {/* Specular top highlight */}
        <path
          d="M40 34 Q60 30 80 34"
          fill="none"
          stroke={HOUSE_PALETTE.crispWhite}
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.45"
        />

        {/* Visor */}
        <rect
          x="35"
          y="40"
          width="50"
          height="26"
          rx="12"
          fill={`url(#${visorGrad})`}
          stroke={HOUSE_PALETTE.warmGold}
          strokeWidth="2"
        />

        {/* Cyan visor eyes */}
        {mood === 'celebrate' ? (
          <g stroke={HOUSE_PALETTE.cyanBright} strokeWidth="3.2" strokeLinecap="round" fill="none">
            <path d="M44 53 Q49 47 54 53" />
            <path d="M66 53 Q71 47 76 53" />
          </g>
        ) : (
          <g>
            <ellipse cx="49" cy="52" rx="4.8" ry="5.5" fill={HOUSE_PALETTE.cyanGlow}>
              {!reducedMotion && (
                <animate
                  attributeName="ry"
                  values="5.5;5.5;0.7;5.5;5.5"
                  keyTimes="0;0.84;0.88;0.92;1"
                  dur="4.2s"
                  repeatCount="indefinite"
                />
              )}
            </ellipse>
            <ellipse cx="71" cy="52" rx="4.8" ry="5.5" fill={HOUSE_PALETTE.cyanGlow}>
              {!reducedMotion && (
                <animate
                  attributeName="ry"
                  values="5.5;5.5;0.7;5.5;5.5"
                  keyTimes="0;0.84;0.88;0.92;1"
                  dur="4.2s"
                  repeatCount="indefinite"
                />
              )}
            </ellipse>
            <circle cx="47.5" cy="50" r="1.6" fill={HOUSE_PALETTE.crispWhite} />
            <circle cx="69.5" cy="50" r="1.6" fill={HOUSE_PALETTE.crispWhite} />
          </g>
        )}

        {/* Friendly smile */}
        <path
          d={mood === 'thinking' ? 'M54 61 Q60 61 66 59.5' : 'M53 60 Q60 65 67 60'}
          fill="none"
          stroke={HOUSE_PALETTE.goldLight}
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* Compact rounded torso */}
        <rect
          x="39"
          y="78"
          width="42"
          height="20"
          rx="10"
          fill={HOUSE_PALETTE.crispWhite}
          stroke={HOUSE_PALETTE.royalBlue}
          strokeWidth="2.5"
        />
        <rect x="51" y="84" width="18" height="8" rx="4" fill={HOUSE_PALETTE.warmGold} />
        <circle cx="56" cy="88" r="1.8" fill={HOUSE_PALETTE.deepNavy} />
        <circle cx="64" cy="88" r="1.8" fill={HOUSE_PALETTE.deepNavy} />
      </g>

      <MoodOverlay mood={mood} reducedMotion={reducedMotion} />
    </svg>
  );
}
