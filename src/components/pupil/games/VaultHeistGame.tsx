import {
  ArrowLeft,
  Coins,
  Gem,
  KeyRound,
  Lock,
  LockOpen,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import { useState } from 'react';
import { dataService } from '../../../services/dataService';
import type { AbilityTier, PupilGamificationState, Student } from '../../../types/afl';
import {
  GAME_WORLD_CROPS,
  TREASURE_CHEST_OPEN_ART,
  VAULT_HEIST_ARENA_BG,
} from '../../../utils/aaaGameAssets';
import {
  ABILITY_TIER_META,
  pickNextUnseenQuestion,
  type QuickCurriculumQuestion,
} from '../../../utils/magicalBirds';
import { magicSoundFx } from '../../../utils/magicSoundFx';
import { CelebrationBurst } from '../../shared/MotionPrimitives';
import { CinematicVfxCanvas } from '../CinematicVfxCanvas';

interface VaultDoor {
  id: number;
  label: string;
  reward: 'gold' | 'gems' | 'alarm';
  opened: boolean;
}

function getVaultLevelInfo(level: number): {
  label: string;
  pinLength: number;
  alarmCount: number;
  scoreBonus: number;
  coinReward: number;
  gemReward: number;
  tier: AbilityTier;
  badgeClass: string;
} {
  if (level <= 1) {
    return {
      label: 'Level 1 · Easy',
      pinLength: 3,
      alarmCount: 1,
      scoreBonus: 100,
      coinReward: 70,
      gemReward: 6,
      tier: 'foundation',
      badgeClass: 'border-emerald-300 bg-emerald-500/20 text-emerald-200',
    };
  }
  if (level === 2) {
    return {
      label: 'Level 2 · Medium',
      pinLength: 3,
      alarmCount: 2,
      scoreBonus: 150,
      coinReward: 95,
      gemReward: 8,
      tier: 'core',
      badgeClass: 'border-amber-300 bg-amber-500/20 text-amber-200',
    };
  }
  if (level === 3) {
    return {
      label: 'Level 3 · Hard',
      pinLength: 4,
      alarmCount: 2,
      scoreBonus: 220,
      coinReward: 120,
      gemReward: 10,
      tier: 'core',
      badgeClass: 'border-sky-300 bg-sky-500/20 text-sky-200',
    };
  }
  return {
    label: `Level ${level} · Expert`,
    pinLength: 4,
    alarmCount: 3,
    scoreBonus: 300,
    coinReward: 150,
    gemReward: 12,
    tier: 'stretch',
    badgeClass: 'border-rose-400 bg-rose-500/25 text-rose-100',
  };
}

const VAULT_DOOR_NAMES = [
  'Alpha Vault',
  'Royal Vault',
  'Omega Vault',
  'Crown Vault',
  'Titan Vault',
];

function createVaultDoors(alarmCount: number): VaultDoor[] {
  const rewards: Array<'gold' | 'gems' | 'alarm'> = ['gold', 'gems'];
  for (let a = 0; a < alarmCount; a++) rewards.push('alarm');
  for (let i = rewards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rewards[i], rewards[j]] = [rewards[j], rewards[i]];
  }
  return rewards.map((reward, idx) => ({
    id: idx,
    label: VAULT_DOOR_NAMES[idx] ?? `Vault ${idx + 1}`,
    reward,
    opened: false,
  }));
}

function createSecretCode(length: number): string[] {
  return Array.from({ length }, () => String(Math.floor(1 + Math.random() * 9)));
}

/**
 * Bespoke Illustrated Brushed-Steel & Gold Circular Combination Vault Wheel (zero plain boxes!)
 */
function VaultDoorEmblem({
  state,
  label,
}: {
  state: 'locked' | 'gold' | 'gems' | 'alarm';
  label: string;
}) {
  if (state === 'gold') {
    return (
      <div className="flex flex-col items-center gap-2">
        <div className="relative h-24 w-24 rounded-full overflow-hidden border-[3px] border-amber-300 shadow-[0_0_28px_rgba(250,204,21,0.8)]">
          <img
            src={TREASURE_CHEST_OPEN_ART}
            alt="Gold Vault Hoard"
            className="h-full w-full object-cover scale-110"
          />
        </div>
        <span className="rounded-lg bg-amber-400 px-2.5 py-0.5 font-mono text-xs font-extrabold text-slate-950">
          +70 Coins!
        </span>
      </div>
    );
  }

  if (state === 'gems') {
    return (
      <div className="flex flex-col items-center gap-2">
        <svg viewBox="0 0 100 100" className="h-24 w-24 drop-shadow-[0_0_20px_rgba(56,189,248,0.9)]">
          <defs>
            <radialGradient id="vhGemGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="55%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#1E3A8A" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="44" fill="#0F172A" stroke="#38BDF8" strokeWidth="4" />
          <polygon points="50,14 80,42 50,86 20,42" fill="url(#vhGemGlow)" stroke="#FFFFFF" strokeWidth="2.5" />
          <polygon points="50,14 66,42 50,52 34,42" fill="#FFFFFF" opacity="0.45" />
        </svg>
        <span className="rounded-lg bg-sky-400 px-2.5 py-0.5 font-mono text-xs font-extrabold text-slate-950">
          +6 Gems!
        </span>
      </div>
    );
  }

  if (state === 'alarm') {
    return (
      <div className="flex flex-col items-center gap-2">
        <svg viewBox="0 0 100 100" className="h-24 w-24 drop-shadow-[0_0_22px_rgba(224,78,50,0.95)]">
          <circle cx="50" cy="50" r="44" fill="#450A0A" stroke="#E04E32" strokeWidth="4" />
          <line x1="16" y1="24" x2="84" y2="76" stroke="#FF7A59" strokeWidth="5" strokeLinecap="round" />
          <line x1="84" y1="24" x2="16" y2="76" stroke="#FF7A59" strokeWidth="5" strokeLinecap="round" />
          <circle cx="50" cy="50" r="14" fill="#E04E32" stroke="#FDE68A" strokeWidth="3" />
        </svg>
        <span className="rounded-lg bg-[#E04E32] px-2.5 py-0.5 font-mono text-xs font-extrabold text-white">
          Laser Tripwire!
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <svg viewBox="0 0 100 100" className="h-24 w-24 drop-shadow-[0_6px_16px_rgba(0,0,0,0.65)] group-hover:rotate-12 transition-transform duration-300">
        <defs>
          <radialGradient id="vhSteel" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#E2E8F0" />
            <stop offset="50%" stopColor="#64748B" />
            <stop offset="100%" stopColor="#1E293B" />
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="45" fill="url(#vhSteel)" stroke="#D98A16" strokeWidth="5" />
        <circle cx="50" cy="50" r="34" fill="#0F172A" stroke="#38BDF8" strokeWidth="2" strokeDasharray="6 4" />
        {/* Spokes of combination wheel */}
        <line x1="50" y1="22" x2="50" y2="78" stroke="#F59E0B" strokeWidth="5" strokeLinecap="round" />
        <line x1="22" y1="50" x2="78" y2="50" stroke="#F59E0B" strokeWidth="5" strokeLinecap="round" />
        <circle cx="50" cy="50" r="12" fill="#D98A16" stroke="#FEF3C7" strokeWidth="3" />
        <circle cx="50" cy="50" r="4" fill="#0F172A" />
      </svg>
      <span className="font-display text-xs font-extrabold text-amber-200 tracking-wide">
        {label}
      </span>
    </div>
  );
}

interface VaultHeistGameProps {
  student: Student;
  gamification: PupilGamificationState;
  questions: QuickCurriculumQuestion[];
  mainTotalScore?: number;
  onBack: () => void;
}

export function VaultHeistGame({
  student,
  gamification,
  questions,
  mainTotalScore = 0,
  onBack,
}: VaultHeistGameProps) {
  const [heistLevel, setHeistLevel] = useState(1);
  const levelInfo = getVaultLevelInfo(heistLevel);

  const [stage, setStage] = useState<'quiz' | 'keypad' | 'doors' | 'summary'>('quiz');
  const [secretCode, setSecretCode] = useState<string[]>(() => createSecretCode(3));
  const [unlockedDigits, setUnlockedDigits] = useState<number>(0);
  const [enteredCode, setEnteredCode] = useState<string[]>([]);
  const [keypadError, setKeypadError] = useState('');
  const [doors, setDoors] = useState<VaultDoor[]>(() => createVaultDoors(1));
  const [heistScore, setHeistScore] = useState(0);
  const [heistCoins, setHeistCoins] = useState(0);
  const [heistGems, setHeistGems] = useState(0);
  const [vaultsCracked, setVaultsCracked] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [confetti, setConfetti] = useState(0);
  const [vfxBurst, setVfxBurst] = useState(0);

  const [currentQ, setCurrentQ] = useState<QuickCurriculumQuestion>(
    () =>
      pickNextUnseenQuestion(questions, gamification.seenQuestionIds ?? [], 'foundation').question
  );
  const [picked, setPicked] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);

  const bestScore = Math.max(gamification.gameHighScores.vaultHeist, heistScore);

  const handleAnswer = (optIdx: number) => {
    if (picked !== null || !currentQ) return;
    setPicked(optIdx);
    if (optIdx === currentQ.correctIndex) {
      const res = dataService.recordGamifiedCorrectAnswer(student.code, {
        bonusCoins: 10,
        crackEgg: true,
        questionId: currentQ.id,
        difficulty: currentQ.difficulty,
        label: 'Vault Heist Security Digit Cracked',
      });
      magicSoundFx.playSpellMatch(unlockedDigits + 1);
      setVfxBurst((b) => b + 1);
      const nextCount = unlockedDigits + 1;
      setUnlockedDigits(nextCount);
      setHeistCoins((c) => c + res.coinsAwarded);
      setHeistScore((s) => s + 25);
      setFeedback(
        `Security Number #${nextCount} decoded: "${secretCode[nextCount - 1]}" (+25 Score, +${res.coinsAwarded} Coins & Egg Cracked!)`
      );
    } else {
      dataService.recordGamifiedWrongAnswer(student.code, currentQ.id);
      magicSoundFx.playGentleMiss();
      setFeedback('The lock stayed shut — read the clue and try the next question!');
    }
  };

  const handleContinueAfterQ = () => {
    const latestSeen = dataService.getPupilGamification(student.code).seenQuestionIds ?? [];
    const next = pickNextUnseenQuestion(questions, latestSeen, levelInfo.tier, currentQ.id);
    setCurrentQ(next.question);
    setPicked(null);
    setShowHint(false);
    setFeedback('');
    if (unlockedDigits >= secretCode.length) {
      setEnteredCode([]);
      setKeypadError('');
      setStage('keypad');
    }
  };

  const handleDigitTap = (digit: string) => {
    if (enteredCode.length >= secretCode.length) return;
    const next = [...enteredCode, digit];
    setEnteredCode(next);
    setKeypadError('');

    if (next.length === secretCode.length) {
      if (next.join('') === secretCode.join('')) {
        magicSoundFx.playVictoryFanfare();
        setConfetti((c) => c + 1);
        setVfxBurst((b) => b + 1);
        setDoors(createVaultDoors(levelInfo.alarmCount));
        setStage('doors');
      } else {
        magicSoundFx.playGentleMiss();
        setKeypadError(`PIN mismatch! Look at your ${secretCode.length} decoded numbers above (${secretCode.join(' - ')}).`);
        setEnteredCode([]);
      }
    }
  };

  const handleOpenDoor = (doorId: number) => {
    const target = doors.find((d) => d.id === doorId);
    if (!target || target.opened) return;

    const nextDoors = doors.map((d) => (d.id === doorId ? { ...d, opened: true } : d));
    setDoors(nextDoors);

    if (target.reward === 'gold') {
      const nextScore = heistScore + levelInfo.scoreBonus;
      setHeistScore(nextScore);
      setHeistCoins((c) => c + levelInfo.coinReward);
      setVaultsCracked((v) => v + 1);
      setConfetti((c) => c + 1);
      setVfxBurst((b) => b + 1);
      magicSoundFx.playVictoryFanfare();
      dataService.recordMiniGameReward(student.code, 'vaultHeist', nextScore, levelInfo.coinReward, 0);
      setFeedback(`JACKPOT! You unlocked the Royal Gold Hoard (+${levelInfo.scoreBonus} Score & +${levelInfo.coinReward} Coins)!`);
    } else if (target.reward === 'gems') {
      const nextScore = heistScore + levelInfo.scoreBonus;
      setHeistScore(nextScore);
      setHeistGems((g) => g + levelInfo.gemReward);
      setVaultsCracked((v) => v + 1);
      setConfetti((c) => c + 1);
      setVfxBurst((b) => b + 1);
      magicSoundFx.playVictoryFanfare();
      dataService.recordMiniGameReward(student.code, 'vaultHeist', nextScore, 0, levelInfo.gemReward);
      setFeedback(`SAPPHIRE CACHE! +${levelInfo.scoreBonus} Score & +${levelInfo.gemReward} Crystal Gems!`);
    } else {
      magicSoundFx.playGentleMiss();
      setFeedback('Oops — you hit a red laser! Bank your score or step up to the next Vault Level!');
      setStage('summary');
      return;
    }

    const remainingTreasure = nextDoors.filter((d) => !d.opened && d.reward !== 'alarm').length;
    if (remainingTreasure === 0) {
      setStage('summary');
    }
  };

  const startNextHeist = () => {
    const nextLvl = heistLevel + 1;
    const nextInfo = getVaultLevelInfo(nextLvl);
    setHeistLevel(nextLvl);
    setSecretCode(createSecretCode(nextInfo.pinLength));
    setUnlockedDigits(0);
    setEnteredCode([]);
    setKeypadError('');
    setDoors(createVaultDoors(nextInfo.alarmCount));
    const latestSeen = dataService.getPupilGamification(student.code).seenQuestionIds ?? [];
    setCurrentQ(pickNextUnseenQuestion(questions, latestSeen, nextInfo.tier, currentQ.id).question);
    setPicked(null);
    setFeedback('');
    setStage('quiz');
  };

  return (
    <div className="space-y-5 relative">
      <CelebrationBurst triggerKey={confetti} />

      {/* Top Vault Heist HUD */}
      <section className="house-card-red relative overflow-hidden">
        <img
          src={GAME_WORLD_CROPS.vaultHeist.image}
          alt={GAME_WORLD_CROPS.vaultHeist.title}
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-950/75 to-slate-950/65" />
        <div className="relative z-10 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="aaa-bevel-btn aaa-btn-red px-3.5 py-2 text-xs"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Game Hub</span>
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-white">
                  Royal Vault Heist
                </h2>
                <span
                  className={`rounded-lg border px-2.5 py-0.5 font-mono text-[11px] font-extrabold ${levelInfo.badgeClass}`}
                >
                  {levelInfo.label}
                </span>
              </div>
              <p className="text-xs font-semibold text-rose-200">
                Decode {secretCode.length} PIN numbers to open the vault — each level adds tougher locks and bigger rewards!
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-extrabold tabular-nums">
            <span className="inline-flex items-center gap-1 rounded-xl border border-rose-300/70 bg-rose-950/80 px-3 py-1.5 text-rose-100">
              <Trophy className="h-3.5 w-3.5 text-amber-300" />
              Score {heistScore} (Best {bestScore})
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl border border-indigo-300/60 bg-indigo-950/80 px-3 py-1.5 text-indigo-100">
              <Star className="h-3.5 w-3.5 text-amber-300 fill-amber-300" />
              Total {mainTotalScore}
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl border border-amber-300/60 bg-slate-950/75 px-2.5 py-1.5 text-amber-200">
              <Coins className="h-3.5 w-3.5 text-amber-400" />+{heistCoins}
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl border border-sky-300/60 bg-slate-950/75 px-2.5 py-1.5 text-sky-200">
              <Gem className="h-3.5 w-3.5 text-sky-400" />+{heistGems}
            </span>
          </div>
        </div>
      </section>

      {/* Atmospheric Full-Art High-Security Vault Hall Container */}
      <section className="house-card-blue relative overflow-hidden rounded-3xl border-[3px] border-[#111827] shadow-2xl">
        <img
          src={VAULT_HEIST_ARENA_BG}
          alt="High Security Royal Computing Vault Corridor"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/65 to-slate-950/88" />

        <CinematicVfxCanvas
          mode={stage === 'doors' || stage === 'summary' ? 'hatch-burst' : 'ambient'}
          colors={['#FACC15', '#38BDF8', '#E04E32', '#FFFFFF']}
          burstNonce={vfxBurst}
          className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        />

        <div className="relative z-20 p-5 sm:p-7 space-y-6">
          {/* Holographic Illuminated Vault PIN Ring (3 or 4 digits) */}
          <div className="flex flex-col items-center gap-2">
            <p className="font-mono text-xs font-extrabold uppercase tracking-widest text-amber-300">
              Secret Vault PIN ({secretCode.length} Numbers · {levelInfo.label})
            </p>
            <div className="flex items-center justify-center gap-3 sm:gap-4">
              {secretCode.map((_, idx) => {
                const revealed = idx < unlockedDigits;
                return (
                  <div
                    key={idx}
                    className={`relative flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full border-[3px] font-mono text-2xl sm:text-3xl font-extrabold transition-all duration-300 ${
                      revealed
                        ? 'border-amber-300 bg-gradient-to-b from-[#0F8B6D] to-[#064E3B] text-amber-200 shadow-[0_0_24px_rgba(52,211,153,0.75)] scale-105'
                        : 'border-sky-400/50 bg-slate-950/80 text-sky-300/60'
                    }`}
                  >
                    {revealed ? secretCode[idx] : <Lock className="h-6 w-6 opacity-70" />}
                  </div>
                );
              })}
            </div>
          </div>

          {/* STAGE 1: Decode PIN Digits */}
          {stage === 'quiz' && currentQ && (
            <div className="mx-auto max-w-2xl rounded-3xl border-[3px] border-[#D98A16] bg-white/97 p-5 sm:p-6 shadow-2xl space-y-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-extrabold text-[#B4700C]">
                    <KeyRound className="h-4 w-4" />
                    Number {Math.min(secretCode.length, unlockedDigits + 1)} of {secretCode.length} · Vault Question
                  </span>
                  <span
                    className={`rounded-lg border px-2.5 py-0.5 text-[11px] font-extrabold ${
                      ABILITY_TIER_META[currentQ.difficulty].badgeClass
                    }`}
                  >
                    {ABILITY_TIER_META[currentQ.difficulty].shortLabel}
                  </span>
                </div>
                <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#111827] break-words [overflow-wrap:anywhere]">
                  {currentQ.prompt}
                </h3>
                {currentQ.hint && picked === null && (
                  <button
                    type="button"
                    onClick={() => setShowHint((h) => !h)}
                    className="text-left text-xs font-bold text-[#2554D4] underline whitespace-normal break-words"
                  >
                    {showHint ? `Hint: ${currentQ.hint}` : 'Reveal Hint'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {currentQ.options.map((opt, idx) => {
                  const isPicked = picked === idx;
                  const isRight = idx === currentQ.correctIndex;
                  let cls =
                    'border-2 border-[#111827]/15 bg-[#F7F6F2] text-[#111827] hover:border-[#2554D4] hover:bg-white';
                  if (picked !== null) {
                    if (isRight) cls = 'border-2 border-[#0F8B6D] bg-[#0F8B6D]/12 text-[#064E3B] font-bold';
                    else if (isPicked) cls = 'border-2 border-[#E04E32] bg-[#E04E32]/10 text-[#991B1B]';
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={picked !== null}
                      onClick={() => handleAnswer(idx)}
                      className={`tap-bouncy w-full min-w-0 text-left rounded-xl px-4 py-3 text-sm font-semibold whitespace-normal break-words [overflow-wrap:anywhere] ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {picked !== null && (
                <div className="rounded-xl border-2 border-[#2554D4]/30 bg-[#F7F6F2] p-4 space-y-2.5">
                  <p className="text-sm font-extrabold text-[#111827] break-words">{feedback}</p>
                  <p className="text-xs font-medium text-[#475467] break-words [overflow-wrap:anywhere]">
                    {currentQ.explanation}
                  </p>
                  <button
                    type="button"
                    onClick={handleContinueAfterQ}
                    className="aaa-bevel-btn aaa-btn-blue px-6 py-2.5 text-sm"
                  >
                    <span>
                      {unlockedDigits >= secretCode.length ? 'Unlock Steel Keypad →' : 'Decode Next PIN Number →'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STAGE 2: Metallic Holographic Vault PIN Keypad */}
          {stage === 'keypad' && (
            <div className="mx-auto max-w-sm rounded-3xl border-[3px] border-amber-300/80 bg-slate-950/90 p-6 text-center text-white shadow-2xl space-y-4 backdrop-blur-md">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/60 bg-emerald-500/20 px-3.5 py-1 text-xs font-extrabold text-emerald-200">
                <LockOpen className="h-4 w-4" />
                <span>All {secretCode.length} Numbers Decoded! Enter PIN</span>
              </div>

              <div className="flex justify-center gap-3 font-mono text-2xl font-extrabold">
                {secretCode.map((_, i) => (
                  <div
                    key={i}
                    className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-sky-400/70 bg-slate-900 text-amber-300 shadow-inner"
                  >
                    {enteredCode[i] ?? '•'}
                  </div>
                ))}
              </div>

              {keypadError && (
                <p className="text-xs font-bold text-rose-300">{keypadError}</p>
              )}

              <div className="grid grid-cols-3 gap-2.5">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleDigitTap(d)}
                    className="tap-bouncy h-14 rounded-2xl border-2 border-amber-300/40 bg-gradient-to-b from-slate-800 to-slate-900 font-mono text-xl font-extrabold text-white hover:border-amber-300 hover:from-[#2554D4] hover:to-[#1E3A8A] shadow-md"
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STAGE 3: Circular Steel Combination Vault Doors */}
          {stage === 'doors' && (
            <div className="space-y-4">
              <div className="text-center text-white">
                <h3 className="font-display text-2xl font-extrabold text-amber-300">
                  Vault Corridor Breached! Choose Wisely!
                </h3>
                <p className="text-xs sm:text-sm font-semibold text-sky-100">
                  2 vaults hold Gold &amp; Sapphire Gems · {levelInfo.alarmCount}{' '}
                  {levelInfo.alarmCount === 1 ? 'vault triggers' : 'vaults trigger'} the Red Laser Tripwire!
                </p>
              </div>

              {feedback && (
                <div className="mx-auto max-w-xl rounded-xl border-2 border-emerald-300 bg-slate-950/85 px-4 py-2.5 text-center text-sm font-extrabold text-emerald-200">
                  {feedback}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {doors.map((door) => (
                  <button
                    key={door.id}
                    type="button"
                    disabled={door.opened}
                    onClick={() => handleOpenDoor(door.id)}
                    className={`group tap-bouncy flex flex-col items-center justify-center rounded-3xl border-[3px] p-6 backdrop-blur-md transition-all ${
                      door.opened
                        ? 'border-white/40 bg-slate-950/80'
                        : 'border-amber-300/70 bg-slate-950/70 hover:border-amber-300 hover:bg-slate-900/90 hover:-translate-y-1 shadow-xl'
                    }`}
                  >
                    <VaultDoorEmblem
                      state={door.opened ? door.reward : 'locked'}
                      label={door.label}
                    />
                    {!door.opened && (
                      <span className="mt-3 rounded-xl bg-gradient-to-r from-[#2554D4] to-[#0F8B6D] px-3.5 py-1.5 text-xs font-extrabold text-white">
                        Spin &amp; Open
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STAGE 4: Heist Summary */}
          {stage === 'summary' && (
            <div className="mx-auto max-w-lg rounded-3xl border-[3px] border-amber-300 bg-slate-950/90 p-6 text-center text-white space-y-4 shadow-2xl">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-400/20 border-2 border-amber-300">
                {feedback.includes('laser') || feedback.includes('Laser') ? (
                  <ShieldAlert className="h-7 w-7 text-rose-400" />
                ) : (
                  <Sparkles className="h-7 w-7 text-amber-300" />
                )}
              </div>
              <h3 className="font-display text-2xl font-extrabold text-amber-300">
                {levelInfo.label} Complete! Score: {heistScore}
              </h3>
              {feedback && <p className="text-sm font-semibold text-sky-100">{feedback}</p>}
              <p className="text-sm text-slate-200">
                Saved to your dashboard: <strong>+{heistCoins} Coins</strong>,{' '}
                <strong>+{heistGems} Gems</strong> &amp; <strong>{vaultsCracked} Vaults</strong>
              </p>
              <button
                type="button"
                onClick={startNextHeist}
                className="aaa-bevel-btn aaa-btn-gold px-7 py-3 text-sm"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Advance to Level {heistLevel + 1} Vault →</span>
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
