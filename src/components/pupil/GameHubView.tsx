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
import { useMemo, useState } from 'react';
import { dataService } from '../../services/dataService';
import type {
  AbilityTier,
  Lesson,
  PupilGamificationState,
  Student,
  Unit,
} from '../../types/afl';
import { GAME_WORLD_CROPS } from '../../utils/aaaGameAssets';
import {
  ABILITY_TIER_META,
  buildCurriculumQuestionsForLesson,
} from '../../utils/magicalBirds';
import { BugBusterDefenseGame } from './games/BugBusterDefenseGame';
import {
  AlgorithmMazeRunnerGame,
  BinaryBlitzGame,
  PhishOrSafeGame,
} from './games/ExtraComputingGames';
import { GameChildWindow, type GameWindowAccent } from './games/GameChildWindow';
import { SkyDashGame } from './games/SkyDashGame';
import { TreasureHuntGame } from './games/TreasureHuntGame';
import { VaultHeistGame } from './games/VaultHeistGame';

export type ActiveGameId =
  | null
  | 'treasure'
  | 'skydash'
  | 'bugbuster'
  | 'vault'
  | 'maze-runner'
  | 'phish-guard'
  | 'binary-blitz';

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
  const [localActiveGame, setLocalActiveGame] = useState<ActiveGameId>(null);
  const [previewBypass, setPreviewBypass] = useState(false);

  const openGame = (gameId: Exclude<ActiveGameId, null>) => {
    if (onLaunchGame) {
      onLaunchGame(gameId);
    } else {
      setLocalActiveGame(gameId);
    }
  };

  const controls = useMemo(
    () => dataService.getEffectiveControlsForClass(student.className),
    [student.className]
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
    (gamification.gameHighScores.mazeRunner ?? 0) +
    (gamification.gameHighScores.phishGuard ?? 0) +
    (gamification.gameHighScores.binaryBlitz ?? 0);

  const games: Array<{
    id: Exclude<ActiveGameId, null>;
    title: string;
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
      tagline: 'Starts Easy on Sunny Shore and climbs to the Golden Temple — dig clues & chests!',
      accent: 'yellow',
      houseCard: 'house-card-yellow',
      btnClass: 'aaa-btn-gold',
      rewardLabel: '+65 Coins & Egg Pieces',
      bestScore: gamification.gameHighScores.treasureHunt,
      worldArt: GAME_WORLD_CROPS.treasureHunt,
    },
    {
      id: 'skydash',
      title: 'Sky Dash Cloud Track',
      tagline: 'Starts calm and speeds up from Easy to Expert — dodge double Storm Crystals!',
      accent: 'blue',
      houseCard: 'house-card-blue',
      btnClass: 'aaa-btn-blue',
      rewardLabel: 'Coins & Sapphire Gems',
      bestScore: gamification.gameHighScores.skyDash,
      worldArt: GAME_WORLD_CROPS.skyDash,
    },
    {
      id: 'bugbuster',
      title: 'Bug Buster Defence',
      tagline: 'Green, Yellow, Blue & Crimson Boss Flies resist your laser beams as waves get harder!',
      accent: 'green',
      houseCard: 'house-card-green',
      btnClass: 'aaa-btn-green',
      rewardLabel: '+8–30 Coins per Fly',
      bestScore: gamification.gameHighScores.bugBuster,
      worldArt: GAME_WORLD_CROPS.bugBuster,
    },
    {
      id: 'vault',
      title: 'Royal Vault Heist',
      tagline: 'Starts with 3-number locks and climbs to tougher 4-number Master Vaults!',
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
      tagline: 'Program your Qatar Oasis Rover using sequences & REPEAT loops to collect Data Crystals!',
      accent: 'blue',
      houseCard: 'house-card-blue',
      btnClass: 'aaa-btn-blue',
      rewardLabel: '+25–55 Coins & 1 Gem',
      bestScore: gamification.gameHighScores.mazeRunner ?? 0,
      worldArt: {
        ...GAME_WORLD_CROPS.skyDash,
        image: `data:image/svg+xml;utf8,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1E3A8A"/><stop offset="55%" stop-color="#2554D4"/><stop offset="100%" stop-color="#0F8B6D"/></linearGradient></defs><rect width="640" height="360" fill="url(#g)"/><g stroke="#ffffff" stroke-opacity="0.16" stroke-width="2"><path d="M80 40V320M160 40V320M240 40V320M320 40V320M400 40V320M480 40V320M560 40V320M80 40H560M80 110H560M80 180H560M80 250H560M80 320H560"/></g><path d="M120 285H280V145H440V75H520" fill="none" stroke="#FBBF24" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="16 12"/><rect x="92" y="257" width="56" height="56" rx="14" fill="#FFFFFF"/><text x="120" y="294" text-anchor="middle" font-family="monospace" font-size="28" font-weight="900" fill="#2554D4">E</text><polygon points="280,126 296,145 280,164 264,145" fill="#FDE047"/><polygon points="440,126 456,145 440,164 424,145" fill="#34D399"/><circle cx="520" cy="75" r="24" fill="#0F8B6D" stroke="#FFFFFF" stroke-width="5"/><text x="520" y="83" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="900" fill="#FFFFFF">GO</text></svg>`
        )}`,
      },
    },
    {
      id: 'phish-guard',
      title: 'Phish or Safe? Cyber Blitz',
      tagline: '45-second rapid-fire e-safety challenge — spot phishing scams and protect your login!',
      accent: 'red',
      houseCard: 'house-card-red',
      btnClass: 'aaa-btn-red',
      rewardLabel: '+15–40 Coins & Cyber Gem',
      bestScore: gamification.gameHighScores.phishGuard ?? 0,
      worldArt: {
        ...GAME_WORLD_CROPS.vaultHeist,
        image: `data:image/svg+xml;utf8,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#7F1D1D"/><stop offset="55%" stop-color="#E04E32"/><stop offset="100%" stop-color="#D98A16"/></linearGradient></defs><rect width="640" height="360" fill="url(#g)"/><circle cx="320" cy="160" r="120" fill="#FFFFFF" fill-opacity="0.08"/><path d="M320 56L412 94V174C412 232 372 276 320 298C268 276 228 232 228 174V94L320 56Z" fill="#111827" fill-opacity="0.72" stroke="#FEF08A" stroke-width="6"/><path d="M286 172L310 196L358 140" fill="none" stroke="#34D399" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><rect x="70" y="76" width="128" height="44" rx="12" fill="#FFFFFF" fill-opacity="0.16"/><rect x="442" y="216" width="128" height="44" rx="12" fill="#FFFFFF" fill-opacity="0.16"/><text x="134" y="104" text-anchor="middle" font-family="monospace" font-size="18" font-weight="800" fill="#FEF08A">HTTPS ✓</text><text x="506" y="244" text-anchor="middle" font-family="monospace" font-size="16" font-weight="800" fill="#FFFFFF">PHISH !</text></svg>`
        )}`,
      },
    },
    {
      id: 'binary-blitz',
      title: 'Binary Blitz',
      tagline: 'Flip live 1 and 0 bit switches to match target decimal numbers before the 60s timer runs out!',
      accent: 'green',
      houseCard: 'house-card-green',
      btnClass: 'aaa-btn-green',
      rewardLabel: '+10 Coins per Binary Solve',
      bestScore: gamification.gameHighScores.binaryBlitz ?? 0,
      worldArt: {
        ...GAME_WORLD_CROPS.bugBuster,
        image: `data:image/svg+xml;utf8,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#064E3B"/><stop offset="55%" stop-color="#0F8B6D"/><stop offset="100%" stop-color="#2554D4"/></linearGradient></defs><rect width="640" height="360" fill="url(#g)"/><g font-family="monospace" font-weight="900" text-anchor="middle"><rect x="64" y="96" width="108" height="128" rx="18" fill="#10B981" stroke="#FFFFFF" stroke-width="4"/><text x="118" y="128" font-size="18" fill="#ECFDF5">+8</text><text x="118" y="190" font-size="54" fill="#FFFFFF">1</text><rect x="196" y="96" width="108" height="128" rx="18" fill="#0F172A" fill-opacity="0.5" stroke="#94A3B8" stroke-width="3"/><text x="250" y="128" font-size="18" fill="#CBD5E1">+4</text><text x="250" y="190" font-size="54" fill="#CBD5E1">0</text><rect x="328" y="96" width="108" height="128" rx="18" fill="#10B981" stroke="#FFFFFF" stroke-width="4"/><text x="382" y="128" font-size="18" fill="#ECFDF5">+2</text><text x="382" y="190" font-size="54" fill="#FFFFFF">1</text><rect x="460" y="96" width="108" height="128" rx="18" fill="#10B981" stroke="#FFFFFF" stroke-width="4"/><text x="514" y="128" font-size="18" fill="#ECFDF5">+1</text><text x="514" y="190" font-size="54" fill="#FFFFFF">1</text></g><text x="320" y="270" text-anchor="middle" font-family="monospace" font-size="24" font-weight="900" fill="#FEF08A">1011₂ = 11₁₀</text></svg>`
        )}`,
      },
    },
  ];

  const activeLocalGameMeta = games.find((g) => g.id === localActiveGame) ?? null;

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
                Finish Lesson {lesson?.lessonNumber ?? 1} to Unlock All {games.length} Games!
              </h2>
              <p className="text-sm font-medium text-[#475467] max-w-2xl">
                Complete the 3 quick steps in <strong>{lesson?.title ?? 'today’s lesson'}</strong> first. Every step gives you Coins &amp; XP — and as soon as all 3 are ticked, all {games.length} Computing arcade worlds burst open!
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
              className="aaa-bevel-btn aaa-btn-green px-7 py-3 text-sm sm:text-base"
            >
              <span>Jump to Next Lesson Step: {nextStep.cta}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>

        {/* Balanced Preview Teaser Strip of All 7 Locked Worlds (Featured + 3x2, Zero Orphans) */}
        <section className="grid grid-cols-2 sm:grid-cols-6 gap-3.5 opacity-85">
          {games.map((g, idx) => (
            <div
              key={g.id}
              className={`${g.houseCard} relative overflow-hidden bg-slate-900 ${
                idx === 0 ? 'col-span-2 sm:col-span-6' : 'col-span-1 sm:col-span-2'
              }`}
            >
              <div className={`relative overflow-hidden ${idx === 0 ? 'h-32 sm:h-36' : 'h-32'}`}>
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
  // UNLOCKED DEDICATED GAME HUB WITH DIFFERENTIATION & NON-REPEATING COUNTER
  // =========================================================================
  return (
    <div className="space-y-6">
      {/* Unlocked Celebration & Kid-Friendly Challenge Level Selector */}
      <section className="house-card-green bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 rounded-lg bg-[#0F8B6D]/12 px-3 py-1 text-xs font-extrabold text-[#065F46]">
              <Sparkles className="h-4 w-4" />
              <span>Ready to Play · All {games.length} Arcade Worlds Open!</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111827]">
              KS2 Computing Adventure Games
            </h2>
            <p className="text-sm font-medium text-[#475467]">
              Practise what you learnt in{' '}
              <strong>{lesson?.title ?? 'your Computing unit'}</strong> while winning Coins, Gems, and egg cracks!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-extrabold">
            <span className="inline-flex items-center gap-1 rounded-xl border-2 border-[#2554D4] bg-blue-50 px-3 py-1.5 text-[#1E3A8A]">
              <Star className="h-4 w-4 text-[#2554D4] fill-[#2554D4]" />
              Main Score: {mainTotalScore} (Lv {rankLevel} · {rankTitle})
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl border-2 border-[#0F8B6D] bg-[#D1FAE5] px-3 py-1.5 text-[#065F46]">
              <Trophy className="h-4 w-4 text-[#0F8B6D]" />
              Games Best: {totalGameHighScores}
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl border-2 border-[#D98A16] bg-[#FEF3C7] px-3 py-1.5 text-[#92400E]">
              <Coins className="h-4 w-4 text-[#D98A16]" />
              {gamification.coins} Coins
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl border-2 border-sky-400 bg-sky-50 px-3 py-1.5 text-sky-900">
              <Gem className="h-4 w-4 text-sky-600" />
              {gamification.gems} Gems
            </span>
          </div>
        </div>

        {/* Friendly Challenge Level Picker */}
        <div className="rounded-2xl border-2 border-[#111827]/12 bg-[#F7F6F2] p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold text-[#111827]">
              {controls.lockedAbilityTier !== 'auto'
                ? `Your Teacher Set Today’s Level: ${ABILITY_TIER_META[preferredTier].label}`
                : 'Pick Your Question Level'}
            </p>
            <p className="text-[11px] font-medium text-[#475467]">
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
                    className={`tap-bouncy rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition-all ${
                      active
                        ? tier === 'foundation'
                          ? 'border-[#0F8B6D] bg-[#0F8B6D] text-white'
                          : tier === 'stretch'
                            ? 'border-[#D98A16] bg-[#D98A16] text-white'
                            : 'border-[#2554D4] bg-[#2554D4] text-white'
                        : 'border-[#111827]/15 bg-white text-[#111827] hover:border-[#2554D4]'
                    }`}
                  >
                    {meta.shortLabel}
                    {meta.coinBonus > 0 ? ` (+${meta.coinBonus}c)` : ''}
                  </button>
                );
              })}
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#2554D4]/30 bg-white px-3 py-1.5 text-xs font-extrabold text-[#2554D4]">
              <Lock className="h-3.5 w-3.5" />
              {ABILITY_TIER_META[preferredTier].label} Level
            </span>
          )}
        </div>
      </section>

      {/* Balanced 7-World Grid (Featured Hero Banner + Symmetrical 3x2 Arcade Grid, Zero Orphan Cards) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-5">
        {games.map((g, idx) => (
          <div
            key={g.id}
            className={`${g.houseCard} group overflow-hidden bg-white flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1 ${
              idx === 0 ? 'md:col-span-2 lg:col-span-6' : 'lg:col-span-2'
            }`}
          >
            <div className={`relative overflow-hidden ${idx === 0 ? 'h-48 sm:h-52' : 'h-44 sm:h-48'}`}>
              <img
                src={g.worldArt.image}
                alt={g.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />

              <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-xl border border-amber-300/70 bg-slate-950/80 px-2.5 py-1 font-mono text-[11px] font-extrabold text-amber-200 backdrop-blur-md">
                  <Coins className="h-3.5 w-3.5 text-amber-400" />
                  {g.rewardLabel}
                </span>
                <span className="inline-flex items-center gap-1 rounded-xl border border-white/30 bg-slate-950/80 px-2.5 py-1 font-mono text-[11px] font-extrabold text-white backdrop-blur-md">
                  <Trophy className="h-3.5 w-3.5 text-amber-300" />
                  Best {g.bestScore}
                </span>
              </div>

              <div className="absolute bottom-3 left-4 right-4 text-white">
                <h3 className={`font-display font-extrabold drop-shadow ${idx === 0 ? 'text-2xl' : 'text-lg'}`}>
                  {g.title}
                </h3>
                <p className="text-xs font-semibold text-slate-200 line-clamp-2">{g.tagline}</p>
              </div>
            </div>

            <div className="p-3.5 bg-white flex items-center justify-between gap-2.5">
              <div className="min-w-0 space-y-0.5">
                <span className="block text-xs font-extrabold text-[#111827] truncate">
                  {idx === 0 ? 'Featured Quest · Easy → Expert' : 'Interactive KS2 Arcade'}
                </span>
                <span className="block text-[11px] font-semibold text-[#475467]">
                  Best: {g.bestScore} pts
                </span>
              </div>
              <button
                type="button"
                onClick={() => openGame(g.id)}
                className={`aaa-bevel-btn ${g.btnClass} px-4 py-2 text-xs shrink-0`}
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
            <AlgorithmMazeRunnerGame student={student} onBack={() => setLocalActiveGame(null)} />
          )}
          {localActiveGame === 'phish-guard' && (
            <PhishOrSafeGame student={student} onBack={() => setLocalActiveGame(null)} />
          )}
          {localActiveGame === 'binary-blitz' && (
            <BinaryBlitzGame student={student} onBack={() => setLocalActiveGame(null)} />
          )}
        </GameChildWindow>
      )}
    </div>
  );
}
