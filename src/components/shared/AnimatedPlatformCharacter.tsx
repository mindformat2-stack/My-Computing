import { useMemo } from 'react';
import { motion } from 'motion/react';
import avatarBitBot from '../../assets/images/avatar_bitbot_1797232369929.jpg';
import avatarByteFox from '../../assets/images/avatar_bytefox_1797232371227.jpg';
import avatarDataPanda from '../../assets/images/avatar_datapanda_1797232374650.jpg';
import avatarPixelina from '../../assets/images/avatar_pixelina_1797232371278.jpg';
import avatarSparkyChip from '../../assets/images/avatar_sparkychip_1797232373307.jpg';
import mazeRoverHero from '../../assets/images/maze_rover_hero_1797479097346.jpg';

export type RigCharacterId =
  | 'bitbot'
  | 'bytefox'
  | 'datapanda'
  | 'pixelina'
  | 'sparkychip'
  | 'cyberrover';

export type CharacterAction = 'walk' | 'wave' | 'giggle' | 'wink' | 'dance' | 'oops';

export const RIG_CHARACTER_IDS: readonly RigCharacterId[] = [
  'bitbot',
  'bytefox',
  'datapanda',
  'pixelina',
  'sparkychip',
  'cyberrover',
];

export const RIG_CHARACTER_NAMES: Record<RigCharacterId, string> = {
  bitbot: 'BitBot',
  bytefox: 'ByteFox',
  datapanda: 'DataPanda',
  pixelina: 'Pixelina',
  sparkychip: 'SparkyChip',
  cyberrover: 'Cyber Rover',
};

export const HD_CHARACTER_PORTRAITS: Record<RigCharacterId, string> = {
  bitbot: avatarBitBot,
  bytefox: avatarByteFox,
  datapanda: avatarDataPanda,
  pixelina: avatarPixelina,
  sparkychip: avatarSparkyChip,
  cyberrover: mazeRoverHero,
};

export const HD_CHARACTER_RINGS: Record<RigCharacterId, string> = {
  bitbot: 'ring-blue-400/55 shadow-[0_8px_22px_rgba(37,84,212,0.28)]',
  bytefox: 'ring-orange-400/55 shadow-[0_8px_22px_rgba(234,88,12,0.28)]',
  datapanda: 'ring-emerald-400/55 shadow-[0_8px_22px_rgba(16,185,129,0.28)]',
  pixelina: 'ring-amber-300/60 shadow-[0_8px_22px_rgba(245,158,11,0.28)]',
  sparkychip: 'ring-blue-400/55 shadow-[0_8px_22px_rgba(14,165,233,0.28)]',
  cyberrover: 'ring-blue-400/55 shadow-[0_8px_22px_rgba(37,84,212,0.28)]',
};

export interface AnimatedPlatformCharacterProps {
  character: RigCharacterId;
  action?: CharacterAction;
  /** 1 = facing right/front, -1 = facing left */
  facing?: 1 | -1;
  /** Pixel width & height of the square character stage */
  size?: number;
  /** Optional external phase offset in seconds so groups don't move identically */
  phaseOffset?: number;
  reducedMotion?: boolean;
  className?: string;
}

/**
 * High-Definition 3D Pixar-style character portrait stage reusing the project's
 * profile-grade 3D character art with gentle GPU-accelerated motion per action.
 * Enforces strict 1:1 aspect ratio and zero flat 2D cartoon SVGs.
 */
export function AnimatedPlatformCharacter({
  character,
  action = 'walk',
  facing = 1,
  size = 96,
  phaseOffset = 0,
  reducedMotion = false,
  className = '',
}: AnimatedPlatformCharacterProps) {
  const prefersReduced =
    reducedMotion ||
    (typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches));

  const portraitSrc = HD_CHARACTER_PORTRAITS[character] ?? avatarBitBot;
  const charName = RIG_CHARACTER_NAMES[character] ?? 'BitBot';
  const ringStyle = HD_CHARACTER_RINGS[character] ?? HD_CHARACTER_RINGS.bitbot;

  const animateSpec = useMemo(() => {
    if (prefersReduced) {
      return { y: 0, rotate: 0, scale: 1 };
    }
    switch (action) {
      case 'wave':
        return {
          y: [0, -1.2, 0],
          rotate: [-1.8, 1.8, -1.8],
          scale: [1, 1.018, 1],
        };
      case 'giggle':
        return {
          y: [0, -1.5, 0],
          rotate: [-2.2, 2.2, -1.4, 1.4, 0],
          scale: [1, 1.022, 0.995, 1.018, 1],
        };
      case 'wink':
        return {
          y: [0, -1, 0],
          rotate: [0, 2.4, 0],
          scale: [1, 1.015, 1],
        };
      case 'dance':
        return {
          y: [0, -1.6, 0],
          rotate: [-2.4, 2.4, -2.4],
          scale: [1, 1.02, 1],
        };
      case 'oops':
        return {
          y: [0, -1.2, 0],
          rotate: [-2.6, 2.6, -2.6],
          scale: [1, 0.985, 1.01, 1],
        };
      case 'walk':
      default:
        return {
          y: [0, -1.1, 0],
          rotate: [-1.2, 1.2, -1.2],
          scale: [1, 1.012, 1],
        };
    }
  }, [action, prefersReduced]);

  const durationSec = action === 'giggle' || action === 'oops' ? 2.4 : action === 'dance' ? 2.8 : 3.6;

  return (
    <motion.div
      role="img"
      aria-label={charName}
      style={{ width: size, height: size }}
      animate={animateSpec}
      transition={
        prefersReduced
          ? { duration: 0 }
          : {
              duration: durationSec,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: (phaseOffset % 2) * 0.25,
            }
      }
      className={`relative aspect-square shrink-0 overflow-hidden rounded-full bg-slate-900/15 ring-2 ${ringStyle} select-none ${className}`}
    >
      <img
        src={portraitSrc}
        alt={charName}
        decoding="async"
        style={facing === -1 ? { transform: 'scaleX(-1)' } : undefined}
        className="h-full w-full aspect-square object-cover object-center"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/40"
      />
    </motion.div>
  );
}

export default AnimatedPlatformCharacter;
