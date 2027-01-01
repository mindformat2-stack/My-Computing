import type {
  AfLDatabase,
  LabSeatingMode,
  Lesson,
  RagRating,
  Student,
  TeacherAward,
  TeacherAwardKind,
  TermId,
  Unit,
  YearGroup,
} from '../types/afl';
import { computePupilUnitMetrics } from './aflHelpers';

// ============================================================================
// 1. KS2 COMPUTING RANKS (LEVELS 1–10)
// ============================================================================
export interface ComputingRank {
  level: number;
  title: string;
  minXp: number;
  colourBg: string;
  colourBorder: string;
  colourText: string;
  motto: string;
}

export const COMPUTING_RANKS: ComputingRank[] = [
  {
    level: 1,
    title: 'Byte Explorer',
    minXp: 0,
    colourBg: 'bg-canvas',
    colourBorder: 'border-slate-300',
    colourText: 'text-ink-primary',
    motto: 'Every great programmer starts with their very first step.',
  },
  {
    level: 2,
    title: 'Pixel Pathfinder',
    minXp: 120,
    colourBg: 'bg-strand-systems-tint',
    colourBorder: 'border-strand-systems/45',
    colourText: 'text-strand-systems-deep',
    motto: 'Spotting patterns and discovering how digital tools think.',
  },
  {
    level: 3,
    title: 'Loop Apprentice',
    minXp: 260,
    colourBg: 'bg-strand-programming-tint',
    colourBorder: 'border-strand-programming/45',
    colourText: 'text-strand-programming-deep',
    motto: 'Building tidy sequences and repeating ideas like a pro.',
  },
  {
    level: 4,
    title: 'Sprite Crafter',
    minXp: 450,
    colourBg: 'bg-strand-media-tint',
    colourBorder: 'border-strand-media/45',
    colourText: 'text-strand-media-deep',
    motto: 'Bringing ideas, media, and code to life on screen.',
  },
  {
    level: 5,
    title: 'Logic Builder',
    minXp: 700,
    colourBg: 'bg-strand-programming-tint',
    colourBorder: 'border-strand-programming/60',
    colourText: 'text-strand-programming-deep',
    motto: 'Testing, debugging, and thinking step by step.',
  },
  {
    level: 6,
    title: 'Data Detective',
    minXp: 1000,
    colourBg: 'bg-strand-data-tint',
    colourBorder: 'border-strand-data/55',
    colourText: 'text-strand-data-deep',
    motto: 'Uncovering answers with clever questions and organised data.',
  },
  {
    level: 7,
    title: 'Algorithm Architect',
    minXp: 1400,
    colourBg: 'bg-strand-systems-tint',
    colourBorder: 'border-strand-systems/65',
    colourText: 'text-strand-systems-deep',
    motto: 'Designing elegant solutions that work first time.',
  },
  {
    level: 8,
    title: 'Code Enchanter',
    minXp: 1900,
    colourBg: 'bg-strand-programming-tint',
    colourBorder: 'border-strand-programming',
    colourText: 'text-strand-programming-deep',
    motto: 'Turning tricky challenges into confident mastery.',
  },
  {
    level: 9,
    title: 'Digital Innovator',
    minXp: 2500,
    colourBg: 'bg-strand-media-tint',
    colourBorder: 'border-strand-media',
    colourText: 'text-strand-media-deep',
    motto: 'Leading by example across every Computing strand.',
  },
  {
    level: 10,
    title: 'Grand Computing Master',
    minXp: 3200,
    colourBg: 'bg-strand-data-tint',
    colourBorder: 'border-strand-data',
    colourText: 'text-strand-data-deep',
    motto: 'The highest honour in KS2 Computing at NIS West Bay.',
  },
];

// ============================================================================
// 2. TEACHER CUSTOM STAR AWARD PRESETS
// ============================================================================
export interface TeacherAwardPreset {
  kind: TeacherAwardKind;
  title: string;
  defaultCitation: string;
  accentBg: string;
  accentBorder: string;
  accentText: string;
}

export const TEACHER_AWARD_PRESETS: TeacherAwardPreset[] = [
  {
    kind: 'star-of-the-week',
    title: 'Computing Star of the Week',
    defaultCitation:
      'For outstanding focus, curiosity, and pride in your Computing work this week at NIS West Bay.',
    accentBg: 'bg-strand-data-tint',
    accentBorder: 'border-strand-data',
    accentText: 'text-strand-data-deep',
  },
  {
    kind: 'coding-buddy',
    title: 'Kind Coding Buddy',
    defaultCitation:
      'For patiently supporting a classmate on the lab PCs and explaining ideas clearly without taking over.',
    accentBg: 'bg-strand-programming-tint',
    accentBorder: 'border-strand-programming',
    accentText: 'text-strand-programming-deep',
  },
  {
    kind: 'debugging-hero',
    title: 'Debugging Hero',
    defaultCitation:
      'For staying calm when code went wrong, spotting the exact bug, and testing a clever fix.',
    accentBg: 'bg-strand-programming-tint',
    accentBorder: 'border-strand-programming',
    accentText: 'text-strand-programming-deep',
  },
  {
    kind: 'perseverance-star',
    title: 'Growth Mindset & Perseverance',
    defaultCitation:
      'For never giving up on a tricky Computing objective and levelling up with brilliant determination.',
    accentBg: 'bg-strand-systems-tint',
    accentBorder: 'border-strand-systems',
    accentText: 'text-strand-systems-deep',
  },
  {
    kind: 'creative-designer',
    title: 'Creative Digital Designer',
    defaultCitation:
      'For combining thoughtful layout, media, and imagination to craft standout digital work.',
    accentBg: 'bg-strand-media-tint',
    accentBorder: 'border-strand-media',
    accentText: 'text-strand-media-deep',
  },
  {
    kind: 'digital-citizen',
    title: 'Super Digital Citizen',
    defaultCitation:
      'For looking after our Computing Lab equipment, working safely online, and showing respect.',
    accentBg: 'bg-strand-systems-tint',
    accentBorder: 'border-strand-systems',
    accentText: 'text-strand-systems-deep',
  },
];

// ============================================================================
// 3. 16 COLLECTIBLE ACHIEVEMENT BADGES
// ============================================================================
export type BadgeIconKey =
  | 'sparkles'
  | 'bug'
  | 'trending'
  | 'shield'
  | 'code'
  | 'database'
  | 'palette'
  | 'cpu'
  | 'diamond'
  | 'zap'
  | 'book'
  | 'flag'
  | 'flame'
  | 'target'
  | 'star'
  | 'crown';

export interface PupilBadgeStatus {
  id: string;
  title: string;
  category: 'Mastery' | 'Strands' | 'Growth' | 'Honours';
  description: string;
  unlockHint: string;
  icon: BadgeIconKey;
  tier: 'bronze' | 'silver' | 'gold' | 'royal';
  unlocked: boolean;
  progressCurrent: number;
  progressTarget: number;
}

export interface PupilAwardsProfile {
  student: Student;
  xp: number;
  rank: ComputingRank;
  nextRank: ComputingRank | null;
  progressToNextPct: number;
  xpNeededForNext: number;
  badges: PupilBadgeStatus[];
  unlockedBadgeCount: number;
  teacherAwards: TeacherAward[];
  stats: {
    greenCount: number;
    verifiedGreenCount: number;
    levelledUpCount: number;
    gamesCompleted: number;
    perfectScores: number;
    exceedingCount: number;
    bestSprintStreak: number;
    openedAidsCount: number;
    classroomPoints: number;
    reflectionsCount: number;
    birdsHatchedCount: number;
    tradesCompleted: number;
  };
}

export type CanonicalStrand =
  | 'Computing Systems & Networks'
  | 'Creating Media'
  | 'Programming'
  | 'Data & Information';

export const CANONICAL_STRANDS: CanonicalStrand[] = [
  'Computing Systems & Networks',
  'Creating Media',
  'Programming',
  'Data & Information',
];

export function normaliseStrand(rawStrand?: string, unitTitle?: string): CanonicalStrand {
  const s = `${rawStrand ?? ''} ${unitTitle ?? ''}`.toLowerCase();
  if (
    s.includes('programming') ||
    s.includes('scratch') ||
    s.includes('logo') ||
    s.includes('micro:bit') ||
    s.includes('repetition') ||
    s.includes('selection') ||
    s.includes('variable') ||
    s.includes('event') ||
    s.includes('sequencing')
  ) {
    return 'Programming';
  }
  if (
    s.includes('data') ||
    s.includes('database') ||
    s.includes('spreadsheet') ||
    s.includes('logging')
  ) {
    return 'Data & Information';
  }
  if (
    s.includes('media') ||
    s.includes('publishing') ||
    s.includes('photo') ||
    s.includes('vector') ||
    s.includes('3d') ||
    s.includes('animation') ||
    s.includes('audio') ||
    s.includes('video') ||
    s.includes('web page')
  ) {
    return 'Creating Media';
  }
  return 'Computing Systems & Networks';
}

export function computePupilAwardsProfile(
  db: AfLDatabase,
  student: Student
): PupilAwardsProfile {
  const assessments = db.assessments.filter((a) => a.studentCode === student.code && !a.absent);
  const scores = db.gameScores.filter((s) => s.studentCode === student.code);
  const sprints = db.sprintScores.filter((s) => s.studentCode === student.code);
  const teacherAwards = (db.settings.schedule.teacherAwards ?? []).filter(
    (a) => a.studentCode === student.code
  );
  const openedAids = db.assignedAids.filter(
    (a) =>
      a.openedByPupil &&
      ((a.targetType === 'pupil' && a.targetId === student.code) ||
        (a.targetType === 'class' && a.className === student.className))
  );

  const unitById = new Map<string, Unit>(db.units.map((u) => [u.id, u]));
  const lessonById = new Map<string, Lesson>(db.lessons.map((l) => [l.id, l]));

  let greenCount = 0;
  let amberCount = 0;
  let redCount = 0;
  let verifiedGreenCount = 0;
  let levelledUpCount = 0;

  for (const a of assessments) {
    if (a.currentRating === 'green') greenCount += 1;
    else if (a.currentRating === 'amber') amberCount += 1;
    else redCount += 1;
    if (a.verifiedGreen) verifiedGreenCount += 1;
    if (a.initialRating !== 'green' && a.currentRating === 'green') levelledUpCount += 1;
  }

  let gamesCompleted = 0;
  let perfectScores = 0;
  let exceedingCount = 0;
  let bugGameMastered = false;
  const masteredStrands = new Set<CanonicalStrand>();
  const lessonsPerUnit = new Map<string, number>();

  let gameXp = 0;
  for (const s of scores) {
    gamesCompleted += 1;
    if (s.bestScorePct === 100) perfectScores += 1;
    if (s.exceedingComplete) exceedingCount += 1;
    gameXp += s.bestScorePct >= 80 ? 55 : s.bestScorePct >= 60 ? 38 : 24;
    if (s.exceedingComplete) gameXp += 55;

    const lesson = lessonById.get(s.lessonId);
    if (lesson?.gameType === 'bug' && s.bestScorePct >= 75) {
      bugGameMastered = true;
    }

    const unit = unitById.get(s.unitId);
    if (unit && s.bestScorePct >= 75) {
      masteredStrands.add(normaliseStrand(unit.strand, unit.title));
    }

    lessonsPerUnit.set(s.unitId, (lessonsPerUnit.get(s.unitId) ?? 0) + 1);
  }

  const maxLessonsInOneUnit = Math.max(0, ...Array.from(lessonsPerUnit.values()));
  const bestSprintStreak = Math.max(0, ...sprints.map((s) => s.bestStreak));
  const bestSprintScore = Math.max(0, ...sprints.map((s) => s.bestSprintScore));

  const classroomPoints = Math.max(0, Math.round(student.profile?.classroomPoints ?? 0));
  const reflectionsCount = new Set(
    assessments.filter((a) => a.reflection.trim().length >= 5).map((a) => a.lessonId)
  ).size;
  const gam = db.settings.schedule.pupilGamification?.[student.code];
  const birdsHatchedCount = gam?.hatchedBirds?.length ?? 0;
  const tradesCompleted = gam?.tradesCompleted ?? 0;
  const activityXpBonus = Math.min(1800, Math.max(0, Math.round(gam?.activityXpBonus ?? 0)));

  // Comprehensive deterministic XP calculation rewarding EVERY student activity
  const xp =
    greenCount * 25 +
    amberCount * 12 +
    redCount * 8 +
    verifiedGreenCount * 20 +
    levelledUpCount * 45 +
    gameXp +
    Math.floor(bestSprintScore / 3) * 15 +
    openedAids.length * 15 +
    reflectionsCount * 18 +
    birdsHatchedCount * 20 +
    tradesCompleted * 15 +
    teacherAwards.length * 80 +
    classroomPoints * 10 +
    activityXpBonus;

  let rank = COMPUTING_RANKS[0];
  for (const r of COMPUTING_RANKS) {
    if (xp >= r.minXp) rank = r;
  }
  const nextRank = COMPUTING_RANKS.find((r) => r.level === rank.level + 1) ?? null;
  const progressToNextPct = nextRank
    ? Math.min(100, Math.round(((xp - rank.minXp) / (nextRank.minXp - rank.minXp)) * 100))
    : 100;
  const xpNeededForNext = nextRank ? Math.max(0, nextRank.minXp - xp) : 0;

  const baseBadges: PupilBadgeStatus[] = [
    {
      id: 'first-spark',
      title: 'First Spark',
      category: 'Growth',
      description: 'Rated your very first Computing learning objective.',
      unlockHint: 'Rate at least 1 objective with Red, Amber, or Green.',
      icon: 'sparkles',
      tier: 'bronze',
      unlocked: assessments.length >= 1,
      progressCurrent: Math.min(1, assessments.length),
      progressTarget: 1,
    },
    {
      id: 'growth-hero',
      title: 'Growth Mindset Hero',
      category: 'Growth',
      description: 'Levelled up an objective from Red or Amber all the way to Green!',
      unlockHint: 'Revisit a Red or Amber objective and level it up to Green.',
      icon: 'trending',
      tier: 'gold',
      unlocked: levelledUpCount >= 1,
      progressCurrent: Math.min(1, levelledUpCount),
      progressTarget: 1,
    },
    {
      id: 'bug-squasher',
      title: 'Bug Squasher',
      category: 'Mastery',
      description: 'Mastered a Bug Hunt challenge or completed 3 Computing games.',
      unlockHint: 'Score 75%+ on a Bug Hunt or complete 3 lesson mini-games.',
      icon: 'bug',
      tier: 'silver',
      unlocked: bugGameMastered || gamesCompleted >= 3,
      progressCurrent: bugGameMastered ? 3 : Math.min(3, gamesCompleted),
      progressTarget: 3,
    },
    {
      id: 'verified-scholar',
      title: 'Verified Gold Scholar',
      category: 'Mastery',
      description: 'Earned 3 or more Verified Green objectives backed by 80%+ scores.',
      unlockHint: 'Match a Green rating with an 80%+ game score 3 times.',
      icon: 'shield',
      tier: 'gold',
      unlocked: verifiedGreenCount >= 3,
      progressCurrent: Math.min(3, verifiedGreenCount),
      progressTarget: 3,
    },
    {
      id: 'code-crafter',
      title: 'Scratch & Code Crafter',
      category: 'Strands',
      description: 'Achieved 75%+ mastery in a Programming lesson.',
      unlockHint: 'Score 75%+ in any Programming (Scratch, Logo, micro:bit) lesson.',
      icon: 'code',
      tier: 'silver',
      unlocked: masteredStrands.has('Programming'),
      progressCurrent: masteredStrands.has('Programming') ? 1 : 0,
      progressTarget: 1,
    },
    {
      id: 'data-detective',
      title: 'Data Detective',
      category: 'Strands',
      description: 'Achieved 75%+ mastery in a Data & Information lesson.',
      unlockHint: 'Score 75%+ in a Databases, Spreadsheets, or Data Logging lesson.',
      icon: 'database',
      tier: 'silver',
      unlocked: masteredStrands.has('Data & Information'),
      progressCurrent: masteredStrands.has('Data & Information') ? 1 : 0,
      progressTarget: 1,
    },
    {
      id: 'media-creator',
      title: 'Creative Media Studio',
      category: 'Strands',
      description: 'Achieved 75%+ mastery in a Creating Media lesson.',
      unlockHint: 'Score 75%+ in Desktop Publishing, Photo, Vector, or Design lesson.',
      icon: 'palette',
      tier: 'silver',
      unlocked: masteredStrands.has('Creating Media'),
      progressCurrent: masteredStrands.has('Creating Media') ? 1 : 0,
      progressTarget: 1,
    },
    {
      id: 'systems-explorer',
      title: 'Systems & Networks Pro',
      category: 'Strands',
      description: 'Achieved 75%+ mastery in a Computing Systems lesson.',
      unlockHint: 'Score 75%+ in a Digital Devices, Internet, or Systems lesson.',
      icon: 'cpu',
      tier: 'silver',
      unlocked: masteredStrands.has('Computing Systems & Networks'),
      progressCurrent: masteredStrands.has('Computing Systems & Networks') ? 1 : 0,
      progressTarget: 1,
    },
    {
      id: 'greater-depth',
      title: 'Greater Depth Pioneer',
      category: 'Mastery',
      description: 'Conquered an Exceeding Greater Depth Challenge.',
      unlockHint: 'Complete any purple Greater Depth Challenge after a lesson game.',
      icon: 'diamond',
      tier: 'royal',
      unlocked: exceedingCount >= 1,
      progressCurrent: Math.min(1, exceedingCount),
      progressTarget: 1,
    },
    {
      id: 'word-wizard',
      title: 'Magic Word Wizard',
      category: 'Mastery',
      description: 'Hit a streak of 5 or more in the 60-Second Computing Sprint!',
      unlockHint: 'Play the Computing Sprint and get 5 answers in a row.',
      icon: 'zap',
      tier: 'gold',
      unlocked: bestSprintStreak >= 5,
      progressCurrent: Math.min(5, bestSprintStreak),
      progressTarget: 5,
    },
    {
      id: 'home-champion',
      title: 'Home Pack Champion',
      category: 'Growth',
      description: 'Opened a teacher-assigned Help Pack or Lesson Presentation.',
      unlockHint: 'Open an assigned Teaching Aid or Presentation in your portal.',
      icon: 'book',
      tier: 'bronze',
      unlocked: openedAids.length >= 1,
      progressCurrent: Math.min(1, openedAids.length),
      progressTarget: 1,
    },
    {
      id: 'unit-finisher',
      title: 'Unit Champion',
      category: 'Mastery',
      description: 'Completed 4 or more lessons inside a single Computing unit.',
      unlockHint: 'Complete mini-games for 4 lessons in the same unit.',
      icon: 'flag',
      tier: 'gold',
      unlocked: maxLessonsInOneUnit >= 4,
      progressCurrent: Math.min(4, maxLessonsInOneUnit),
      progressTarget: 4,
    },
    {
      id: 'mastery-streak',
      title: 'Green Mastery Streak',
      category: 'Growth',
      description: 'Rated 5 or more Computing objectives confidently as Green.',
      unlockHint: 'Reach Green confidence on 5 learning objectives.',
      icon: 'flame',
      tier: 'silver',
      unlocked: greenCount >= 5,
      progressCurrent: Math.min(5, greenCount),
      progressTarget: 5,
    },
    {
      id: 'century-club',
      title: '100% Century Club',
      category: 'Mastery',
      description: 'Scored a flawless 100% on a Computing lesson mini-game!',
      unlockHint: 'Get every question right (100%) in any lesson mini-game.',
      icon: 'target',
      tier: 'gold',
      unlocked: perfectScores >= 1,
      progressCurrent: Math.min(1, perfectScores),
      progressTarget: 1,
    },
    {
      id: 'teacher-star',
      title: 'Teacher Star Award',
      category: 'Honours',
      description: `Personally commended with a special award from ${db.settings.teacherProfile?.displayName?.trim() || 'Mr. Mohammed Omar'}!`,
      unlockHint: 'Awarded directly by your Computing teacher for shining in class.',
      icon: 'star',
      tier: 'royal',
      unlocked: teacherAwards.length >= 1,
      progressCurrent: Math.min(1, teacherAwards.length),
      progressTarget: 1,
    },
  ];

  const unlockedSoFar = baseBadges.filter((b) => b.unlocked).length;
  const legendUnlocked = rank.level >= 5 || unlockedSoFar >= 10;

  const badges: PupilBadgeStatus[] = [
    ...baseBadges,
    {
      id: 'computing-legend',
      title: 'NIS Computing Legend',
      category: 'Honours',
      description: 'Reached Rank Level 5+ or unlocked 10+ Computing Badges!',
      unlockHint: 'Reach Level 5 (Logic Builder) or collect 10 Computing badges.',
      icon: 'crown',
      tier: 'royal',
      unlocked: legendUnlocked,
      progressCurrent: Math.min(10, unlockedSoFar),
      progressTarget: 10,
    },
  ];

  return {
    student,
    xp,
    rank,
    nextRank,
    progressToNextPct,
    xpNeededForNext,
    badges,
    unlockedBadgeCount: badges.filter((b) => b.unlocked).length,
    teacherAwards,
    stats: {
      greenCount,
      verifiedGreenCount,
      levelledUpCount,
      gamesCompleted,
      perfectScores,
      exceedingCount,
      bestSprintStreak,
      openedAidsCount: openedAids.length,
      classroomPoints,
      reflectionsCount,
      birdsHatchedCount,
      tradesCompleted,
    },
  };
}

// ============================================================================
// 3B. REWARD & CERTIFICATE PATHWAY + CLASS COOPERATIVE TREASURE POT
// ============================================================================
export interface PathwayMilestoneStatus {
  id: string;
  stepNumber: number;
  title: string;
  subtitle: string;
  houseAccent: 'blue' | 'green' | 'yellow' | 'red';
  coinsReward: number;
  gemsReward: number;
  xpReward: number;
  certificateTitle?: string;
  certificateCitation?: string;
  progressCurrent: number;
  progressTarget: number;
  unlocked: boolean;
  claimed: boolean;
}

export function computePupilRewardPathway(
  profile: PupilAwardsProfile,
  claimedPathwayIds: string[] = []
): PathwayMilestoneStatus[] {
  const claimedSet = new Set(claimedPathwayIds);
  const { stats, xp, unlockedBadgeCount } = profile;
  const totalRated = stats.greenCount + (stats.levelledUpCount > 0 ? 1 : 0);

  const defs: Array<{
    id: string;
    title: string;
    subtitle: string;
    houseAccent: 'blue' | 'green' | 'yellow' | 'red';
    coinsReward: number;
    gemsReward: number;
    xpReward: number;
    certificateTitle?: string;
    certificateCitation?: string;
    current: number;
    target: number;
  }> = [
    {
      id: 'path_spark',
      title: 'Step 1 · First Lesson Spark',
      subtitle: 'Complete your first Lesson Check-In & rate your learning goals',
      houseAccent: 'blue',
      coinsReward: 35,
      gemsReward: 2,
      xpReward: 25,
      current: Math.min(1, stats.gamesCompleted),
      target: 1,
    },
    {
      id: 'path_bronze_cert',
      title: 'Step 2 · Bronze Computing Explorer Certificate',
      subtitle: 'Reach 150 XP across lessons, reflections, and Check-Ins',
      houseAccent: 'green',
      coinsReward: 60,
      gemsReward: 4,
      xpReward: 40,
      certificateTitle: 'Bronze Computing Explorer Certificate',
      certificateCitation:
        'For completing early KS2 Computing lessons, reflecting thoughtfully, and reaching 150 XP.',
      current: Math.min(150, xp),
      target: 150,
    },
    {
      id: 'path_growth_hero',
      title: 'Step 3 · Growth & Reflection Star',
      subtitle: 'Write 2 lesson reflections OR level up an objective to Green',
      houseAccent: 'yellow',
      coinsReward: 80,
      gemsReward: 5,
      xpReward: 50,
      current: Math.min(2, stats.reflectionsCount + stats.levelledUpCount),
      target: 2,
    },
    {
      id: 'path_silver_cert',
      title: 'Step 4 · Silver Debugger & Builder Certificate',
      subtitle: 'Complete 3 lesson Check-Ins and reach 400 XP',
      houseAccent: 'blue',
      coinsReward: 120,
      gemsReward: 8,
      xpReward: 65,
      certificateTitle: 'Silver Debugger & Builder Certificate',
      certificateCitation:
        'For mastering 3 KS2 Computing Check-Ins, applying debugging strategies, and earning 400+ XP.',
      current: Math.min(400, xp),
      target: 400,
    },
    {
      id: 'path_aviary_keeper',
      title: 'Step 5 · Computing Studio & Creative Builder',
      subtitle: 'Complete 3 Computing Check-Ins, reflections, or skill milestones',
      houseAccent: 'red',
      coinsReward: 150,
      gemsReward: 10,
      xpReward: 75,
      certificateTitle: 'Computing Studio Builder Certificate',
      certificateCitation:
        'For building Computing mastery through lesson Check-Ins, reflections, and creative digital projects.',
      current: Math.min(3, stats.gamesCompleted + stats.reflectionsCount + stats.levelledUpCount),
      target: 3,
    },
    {
      id: 'path_gold_cert',
      title: 'Step 6 · Gold Verified Scholar Certificate',
      subtitle: 'Earn 3 Verified Green goals or conquer a Greater Depth Challenge',
      houseAccent: 'yellow',
      coinsReward: 220,
      gemsReward: 15,
      xpReward: 95,
      certificateTitle: 'Gold Verified Computing Scholar Certificate',
      certificateCitation:
        'For proving deep KS2 Computing mastery with Verified Green objectives and Greater Depth reasoning.',
      current: Math.min(3, stats.verifiedGreenCount + stats.exceedingCount * 2),
      target: 3,
    },
    {
      id: 'path_badge_master',
      title: 'Step 7 · Badge & Sprint Champion',
      subtitle: 'Unlock 8 Computing Badges and reach 1,000 XP',
      houseAccent: 'green',
      coinsReward: 300,
      gemsReward: 20,
      xpReward: 120,
      current: Math.min(8, unlockedBadgeCount),
      target: 8,
    },
    {
      id: 'path_grand_cert',
      title: 'Step 8 · Grand NIS Computing Master Certificate',
      subtitle: 'Reach 1,500 XP and showcase excellence across Computing',
      houseAccent: 'yellow',
      coinsReward: 500,
      gemsReward: 35,
      xpReward: 200,
      certificateTitle: 'Grand NIS Computing Master Honour',
      certificateCitation:
        'The pinnacle KS2 Computing Pathway honour at Newton International School West Bay — awarded for sustained mastery, curiosity, and excellence.',
      current: Math.min(1500, xp + (totalRated > 0 ? 0 : 0)),
      target: 1500,
    },
  ];

  return defs.map((d, idx) => ({
    id: d.id,
    stepNumber: idx + 1,
    title: d.title,
    subtitle: d.subtitle,
    houseAccent: d.houseAccent,
    coinsReward: d.coinsReward,
    gemsReward: d.gemsReward,
    xpReward: d.xpReward,
    certificateTitle: d.certificateTitle,
    certificateCitation: d.certificateCitation,
    progressCurrent: d.current,
    progressTarget: d.target,
    unlocked: d.current >= d.target,
    claimed: claimedSet.has(d.id),
  }));
}

export interface ClassTreasureChestTier {
  id: string;
  title: string;
  targetPoints: number;
  coins: number;
  gems: number;
  fragments: number;
  unlocked: boolean;
  claimed: boolean;
}

/**
 * Class-Only Cooperative Treasure Pot: aggregates points strictly from students
 * inside the SAME className (never year group or whole school!).
 */
export function computeClassCooperativeProgress(
  db: AfLDatabase,
  className: string,
  claimedChestIds: string[] = []
): {
  className: string;
  classmateCount: number;
  totalClassPoints: number;
  totalClassBirds: number;
  totalClassTrades: number;
  chests: ClassTreasureChestTier[];
} {
  const classmates = db.students.filter((s) => s.active && s.className === className);
  const codes = new Set(classmates.map((s) => s.code));
  const gamMap = db.settings.schedule.pupilGamification ?? {};

  let totalClassBirds = 0;
  let totalClassTrades = 0;
  let totalCorrect = 0;

  for (const code of codes) {
    const g = gamMap[code];
    if (!g) continue;
    totalClassBirds += g.hatchedBirds?.length ?? 0;
    totalClassTrades += g.tradesCompleted ?? 0;
    totalCorrect += g.totalCorrectAnswers ?? 0;
  }

  const classCheckIns = db.gameScores.filter((s) => codes.has(s.studentCode)).length;
  const totalClassPoints =
    totalCorrect * 5 + totalClassBirds * 30 + totalClassTrades * 25 + classCheckIns * 20;

  const claimedSet = new Set(claimedChestIds);
  const tiers = [
    { id: 'chest_1', title: 'Bronze Class Chest', targetPoints: 120, coins: 60, gems: 3, fragments: 1 },
    { id: 'chest_2', title: 'Emerald Class Vault', targetPoints: 350, coins: 120, gems: 6, fragments: 2 },
    { id: 'chest_3', title: 'Royal Class Trophy Chest', targetPoints: 750, coins: 220, gems: 12, fragments: 3 },
  ];

  return {
    className,
    classmateCount: classmates.length,
    totalClassPoints,
    totalClassBirds,
    totalClassTrades,
    chests: tiers.map((t) => ({
      ...t,
      unlocked: totalClassPoints >= t.targetPoints,
      claimed: claimedSet.has(t.id),
    })),
  };
}

// ============================================================================
// 4. 25-PC COMPUTING LAB SEATING & DIFFERENTIATION ENGINE
// ============================================================================
export interface PcStationSlot {
  pcNumber: number; // 1..25
  label: string; // "PC-01".."PC-25"
  rowIndex: number; // 0..4 (Row A..E)
  colIndex: number; // 0..4
  student: Student | null;
  status: RagRating | 'unrated';
  needsHelp: boolean;
  zone: 'support' | 'core' | 'stretch' | 'mentor-pair' | 'spare';
  zoneLabel: string;
  pairGroup?: number; // 1..12 for Paired Programming mode
}

export interface Lab25PcPlan {
  mode: LabSeatingMode;
  stations: PcStationSlot[]; // Always length 25
  overflowPupils: Student[]; // Pupils beyond 25 (e.g. buddy bench / shared PC)
  counts: {
    occupied: number;
    spare: number;
    supportCount: number;
    coreCount: number;
    stretchCount: number;
    pairCount: number;
  };
}

function getPupilLessonStatus(
  db: AfLDatabase,
  studentCode: string,
  lessonId?: string
): { rag: RagRating | 'unrated'; needsHelp: boolean; scorePct: number | null } {
  const relevantAssessments = lessonId
    ? db.assessments.filter((a) => a.studentCode === studentCode && a.lessonId === lessonId && !a.absent)
    : db.assessments.filter((a) => a.studentCode === studentCode && !a.absent);

  const needsHelp = relevantAssessments.some((a) => a.needsHelp);
  let rag: RagRating | 'unrated' = 'unrated';
  if (relevantAssessments.some((a) => a.currentRating === 'red')) rag = 'red';
  else if (relevantAssessments.some((a) => a.currentRating === 'amber')) rag = 'amber';
  else if (relevantAssessments.some((a) => a.currentRating === 'green')) rag = 'green';

  const score = lessonId
    ? db.gameScores.find((s) => s.studentCode === studentCode && s.lessonId === lessonId)
    : undefined;

  return { rag, needsHelp, scorePct: score?.bestScorePct ?? null };
}

export function build25PcLabMap(params: {
  db: AfLDatabase;
  className: string;
  lessonId?: string;
  mode: LabSeatingMode;
}): Lab25PcPlan {
  const { db, className, lessonId, mode } = params;
  const classPupils = db.students
    .filter((s) => s.active && s.className === className)
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  const statusMap = new Map(
    classPupils.map((p) => [p.code, getPupilLessonStatus(db, p.code, lessonId)])
  );

  const slots: Array<{
    student: Student | null;
    zone: PcStationSlot['zone'];
    zoneLabel: string;
    pairGroup?: number;
  }> = Array.from({ length: 25 }, () => ({
    student: null,
    zone: 'spare' as const,
    zoneLabel: 'Spare PC',
  }));

  let overflowPupils: Student[] = [];

  if (mode === 'custom') {
    const saved = db.settings.schedule.labSeatingPlans?.[className];
    const studentByCode = new Map(classPupils.map((p) => [p.code, p]));
    const placed = new Set<string>();

    if (saved && saved.length === 25) {
      for (let i = 0; i < 25; i++) {
        const code = saved[i];
        const st = code ? studentByCode.get(code) : undefined;
        if (st && !placed.has(st.code)) {
          placed.add(st.code);
          const info = statusMap.get(st.code);
          const zone: PcStationSlot['zone'] =
            info?.rag === 'red' || info?.needsHelp
              ? 'support'
              : info?.rag === 'green' && (info.scorePct ?? 0) >= 80
                ? 'stretch'
                : 'core';
          slots[i] = {
            student: st,
            zone,
            zoneLabel:
              zone === 'support' ? 'Guided Check' : zone === 'stretch' ? 'Stretch Ready' : 'Core Seat',
          };
        }
      }
      // Fill remaining unplaced pupils into spare slots
      const unplaced = classPupils.filter((p) => !placed.has(p.code));
      for (const st of unplaced) {
        const emptyIdx = slots.findIndex((s) => s.student === null);
        if (emptyIdx >= 0) {
          slots[emptyIdx] = { student: st, zone: 'core', zoneLabel: 'Core Seat' };
          placed.add(st.code);
        } else {
          overflowPupils.push(st);
        }
      }
    } else {
      // Default alphabetical PC-01..PC-25
      classPupils.forEach((st, idx) => {
        if (idx < 25) {
          const info = statusMap.get(st.code);
          const zone: PcStationSlot['zone'] =
            info?.rag === 'red' || info?.needsHelp
              ? 'support'
              : info?.rag === 'green' && (info.scorePct ?? 0) >= 80
                ? 'stretch'
                : 'core';
          slots[idx] = {
            student: st,
            zone,
            zoneLabel:
              zone === 'support' ? 'Guided Check' : zone === 'stretch' ? 'Stretch Ready' : 'Core Seat',
          };
        } else {
          overflowPupils.push(st);
        }
      });
    }
  } else if (mode === 'differentiated') {
    // Front PCs (PC-01 upwards) nearest Teacher Desk -> Support (Red / Silent Hand / low score)
    // Middle PCs -> Core (Amber / Unrated)
    // Back PCs -> Greater Depth Stretch (Green / 80%+)
    const support: Student[] = [];
    const core: Student[] = [];
    const stretch: Student[] = [];

    for (const p of classPupils) {
      const info = statusMap.get(p.code);
      if (info?.needsHelp || info?.rag === 'red' || (info?.scorePct !== null && (info?.scorePct ?? 100) < 55)) {
        support.push(p);
      } else if (info?.rag === 'green' && (info.scorePct === null || info.scorePct >= 75)) {
        stretch.push(p);
      } else {
        core.push(p);
      }
    }

    const ordered: Array<{ student: Student; zone: PcStationSlot['zone']; label: string }> = [
      ...support.map((s) => ({ student: s, zone: 'support' as const, label: 'Front Guided Support' })),
      ...core.map((s) => ({ student: s, zone: 'core' as const, label: 'Core Practice' })),
      ...stretch.map((s) => ({ student: s, zone: 'stretch' as const, label: 'Greater Depth Stretch' })),
    ];

    ordered.forEach((item, idx) => {
      if (idx < 25) {
        slots[idx] = { student: item.student, zone: item.zone, zoneLabel: item.label };
      } else {
        overflowPupils.push(item.student);
      }
    });
  } else {
    // 'paired' — Adjacent PC buddies: Green Mentor paired with Red/Amber partner!
    const mentors: Student[] = [];
    const learners: Student[] = [];
    const middle: Student[] = [];

    for (const p of classPupils) {
      const info = statusMap.get(p.code);
      if (info?.rag === 'green') mentors.push(p);
      else if (info?.rag === 'red' || info?.rag === 'amber' || info?.needsHelp) learners.push(p);
      else middle.push(p);
    }

    const orderedPairs: Array<{ student: Student; label: string; pairGroup: number; zone: PcStationSlot['zone'] }> = [];
    let pairNum = 1;

    while (mentors.length > 0 && learners.length > 0) {
      const m = mentors.shift()!;
      const l = learners.shift()!;
      orderedPairs.push({ student: m, label: `Pair ${pairNum} · Mentor`, pairGroup: pairNum, zone: 'mentor-pair' });
      orderedPairs.push({ student: l, label: `Pair ${pairNum} · Partner`, pairGroup: pairNum, zone: 'mentor-pair' });
      pairNum += 1;
    }

    const remaining = [...learners, ...middle, ...mentors];
    while (remaining.length >= 2) {
      const a = remaining.shift()!;
      const b = remaining.shift()!;
      orderedPairs.push({ student: a, label: `Pair ${pairNum} · Buddy A`, pairGroup: pairNum, zone: 'core' });
      orderedPairs.push({ student: b, label: `Pair ${pairNum} · Buddy B`, pairGroup: pairNum, zone: 'core' });
      pairNum += 1;
    }
    if (remaining.length === 1) {
      orderedPairs.push({
        student: remaining[0],
        label: 'Independent / Trio PC',
        pairGroup: pairNum,
        zone: 'stretch',
      });
    }

    orderedPairs.forEach((item, idx) => {
      if (idx < 25) {
        slots[idx] = {
          student: item.student,
          zone: item.zone,
          zoneLabel: item.label,
          pairGroup: item.pairGroup,
        };
      } else {
        overflowPupils.push(item.student);
      }
    });
  }

  const stations: PcStationSlot[] = slots.map((slot, idx) => {
    const info = slot.student ? statusMap.get(slot.student.code) : undefined;
    return {
      pcNumber: idx + 1,
      label: `PC-${String(idx + 1).padStart(2, '0')}`,
      rowIndex: Math.floor(idx / 5),
      colIndex: idx % 5,
      student: slot.student,
      status: info?.rag ?? 'unrated',
      needsHelp: Boolean(info?.needsHelp),
      zone: slot.zone,
      zoneLabel: slot.zoneLabel,
      pairGroup: slot.pairGroup,
    };
  });

  const occupied = stations.filter((s) => s.student !== null).length;
  const pairGroups = new Set(stations.filter((s) => s.pairGroup).map((s) => s.pairGroup));

  return {
    mode,
    stations,
    overflowPupils,
    counts: {
      occupied,
      spare: 25 - occupied,
      supportCount: stations.filter((s) => s.zone === 'support').length,
      coreCount: stations.filter((s) => s.zone === 'core').length,
      stretchCount: stations.filter((s) => s.zone === 'stretch').length,
      pairCount: pairGroups.size,
    },
  };
}

// ============================================================================
// 5. STRAND MASTERY, TERM-ON-TERM & HOME ENGAGEMENT ANALYTICS
// ============================================================================
export interface PupilStrandPoint {
  strand: CanonicalStrand;
  shortLabel: string;
  masteryPct: number;
  quizAvgPct: number | null;
  assessedCount: number;
}

export function computePupilStrandProfile(db: AfLDatabase, student: Student): PupilStrandPoint[] {
  const unitById = new Map(db.units.map((u) => [u.id, u]));
  const shortLabels: Record<CanonicalStrand, string> = {
    'Computing Systems & Networks': 'Systems',
    'Creating Media': 'Media',
    Programming: 'Coding',
    'Data & Information': 'Data',
  };

  return CANONICAL_STRANDS.map((strand) => {
    const matchingUnitIds = new Set(
      db.units
        .filter(
          (u) =>
            !u.isArchived &&
            u.yearGroup === student.yearGroup &&
            normaliseStrand(u.strand, u.title) === strand
        )
        .map((u) => u.id)
    );

    const assessments = db.assessments.filter(
      (a) => a.studentCode === student.code && !a.absent && matchingUnitIds.has(a.unitId)
    );
    const scores = db.gameScores.filter(
      (s) => s.studentCode === student.code && matchingUnitIds.has(s.unitId)
    );

    // Weighted RAG score: green=100, amber=65, red=30
    const ragPct =
      assessments.length > 0
        ? Math.round(
            assessments.reduce(
              (acc, a) => acc + (a.currentRating === 'green' ? 100 : a.currentRating === 'amber' ? 65 : 30),
              0
            ) / assessments.length
          )
        : 0;

    const quizAvgPct =
      scores.length > 0
        ? Math.round(scores.reduce((acc, s) => acc + s.bestScorePct, 0) / scores.length)
        : null;

    const masteryPct =
      quizAvgPct !== null && assessments.length > 0
        ? Math.round(ragPct * 0.5 + quizAvgPct * 0.5)
        : quizAvgPct !== null
          ? quizAvgPct
          : ragPct;

    // Reference unitById to avoid unused var lint
    void unitById;

    return {
      strand,
      shortLabel: shortLabels[strand],
      masteryPct,
      quizAvgPct,
      assessedCount: assessments.length + scores.length,
    };
  });
}

export interface TermProgressionPoint {
  term: TermId;
  greenPct: number;
  quizAvgPct: number | null;
  levelledUp: number;
  assessedObjectives: number;
}

export function computePupilTermProgression(
  db: AfLDatabase,
  student: Student
): TermProgressionPoint[] {
  const terms: TermId[] = ['Term 1', 'Term 2', 'Term 3'];
  return terms.map((term) => {
    const termUnitIds = new Set(
      db.units
        .filter((u) => !u.isArchived && u.yearGroup === student.yearGroup && u.term === term)
        .map((u) => u.id)
    );
    const assessments = db.assessments.filter(
      (a) => a.studentCode === student.code && !a.absent && termUnitIds.has(a.unitId)
    );
    const scores = db.gameScores.filter(
      (s) => s.studentCode === student.code && termUnitIds.has(s.unitId)
    );
    const greenCount = assessments.filter((a) => a.currentRating === 'green').length;
    const levelledUp = assessments.filter(
      (a) => a.initialRating !== 'green' && a.currentRating === 'green'
    ).length;

    return {
      term,
      greenPct: assessments.length > 0 ? Math.round((greenCount / assessments.length) * 100) : 0,
      quizAvgPct:
        scores.length > 0
          ? Math.round(scores.reduce((acc, s) => acc + s.bestScorePct, 0) / scores.length)
          : null,
      levelledUp,
      assessedObjectives: assessments.length,
    };
  });
}

export interface SchoolStrandRow {
  yearGroup: YearGroup;
  Systems: number;
  Media: number;
  Coding: number;
  Data: number;
}

export function computeWholeSchoolStrandMatrix(db: AfLDatabase): SchoolStrandRow[] {
  const years: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];
  return years.map((yg) => {
    const yearStudents = new Set(
      db.students.filter((s) => s.active && s.yearGroup === yg).map((s) => s.code)
    );

    const calcStrand = (strand: CanonicalStrand): number => {
      const unitIds = new Set(
        db.units
          .filter((u) => !u.isArchived && u.yearGroup === yg && normaliseStrand(u.strand, u.title) === strand)
          .map((u) => u.id)
      );
      const assessments = db.assessments.filter(
        (a) => !a.absent && yearStudents.has(a.studentCode) && unitIds.has(a.unitId)
      );
      if (assessments.length === 0) return 0;
      const green = assessments.filter((a) => a.currentRating === 'green').length;
      return Math.round((green / assessments.length) * 100);
    };

    return {
      yearGroup: yg,
      Systems: calcStrand('Computing Systems & Networks'),
      Media: calcStrand('Creating Media'),
      Coding: calcStrand('Programming'),
      Data: calcStrand('Data & Information'),
    };
  });
}

export interface TermComparisonRow {
  term: TermId;
  greenPct: number;
  amberPct: number;
  redPct: number;
  avgQuizPct: number;
}

export function computeWholeSchoolTermComparison(
  db: AfLDatabase,
  yearFilter: 'All KS2' | YearGroup
): TermComparisonRow[] {
  const terms: TermId[] = ['Term 1', 'Term 2', 'Term 3'];
  const allowedStudents = new Set(
    db.students
      .filter((s) => s.active && (yearFilter === 'All KS2' || s.yearGroup === yearFilter))
      .map((s) => s.code)
  );

  return terms.map((term) => {
    const unitIds = new Set(
      db.units
        .filter(
          (u) =>
            !u.isArchived &&
            u.term === term &&
            (yearFilter === 'All KS2' || u.yearGroup === yearFilter)
        )
        .map((u) => u.id)
    );
    const assessments = db.assessments.filter(
      (a) => !a.absent && allowedStudents.has(a.studentCode) && unitIds.has(a.unitId)
    );
    const scores = db.gameScores.filter(
      (s) => allowedStudents.has(s.studentCode) && unitIds.has(s.unitId)
    );
    const total = assessments.length;
    const green = assessments.filter((a) => a.currentRating === 'green').length;
    const amber = assessments.filter((a) => a.currentRating === 'amber').length;
    const red = assessments.filter((a) => a.currentRating === 'red').length;

    return {
      term,
      greenPct: total > 0 ? Math.round((green / total) * 100) : 0,
      amberPct: total > 0 ? Math.round((amber / total) * 100) : 0,
      redPct: total > 0 ? Math.round((red / total) * 100) : 0,
      avgQuizPct:
        scores.length > 0
          ? Math.round(scores.reduce((acc, s) => acc + s.bestScorePct, 0) / scores.length)
          : 0,
    };
  });
}

export interface ClassEngagementRow {
  className: string;
  yearGroup: YearGroup;
  pupilCount: number;
  activePupilsCount: number;
  assignedAidsTotal: number;
  openedAidsTotal: number;
  aidOpenRatePct: number;
  sprintPlayersCount: number;
  awardsCount: number;
}

export function computeHomeEngagementByClass(
  db: AfLDatabase,
  yearFilter: 'All KS2' | YearGroup
): ClassEngagementRow[] {
  const activeStudents = db.students.filter(
    (s) => s.active && (yearFilter === 'All KS2' || s.yearGroup === yearFilter)
  );
  const byClass = new Map<string, Student[]>();
  for (const s of activeStudents) {
    const list = byClass.get(s.className) ?? [];
    list.push(s);
    byClass.set(s.className, list);
  }

  const awards = db.settings.schedule.teacherAwards ?? [];

  return Array.from(byClass.entries())
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([className, pupils]) => {
      const codes = new Set(pupils.map((p) => p.code));
      const activeCodes = new Set<string>();
      db.assessments.forEach((a) => {
        if (!a.absent && codes.has(a.studentCode)) activeCodes.add(a.studentCode);
      });
      db.gameScores.forEach((s) => {
        if (codes.has(s.studentCode)) activeCodes.add(s.studentCode);
      });

      const classAids = db.assignedAids.filter((a) => a.className === className);
      const openedAids = classAids.filter((a) => a.openedByPupil).length;
      const sprintPlayers = new Set(
        db.sprintScores.filter((s) => codes.has(s.studentCode)).map((s) => s.studentCode)
      ).size;
      const awardsCount = awards.filter((a) => a.className === className).length;

      return {
        className,
        yearGroup: pupils[0].yearGroup,
        pupilCount: pupils.length,
        activePupilsCount: activeCodes.size,
        assignedAidsTotal: classAids.length,
        openedAidsTotal: openedAids,
        aidOpenRatePct: classAids.length > 0 ? Math.round((openedAids / classAids.length) * 100) : 0,
        sprintPlayersCount: sprintPlayers,
        awardsCount,
      };
    });
}

// ============================================================================
// 6. FORMAL LESSON PLAN, EXIT TICKET & PARENT SUMMARY GENERATORS
// ============================================================================
export interface FormalLessonPlan {
  header: {
    school: string;
    teacher: string;
    yearGroup: YearGroup;
    term: string;
    unitTitle: string;
    lessonTitle: string;
    duration: string;
    softwareTool: string;
    labSetup: string;
  };
  learningObjective: string;
  successCriteria: string[];
  ncObjectives: string[];
  onlineSafetyLink: string;
  keyVocabulary: Array<{ term: string; definition: string }>;
  timings: Array<{
    phase: string;
    minutes: string;
    teacherActions: string;
    pupilActions: string;
  }>;
  differentiation: {
    support: string;
    core: string;
    greaterDepth: string;
  };
  misconceptions: Array<{ misconception: string; quickFix: string }>;
  plenaryCheck: string;
}

export function getNationalCurriculumObjectives(
  strand: CanonicalStrand,
  yearGroup: YearGroup
): string[] {
  if (strand === 'Programming') {
    const progressionFocus: Record<YearGroup, string> = {
      'Year 3':
        'Use sequence in programs; work with various forms of input and output (NC KS2: Programming — Sequence & Events).',
      'Year 4':
        'Use sequence and repetition in programs; use logical reasoning to explain how simple algorithms work and to detect and correct errors (NC KS2: Programming — Repetition).',
      'Year 5':
        'Use sequence, selection, and repetition in programs; work with various forms of input and output on physical or on-screen systems (NC KS2: Programming — Selection).',
      'Year 6':
        'Design, write and debug programs that accomplish specific goals, using sequence, selection, repetition and variables; solve problems by decomposing them into smaller parts (NC KS2: Programming — Variables & Sensing).',
    };
    return [
      progressionFocus[yearGroup],
      'Use logical reasoning to explain how some simple algorithms work and to detect and correct errors in algorithms and programs.',
    ];
  }

  if (strand === 'Computing Systems & Networks') {
    return [
      'Understand computer networks including the internet; how they can provide multiple services, such as the World Wide Web, and the opportunities they offer for communication and collaboration.',
      'Use search technologies effectively, appreciate how results are selected and ranked, and be discerning in evaluating digital content.',
    ];
  }

  if (strand === 'Data & Information') {
    return [
      'Select, use and combine a variety of software on a range of digital devices to collect, analyse, evaluate and present data and information.',
      'Use logical reasoning to structure, query, and verify accuracy of digital datasets for a real-world audience.',
    ];
  }

  // Creating Media
  return [
    'Select, use and combine a variety of software (including internet services) on a range of digital devices to design and create a range of content that accomplishes given goals.',
    'Evaluate and refine digital artefacts for audience, clarity, accessibility, and responsible reuse of media.',
  ];
}

export function getOnlineSafetyThread(strand: CanonicalStrand, yearGroup: YearGroup): string {
  if (yearGroup === 'Year 3') {
    if (strand === 'Computing Systems & Networks') {
      return 'Online Safety (Year 3 · Privacy & Security): Keep personal pupil codes private, log out cleanly on shared lab PCs, and tell a trusted adult immediately if an unexpected pop-up appears.';
    }
    if (strand === 'Creating Media') {
      return 'Online Safety (Year 3 · Copyright & Ownership): Credit original creators, use copyright-free classroom assets, and ask permission before photographing or recording classmates.';
    }
    if (strand === 'Data & Information') {
      return 'Online Safety (Year 3 · Managing Online Information): Recognise the difference between factual data and personal opinions, and never enter private family details into shared tables.';
    }
    return 'Online Safety (Year 3 · Self-Image & Online Relationships): Share positive, constructive peer feedback during coding showcases and use kind language in all project titles and speech bubbles.';
  }

  if (yearGroup === 'Year 4') {
    if (strand === 'Computing Systems & Networks') {
      return 'Online Safety (Year 4 · Managing Online Information): Question whether websites and shared online pages are reliable, verify the publisher, and report misleading or unsafe links to a trusted adult.';
    }
    if (strand === 'Creating Media') {
      return 'Online Safety (Year 4 · Media & AI Literacy): Spot edited, filtered, or AI-altered photos and audio clips, understand why images online may not be real, and credit copyright-free media owners.';
    }
    if (strand === 'Data & Information') {
      return 'Online Safety (Year 4 · Privacy & Data Accuracy): Collect sensor and environmental data responsibly without recording personal details, and verify logged readings before drawing conclusions.';
    }
    return 'Online Safety (Year 4 · Respectful Online Collaboration): Credit classmates when remixing or improving a game idea, and keep every in-game message, sprite name, and comment respectful.';
  }

  if (yearGroup === 'Year 5') {
    if (strand === 'Computing Systems & Networks') {
      return 'Online Safety (Year 5 · AI Literacy & Search Verification): Understand that search engines and AI summaries can make mistakes or show biased results—always cross-check facts across at least two trusted sources.';
    }
    if (strand === 'Creating Media') {
      return 'Online Safety (Year 5 · Consent, Attribution & Synthetic Media): Obtain clear consent before filming classmates, attribute licensed media accurately, and recognise how editing or AI tools can alter video realism.';
    }
    if (strand === 'Data & Information') {
      return 'Online Safety (Year 5 · Privacy & Personal Data): Never store real personal details (phone numbers, addresses, QIDs) in shared class databases, and explain why organisations must keep records secure.';
    }
    return 'Online Safety (Year 5 · Safe Testing & Peer Review): Test interactive quizzes and physical computing projects safely, give specific and kind peer feedback, and avoid deceptive pop-ups or tricks.';
  }

  // Year 6
  if (strand === 'Computing Systems & Networks') {
    return 'Online Safety (Year 6 · Digital Citizenship, Search Bias & AI Verification): Evaluate online communication choices, recognise paid ads vs organic search ranking, and critically verify AI-generated summaries against primary sources.';
  }
  if (strand === 'Creating Media') {
    return 'Online Safety (Year 6 · Copyright, Deepfakes & Publishing Ethics): Respect Creative Commons licensing when publishing web pages or 3D models, verify authenticity of online media, and never publish private school or pupil details.';
  }
  if (strand === 'Data & Information') {
    return 'Online Safety (Year 6 · Data Ethics & Integrity): Check spreadsheet formulas and sources for accuracy, avoid misleading charts or manipulated statistics, and protect personal data privacy.';
  }
  return 'Online Safety (Year 6 · Responsible Software Design & Security): Build fair, accessible games and micro:bit prototypes, protect user inputs and passwords, and know how to report online harm safely.';
}

function stableHash(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function generateFormalLessonPlan(
  lesson: Lesson,
  unit: Unit,
  teacherName?: string
): FormalLessonPlan {
  const tool = unit.softwareTool || lesson.homePack?.tryAtHome.toolName || 'MyComputing & Classroom PCs';
  const steps = lesson.homePack?.stepByStep ?? lesson.objectives.map((o) => o.text);
  const demoScript =
    lesson.teachingAids?.liveDemoScript ||
    `Model "${lesson.title}" live on the interactive whiteboard using ${tool}, narrating each decision aloud so pupils see how to debug calmly.`;
  const misconceptions = lesson.teachingAids?.commonMisconceptions ?? [
    {
      misconception: 'Rushing through steps without testing after each small change.',
      quickFix: 'Pause after every 2–3 steps to run, test, and verify output on screen.',
    },
  ];
  const plenary =
    lesson.teachingAids?.plenaryQuestion ||
    `Ask a partner: What is the single most important thing to remember about "${lesson.title}" today?`;

  const canonicalStrand = normaliseStrand(unit.strand, unit.title);
  const resolvedTeacher = teacherName?.trim() || 'Mr. Mohammed Omar';

  return {
    header: {
      school: 'Newton International School West Bay',
      teacher: `${resolvedTeacher} · Computing Teacher`,
      yearGroup: unit.yearGroup,
      term: unit.term,
      unitTitle: unit.title,
      lessonTitle: `Lesson ${lesson.lessonNumber}: ${lesson.title}`,
      duration: '50 Minutes',
      softwareTool: tool,
      labSetup: '25-PC Computing Lab (PC-01 to PC-05 Front Support Bank)',
    },
    learningObjective: lesson.learningObjective,
    successCriteria: lesson.objectives.map((o) => o.text),
    ncObjectives: getNationalCurriculumObjectives(canonicalStrand, unit.yearGroup),
    onlineSafetyLink: getOnlineSafetyThread(canonicalStrand, unit.yearGroup),
    keyVocabulary: unit.wordWall.slice(0, 6),
    timings: [
      {
        phase: '1. Retrieval Starter & Hook',
        minutes: '5 mins',
        teacherActions: `Project Slide 1 of the Lesson Presentation and use the Magic Hat picker to recall 2 key words from ${unit.title}.`,
        pupilActions: `Log onto PC-01 to PC-25 with pupil code, open MyComputing, and discuss the Big Question with a neighbour.`,
      },
      {
        phase: '2. Direct Instruction & Live Demo',
        minutes: '10 mins',
        teacherActions: demoScript,
        pupilActions: `Watch screens off / hands off keyboards, track the teacher’s worked example (${lesson.homePack?.workedExample.title ?? lesson.title}), and predict the outcome.`,
      },
      {
        phase: '3. Guided & Independent 25-PC Lab Task',
        minutes: '25 mins',
        teacherActions: `Circulate starting at Front Support PCs (PC-01 to PC-05) for Red/Amber pupils; monitor Live Heatmap for Silent Hands.`,
        pupilActions: `Follow the step-by-step guide in ${tool}: ${steps.slice(0, 3).join(' → ')} Complete the lesson mini-game and verify Green understanding.`,
      },
      {
        phase: '4. Plenary, RAG Level-Up & Save',
        minutes: '10 mins',
        teacherActions: `Project the Live Heatmap & discuss "${plenary}". Award Star of the Week / Debugging Hero shout-outs.`,
        pupilActions: `Save work, update RAG self-assessment (aiming to level up Red/Amber → Green), and write a 1-sentence reflection.`,
      },
    ],
    differentiation: {
      support: `Seat at PC-01 to PC-05 near the Teacher Desk; assign the Starter Scaffold Help Card & Study Coach "Explain Simply" audio coach; focus on Objective 1 first.`,
      core: `Work independently or in Paired Programming buddies using the Step-by-Step checklist in ${tool} and aim for 80%+ Verified Green on the lesson mini-game.`,
      greaterDepth: `Unlock the purple Exceeding Challenge ("${lesson.exceedingChallenge.prompt.slice(0, 110)}...") and act as a Peer Coding Mentor once verified.`,
    },
    misconceptions,
    plenaryCheck: plenary,
  };
}

export interface ExitTicketQuestion {
  number: number;
  prompt: string;
  options?: string[];
  answerKey: string;
}

export function generateExitTicketQuestions(lesson: Lesson, unit: Unit): ExitTicketQuestion[] {
  // Rotate vocabulary across Lessons 1–6 so every lesson's Exit Ticket checks a distinct word
  const vocab =
    unit.wordWall.length > 0
      ? unit.wordWall[(Math.max(1, lesson.lessonNumber) - 1) % unit.wordWall.length]
      : undefined;
  const obj1 = lesson.objectives[0]?.text ?? lesson.learningObjective;
  const q1: ExitTicketQuestion = {
    number: 1,
    prompt: vocab
      ? `In your own words, what does "${vocab.term}" mean in Computing?`
      : `Write one key Computing word from "${lesson.title}" and explain what it means.`,
    answerKey: vocab ? vocab.definition : lesson.quickTip,
  };

  // Deterministically rotate MCQ options by lesson.id so the printed correct answer
  // varies evenly across A / B / C / D rather than always sitting at Option A.
  const rawOptions = lesson.exceedingChallenge.options;
  const count = rawOptions.length;
  const shift = count > 1 ? stableHash(`${lesson.id}-exit`) % count : 0;
  const rotatedOptions =
    count > 1
      ? rawOptions.map((_, idx) => rawOptions[(idx + shift) % count])
      : rawOptions;
  const rotatedCorrectIdx =
    count > 1
      ? (lesson.exceedingChallenge.correctIndex - shift + count) % count
      : lesson.exceedingChallenge.correctIndex;
  const correctLetter = String.fromCharCode(65 + Math.max(0, rotatedCorrectIdx));
  const correctOptionText =
    rotatedOptions[rotatedCorrectIdx] ?? lesson.exceedingChallenge.explanation;

  const q2: ExitTicketQuestion = {
    number: 2,
    prompt: lesson.exceedingChallenge.prompt,
    options: rotatedOptions,
    answerKey: `${correctLetter}) ${correctOptionText}`,
  };
  const q3: ExitTicketQuestion = {
    number: 3,
    prompt: `Self-Check: How confident do you feel about "${obj1}"? Circle: RED / AMBER / GREEN — and write one next step.`,
    answerKey: 'Pupil self-reflection used to plan next week’s 25-PC seating & support table.',
  };
  return [q1, q2, q3];
}

export function generateParentSummaryText(db: AfLDatabase, student: Student): string {
  const profile = computePupilAwardsProfile(db, student);
  const strands = computePupilStrandProfile(db, student).filter((s) => s.assessedCount > 0);
  const strongest = [...strands].sort((a, b) => b.masteryPct - a.masteryPct)[0];
  const focus = [...strands].sort((a, b) => a.masteryPct - b.masteryPct)[0];
  const teacherName = db.settings.teacherProfile?.displayName?.trim() || 'Mr. Mohammed Omar';

  const yearUnits = db.units.filter((u) => !u.isArchived && u.yearGroup === student.yearGroup);
  let totalGreen = 0;
  let totalAssessed = 0;
  for (const u of yearUnits) {
    const m = computePupilUnitMetrics(student.code, u.id, db.lessons, db.assessments, db.gameScores);
    totalGreen += m.ragCounts.green;
    totalAssessed += m.ragCounts.green + m.ragCounts.amber + m.ragCounts.red;
  }

  const lines = [
    `Newton International School West Bay — MyComputing Snapshot`,
    `Pupil: ${student.displayName} (${student.className} · ${student.yearGroup})`,
    `Computing Rank: Level ${profile.rank.level} — ${profile.rank.title} (${profile.xp} XP · ${profile.unlockedBadgeCount}/${profile.badges.length} Badges Unlocked)`,
    totalAssessed > 0
      ? `Confidence & Progress: ${totalGreen}/${totalAssessed} objectives at Green, with ${profile.stats.levelledUpCount} proud level-up${profile.stats.levelledUpCount === 1 ? '' : 's'} from Red/Amber to Green.`
      : `Getting Started: Ready to log upcoming Computing lesson check-ins and mini-games.`,
    strongest
      ? `Key Strength: ${strongest.strand} (${strongest.masteryPct}% mastery).`
      : null,
    focus && strongest && focus.strand !== strongest.strand
      ? `Next Focus Area: Building extra fluency in ${focus.strand} using the weekly Home Learning Pack and Lesson Presentation.`
      : `At-Home Tip: Explore the weekly Lesson Presentation and Magic Word Game together for 10 minutes each week.`,
    profile.teacherAwards.length > 0
      ? `Recent Teacher Commendation: ${profile.teacherAwards[0].title} — "${profile.teacherAwards[0].citation}"`
      : null,
    `Warm regards, ${teacherName} (Computing Teacher)`,
  ].filter(Boolean);

  return lines.join('\n');
}
