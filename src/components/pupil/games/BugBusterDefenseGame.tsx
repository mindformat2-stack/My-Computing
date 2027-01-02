import {
  AlertTriangle,
  ArrowLeft,
  Bug,
  Crosshair,
  HeartPulse,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Shield,
  ShieldAlert,
  Sparkles,
  Star,
  Trophy,
  Wrench,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { dataService } from '../../../services/dataService';
import type { AbilityTier, PupilGamificationState, Student } from '../../../types/afl';
import {
  BUG_BUSTER_ARENA_BG,
  BUG_BUSTER_GLITCH_BUG,
} from '../../../utils/aaaGameAssets';
import {
  ABILITY_TIER_META,
  pickNextUnseenQuestion,
  type QuickCurriculumQuestion,
} from '../../../utils/curriculumQuizHelpers';
import { magicSoundFx } from '../../../utils/magicSoundFx';
import { CelebrationBurst } from '../../shared/MotionPrimitives';
import { CinematicVfxCanvas } from '../CinematicVfxCanvas';
import {
  FloatingScorePopups,
  GameOverlayCard,
  GameTelemetryBar,
  type HowToPlayGuide,
  type ScorePopupItem,
} from './GameTelemetryBar';

function playArcadeCue(
  name: 'playArcadeCombo' | 'playArcadePowerUp' | 'playArcadeImpact' | 'playArcadeVictory' | 'playArcadeTick',
  ...args: number[]
) {
  const fn = (magicSoundFx as unknown as Record<string, ((...a: number[]) => void) | undefined>)[name];
  fn?.(...args);
}

interface RetinaBurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  decay: number;
}

function RetinaParticleCanvas({
  burstNonce,
  colors = ['#F59E0B', '#38BDF8', '#34D399', '#1E3A8A'],
}: {
  burstNonce: number;
  colors?: string[];
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<RetinaBurstParticle[]>([]);
  const rafRef = useRef<number | null>(null);
  const colorsRef = useRef(colors);
  colorsRef.current = colors;

  useEffect(() => {
    if (burstNonce <= 0) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = canvas.clientWidth || 600;
    const h = canvas.clientHeight || 360;
    const cx = w * (0.28 + Math.random() * 0.52);
    const cy = h * (0.2 + Math.random() * 0.6);
    const palette = colorsRef.current;
    for (let i = 0; i < 16; i++) {
      const angle = (Math.PI * 2 * i) / 16 + Math.random() * 0.35;
      const speed = 1.6 + Math.random() * 3.8;
      particlesRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2 + Math.random() * 3,
        color: palette[i % palette.length],
        alpha: 1,
        decay: 0.028 + Math.random() * 0.02,
      });
    }
    if (particlesRef.current.length > 96) {
      particlesRef.current = particlesRef.current.slice(-96);
    }
  }, [burstNonce]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const syncSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 1;
      const h = canvas.clientHeight || 1;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    syncSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null;
    ro?.observe(canvas);

    let active = true;
    const render = () => {
      if (!active) return;
      const w = canvas.clientWidth || 1;
      const h = canvas.clientHeight || 1;
      ctx.clearRect(0, 0, w, h);

      const next: RetinaBurstParticle[] = [];
      for (const p of particlesRef.current) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.06;
        p.alpha -= p.decay;
        if (p.alpha > 0.02) {
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
          next.push(p);
        }
      }
      ctx.globalAlpha = 1;
      particlesRef.current = next;
      rafRef.current = requestAnimationFrame(render);
    };

    rafRef.current = requestAnimationFrame(render);
    return () => {
      active = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      ro?.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 h-full w-full"
    />
  );
}

const BUG_BUSTER_HOW_TO_PLAY: HowToPlayGuide = {
  goal: 'Stop incoming Cyber-Flies from breaching the Reactor Core on the left across 4 escalating waves.',
  controls: [
    'Tap Glowing Pads: Deploy or Repair Turret',
    'Tap Any Bug: Fire Direct Plasma Zap',
    'Keys 1 & 2: Pick Laser / Shield Piercer',
    'Space: Fire EMP Pulse · P: Pause',
  ],
  tip: 'Use Shield Piercer turrets against armoured Cobalt & Crimson flies, and click Recharge +45⚡ to answer a quick Computing question for Energy and turret healing!',
};

function TurretSpriteSvg({
  kind,
  level,
  hitFlash,
}: {
  kind: 'laser' | 'firewall';
  level: number;
  hitFlash?: boolean;
}) {
  const isPiercer = kind === 'firewall';
  const primary = hitFlash ? '#FB7185' : isPiercer ? '#38BDF8' : '#34D399';
  const deep = isPiercer ? '#1E3A8A' : '#065F46';
  return (
    <svg viewBox="0 0 64 64" className="h-11 w-11 shrink-0 drop-shadow-[0_0_10px_rgba(56,189,248,0.55)]" aria-hidden="true">
      {/* Base octagonal turret mount */}
      <polygon
        points="16,14 42,14 48,22 48,42 42,50 16,50 10,42 10,22"
        fill={deep}
        stroke={primary}
        strokeWidth="2.5"
      />
      {/* Twin Plasma or Shield-Piercer barrels */}
      {isPiercer ? (
        <>
          <rect x="38" y="21" width="21" height="6" rx="2.5" fill={primary} />
          <rect x="38" y="37" width="21" height="6" rx="2.5" fill={primary} />
          <rect x="44" y="28" width="17" height="8" rx="3" fill="#E0F2FE" />
        </>
      ) : (
        <>
          <rect x="38" y="25" width="23" height="14" rx="4" fill={primary} />
          <rect x="44" y="29" width="16" height="6" rx="2" fill="#ECFDF5" />
        </>
      )}
      {/* Reactor core dome */}
      <circle cx="28" cy="32" r="11" fill="#060B18" stroke={primary} strokeWidth="2.4" />
      <circle cx="28" cy="32" r="5.5" fill={primary} />
      <circle cx="28" cy="32" r="2.2" fill="#FFFFFF" />
      {/* Level pips */}
      {Array.from({ length: Math.min(3, level) }).map((_, i) => (
        <circle key={i} cx={20 + i * 8} cy="19" r="2" fill="#FDE047" />
      ))}
    </svg>
  );
}

type CyberFlyTier = 'scout' | 'volt' | 'armour' | 'boss';

interface Tower {
  id: number;
  lane: number;
  col: number; // 0..3 -> x positions [14, 30, 46, 62]
  level: number;
  kind: 'firewall' | 'laser';
  hp: number;
  maxHp: number;
  hitFlash?: boolean;
}

interface BugEnemy {
  id: number;
  lane: number;
  x: number; // 96 -> 0 (reactor core at x <= 4)
  hp: number;
  maxHp: number;
  flyTier: CyberFlyTier;
  shieldFlashing?: boolean;
  attackCooldown: number;
  attackingVisual?: boolean;
}

interface EnemyStingerShot {
  id: number;
  lane: number;
  fromX: number;
  toX: number;
  color: string;
}

interface LaserBeamFx {
  lane: number;
  fromX: number;
  toX: number;
  color: string;
}

interface CyberFlyConfig {
  tier: CyberFlyTier;
  name: string;
  difficultyLabel: string;
  laserResist: number;
  resistLabel: string;
  baseHp: number;
  speed: number;
  attackRange: number; // distance in % to fire stinger bolt at turret
  attackDamage: number; // damage dealt to turrets per attack
  coreDamage: number; // damage dealt to Reactor Core on breach
  scoreValue: number;
  coinValue: number;
  borderClass: string;
  glowStyle: string;
  imgFilter: string;
  wingColor: string;
  boltColor: string;
  hpBarClass: string;
  badgeClass: string;
  attackStyleLabel: string;
}

const COL_X = [15, 31, 47, 63] as const;

const CYBER_FLY_TYPES: Record<CyberFlyTier, CyberFlyConfig> = {
  scout: {
    tier: 'scout',
    name: 'Green Scout Fly',
    difficultyLabel: 'Easy',
    laserResist: 0,
    resistLabel: '0% Resist',
    baseHp: 4.5,
    speed: 2.35,
    attackRange: 10,
    attackDamage: 16,
    coreDamage: 1,
    scoreValue: 20,
    coinValue: 8,
    borderClass: 'border-emerald-400',
    glowStyle: '0 0 18px rgba(52,211,153,0.9)',
    imgFilter: 'hue-rotate(112deg) saturate(1.55) brightness(1.08)',
    wingColor: '#34D399',
    boltColor: '#34D399',
    hpBarClass: 'from-emerald-400 to-emerald-300',
    badgeClass: 'bg-emerald-500 text-slate-950',
    attackStyleLabel: 'Bites turrets (-16 HP) · -1 Core',
  },
  volt: {
    tier: 'volt',
    name: 'Amber Volt Stinger',
    difficultyLabel: 'Medium',
    laserResist: 0.25,
    resistLabel: '25% Resist',
    baseHp: 8.5,
    speed: 2.65,
    attackRange: 22,
    attackDamage: 20,
    coreDamage: 1,
    scoreValue: 45,
    coinValue: 12,
    borderClass: 'border-amber-400',
    glowStyle: '0 0 20px rgba(250,204,21,0.95)',
    imgFilter: 'hue-rotate(36deg) saturate(1.85) brightness(1.18)',
    wingColor: '#FACC15',
    boltColor: '#FBBF24',
    hpBarClass: 'from-amber-400 to-yellow-200',
    badgeClass: 'bg-amber-400 text-slate-950',
    attackStyleLabel: 'Mid-range Volt Bolts (-20 HP) · -1 Core',
  },
  armour: {
    tier: 'armour',
    name: 'Cobalt Armour Wasp',
    difficultyLabel: 'Hard',
    laserResist: 0.45,
    resistLabel: '45% Resist',
    baseHp: 14,
    speed: 2.15,
    attackRange: 24,
    attackDamage: 26,
    coreDamage: 2,
    scoreValue: 80,
    coinValue: 18,
    borderClass: 'border-blue-400 ring-2 ring-blue-400/70',
    glowStyle: '0 0 24px rgba(56,189,248,0.95)',
    imgFilter: 'hue-rotate(205deg) saturate(1.9) brightness(1.06)',
    wingColor: '#38BDF8',
    boltColor: '#38BDF8',
    hpBarClass: 'from-blue-400 to-blue-500',
    badgeClass: 'bg-blue-400 text-slate-950',
    attackStyleLabel: 'EMP Blasts (-26 HP) · -2 Core Breach!',
  },
  boss: {
    tier: 'boss',
    name: 'Crimson Dreadnought',
    difficultyLabel: 'Expert Boss',
    laserResist: 0.6,
    resistLabel: '60% Resist',
    baseHp: 23,
    speed: 1.85,
    attackRange: 28,
    attackDamage: 34,
    coreDamage: 3,
    scoreValue: 150,
    coinValue: 30,
    borderClass: 'border-red-500 ring-2 ring-amber-400/85',
    glowStyle: '0 0 28px rgba(244,63,94,0.98)',
    imgFilter: 'hue-rotate(-18deg) saturate(2.2) contrast(1.15)',
    wingColor: '#FB7185',
    boltColor: '#F43F5E',
    hpBarClass: 'from-strand-media via-amber-400 to-amber-300',
    badgeClass: 'bg-strand-media text-white',
    attackStyleLabel: 'Overload Beam (-34 HP) · -3 Core Breach!',
  },
};

function getWaveStageInfo(wave: number): {
  label: string;
  tier: AbilityTier;
  badgeClass: string;
} {
  if (wave <= 1) {
    return {
      label: 'Wave 1 · Easy',
      tier: 'foundation',
      badgeClass: 'border-emerald-400 bg-emerald-500/20 text-emerald-200',
    };
  }
  if (wave === 2) {
    return {
      label: 'Wave 2 · Medium',
      tier: 'foundation',
      badgeClass: 'border-amber-300 bg-amber-500/20 text-amber-200',
    };
  }
  if (wave === 3) {
    return {
      label: 'Wave 3 · Hard',
      tier: 'core',
      badgeClass: 'border-blue-300 bg-strand-systems/30 text-blue-100',
    };
  }
  return {
    label: `Wave ${wave} · Expert`,
    tier: 'stretch',
    badgeClass: 'border-red-400 bg-strand-media/30 text-red-100',
  };
}

function pickFlyTierForWave(wave: number): CyberFlyTier {
  const r = Math.random();
  if (wave <= 1) return r < 0.8 ? 'scout' : 'volt';
  if (wave === 2) return r < 0.35 ? 'scout' : r < 0.85 ? 'volt' : 'armour';
  if (wave === 3) return r < 0.18 ? 'scout' : r < 0.5 ? 'volt' : r < 0.88 ? 'armour' : 'boss';
  if (r < 0.12) return 'scout';
  if (r < 0.34) return 'volt';
  if (r < 0.68) return 'armour';
  return 'boss';
}

interface BugBusterDefenseGameProps {
  student: Student;
  gamification: PupilGamificationState;
  questions: QuickCurriculumQuestion[];
  mainTotalScore?: number;
  onBack: () => void;
}

export function BugBusterDefenseGame({
  student,
  gamification,
  questions,
  mainTotalScore = 0,
  onBack,
}: BugBusterDefenseGameProps) {
  const [running, setRunning] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [coreHp, setCoreHp] = useState(6);
  const maxCoreHp = 6;
  const [energy, setEnergy] = useState(65);
  const [wave, setWave] = useState(1);
  const [bugsZapped, setBugsZapped] = useState(0);
  const [turretsLost, setTurretsLost] = useState(0);
  const [score, setScore] = useState(0);
  const [popups, setPopups] = useState<ScorePopupItem[]>([]);
  const popupIdRef = useRef(1);
  const pushPopup = (text: string, x: number, y: number, tone: ScorePopupItem['tone'] = 'emerald') => {
    const id = popupIdRef.current++;
    setPopups((prev) => [...prev.slice(-5), { id, text, x, y, tone }]);
    window.setTimeout(() => {
      setPopups((prev) => prev.filter((item) => item.id !== id));
    }, 850);
  };
  const [bestScore, setBestScore] = useState(() => {
    const saved = gamification.gameHighScores?.bugBuster ?? 0;
    return saved > 0 ? saved : 0;
  });
  const [selectedKind, setSelectedKind] = useState<'laser' | 'firewall'>('laser');
  const [towers, setTowers] = useState<Tower[]>([
    { id: 1, lane: 1, col: 0, level: 1, kind: 'laser', hp: 75, maxHp: 75 },
  ]);
  const [bugs, setBugs] = useState<BugEnemy[]>([]);
  const [laserBeams, setLaserBeams] = useState<LaserBeamFx[]>([]);
  const [stingerShots, setStingerShots] = useState<EnemyStingerShot[]>([]);
  const [breachAlert, setBreachAlert] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState(
    'Cyber-flies attack your turrets with EMP stingers and slam your Reactor Core! Deploy turrets & answer Computing questions to survive.'
  );

  // Quiz recharge modal
  const [quizOpen, setQuizOpen] = useState(false);
  const [activeQ, setActiveQ] = useState<QuickCurriculumQuestion | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [quizFeedback, setQuizFeedback] = useState('');
  const [seenIds, setSeenIds] = useState<string[]>(() => gamification.seenQuestionIds ?? []);
  const [burstKey, setBurstKey] = useState(0);
  const [vfxTick, setVfxTick] = useState(0);
  const [hitShake, setHitShake] = useState(false);
  const [empCooldown, setEmpCooldown] = useState(0);
  const [manualZapCombo, setManualZapCombo] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [correctActions, setCorrectActions] = useState(0);
  const [totalActions, setTotalActions] = useState(0);

  const bugIdRef = useRef(1);
  const towerIdRef = useRef(10);
  const shotIdRef = useRef(1);
  const tickRef = useRef(0);
  const towersRef = useRef(towers);
  const bugsRef = useRef(bugs);
  const waveRef = useRef(wave);
  const bugsZappedRef = useRef(bugsZapped);
  const scoreRef = useRef(score);
  const streakRef = useRef(streak);

  useEffect(() => {
    towersRef.current = towers;
  }, [towers]);
  useEffect(() => {
    bugsRef.current = bugs;
  }, [bugs]);
  useEffect(() => {
    waveRef.current = wave;
  }, [wave]);
  useEffect(() => {
    bugsZappedRef.current = bugsZapped;
  }, [bugsZapped]);
  useEffect(() => {
    scoreRef.current = score;
  }, [score]);
  useEffect(() => {
    streakRef.current = streak;
  }, [streak]);

  const comboMultiplier = Math.min(5, Math.max(1, streak));
  const accuracyPct = totalActions > 0 ? Math.min(100, Math.round((correctActions / totalActions) * 100)) : 100;

  const stageInfo = useMemo(() => getWaveStageInfo(wave), [wave]);

  // Save best score live
  useEffect(() => {
    if (score > bestScore) setBestScore(score);
  }, [score, bestScore]);

  useEffect(() => {
    if (gameOver && score > 0) {
      dataService.recordMiniGameReward(student.code, 'bugBuster', score, 0, 0);
    }
  }, [gameOver, score, student.code]);

  // Auto-close recharge quiz ~1.5s after answering
  useEffect(() => {
    if (!quizOpen || picked === null) return;
    const t = window.setTimeout(() => {
      setQuizOpen(false);
      setPicked(null);
      setRunning(true);
    }, 1500);
    return () => window.clearTimeout(t);
  }, [quizOpen, picked]);

  const resetBattle = () => {
    tickRef.current = 0;
    const starter: Tower[] = [
      { id: ++towerIdRef.current, lane: 1, col: 0, level: 1, kind: 'laser', hp: 75, maxHp: 75 },
    ];
    towersRef.current = starter;
    bugsRef.current = [];
    streakRef.current = 0;
    setTowers(starter);
    setBugs([]);
    setLaserBeams([]);
    setStingerShots([]);
    setCoreHp(maxCoreHp);
    setEnergy(65);
    setWave(1);
    setBugsZapped(0);
    setTurretsLost(0);
    setScore(0);
    setManualZapCombo(0);
    setStreak(0);
    setBestStreak(0);
    setXpEarned(0);
    setCorrectActions(0);
    setTotalActions(0);
    setBreachAlert(null);
    setGameOver(false);
    setRunning(true);
    setStatusBanner('RED ALERT! Swarm incoming across all 3 neon lanes — protect the Reactor Core!');
    magicSoundFx.playSpellMatch(2);
    playArcadeCue('playArcadePowerUp');
  };

  // Main Real-Time Combat Loop (runs every 300ms for smooth futuristic action!)
  useEffect(() => {
    if (!running || gameOver || quizOpen) return;

    const timer = window.setInterval(() => {
      tickRef.current += 1;
      const curWave = waveRef.current;
      let nextTowers = towersRef.current.map((t) => ({ ...t, hitFlash: false }));
      let nextBugs: BugEnemy[] = bugsRef.current.map((b) => ({
        ...b,
        shieldFlashing: false,
        attackingVisual: false,
      }));

      // 1. Spawn cyber-flies on an escalating cadence (immediate action from tick 2!)
      const spawnInterval = Math.max(4, 9 - curWave);
      if (tickRef.current === 2 || tickRef.current % spawnInterval === 0) {
        const flyTier = pickFlyTierForWave(curWave);
        const cfg = CYBER_FLY_TYPES[flyTier];
        const lane = Math.floor(Math.random() * 3);
        const scaledHp = Math.round((cfg.baseHp + (curWave - 1) * 1.4) * 10) / 10;
        nextBugs.push({
          id: bugIdRef.current++,
          lane,
          x: 96,
          hp: scaledHp,
          maxHp: scaledHp,
          flyTier,
          attackCooldown: 1,
          shieldFlashing: false,
          attackingVisual: false,
        });

        // Wave 3+ occasionally launches a synchronized flanker in another lane!
        if (curWave >= 3 && Math.random() < 0.38) {
          const flankLane = (lane + 1 + Math.floor(Math.random() * 2)) % 3;
          const flankTier = curWave >= 4 && Math.random() < 0.3 ? 'armour' : 'volt';
          const fCfg = CYBER_FLY_TYPES[flankTier];
          nextBugs.push({
            id: bugIdRef.current++,
            lane: flankLane,
            x: 98,
            hp: fCfg.baseHp,
            maxHp: fCfg.baseHp,
            flyTier: flankTier,
            attackCooldown: 2,
            shieldFlashing: false,
            attackingVisual: false,
          });
        }
      }

      // 2. Turrets fire laser beams & firewall pulses at the closest fly in their lane
      const firedBeams: LaserBeamFx[] = [];
      let killedThisTick = 0;
      let coinsThisTick = 0;
      let scoreThisTick = 0;

      nextTowers.forEach((tower) => {
        const towerX = COL_X[tower.col];
        const laneBugs = nextBugs
          .filter((b) => b.lane === tower.lane && b.hp > 0 && b.x >= towerX - 3)
          .sort((a, b) => a.x - b.x);
        const target = laneBugs[0];
        if (!target) return;

        const cfg = CYBER_FLY_TYPES[target.flyTier];
        // Laser turret fires high damage (reduced by fly laser resistance); Firewall Piercer ignores 50% of resistance!
        const rawDamage =
          tower.kind === 'laser'
            ? 1.55 + (tower.level - 1) * 0.75
            : 1.05 + (tower.level - 1) * 0.55;
        const effectiveResist =
          tower.kind === 'firewall' ? cfg.laserResist * 0.45 : cfg.laserResist;
        const actualDamage = Math.max(0.35, rawDamage * (1 - effectiveResist));

        target.hp -= actualDamage;
        if (effectiveResist >= 0.25) {
          target.shieldFlashing = true;
        }
        firedBeams.push({
          lane: tower.lane,
          fromX: towerX + 3,
          toX: target.x,
          color: tower.kind === 'laser' ? '#38BDF8' : '#34D399',
        });
      });

      // Remove destroyed bugs & collect rewards
      const survivors: BugEnemy[] = [];
      for (const b of nextBugs) {
        if (b.hp <= 0) {
          const cfg = CYBER_FLY_TYPES[b.flyTier];
          killedThisTick += 1;
          coinsThisTick += cfg.coinValue;
          scoreThisTick += cfg.scoreValue;
        } else {
          survivors.push(b);
        }
      }
      nextBugs = survivors;

      // 3. Surviving cyber-flies advance AND actively attack turrets in their path!
      const firedStingers: EnemyStingerShot[] = [];
      let destroyedTurretsThisTick = 0;
      let coreDamageThisTick = 0;
      let breachFlyName = '';

      const remainingBugs: BugEnemy[] = [];
      for (const bug of nextBugs) {
        const cfg = CYBER_FLY_TYPES[bug.flyTier];
        // Check if there is an active turret ahead of this fly in the same lane
        const blockingTower = nextTowers
          .filter((t) => t.lane === bug.lane && t.hp > 0 && COL_X[t.col] <= bug.x + 2)
          .sort((a, b) => COL_X[b.col] - COL_X[a.col])[0];

        const towerX = blockingTower ? COL_X[blockingTower.col] : -99;
        const distToTower = blockingTower ? bug.x - towerX : 999;

        // If within attack range of a turret, fire EMP stinger / bite it!
        if (blockingTower && distToTower <= cfg.attackRange) {
          if (bug.attackCooldown <= 0) {
            blockingTower.hp -= cfg.attackDamage;
            blockingTower.hitFlash = true;
            bug.attackingVisual = true;
            bug.attackCooldown = cfg.tier === 'boss' ? 2 : 3;
            firedStingers.push({
              id: shotIdRef.current++,
              lane: bug.lane,
              fromX: bug.x,
              toX: towerX + 2,
              color: cfg.boltColor,
            });
          } else {
            bug.attackCooldown -= 1;
          }

          // Slow creep forward if still outside melee contact, stop right in front of turret
          if (distToTower > 7) {
            bug.x -= cfg.speed * 0.45;
          }
          remainingBugs.push(bug);
        } else {
          // Advance towards the Reactor Core
          const waveSpeedMult = 1 + (curWave - 1) * 0.1;
          bug.x -= cfg.speed * waveSpeedMult;
          if (bug.attackCooldown > 0) bug.attackCooldown -= 1;

          if (bug.x <= 4) {
            coreDamageThisTick += cfg.coreDamage;
            breachFlyName = cfg.name;
          } else {
            remainingBugs.push(bug);
          }
        }
      }

      // Remove destroyed turrets
      const survivingTowers = nextTowers.filter((t) => {
        if (t.hp <= 0) {
          destroyedTurretsThisTick += 1;
          return false;
        }
        return true;
      });

      // Commit state updates cleanly
      towersRef.current = survivingTowers;
      bugsRef.current = remainingBugs;
      setTowers(survivingTowers);
      setBugs(remainingBugs);
      setLaserBeams(firedBeams);
      setStingerShots(firedStingers);

      // Slow passive trickling energy so player MUST answer questions to hold back higher waves
      if (tickRef.current % 5 === 0) {
        setEnergy((e) => Math.min(180, e + 3));
      }

      if (killedThisTick > 0) {
        const nextStreak = streakRef.current + killedThisTick;
        const mult = Math.min(5, Math.max(1, nextStreak));
        const xpGain = killedThisTick * 10 * mult;
        streakRef.current = nextStreak;
        setStreak(nextStreak);
        setBestStreak((b) => Math.max(b, nextStreak));
        setXpEarned((xp) => xp + xpGain);
        setCorrectActions((c) => c + killedThisTick);
        setTotalActions((t) => t + killedThisTick);
        magicSoundFx.playSpellMatch(2);
        playArcadeCue('playArcadeCombo', mult);
        setVfxTick((v) => v + 1);
        pushPopup(
          mult >= 2 ? `+${xpGain} XP · ×${mult}` : `+${xpGain} XP`,
          58 + Math.random() * 24,
          24 + Math.random() * 52,
          mult >= 3 ? 'amber' : 'emerald'
        );
        setBugsZapped((z) => {
          const updated = z + killedThisTick;
          const nextWave = Math.min(6, Math.floor(updated / 6) + 1);
          if (nextWave > waveRef.current) {
            setWave(nextWave);
            setBurstKey((k) => k + 1);
            playArcadeCue('playArcadePowerUp');
            setStatusBanner(
              `WAVE ${nextWave} INCOMING! Stronger laser-resistant cyber-flies have entered the fortress!`
            );
          }
          return updated;
        });
        setScore((s) => s + scoreThisTick * mult);
        setEnergy((e) => Math.min(180, e + killedThisTick * 5));
        dataService.recordGamifiedCorrectAnswer(student.code, {
          bonusCoins: coinsThisTick,
          bonusGems: killedThisTick >= 2 ? 1 : 0,
        });
      }

      if (destroyedTurretsThisTick > 0) {
        magicSoundFx.playGentleMiss();
        playArcadeCue('playArcadeImpact');
        streakRef.current = 0;
        setStreak(0);
        setTotalActions((t) => t + destroyedTurretsThisTick);
        setTurretsLost((l) => l + destroyedTurretsThisTick);
        setHitShake(true);
        window.setTimeout(() => setHitShake(false), 380);
        setStatusBanner(
          `TURRET DESTROYED! Cyber-flies blasted down ${destroyedTurretsThisTick} defence turret${
            destroyedTurretsThisTick > 1 ? 's' : ''
          } — redeploy or repair quickly!`
        );
      }

      if (coreDamageThisTick > 0) {
        magicSoundFx.playGentleMiss();
        playArcadeCue('playArcadeImpact');
        streakRef.current = 0;
        setStreak(0);
        setTotalActions((t) => t + 1);
        setHitShake(true);
        window.setTimeout(() => setHitShake(false), 450);
        setBreachAlert(`${breachFlyName} breached the Reactor Core (-${coreDamageThisTick} Integrity)!`);
        window.setTimeout(() => setBreachAlert(null), 1800);
        setCoreHp((prev) => {
          const next = Math.max(0, prev - coreDamageThisTick);
          if (next <= 0) {
            setGameOver(true);
            setRunning(false);
            if (bugsZappedRef.current >= 6) {
              playArcadeCue('playArcadeVictory');
            }
            setStatusBanner('REACTOR CORE OVERLOADED! The cyber-flies breached your fortress.');
          }
          return next;
        });
      }
    }, 300);

    return () => window.clearInterval(timer);
  }, [running, gameOver, quizOpen, student.code]);

  const handleTileClick = (lane: number, col: number) => {
    if (gameOver) return;
    const existing = towers.find((t) => t.lane === lane && t.col === col);
    if (existing) {
      const needsRepair = existing.hp < existing.maxHp;
      const canUpgrade = existing.level < 3;
      if (!needsRepair && !canUpgrade) {
        setStatusBanner('This turret is already at Max Lv 3 and 100% Integrity!');
        return;
      }
      const cost = 25;
      if (energy < cost) {
        setStatusBanner('Need 25 Energy to repair/upgrade! Tap "Recharge Energy (+45)" to answer a Computing question.');
        return;
      }
      setEnergy((e) => e - cost);
      const nextLevel = canUpgrade ? existing.level + 1 : existing.level;
      const nextMaxHp = (existing.kind === 'firewall' ? 115 : 75) + (nextLevel - 1) * 25;
      const updated = towers.map((t) =>
        t.id === existing.id
          ? { ...t, level: nextLevel, maxHp: nextMaxHp, hp: nextMaxHp, hitFlash: false }
          : t
      );
      towersRef.current = updated;
      setTowers(updated);
      magicSoundFx.playSpellMatch(3);
      setVfxTick((v) => v + 1);
      setStatusBanner(
        canUpgrade
          ? `Turret upgraded to Lv ${nextLevel} & fully repaired (${nextMaxHp} HP)!`
          : `Turret repaired back to 100% Integrity (${nextMaxHp} HP)!`
      );
      return;
    }

    const deployCost = selectedKind === 'laser' ? 30 : 35;
    if (energy < deployCost) {
      setStatusBanner(
        `Need ${deployCost} Energy to deploy! Answer a Computing question to recharge +45 Energy.`
      );
      return;
    }
    setEnergy((e) => e - deployCost);
    const maxHp = selectedKind === 'firewall' ? 115 : 75;
    const newTower: Tower = {
      id: ++towerIdRef.current,
      lane,
      col,
      level: 1,
      kind: selectedKind,
      hp: maxHp,
      maxHp,
    };
    const updated = [...towers, newTower];
    towersRef.current = updated;
    setTowers(updated);
    magicSoundFx.playSpellMatch(2);
    setStatusBanner(
      selectedKind === 'firewall'
        ? 'Shield Firewall deployed! Heavy 115 HP armour + pierces cyber-fly laser shields.'
        : 'Plasma Laser deployed! High-beam firepower against incoming cyber-flies.'
    );
  };

  const openEnergyQuiz = () => {
    const pickedRes = pickNextUnseenQuestion(questions, seenIds, stageInfo.tier, activeQ?.id);
    if (!pickedRes?.question) return;
    setActiveQ(pickedRes.question);
    setPicked(null);
    setQuizFeedback('');
    setQuizOpen(true);
    setRunning(false);
  };

  const answerEnergyQuiz = (idx: number) => {
    if (!activeQ || picked !== null) return;
    setPicked(idx);
    const nextSeen = seenIds.includes(activeQ.id) ? seenIds : [...seenIds, activeQ.id];
    setSeenIds(nextSeen);

    if (idx === activeQ.correctIndex) {
      magicSoundFx.playVictoryFanfare();
      playArcadeCue('playArcadePowerUp');
      const nextStreak = streakRef.current + 1;
      streakRef.current = nextStreak;
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      setXpEarned((xp) => xp + 25);
      setCorrectActions((c) => c + 1);
      setTotalActions((t) => t + 1);
      pushPopup('+25 XP · RECHARGE', 50, 32, 'amber');
      setEnergy((e) => Math.min(180, e + 45));
      setScore((s) => s + 30);
      // Bonus: Restore +15 HP to all surviving turrets!
      setTowers((prev) => {
        const healed = prev.map((t) => ({ ...t, hp: Math.min(t.maxHp, t.hp + 15) }));
        towersRef.current = healed;
        return healed;
      });
      dataService.recordGamifiedCorrectAnswer(student.code, {
        bonusCoins: 15,
        bonusGems: 1,
        questionId: activeQ.id,
        difficulty: activeQ.difficulty,
      });
      setQuizFeedback(
        'Right answer! +45 Energy recharged, +15 HP nano-repair to all turrets, +25 XP, and +15 Points!'
      );
    } else {
      dataService.recordGamifiedWrongAnswer(student.code, activeQ.id);
      magicSoundFx.playGentleMiss();
      playArcadeCue('playArcadeImpact');
      streakRef.current = 0;
      setStreak(0);
      setTotalActions((t) => t + 1);
      setEnergy((e) => Math.min(180, e + 15));
      setQuizFeedback('Good try! +15 emergency backup Energy added — read the Computing tip below.');
    }
  };

  useEffect(() => {
    if (empCooldown <= 0 || !running || gameOver) return;
    const t = window.setTimeout(() => setEmpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [empCooldown, running, gameOver]);

  const handleManualZapBug = (bugId: number) => {
    if (!running || gameOver) return;
    const target = bugsRef.current.find((b) => b.id === bugId);
    if (!target) return;
    magicSoundFx.playLaserZap();
    setVfxTick((v) => v + 1);
    const nextCombo = manualZapCombo + 1;
    setManualZapCombo(nextCombo);
    const manualDamage = 3.2;
    const nextHp = target.hp - manualDamage;

    setLaserBeams((prev) => [
      ...prev.slice(-8),
      { lane: target.lane, fromX: 4, toX: target.x, color: '#38BDF8' },
    ]);
    window.setTimeout(() => {
      setLaserBeams((prev) => prev.filter((b) => !(b.lane === target.lane && b.toX === target.x && b.color === '#38BDF8')));
    }, 150);

    if (nextHp <= 0) {
      const cfg = CYBER_FLY_TYPES[target.flyTier];
      const nextList = bugsRef.current.filter((b) => b.id !== bugId);
      bugsRef.current = nextList;
      setBugs(nextList);
      setBugsZapped((z) => {
        const nz = z + 1;
        bugsZappedRef.current = nz;
        return nz;
      });
      const nextStreak = streakRef.current + 1;
      const mult = Math.min(5, Math.max(1, nextStreak));
      const xpGain = 10 * mult;
      streakRef.current = nextStreak;
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      setXpEarned((xp) => xp + xpGain);
      setCorrectActions((c) => c + 1);
      setTotalActions((t) => t + 1);
      const bonus = cfg.scoreValue * mult + Math.min(nextCombo, 8) * 3;
      setScore((s) => {
        const ns = s + bonus;
        scoreRef.current = ns;
        if (ns > bestScore) setBestScore(ns);
        return ns;
      });
      setEnergy((e) => Math.min(180, e + 6));
      setStatusBanner(`Direct Blast! ${cfg.name} destroyed (+${bonus} pts, +${xpGain} XP, ×${mult})`);
      magicSoundFx.playComboRise(Math.min(8, nextCombo));
      playArcadeCue('playArcadeCombo', mult);
    } else {
      const nextList = bugsRef.current.map((b) =>
        b.id === bugId ? { ...b, hp: nextHp, shieldFlashing: true } : b
      );
      bugsRef.current = nextList;
      setBugs(nextList);
      window.setTimeout(() => {
        setBugs((prev) => prev.map((b) => (b.id === bugId ? { ...b, shieldFlashing: false } : b)));
      }, 140);
    }
  };

  const triggerEmpWave = () => {
    if (!running || gameOver || empCooldown > 0) return;
    setEmpCooldown(10);
    magicSoundFx.playEmpWave();
    setVfxTick((v) => v + 1);
    setHitShake(true);
    window.setTimeout(() => setHitShake(false), 240);

    let defeated = 0;
    const survivors: BugEnemy[] = [];
    for (const b of bugsRef.current) {
      const hpAfter = b.hp - 5.5;
      if (hpAfter <= 0) {
        defeated++;
        const cfg = CYBER_FLY_TYPES[b.flyTier];
        setScore((s) => s + cfg.scoreValue);
      } else {
        survivors.push({ ...b, hp: hpAfter, x: Math.min(95, b.x + 14), shieldFlashing: true });
      }
    }
    bugsRef.current = survivors;
    setBugs(survivors);
    if (defeated > 0) {
      setBugsZapped((z) => z + defeated);
      magicSoundFx.playWaveClear();
    }
    setStatusBanner(`EMP Pulse fired! Pushed back ${survivors.length} bugs & zapped ${defeated}!`);
  };

  useEffect(() => {
    const onSpace = (e: KeyboardEvent) => {
      if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && !gameOver && !quizOpen && (running || bugs.length > 0)) {
        e.preventDefault();
        setRunning((r) => !r);
        return;
      }
      if (e.key === '1' && !quizOpen) {
        setSelectedKind('laser');
        return;
      }
      if (e.key === '2' && !quizOpen) {
        setSelectedKind('firewall');
        return;
      }
      if (e.code === 'Space' && running && !gameOver && !quizOpen) {
        e.preventDefault();
        triggerEmpWave();
      }
    };
    window.addEventListener('keydown', onSpace);
    return () => window.removeEventListener('keydown', onSpace);
  });

  const corePct = Math.round((coreHp / maxCoreHp) * 100);

  return (
    <div className="flex flex-1 flex-col gap-2.5" data-custom-sfx="true">
      <CelebrationBurst triggerKey={burstKey} />

      {/* Compact Cyber-Command Top HUD (Maximizes Battlefield Viewport) */}
      <section className="rounded-2xl border border-blue-400/40 bg-slate-900/95 px-3 py-2 text-white flex flex-wrap items-center justify-between gap-2 shadow-lg">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="studio-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 text-xs font-extrabold text-white hover:bg-white/20 shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Hub</span>
          </button>
          <span
            className={`pointer-events-none select-none rounded-lg border px-2 py-0.5 font-mono text-xs font-extrabold shrink-0 ${stageInfo.badgeClass}`}
          >
            {stageInfo.label}
          </span>
        </div>

        <GameTelemetryBar
          compact
          combo={comboMultiplier}
          xpEarned={xpEarned}
          items={[
            {
              label: 'Score',
              value: score,
              tone: 'emerald',
              icon: <Trophy className="h-3.5 w-3.5 text-amber-300" />,
            },
            {
              label: 'Energy',
              value: `${energy}⚡`,
              tone: 'amber',
              icon: <Zap className="h-3.5 w-3.5 text-amber-300" />,
            },
            {
              label: 'Best',
              value: bestScore,
              tone: 'blue',
              hideBelowSm: true,
            },
            {
              label: 'Total',
              value: mainTotalScore,
              tone: 'blue',
              icon: <Star className="h-3.5 w-3.5 text-blue-300 fill-blue-300" />,
              hideBelowSm: true,
            },
          ]}
        />

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (running) setRunning(false);
              setShowHowToPlay(true);
            }}
            className="studio-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 text-xs font-extrabold text-amber-200 hover:bg-amber-500/25"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">How to Play</span>
          </button>
        </div>
      </section>

      {/* Main Futuristic Tactical Arena */}
      <section className="house-card-emerald bg-slate-950 p-3 sm:p-4 space-y-3 text-white flex-1 flex flex-col">
        {/* Tactical Status + Controls Strip */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          {/* Reactor Core Health Bar */}
          <div className="lg:col-span-4 rounded-2xl border border-strand-programming/45 bg-slate-900/90 p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="inline-flex items-center gap-1.5 text-emerald-200">
                <HeartPulse className={`h-4 w-4 ${coreHp <= 2 ? 'text-strand-media animate-pulse' : 'text-strand-programming'}`} />
                Reactor Core Shield
              </span>
              <span
                className={`font-mono tabular-nums ${
                  coreHp <= 2 ? 'text-red-400' : coreHp <= 4 ? 'text-amber-300' : 'text-emerald-300'
                }`}
              >
                {coreHp}/{maxCoreHp} ({corePct}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800 border border-white/10">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  coreHp <= 2
                    ? 'bg-gradient-to-r from-strand-media to-red-400'
                    : coreHp <= 4
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
                      : 'bg-gradient-to-r from-emerald-500 to-emerald-400'
                }`}
                style={{ width: `${corePct}%` }}
              />
            </div>
          </div>

          {/* Turret Build Selector + Energy Recharge */}
          <div className="lg:col-span-8 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedKind('laser')}
                className={`studio-btn-sm inline-flex items-center gap-1.5 rounded-xl border-2 px-3 text-xs font-extrabold transition-all ${
                  selectedKind === 'laser'
                    ? 'border-strand-programming bg-strand-programming-deep text-white shadow-[0_0_16px_rgba(15,139,109,0.45)]'
                    : 'border-slate-600 bg-slate-900 text-slate-100 hover:border-emerald-400'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5 text-emerald-300" />
                1. Plasma Laser (30⚡)
              </button>

              <button
                type="button"
                onClick={() => setSelectedKind('firewall')}
                className={`studio-btn-sm inline-flex items-center gap-1.5 rounded-xl border-2 px-3 text-xs font-extrabold transition-all ${
                  selectedKind === 'firewall'
                    ? 'border-strand-systems bg-strand-systems-deep text-white shadow-[0_0_16px_rgba(37,84,212,0.45)]'
                    : 'border-slate-600 bg-slate-900 text-slate-100 hover:border-blue-400'
                }`}
              >
                <Shield className="h-3.5 w-3.5 text-blue-300" />
                2. Shield Piercer (35⚡)
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!running || gameOver || empCooldown > 0}
                onClick={triggerEmpWave}
                className="studio-btn-sm inline-flex items-center gap-1.5 rounded-xl border-2 border-strand-systems bg-strand-systems-deep px-3 text-xs font-extrabold text-white hover:bg-strand-systems disabled:border-slate-700 disabled:bg-slate-800 disabled:text-slate-300 disabled:opacity-80"
                title="Fire EMP Wave (Spacebar) to stun & push back all bugs"
              >
                <Zap className="h-3.5 w-3.5 text-amber-300" />
                <span>{empCooldown > 0 ? `EMP (${empCooldown}s)` : 'EMP Pulse (Space)'}</span>
              </button>
              <button
                type="button"
                disabled={gameOver}
                onClick={openEnergyQuiz}
                className="aaa-bevel-btn aaa-btn-gold studio-btn-sm px-3.5 text-xs"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Recharge +45⚡ &amp; Heal</span>
              </button>
              {!running && !gameOver && bugs.length === 0 ? (
                <button
                  type="button"
                  onClick={resetBattle}
                  className="aaa-bevel-btn aaa-btn-green studio-btn-sm px-4 text-xs"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Start Defence</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  disabled={gameOver}
                  className="studio-btn-sm inline-flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800 px-3 text-xs font-extrabold text-slate-200 hover:bg-slate-700"
                >
                  {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{running ? 'Pause' : 'Resume'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Status / Breach Warning Banner */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
            breachAlert
              ? 'border-red-500 bg-strand-media/30 text-red-100 animate-pulse'
              : 'border-emerald-500/30 bg-slate-900/80 text-emerald-100'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {breachAlert ? (
              <ShieldAlert className="h-4 w-4 text-red-300 shrink-0" />
            ) : (
              <Wrench className="h-4 w-4 text-emerald-300 shrink-0" />
            )}
            <span>{breachAlert || statusBanner}</span>
          </span>
          <span className="font-mono text-xs text-slate-400">
            Zapped: {bugsZapped} · Turrets Lost: {turretsLost}
          </span>
        </div>

        {/* Futuristic 3-Lane Cyber-Fortress Combat Stage */}
        <div
          className={`relative overflow-hidden rounded-2xl border-2 select-none shadow-[0_0_40px_rgba(37,84,212,0.3)] ${
            breachAlert ? 'border-red-500' : 'border-emerald-400/50'
          } ${hitShake ? 'animate-gentle-shake' : ''}`}
        >
          {/* Futuristic Fortress Background + Holographic Grid Overlay */}
          <img
            src={BUG_BUSTER_ARENA_BG}
            alt="Futuristic Cyber-Fortress Defence Lanes"
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(56,189,248,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.12) 1px, transparent 1px)',
              backgroundSize: '36px 36px',
            }}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-arcade-surface/90 via-slate-950/65 to-slate-950/85" />

          {/* Red Breach Flash Overlay */}
          {breachAlert && (
            <div className="pointer-events-none absolute inset-0 z-20 bg-strand-media/25 ring-4 ring-inset ring-red-500 animate-pulse" />
          )}

          {/* Live Particle Impact Engine */}
          <CinematicVfxCanvas
            mode="crack"
            burstNonce={vfxTick}
            colors={['#38BDF8', '#34D399', '#F59E0B', '#F43F5E']}
            className="absolute inset-0 z-20"
          />
          <RetinaParticleCanvas
            burstNonce={vfxTick}
            colors={['#F59E0B', '#38BDF8', '#34D399', '#1E3A8A']}
          />
          <FloatingScorePopups popups={popups} />

          {/* Left Reactor Core Energy Barrier */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 left-0 z-10 w-8 border-r-2 flex flex-col items-center justify-center ${
              coreHp <= 2
                ? 'border-red-400 bg-gradient-to-r from-strand-media/55 to-transparent'
                : 'border-emerald-400 bg-gradient-to-r from-emerald-500/35 to-transparent'
            }`}
          >
            <span className="-rotate-90 whitespace-nowrap font-mono text-xs font-black tracking-[0.2em] text-emerald-100">
              REACTOR CORE
            </span>
          </div>

          {/* 3 Neon Defence Lanes */}
          <div className="relative z-10 divide-y divide-emerald-400/25 pl-8">
            {[0, 1, 2].map((lane) => {
              const laneBugs = bugs.filter((b) => b.lane === lane);
              const laneBeams = laserBeams.filter((b) => b.lane === lane);
              const laneStingers = stingerShots.filter((s) => s.lane === lane);
              return (
                <div key={lane} className="relative h-36 sm:h-44 lg:h-48 w-full">
                  {/* Lane Label */}
                  <span className="pointer-events-none absolute left-2 top-1.5 font-mono text-xs font-extrabold text-emerald-300/75">
                    Lane 0{lane + 1}
                  </span>

                  {/* 4 Deployable Turret Pads per Lane */}
                  {[0, 1, 2, 3].map((col) => {
                    const tower = towers.find((t) => t.lane === lane && t.col === col);
                    const hpPct = tower ? Math.max(0, Math.round((tower.hp / tower.maxHp) * 100)) : 0;
                    return (
                      <button
                        key={col}
                        type="button"
                        onClick={() => handleTileClick(lane, col)}
                        style={{ left: `${COL_X[col]}%` }}
                        title={
                          tower
                            ? `${tower.kind === 'firewall' ? 'Shield Piercer' : 'Plasma Laser'} Lv ${tower.level} (${Math.round(tower.hp)}/${tower.maxHp} HP) — Click to Repair/Upgrade (25⚡)`
                            : `Click to deploy ${selectedKind === 'firewall' ? 'Shield Piercer (35⚡)' : 'Plasma Laser (30⚡)'}`
                        }
                        className={`group absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-20 w-16 sm:w-20 flex-col items-center justify-center rounded-2xl border-2 transition-all ${
                          tower
                            ? tower.hitFlash
                              ? 'border-red-400 bg-strand-media/35 shadow-[0_0_22px_rgba(224,78,50,0.85)] scale-95'
                              : tower.kind === 'firewall'
                                ? 'border-emerald-400 bg-emerald-950/80 shadow-[0_0_16px_rgba(15,139,109,0.45)]'
                                : 'border-emerald-400 bg-blue-950/80 shadow-[0_0_16px_rgba(37,84,212,0.45)]'
                            : 'border-dashed border-emerald-400/35 bg-slate-900/45 hover:border-emerald-300 hover:bg-emerald-500/15'
                        }`}
                      >
                        {tower ? (
                          <>
                            <TurretSpriteSvg
                              kind={tower.kind}
                              level={tower.level}
                              hitFlash={tower.hitFlash}
                            />
                            <span className="font-mono text-xs font-black text-white leading-none">
                              Lv{tower.level} · {hpPct}%
                            </span>
                            <div className="mt-1 h-1.5 w-12 overflow-hidden rounded-full bg-slate-950/90">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  hpPct <= 35
                                    ? 'bg-strand-media'
                                    : hpPct <= 65
                                      ? 'bg-amber-400'
                                      : 'bg-emerald-400'
                                }`}
                                style={{ width: `${hpPct}%` }}
                              />
                            </div>
                          </>
                        ) : (
                          <span className="font-mono text-xs font-bold text-emerald-200/70 group-hover:text-white text-center leading-tight px-1">
                            + Deploy
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {/* Player Turret Laser Beams */}
                  {laneBeams.map((beam, i) => (
                    <div
                      key={`beam-${i}`}
                      style={{
                        left: `${beam.fromX}%`,
                        width: `${Math.max(4, beam.toX - beam.fromX)}%`,
                        backgroundColor: beam.color,
                        boxShadow: `0 0 12px ${beam.color}, 0 0 24px ${beam.color}`,
                      }}
                      className="pointer-events-none absolute top-1/2 -translate-y-1/2 h-1.5 rounded-full opacity-95"
                    />
                  ))}

                  {/* Enemy Insect EMP Stinger Bolts Firing Back at Turrets! */}
                  {laneStingers.map((shot) => (
                    <div
                      key={shot.id}
                      style={{
                        left: `${Math.min(shot.toX, shot.fromX)}%`,
                        width: `${Math.max(4, Math.abs(shot.fromX - shot.toX))}%`,
                        backgroundColor: shot.color,
                        boxShadow: `0 0 14px ${shot.color}`,
                      }}
                      className="pointer-events-none absolute top-[58%] h-2 rounded-full opacity-95 animate-pulse"
                    />
                  ))}

                  {/* Futuristic Coloured Laser-Resistant Cyber-Flies (Click/Tap to Zap!) */}
                  {laneBugs.map((bug) => {
                    const cfg = CYBER_FLY_TYPES[bug.flyTier];
                    const hpPct = Math.max(0, Math.round((bug.hp / bug.maxHp) * 100));
                    return (
                      <button
                        key={bug.id}
                        type="button"
                        onClick={() => {
                          handleManualZapBug(bug.id);
                          pushPopup('ZAP!', Math.max(12, Math.min(90, bug.x)), lane === 0 ? 18 : lane === 1 ? 50 : 82, 'amber');
                        }}
                        style={{
                          left: `${Math.max(4, Math.min(95, bug.x))}%`,
                          transition: 'left 290ms linear',
                        }}
                        title={`Tap/Click to blast ${cfg.name}!`}
                        className="pointer-events-auto cursor-crosshair absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center active:scale-90 focus:outline-none z-20"
                      >
                        <span
                          className={`mb-0.5 rounded px-1.5 py-0.5 font-mono text-xs font-black shadow ${cfg.badgeClass}`}
                        >
                          {cfg.difficultyLabel} · {cfg.resistLabel}
                        </span>
                        <div
                          style={{ boxShadow: cfg.glowStyle }}
                          className={`relative flex items-center justify-center rounded-full border-2 bg-slate-950/90 p-1 ${cfg.borderClass} ${
                            bug.flyTier === 'boss' ? 'h-14 w-14' : 'h-12 w-12'
                          } ${bug.shieldFlashing ? 'ring-4 ring-emerald-300/90 scale-105' : ''} ${
                            bug.attackingVisual ? 'scale-110 ring-4 ring-red-500' : ''
                          }`}
                        >
                          <img
                            src={BUG_BUSTER_GLITCH_BUG}
                            alt={cfg.name}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            decoding="async"
                            style={{ filter: cfg.imgFilter }}
                            className="h-full w-full rounded-full object-cover"
                          />
                        </div>
                        <div className="mt-1 h-1.5 w-14 overflow-hidden rounded-full bg-slate-900 border border-white/20">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${cfg.hpBarClass}`}
                            style={{ width: `${hpPct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* Start / How to Play Overlay */}
          {(showHowToPlay || (!running && !gameOver && bugs.length === 0)) && (
            <GameOverlayCard
              eyebrow={showHowToPlay ? 'Game Guide' : 'Mission Briefing'}
              title="Defend the Cyber Fortress!"
              description="Stop glitch bugs before they reach your Reactor Core by combining auto-turrets, direct blasts, and Computing energy recharges."
              accent="emerald"
              icon={
                showHowToPlay ? (
                  <HelpCircle className="h-7 w-7 text-blue-300" />
                ) : (
                  <Bug className="h-7 w-7 text-emerald-300" />
                )
              }
              howToPlay={BUG_BUSTER_HOW_TO_PLAY}
            >
              {showHowToPlay && bugs.length > 0 && !gameOver ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowHowToPlay(false);
                    setRunning(true);
                  }}
                  className="aaa-bevel-btn aaa-btn-green studio-btn-lg px-6 text-sm"
                >
                  <Play className="h-4 w-4" />
                  <span>Resume Defence</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setShowHowToPlay(false);
                    resetBattle();
                  }}
                  className="aaa-bevel-btn aaa-btn-green studio-btn-lg px-6 text-sm"
                >
                  <Play className="h-4 w-4" />
                  <span>Launch Wave 1 Defence!</span>
                </button>
              )}
              <button
                type="button"
                onClick={onBack}
                className="studio-btn-lg rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-extrabold text-white hover:bg-white/20"
              >
                Back to Hub
              </button>
            </GameOverlayCard>
          )}

          {/* Pause Overlay */}
          {!showHowToPlay && !running && !gameOver && bugs.length > 0 && !quizOpen && (
            <GameOverlayCard
              eyebrow="Game Paused"
              title="Fortress Defences Holding"
              description="Press P, Esc, or Resume Defence to continue fighting off incoming cyber-flies."
              accent="amber"
              icon={<Pause className="h-8 w-8 text-amber-300" />}
            >
              <button
                type="button"
                onClick={() => setRunning(true)}
                className="aaa-bevel-btn aaa-btn-green studio-btn-lg px-6 text-sm"
              >
                <Play className="h-4 w-4" />
                <span>Resume Defence</span>
              </button>
              <button
                type="button"
                onClick={onBack}
                className="studio-btn-lg rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-extrabold text-white hover:bg-white/20"
              >
                Back to Hub
              </button>
            </GameOverlayCard>
          )}

          {/* REAL GAME OVER — DEFENCE BREACHED CINEMATIC OVERLAY */}
          {gameOver && (
            <GameOverlayCard
              eyebrow="Round Complete · Reactor Core Breached"
              title={`Final Score: ${score} pts`}
              description="Tip: Use Shield Piercer turrets against Cobalt & Crimson flies, and tap Recharge +45⚡ & Heal to keep your turrets alive!"
              accent={bugsZapped >= 6 ? 'amber' : 'rose'}
              icon={
                bugsZapped >= 6 ? (
                  <Trophy className="h-8 w-8 text-amber-300" />
                ) : (
                  <AlertTriangle className="h-8 w-8 text-red-400" />
                )
              }
              stats={[
                { label: 'Final Score', value: score, tone: 'emerald' },
                { label: 'Best Streak', value: `×${Math.min(5, Math.max(1, bestStreak))}`, tone: 'amber' },
                { label: 'Accuracy', value: `${accuracyPct}%`, tone: 'blue' },
                { label: 'XP Earned', value: `+${xpEarned} XP`, tone: 'amber' },
              ]}
            >
              <button
                type="button"
                onClick={resetBattle}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border-b-4 border-amber-600 bg-amber-400 px-6 text-sm font-black text-slate-950 shadow-lg transition-all hover:bg-amber-300 active:border-b-0 active:translate-y-[3px]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={onBack}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border-b-4 border-blue-950 bg-blue-900 px-6 text-sm font-black text-white shadow-lg transition-all hover:bg-blue-800 active:border-b-0 active:translate-y-[3px]"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Arcade</span>
              </button>
            </GameOverlayCard>
          )}
        </div>

        {/* Cyber-Fly Intelligence Codex (Easy -> Hard -> Boss) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
          {(['scout', 'volt', 'armour', 'boss'] as const).map((tier) => {
            const cfg = CYBER_FLY_TYPES[tier];
            return (
              <div
                key={tier}
                className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900/90 p-2.5 min-w-0"
              >
                <div
                  className={`h-10 w-10 shrink-0 rounded-full border-2 p-0.5 ${cfg.borderClass}`}
                >
                  <img
                    src={BUG_BUSTER_GLITCH_BUG}
                    alt={cfg.name}
                    loading="lazy"
                    decoding="async"
                    style={{ filter: cfg.imgFilter }}
                    className="h-full w-full rounded-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-extrabold text-white">{cfg.name}</span>
                  </div>
                  <p className="text-xs font-bold text-emerald-300 truncate">
                    {cfg.difficultyLabel} · {cfg.resistLabel}
                  </p>
                  <p className="text-xs text-slate-400 truncate">{cfg.attackStyleLabel}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Computing Energy Recharge Modal */}
      {quizOpen && activeQ && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl border-[3px] border-strand-systems bg-white p-5 sm:p-6 space-y-4 text-ink-primary shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 border border-strand-systems/30 px-2.5 py-1 text-xs font-extrabold text-strand-systems">
                <Zap className="h-3.5 w-3.5 shrink-0" />
                Turret Energy Recharge · {ABILITY_TIER_META[activeQ.difficulty].label}
              </span>
              <button
                type="button"
                onClick={() => {
                  setQuizOpen(false);
                  setRunning(true);
                }}
                className="text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                Cancel
              </button>
            </div>

            <h3 className="font-display text-lg font-extrabold text-ink-primary leading-snug break-words [overflow-wrap:anywhere]">
              {activeQ.prompt}
            </h3>

            <div className="space-y-2">
              {activeQ.options.map((opt, idx) => {
                const answered = picked !== null;
                let cls = 'border-slate-300 bg-canvas text-ink-primary hover:border-strand-systems';
                if (answered) {
                  if (idx === activeQ.correctIndex) {
                    cls = 'border-emerald-600 bg-emerald-50 text-emerald-950';
                  } else if (idx === picked) {
                    cls = 'border-red-500 bg-strand-media-tint text-strand-media-deep';
                  } else {
                    cls = 'border-slate-200 bg-slate-50 text-slate-400';
                  }
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={answered}
                    onClick={() => answerEnergyQuiz(idx)}
                    className={`w-full min-w-0 rounded-xl border-2 px-4 py-3 text-left text-sm font-bold whitespace-normal break-words [overflow-wrap:anywhere] transition-all ${cls}`}
                  >
                    <span className="mr-2 font-mono font-black">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    {opt}
                  </button>
                );
              })}
            </div>

            {picked !== null && (
              <div
                className={`rounded-xl border-2 p-3 text-xs font-bold break-words [overflow-wrap:anywhere] ${
                  picked === activeQ.correctIndex
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                    : 'border-amber-400 bg-amber-50 text-amber-950'
                }`}
              >
                <p>{quizFeedback}</p>
                <p className="mt-1 font-medium text-slate-700">{activeQ.explanation}</p>
                <p className="mt-1 font-mono text-xs text-strand-systems">
                  Returning to the base automatically…
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
