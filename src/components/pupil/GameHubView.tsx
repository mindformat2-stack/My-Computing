import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Flame,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { lazy, Suspense, useMemo, useState } from 'react';
import { dataService, useAfLSelector } from '../../services/dataService';
import type {
  AbilityTier,
  Lesson,
  PupilGamificationState,
  Student,
  Unit,
} from '../../types/afl';
import { ARCADE_HERO_BANNER_ART } from '../../utils/aaaGameAssets';
import {
  ARCADE_UNLOCK_THRESHOLDS,
  computeArcadePracticePoints,
  getOrderedArcadeGamesForTopic,
  getTopicGamesCaption,
  requestSafeFullscreen,
} from '../../utils/gameTopicFilter';
import {
  ABILITY_TIER_META,
  buildCurriculumQuestionsForLesson,
} from '../../utils/curriculumQuizHelpers';
import { GameChildWindow, type GameWindowAccent } from './games/GameChildWindow';
import { MascotAvatar, type CharacterId } from '../characters';

const GAME_MASCOT_MAP: Record<Exclude<ActiveGameId, null>, CharacterId> = {
  bugbuster: 'bug-buster-turret',
  'maze-runner': 'maze-rover',
  'packet-dash': 'sky-dash-hero',
  'phish-guard': 'bitbot',
  'binary-blitz': 'sparkychip',
  'pixel-racer': 'pixelina',
};

function ArcadeCardFallbackSvg({ gameId, title }: { gameId: Exclude<ActiveGameId, null>; title: string }) {
  const accent =
    gameId === 'maze-runner'
      ? '#0F8B6D'
      : gameId === 'pixel-racer'
        ? '#E04E32'
        : gameId === 'binary-blitz'
          ? '#F59E0B'
          : '#2554D4';
  return (
    <svg
      viewBox="0 0 320 160"
      className="h-full w-full"
      role="img"
      aria-label={`${title} geometric computing graphic`}
    >
      <defs>
        <linearGradient id={`arcade-fb-${gameId}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="55%" stopColor="#1E3A8A" />
          <stop offset="100%" stopColor={accent} />
        </linearGradient>
      </defs>
      <rect width="320" height="160" fill={`url(#arcade-fb-${gameId})`} />
      <g opacity="0.22" stroke="#FFFFFF" strokeWidth="1">
        <path d="M0 40H320M0 80H320M0 120H320M64 0V160M128 0V160M192 0V160M256 0V160" />
      </g>
      <circle cx="252" cy="52" r="34" fill="#F59E0B" fillOpacity="0.22" stroke="#F59E0B" strokeWidth="2" />
      <polygon points="160,28 198,50 198,94 160,116 122,94 122,50" fill="#FFFFFF" fillOpacity="0.12" stroke="#F59E0B" strokeWidth="2" />
      <circle cx="160" cy="72" r="14" fill="#F59E0B" />
    </svg>
  );
}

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
const PacketDashGame = lazy(() =>
  import('./games/PacketDashGame').then((m) => ({ default: m.PacketDashGame }))
);
const PixelForgeRacerGame = lazy(() =>
  import('./games/PixelForgeRacerGame').then((m) => ({ default: m.PixelForgeRacerGame }))
);

export type ActiveGameId =
  | null
  | 'bugbuster'
  | 'maze-runner'
  | 'phish-guard'
  | 'binary-blitz'
  | 'packet-dash'
  | 'pixel-racer';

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
  const teacherControls = useAfLSelector((d) => d.settings.schedule.teacherControls);
  const weeklyBossQuest = useAfLSelector((d) => d.settings.schedule.weeklyBossQuest);
  const [localActiveGame, setLocalActiveGame] = useState<ActiveGameId>(null);
  const [previewBypass, setPreviewBypass] = useState(false);
  const [questToast, setQuestToast] = useState<string | null>(null);
  const [failedArtIds, setFailedArtIds] = useState<Record<string, boolean>>({});

  const openGame = (gameId: Exclude<ActiveGameId, null>) => {
    requestSafeFullscreen(document.documentElement);
    if (onLaunchGame) {
      onLaunchGame(gameId);
    } else {
      setLocalActiveGame(gameId);
    }
  };

  const controls = useMemo(
    () => {
      void teacherControls;
      return dataService.getEffectiveControlsForClass(student.className);
    },
    [teacherControls, student.className]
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

  const totalGameHighScores =
    gamification.gameHighScores.bugBuster +
    (gamification.gameHighScores.mazeRunner ?? 0) +
    (gamification.gameHighScores.phishGuard ?? 0) +
    (gamification.gameHighScores.binaryBlitz ?? 0) +
    (gamification.gameHighScores.packetDash ?? 0) +
    (gamification.gameHighScores.pixelRacer ?? 0);

  const practicePoints = useMemo(
    () => computeArcadePracticePoints(gamification),
    [gamification]
  );
  const progressiveLockEnabled = controls.progressiveGameUnlock !== false;

  const allGames = useMemo<
    Array<{
      id: Exclude<ActiveGameId, null>;
      title: string;
      subtitle: string;
      tagline: string;
      accent: GameWindowAccent;
      houseCard: string;
      btnClass: string;
      skillBadge: string;
      strandBadgeClass: string;
      difficultyLabel: string;
      xpRewardLabel: string;
      bestScore: number;
      coverArt: string;
    }>
  >(
    () => [
      {
        id: 'bugbuster',
        title: 'Bug Buster Defence',
        subtitle: 'Tap-to-Zap Blaster & EMP · 4 Rounds',
        tagline: 'Tap bugs directly to fire lasers, trigger EMP waves, and answer debugging questions.',
        accent: 'green',
        houseCard: 'house-card-green',
        btnClass: 'aaa-btn-green',
        skillBadge: 'Debugging',
        strandBadgeClass: 'bg-emerald-500/90 text-slate-950 border-emerald-300',
        difficultyLabel: 'Core · 4 Rounds',
        xpRewardLabel: '+25 XP',
        bestScore: gamification.gameHighScores.bugBuster,
        coverArt: '/assets/games/cover-bug-buster.jpg',
      },
      {
        id: 'maze-runner',
        title: 'Algorithm Maze Runner',
        subtitle: 'Live Drive & Loops · 3 Courses',
        tagline: 'Steer live or build step-by-step loop algorithms to guide the rover to the goal.',
        accent: 'green',
        houseCard: 'house-card-green',
        btnClass: 'aaa-btn-green',
        skillBadge: 'Algorithms',
        strandBadgeClass: 'bg-emerald-500/90 text-slate-950 border-emerald-300',
        difficultyLabel: 'Core · 3 Courses',
        xpRewardLabel: '+30 XP',
        bestScore: gamification.gameHighScores.mazeRunner ?? 0,
        coverArt: '/assets/games/cover-maze-rover.jpg',
      },
      {
        id: 'phish-guard',
        title: 'Phish or Safe?',
        subtitle: '36 Unique Cases · ← / → Keys',
        tagline: 'Spot tricks fast from a shuffled 36-scenario E-Safety bank before messages hit the server!',
        accent: 'red',
        houseCard: 'house-card-red',
        btnClass: 'aaa-btn-red',
        skillBadge: 'E-Safety',
        strandBadgeClass: 'bg-red-600/95 text-white border-red-300',
        difficultyLabel: 'Fast · 36 Cases',
        xpRewardLabel: '+25 XP',
        bestScore: gamification.gameHighScores.phishGuard ?? 0,
        coverArt: '/assets/games/cover-sky-dash.jpg',
      },
      {
        id: 'binary-blitz',
        title: 'Binary Blitz',
        subtitle: 'Binary Switches · 1s and 0s',
        tagline: 'Flip the 1 and 0 bits on or off to match the target number before time runs out.',
        accent: 'yellow',
        houseCard: 'house-card-yellow',
        btnClass: 'aaa-btn-gold',
        skillBadge: 'Data & Binary',
        strandBadgeClass: 'bg-amber-500 text-slate-950 border-amber-300',
        difficultyLabel: 'Stretch · Timed',
        xpRewardLabel: '+35 XP',
        bestScore: gamification.gameHighScores.binaryBlitz ?? 0,
        coverArt: '/assets/games/cover-logic-quest.jpg',
      },
      {
        id: 'packet-dash',
        title: 'Packet Dash',
        subtitle: 'Real-Time Router Arcade · Keys 1–3',
        tagline: 'Switch live router ports to guide Web, Media & Code packets and zap red Malware!',
        accent: 'blue',
        houseCard: 'house-card-blue',
        btnClass: 'aaa-btn-blue',
        skillBadge: 'Networks',
        strandBadgeClass: 'bg-blue-600/95 text-white border-blue-300',
        difficultyLabel: 'Core · Live',
        xpRewardLabel: '+30 XP',
        bestScore: gamification.gameHighScores.packetDash ?? 0,
        coverArt: '/assets/games/cover-packet-dash.jpg',
      },
      {
        id: 'pixel-racer',
        title: 'Pixel Forge Racer 3D',
        subtitle: 'HD 3D Realistic Arena · IF/ELSE',
        tagline: 'Drive your 3D Cyber Rover to grab glowing data cubes matching the live IF rule and dodge Glitch Drones!',
        accent: 'green',
        houseCard: 'house-card-green',
        btnClass: 'aaa-btn-green',
        skillBadge: 'Selection 3D',
        strandBadgeClass: 'bg-emerald-500/90 text-slate-950 border-emerald-300',
        difficultyLabel: 'Stretch · 3D',
        xpRewardLabel: '+40 XP',
        bestScore: gamification.gameHighScores.pixelRacer ?? 0,
        coverArt: '/assets/games/cover-pixel-forge.jpg',
      },
    ],
    [gamification.gameHighScores]
  );

  const relevantGameIds = useMemo(
    () => getOrderedArcadeGamesForTopic(unit, lesson),
    [unit, lesson]
  );

  const orderedGames = useMemo(
    () =>
      relevantGameIds
        .map((id) => allGames.find((g) => g.id === id))
        .filter((g): g is (typeof allGames)[number] => Boolean(g)),
    [allGames, relevantGameIds]
  );

  const games = orderedGames;
  const activeLocalGameMeta = allGames.find((g) => g.id === localActiveGame) ?? null;
  const topicGamesCaption = getTopicGamesCaption(unit);

  if (!controls.allowGames && !isTeacherPreview) {
    return (
      <section className="house-card-blue bg-white p-6 sm:p-8 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-strand-systems/12 text-strand-systems">
          <Lock className="h-7 w-7" />
        </div>
        <h2 className="font-display text-2xl font-extrabold text-ink-primary">
          Computing Games Are Paused
        </h2>
        <p className="mx-auto max-w-md text-sm font-medium text-ink-secondary">
          Your teacher has paused games while Class {student.className} works on today’s lesson. Go back to your lesson and check again soon.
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

  if (!isHubUnlocked) {
    const steps = [
      {
        id: 'guide' as const,
        done: unlockState.guideStudied,
        title: '1. Learn Today’s Topic',
        desc: 'Read the lesson guide or look through the slides first.',
        cta: 'Open Step 1: Learn',
        icon: BookOpen,
        accent: 'house-card-blue',
      },
      {
        id: 'goals' as const,
        done: unlockState.objectivesRated,
        title: '2. Rate Your Goals',
        desc: 'Pick Red, Amber, or Green so your teacher knows how you feel.',
        cta: 'Rate My Goals',
        icon: Target,
        accent: 'house-card-green',
      },
      {
        id: 'checkin' as const,
        done: unlockState.checkInDone,
        title: '3. Quick Check',
        desc: 'Finish the short lesson check-in to unlock games.',
        cta: 'Open Step 3: Quick Check',
        icon: ShieldCheck,
        accent: 'house-card-yellow',
      },
    ];

    const nextStep = steps.find((s) => !s.done) ?? steps[0];

    return (
      <div className="space-y-5">
        <section className="house-card-blue bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-strand-systems-tint px-2.5 py-1 text-xs font-extrabold text-strand-systems-deep">
                <Lock className="h-3.5 w-3.5" />
                <span>Lesson First</span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-ink-primary">
                Finish Today’s Lesson to Unlock Computing Games
              </h2>
              <p className="text-sm font-medium text-ink-secondary max-w-2xl">
                Complete the 3 quick steps in <strong>{lesson?.title ?? 'today’s lesson'}</strong> to unlock the {games.length} Computing practice games.
              </p>
            </div>

            <div className="flex flex-col items-start md:items-end gap-2">
              <div className="rounded-2xl border-2 border-strand-systems/25 bg-canvas px-4 py-2 text-center">
                <div className="font-mono text-2xl font-extrabold text-strand-systems tabular-nums">
                  {unlockState.completedCount} / {unlockState.totalSteps}
                </div>
                <div className="text-xs font-bold text-ink-secondary">Steps Done</div>
              </div>
              {isTeacherPreview && (
                <button
                  type="button"
                  onClick={() => setPreviewBypass(true)}
                  className="text-xs font-extrabold text-strand-systems underline"
                >
                  Teacher Preview: Show Games →
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {steps.map((s) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.id}
                  className={`${s.accent} bg-white p-4 flex flex-col justify-between gap-3`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                          s.done ? 'bg-strand-programming text-white' : 'bg-canvas text-ink-primary'
                        }`}
                      >
                        {s.done ? <CheckCircle2 className="h-5 w-5" /> : <Icon className="h-4 w-4" />}
                      </div>
                      <span
                        className={`rounded-lg px-2 py-0.5 text-xs font-extrabold ${
                          s.done
                            ? 'bg-strand-programming/12 text-strand-programming-deep'
                            : 'bg-strand-data-tint text-strand-data-deep'
                        }`}
                      >
                        {s.done ? 'Done' : 'To Do'}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-extrabold text-ink-primary">
                      {s.title}
                    </h3>
                    <p className="text-xs text-ink-secondary">{s.desc}</p>
                  </div>

                  {!s.done && (
                    <button
                      type="button"
                      onClick={() => onGoToLessonStep(s.id)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-strand-systems px-3.5 py-2 text-xs font-extrabold text-white hover:bg-strand-systems-deep"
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
              className="studio-btn-primary px-6 py-2.5 min-h-[44px] text-sm"
            >
              <span>Next: {nextStep.cta}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          </div>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 opacity-90">
          {games.map((g) => (
            <div key={g.id} className={`${g.houseCard} relative overflow-hidden bg-slate-900`}>
              <div className="relative aspect-video overflow-hidden">
                {failedArtIds[g.id] ? (
                  <ArcadeCardFallbackSvg gameId={g.id} title={g.title} />
                ) : (
                  <img
                    src={g.coverArt}
                    alt={g.title}
                    loading="lazy"
                    decoding="async"
                    onError={() =>
                      setFailedArtIds((prev) => ({ ...prev, [g.id]: true }))
                    }
                    className="h-full w-full object-cover grayscale-[35%] brightness-75"
                  />
                )}
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/60 p-3 text-center text-white">
                  <Lock className="h-5 w-5 text-amber-300 mb-1" />
                  <p className="font-display text-sm font-extrabold">{g.title}</p>
                  <p className="text-xs font-semibold text-amber-200">{g.skillBadge}</p>
                </div>
              </div>
            </div>
          ))}
        </section>
      </div>
    );
  }

  const rawWeeklyQuest = weeklyBossQuest?.active
    ? weeklyBossQuest
    : null;
  const weeklyQuest =
    rawWeeklyQuest && relevantGameIds.includes(rawWeeklyQuest.gameId as GameHubCardId)
      ? rawWeeklyQuest
      : null;
  const questGameScore = weeklyQuest
    ? weeklyQuest.gameId === 'bugbuster'
      ? gamification.gameHighScores.bugBuster
      : weeklyQuest.gameId === 'maze-runner'
        ? gamification.gameHighScores.mazeRunner ?? 0
        : weeklyQuest.gameId === 'phish-guard'
          ? gamification.gameHighScores.phishGuard ?? 0
          : weeklyQuest.gameId === 'packet-dash'
            ? gamification.gameHighScores.packetDash ?? 0
            : weeklyQuest.gameId === 'pixel-racer'
              ? gamification.gameHighScores.pixelRacer ?? 0
              : gamification.gameHighScores.binaryBlitz ?? 0
    : 0;
  const questCompleted = Boolean(weeklyQuest && questGameScore >= weeklyQuest.targetScore);

  return (
    <div className="space-y-5">
      {weeklyQuest && (
        <section className="rounded-2xl border-2 border-strand-data dark:border-amber-500/80 bg-gradient-to-r from-strand-data-tint via-white to-strand-programming-tint dark:from-amber-950/50 dark:via-slate-900 dark:to-emerald-950/50 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-strand-data px-2.5 py-0.5 font-mono text-xs font-extrabold text-slate-950">
              <Trophy className="h-3 w-3" />
              Weekly Challenge · +{weeklyQuest.houseBonusPoints} House Points
            </div>
            <h3 className="font-display text-base font-extrabold text-ink-primary dark:text-slate-100">
              {weeklyQuest.title}
            </h3>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
              Reach <strong>{weeklyQuest.targetScore}</strong> in <strong>{weeklyQuest.gameLabel}</strong> · Best: <strong>{questGameScore}</strong>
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
                    `Completed Weekly Challenge: ${weeklyQuest.title}`
                  );
                  setQuestToast(
                    granted > 0
                      ? `Added +${granted} House Points!`
                      : 'Daily House Points cap reached — come back tomorrow!'
                  );
                }}
                className="aaa-bevel-btn aaa-btn-gold min-h-[48px] px-4 py-2 text-xs border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150"
              >
                <Trophy className="h-3.5 w-3.5" />
                Claim +{weeklyQuest.houseBonusPoints} House Points
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const matched = games.find((g) => g.id === weeklyQuest.gameId);
                  openGame(matched ? matched.id : 'bugbuster');
                }}
                className="studio-btn-primary min-h-[48px] text-xs px-4 py-2 border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150"
              >
                <Play className="h-3.5 w-3.5" />
                Play Challenge
              </button>
            )}
            {questToast && (
              <span className="rounded-lg bg-emerald-50 dark:bg-emerald-950/75 border border-emerald-300 dark:border-emerald-700 px-2.5 py-1 text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
                {questToast}
              </span>
            )}
          </div>
        </section>
      )}

      {/* Flagship Apple Arcade-Calibre Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-blue-400/30 bg-slate-950 text-white shadow-xl">
        <img
          src={ARCADE_HERO_BANNER_ART}
          alt="KS2 Computing Practice Games"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-45"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-slate-950/95 via-blue-950/88 to-slate-950/75" />

        <div className="relative z-10 p-5 sm:p-6 lg:p-7 space-y-5">
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">
            <div className="flex items-center gap-4 max-w-2xl">
              <div className="shrink-0 rounded-2xl border border-amber-400/35 bg-slate-900/80 p-1.5 shadow-lg">
                <MascotAvatar
                  characterId={student.profile?.avatarPresetId || 'bitbot'}
                  size="lg"
                  mood="idle"
                  ariaLabel="Arcade Hero Companion"
                />
              </div>
              <div className="space-y-1.5 min-w-0">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-500 px-3 py-0.5 text-xs font-extrabold text-slate-950">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{games.length} Computing Games Ready</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-white">
                  Computing Practice Games
                </h2>
                <p className="text-sm sm:text-base font-medium leading-relaxed text-slate-200">
                  {topicGamesCaption}
                </p>
              </div>
            </div>

            {/* Non-Button Telemetry Pills: Arcade Rank, Total XP, Best Streak */}
            <dl
              aria-label="Arcade progress summary"
              className="pointer-events-none select-none grid grid-cols-1 sm:grid-cols-3 gap-2.5 shrink-0"
            >
              <div className="flex items-center gap-2.5 rounded-2xl border border-blue-400/35 bg-blue-950/90 px-3.5 py-2.5 shadow-sm">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-900 text-amber-300">
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <dt className="font-mono text-xs font-bold text-blue-200">Arcade Rank</dt>
                  <dd className="font-display text-sm font-black text-white truncate">
                    {rankTitle} · Lv {rankLevel}
                  </dd>
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-2xl border border-white/15 bg-slate-900/95 px-3.5 py-2.5 shadow-sm">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-blue-300">
                  <Star className="h-4 w-4 fill-blue-300" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <dt className="font-mono text-xs font-bold text-slate-300">Total XP</dt>
                  <dd className="font-mono text-sm font-black text-white tabular-nums">
                    {mainTotalScore.toLocaleString()} XP
                  </dd>
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-2xl border border-amber-300 bg-amber-500 px-3.5 py-2.5 shadow-sm text-slate-950">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-950/15 text-slate-950">
                  <Flame className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <dt className="font-mono text-xs font-extrabold text-slate-950">Best Streak</dt>
                  <dd className="font-mono text-sm font-black text-slate-950 tabular-nums">
                    {gamification.streak ?? 0} · Best {totalGameHighScores}
                  </dd>
                </div>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-white/15 bg-slate-900/85 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs sm:text-sm font-bold text-slate-100">
              {controls.lockedAbilityTier !== 'auto'
                ? `Level set by teacher: ${ABILITY_TIER_META[preferredTier].label}`
                : 'Choose your question level:'}
            </p>

            {controls.allowAbilityTierSwitch && controls.lockedAbilityTier === 'auto' ? (
              <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2">
                {(['foundation', 'core', 'stretch'] as const).map((tier) => {
                  const meta = ABILITY_TIER_META[tier];
                  const active = preferredTier === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => dataService.setPupilAbilityTier(student.code, tier)}
                      className={`min-h-[48px] rounded-xl border border-b-4 px-3.5 text-xs font-extrabold transition-all duration-150 whitespace-nowrap active:border-b-0 active:translate-y-[3px] ${
                        active
                          ? tier === 'foundation'
                            ? 'border-emerald-300 border-b-emerald-700 bg-strand-programming text-white'
                            : tier === 'stretch'
                              ? 'border-amber-300 border-b-amber-700 bg-amber-500 text-slate-950'
                              : 'border-blue-300 border-b-blue-800 bg-strand-systems text-white'
                          : 'border-white/20 border-b-slate-800 bg-white/10 text-slate-100 hover:bg-white/20'
                      }`}
                    >
                      {meta.shortLabel}
                    </button>
                  );
                })}
              </div>
            ) : (
              <span className="pointer-events-none select-none inline-flex items-center gap-1.5 text-xs font-extrabold text-blue-200">
                <Lock className="h-3.5 w-3.5" />
                {ABILITY_TIER_META[preferredTier].label}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Clean 6-Game Arcade Grid — All 6 Always Visible, Unlocking One by One */}
      {progressiveLockEnabled && !isTeacherPreview && (
        <div className="liquid-glass rounded-2xl border border-strand-systems/25 dark:border-blue-400/25 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5 min-w-0">
            <p className="font-display text-sm font-extrabold text-ink-primary dark:text-slate-100">
              Unlock Games One by One as You Practise!
            </p>
            <p className="text-xs font-medium text-ink-secondary dark:text-slate-300">
              Your first <strong>2 games</strong> are ready to play now. Answer lesson quiz questions and complete lessons to unlock games <strong>3, 4, 5, and 6</strong>!
            </p>
          </div>
          <dl className="pointer-events-none select-none flex items-center gap-2 rounded-xl border border-strand-systems/25 bg-white/80 dark:bg-slate-900/80 px-3 py-1.5 shrink-0">
            <dt className="font-mono text-xs font-bold text-ink-secondary dark:text-slate-300">
              Practice
            </dt>
            <dd className="font-mono text-sm font-black text-strand-systems dark:text-blue-300 tabular-nums">
              {practicePoints} pts
            </dd>
          </dl>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {(() => {
          const firstLockedIdx = games.findIndex((_, idx) => {
            const threshold = ARCADE_UNLOCK_THRESHOLDS[idx] ?? 0;
            return progressiveLockEnabled && !isTeacherPreview && practicePoints < threshold;
          });

          return games.map((g, idx) => {
            const threshold = ARCADE_UNLOCK_THRESHOLDS[idx] ?? 0;
            const isLockedByPractice =
              progressiveLockEnabled && !isTeacherPreview && practicePoints < threshold;
            const isNextToUnlock = isLockedByPractice && idx === firstLockedIdx;
            const remainingPts = Math.max(0, threshold - practicePoints);
            const pct = threshold > 0 ? Math.min(100, Math.round((practicePoints / threshold) * 100)) : 100;

            return (
              <article
                key={g.id}
                className={`${g.houseCard} group overflow-hidden flex flex-col justify-between rounded-2xl bg-white dark:bg-slate-900 transition-all duration-200 ${
                  isLockedByPractice
                    ? 'opacity-90'
                    : 'hover:-translate-y-0.5 hover:shadow-xl'
                }`}
              >
                {/* 16:9 Flagship Cover Art Stage */}
                <div className="relative aspect-video overflow-hidden bg-slate-950">
                  {failedArtIds[g.id] ? (
                    <ArcadeCardFallbackSvg gameId={g.id} title={g.title} />
                  ) : (
                    <img
                      src={g.coverArt}
                      alt={g.title}
                      loading="lazy"
                      decoding="async"
                      onError={() =>
                        setFailedArtIds((prev) => ({ ...prev, [g.id]: true }))
                      }
                      className={`h-full w-full object-cover transition-transform duration-500 ${
                        isLockedByPractice
                          ? 'grayscale-[60%] brightness-50 blur-[1px]'
                          : 'group-hover:scale-105'
                      }`}
                    />
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/45 to-slate-950/15" />

                  {/* Top Overlay Row: Strand Colour Badge + Best Score / Lock */}
                  <div className="pointer-events-none select-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-extrabold shadow-sm ${
                        isNextToUnlock
                          ? 'border-amber-300 bg-amber-500 text-slate-950'
                          : isLockedByPractice
                            ? 'border-white/25 bg-slate-900/90 text-slate-200'
                            : g.strandBadgeClass
                      }`}
                    >
                      {isNextToUnlock
                        ? `Next to Unlock · #${idx + 1}`
                        : isLockedByPractice
                          ? `Locked · #${idx + 1}`
                          : g.skillBadge}
                    </span>

                    <dl className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/85 px-2.5 py-0.5 font-mono text-xs font-extrabold text-white tabular-nums">
                      {isLockedByPractice ? (
                        <>
                          <dt className="sr-only">Status</dt>
                          <dd className="inline-flex items-center gap-1 text-amber-300">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            <span>{pct}%</span>
                          </dd>
                        </>
                      ) : (
                        <>
                          <dt className="sr-only">Best Score</dt>
                          <dd className="inline-flex items-center gap-1">
                            <Trophy className="h-3 w-3 text-amber-300" aria-hidden="true" />
                            <span>{g.bestScore}</span>
                          </dd>
                        </>
                      )}
                    </dl>
                  </div>

                  {/* Bottom Overlay Row: Title, Tagline & Mascot */}
                  <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2.5 text-white">
                    <div className="min-w-0">
                      <h3 className="font-display text-base sm:text-lg font-black leading-tight text-white">
                        {g.title}
                      </h3>
                      <p className="mt-0.5 text-xs font-medium text-slate-200 line-clamp-2">
                        {g.tagline}
                      </p>
                    </div>
                    <div className="shrink-0">
                      <MascotAvatar
                        characterId={GAME_MASCOT_MAP[g.id]}
                        size="sm"
                        mood={isLockedByPractice ? 'thinking' : 'idle'}
                        ariaLabel={`${g.title} mascot`}
                      />
                    </div>
                  </div>
                </div>

                {/* Card Footer: Locked Mastery Bar OR Unlocked Difficulty/XP + Symmetric Play Button */}
                {isLockedByPractice ? (
                  <div className="p-4 space-y-2.5 border-t border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/90">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                      <span>Mastery Unlock Progress</span>
                      <span className="font-mono font-extrabold text-strand-systems dark:text-blue-300 tabular-nums">
                        {practicePoints}/{threshold} pts
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${g.title} unlock progress`}
                      className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                    >
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-strand-systems via-strand-programming to-amber-500 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {remainingPts} pts left
                      </span>
                      <button
                        type="button"
                        onClick={() => onGoToLessonStep('checkin')}
                        className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-b-4 border-strand-systems/40 border-b-strand-systems bg-white dark:bg-slate-800 px-4 text-xs font-extrabold text-strand-systems dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-slate-700 active:border-b-0 active:translate-y-[3px] transition-all duration-150 whitespace-nowrap"
                      >
                        <span>Practise More</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 space-y-3 border-t border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="pointer-events-none select-none inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-700 dark:text-slate-200">
                        {g.difficultyLabel}
                      </span>
                      <span className="pointer-events-none select-none inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 font-mono text-xs font-extrabold text-slate-950">
                        <Zap className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{g.xpRewardLabel}</span>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openGame(g.id)}
                      className={`aaa-bevel-btn ${g.btnClass} w-full min-h-[48px] px-4 text-sm font-extrabold flex items-center justify-center gap-2 whitespace-nowrap border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150`}
                    >
                      <Play className="h-4 w-4 fill-current shrink-0" />
                      <span>Play {g.title.split(' ')[0]}</span>
                    </button>
                  </div>
                )}
              </article>
            );
          });
        })()}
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
                Loading game…
              </div>
            }
          >
            {localActiveGame === 'bugbuster' && (
              <BugBusterDefenseGame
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
            {localActiveGame === 'packet-dash' && (
              <PacketDashGame
                student={student}
                bestScore={gamification.gameHighScores.packetDash ?? 0}
                mainTotalScore={mainTotalScore}
                onBack={() => setLocalActiveGame(null)}
              />
            )}
            {localActiveGame === 'pixel-racer' && (
              <PixelForgeRacerGame
                student={student}
                bestScore={gamification.gameHighScores.pixelRacer ?? 0}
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
