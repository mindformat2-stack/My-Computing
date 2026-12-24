import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Coins,
  Gem,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Trophy,
} from 'lucide-react';
import { lazy, Suspense, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  AbilityTier,
  Lesson,
  PupilGamificationState,
  Student,
  Unit,
} from '../../types/afl';
import { ARCADE_HERO_BANNER_ART, GAME_WORLD_CROPS } from '../../utils/aaaGameAssets';
import {
  getRelevantGamesForTopic,
  getTopicGamesCaption,
  requestSafeFullscreen,
} from '../../utils/gameTopicFilter';
import {
  ABILITY_TIER_META,
  buildCurriculumQuestionsForLesson,
} from '../../utils/magicalBirds';
import { GameChildWindow, type GameWindowAccent } from './games/GameChildWindow';

const BugBusterDefenseGame = lazy(() =>
  import('./games/BugBusterDefenseGame').then((m) => ({ default: m.BugBusterDefenseGame }))
);
const AlgorithmMazeRunnerGame = lazy(() =>
  import('./games/ExtraComputingGames').then((m) => ({ default: m.AlgorithmMazeRunnerGame }))
);
const BinaryBlitzGame = lazy(() =>
  import('./games/ExtraComputingGames').then((m) => ({ default: m.BinaryBlitzGame }))
);
const PhishOrSafeGame = lazy(() =>
  import('./games/ExtraComputingGames').then((m) => ({ default: m.PhishOrSafeGame }))
);
const SkyDashGame = lazy(() =>
  import('./games/SkyDashGame').then((m) => ({ default: m.SkyDashGame }))
);
const TreasureHuntGame = lazy(() =>
  import('./games/TreasureHuntGame').then((m) => ({ default: m.TreasureHuntGame }))
);
const VaultHeistGame = lazy(() =>
  import('./games/VaultHeistGame').then((m) => ({ default: m.VaultHeistGame }))
);

export type ActiveGameId =
  | null
  | 'treasure'
  | 'skydash'
  | 'bugbuster'
  | 'vault'
  | 'maze-runner'
  | 'phish-guard'
  | 'binary-blitz';

export type GameHubCardId = Exclude<ActiveGameId, null>;

export interface LessonUnlockGateState {
  guideStudied: boolean;
  objectivesRated: boolean;
  checkInDone: boolean;
  completedCount: number;
  totalSteps: number;
  unlocked: boolean;
}

interface GameHubViewProps {
  student: Student;
  lesson: Lesson | null;
  unit: Unit | null;
  unitLessons?: Lesson[];
  gamification: PupilGamificationState;
  unlockState: LessonUnlockGateState;
  mainTotalScore: number;
  rankLevel: number;
  rankTitle: string;
  isTeacherPreview?: boolean;
  onLaunchGame?: (gameId: Exclude<ActiveGameId, null>) => void;
  onGoToLessonStep: (step: 'guide' | 'goals' | 'checkin') => void;
}

export function GameHubView({
  student,
  lesson,
  unit,
  unitLessons = [],
  gamification,
  unlockState,
  mainTotalScore,
  rankLevel,
  rankTitle,
  isTeacherPreview = false,
  onLaunchGame,
  onGoToLessonStep,
}: GameHubViewProps) {
  const db = useAfLDatabase();
  const [localActiveGame, setLocalActiveGame] = useState<ActiveGameId>(null);
  const [previewBypass, setPreviewBypass] = useState(false);
  const [questToast, setQuestToast] = useState<string | null>(null);

  const openGame = (gameId: Exclude<ActiveGameId, null>) => {
    requestSafeFullscreen(document.documentElement);
    if (onLaunchGame) {
      onLaunchGame(gameId);
    } else {
      setLocalActiveGame(gameId);
    }
  };

  const controls = useMemo(
    () => dataService.getEffectiveControlsForClass(student.className),
    [db.settings.schedule.teacherControls, student.className]
  );

  const questions = useMemo(
    () => buildCurriculumQuestionsForLesson(lesson, unit, unitLessons),
    [lesson, unit, unitLessons]
  );

  const preferredTier: AbilityTier =
    controls.lockedAbilityTier !== 'auto'
      ? controls.lockedAbilityTier
      : gamification.abilityTier ?? 'core';

  const isHubUnlocked =
    !controls.requireLessonBeforeGames ||
    unlockState.unlocked ||
    (isTeacherPreview && previewBypass);

  if (!controls.allowGames && !isTeacherPreview) {
    return (
      <section className="house-card-blue bg-white p-6 sm:p-8 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2554D4]/12 text-[#2554D4]">
          <Lock className="h-7 w-7" />
        </div>
        <h2 className="font-display text-2xl font-extrabold text-[#111827]">
          Game Hub is Paused for Now
        </h2>
        <p className="mx-auto max-w-md text-sm font-medium text-[#475467]">
          Your teacher has paused the Game Hub while Class {student.className} focuses on today’s Computing lesson. Head back to your lesson and check again soon!
        </p>
        <div className="pt-1">
          <button
            type="button"
            onClick={() => onGoToLessonStep('guide')}
            className="aaa-bevel-btn aaa-btn-blue px-6 py-2.5 text-sm"
          >
            <span>Go Back to My Lesson</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    );
  }

  const totalGameHighScores =
    gamification.gameHighScores.treasureHunt +
    gamification.gameHighScores.skyDash +
    gamification.gameHighScores.bugBuster +
    gamification.gameHighScores.vaultHeist +
    (gamification.gameHighScores.packetPost ?? 0) +
    (gamification.gameHighScores.mazeRunner ?? 0) +
    (gamification.gameHighScores.phishGuard ?? 0) +
    (gamification.gameHighScores.binaryBlitz ?? 0);

  const allGames: Array<{
    id: Exclude<ActiveGameId, null>;
    title: string;
    subtitle: string;
    tagline: string;
    accent: GameWindowAccent;
    houseCard: string;
    btnClass: string;
    rewardLabel: string;
    bestScore: number;
    worldArt: (typeof GAME_WORLD_CROPS)[keyof typeof GAME_WORLD_CROPS];
  }> = [
    {
      id: 'treasure',
      title: 'Treasure Hunt Island',
      subtitle: 'Lesson Quiz · Easy to Hard',
      tagline: 'Answer questions from today’s lesson to dig up treasure chests on the island map.',
      accent: 'yellow',
      houseCard: 'house-card-yellow',
      btnClass: 'aaa-btn-gold',
      rewardLabel: '+65 Coins & Egg Cracks',
      bestScore: gamification.gameHighScores.treasureHunt,
      worldArt: GAME_WORLD_CROPS.treasureHunt,
    },
    {
      id: 'skydash',
      title: 'Sky Dash',
      subtitle: 'Lesson Runner · Easy to Hard',
      tagline: 'Switch lanes to dodge storm clouds and answer lesson questions for a shield boost.',
      accent: 'blue',
      houseCard: 'house-card-blue',
      btnClass: 'aaa-btn-blue',
      rewardLabel: 'Coins & Gems',
      bestScore: gamification.gameHighScores.skyDash,
      worldArt: GAME_WORLD_CROPS.skyDash,
    },
    {
      id: 'bugbuster',
      title: 'Bug Buster Defence',
      subtitle: 'Debugging Practice · 4 Rounds',
      tagline: 'Stop incoming code bugs by answering debugging and programming questions to charge your turret.',
      accent: 'green',
      houseCard: 'house-card-green',
      btnClass: 'aaa-btn-green',
      rewardLabel: '+8–30 Coins per Bug',
      bestScore: gamification.gameHighScores.bugBuster,
      worldArt: GAME_WORLD_CROPS.bugBuster,
    },
    {
      id: 'vault',
      title: 'Vault Heist',
      subtitle: 'Code Cracker · 3 & 4-Digit Locks',
      tagline: 'Solve topic questions to reveal each PIN digit and unlock the vault door.',
      accent: 'red',
      houseCard: 'house-card-red',
      btnClass: 'aaa-btn-red',
      rewardLabel: '+70–150 Coins or Gems',
      bestScore: gamification.gameHighScores.vaultHeist,
      worldArt: GAME_WORLD_CROPS.vaultHeist,
    },
    {
      id: 'maze-runner',
      title: 'Algorithm Maze Runner',
      subtitle: 'Sequencing & Loops · 3 Courses',
      tagline: 'Plan step-by-step instructions and REPEAT loops to steer the rover to the goal.',
      accent: 'blue',
      houseCard: 'house-card-blue',
      btnClass: 'aaa-btn-blue',
      rewardLabel: '+25–55 Coins & 1 Gem',
      bestScore: gamification.gameHighScores.mazeRunner ?? 0,
      worldArt: GAME_WORLD_CROPS.mazeRunner,
    },
    {
      id: 'phish-guard',
      title: 'Phish or Safe?',
      subtitle: 'Online Safety · 3 Rounds',
      tagline: 'Read each message carefully and decide whether it is safe or a phishing trick.',
      accent: 'red',
      houseCard: 'house-card-red',
      btnClass: 'aaa-btn-red',
      rewardLabel: '+15–40 Coins & Gem',
      bestScore: gamification.gameHighScores.phishGuard ?? 0,
      worldArt: GAME_WORLD_CROPS.phishGuard,
    },
    {
      id: 'binary-blitz',
      title: 'Binary Blitz',
      subtitle: 'Binary Numbers · 1s and 0s',
      tagline: 'Switch the 1 and 0 bits on or off to make the target number before time runs out.',
      accent: 'green',
      houseCard: 'house-card-green',
      btnClass: 'aaa-btn-green',
      rewardLabel: '+10 Coins per Round',
      bestScore: gamification.gameHighScores.binaryBlitz ?? 0,
      worldArt: GAME_WORLD_CROPS.binaryBlitz,
    },
  ];

  const relevantGameIds = useMemo(
    () => getRelevantGamesForTopic(unit, lesson),
    [unit, lesson]
  );

  const games = useMemo(
    () => allGames.filter((g) => relevantGameIds.includes(g.id)),
    [allGames, relevantGameIds]
  );

  const activeLocalGameMeta = allGames.find((g) => g.id === localActiveGame) ?? null;
  const topicGamesCaption = getTopicGamesCaption(unit);

  // =========================================================================
  // LESSON-FIRST GATE: Keep pupils focused on the lesson until completed!
  // =========================================================================
  if (!isHubUnlocked) {
    const steps = [
      {
        id: 'guide' as const,
        done: unlockState.guideStudied,
        title: '1. Explore Your Lesson Guide or Slides',
        desc: 'Read through the step-by-step guide or view today’s lesson slides (+12 Coins).',
        cta: 'Open Lesson Guide',
        icon: BookOpen,
        accent: 'house-card-blue',
      },
      {
        id: 'goals' as const,
        done: unlockState.objectivesRated,
        title: '2. Rate Your "I Can..." Learning Goals',
        desc: 'Tap Red, Amber, or Green on your learning goals so your teacher knows how you feel (+10 Coins each).',
        cta: 'Rate My Goals',
        icon: Target,
        accent: 'house-card-green',
      },
      {
        id: 'checkin' as const,
        done: unlockState.checkInDone,
        title: '3. Complete Today’s Lesson Check-In',
        desc: 'Finish your short lesson Check-In challenge to prove your understanding (+15–35 Coins + Egg Crack!).',
        cta: 'Start Check-In',
        icon: ShieldCheck,
        accent: 'house-card-yellow',
      },
    ];

    const nextStep = steps.find((s) => !s.done) ?? steps[0];

    return (
      <div className="space-y-6">
        <section className="house-card-blue bg-white p-6 sm:p-7 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-lg bg-[#E04E32]/12 px-3 py-1 text-xs font-extrabold text-[#B91C1C]">
                <Lock className="h-4 w-4" />
                <span>Lesson First · Game Hub Unlocks After Lesson Completion</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111827]">
                Finish Lesson {lesson?.lessonNumber ?? 1} to Unlock Today’s {games.length} Topic Games
              </h2>
              <p className="text-sm font-medium text-[#475467] max-w-2xl">
                Complete the 3 quick steps in <strong>{lesson?.title ?? 'today’s lesson'}</strong> first. Every step earns Coins and XP, and once all 3 are ticked, the {games.length} games for this topic will open.
              </p>
            </div>

            <div className="flex flex-col items-start md:items-end gap-2">
              <div className="rounded-2xl border-2 border-[#2554D4]/30 bg-[#F7F6F2] px-4 py-2.5 text-center">
                <div className="font-mono text-2xl font-extrabold text-[#2554D4] tabular-nums">
                  {unlockState.completedCount} / {unlockState.totalSteps}
                </div>
                <div className="text-[11px] font-bold text-[#475467]">Steps Complete</div>
              </div>
              {isTeacherPreview && (
                <button
                  type="button"
                  onClick={() => setPreviewBypass(true)}
                  className="text-xs font-extrabold text-[#2554D4] underline"
                >
                  Teacher Preview: Inspect Unlocked Hub →
                </button>
              )}
            </div>
          </div>

          {/* 3-Step Unlock Checklist */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {steps.map((s) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.id}
                  className={`${s.accent} bg-white p-4 flex flex-col justify-between gap-3 ${
                    s.done ? 'opacity-90' : ''
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                          s.done ? 'bg-[#0F8B6D] text-white' : 'bg-[#F7F6F2] text-[#111827]'
                        }`}
                      >
                        {s.done ? <CheckCircle2 className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                      </div>
                      <span
                        className={`rounded-lg px-2.5 py-0.5 text-[11px] font-extrabold ${
                          s.done
                            ? 'bg-[#0F8B6D]/12 text-[#065F46]'
                            : 'bg-[#FEF3C7] text-[#92400E]'
                        }`}
                      >
                        {s.done ? 'Complete!' : 'To Do'}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-extrabold text-[#111827]">
                      {s.title}
                    </h3>
                    <p className="text-xs font-medium text-[#475467]">{s.desc}</p>
                  </div>

                  {!s.done && (
                    <button
                      type="button"
                      onClick={() => onGoToLessonStep(s.id)}
                      className="tap-bouncy inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2554D4] px-3.5 py-2 text-xs font-extrabold text-white"
                    >
                      <span>{s.cta}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => onGoToLessonStep(nextStep.id)}
              className="aaa-bevel-btn aaa-btn-green w-full sm:w-auto max-w-full whitespace-normal text-center px-5 sm:px-7 py-3 min-h-[44px] text-xs sm:text-base leading-snug"
            >
              <span>Next Step: {nextStep.cta}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          </div>
        </section>

        {/* Topic-Matched Preview Strip of Locked Games */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 opacity-85">
          {games.map((g) => (
            <div
              key={g.id}
              className={`${g.houseCard} relative overflow-hidden bg-slate-900`}
            >
              <div className="relative h-32 overflow-hidden">
                <img
                  src={g.worldArt.image}
                  alt={g.title}
                  className="h-full w-full object-cover grayscale-[35%] brightness-75"
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/55 p-3 text-center text-white">
                  <Lock className="h-6 w-6 text-amber-300 mb-1" />
                  <p className="font-display text-sm font-extrabold">{g.title}</p>
                  <p className="text-[10px] font-semibold text-amber-200">
                    Unlocks after lesson
                  </p>
                </div>
              </div>
            </div>
          ))}
        </section>
      </div>
    );
  }

  // =========================================================================
  // UNLOCKED DEDICATED GAME HUB WITH TOPIC FILTERING & LEVEL PICKER
  // =========================================================================
  const rawWeeklyQuest = db.settings.schedule.weeklyBossQuest?.active
    ? db.settings.schedule.weeklyBossQuest
    : null;
  const weeklyQuest =
    rawWeeklyQuest && relevantGameIds.includes(rawWeeklyQuest.gameId as GameHubCardId)
      ? rawWeeklyQuest
      : null;
  const questGameScore = weeklyQuest
    ? weeklyQuest.gameId === 'treasure'
      ? gamification.gameHighScores.treasureHunt
      : weeklyQuest.gameId === 'skydash'
        ? gamification.gameHighScores.skyDash
        : weeklyQuest.gameId === 'bugbuster'
          ? gamification.gameHighScores.bugBuster
          : weeklyQuest.gameId === 'vault'
            ? gamification.gameHighScores.vaultHeist
            : weeklyQuest.gameId === 'maze-runner'
              ? gamification.gameHighScores.mazeRunner ?? 0
              : weeklyQuest.gameId === 'phish-guard'
                ? gamification.gameHighScores.phishGuard ?? 0
                : gamification.gameHighScores.binaryBlitz ?? 0
    : 0;
  const questCompleted = Boolean(weeklyQuest && questGameScore >= weeklyQuest.targetScore);

  return (
    <div className="space-y-6">
      {weeklyQuest && (
        <section className="house-card-yellow rounded-2xl border-2 border-[#D98A16] bg-gradient-to-r from-[#FFF8EB] via-white to-[#ECFBF6] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
          <div className="space-y-1 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#D98A16] px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-white">
              <Trophy className="h-3 w-3" />
              Weekly Boss Quest · +{weeklyQuest.houseBonusPoints} House Cup Pts
            </div>
            <h3 className="font-display text-base sm:text-lg font-extrabold text-[#111827]">
              {weeklyQuest.title}
            </h3>
            <p className="text-xs font-medium text-slate-700">
              Reach <strong>{weeklyQuest.targetScore}</strong> in{' '}
              <strong>{weeklyQuest.gameLabel}</strong> · Your best score:{' '}
              <strong className="text-[#1E3A8A]">{questGameScore}</strong> /{' '}
              <strong>{weeklyQuest.targetScore}</strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {questCompleted ? (
              <button
                type="button"
                onClick={() => {
                  const granted = dataService.claimArcadeHousePoints(
                    student.code,
                    weeklyQuest.houseBonusPoints,
                    `Completed Weekly Boss Quest: ${weeklyQuest.title}`
                  );
                  setQuestToast(
                    granted > 0
                      ? `Claimed +${granted} House Cup points for your House!`
                      : 'Daily House Cup arcade cap (30 pts/day) reached — come back tomorrow!'
                  );
                }}
                className="aaa-bevel-btn aaa-btn-gold px-4 py-2 text-xs"
              >
                <Trophy className="h-3.5 w-3.5" />
                Claim +{weeklyQuest.houseBonusPoints} House Cup Points
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const matched = games.find((g) => g.id === weeklyQuest.gameId);
                  openGame(matched ? matched.id : 'treasure');
                }}
                className="studio-btn-primary text-xs px-4 py-2"
              >
                <Play className="h-3.5 w-3.5" />
                Play Quest World
              </button>
            )}
            {questToast && (
              <span className="rounded-lg bg-emerald-50 border border-emerald-300 px-2.5 py-1 text-[11px] font-extrabold text-emerald-900">
                {questToast}
              </span>
            )}
          </div>
        </section>
      )}

      {/* Cinematic Interactive KS2 Arcade Hero Showcase */}
      <section className="house-card-green relative overflow-hidden bg-slate-950 text-white">
        <img
          src={ARCADE_HERO_BANNER_ART}
          alt="Interactive KS2 Computing Arcade Pavilion"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-75"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-950/76 to-slate-950/55" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-slate-950/90 to-transparent" />

        <div className="relative z-10 p-5 sm:p-7 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-emerald-300">
                <Sparkles className="h-4 w-4 text-amber-300 shrink-0" />
                <span>
                  Topic Games · {games.length} {games.length === 1 ? 'Game' : 'Games'} Ready for{' '}
                  {unit?.title ?? 'This Unit'}
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white drop-shadow">
                Computing Practice Games
              </h2>
              <p className="text-sm font-medium text-slate-200 leading-relaxed">
                Practise what you learnt in{' '}
                <strong className="text-amber-200">{lesson?.title ?? 'today’s lesson'}</strong> to earn Coins, Gems, and egg cracks. {topicGamesCaption}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-extrabold tabular-nums">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-blue-400/60 bg-slate-950/80 px-3 py-1.5 text-blue-200 backdrop-blur-md">
                <Star className="h-4 w-4 text-blue-400 fill-blue-400" />
                Main Score: {mainTotalScore} (Lv {rankLevel} · {rankTitle})
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/60 bg-slate-950/80 px-3 py-1.5 text-emerald-200 backdrop-blur-md">
                <Trophy className="h-4 w-4 text-emerald-400" />
                Games Best: {totalGameHighScores}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/60 bg-slate-950/80 px-3 py-1.5 text-amber-200 backdrop-blur-md">
                <Coins className="h-4 w-4 text-amber-400" />
                {gamification.coins} Coins
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/60 bg-slate-950/80 px-3 py-1.5 text-sky-200 backdrop-blur-md">
                <Gem className="h-4 w-4 text-sky-400" />
                {gamification.gems} Gems
              </span>
            </div>
          </div>

          {/* Friendly Challenge Level Picker (Frosted Glass Dock) */}
          <div className="rounded-2xl border border-white/15 bg-slate-950/75 p-4 backdrop-blur-md flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold text-white">
                {controls.lockedAbilityTier !== 'auto'
                  ? `Your Teacher Set Today’s Level: ${ABILITY_TIER_META[preferredTier].label}`
                  : 'Pick Your Question Level'}
              </p>
              <p className="text-[11px] font-medium text-slate-300">
                {ABILITY_TIER_META[preferredTier].desc}
              </p>
            </div>

            {controls.allowAbilityTierSwitch && controls.lockedAbilityTier === 'auto' ? (
              <div className="flex flex-wrap items-center gap-2">
                {(['foundation', 'core', 'stretch'] as const).map((tier) => {
                  const meta = ABILITY_TIER_META[tier];
                  const active = preferredTier === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => dataService.setPupilAbilityTier(student.code, tier)}
                      className={`tap-bouncy rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition-all whitespace-nowrap ${
                        active
                          ? tier === 'foundation'
                            ? 'border-emerald-300 bg-[#0F8B6D] text-white shadow-md'
                            : tier === 'stretch'
                              ? 'border-amber-300 bg-[#D98A16] text-white shadow-md'
                              : 'border-sky-300 bg-[#2554D4] text-white shadow-md'
                          : 'border-white/20 bg-white/10 text-slate-100 hover:bg-white/20'
                      }`}
                    >
                      {meta.shortLabel}
                      {meta.coinBonus > 0 ? ` (+${meta.coinBonus}c)` : ''}
                    </button>
                  );
                })}
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/50 bg-slate-900/90 px-3 py-1.5 text-xs font-extrabold text-sky-200">
                <Lock className="h-3.5 w-3.5" />
                {ABILITY_TIER_META[preferredTier].label} Level
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Topic-Filtered Game Grid (auto-balanced for 2–7 relevant games) */}
      <div
        className={`grid grid-cols-1 gap-5 ${
          games.length === 2
            ? 'md:grid-cols-2'
            : games.length === 4
              ? 'md:grid-cols-2'
              : 'md:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        {games.map((g) => (
          <div
            key={g.id}
            className={`${g.houseCard} group overflow-hidden bg-slate-950 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl`}
          >
            <div className="relative h-48 sm:h-52 overflow-hidden">
              <img
                src={g.worldArt.image}
                alt={g.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-108"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-slate-950/15" />

              <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-xl border border-amber-300/70 bg-slate-950/80 px-2.5 py-1 font-mono text-[11px] font-extrabold text-amber-200 backdrop-blur-md">
                  <Coins className="h-3.5 w-3.5 text-amber-400" />
                  {g.rewardLabel}
                </span>
                <span className="inline-flex items-center gap-1 rounded-xl border border-white/30 bg-slate-950/80 px-2.5 py-1 font-mono text-[11px] font-extrabold text-white backdrop-blur-md tabular-nums">
                  <Trophy className="h-3.5 w-3.5 text-amber-300" />
                  Best {g.bestScore}
                </span>
              </div>

              <div className="absolute bottom-3 left-4 right-4 text-white min-w-0">
                <h3 className="font-display text-lg sm:text-xl font-extrabold drop-shadow break-words">
                  {g.title}
                </h3>
                <p className="mt-0.5 text-xs font-medium text-slate-200 line-clamp-2 break-words">
                  {g.tagline}
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-white flex items-center justify-between gap-2.5 border-t border-slate-100">
              <div className="min-w-0 space-y-0.5">
                <span className="block text-xs font-extrabold text-[#111827] truncate">
                  {g.subtitle}
                </span>
                <span className="block text-[11px] font-semibold text-[#475467] tabular-nums">
                  Best: {g.bestScore} pts
                </span>
              </div>
              <button
                type="button"
                onClick={() => openGame(g.id)}
                className={`aaa-bevel-btn ${g.btnClass} px-4 py-2 text-xs shrink-0 whitespace-nowrap`}
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>PLAY</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Fallback Local Child Game Window when not lifted to PupilPortal */}
      {localActiveGame && activeLocalGameMeta && (
        <GameChildWindow
          title={activeLocalGameMeta.title}
          subtitle={activeLocalGameMeta.tagline}
          accent={activeLocalGameMeta.accent}
          gameBestScore={activeLocalGameMeta.bestScore}
          mainTotalScore={mainTotalScore}
          rankLevel={rankLevel}
          onClose={() => setLocalActiveGame(null)}
        >
          <Suspense
            fallback={
              <div className="p-10 text-center text-sm font-bold text-slate-500">
                Loading game arena…
              </div>
            }
          >
            {localActiveGame === 'treasure' && (
              <TreasureHuntGame
                student={student}
                gamification={{ ...gamification, abilityTier: preferredTier }}
                questions={questions}
                mainTotalScore={mainTotalScore}
                onBack={() => setLocalActiveGame(null)}
              />
            )}
            {localActiveGame === 'skydash' && (
              <SkyDashGame
                student={student}
                gamification={{ ...gamification, abilityTier: preferredTier }}
                questions={questions}
                mainTotalScore={mainTotalScore}
                onBack={() => setLocalActiveGame(null)}
              />
            )}
            {localActiveGame === 'bugbuster' && (
              <BugBusterDefenseGame
                student={student}
                gamification={{ ...gamification, abilityTier: preferredTier }}
                questions={questions}
                mainTotalScore={mainTotalScore}
                onBack={() => setLocalActiveGame(null)}
              />
            )}
            {localActiveGame === 'vault' && (
              <VaultHeistGame
                student={student}
                gamification={{ ...gamification, abilityTier: preferredTier }}
                questions={questions}
                mainTotalScore={mainTotalScore}
                onBack={() => setLocalActiveGame(null)}
              />
            )}
            {localActiveGame === 'maze-runner' && (
              <AlgorithmMazeRunnerGame
                student={student}
                bestScore={gamification.gameHighScores.mazeRunner ?? 0}
                mainTotalScore={mainTotalScore}
                onBack={() => setLocalActiveGame(null)}
              />
            )}
            {localActiveGame === 'phish-guard' && (
              <PhishOrSafeGame
                student={student}
                bestScore={gamification.gameHighScores.phishGuard ?? 0}
                mainTotalScore={mainTotalScore}
                onBack={() => setLocalActiveGame(null)}
              />
            )}
            {localActiveGame === 'binary-blitz' && (
              <BinaryBlitzGame
                student={student}
                bestScore={gamification.gameHighScores.binaryBlitz ?? 0}
                mainTotalScore={mainTotalScore}
                onBack={() => setLocalActiveGame(null)}
              />
            )}
          </Suspense>
        </GameChildWindow>
      )}
    </div>
  );
}
