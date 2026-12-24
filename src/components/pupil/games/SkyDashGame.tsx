import {
  ArrowLeft,
  Coins,
  Gem,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { dataService } from '../../../services/dataService';
import type { AbilityTier, PupilGamificationState, Student } from '../../../types/afl';
import {
  GAME_WORLD_CROPS,
  SKY_DASH_ARENA_BG,
  SKY_DASH_HERO_FIGURE,
} from '../../../utils/aaaGameAssets';
import {
  ABILITY_TIER_META,
  pickNextUnseenQuestion,
  type QuickCurriculumQuestion,
} from '../../../utils/magicalBirds';
import { magicSoundFx } from '../../../utils/magicSoundFx';
import { CinematicVfxCanvas } from '../CinematicVfxCanvas';

interface Obstacle {
  id: number;
  x: number;
  lane: 0 | 1 | 2;
  kind: 'glitch' | 'gem' | 'coin';
}

interface SkyDashGameProps {
  student: Student;
  gamification: PupilGamificationState;
  questions: QuickCurriculumQuestion[];
  mainTotalScore?: number;
  onBack: () => void;
}

function getSkyStage(score: number): {
  stage: number;
  label: string;
  baseSpeed: number;
  boostSpeed: number;
  glitchChance: number;
  spawnGap: number;
  allowDoubleHazard: boolean;
  tier: AbilityTier;
  badgeClass: string;
} {
  if (score < 120) {
    return {
      stage: 1,
      label: 'Stage 1 · Easy',
      baseSpeed: 3.3,
      boostSpeed: 5.8,
      glitchChance: 0.42,
      spawnGap: 66,
      allowDoubleHazard: false,
      tier: 'foundation',
      badgeClass: 'border-emerald-300 bg-emerald-500/20 text-emerald-200',
    };
  }
  if (score < 280) {
    return {
      stage: 2,
      label: 'Stage 2 · Medium',
      baseSpeed: 4.5,
      boostSpeed: 7.0,
      glitchChance: 0.54,
      spawnGap: 72,
      allowDoubleHazard: false,
      tier: 'core',
      badgeClass: 'border-amber-300 bg-amber-500/20 text-amber-200',
    };
  }
  if (score < 500) {
    return {
      stage: 3,
      label: 'Stage 3 · Hard',
      baseSpeed: 5.6,
      boostSpeed: 8.1,
      glitchChance: 0.62,
      spawnGap: 76,
      allowDoubleHazard: true,
      tier: 'core',
      badgeClass: 'border-sky-300 bg-sky-500/20 text-sky-200',
    };
  }
  return {
    stage: 4,
    label: 'Stage 4 · Expert',
    baseSpeed: 6.7,
    boostSpeed: 9.2,
    glitchChance: 0.68,
    spawnGap: 79,
    allowDoubleHazard: true,
    tier: 'stretch',
    badgeClass: 'border-rose-400 bg-rose-500/25 text-rose-100',
  };
}

/**
 * Illustrated SVG Glitch Storm Crystal (zero basic boxes/squares!)
 */
function GlitchCrystalSprite() {
  return (
    <svg viewBox="0 0 64 64" className="h-14 w-14 drop-shadow-[0_0_12px_rgba(224,78,50,0.9)]">
      <defs>
        <linearGradient id="sdGlitchGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF7A59" />
          <stop offset="55%" stopColor="#E04E32" />
          <stop offset="100%" stopColor="#7F1D1D" />
        </linearGradient>
      </defs>
      <polygon
        points="32,4 54,18 58,42 38,60 12,50 6,24"
        fill="url(#sdGlitchGrad)"
        stroke="#FDE68A"
        strokeWidth="2.5"
      />
      <polygon points="32,12 46,24 38,48 18,40 16,22" fill="#450A0A" opacity="0.55" />
      <path d="M22 28 L29 24 L27 33 L35 28" stroke="#FEF08A" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="24" cy="36" r="3.5" fill="#FEF08A" />
      <circle cx="40" cy="34" r="3.5" fill="#FEF08A" />
    </svg>
  );
}

/**
 * Illustrated Spinning Golden Coin Figure
 */
function SkyCoinSprite() {
  return (
    <svg viewBox="0 0 64 64" className="h-12 w-12 drop-shadow-[0_0_10px_rgba(250,204,21,0.85)]">
      <defs>
        <radialGradient id="sdCoinGrad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="24" fill="url(#sdCoinGrad)" stroke="#FEF08A" strokeWidth="3" />
      <circle cx="32" cy="32" r="17" fill="none" stroke="#92400E" strokeWidth="2" strokeDasharray="4 3" />
      <polygon points="32,17 36,27 46,27 38,33 41,43 32,37 23,43 26,33 18,27 28,27" fill="#FFFBEB" />
    </svg>
  );
}

/**
 * Illustrated Faceted Sapphire Crystal Gem Figure
 */
function SkyGemSprite() {
  return (
    <svg viewBox="0 0 64 64" className="h-12 w-12 drop-shadow-[0_0_12px_rgba(56,189,248,0.95)]">
      <defs>
        <linearGradient id="sdGemGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="40%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#2554D4" />
        </linearGradient>
      </defs>
      <polygon points="32,4 54,24 32,60 10,24" fill="url(#sdGemGrad)" stroke="#E0F2FE" strokeWidth="2.5" />
      <polygon points="32,4 44,24 32,32 20,24" fill="#FFFFFF" opacity="0.45" />
      <line x1="10" y1="24" x2="54" y2="24" stroke="#BAE6FD" strokeWidth="1.5" />
    </svg>
  );
}

export function SkyDashGame({
  student,
  gamification,
  questions,
  mainTotalScore = 0,
  onBack,
}: SkyDashGameProps) {
  const [phase, setPhase] = useState<'ready' | 'playing' | 'quiz' | 'gameover'>('ready');
  const [lane, setLane] = useState<0 | 1 | 2>(1);
  const [score, setScore] = useState(0);
  const [coinsEarned, setCoinsEarned] = useState(0);
  const [gemsEarned, setGemsEarned] = useState(0);
  const [shieldTicks, setShieldTicks] = useState(0);
  const [boostTicks, setBoostTicks] = useState(0);
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const [vfxBurst, setVfxBurst] = useState(0);
  const [hitShake, setHitShake] = useState(false);
  const [bgOffset, setBgOffset] = useState(0);

  // Power-Up question
  const [activeQuestion, setActiveQuestion] = useState<QuickCurriculumQuestion | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [quizBanner, setQuizBanner] = useState<string>('');
  const [showHint, setShowHint] = useState(false);

  const stageInfo = getSkyStage(score);
  const bestScore = Math.max(gamification.gameHighScores.skyDash, score);

  const laneRef = useRef<0 | 1 | 2>(lane);
  const shieldRef = useRef(shieldTicks);
  const boostRef = useRef(boostTicks);
  const scoreRef = useRef(score);
  const coinsRef = useRef(coinsEarned);
  const gemsRef = useRef(gemsEarned);
  const obstaclesRef = useRef<Obstacle[]>([]);
  const nextObsId = useRef(1);

  useEffect(() => {
    laneRef.current = lane;
  }, [lane]);
  useEffect(() => {
    shieldRef.current = shieldTicks;
  }, [shieldTicks]);
  useEffect(() => {
    boostRef.current = boostTicks;
  }, [boostTicks]);
  useEffect(() => {
    scoreRef.current = score;
  }, [score]);
  useEffect(() => {
    coinsRef.current = coinsEarned;
  }, [coinsEarned]);
  useEffect(() => {
    gemsRef.current = gemsEarned;
  }, [gemsEarned]);

  // Keyboard controls (Up/Down or W/S)
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setLane((l) => (l > 0 ? ((l - 1) as 0 | 1 | 2) : 0));
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setLane((l) => (l < 2 ? ((l + 1) as 0 | 1 | 2) : 2));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  // Core Runner Loop (smooth 65ms ticks + parallax sky scroll)
  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = window.setInterval(() => {
      const curStage = getSkyStage(scoreRef.current);
      const hasBoost = boostRef.current > 0;
      const hasShield = shieldRef.current > 0;
      const speed = hasBoost ? curStage.boostSpeed : curStage.baseSpeed;

      setBgOffset((prev) => (prev + (hasBoost ? 3.2 : 1.2 + curStage.stage * 0.35)) % 100);

      const moved: Obstacle[] = [];
      let hitGlitch = false;
      let coinsDelta = 0;
      let gemsDelta = 0;
      let bonusScore = 0;
      let spellSoundTier: number | null = null;

      for (const ob of obstaclesRef.current) {
        const nx = ob.x - speed;
        const inHitZone = nx <= 22 && nx >= 10 && ob.lane === laneRef.current;
        if (inHitZone) {
          if (ob.kind === 'coin') {
            coinsDelta += 5;
            bonusScore += 10;
            spellSoundTier = Math.max(spellSoundTier ?? 0, 1);
            continue;
          }
          if (ob.kind === 'gem') {
            gemsDelta += 1;
            bonusScore += 25;
            spellSoundTier = Math.max(spellSoundTier ?? 0, 3);
            continue;
          }
          if (ob.kind === 'glitch') {
            if (hasShield || hasBoost) {
              bonusScore += 35;
              spellSoundTier = Math.max(spellSoundTier ?? 0, 2);
              continue;
            }
            hitGlitch = true;
            continue;
          }
        }
        if (nx > -8) {
          moved.push({ ...ob, x: nx });
        }
      }

      const rightmost = moved.reduce((m, o) => Math.max(m, o.x), 0);
      if (rightmost < curStage.spawnGap) {
        const r = Math.random();
        const kind: Obstacle['kind'] =
          r < curStage.glitchChance ? 'glitch' : r < 0.85 ? 'coin' : 'gem';
        const spawnLane = Math.floor(Math.random() * 3) as 0 | 1 | 2;
        moved.push({
          id: nextObsId.current++,
          x: 102,
          lane: spawnLane,
          kind,
        });
        // In Hard / Expert stages, sometimes spawn a second hazard on another lane (always keeping 1 safe lane!)
        if (curStage.allowDoubleHazard && kind === 'glitch' && Math.random() < 0.45) {
          const otherLanes = ([0, 1, 2] as const).filter((l) => l !== spawnLane);
          const secondLane = otherLanes[Math.floor(Math.random() * otherLanes.length)];
          moved.push({
            id: nextObsId.current++,
            x: 102,
            lane: secondLane,
            kind: 'glitch',
          });
        }
      }

      obstaclesRef.current = moved;
      setObstacles(moved);

      const nextScore = scoreRef.current + (hasBoost ? 4 : 2) + bonusScore;
      const nextCoins = coinsRef.current + coinsDelta;
      const nextGems = gemsRef.current + gemsDelta;
      const nextShield = Math.max(0, shieldRef.current - 1);
      const nextBoost = Math.max(0, boostRef.current - 1);

      scoreRef.current = nextScore;
      coinsRef.current = nextCoins;
      gemsRef.current = nextGems;
      shieldRef.current = nextShield;
      boostRef.current = nextBoost;

      setScore(nextScore);
      setShieldTicks(nextShield);
      setBoostTicks(nextBoost);
      if (coinsDelta > 0) setCoinsEarned(nextCoins);
      if (gemsDelta > 0) {
        setGemsEarned(nextGems);
        setVfxBurst((b) => b + 1);
      }
      if (spellSoundTier !== null) {
        magicSoundFx.playSpellMatch(spellSoundTier);
      }

      if (hitGlitch) {
        setHitShake(true);
        window.setTimeout(() => setHitShake(false), 380);
        magicSoundFx.playGentleMiss();
        dataService.recordMiniGameReward(
          student.code,
          'skyDash',
          nextScore,
          nextCoins,
          nextGems
        );
        setPhase('gameover');
      }
    }, 65);

    return () => window.clearInterval(timer);
  }, [phase, student.code]);

  const startRun = () => {
    laneRef.current = 1;
    scoreRef.current = 0;
    coinsRef.current = 0;
    gemsRef.current = 0;
    shieldRef.current = 38;
    boostRef.current = 0;
    obstaclesRef.current = [];
    setLane(1);
    setScore(0);
    setCoinsEarned(0);
    setGemsEarned(0);
    setShieldTicks(38);
    setBoostTicks(0);
    setObstacles([]);
    setPhase('playing');
  };

  const openPowerUpQuiz = () => {
    const latestSeen = dataService.getPupilGamification(student.code).seenQuestionIds ?? [];
    const curStage = getSkyStage(scoreRef.current);
    const pickedQ = pickNextUnseenQuestion(
      questions,
      latestSeen,
      curStage.tier,
      activeQuestion?.id
    );
    setActiveQuestion(pickedQ.question);
    setPicked(null);
    setQuizBanner('');
    setShowHint(false);
    setPhase('quiz');
  };

  const handlePowerUpAnswer = (optIdx: number) => {
    if (picked !== null || !activeQuestion) return;
    setPicked(optIdx);
    if (optIdx === activeQuestion.correctIndex) {
      const res = dataService.recordGamifiedCorrectAnswer(student.code, {
        bonusCoins: 10,
        crackEgg: true,
        questionId: activeQuestion.id,
        difficulty: activeQuestion.difficulty,
        label: 'Sky Dash Power-Up Mastery',
      });
      magicSoundFx.playVictoryFanfare();
      setVfxBurst((b) => b + 1);
      setCoinsEarned((c) => c + res.coinsAwarded);
      setShieldTicks(95);
      setBoostTicks(75);
      setQuizBanner(
        `ENERGY SHIELD + 2× HYPER BOOST ACTIVATED! (+${res.coinsAwarded} Coins & Egg Cracked!)`
      );
    } else {
      dataService.recordGamifiedWrongAnswer(student.code, activeQuestion.id);
      magicSoundFx.playGentleMiss();
      setQuizBanner('Great effort! Read the Computing tip below and jump straight back in.');
    }
  };

  const resumeAfterQuiz = () => {
    setPicked(null);
    setPhase('playing');
  };

  const laneColors = [
    {
      label: 'Cobalt Sky Rail',
      rail: 'border-sky-400/60',
      activeGlow: 'bg-[#2554D4]/25 shadow-[inset_0_0_24px_rgba(37,84,212,0.55)]',
      btn: 'border-[#2554D4] bg-[#2554D4] text-white',
    },
    {
      label: 'Emerald Cloud Rail',
      rail: 'border-emerald-400/60',
      activeGlow: 'bg-[#0F8B6D]/25 shadow-[inset_0_0_24px_rgba(15,139,109,0.55)]',
      btn: 'border-[#0F8B6D] bg-[#0F8B6D] text-white',
    },
    {
      label: 'Marigold Sun Rail',
      rail: 'border-amber-400/60',
      activeGlow: 'bg-[#D98A16]/25 shadow-[inset_0_0_24px_rgba(217,138,22,0.55)]',
      btn: 'border-[#D98A16] bg-[#D98A16] text-white',
    },
  ] as const;

  return (
    <div className="space-y-5">
      {/* Top World HUD */}
      <section className="house-card-blue relative overflow-hidden">
        <img
          src={GAME_WORLD_CROPS.skyDash.image}
          alt={GAME_WORLD_CROPS.skyDash.title}
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-950/75 to-slate-950/65" />
        <div className="relative z-10 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="aaa-bevel-btn aaa-btn-blue px-3.5 py-2 text-xs"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Game Hub</span>
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-white">
                  Sky Dash · Cloud Speed Track
                </h2>
                <span
                  className={`rounded-lg border px-2.5 py-0.5 font-mono text-[11px] font-extrabold ${stageInfo.badgeClass}`}
                >
                  {stageInfo.label}
                </span>
              </div>
              <p className="text-xs font-semibold text-sky-200">
                Starts calm and gets faster as your score climbs — watch out for double Storm Crystals in Hard &amp; Expert!
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-extrabold tabular-nums">
            <span className="inline-flex items-center gap-1 rounded-xl border border-sky-300/70 bg-sky-950/80 px-3 py-1.5 text-sky-200">
              <Trophy className="h-3.5 w-3.5 text-amber-300" />
              Score {score} (Best {bestScore})
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl border border-indigo-300/60 bg-indigo-950/80 px-3 py-1.5 text-indigo-100">
              <Star className="h-3.5 w-3.5 text-amber-300 fill-amber-300" />
              Total {mainTotalScore}
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl border border-amber-300/60 bg-slate-950/75 px-2.5 py-1.5 text-amber-200">
              <Coins className="h-3.5 w-3.5 text-amber-400" />+{coinsEarned}
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-300/60 bg-slate-950/75 px-2.5 py-1.5 text-emerald-200">
              <Gem className="h-3.5 w-3.5 text-sky-400" />+{gemsEarned}
            </span>
          </div>
        </div>
      </section>

      {/* Main Cinematic Cloud Track Arena */}
      <section className="house-card-green bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
            {shieldTicks > 0 && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#2554D4] px-2.5 py-1 text-white">
                <Shield className="h-3.5 w-3.5" />
                Energy Shield Active
              </span>
            )}
            {boostTicks > 0 && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#D98A16] px-2.5 py-1 text-white">
                <Zap className="h-3.5 w-3.5" />
                2× Hyper Speed
              </span>
            )}
            <span className="rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-1 text-[11px] font-extrabold text-slate-800">
              {stageInfo.label} · Speed {stageInfo.stage}/4
            </span>
          </div>

          {phase === 'playing' && (
            <button
              type="button"
              onClick={openPowerUpQuiz}
              className="aaa-bevel-btn aaa-btn-gold px-4 py-2 text-xs"
            >
              <Zap className="h-4 w-4" />
              <span>Answer Question for Shield + 2× Boost!</span>
            </button>
          )}
        </div>

        {/* Full-Art Cinematic 3-Lane Sky Arena */}
        <div
          className={`relative overflow-hidden rounded-2xl border-[3px] border-[#111827] select-none shadow-2xl ${
            hitShake ? 'animate-egg-shake-3' : ''
          }`}
        >
          {/* Continuous Dual-Tile Scrolling Sky-Track Artwork Background */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div
              className="sky-dash-scroll-strip flex h-full w-[200%]"
              style={{
                animationDuration: `${
                  boostTicks > 0
                    ? 2.2
                    : stageInfo.stage === 4
                      ? 4.4
                      : stageInfo.stage === 3
                        ? 6.0
                        : stageInfo.stage === 2
                          ? 8.2
                          : 10.5
                }s`,
                animationPlayState: phase === 'playing' ? 'running' : 'paused',
              }}
            >
              <img
                src={SKY_DASH_ARENA_BG}
                alt="Floating Sky Dash Cloud Track"
                referrerPolicy="no-referrer"
                className="h-full w-1/2 shrink-0 object-cover"
              />
              <img
                src={SKY_DASH_ARENA_BG}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="h-full w-1/2 shrink-0 object-cover -scale-x-100"
              />
            </div>

            {/* Secondary Fast Foreground Cloud & Speed-Line Parallax */}
            <div
              className="sky-dash-scroll-strip absolute inset-0 flex h-full w-[200%] opacity-65"
              style={{
                animationDuration: `${
                  boostTicks > 0
                    ? 1.0
                    : stageInfo.stage === 4
                      ? 1.9
                      : stageInfo.stage === 3
                        ? 2.6
                        : stageInfo.stage === 2
                          ? 3.4
                          : 4.5
                }s`,
                animationPlayState: phase === 'playing' ? 'running' : 'paused',
              }}
            >
              {[0, 1].map((tile) => (
                <div key={tile} className="relative h-full w-1/2 shrink-0">
                  <div className="absolute top-[12%] left-[8%] h-1.5 w-36 rounded-full bg-gradient-to-r from-transparent via-sky-200/75 to-transparent blur-[1px]" />
                  <div className="absolute top-[28%] left-[52%] h-2 w-48 rounded-full bg-gradient-to-r from-transparent via-white/70 to-transparent blur-[1px]" />
                  <div className="absolute top-[48%] left-[22%] h-1 w-40 rounded-full bg-gradient-to-r from-transparent via-cyan-300/70 to-transparent" />
                  <div className="absolute top-[66%] left-[68%] h-1.5 w-44 rounded-full bg-gradient-to-r from-transparent via-amber-200/65 to-transparent blur-[1px]" />
                  <div className="absolute top-[84%] left-[34%] h-1.5 w-52 rounded-full bg-gradient-to-r from-transparent via-white/65 to-transparent blur-[1px]" />
                </div>
              ))}
            </div>
          </div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/30 via-slate-950/15 to-slate-950/50" />

          {/* Live Particle Sparkle Canvas */}
          <CinematicVfxCanvas
            mode={boostTicks > 0 ? 'hatch-burst' : 'ambient'}
            colors={['#38BDF8', '#34D399', '#FACC15', '#FFFFFF']}
            burstNonce={vfxBurst}
            className="pointer-events-none absolute inset-0 z-10 h-full w-full"
          />

          {/* 3 Illuminated Hover-Rails */}
          <div className="relative z-20">
            {([0, 1, 2] as const).map((laneIndex) => (
              <button
                key={laneIndex}
                type="button"
                onClick={() => {
                  if (phase === 'playing') setLane(laneIndex);
                }}
                className={`relative block h-24 sm:h-28 w-full border-b ${laneColors[laneIndex].rail} last:border-b-0 transition-all ${
                  lane === laneIndex ? laneColors[laneIndex].activeGlow : 'hover:bg-white/5'
                }`}
                aria-label={`Move sky glider to ${laneColors[laneIndex].label}`}
              >
                {/* Glowing Speed Rail Streak */}
                <div
                  className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-1 opacity-70"
                  style={{
                    background:
                      laneIndex === 0
                        ? 'linear-gradient(90deg, transparent, #38BDF8, #2554D4, transparent)'
                        : laneIndex === 1
                          ? 'linear-gradient(90deg, transparent, #34D399, #0F8B6D, transparent)'
                          : 'linear-gradient(90deg, transparent, #FDE047, #D98A16, transparent)',
                  }}
                />

                {/* Bespoke Sky Glider Hero Figure */}
                {lane === laneIndex && (
                  <div className="pointer-events-none absolute left-[10%] top-1/2 -translate-y-1/2 flex items-center">
                    {/* Emerald / Gold Jet Stream */}
                    <div
                      className={`h-5 -mr-3 rounded-full blur-[2px] transition-all ${
                        boostTicks > 0
                          ? 'w-16 bg-gradient-to-l from-amber-300 via-emerald-400 to-transparent'
                          : 'w-10 bg-gradient-to-l from-emerald-300 via-sky-400 to-transparent'
                      }`}
                    />
                    <div
                      className={`relative h-16 w-16 sm:h-20 sm:w-20 rounded-full overflow-hidden border-[3px] shadow-2xl transition-transform ${
                        shieldTicks > 0
                          ? 'border-cyan-300 ring-4 ring-cyan-400/50 scale-105'
                          : boostTicks > 0
                            ? 'border-amber-300 ring-4 ring-amber-400/50 scale-110'
                            : 'border-white/90'
                      }`}
                    >
                      <img
                        src={SKY_DASH_HERO_FIGURE}
                        alt="Sky Glider Pilot"
                        className="h-full w-full object-cover scale-110"
                      />
                    </div>
                  </div>
                )}

                {/* Custom Illustrated Obstacles & Collectibles */}
                {obstacles
                  .filter((o) => o.lane === laneIndex)
                  .map((ob) => (
                    <div
                      key={ob.id}
                      style={{ left: `${ob.x}%` }}
                      className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2"
                    >
                      {ob.kind === 'glitch' ? (
                        <GlitchCrystalSprite />
                      ) : ob.kind === 'gem' ? (
                        <SkyGemSprite />
                      ) : (
                        <SkyCoinSprite />
                      )}
                    </div>
                  ))}
              </button>
            ))}
          </div>

          {/* Ready Overlay */}
          {phase === 'ready' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/75 p-6 text-center text-white backdrop-blur-[2px] space-y-4">
              <img
                src={SKY_DASH_HERO_FIGURE}
                alt="Sky Glider Pilot"
                className="h-24 w-24 rounded-full border-[3px] border-sky-300 object-cover shadow-[0_0_32px_rgba(56,189,248,0.6)]"
              />
              <div>
                <h3 className="font-display text-2xl font-extrabold">Ready to Launch on Sky Dash?</h3>
                <p className="mt-1 max-w-md text-sm text-sky-100">
                  Tap any glowing Sky Rail (or press Up/Down) to dodge red Storm Crystals, grab Coins and Sapphire Gems, and answer Computing questions to win an Energy Shield!
                </p>
              </div>
              <button
                type="button"
                onClick={startRun}
                className="aaa-bevel-btn aaa-btn-green px-7 py-3 text-base"
              >
                <Play className="h-5 w-5" />
                <span>Launch Sky Glider!</span>
              </button>
            </div>
          )}

          {/* Game Over Overlay */}
          {phase === 'gameover' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/82 p-6 text-center text-white backdrop-blur-xs space-y-3">
              <Sparkles className="h-10 w-10 text-amber-300" />
              <h3 className="font-display text-2xl font-extrabold text-amber-300">
                Flight Complete! Score: {score}
              </h3>
              <p className="text-sm text-slate-100">
                Saved to your account: <strong>+{coinsEarned} Coins</strong> and{' '}
                <strong>+{gemsEarned} Gems</strong>!
              </p>
              <button
                type="button"
                onClick={startRun}
                className="aaa-bevel-btn aaa-btn-blue px-6 py-3 text-sm"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Fly Again</span>
              </button>
            </div>
          )}
        </div>

        {/* Big Classroom-Friendly House-Color Rail Switcher Buttons */}
        <div className="grid grid-cols-3 gap-2.5">
          {([0, 1, 2] as const).map((idx) => (
            <button
              key={idx}
              type="button"
              disabled={phase !== 'playing'}
              onClick={() => setLane(idx)}
              className={`tap-bouncy rounded-xl border-2 py-2.5 text-xs sm:text-sm font-extrabold transition-all ${
                lane === idx
                  ? laneColors[idx].btn
                  : 'border-[#111827]/15 bg-[#F7F6F2] text-[#111827]'
              }`}
            >
              {laneColors[idx].label}
            </button>
          ))}
        </div>
      </section>

      {/* Power-Up Question Modal */}
      {phase === 'quiz' && activeQuestion && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
          <div className="house-card-yellow w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-white p-5 sm:p-6 space-y-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[#B4700C]">
                  Power-Up Question · Energy Shield Boost
                </span>
                <span
                  className={`rounded-lg border px-2 py-0.5 text-[11px] font-extrabold ${
                    ABILITY_TIER_META[activeQuestion.difficulty].badgeClass
                  }`}
                >
                  {ABILITY_TIER_META[activeQuestion.difficulty].shortLabel}
                </span>
              </div>
              <h3 className="font-display text-lg font-extrabold text-[#111827] break-words [overflow-wrap:anywhere]">
                {activeQuestion.prompt}
              </h3>
              {activeQuestion.hint && !picked && (
                <button
                  type="button"
                  onClick={() => setShowHint((h) => !h)}
                  className="text-left text-xs font-bold text-[#2554D4] underline whitespace-normal break-words"
                >
                  {showHint ? `Hint: ${activeQuestion.hint}` : 'Need a Thinking Hint?'}
                </button>
              )}
            </div>

            <div className="space-y-2">
              {activeQuestion.options.map((opt, idx) => {
                const isPicked = picked === idx;
                const isRight = idx === activeQuestion.correctIndex;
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
                    onClick={() => handlePowerUpAnswer(idx)}
                    className={`tap-bouncy w-full min-w-0 text-left rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-normal break-words [overflow-wrap:anywhere] ${cls}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {picked !== null && (
              <div className="space-y-3 rounded-xl border-2 border-[#0F8B6D]/40 bg-[#F7F6F2] p-3.5">
                <p className="text-sm font-extrabold text-[#111827] break-words">{quizBanner}</p>
                <p className="text-xs text-[#475467] break-words [overflow-wrap:anywhere]">
                  {activeQuestion.explanation}
                </p>
                <button
                  type="button"
                  onClick={resumeAfterQuiz}
                  className="aaa-bevel-btn aaa-btn-green w-full py-2.5 text-sm"
                >
                  <span>Resume Sky Dash →</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
