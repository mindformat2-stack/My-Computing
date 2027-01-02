export type CharacterId =
  | 'bitbot'
  | 'bytefox'
  | 'datapanda'
  | 'pixelina'
  | 'novacoder'
  | 'gearbot'
  | 'astrohawk'
  | 'sparkychip'
  | 'owlbert'
  | 'sketchfox'
  | 'bug-buster-turret'
  | 'maze-rover'
  | 'sky-dash-hero'
  | 'ai-study-coach';

export type MascotSize = 'sm' | 'md' | 'lg' | 'hero';
export type MascotMood = 'idle' | 'thinking' | 'celebrate' | 'wellness';
export type CharacterAssetMode = '3d-image' | 'animated-svg';
export type CharacterStrand = 'systems' | 'media' | 'programming' | 'data' | 'wellness';

export interface CharacterMeta {
  id: CharacterId;
  name: string;
  role: string;
  strand: CharacterStrand;
  assetMode: CharacterAssetMode;
  imageFilename?: string;
  publicEmblemPath?: string;
  accentGradient: string;
  defaultTagline: string;
  aliases: readonly string[];
}

export const CHARACTER_IDS: readonly CharacterId[] = [
  'bitbot',
  'bytefox',
  'datapanda',
  'pixelina',
  'novacoder',
  'gearbot',
  'astrohawk',
  'sparkychip',
  'owlbert',
  'sketchfox',
  'bug-buster-turret',
  'maze-rover',
  'sky-dash-hero',
  'ai-study-coach',
] as const;

export const CHARACTER_META: Record<CharacterId, CharacterMeta> = {
  bitbot: {
    id: 'bitbot',
    name: 'BitBot',
    role: 'Logic Companion',
    strand: 'systems',
    assetMode: '3d-image',
    imageFilename: 'avatar_bitbot_1797232369929.jpg',
    accentGradient: 'from-blue-900/35 via-blue-600/20 to-amber-400/30',
    defaultTagline: 'Step-by-step logic makes tricky problems simple.',
    aliases: ['tech-bitbot', 'bit-bot', 'bit_bot'],
  },
  bytefox: {
    id: 'bytefox',
    name: 'ByteFox',
    role: 'Code Scout',
    strand: 'programming',
    assetMode: '3d-image',
    imageFilename: 'avatar_bytefox_1797232371227.jpg',
    accentGradient: 'from-blue-800/35 via-amber-500/20 to-emerald-500/20',
    defaultTagline: 'Spot the pattern, test your code, and debug with confidence.',
    aliases: ['tech-bytefox', 'byte-fox', 'byte_fox'],
  },
  datapanda: {
    id: 'datapanda',
    name: 'DataPanda',
    role: 'Data Analyst',
    strand: 'data',
    assetMode: '3d-image',
    imageFilename: 'avatar_datapanda_1797232374650.jpg',
    accentGradient: 'from-amber-500/30 via-blue-800/25 to-emerald-500/20',
    defaultTagline: 'Organise facts clearly so every chart tells a true story.',
    aliases: ['tech-datapanda', 'data-panda', 'data_panda'],
  },
  pixelina: {
    id: 'pixelina',
    name: 'Pixelina',
    role: 'Digital Artist',
    strand: 'media',
    assetMode: '3d-image',
    imageFilename: 'avatar_pixelina_1797232371278.jpg',
    accentGradient: 'from-blue-900/30 via-amber-400/30 to-orange-500/20',
    defaultTagline: 'Every pixel and colour choice brings your digital design to life.',
    aliases: ['tech-pixelina'],
  },
  novacoder: {
    id: 'novacoder',
    name: 'NovaCoder',
    role: 'Systems Explorer',
    strand: 'programming',
    assetMode: '3d-image',
    imageFilename: 'avatar_novacoder_1797232374255.jpg',
    accentGradient: 'from-blue-900/40 via-blue-600/25 to-amber-400/25',
    defaultTagline: 'Build clean algorithms and test every branch like a pro.',
    aliases: ['tech-novacoder', 'tech-novacode', 'nova-coder', 'nova_coder'],
  },
  sparkychip: {
    id: 'sparkychip',
    name: 'SparkyChip',
    role: 'Circuit Guide',
    strand: 'systems',
    assetMode: '3d-image',
    imageFilename: 'avatar_sparkychip_1797232373307.jpg',
    accentGradient: 'from-amber-500/35 via-blue-800/25 to-blue-400/20',
    defaultTagline: 'Follow the inputs, processing, and outputs inside every device.',
    aliases: ['tech-sparkychip', 'sparky-chip', 'sparky_chip'],
  },
  'bug-buster-turret': {
    id: 'bug-buster-turret',
    name: 'Bug Buster Turret',
    role: 'Cyber-Shield Guardian',
    strand: 'systems',
    assetMode: '3d-image',
    imageFilename: 'bug_buster_turret_figure_1797197622516.jpg',
    accentGradient: 'from-blue-900/40 via-blue-500/25 to-amber-400/30',
    defaultTagline: 'Shield the network by spotting bugs and unsafe links early.',
    aliases: ['bug-buster', 'bug_buster', 'bug-buster-turret-figure', 'bugbuster'],
  },
  'maze-rover': {
    id: 'maze-rover',
    name: 'Maze Rover',
    role: 'Algorithm Explorer',
    strand: 'programming',
    assetMode: '3d-image',
    imageFilename: 'maze_rover_hero_1797479097346.jpg',
    accentGradient: 'from-blue-900/35 via-emerald-600/25 to-amber-400/30',
    defaultTagline: 'Plan your sequence carefully before you roll into the maze.',
    aliases: ['maze-rover-hero', 'maze_rover', 'cyberrover', 'cyber-rover', 'mazerover'],
  },
  'sky-dash-hero': {
    id: 'sky-dash-hero',
    name: 'Sky Dash Hero',
    role: 'Network Ranger',
    strand: 'systems',
    assetMode: '3d-image',
    imageFilename: 'sky_dash_hero_figure_1797197622355.jpg',
    accentGradient: 'from-blue-800/35 via-blue-400/25 to-amber-400/30',
    defaultTagline: 'Guide data packets swiftly and safely across the network.',
    aliases: ['sky-dash', 'sky_dash', 'sky-dash-hero-figure', 'space-explorer', 'skydash'],
  },
  gearbot: {
    id: 'gearbot',
    name: 'GearBot',
    role: 'Hardware Inventor',
    strand: 'systems',
    assetMode: 'animated-svg',
    accentGradient: 'from-blue-900/35 via-amber-500/25 to-blue-600/25',
    defaultTagline: 'Interlocking gears and smart sensors power great robotics.',
    aliases: ['gear-bot', 'gear_bot', 'robot-inventor', 'tech-gearbot'],
  },
  astrohawk: {
    id: 'astrohawk',
    name: 'AstroHawk',
    role: 'Mission Navigator',
    strand: 'systems',
    assetMode: 'animated-svg',
    accentGradient: 'from-blue-900/40 via-amber-400/30 to-blue-500/20',
    defaultTagline: 'Scan the horizon and navigate every digital mission cleanly.',
    aliases: ['astro-hawk', 'astro_hawk', 'tech-astrohawk'],
  },
  owlbert: {
    id: 'owlbert',
    name: 'Owlbert',
    role: 'Screen-Smart Wellness Guide',
    strand: 'wellness',
    assetMode: 'animated-svg',
    accentGradient: 'from-blue-900/35 via-amber-400/30 to-emerald-500/25',
    defaultTagline: 'Every 20 minutes, look 20 feet away for 20 seconds to rest your eyes.',
    aliases: ['owl-bert', 'owl_bert', 'wellness-guide', 'wellness-mascot', 'eye-rule-guide'],
  },
  sketchfox: {
    id: 'sketchfox',
    name: 'SketchFox',
    role: 'Vector Media Creator',
    strand: 'media',
    assetMode: 'animated-svg',
    accentGradient: 'from-blue-900/35 via-amber-500/30 to-orange-400/20',
    defaultTagline: 'Shape smooth vector curves and bold graphics with precision.',
    aliases: ['sketch-fox', 'sketch_fox', 'digital-artist', 'tech-sketchfox'],
  },
  'ai-study-coach': {
    id: 'ai-study-coach',
    name: 'AI Study Coach',
    role: 'Computing Mentor',
    strand: 'data',
    assetMode: 'animated-svg',
    publicEmblemPath: '/assets/extracted-characters/emblem-ai-study-coach.jpg',
    accentGradient: 'from-blue-900/40 via-blue-500/25 to-amber-400/35',
    defaultTagline: 'Ask thoughtful questions and reflect on how your code works.',
    aliases: ['study-coach', 'study_coach', 'young-coder', 'aistudycoach', 'ai_study_coach'],
  },
};

export const CHARACTER_ALIASES: Record<string, CharacterId> = (() => {
  const map: Record<string, CharacterId> = {};
  for (const id of CHARACTER_IDS) {
    map[id] = id;
    for (const alias of CHARACTER_META[id].aliases) {
      map[alias.toLowerCase()] = id;
    }
  }
  return map;
})();

/**
 * Resolves any canonical CharacterId or legacy/alias identifier to one of the
 * 14 canonical My Computing characters. Defaults safely to 'bitbot'.
 */
export function resolveCharacterId(input?: string | null): CharacterId {
  const normalised = (input ?? '').trim().toLowerCase().replace(/\s+/g, '-');
  if (!normalised) return 'bitbot';

  if (Object.hasOwn(CHARACTER_ALIASES, normalised)) {
    return CHARACTER_ALIASES[normalised];
  }

  const hyphenated = normalised.replace(/_/g, '-');
  if (Object.hasOwn(CHARACTER_ALIASES, hyphenated)) {
    return CHARACTER_ALIASES[hyphenated];
  }

  if (hyphenated.includes('owl')) return 'owlbert';
  if (hyphenated.includes('hawk')) return 'astrohawk';
  if (hyphenated.includes('bug') || hyphenated.includes('turret')) return 'bug-buster-turret';
  if (hyphenated.includes('rover') || hyphenated.includes('maze')) return 'maze-rover';
  if (hyphenated.includes('sky') || hyphenated.includes('dash')) return 'sky-dash-hero';
  if (hyphenated.includes('coach')) return 'ai-study-coach';
  if (hyphenated.includes('gear') || hyphenated.includes('inventor')) return 'gearbot';
  if (hyphenated.includes('sketch') || hyphenated.includes('artist')) return 'sketchfox';
  if (hyphenated.includes('panda')) return 'datapanda';
  if (hyphenated.includes('pixel')) return 'pixelina';
  if (hyphenated.includes('nova')) return 'novacoder';
  if (hyphenated.includes('sparky') || hyphenated.includes('chip')) return 'sparkychip';
  if (hyphenated.includes('fox')) return 'bytefox';

  return 'bitbot';
}

/**
 * Returns the canonical character ID for 20-20-20 eye-rule and posture wellness
 * tips, allowing modules under strict literal-string checks to resolve the
 * wellness mascot cleanly without embedding literal names.
 */
export function getWellnessCharacterId(): CharacterId {
  return 'owlbert';
}
