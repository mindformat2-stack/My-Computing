import type { MascotMood } from '../characterMeta';

export interface CharacterSvgProps {
  mood?: MascotMood;
  reducedMotion?: boolean;
  className?: string;
  title?: string;
}

export const HOUSE_PALETTE = {
  royalBlue: '#1E3A8A',
  royalMid: '#2563EB',
  royalBright: '#3B82F6',
  deepNavy: '#0F172A',
  slateNavy: '#1E293B',
  crispWhite: '#FFFFFF',
  softIce: '#EFF6FF',
  warmGold: '#F59E0B',
  goldLight: '#FCD34D',
  goldDeep: '#B45309',
  cyanGlow: '#38BDF8',
  cyanBright: '#7DD3FC',
  emeraldGlow: '#10B981',
  emeraldSoft: '#A7F3D0',
} as const;

export function MoodOverlay({
  mood = 'idle',
  reducedMotion = false,
}: {
  mood?: MascotMood;
  reducedMotion?: boolean;
}) {
  if (mood === 'celebrate') {
    return (
      <g aria-hidden="true">
        <path
          d="M22 26 L24.5 19 L27 26 L34 28.5 L27 31 L24.5 38 L22 31 L15 28.5 Z"
          fill={HOUSE_PALETTE.warmGold}
        >
          {!reducedMotion && (
            <animateTransform
              attributeName="transform"
              type="scale"
              values="0.85;1.15;0.85"
              dur="1.4s"
              repeatCount="indefinite"
              additive="sum"
            />
          )}
        </path>
        <path
          d="M95 20 L97 14.5 L99 20 L104.5 22 L99 24 L97 29.5 L95 24 L89.5 22 Z"
          fill={HOUSE_PALETTE.goldLight}
        >
          {!reducedMotion && (
            <animate
              attributeName="opacity"
              values="0.45;1;0.45"
              dur="1.1s"
              repeatCount="indefinite"
            />
          )}
        </path>
        <circle cx="98" cy="40" r="3" fill={HOUSE_PALETTE.cyanGlow}>
          {!reducedMotion && (
            <animate
              attributeName="r"
              values="2;3.6;2"
              dur="1.3s"
              repeatCount="indefinite"
            />
          )}
        </circle>
        <circle cx="20" cy="46" r="2.4" fill={HOUSE_PALETTE.goldLight} opacity="0.9" />
      </g>
    );
  }

  if (mood === 'thinking') {
    return (
      <g aria-hidden="true">
        <circle cx="90" cy="34" r="3" fill={HOUSE_PALETTE.crispWhite} stroke={HOUSE_PALETTE.royalBlue} strokeWidth="1.5">
          {!reducedMotion && (
            <animate
              attributeName="opacity"
              values="0.35;1;0.35"
              dur="1.8s"
              repeatCount="indefinite"
            />
          )}
        </circle>
        <circle cx="98" cy="25" r="4.5" fill={HOUSE_PALETTE.crispWhite} stroke={HOUSE_PALETTE.royalBlue} strokeWidth="1.5">
          {!reducedMotion && (
            <animate
              attributeName="opacity"
              values="0.35;1;0.35"
              begin="0.3s"
              dur="1.8s"
              repeatCount="indefinite"
            />
          )}
        </circle>
        <circle cx="105" cy="14" r="6" fill={HOUSE_PALETTE.goldLight} stroke={HOUSE_PALETTE.royalBlue} strokeWidth="1.5">
          {!reducedMotion && (
            <animate
              attributeName="opacity"
              values="0.4;1;0.4"
              begin="0.6s"
              dur="1.8s"
              repeatCount="indefinite"
            />
          )}
        </circle>
      </g>
    );
  }

  if (mood === 'wellness') {
    return (
      <g aria-hidden="true">
        <circle
          cx="60"
          cy="60"
          r="54"
          fill="none"
          stroke={HOUSE_PALETTE.emeraldGlow}
          strokeWidth="2.5"
          strokeDasharray="8 6"
          opacity="0.65"
        >
          {!reducedMotion && (
            <animate
              attributeName="opacity"
              values="0.3;0.8;0.3"
              dur="3.6s"
              repeatCount="indefinite"
            />
          )}
        </circle>
        <circle
          cx="60"
          cy="60"
          r="49"
          fill="none"
          stroke={HOUSE_PALETTE.goldLight}
          strokeWidth="1.4"
          opacity="0.45"
        >
          {!reducedMotion && (
            <animate
              attributeName="r"
              values="48;51;48"
              dur="3.6s"
              repeatCount="indefinite"
            />
          )}
        </circle>
      </g>
    );
  }

  return null;
}
