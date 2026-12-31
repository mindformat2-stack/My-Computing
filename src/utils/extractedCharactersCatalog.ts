/**
 * Catalog of the 15 raster JPG character images from /extracted-characters.html.
 * Excludes all 10 inline vector SVG game sprites/props.
 */

export type ExtractedCharacterId =
  | 'bitbot'
  | 'bytefox'
  | 'datapanda'
  | 'digital-artist'
  | 'novacoder'
  | 'pixelina'
  | 'robot-inventor'
  | 'space-explorer'
  | 'sparkychip'
  | 'young-coder'
  | 'bug-buster-glitch-bug'
  | 'bug-buster-turret-figure'
  | 'maze-rover-hero'
  | 'sky-dash-hero-figure'
  | 'ai-study-coach'
  | 'prop-firewall-turret'
  | 'prop-laser-turret'
  | 'prop-cyber-rover'
  | 'prop-glitch-drone'
  | 'prop-router-core'
  | 'prop-goal-portal';

export interface ExtractedCharacterMeta {
  id: ExtractedCharacterId;
  name: string;
  src: string;
  accentRing: string;
  clickClass: string;
  clickDurationMs: number;
  ariaLabel: string;
}

export const EXTRACTED_CHARACTER_IMAGES: readonly ExtractedCharacterMeta[] = [
  // Profile Avatars (10 JPG)
  {
    id: 'bitbot',
    name: 'BitBot',
    src: '/assets/extracted-characters/avatar-bitbot.jpg',
    accentRing: '#2554D4',
    clickClass: 'uab-click-bitbot',
    clickDurationMs: 760,
    ariaLabel: 'BitBot character — click to bounce and spin',
  },
  {
    id: 'bytefox',
    name: 'ByteFox',
    src: '/assets/extracted-characters/avatar-bytefox.jpg',
    accentRing: '#0F8B6D',
    clickClass: 'uab-click-bytefox',
    clickDurationMs: 650,
    ariaLabel: 'ByteFox character — click to hop',
  },
  {
    id: 'datapanda',
    name: 'DataPanda',
    src: '/assets/extracted-characters/avatar-datapanda.jpg',
    accentRing: '#10B981',
    clickClass: 'uab-click-datapanda',
    clickDurationMs: 680,
    ariaLabel: 'DataPanda character — click to wiggle',
  },
  {
    id: 'digital-artist',
    name: 'Digital Artist',
    src: '/assets/extracted-characters/avatar-digital-artist.jpg',
    accentRing: '#F46B53',
    clickClass: 'uab-click-sketchfox',
    clickDurationMs: 740,
    ariaLabel: 'Digital Artist character — click to pop',
  },
  {
    id: 'novacoder',
    name: 'NovaCoder',
    src: '/assets/extracted-characters/avatar-novacoder.jpg',
    accentRing: '#38BDF8',
    clickClass: 'uab-click-novacoder',
    clickDurationMs: 820,
    ariaLabel: 'NovaCoder character — click to loop',
  },
  {
    id: 'pixelina',
    name: 'Pixelina',
    src: '/assets/extracted-characters/avatar-pixelina.jpg',
    accentRing: '#A78BFA',
    clickClass: 'uab-click-pixelina',
    clickDurationMs: 700,
    ariaLabel: 'Pixelina character — click to double-hop',
  },
  {
    id: 'robot-inventor',
    name: 'Robot Inventor',
    src: '/assets/extracted-characters/avatar-robot-inventor.jpg?v=2',
    accentRing: '#D98A16',
    clickClass: 'uab-click-gearbot',
    clickDurationMs: 660,
    ariaLabel: 'Robot Inventor character — click to bounce',
  },
  {
    id: 'space-explorer',
    name: 'Space Explorer',
    src: '/assets/extracted-characters/avatar-space-explorer.jpg?v=2',
    accentRing: '#1D4ED8',
    clickClass: 'uab-click-skyranger',
    clickDurationMs: 780,
    ariaLabel: 'Space Explorer character — click to glide',
  },
  {
    id: 'sparkychip',
    name: 'SparkyChip',
    src: '/assets/extracted-characters/avatar-sparkychip.jpg',
    accentRing: '#F59E0B',
    clickClass: 'uab-click-sparkychip',
    clickDurationMs: 620,
    ariaLabel: 'SparkyChip character — click to spark',
  },
  {
    id: 'young-coder',
    name: 'Young Coder',
    src: '/assets/extracted-characters/avatar-young-coder.jpg?v=2',
    accentRing: '#0F8B6D',
    clickClass: 'uab-click-studybuddy',
    clickDurationMs: 680,
    ariaLabel: 'Young Coder character — click to bounce',
  },
  // Game Hero & Enemy Characters (4 JPG)
  {
    id: 'bug-buster-glitch-bug',
    name: 'Bug Buster Glitch Bug',
    src: '/assets/extracted-characters/game-bug-buster-glitch-bug.jpg',
    accentRing: '#E04E32',
    clickClass: 'uab-click-glitchbug',
    clickDurationMs: 600,
    ariaLabel: 'Glitch Bug character — click to dash',
  },
  {
    id: 'bug-buster-turret-figure',
    name: 'Bug Buster Turret',
    src: '/assets/extracted-characters/game-bug-buster-turret-figure.jpg',
    accentRing: '#10B981',
    clickClass: 'uab-click-turret',
    clickDurationMs: 620,
    ariaLabel: 'Bug Buster Turret character — click to pulse',
  },
  {
    id: 'maze-rover-hero',
    name: 'Maze Rover Hero',
    src: '/assets/extracted-characters/game-maze-rover-hero.jpg',
    accentRing: '#2554D4',
    clickClass: 'uab-click-mazerover',
    clickDurationMs: 660,
    ariaLabel: 'Maze Rover Hero character — click to hop',
  },
  {
    id: 'sky-dash-hero-figure',
    name: 'Sky Dash Hero',
    src: '/assets/extracted-characters/game-sky-dash-hero-figure.jpg',
    accentRing: '#06B6D4',
    clickClass: 'uab-click-skydash',
    clickDurationMs: 760,
    ariaLabel: 'Sky Dash Hero character — click to boost',
  },
  // Other Character Emblem (1 JPG)
  {
    id: 'ai-study-coach',
    name: 'AI Study Coach',
    src: '/assets/extracted-characters/emblem-ai-study-coach.jpg',
    accentRing: '#F59E0B',
    clickClass: 'uab-click-studycoach',
    clickDurationMs: 780,
    ariaLabel: 'AI Study Coach character — click to shimmer',
  },
  // Upgraded 3D Game Sprites & Props (6 JPG)
  {
    id: 'prop-firewall-turret',
    name: 'Firewall Turret',
    src: '/assets/extracted-characters/prop-bug-buster-firewall-turret.jpg',
    accentRing: '#38BDF8',
    clickClass: 'uab-click-turret',
    clickDurationMs: 620,
    ariaLabel: 'Firewall Turret — click to pulse',
  },
  {
    id: 'prop-laser-turret',
    name: 'Laser Turret',
    src: '/assets/extracted-characters/prop-bug-buster-laser-turret.jpg',
    accentRing: '#34D399',
    clickClass: 'uab-click-turret',
    clickDurationMs: 620,
    ariaLabel: 'Laser Turret — click to pulse',
  },
  {
    id: 'prop-cyber-rover',
    name: 'Cyber Rover',
    src: '/assets/extracted-characters/prop-pixel-forge-cyber-rover.jpg',
    accentRing: '#2554D4',
    clickClass: 'uab-click-mazerover',
    clickDurationMs: 660,
    ariaLabel: 'Cyber Rover — click to hop',
  },
  {
    id: 'prop-glitch-drone',
    name: 'Glitch Drone',
    src: '/assets/extracted-characters/prop-pixel-forge-glitch-drone.jpg',
    accentRing: '#FB7185',
    clickClass: 'uab-click-glitchbug',
    clickDurationMs: 600,
    ariaLabel: 'Glitch Drone — click to dash',
  },
  {
    id: 'prop-router-core',
    name: 'Router Core',
    src: '/assets/extracted-characters/prop-packet-dash-router-core.jpg',
    accentRing: '#38BDF8',
    clickClass: 'uab-click-sparkychip',
    clickDurationMs: 620,
    ariaLabel: 'Router Core — click to spark',
  },
  {
    id: 'prop-goal-portal',
    name: 'Goal Portal',
    src: '/assets/extracted-characters/prop-maze-goal-portal.jpg',
    accentRing: '#10B981',
    clickClass: 'uab-click-novacoder',
    clickDurationMs: 820,
    ariaLabel: 'Goal Portal — click to swirl',
  },
] as const;

export const EXTRACTED_CHARACTER_MAP: Record<ExtractedCharacterId, ExtractedCharacterMeta> =
  Object.fromEntries(EXTRACTED_CHARACTER_IMAGES.map((c) => [c.id, c])) as Record<
    ExtractedCharacterId,
    ExtractedCharacterMeta
  >;

/**
 * Picks `count` random distinct characters from the 15 JPGs, prioritizing ones
 * not shown on the previous page so every page visit feels fresh.
 */
export function pickRandomizedCharacters(
  count: number,
  previousIds: ReadonlySet<ExtractedCharacterId>
): ExtractedCharacterMeta[] {
  const shuffle = <T,>(list: readonly T[]): T[] => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  const unseen = shuffle(EXTRACTED_CHARACTER_IMAGES.filter((c) => !previousIds.has(c.id)));
  const seen = shuffle(EXTRACTED_CHARACTER_IMAGES.filter((c) => previousIds.has(c.id)));
  return [...unseen, ...seen].slice(0, Math.min(count, EXTRACTED_CHARACTER_IMAGES.length));
}
