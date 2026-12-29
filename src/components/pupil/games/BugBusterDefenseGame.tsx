import {
  AlertTriangle,
  ArrowLeft,
  Bug,
  Crosshair,
  HeartPulse,
  Info,
  Pause,
  Play,
  RotateCcw,
  Shield,
  ShieldAlert,
  Sparkles,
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
} from '../../../utils/magicalBirds';
import { magicSoundFx } from '../../../utils/magicSoundFx';
import { CelebrationBurst } from '../../shared/MotionPrimitives';
import { CinematicVfxCanvas } from '../CinematicVfxCanvas';
import { GameTelemetryBar } from './GameTelemetryBar';

function TurretSpriteSvg({ kind, hitFlash }: { kind: 'laser' | 'firewall'; hitFlash?: boolean }) {
  const isLaser = kind === 'laser';
  const accent = hitFlash ? '#FB7185' : isLaser ? '#38BDF8' : '#34D399';
  const deep = hitFlash ? '#881337' : isLaser ? '#1E3A8A' : '#065F46';
  return (
    <svg viewBox="0 0 56 44" className="h-10 w-12 shrink-0 drop-shadow-[0_0_8px_rgba(56,189,248,0.45)]" aria-hidden="true">
      <rect x="4" y="28" width="28" height="10" rx="4" fill="#1E293B" stroke={accent} strokeWidth="2" />
      <circle cx="18" cy="22" r="10" fill={deep} stroke={accent} strokeWidth="2.2" />
      {isLaser ? (
        <>
          <rect x="24" y="18" width="26" height="8" rx="3" fill="#0F172A" stroke="#38BDF8" strokeWidth="2" />
          <circle cx="50" cy="22" r="3.5" fill="#7DD3FC" />
        </>
      ) : (
        <>
          <polygon points="24,11 42,22 24,33" fill="#0F8B6D" stroke="#A7F3D0" strokeWidth="2" />
          <rect x="38" y="18" width="12" height="8" rx="2" fill="#34D399" />
        </>
      )}
      <circle cx="18" cy="22" r="4" fill={accent} />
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
  const [gameOver, setGameOver] = useState(false);
  const [coreHp, setCoreHp] = useState(6);
  const maxCoreHp = 6;
  const [energy, setEnergy] = useState(65);
  const [wave, setWave] = useState(1);
  const [bugsZapped, setBugsZapped] = useState(0);
  const [turretsLost, setTurretsLost] = useState(0);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => {
    const saved = gamification.gameHighScores?.bugBuster ?? 0;
    return saved > 0 ? saved : 0;
  });
  const [coinsEarned, setCoinsEarned] = useState(0);
  void coinsEarned;
  void mainTotalScore;
  const [fieldGuideOpen, setFieldGuideOpen] = useState(false);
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

  const bugIdRef = useRef(1);
  const towerIdRef = useRef(10);
  const shotIdRef = useRef(1);
  const tickRef = useRef(0);
  const towersRef = useRef(towers);
  const bugsRef = useRef(bugs);
  const waveRef = useRef(wave);
  const bugsZappedRef = useRef(bugsZapped);
  const scoreRef = useRef(score);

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
    setCoinsEarned(0);
    setBreachAlert(null);
    setGameOver(false);
    setRunning(true);
    setStatusBanner('RED ALERT! Swarm incoming across all 3 neon lanes — protect the Reactor Core!');
    magicSoundFx.playSpellMatch(2);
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
        magicSoundFx.playSpellMatch(2);
        setVfxTick((v) => v + 1);
        setBugsZapped((z) => {
          const updated = z + killedThisTick;
          const nextWave = Math.min(6, Math.floor(updated / 6) + 1);
          if (nextWave > waveRef.current) {
            setWave(nextWave);
            setBurstKey((k) => k + 1);
            setStatusBanner(
              `WAVE ${nextWave} INCOMING! Stronger laser-resistant cyber-flies have entered the fortress!`
            );
          }
          return updated;
        });
        setScore((s) => s + scoreThisTick);
        setCoinsEarned((c) => c + coinsThisTick);
        setEnergy((e) => Math.min(180, e + killedThisTick * 5));
        dataService.recordGamifiedCorrectAnswer(student.code, {
          bonusCoins: coinsThisTick,
          bonusGems: killedThisTick >= 2 ? 1 : 0,
          crackEgg: false,
        });
      }

      if (destroyedTurretsThisTick > 0) {
        magicSoundFx.playGentleMiss();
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
        setHitShake(true);
        window.setTimeout(() => setHitShake(false), 450);
        setBreachAlert(`${breachFlyName} breached the Reactor Core (-${coreDamageThisTick} Integrity)!`);
        window.setTimeout(() => setBreachAlert(null), 1800);
        setCoreHp((prev) => {
          const next = Math.max(0, prev - coreDamageThisTick);
          if (next <= 0) {
            setGameOver(true);
            setRunning(false);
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
      setEnergy((e) => Math.min(180, e + 45));
      setScore((s) => s + 30);
      setCoinsEarned((c) => c + 15);
      // Bonus: Restore +15 HP to all surviving turrets!
      setTowers((prev) => {
        const healed = prev.map((t) => ({ ...t, hp: Math.min(t.maxHp, t.hp + 15) }));
        towersRef.current = healed;
        return healed;
      });
      dataService.recordGamifiedCorrectAnswer(student.code, {
        bonusCoins: 15,
        bonusGems: 1,
        crackEgg: true,
        questionId: activeQ.id,
        difficulty: activeQ.difficulty,
      });
      setQuizFeedback(
        'Right answer! +45 Energy recharged, +15 HP nano-repair to all turrets, and +15 Points!'
      );
    } else {
      dataService.recordGamifiedWrongAnswer(student.code, activeQ.id);
      magicSoundFx.playGentleMiss();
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
      const bonus = cfg.scoreValue + Math.min(nextCombo, 8) * 3;
      setScore((s) => {
        const ns = s + bonus;
        scoreRef.current = ns;
        if (ns > bestScore) setBestScore(ns);
        return ns;
      });
      setEnergy((e) => Math.min(180, e + 6));
      setCoinsEarned((c) => c + cfg.coinValue);
      setStatusBanner(`Direct Blast! ${cfg.name} destroyed (+${bonus} pts, +6 Energy)`);
      magicSoundFx.playComboRise(Math.min(8, nextCombo));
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
        setCoinsEarned((c) => c + cfg.coinValue);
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
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && running && !gameOver && !quizOpen) {
        e.preventDefault();
        triggerEmpWave();
      } else if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && !gameOver && !quizOpen && (running || bugs.length > 0)) {
        e.preventDefault();
        setRunning((r) => !r);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const corePct = Math.round((coreHp / maxCoreHp) * 100);

  return (
    <div className="flex flex-col gap-2.5 flex-1" data-custom-sfx="true">
      <CelebrationBurst triggerKey={burstKey} />

      {/* Compact Single-Row Control & Non-Interactive Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/30 bg-[#0B1426] px-3 py-2 text-white">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="studio-btn-secondary studio-btn-sm border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Arcade</span>
          </button>
          <button
            type="button"
            disabled={gameOver || (!running && bugs.length === 0)}
            onClick={() => setRunning((r) => !r)}
            className="studio-btn-secondary studio-btn-sm border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white disabled:opacity-40"
          >
            {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{running ? 'Pause' : 'Resume'}</span>
          </button>
          <button
            type="button"
            onClick={() => setFieldGuideOpen((v) => !v)}
            className="studio-btn-secondary studio-btn-sm border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white"
          >
            <Info className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{fieldGuideOpen ? 'Hide Guide' : 'Enemy Guide'}</span>
          </button>
        </div>

        <GameTelemetryBar
          tone="dark"
          compact
          items={[
            { label: 'Wave', value: stageInfo.label.replace(/^Wave \d+ · /, `W${wave} `), accent: 'blue' },
            {
              label: 'Energy',
              value: `${energy}`,
              accent: 'amber',
              icon: <Zap className="h-3 w-3 text-amber-300" />,
            },
            { label: 'Score', value: score, accent: 'emerald' },
            { label: 'Best', value: bestScore, accent: 'amber', icon: <Trophy className="h-3 w-3 text-amber-300" /> },
            { label: 'Zapped', value: bugsZapped, accent: 'neutral', hideOnMobile: true },
          ]}
        />
      </div>

      {/* Main Futuristic Tactical Arena */}
      <section className="flex-1 flex flex-col gap-2.5 rounded-2xl border-2 border-emerald-400/45 bg-[#070E1F] p-3 sm:p-4 text-white">
        {/* Tactical Reactor Bar + Uniform 40px Weapon Action Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-center">
          {/* Reactor Core Health Bar */}
          <div className="lg:col-span-3 rounded-xl border border-emerald-500/35 bg-slate-900/90 px-3 py-2 space-y-1">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="inline-flex items-center gap-1.5 text-emerald-200">
                <HeartPulse className={`h-3.5 w-3.5 ${coreHp <= 2 ? 'text-rose-400 animate-pulse' : 'text-emerald-400'}`} />
                Core Shield
              </span>
              <span
                className={`font-mono tabular-nums ${
                  coreHp <= 2 ? 'text-rose-300' : coreHp <= 4 ? 'text-amber-300' : 'text-emerald-300'
                }`}
              >
                {coreHp}/{maxCoreHp} ({corePct}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800 border border-white/10">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  coreHp <= 2
                    ? 'bg-gradient-to-r from-strand-media to-rose-400'
                    : coreHp <= 4
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
                      : 'bg-gradient-to-r from-emerald-500 to-emerald-400'
                }`}
                style={{ width: `${corePct}%` }}
              />
            </div>
          </div>

          {/* Pure Clickable Turret & Special Buttons (Uniform 40px Height) */}
          <div className="lg:col-span-9 flex flex-wrap items-center justify-between gap-2">
            <div className="studio-btn-row">
              <button
                type="button"
                onClick={() => setSelectedKind('laser')}
                className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition-all whitespace-nowrap ${
                  selectedKind === 'laser'
                    ? 'border-sky-300 bg-[#1D46B8] text-white shadow-[0_0_16px_rgba(56,189,248,0.4)]'
                    : 'border-slate-600 bg-slate-900 text-slate-200 hover:border-sky-400'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5 text-sky-300" />
                Plasma Laser (30⚡)
              </button>

              <button
                type="button"
                onClick={() => setSelectedKind('firewall')}
                className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition-all whitespace-nowrap ${
                  selectedKind === 'firewall'
                    ? 'border-emerald-300 bg-strand-programming-deep text-white shadow-[0_0_16px_rgba(15,139,109,0.4)]'
                    : 'border-slate-600 bg-slate-900 text-slate-200 hover:border-emerald-400'
                }`}
              >
                <Shield className="h-3.5 w-3.5 text-emerald-300" />
                Shield Piercer (35⚡)
              </button>
            </div>

            <div className="studio-btn-row">
              <button
                type="button"
                disabled={!running || gameOver || empCooldown > 0}
                onClick={triggerEmpWave}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-blue-400/70 bg-strand-systems-deep px-3 text-xs font-extrabold text-white hover:bg-strand-systems disabled:border-slate-700 disabled:bg-slate-800 disabled:text-slate-400 whitespace-nowrap"
                title="Fire EMP Wave (Spacebar) to stun & push back all bugs"
              >
                <Zap className="h-3.5 w-3.5 text-amber-300" />
                <span>{empCooldown > 0 ? `EMP (${empCooldown}s)` : 'EMP Pulse (Space)'}</span>
              </button>
              <button
                type="button"
                disabled={gameOver}
                onClick={openEnergyQuiz}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-amber-300/80 bg-strand-data px-3 text-xs font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-45 whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Recharge +45⚡ &amp; Heal</span>
              </button>
              {!running && !gameOver && bugs.length === 0 && (
                <button
                  type="button"
                  onClick={resetBattle}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-emerald-300/80 bg-strand-programming px-4 text-xs font-extrabold text-white hover:bg-emerald-500 whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Start Defence</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Status / Breach Warning Banner */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
            breachAlert
              ? 'border-rose-500 bg-strand-media/30 text-rose-100 animate-pulse'
              : 'border-emerald-500/30 bg-slate-900/80 text-emerald-100'
          }`}
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            {breachAlert ? (
              <ShieldAlert className="h-4 w-4 text-rose-300 shrink-0" />
            ) : (
              <Wrench className="h-4 w-4 text-emerald-300 shrink-0" />
            )}
            <span className="truncate">{breachAlert || statusBanner}</span>
          </span>
          <span className="font-mono text-xs text-slate-300 shrink-0 tabular-nums">
            Turrets Lost: {turretsLost}
          </span>
        </div>

        {/* Futuristic 3-Lane Cyber-Fortress Combat Stage */}
        <div
          className={`relative flex-1 min-h-[340px] lg:min-h-[420px] flex flex-col overflow-hidden rounded-2xl border-2 select-none shadow-[0_0_40px_rgba(37,84,212,0.3)] ${
            breachAlert ? 'border-red-500' : 'border-emerald-400/50'
          } ${hitShake ? 'animate-egg-shake-3' : ''}`}
        >
          {/* Futuristic Fortress Background + Holographic Grid Overlay */}
          <img
            src={BUG_BUSTER_ARENA_BG}
            alt="Futuristic Cyber-Fortress Defence Lanes"
            referrerPolicy="no-referrer"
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
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0D1A3B]/90 via-slate-950/65 to-slate-950/85" />

          {/* Red Breach Flash Overlay */}
          {breachAlert && (
            <div className="pointer-events-none absolute inset-0 z-20 bg-strand-media/25 ring-4 ring-inset ring-red-500 animate-pulse" />
          )}

          {/* Live Particle Impact Engine */}
          <CinematicVfxCanvas
            mode="crack"
            burstNonce={vfxTick}
            colors={['#38BDF8', '#34D399', '#FBBF24', '#F43F5E']}
            className="absolute inset-0 z-20"
          />

          {/* Left Reactor Core Energy Barrier */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 left-0 z-10 w-8 border-r-2 flex flex-col items-center justify-center ${
              coreHp <= 2
                ? 'border-red-400 bg-gradient-to-r from-strand-media/55 to-transparent'
                : 'border-emerald-400 bg-gradient-to-r from-emerald-500/35 to-transparent'
            }`}
          >
            <span className="-rotate-90 whitespace-nowrap font-mono text-xs font-black tracking-[0.25em] text-emerald-100 uppercase">
              REACTOR CORE
            </span>
          </div>

          {/* 3 Neon Defence Lanes */}
          <div className="relative z-10 flex-1 flex flex-col divide-y divide-emerald-400/25 pl-8">
            {[0, 1, 2].map((lane) => {
              const laneBugs = bugs.filter((b) => b.lane === lane);
              const laneBeams = laserBeams.filter((b) => b.lane === lane);
              const laneStingers = stingerShots.filter((s) => s.lane === lane);
              return (
                <div key={lane} className="relative flex-1 min-h-[112px] w-full">
                  {/* Lane Label */}
                  <span className="pointer-events-none absolute left-2 top-1.5 font-mono text-xs font-extrabold uppercase tracking-wider text-emerald-300/70">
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
                            <TurretSpriteSvg kind={tower.kind} hitFlash={tower.hitFlash} />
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
                        onClick={() => handleManualZapBug(bug.id)}
                        style={{
                          left: `${Math.max(4, Math.min(95, bug.x))}%`,
                          transition: 'left 290ms linear',
                          animationDelay: `${(bug.id % 5) * 0.35}s`,
                        }}
                        title={`Tap/Click to blast ${cfg.name} (${cfg.resistLabel})!`}
                        className="pointer-events-auto cursor-crosshair arcade-hover-bob absolute top-1/2 flex flex-col items-center active:scale-90 focus:outline-none z-20"
                      >
                        <span
                          className={`mb-0.5 rounded px-1.5 py-0.5 font-mono text-xs font-black uppercase shadow ${cfg.badgeClass}`}
                        >
                          {cfg.difficultyLabel}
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

          {/* Start Overlay */}
          {!running && !gameOver && bugs.length === 0 && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/72 p-4 backdrop-blur-xs">
              <div className="max-w-md rounded-3xl border-2 border-emerald-400 bg-slate-900/95 p-6 text-center space-y-4 shadow-2xl">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/20 border border-emerald-400 text-emerald-300">
                  <Bug className="h-8 w-8" />
                </div>
                <h3 className="font-display text-2xl font-black text-white">
                  Defend the Cyber Fortress!
                </h3>
                <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
                  Click glowing pads to deploy turrets. Watch out: cyber-flies shoot EMP bolts to destroy your turrets! Click damaged turrets to repair/upgrade, and answer Computing questions to recharge Energy.
                </p>
                <button
                  type="button"
                  onClick={resetBattle}
                  className="aaa-bevel-btn aaa-btn-green w-full py-3 text-sm"
                >
                  <Play className="h-4 w-4" />
                  <span>Launch Wave 1 Defence!</span>
                </button>
              </div>
            </div>
          )}

          {/* REAL GAME OVER — DEFENCE BREACHED CINEMATIC OVERLAY */}
          {gameOver && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#4A1208]/88 p-4 backdrop-blur-sm">
              <div className="max-w-md w-full rounded-3xl border-[3px] border-red-500 bg-slate-950/95 p-6 text-center space-y-4 shadow-[0_0_60px_rgba(244,63,94,0.6)]">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-strand-media/20 border-2 border-red-400 text-red-400">
                  <AlertTriangle className="h-8 w-8" />
                </div>
                <div>
                  <p className="font-mono text-xs font-black uppercase tracking-[0.2em] text-red-400">
                    Reactor Core Breached · 0% Integrity
                  </p>
                  <h3 className="mt-1 font-display text-2xl sm:text-3xl font-black text-white">
                    Defence Overwhelmed!
                  </h3>
                </div>

                <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                  <div className="rounded-xl border border-slate-700 bg-slate-900 p-2.5">
                    <div className="text-lg font-black text-emerald-300">{score}</div>
                    <div className="text-xs text-slate-400">Game Score</div>
                  </div>
                  <div className="rounded-xl border border-slate-700 bg-slate-900 p-2.5">
                    <div className="text-lg font-black text-emerald-300">{bugsZapped}</div>
                    <div className="text-xs text-slate-400">Flies Zapped</div>
                  </div>
                  <div className="rounded-xl border border-slate-700 bg-slate-900 p-2.5">
                    <div className="text-lg font-black text-amber-300">Wave {wave}</div>
                    <div className="text-xs text-slate-400">Reached</div>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  Tip: Use <strong>Shield Piercer</strong> turrets against Cobalt &amp; Crimson flies, and tap <strong>Recharge +45⚡ &amp; Heal</strong> to keep your turrets alive!
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={resetBattle}
                    className="aaa-bevel-btn aaa-btn-gold px-6 py-2.5 text-sm"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Defend Again!</span>
                  </button>
                  <button
                    type="button"
                    onClick={onBack}
                    className="rounded-xl border border-slate-600 bg-slate-800 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-slate-700"
                  >
                    Back to Game Hub
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Collapsible Cyber-Fly Intelligence Codex (keeps arena full-screen by default) */}
        {fieldGuideOpen && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
            {(['scout', 'volt', 'armour', 'boss'] as const).map((tier) => {
              const cfg = CYBER_FLY_TYPES[tier];
              return (
                <div
                  key={tier}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-700 bg-slate-900/95 p-2.5 min-w-0"
                >
                  <div
                    className={`h-10 w-10 shrink-0 rounded-full border-2 p-0.5 ${cfg.borderClass}`}
                  >
                    <img
                      src={BUG_BUSTER_GLITCH_BUG}
                      alt={cfg.name}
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
                    <p className="text-xs text-slate-300 truncate">{cfg.attackStyleLabel}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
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
