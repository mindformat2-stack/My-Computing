import type {
  AbilityTier,
  BirdBodyShape,
  BirdCrestStyle,
  BirdRarity,
  BirdTailStyle,
  BirdWingStyle,
  BugQuestion,
  GameDataItem,
  Lesson,
  MagicalBird,
  MatchPair,
  PupilGamificationState,
  QuizQuestion,
  SequenceQuestion,
  Unit,
  YearGroup,
} from '../types/afl';
import { shuffleQuestionOptions } from './answerShuffle';

export interface BirdPalette {
  id: string;
  label: string;
  houseColor: 'blue' | 'red' | 'green' | 'yellow';
  body: string;
  belly: string;
  wing: string;
  accent: string;
  beak: string;
  aura: string;
}

export const BIRD_PALETTES: BirdPalette[] = [
  {
    id: 'cobalt-sky',
    label: 'Cobalt Sky',
    houseColor: 'blue',
    body: '#2554D4',
    belly: '#DBEAFE',
    wing: '#1D4ED8',
    accent: '#F59E0B',
    beak: '#F97316',
    aura: '#60A5FA',
  },
  {
    id: 'vermilion-ember',
    label: 'Vermilion Ember',
    houseColor: 'red',
    body: '#E04E32',
    belly: '#FFEDD5',
    wing: '#B91C1C',
    accent: '#FBBF24',
    beak: '#F59E0B',
    aura: '#FB7185',
  },
  {
    id: 'emerald-grove',
    label: 'Emerald Grove',
    houseColor: 'green',
    body: '#0F8B6D',
    belly: '#D1FAE5',
    wing: '#047857',
    accent: '#FACC15',
    beak: '#EA580C',
    aura: '#34D399',
  },
  {
    id: 'marigold-sun',
    label: 'Marigold Sun',
    houseColor: 'yellow',
    body: '#D98A16',
    belly: '#FEF3C7',
    wing: '#B45309',
    accent: '#2554D4',
    beak: '#DC2626',
    aura: '#FCD34D',
  },
  {
    id: 'amethyst-star',
    label: 'Amethyst Star',
    houseColor: 'blue',
    body: '#6D28D9',
    belly: '#EDE9FE',
    wing: '#4C1D95',
    accent: '#38BDF8',
    beak: '#F59E0B',
    aura: '#C084FC',
  },
  {
    id: 'cyber-teal',
    label: 'Cyber Teal',
    houseColor: 'green',
    body: '#0891B2',
    belly: '#CFFAFE',
    wing: '#0E7490',
    accent: '#F43F5E',
    beak: '#F59E0B',
    aura: '#22D3EE',
  },
  {
    id: 'coral-berry',
    label: 'Coral Berry',
    houseColor: 'red',
    body: '#DB2777',
    belly: '#FCE7F3',
    wing: '#9D174D',
    accent: '#FDE047',
    beak: '#F97316',
    aura: '#F472B6',
  },
  {
    id: 'solar-gold',
    label: 'Solar Sovereign',
    houseColor: 'yellow',
    body: '#CA8A04',
    belly: '#FEF9C3',
    wing: '#A16207',
    accent: '#2554D4',
    beak: '#EA580C',
    aura: '#FDE047',
  },
];

export const RARITY_CONFIG: Record<
  BirdRarity,
  {
    label: string;
    chancePct: number;
    coinValue: number;
    gemValue: number;
    colorHex: string;
    bgClass: string;
    borderClass: string;
    textClass: string;
  }
> = {
  normal: {
    label: 'Normal',
    chancePct: 78,
    coinValue: 50,
    gemValue: 0,
    colorHex: '#0F8B6D',
    bgClass: 'bg-[#0F8B6D]/10',
    borderClass: 'border-[#0F8B6D]',
    textClass: 'text-[#0F8B6D]',
  },
  rare: {
    label: 'Rare',
    chancePct: 19,
    coinValue: 150,
    gemValue: 0,
    colorHex: '#2554D4',
    bgClass: 'bg-[#2554D4]/10',
    borderClass: 'border-[#2554D4]',
    textClass: 'text-[#2554D4]',
  },
  'super-rare': {
    label: 'Super Rare',
    chancePct: 2,
    coinValue: 400,
    gemValue: 10,
    colorHex: '#E04E32',
    bgClass: 'bg-[#E04E32]/10',
    borderClass: 'border-[#E04E32]',
    textClass: 'text-[#E04E32]',
  },
  legendary: {
    label: 'Legendary',
    chancePct: 1,
    coinValue: 1000,
    gemValue: 50,
    colorHex: '#D98A16',
    bgClass: 'bg-[#D98A16]/14',
    borderClass: 'border-[#D98A16]',
    textClass: 'text-[#B4700C]',
  },
};

export const EGG_STAGE_META: Record<
  0 | 1 | 2 | 3 | 4,
  { title: string; subtitle: string; progressPct: number }
> = {
  0: {
    title: 'Stage 0 · Whole Egg',
    subtitle: 'Finish your lesson steps and answer questions to crack this Magical Egg!',
    progressPct: 0,
  },
  1: {
    title: 'Stage 1 · Small Crack',
    subtitle: 'Well done! A tiny crack appeared. 3 more right answers to hatch!',
    progressPct: 25,
  },
  2: {
    title: 'Stage 2 · Glowing Cracks',
    subtitle: 'Magical light is shining through! 2 more right answers to go!',
    progressPct: 50,
  },
  3: {
    title: 'Stage 3 · Big Wobble',
    subtitle: 'It is wobbling fast! Just 1 more right answer to hatch!',
    progressPct: 75,
  },
  4: {
    title: 'Stage 4 · Ready to Hatch!',
    subtitle: 'Tap your glowing egg now to meet your new Magical Bird!',
    progressPct: 100,
  },
};

const NAME_PREFIXES: Record<BirdRarity, string[]> = {
  normal: ['Pip', 'Sunny', 'Breezy', 'Chirpy', 'Pebble', 'Clover', 'Dotty', 'Milo'],
  rare: ['Spark', 'Nimbus', 'Cobalt', 'Zephyr', 'Pixel', 'Glimmer', 'Luma', 'Koda'],
  'super-rare': ['Nova', 'Prism', 'Blaze', 'Vortex', 'Astra', 'Ember', 'Quasar', 'Orion'],
  legendary: ['Aurelia', 'Solstice', 'Celestia', 'Chronos', 'Hyperion', 'Sovereign', 'Zenith'],
};

const SPECIES_SUFFIXES: Record<BirdBodyShape, string[]> = {
  round: ['Finch', 'Robin', 'Puff', 'Wren'],
  songbird: ['Lark', 'Jay', 'Pipit', 'Starling'],
  owl: ['Owlet', 'Sage', 'Hoot', 'Watcher'],
  phoenix: ['Phoenix', 'Sunwing', 'Firecrest', 'Aether'],
  swift: ['Swift', 'Falcon', 'Dasher', 'Comet'],
};

const BODY_SHAPES: BirdBodyShape[] = ['round', 'songbird', 'owl', 'phoenix', 'swift'];
const WING_STYLES: BirdWingStyle[] = ['feather', 'crystal', 'star', 'leaf', 'cyber'];
const CREST_STYLES: BirdCrestStyle[] = ['tuft', 'crown', 'halo', 'antenna', 'plume'];
const TAIL_STYLES: BirdTailStyle[] = ['fan', 'ribbon', 'flame', 'comet'];

function pickRandom<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

export function getBirdPalette(paletteId: string): BirdPalette {
  return BIRD_PALETTES.find((p) => p.id === paletteId) ?? BIRD_PALETTES[0];
}

export interface BirdRarityRollOptions {
  boostRare?: boolean;
  allowSuperRare?: boolean;
  allowLegendary?: boolean;
  guaranteeSparkTier?: 'super-rare' | 'legendary' | null;
}

export function rollBirdRarity(
  boostOrOpts: boolean | BirdRarityRollOptions = false
): BirdRarity {
  const opts: BirdRarityRollOptions =
    typeof boostOrOpts === 'boolean'
      ? { boostRare: boostOrOpts, allowSuperRare: true, allowLegendary: true }
      : boostOrOpts;

  const allowSuperRare = opts.allowSuperRare !== false;
  const allowLegendary = opts.allowLegendary !== false;

  // Exclusive Unit Golden Spark gives the lucky pupil a real shot (or guaranteed hatch on Mystery Egg!)
  if (opts.guaranteeSparkTier === 'legendary' && allowLegendary) {
    if (opts.boostRare || Math.random() < 0.55) return 'legendary';
    if (allowSuperRare) return 'super-rare';
    return 'rare';
  }
  if (opts.guaranteeSparkTier === 'super-rare' && allowSuperRare) {
    if (opts.boostRare || Math.random() < 0.65) return 'super-rare';
    return 'rare';
  }

  const r = Math.random() * 100;
  if (opts.boostRare) {
    // Mystery Golden Egg: still genuinely hard to hit Super Rare / Legendary, and gated by unit quota
    if (r < 2.5 && allowLegendary) return 'legendary';
    if (r < 11 && allowSuperRare) return 'super-rare';
    if (r < 45) return 'rare';
    return 'normal';
  }
  // Standard Egg: Normal 78%, Rare 19%, Super Rare 2.4% (if unlocked), Legendary 0.6% (if unlocked)
  if (r < 0.6 && allowLegendary) return 'legendary';
  if (r < 3.0 && allowSuperRare) return 'super-rare';
  if (r < 22) return 'rare';
  return 'normal';
}

export interface QatarSanctuaryBirdTemplate {
  id: string;
  name: string;
  speciesTitle: string;
  rarity: BirdRarity;
  bodyShape: BirdBodyShape;
  wingStyle: BirdWingStyle;
  crestStyle: BirdCrestStyle;
  tailStyle: BirdTailStyle;
  paletteId: string;
  ecoFact: string;
}

export const QATAR_SANCTUARY_BIRDS: QatarSanctuaryBirdTemplate[] = [
  {
    id: 'qatar-desert-wheatear',
    name: 'Desert Wheatear',
    speciesTitle: 'Qatar Desert Plains Songbird',
    rarity: 'normal',
    bodyShape: 'songbird',
    wingStyle: 'feather',
    crestStyle: 'tuft',
    tailStyle: 'fan',
    paletteId: 'marigold-sun',
    ecoFact:
      'Spotted across Qatar’s desert plains and coastal dunes, the Desert Wheatear perches upright on low acacia shrubs to watch for insects.',
  },
  {
    id: 'qatar-white-cheeked-bulbul',
    name: 'White-Cheeked Bulbul',
    speciesTitle: 'Doha Garden Songbird',
    rarity: 'normal',
    bodyShape: 'round',
    wingStyle: 'leaf',
    crestStyle: 'tuft',
    tailStyle: 'ribbon',
    paletteId: 'emerald-grove',
    ecoFact:
      'A lively resident of Doha’s parks and school gardens, known for its cheerful whistling call and crisp white cheek patches.',
  },
  {
    id: 'qatar-eurasian-hoopoe',
    name: 'Eurasian Hoopoe',
    speciesTitle: 'Crowned Gulf Visitor',
    rarity: 'rare',
    bodyShape: 'songbird',
    wingStyle: 'feather',
    crestStyle: 'plume',
    tailStyle: 'fan',
    paletteId: 'vermilion-ember',
    ecoFact:
      'Recognised by its fan-like crown of feathers, the Eurasian Hoopoe probes Doha lawns with its curved beak to find beetles and grubs.',
  },
  {
    id: 'qatar-al-thakira-flamingo',
    name: 'Al Thakira Greater Flamingo',
    speciesTitle: 'Al Thakira Mangrove Wader',
    rarity: 'rare',
    bodyShape: 'phoenix',
    wingStyle: 'crystal',
    crestStyle: 'plume',
    tailStyle: 'ribbon',
    paletteId: 'coral-berry',
    ecoFact:
      'Every winter, flocks of Greater Flamingos gather in Qatar’s Al Thakira Mangroves, filtering tiny algae and shrimp that give them their pink glow.',
  },
  {
    id: 'qatar-socotra-cormorant',
    name: 'Socotra Cormorant',
    speciesTitle: 'Arabian Gulf Sea Diver',
    rarity: 'super-rare',
    bodyShape: 'swift',
    wingStyle: 'cyber',
    crestStyle: 'antenna',
    tailStyle: 'comet',
    paletteId: 'cobalt-sky',
    ecoFact:
      'A skilled Arabian Gulf diver that forms huge swirling flocks offshore, plunging up to 15 metres deep to catch small fish.',
  },
  {
    id: 'qatar-al-hurr-saker-falcon',
    name: 'Al-Hurr the Saker Falcon',
    speciesTitle: 'Qatar Heritage Sky Sovereign',
    rarity: 'legendary',
    bodyShape: 'swift',
    wingStyle: 'star',
    crestStyle: 'crown',
    tailStyle: 'flame',
    paletteId: 'solar-gold',
    ecoFact:
      'Treasured in Qatari heritage and falconry for centuries, Al-Hurr the Saker Falcon can stoop across desert skies at over 150 km/h with razor-sharp vision.',
  },
];

export function generateProceduralBird(options?: {
  forcedRarity?: BirdRarity;
  boostRare?: boolean;
  allowSuperRare?: boolean;
  allowLegendary?: boolean;
  guaranteeSparkTier?: 'super-rare' | 'legendary' | null;
}): MagicalBird {
  const rarity =
    options?.forcedRarity ??
    rollBirdRarity({
      boostRare: Boolean(options?.boostRare),
      allowSuperRare: options?.allowSuperRare,
      allowLegendary: options?.allowLegendary,
      guaranteeSparkTier: options?.guaranteeSparkTier,
    });
  const rarityMeta = RARITY_CONFIG[rarity];

  // 42% chance to hatch a real Qatar & Arabian Gulf Sanctuary bird matching this rarity tier
  const qatarCandidates = QATAR_SANCTUARY_BIRDS.filter((b) => b.rarity === rarity);
  if (qatarCandidates.length > 0 && Math.random() < 0.42) {
    const template = pickRandom(qatarCandidates);
    return {
      id: `bird_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: template.name,
      speciesTitle: template.speciesTitle,
      rarity: template.rarity,
      bodyShape: template.bodyShape,
      wingStyle: template.wingStyle,
      crestStyle: template.crestStyle,
      tailStyle: template.tailStyle,
      paletteId: template.paletteId,
      coinValue: rarityMeta.coinValue,
      gemValue: rarityMeta.gemValue,
      hatchedAt: new Date().toISOString(),
      ecoFact: template.ecoFact,
    };
  }

  const bodyShape: BirdBodyShape =
    rarity === 'legendary'
      ? pickRandom(['phoenix', 'owl', 'swift'] as const)
      : rarity === 'super-rare'
        ? pickRandom(['phoenix', 'swift', 'owl', 'songbird'] as const)
        : pickRandom(BODY_SHAPES);

  const wingStyle: BirdWingStyle =
    rarity === 'legendary'
      ? pickRandom(['crystal', 'star', 'cyber'] as const)
      : pickRandom(WING_STYLES);

  const crestStyle: BirdCrestStyle =
    rarity === 'legendary'
      ? pickRandom(['crown', 'halo'] as const)
      : rarity === 'super-rare'
        ? pickRandom(['crown', 'plume', 'halo', 'antenna'] as const)
        : pickRandom(CREST_STYLES);

  const tailStyle: BirdTailStyle =
    rarity === 'legendary'
      ? pickRandom(['flame', 'comet', 'ribbon'] as const)
      : pickRandom(TAIL_STYLES);

  const palette =
    rarity === 'legendary'
      ? pickRandom(
          BIRD_PALETTES.filter((p) =>
            ['solar-gold', 'amethyst-star', 'vermilion-ember', 'cyber-teal'].includes(p.id)
          )
        )
      : pickRandom(BIRD_PALETTES);

  const prefix = pickRandom(NAME_PREFIXES[rarity]);
  const suffix = pickRandom(SPECIES_SUFFIXES[bodyShape]);

  return {
    id: `bird_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: `${prefix} the ${suffix}`,
    speciesTitle: `${palette.label} ${suffix}`,
    rarity,
    bodyShape,
    wingStyle,
    crestStyle,
    tailStyle,
    paletteId: palette.id,
    coinValue: rarityMeta.coinValue,
    gemValue: rarityMeta.gemValue,
    hatchedAt: new Date().toISOString(),
  };
}

export function createDefaultGamificationState(): PupilGamificationState {
  return {
    eggStage: 0,
    eggFragments: 0,
    coins: 20,
    gems: 0,
    streak: 0,
    totalCorrectAnswers: 0,
    hatchedBirds: [],
    equippedBirdId: null,
    gameHighScores: {
      treasureHunt: 0,
      skyDash: 0,
      bugBuster: 0,
      vaultHeist: 0,
      packetPost: 0,
    },
    seenQuestionIds: [],
    abilityTier: 'core',
    recentAccuracyWindow: [],
    lessonStepsCompleted: {},
    claimedActivityKeys: [],
    claimedPathwayIds: [],
    claimedClassChests: [],
    claimedSetBonusIds: [],
    recentRewards: [],
    ownedMarketPerks: [],
    equippedPerchFrame: null,
    tradesCompleted: 0,
    activityXpBonus: 0,
    updatedAt: new Date().toISOString(),
  };
}

// ============================================================================
// PEDAGOGICAL, DIFFERENTIATED & NON-REPEATING KS2 QUESTION ENGINE
// Strategies: Bloom's Taxonomy · PRIMM (Predict/Investigate/Modify) ·
// Diagnostic Misconception Detection · Spaced Retrieval · Worked-Example Transfer
// ============================================================================
export type PedagogyStrategy =
  | 'Retrieval'
  | 'PRIMM Predict'
  | 'Misconception Detective'
  | 'Debugging'
  | 'Applied Scenario'
  | 'Vocabulary Transfer';

export interface QuickCurriculumQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  topicTag: string;
  difficulty: AbilityTier;
  strategy: PedagogyStrategy;
  hint?: string;
}

export const ABILITY_TIER_META: Record<
  AbilityTier,
  { label: string; shortLabel: string; coinBonus: number; badgeClass: string; desc: string }
> = {
  foundation: {
    label: 'Starter',
    shortLabel: 'Starter',
    coinBonus: 0,
    badgeClass: 'border-[#0F8B6D] bg-[#0F8B6D]/12 text-[#065F46]',
    desc: 'Helpful clues and steady questions to build your confidence.',
  },
  core: {
    label: 'Standard',
    shortLabel: 'Standard',
    coinBonus: 4,
    badgeClass: 'border-[#2554D4] bg-[#2554D4]/12 text-[#1E3A8A]',
    desc: 'Great questions for practising everything in today’s lesson.',
  },
  stretch: {
    label: 'Challenge',
    shortLabel: 'Challenge',
    coinBonus: 10,
    badgeClass: 'border-[#D98A16] bg-[#D98A16]/15 text-[#92400E]',
    desc: 'Tricky brain teasers and extra Coins for every right answer!',
  },
};

function isQuiz(item: GameDataItem): item is QuizQuestion {
  return 'options' in item && 'correctIndex' in item;
}
function isMatch(item: GameDataItem): item is MatchPair {
  return 'left' in item && 'right' in item;
}
function isBug(item: GameDataItem): item is BugQuestion {
  return 'codeLines' in item && 'bugLineIndex' in item;
}
function isSeq(item: GameDataItem): item is SequenceQuestion {
  return 'steps' in item && Array.isArray(item.steps);
}

/**
 * Deterministic shuffle seeded by question ID so options do not reshuffle on React re-renders
 * while still appearing in varied positions (never always option A!).
 */
export function deterministicShuffleOptions(
  seedKey: string,
  options: string[],
  correctIndex: number
): { options: string[]; correctIndex: number } {
  const pairs = options.map((text, idx) => ({ text, isCorrect: idx === correctIndex }));
  let hash = 2166136261;
  for (let i = 0; i < seedKey.length; i++) {
    hash ^= seedKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  for (let i = pairs.length - 1; i > 0; i--) {
    hash = (Math.imul(hash, 1664525) + 1013904223) >>> 0;
    const j = hash % (i + 1);
    [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
  }
  return {
    options: pairs.map((p) => p.text),
    correctIndex: Math.max(0, pairs.findIndex((p) => p.isCorrect)),
  };
}

interface SeedQuestionSpec {
  id: string;
  yearGroups: YearGroup[];
  strand: 'programming' | 'systems' | 'media' | 'data' | 'safety';
  difficulty: AbilityTier;
  strategy: PedagogyStrategy;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  hint: string;
}

/**
 * Research-backed KS2 Computing differentiated question bank (Years 3–6).
 * Covers PRIMM prediction, misconception detection, debugging, and real-world transfer
 * so students ALWAYS encounter fresh, age-appropriate questions at their exact challenge level.
 */
const KS2_DIFFERENTIATED_PEDAGOGY_BANK: SeedQuestionSpec[] = [
  // ================= YEAR 3 & 4 PROGRAMMING (Sequence, Events, Repetition) =================
  {
    id: 'ped_p34_f1',
    yearGroups: ['Year 3', 'Year 4'],
    strand: 'programming',
    difficulty: 'foundation',
    strategy: 'Retrieval',
    prompt: 'What do we call a clear, step-by-step set of instructions for a computer to follow?',
    options: ['An algorithm', 'A wallpaper', 'A screen saver', 'A monitor cable'],
    correctIndex: 0,
    explanation: 'An algorithm is a precise sequence of steps written in the right order to solve a problem.',
    hint: 'Think of a recipe written step by step for a computer.',
  },
  {
    id: 'ped_p34_f2',
    yearGroups: ['Year 3', 'Year 4'],
    strand: 'programming',
    difficulty: 'foundation',
    strategy: 'Retrieval',
    prompt: 'In Scratch, which yellow block usually starts a program when the user clicks the top green icon?',
    options: ['When green flag clicked', 'Change colour by 25', 'Say Hello for 2 seconds', 'Hide sprite'],
    correctIndex: 0,
    explanation: 'Event blocks like "When green flag clicked" tell the sprite exactly when to begin running.',
    hint: 'Look for the Events block with a little green flag on it.',
  },
  {
    id: 'ped_p34_c1',
    yearGroups: ['Year 3', 'Year 4'],
    strand: 'programming',
    difficulty: 'core',
    strategy: 'PRIMM Predict',
    prompt: 'A sprite has [Move 10 steps] -> [Turn right 90°] inside a [Repeat 4] loop. What shape will its pen draw?',
    options: ['A square', 'A triangle', 'A straight line', 'A circle'],
    correctIndex: 0,
    explanation: 'Repeating 4 equal sides with four 90° corners draws a neat square!',
    hint: 'Count how many sides are drawn and look at the 90° corner turn.',
  },
  {
    id: 'ped_p34_c2',
    yearGroups: ['Year 3', 'Year 4'],
    strand: 'programming',
    difficulty: 'core',
    strategy: 'Misconception Detective',
    prompt: 'Sam says: "A computer can guess what I meant even if my blocks are in the wrong order." Why is Sam wrong?',
    options: [
      'Computers follow instructions in the exact order we give them',
      'Computers only read the last block in a program',
      'Computers ignore orange loop blocks on Fridays',
      'Computers always put blocks in alphabetical order',
    ],
    correctIndex: 0,
    explanation: 'Computers cannot guess what you mean — they follow every instruction in exact order.',
    hint: 'Does a computer think for itself, or follow the exact order of blocks?',
  },
  {
    id: 'ped_p34_c3',
    yearGroups: ['Year 3', 'Year 4'],
    strand: 'programming',
    difficulty: 'core',
    strategy: 'Debugging',
    prompt: 'A pupil wants their cat sprite to say "Hello!" and then glide across the stage, but it glides BEFORE speaking. What is the quickest fix?',
    options: [
      'Swap the blocks so "Say Hello!" comes above "Glide"',
      'Delete the cat sprite and restart the computer',
      'Change the backdrop colour to blue',
      'Put a Forever loop around the whole project',
    ],
    correctIndex: 0,
    explanation: 'Putting the two blocks in the right order fixes the mistake without deleting your work.',
    hint: 'Which block needs to happen first?',
  },
  {
    id: 'ped_p34_s1',
    yearGroups: ['Year 3', 'Year 4'],
    strand: 'programming',
    difficulty: 'stretch',
    strategy: 'PRIMM Predict',
    prompt: 'You change a loop from [Repeat 4: Move 50, Turn 90°] to [Repeat 6: Move 50, Turn 60°]. What happens?',
    options: [
      'The pen draws a 6-sided hexagon instead of a square',
      'The pen draws a smaller square in the same spot',
      'The program freezes forever because 6 is bigger than 4',
      'The sprite only moves backwards',
    ],
    correctIndex: 0,
    explanation: '6 × 60° = 360°, so repeating 6 equal sides with 60° turns draws a neat hexagon!',
    hint: 'Multiply the number of repeats by the turn angle: 6 × 60° = 360°.',
  },
  {
    id: 'ped_p34_s2',
    yearGroups: ['Year 3', 'Year 4'],
    strand: 'programming',
    difficulty: 'stretch',
    strategy: 'Applied Scenario',
    prompt: 'Why is using a [Repeat 8] loop better than joining 8 copies of the same [Move + Stamp] blocks together?',
    options: [
      'Your code is shorter, tidier, and you only need to change one place to update all 8 steps',
      'Loops make the computer screen wider',
      'Scratch stops working if you use more than 5 blocks',
      'Copying blocks uses up the school Wi-Fi',
    ],
    correctIndex: 0,
    explanation: 'Loops keep your code neat and make fixing or changing patterns much quicker.',
    hint: 'If you wanted to change Move 20 to Move 30 later, how many places would you need to edit?',
  },

  // ================= YEAR 5 & 6 PROGRAMMING =================
  {
    id: 'ped_p56_f1',
    yearGroups: ['Year 5', 'Year 6'],
    strand: 'programming',
    difficulty: 'foundation',
    strategy: 'Retrieval',
    prompt: 'In coding, what is a "variable" used for?',
    options: [
      'Storing a value — like a Score or Timer — that can change while the program runs',
      'Drawing a colourful sprite costume',
      'Plugging a keyboard cable into a computer',
      'Printing a worksheet onto paper',
    ],
    correctIndex: 0,
    explanation: 'A variable is like a labelled box in the computer’s memory that holds a value which can change.',
    hint: 'Think of Score, Lives, or Timer in a game.',
  },
  {
    id: 'ped_p56_f2',
    yearGroups: ['Year 5', 'Year 6'],
    strand: 'programming',
    difficulty: 'foundation',
    strategy: 'Retrieval',
    prompt: 'Which coding block lets a program choose between two different actions depending on a rule?',
    options: ['Selection (If... Then... Else)', 'Renaming a file', 'Making text bold', 'Changing screen brightness'],
    correctIndex: 0,
    explanation: 'Selection checks if a rule is True or False to decide which code to run.',
    hint: 'Look for the "If... Then... Else" choice block.',
  },
  {
    id: 'ped_p56_c1',
    yearGroups: ['Year 5', 'Year 6'],
    strand: 'programming',
    difficulty: 'core',
    strategy: 'PRIMM Predict',
    prompt: 'Look at this code: [Set Score to 0] -> [Repeat 3: Change Score by 5] -> [If Score > 10 then Say "Win!" else Say "Try Again"]. What happens?',
    options: ['"Win!" appears because Score reaches 15', '"Try Again" appears because Score stays at 0', '"Win!" appears because Score is 5', 'Nothing appears on screen'],
    correctIndex: 0,
    explanation: '0 + 5 + 5 + 5 = 15. Because 15 is bigger than 10, the sprite says "Win!".',
    hint: 'Add 5 to the Score three times, then check if it is bigger than 10.',
  },
  {
    id: 'ped_p56_c2',
    yearGroups: ['Year 5', 'Year 6'],
    strand: 'programming',
    difficulty: 'core',
    strategy: 'Debugging',
    prompt: 'Every time a pupil clicks the Green Flag to play their game again, the Score starts at 40 instead of 0! What is missing?',
    options: [
      'A reset block: [Set Score to 0] right under [When green flag clicked]',
      'A louder sound effect when the game ends',
      'More costumes on the stage background',
      'Changing [Change Score by 1] to [Change Score by 10]',
    ],
    correctIndex: 0,
    explanation: 'Variables keep their old number until you reset them back to 0 at the start of the game.',
    hint: 'How do you set the Score back to 0 every time a new game starts?',
  },
  {
    id: 'ped_p56_c3',
    yearGroups: ['Year 5', 'Year 6'],
    strand: 'programming',
    difficulty: 'core',
    strategy: 'Misconception Detective',
    prompt: 'A pupil puts [If touching Coin then Change Score by 1] straight under the Green Flag with NO Forever loop. Why does touching a coin 5 seconds later not add a point?',
    options: [
      'The computer only checked for a tiny split-second right when the Green Flag was clicked',
      'The coin sprite is too small for Scratch to see',
      'Variables only work inside blue Motion blocks',
      'The keyboard needs to be unplugged first',
    ],
    correctIndex: 0,
    explanation: 'Without a Forever loop around the If block, the computer only checks once at the very start and never checks again!',
    hint: 'How many times did the computer check if the sprite was touching the coin?',
  },
  {
    id: 'ped_p56_s1',
    yearGroups: ['Year 5', 'Year 6'],
    strand: 'programming',
    difficulty: 'stretch',
    strategy: 'Applied Scenario',
    prompt: 'What does "decomposition" mean when you are planning a big coding game or micro:bit project?',
    options: [
      'Breaking a big job into smaller, easier parts (like movement, scoring, and timer) and building each part neatly',
      'Deleting half your code so the file is smaller',
      'Putting every single block into one giant pile without testing',
      'Letting the computer guess the rules on its own',
    ],
    correctIndex: 0,
    explanation: 'Decomposition splits a big task into smaller parts that are much easier to plan, build, and fix.',
    hint: 'Think about splitting a big game into small pieces: controls, scoring, and levels.',
  },
  {
    id: 'ped_p56_s2',
    yearGroups: ['Year 5', 'Year 6'],
    strand: 'programming',
    difficulty: 'stretch',
    strategy: 'PRIMM Predict',
    prompt: 'A player starts with 3 Lives. When they touch a hazard inside a Forever loop WITHOUT a short wait or bounce-back, what mistake happens?',
    options: [
      'Lives drops from 3 to 0 almost straight away because the loop runs many times every second',
      'Lives goes up to 6 on its own',
      'The sprite turns into a banana',
      'The Forever loop pauses itself for 10 seconds',
    ],
    correctIndex: 0,
    explanation: 'A Forever loop checks around 30 times every second! Adding a short wait or bounce-back means one hit only takes away 1 life.',
    hint: 'Remember how fast a computer repeats a Forever loop every second!',
  },

  // ================= COMPUTING SYSTEMS & NETWORKS =================
  {
    id: 'ped_sys_f1',
    yearGroups: ['Year 3', 'Year 4', 'Year 5', 'Year 6'],
    strand: 'systems',
    difficulty: 'foundation',
    strategy: 'Retrieval',
    prompt: 'Which group has ONLY input devices (devices that send information INTO a computer)?',
    options: [
      'Keyboard, microphone, and webcam',
      'Printer, speaker, and monitor',
      'Headphones, projector, and paper',
      'Monitor, printer, and desk lamp',
    ],
    correctIndex: 0,
    explanation: 'Input devices take your typing, voice, or video and send it into the computer.',
    hint: 'Which devices put information IN, instead of showing or playing it OUT?',
  },
  {
    id: 'ped_sys_c1',
    yearGroups: ['Year 3', 'Year 4', 'Year 5', 'Year 6'],
    strand: 'systems',
    difficulty: 'core',
    strategy: 'Misconception Detective',
    prompt: 'Leo says: "The Internet and the World Wide Web are the exact same thing." Which answer helps him understand the difference?',
    options: [
      'The Internet is the huge network of connected computers; the Web is all the websites you visit across it',
      'The Web is made of metal cables, while the Internet is only one website',
      'The Internet only works on phones and the Web only works on laptops',
      'They are both names for our classroom printer',
    ],
    correctIndex: 0,
    explanation: 'The Internet is the network of computers around the world, and the World Wide Web is the collection of websites travelling across it.',
    hint: 'Think of roads (the Internet) and the shops and cars travelling on them (websites, email, video calls).',
  },
  {
    id: 'ped_sys_c2',
    yearGroups: ['Year 3', 'Year 4', 'Year 5', 'Year 6'],
    strand: 'systems',
    difficulty: 'core',
    strategy: 'Applied Scenario',
    prompt: 'In our Computing Lab, what is the main job of a network switch and router?',
    options: [
      'Guiding data safely between computers and connecting our school network to the internet',
      'Cooling down the keyboard keys when you type fast',
      'Drawing pictures inside presentation slides',
      'Tidying up classroom pencils',
    ],
    correctIndex: 0,
    explanation: 'Switches link the computers in our school together, and routers guide data to and from the internet.',
    hint: 'Think of a traffic helper guiding messages to the right computer.',
  },
  {
    id: 'ped_sys_s1',
    yearGroups: ['Year 5', 'Year 6'],
    strand: 'systems',
    difficulty: 'stretch',
    strategy: 'Applied Scenario',
    prompt: 'When a big photo travels across the Internet, how is it sent so it arrives quickly and safely?',
    options: [
      'It is split into small numbered packets that travel across the network and join back together in order',
      'It is printed out at a post office and scanned again',
      'Everyone else on Earth must log off until the photo arrives',
      'It is shrunk to one tiny dot and stretched back up',
    ],
    correctIndex: 0,
    explanation: 'Splitting files into small numbered packets lets data travel quickly and get put back together neatly.',
    hint: 'Think of sending a jigsaw puzzle in numbered envelopes that fit back together at the other end.',
  },
  {
    id: 'ped_sys_s2',
    yearGroups: ['Year 5', 'Year 6'],
    strand: 'systems',
    difficulty: 'stretch',
    strategy: 'Misconception Detective',
    prompt: 'Why might the very first result on a search engine NOT always be the most reliable website for facts?',
    options: [
      'Top results can be paid adverts or popular pages rather than checked, accurate facts',
      'Search engines always put the oldest website from 1995 first',
      'Search engines read every page aloud to teachers first',
      'Websites with blue backgrounds always come first',
    ],
    correctIndex: 0,
    explanation: 'Some top links are paid adverts. Clever researchers always check who wrote a website before trusting it!',
    hint: 'Look out for "Sponsored" labels and always check who made the webpage.',
  },

  // ================= CREATING MEDIA =================
  {
    id: 'ped_med_f1',
    yearGroups: ['Year 3', 'Year 4', 'Year 5', 'Year 6'],
    strand: 'media',
    difficulty: 'foundation',
    strategy: 'Retrieval',
    prompt: 'When you make a poster or slide for your classmates, what makes the writing easiest to read?',
    options: [
      'Clear colour contrast, a good font size, and plenty of tidy space',
      'Pale yellow writing on a bright white background',
      'Squeezing 10 tiny paragraphs into one corner',
      'Using 7 different fancy fonts in every sentence',
    ],
    correctIndex: 0,
    explanation: 'Clear colours, tidy spacing, and easy-to-read text help everyone understand your work straight away.',
    hint: 'Imagine reading your poster from the back of the classroom!',
  },
  {
    id: 'ped_med_c1',
    yearGroups: ['Year 3', 'Year 4', 'Year 5', 'Year 6'],
    strand: 'media',
    difficulty: 'core',
    strategy: 'Applied Scenario',
    prompt: 'Why is a vector drawing better than a small photo when printing a school badge onto a giant sports banner?',
    options: [
      'Vector shapes use smooth lines and maths, so they stay sharp at any size without going blurry',
      'Vector files play background music on their own',
      'Photos cannot show the colour blue',
      'Vector drawings do not need a computer screen',
    ],
    correctIndex: 0,
    explanation: 'Vector shapes stay crisp and smooth even when you make them huge, while small photos turn blocky.',
    hint: 'When you zoom way in on a small photo it looks blocky — what happens to smooth vector shapes?',
  },
  {
    id: 'ped_med_s1',
    yearGroups: ['Year 4', 'Year 5', 'Year 6'],
    strand: 'media',
    difficulty: 'stretch',
    strategy: 'Misconception Detective',
    prompt: 'If you find a great photograph online, can you copy it onto your own public website without checking permission?',
    options: [
      'No — you should check if it is free to share (like Creative Commons) and credit the creator',
      'Yes, anything you can see on a screen belongs to everyone',
      'Yes, as long as you cut off the bottom edge',
      'Only if you make it slightly brighter',
    ],
    correctIndex: 0,
    explanation: 'Photos, drawings, and music belong to the people who made them, so we always check permissions first.',
    hint: 'Who owns a photo or song as soon as they create it?',
  },

  // ================= DATA & INFORMATION =================
  {
    id: 'ped_dat_f1',
    yearGroups: ['Year 3', 'Year 4', 'Year 5', 'Year 6'],
    strand: 'data',
    difficulty: 'foundation',
    strategy: 'Retrieval',
    prompt: 'In a branching database (a yes/no sorting tree), what makes a really good question?',
    options: [
      'A clear yes/no question that splits the items into two fairly even groups',
      'An open question like "What is your favourite snack?"',
      'A question where every single item answers Yes',
      'A secret question nobody can read',
    ],
    correctIndex: 0,
    explanation: 'Good yes/no questions split the items roughly in half so you find the answer in fewer steps.',
    hint: 'Think of the game Guess Who — which question rules out half the board in one go?',
  },
  {
    id: 'ped_dat_c1',
    yearGroups: ['Year 4', 'Year 5', 'Year 6'],
    strand: 'data',
    difficulty: 'core',
    strategy: 'Applied Scenario',
    prompt: 'In a spreadsheet, why do we type =SUM(B2:B6) instead of adding the numbers on a calculator and typing 42?',
    options: [
      'A formula updates the total on its own if any number in B2:B6 changes later',
      'Spreadsheets delete plain numbers after 10 seconds',
      '=SUM turns every box bright green',
      'Typing a formula prints two extra copies',
    ],
    correctIndex: 0,
    explanation: 'Formulas recalculate straight away whenever you change a number, saving time and stopping mistakes.',
    hint: 'What happens if you later change cell B3 from 5 to 10?',
  },
  {
    id: 'ped_dat_s1',
    yearGroups: ['Year 5', 'Year 6'],
    strand: 'data',
    difficulty: 'stretch',
    strategy: 'Debugging',
    prompt: 'A pupil types "B2+B3" into cell B4, and the spreadsheet just shows the words "B2+B3" instead of adding the numbers. What did they miss?',
    options: [
      'They forgot to start the formula with an equals sign (=B2+B3)',
      'They used capital letters instead of small letters',
      'Cell B4 cannot hold numbers bigger than 10',
      'They need to make cells B2 and B3 bold first',
    ],
    correctIndex: 0,
    explanation: 'Every spreadsheet formula must begin with "=" so the computer knows to work out the sum.',
    hint: 'Which symbol tells a spreadsheet "please work this out"?',
  },

  // ================= ONLINE SAFETY =================
  {
    id: 'ped_saf_f1',
    yearGroups: ['Year 3', 'Year 4', 'Year 5', 'Year 6'],
    strand: 'safety',
    difficulty: 'foundation',
    strategy: 'Applied Scenario',
    prompt: 'A flashing pop-up says "YOU WON! Type your name, school, and password to get 10,000 free gems!" What should you do?',
    options: [
      'Do not click or type anything — close it and tell a trusted adult or your teacher straight away',
      'Type a pretend password just to see what happens',
      'Send the link to three friends to try it',
      'Click Download quickly before the timer runs out',
    ],
    correctIndex: 0,
    explanation: 'Trick pop-ups try to rush you into sharing private details. Always stop and tell a trusted adult.',
    hint: 'Real prizes never ask for your private password or school address.',
  },
  {
    id: 'ped_saf_c1',
    yearGroups: ['Year 3', 'Year 4', 'Year 5', 'Year 6'],
    strand: 'safety',
    difficulty: 'core',
    strategy: 'Applied Scenario',
    prompt: 'Which password is the STRONGEST and safest choice for an online account?',
    options: [
      'Three random words + numbers + symbol (like Purple!Mango84Rocket)',
      '12345678',
      'Your own first name and birthday',
      'password',
    ],
    correctIndex: 0,
    explanation: 'Mixing three random words with numbers and symbols makes a password easy for you to remember but super hard to guess.',
    hint: 'Avoid personal details and simple patterns like 123456.',
  },
  {
    id: 'ped_saf_s1',
    yearGroups: ['Year 5', 'Year 6'],
    strand: 'safety',
    difficulty: 'stretch',
    strategy: 'Misconception Detective',
    prompt: 'Why should you stop and think before posting a photo or comment even in a "private" group chat?',
    options: [
      'Anyone in the chat could take a screenshot or forward it, so it can stay online forever',
      'Private chats delete themselves every 60 seconds',
      'Comments written after 5pm cannot be read by other people',
      'Adding an emoji hides who sent the message',
    ],
    correctIndex: 0,
    explanation: 'Once something is shared online, screenshots and forwards mean it can travel far beyond your group.',
    hint: 'Could someone take a screenshot in just one tap?',
  },
];

function inferStrandKey(unit: Unit | null): 'programming' | 'systems' | 'media' | 'data' {
  const s = `${unit?.strand ?? ''} ${unit?.title ?? ''}`.toLowerCase();
  if (
    s.includes('program') ||
    s.includes('scratch') ||
    s.includes('logo') ||
    s.includes('micro:bit') ||
    s.includes('sequence') ||
    s.includes('repetition') ||
    s.includes('selection') ||
    s.includes('variable') ||
    s.includes('event')
  ) {
    return 'programming';
  }
  if (s.includes('data') || s.includes('database') || s.includes('spreadsheet') || s.includes('log')) {
    return 'data';
  }
  if (
    s.includes('media') ||
    s.includes('publish') ||
    s.includes('photo') ||
    s.includes('vector') ||
    s.includes('animat') ||
    s.includes('audio') ||
    s.includes('video') ||
    s.includes('web') ||
    s.includes('3d')
  ) {
    return 'media';
  }
  return 'systems';
}

/**
 * Generates a large, deeply differentiated, non-repeating bank of 24–40+ curriculum-aligned
 * KS2 Computing questions combining:
 *  1. Active lesson activities (Quiz, Bidirectional Match, Bug Hunt, PRIMM Sequence)
 *  2. Home Pack Quick Rescue troubleshooting & Step-by-Step Worked Examples
 *  3. Exceeding Greater Depth Challenge
 *  4. Spaced Retrieval from earlier lessons in the same unit & Unit Word Wall
 *  5. Research-backed Year-Group Strand Pedagogy Bank (PRIMM, Misconception Detective, Debugging)
 */
export function buildCurriculumQuestionsForLesson(
  lesson: Lesson | null,
  unit: Unit | null,
  allUnitLessons: Lesson[] = []
): QuickCurriculumQuestion[] {
  const bank: QuickCurriculumQuestion[] = [];
  const seenPromptSet = new Set<string>();
  const topicTag = lesson ? `${unit?.yearGroup ?? 'KS2'} · ${lesson.title}` : 'KS2 Computing';

  const pushUnique = (q: QuickCurriculumQuestion) => {
    const key = q.prompt.trim().toLowerCase();
    if (seenPromptSet.has(key) || q.options.length < 2) return;
    seenPromptSet.add(key);
    bank.push(q);
  };

  if (lesson) {
    // 1. Direct quiz items (Core)
    lesson.gameData.filter(isQuiz).forEach((q, idx) => {
      const id = `q_${lesson.id}_${idx}`;
      const shuf = deterministicShuffleOptions(id, q.options, q.correctIndex);
      pushUnique({
        id,
        prompt: q.prompt,
        options: shuf.options,
        correctIndex: shuf.correctIndex,
        explanation: q.explanation,
        topicTag,
        difficulty: idx === 0 ? 'foundation' : 'core',
        strategy: 'Retrieval',
        hint: lesson.quickTip,
      });
    });

    // 2. Match pairs BOTH directions -> Foundation (Term -> Meaning) AND Core (Meaning -> Term)
    const matches = lesson.gameData.filter(isMatch);
    if (matches.length >= 2) {
      matches.forEach((m, idx) => {
        const rightDistractors = matches
          .filter((_, j) => j !== idx)
          .map((other) => other.right)
          .slice(0, 3);
        while (rightDistractors.length < 3) {
          rightDistractors.push('An unrelated setting on the computer desktop');
        }
        const idFwd = `m_fwd_${lesson.id}_${idx}`;
        const shufFwd = deterministicShuffleOptions(idFwd, [m.right, ...rightDistractors], 0);
        pushUnique({
          id: idFwd,
          prompt: `Which description best matches "${m.left}"?`,
          options: shufFwd.options,
          correctIndex: shufFwd.correctIndex,
          explanation: `${m.left} means: ${m.right}.`,
          topicTag,
          difficulty: 'foundation',
          strategy: 'Vocabulary Transfer',
          hint: `Recall how we used "${m.left}" in ${lesson.title}.`,
        });

        const leftDistractors = matches
          .filter((_, j) => j !== idx)
          .map((other) => other.left)
          .slice(0, 3);
        if (leftDistractors.length >= 2) {
          const idRev = `m_rev_${lesson.id}_${idx}`;
          const shufRev = deterministicShuffleOptions(idRev, [m.left, ...leftDistractors], 0);
          pushUnique({
            id: idRev,
            prompt: `Which Computing word matches this meaning — "${m.right}"?`,
            options: shufRev.options,
            correctIndex: shufRev.correctIndex,
            explanation: `That describes "${m.left}" (${m.right}).`,
            topicTag,
            difficulty: 'core',
            strategy: 'Vocabulary Transfer',
            hint: 'Read the key clue words carefully.',
          });
        }
      });
    }

    // 3. Bug Hunt items
    lesson.gameData.filter(isBug).forEach((b, idx) => {
      if (b.codeLines.length >= 2 && b.bugLineIndex >= 0 && b.bugLineIndex < b.codeLines.length) {
        const idLine = `b_line_${lesson.id}_${idx}`;
        const lineOpts = b.codeLines.slice(0, 4);
        if (b.bugLineIndex < lineOpts.length) {
          const shufLine = deterministicShuffleOptions(idLine, lineOpts, b.bugLineIndex);
          pushUnique({
            id: idLine,
            prompt: `${b.prompt} — Which line has the mistake?`,
            options: shufLine.options,
            correctIndex: shufLine.correctIndex,
            explanation: `Line ${b.bugLineIndex + 1} ("${b.codeLines[b.bugLineIndex]}") has the mistake. ${b.explanation}`,
            topicTag,
            difficulty: 'foundation',
            strategy: 'Debugging',
            hint: 'Read each line one by one to spot the step that does not fit.',
          });
        }
      }

      const idReason = `b_why_${lesson.id}_${idx}`;
      const shuf = deterministicShuffleOptions(idReason, b.reasonOptions, b.correctReasonIndex);
      pushUnique({
        id: idReason,
        prompt: `Why does "${b.codeLines[b.bugLineIndex] ?? 'this line'}" cause a mistake?`,
        options: shuf.options,
        correctIndex: shuf.correctIndex,
        explanation: b.explanation,
        topicTag,
        difficulty: 'core',
        strategy: 'Debugging',
        hint: 'Think about what the computer will actually do when it runs that line.',
      });
    });

    // 4. Sequence items
    lesson.gameData.filter(isSeq).forEach((s, idx) => {
      if (s.steps.length >= 3) {
        const idFirst = `s_first_${lesson.id}_${idx}`;
        const opts = s.steps.slice(0, 4);
        const shufFirst = deterministicShuffleOptions(idFirst, opts, 0);
        pushUnique({
          id: idFirst,
          prompt: `${s.prompt} — Which step must happen FIRST?`,
          options: shufFirst.options,
          correctIndex: shufFirst.correctIndex,
          explanation: `First step: "${s.steps[0]}". ${s.explanation}`,
          topicTag,
          difficulty: 'foundation',
          strategy: 'PRIMM Predict',
          hint: 'Which step gets everything ready before the others can run?',
        });

        const idLast = `s_last_${lesson.id}_${idx}`;
        const lastIdx = opts.length - 1;
        const shufLast = deterministicShuffleOptions(idLast, opts, lastIdx);
        pushUnique({
          id: idLast,
          prompt: `${s.prompt} — Which step comes LAST to finish the order?`,
          options: shufLast.options,
          correctIndex: shufLast.correctIndex,
          explanation: `Final step: "${opts[lastIdx]}". ${s.explanation}`,
          topicTag,
          difficulty: 'stretch',
          strategy: 'PRIMM Predict',
          hint: 'Follow all the steps in your head from start to finish.',
        });
      }
    });

    // 5. Home Pack Quick-Rescue Troubleshooting (works even with 1 rescue card by adding safe lab distractors)
    const rescues = lesson.homePack?.quickRescue ?? [];
    if (rescues.length >= 1) {
      const siblingFixes = allUnitLessons
        .filter((l) => l.id !== lesson.id)
        .flatMap((l) => (l.homePack?.quickRescue ?? []).map((r) => r.fix));
      const fallbackDistractors = [
        'Close the program without saving and restart the computer straight away',
        'Delete the whole project and start again from a blank screen',
        'Ask a friend to type everything for you instead of checking the steps',
      ];
      rescues.forEach((r, idx) => {
        const distractors = [
          ...rescues.filter((_, j) => j !== idx).map((other) => other.fix),
          ...siblingFixes.filter((f) => f !== r.fix),
          ...fallbackDistractors,
        ].slice(0, 3);
        const idRescue = `rescue_${lesson.id}_${idx}`;
        const shuf = deterministicShuffleOptions(idRescue, [r.fix, ...distractors], 0);
        pushUnique({
          id: idRescue,
          prompt: `A classmate says: "${r.problem}" What is the best way to fix it?`,
          options: shuf.options,
          correctIndex: shuf.correctIndex,
          explanation: `Great fix: ${r.fix}`,
          topicTag,
          difficulty: 'core',
          strategy: 'Applied Scenario',
          hint: 'Think calmly like a helpful friend in the Computing Lab!',
        });
      });
    }

    // 6. Home Pack Step-by-Step Transfer
    const steps = lesson.homePack?.stepByStep ?? [];
    if (steps.length >= 3) {
      const idStep = `step_start_${lesson.id}`;
      const shuf = deterministicShuffleOptions(idStep, steps.slice(0, 4), 0);
      pushUnique({
        id: idStep,
        prompt: `When starting "${lesson.title}", which step should you do first?`,
        options: shuf.options,
        correctIndex: shuf.correctIndex,
        explanation: `Starting with "${steps[0]}" sets up the rest of your task neatly.`,
        topicTag,
        difficulty: 'foundation',
        strategy: 'Applied Scenario',
        hint: 'Think back to the Step-by-Step guide on your Lesson page.',
      });
    }

    // 7. Extra Challenge
    if (lesson.exceedingChallenge?.options?.length >= 2) {
      const idEx = `ex_${lesson.id}`;
      const shuf = deterministicShuffleOptions(
        idEx,
        lesson.exceedingChallenge.options,
        lesson.exceedingChallenge.correctIndex
      );
      pushUnique({
        id: idEx,
        prompt: `Bonus Challenge: ${lesson.exceedingChallenge.prompt}`,
        options: shuf.options,
        correctIndex: shuf.correctIndex,
        explanation: lesson.exceedingChallenge.explanation,
        topicTag,
        difficulty: 'stretch',
        strategy: 'Misconception Detective',
        hint: 'Read every choice carefully before tapping your answer.',
      });
    }
  }

  // 8. Unit Word Wall terms
  if (unit && unit.wordWall.length >= 3) {
    unit.wordWall.slice(0, 10).forEach((w, idx) => {
      const otherTerms = unit.wordWall
        .filter((_, j) => j !== idx)
        .map((item) => item.term)
        .slice(0, 3);
      const idWw = `ww_${unit.id}_${idx}`;
      const shuf = deterministicShuffleOptions(idWw, [w.term, ...otherTerms], 0);
      pushUnique({
        id: idWw,
        prompt: `Which Computing word means "${w.definition}"?`,
        options: shuf.options,
        correctIndex: shuf.correctIndex,
        explanation: `${w.term}: ${w.definition}`,
        topicTag: `${unit.yearGroup} · Word Wall`,
        difficulty: idx < 4 ? 'foundation' : 'core',
        strategy: 'Vocabulary Transfer',
        hint: 'Look back at the key words from this Computing unit.',
      });
    });
  }

  // 9. Recall ONLY from earlier lessons in the same unit (never spoil future untaught lessons!)
  const siblingLessons = allUnitLessons.filter(
    (l) => l.id !== lesson?.id && (lesson ? l.lessonNumber < lesson.lessonNumber : true)
  );
  siblingLessons.forEach((sib) => {
    const firstQuiz = sib.gameData.find(isQuiz);
    if (firstQuiz) {
      const idSib = `spaced_q_${sib.id}`;
      const shuf = deterministicShuffleOptions(idSib, firstQuiz.options, firstQuiz.correctIndex);
      pushUnique({
        id: idSib,
        prompt: `Remember Lesson ${sib.lessonNumber}? ${firstQuiz.prompt}`,
        options: shuf.options,
        correctIndex: shuf.correctIndex,
        explanation: firstQuiz.explanation,
        topicTag: `${unit?.yearGroup ?? 'KS2'} · Lesson ${sib.lessonNumber}`,
        difficulty: 'core',
        strategy: 'Retrieval',
        hint: `Think back to what we learnt in Lesson ${sib.lessonNumber}: ${sib.title}.`,
      });
    }
    if (sib.exceedingChallenge?.options?.length >= 2) {
      const idSibEx = `spaced_ex_${sib.id}`;
      const shuf = deterministicShuffleOptions(
        idSibEx,
        sib.exceedingChallenge.options,
        sib.exceedingChallenge.correctIndex
      );
      pushUnique({
        id: idSibEx,
        prompt: `Challenge from Lesson ${sib.lessonNumber}: ${sib.exceedingChallenge.prompt}`,
        options: shuf.options,
        correctIndex: shuf.correctIndex,
        explanation: sib.exceedingChallenge.explanation,
        topicTag: `${unit?.yearGroup ?? 'KS2'} · Challenge`,
        difficulty: 'stretch',
        strategy: 'PRIMM Predict',
        hint: `Use what you learnt in "${sib.title}" to solve this puzzle.`,
      });
    }
  });

  // 10. Year-Group & Strand Question Bank
  const targetYear: YearGroup = unit?.yearGroup ?? 'Year 4';
  const targetStrand = inferStrandKey(unit);
  const prioritizedPed = [
    ...KS2_DIFFERENTIATED_PEDAGOGY_BANK.filter(
      (p) => p.yearGroups.includes(targetYear) && (p.strand === targetStrand || p.strand === 'safety')
    ),
    ...KS2_DIFFERENTIATED_PEDAGOGY_BANK.filter(
      (p) => p.yearGroups.includes(targetYear) && p.strand !== targetStrand && p.strand !== 'safety'
    ),
  ];

  prioritizedPed.forEach((p) => {
    const shuf = deterministicShuffleOptions(p.id, p.options, p.correctIndex);
    pushUnique({
      id: p.id,
      prompt: p.prompt,
      options: shuf.options,
      correctIndex: shuf.correctIndex,
      explanation: p.explanation,
      topicTag: `${targetYear} · Computing`,
      difficulty: p.difficulty,
      strategy: p.strategy,
      hint: p.hint,
    });
  });

  return bank;
}

/**
 * Selects the next UNSEEN question matching the student's preferred/adaptive difficulty tier.
 * Never repeats a question until the entire bank has been completed!
 */
let lastArcadeCorrectIndex: number | undefined;

function withFreshShuffledOptions(q: QuickCurriculumQuestion): QuickCurriculumQuestion {
  const shuf = shuffleQuestionOptions(q.options, q.correctIndex, lastArcadeCorrectIndex);
  lastArcadeCorrectIndex = shuf.correctIndex;
  return {
    ...q,
    options: shuf.options,
    correctIndex: shuf.correctIndex,
  };
}

export function pickNextUnseenQuestion(
  bank: QuickCurriculumQuestion[],
  seenIds: string[],
  preferredTier: AbilityTier = 'core',
  excludeId?: string | null
): { question: QuickCurriculumQuestion; unseenRemaining: number; cycledAll: boolean } {
  const seenSet = new Set(seenIds);
  const unseenAll = bank.filter((q) => !seenSet.has(q.id) && q.id !== excludeId);

  if (unseenAll.length > 0) {
    const tierOrder: AbilityTier[] =
      preferredTier === 'foundation'
        ? ['foundation', 'core', 'stretch']
        : preferredTier === 'stretch'
          ? ['stretch', 'core', 'foundation']
          : ['core', 'foundation', 'stretch'];

    for (const tier of tierOrder) {
      const candidates = unseenAll.filter((q) => q.difficulty === tier);
      if (candidates.length > 0) {
        const picked = candidates[Math.floor(Math.random() * candidates.length)] ?? candidates[0];
        return {
          question: withFreshShuffledOptions(picked),
          unseenRemaining: unseenAll.length,
          cycledAll: false,
        };
      }
    }
    const picked = unseenAll[Math.floor(Math.random() * unseenAll.length)] ?? unseenAll[0];
    return {
      question: withFreshShuffledOptions(picked),
      unseenRemaining: unseenAll.length,
      cycledAll: false,
    };
  }

  const pool = bank.filter((q) => q.id !== excludeId);
  const fallback = pool[Math.floor(Math.random() * pool.length)] ?? bank[0];
  return { question: withFreshShuffledOptions(fallback), unseenRemaining: 0, cycledAll: true };
}
