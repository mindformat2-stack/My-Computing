import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Cpu,
  Flame,
  Heart,
  Play,
  RotateCcw,
  Star,
  Trophy,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { dataService } from '../../../services/dataService';
import type { Student } from '../../../types/afl';
import { magicSoundFx } from '../../../utils/magicSoundFx';
import { CelebrationBurst } from '../../shared/MotionPrimitives';
import { CinematicVfxCanvas } from '../CinematicVfxCanvas';

interface PixelToken {
  id: number;
  x: number; // 0..5
  y: number; // 0..5
  value: number;
  color: 'cobalt' | 'emerald' | 'marigold' | 'vermilion';
}

interface GlitchDrone {
  id: number;
  x: number; // 0..5
  y: number; // 0..5
  dx: number;
  dy: number;
}

interface SelectionRule {
  label: string;
  check: (t: PixelToken) => boolean;
}

interface PixelForgeRacerGameProps {
  student: Student;
  bestScore?: number;
  mainTotalScore?: number;
  onBack: () => void;
}

const GRID_SIZE = 6;

export const LOWER_RULES: SelectionRule[] = [
  { label: 'IF colour = EMERALD', check: (t) => t.color === 'emerald' },
  { label: 'IF number > 10', check: (t) => t.value > 10 },
  { label: 'IF colour = COBALT', check: (t) => t.color === 'cobalt' },
  { label: 'IF number < 10', check: (t) => t.value < 10 },
];

export const UPPER_RULES: SelectionRule[] = [
  { label: 'IF number is EVEN AND >= 8', check: (t) => t.value % 2 === 0 && t.value >= 8 },
  { label: 'IF x >= 3 AND y <= 3', check: (t) => t.x >= 3 && t.y <= 3 },
  { label: 'IF colour = MARIGOLD OR EMERALD', check: (t) => t.color === 'marigold' || t.color === 'emerald' },
  { label: 'IF number is ODD AND > 5', check: (t) => t.value % 2 === 1 && t.value > 5 },
];

const TOKEN_STYLE: Record<PixelToken['color'], string> = {
  cobalt: 'border-blue-300 bg-[#2554D4] text-white shadow-[0_0_16px_rgba(37,84,212,0.75)]',
  emerald: 'border-emerald-200 bg-[#0F8B6D] text-white shadow-[0_0_16px_rgba(15,139,109,0.75)]',
  marigold: 'border-amber-200 bg-[#D98A16] text-white shadow-[0_0_16px_rgba(217,138,22,0.75)]',
  vermilion: 'border-red-200 bg-[#E04E32] text-white shadow-[0_0_16px_rgba(224,78,50,0.75)]',
};

const COLORS: PixelToken['color'][] = ['cobalt', 'emerald', 'marigold', 'vermilion'];

/**
 * Pure rule-aware token generator: always places 6 unique, non-overlapping tokens
 * away from the Logic Bot, with at least 2 guaranteed to satisfy activeRule.check.
 */
export function buildPixelForgeTokenSet(
  activeRule: SelectionRule,
  exclude: { x: number; y: number },
  allocateId: () => number,
  rng: () => number = Math.random
): PixelToken[] {
  const used = new Set<string>([`${exclude.x},${exclude.y}`]);
  const list: PixelToken[] = [];

  const availableCells: Array<{ x: number; y: number }> = [];
  for (let x = 0; x < GRID_SIZE; x++) {
    for (let y = 0; y < GRID_SIZE; y++) {
      if (!used.has(`${x},${y}`)) {
        availableCells.push({ x, y });
      }
    }
  }
  // Fisher–Yates shuffle cells for uniform random placement without collisions
  for (let i = availableCells.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [availableCells[i], availableCells[j]] = [availableCells[j], availableCells[i]];
  }

  const findMatchingTokenForCell = (cell: { x: number; y: number }): PixelToken | null => {
    const startColor = Math.floor(rng() * COLORS.length);
    const startVal = Math.floor(rng() * 19);
    for (let ci = 0; ci < COLORS.length; ci++) {
      const color = COLORS[(startColor + ci) % COLORS.length];
      for (let vi = 0; vi < 19; vi++) {
        const value = ((startVal + vi) % 19) + 1;
        const candidate: PixelToken = { id: 0, x: cell.x, y: cell.y, value, color };
        if (activeRule.check(candidate)) {
          return { ...candidate, id: allocateId() };
        }
      }
    }
    return null;
  };

  // 1. Place at least 2 guaranteed matching tokens on distinct non-excluded cells
  let matchesPlaced = 0;
  for (let i = 0; i < availableCells.length && matchesPlaced < 2; i++) {
    const cell = availableCells[i];
    const key = `${cell.x},${cell.y}`;
    if (used.has(key)) continue;
    const matchToken = findMatchingTokenForCell(cell);
    if (matchToken) {
      used.add(key);
      list.push(matchToken);
      matchesPlaced++;
    }
  }

  // 2. Fill remaining slots up to 6 with random tokens on distinct free cells
  for (let i = 0; i < availableCells.length && list.length < 6; i++) {
    const cell = availableCells[i];
    const key = `${cell.x},${cell.y}`;
    if (used.has(key)) continue;
    used.add(key);
    const color = COLORS[Math.floor(rng() * COLORS.length)];
    const value = Math.floor(rng() * 19) + 1;
    list.push({ id: allocateId(), x: cell.x, y: cell.y, value, color });
  }

  return list;
}

export function PixelForgeRacerGame({
  student,
  bestScore = 0,
  mainTotalScore = 0,
  onBack,
}: PixelForgeRacerGameProps) {
  const isUpperKs2 = student.yearGroup === 'Year 5' || student.yearGroup === 'Year 6';
  const rules = isUpperKs2 ? UPPER_RULES : LOWER_RULES;

  const [running, setRunning] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [botPos, setBotPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [tokens, setTokens] = useState<PixelToken[]>([]);
  const [drones, setDrones] = useState<GlitchDrone[]>([]);
  const [ruleIdx, setRuleIdx] = useState(0);
  const [capturesInRule, setCapturesInRule] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [shields, setShields] = useState(3);
  const [timeLeft, setTimeLeft] = useState(75);
  const [statusNote, setStatusNote] = useState('Steer the Logic Bot using Arrow Keys, WASD, or the D-pad below!');
  const [vfxBurst, setVfxBurst] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);
  const [hitFlash, setHitFlash] = useState(false);

  const botRef = useRef({ x: 0, y: 0 });
  const tokensRef = useRef<PixelToken[]>([]);
  const dronesRef = useRef<GlitchDrone[]>([]);
  const ruleIdxRef = useRef(0);
  const capturesRef = useRef(0);
  const scoreRef = useRef(0);
  const streakRef = useRef(0);
  const shieldsRef = useRef(3);
  const nextIdRef = useRef(1);
  const runningRef = useRef(false);
  const scoreSavedRef = useRef(false);

  const liveBest = Math.max(bestScore, score);
  const currentRule = rules[ruleIdx];

  const spawnTokenSet = useCallback(
    (activeRule: SelectionRule, exclude: { x: number; y: number }) =>
      buildPixelForgeTokenSet(activeRule, exclude, () => nextIdRef.current++),
    []
  );

  const saveScore = useCallback(
    (finalScore: number, celebrated: boolean) => {
      if (scoreSavedRef.current) return;
      scoreSavedRef.current = true;
      const coins = Math.max(12, Math.round(finalScore / 10));
      dataService.recordMiniGameReward(
        student.code,
        'pixelRacer',
        finalScore,
        coins,
        finalScore >= 180 ? 1 : 0
      );
      if (celebrated) {
        setConfettiKey((k) => k + 1);
        magicSoundFx.playVictoryFanfare();
      }
    },
    [student.code]
  );

  const startOrRestart = useCallback(() => {
    magicSoundFx.playWaveClear();
    scoreSavedRef.current = false;
    const startBot = { x: 1, y: 4 };
    const startRule = rules[0];
    const initTokens = spawnTokenSet(startRule, startBot);
    const initDrones: GlitchDrone[] = isUpperKs2
      ? [
          { id: 1, x: 4, y: 1, dx: -1, dy: 0 },
          { id: 2, x: 2, y: 2, dx: 0, dy: 1 },
        ]
      : [{ id: 1, x: 4, y: 1, dx: -1, dy: 0 }];

    botRef.current = startBot;
    tokensRef.current = initTokens;
    dronesRef.current = initDrones;
    ruleIdxRef.current = 0;
    capturesRef.current = 0;
    scoreRef.current = 0;
    streakRef.current = 0;
    shieldsRef.current = 3;
    runningRef.current = true;

    setBotPos(startBot);
    setTokens(initTokens);
    setDrones(initDrones);
    setRuleIdx(0);
    setCapturesInRule(0);
    setScore(0);
    setStreak(0);
    setShields(3);
    setTimeLeft(75);
    setHitFlash(false);
    setGameOver(false);
    setRunning(true);
    setStatusNote(`Live Rule: ${startRule.label} — Collect matching tiles & dodge drones!`);
  }, [isUpperKs2, rules, spawnTokenSet]);

  const moveBot = useCallback(
    (dx: number, dy: number) => {
      if (!runningRef.current) return;
      const next = {
        x: Math.max(0, Math.min(GRID_SIZE - 1, botRef.current.x + dx)),
        y: Math.max(0, Math.min(GRID_SIZE - 1, botRef.current.y + dy)),
      };
      if (next.x === botRef.current.x && next.y === botRef.current.y) return;
      botRef.current = next;
      setBotPos(next);
      magicSoundFx.playTap();

      // Check Glitch Drone collision
      if (dronesRef.current.some((d) => d.x === next.x && d.y === next.y)) {
        shieldsRef.current = Math.max(0, shieldsRef.current - 1);
        streakRef.current = 0;
        setShields(shieldsRef.current);
        setStreak(0);
        setHitFlash(true);
        window.setTimeout(() => setHitFlash(false), 260);
        magicSoundFx.playShieldHit();
        setStatusNote('Glitch Drone hit! Watch their patrol lane.');
        if (shieldsRef.current <= 0) {
          runningRef.current = false;
          setRunning(false);
          setGameOver(true);
          saveScore(scoreRef.current, false);
        }
        return;
      }

      // Check token pickup
      const hitToken = tokensRef.current.find((t) => t.x === next.x && t.y === next.y);
      if (!hitToken) return;
      const activeRule = rules[ruleIdxRef.current];
      const ok = activeRule.check(hitToken);

      if (ok) {
        const nextStreak = streakRef.current + 1;
        const pts = 30 + Math.min(nextStreak, 6) * 5;
        streakRef.current = nextStreak;
        scoreRef.current += pts;
        capturesRef.current += 1;
        setStreak(nextStreak);
        setScore(scoreRef.current);
        setVfxBurst((b) => b + 1);
        if (nextStreak >= 3) magicSoundFx.playComboRise(nextStreak);
        else magicSoundFx.playPacketRoute();

        if (capturesRef.current >= 4) {
          const nextRuleIdx = (ruleIdxRef.current + 1) % rules.length;
          ruleIdxRef.current = nextRuleIdx;
          capturesRef.current = 0;
          setRuleIdx(nextRuleIdx);
          setCapturesInRule(0);
          const nextSet = spawnTokenSet(rules[nextRuleIdx], next);
          tokensRef.current = nextSet;
          setTokens(nextSet);
          setStatusNote(`NEW RULE: ${rules[nextRuleIdx].label}! (+${pts} pts)`);
          magicSoundFx.playWaveClear();
        } else {
          setCapturesInRule(capturesRef.current);
          const remaining = tokensRef.current.filter((t) => t.id !== hitToken.id);
          const stillMatching = remaining.filter((t) => activeRule.check(t)).length;
          const nextSet =
            stillMatching === 0 ? spawnTokenSet(activeRule, next) : remaining;
          tokensRef.current = nextSet;
          setTokens(nextSet);
          setStatusNote(`TRUE match! +${pts} pts (${capturesRef.current}/4 to next rule)`);
        }
      } else {
        streakRef.current = 0;
        shieldsRef.current = Math.max(0, shieldsRef.current - 1);
        setStreak(0);
        setShields(shieldsRef.current);
        setHitFlash(true);
        window.setTimeout(() => setHitFlash(false), 260);
        magicSoundFx.playShieldHit();
        tokensRef.current = tokensRef.current.filter((t) => t.id !== hitToken.id);
        setTokens([...tokensRef.current]);
        setStatusNote(`FALSE! That tile broke "${activeRule.label}".`);
        if (shieldsRef.current <= 0) {
          runningRef.current = false;
          setRunning(false);
          setGameOver(true);
          saveScore(scoreRef.current, false);
        }
      }
    },
    [rules, saveScore, spawnTokenSet]
  );

  // Keyboard movement (Arrow Keys / WASD)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!runningRef.current) return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        moveBot(0, -1);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        moveBot(0, 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        moveBot(-1, 0);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        moveBot(1, 0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moveBot]);

  // Handle round completion cleanly outside React state updaters
  useEffect(() => {
    if (!running || gameOver || timeLeft > 0) return;
    runningRef.current = false;
    setRunning(false);
    setGameOver(true);
    saveScore(scoreRef.current, scoreRef.current >= 120);
  }, [gameOver, running, saveScore, timeLeft]);

  // Countdown timer & roving Glitch Drone patrol
  useEffect(() => {
    if (!running || gameOver) return;
    const secTimer = window.setInterval(() => {
      setTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    const droneTimer = window.setInterval(() => {
      if (!runningRef.current) return;
      const moved = dronesRef.current.map((d) => {
        let nx = d.x + d.dx;
        let ny = d.y + d.dy;
        let ndx = d.dx;
        let ndy = d.dy;
        if (nx < 0 || nx >= GRID_SIZE) {
          ndx = -d.dx;
          nx = Math.max(0, Math.min(GRID_SIZE - 1, d.x + ndx));
        }
        if (ny < 0 || ny >= GRID_SIZE) {
          ndy = -d.dy;
          ny = Math.max(0, Math.min(GRID_SIZE - 1, d.y + ndy));
        }
        return { ...d, x: nx, y: ny, dx: ndx, dy: ndy };
      });
      dronesRef.current = moved;
      setDrones(moved);

      if (moved.some((d) => d.x === botRef.current.x && d.y === botRef.current.y)) {
        shieldsRef.current = Math.max(0, shieldsRef.current - 1);
        streakRef.current = 0;
        setShields(shieldsRef.current);
        setStreak(0);
        setHitFlash(true);
        window.setTimeout(() => setHitFlash(false), 260);
        magicSoundFx.playShieldHit();
        setStatusNote('A roving Glitch Drone bumped you! Keep moving.');
        if (shieldsRef.current <= 0) {
          runningRef.current = false;
          setRunning(false);
          setGameOver(true);
          saveScore(scoreRef.current, false);
        }
      }
    }, isUpperKs2 ? 850 : 1200);

    return () => {
      window.clearInterval(secTimer);
      window.clearInterval(droneTimer);
    };
  }, [running, gameOver, isUpperKs2, saveScore]);

  return (
    <div className="space-y-4 relative" data-custom-sfx="true">
      <CelebrationBurst triggerKey={confettiKey} />

      {/* Top HUD (Emerald Logic · Programming Strand) */}
      <section className="house-card-emerald relative overflow-hidden bg-slate-950 text-white">
        <div className="relative z-10 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="aaa-bevel-btn aaa-btn-green px-3 py-2 text-xs shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Arcade</span>
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg border border-[#0F8B6D]/70 bg-[#0F8B6D]/25 px-2 py-0.5 text-[10px] font-extrabold text-emerald-100">
                  {timeLeft}s Left
                </span>
                <span className="text-[11px] font-bold text-emerald-200">
                  Selection (IF/ELSE) &amp; Coordinates
                </span>
              </div>
              <h2 className="font-display text-lg sm:text-xl font-black text-white truncate">
                Pixel Forge Racer
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-extrabold tabular-nums">
            <span className="inline-flex items-center gap-1 rounded-xl border border-red-400/60 bg-slate-900/90 px-2.5 py-1.5">
              {Array.from({ length: 3 }).map((_, i) => (
                <Heart
                  key={i}
                  className={`h-3.5 w-3.5 ${
                    i < shields ? 'fill-red-500 text-red-400' : 'text-slate-700'
                  }`}
                />
              ))}
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/60 bg-slate-900/90 px-2.5 py-1.5 text-emerald-200">
              <Trophy className="h-3.5 w-3.5 text-amber-300" />
              {score} · Best {liveBest}
            </span>
            {streak >= 2 && (
              <span className="inline-flex items-center gap-1 rounded-xl border border-amber-400/70 bg-amber-500/25 px-2.5 py-1.5 text-amber-100">
                <Flame className="h-3.5 w-3.5 text-amber-300" />×{streak}
              </span>
            )}
            <span className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-blue-400/60 bg-slate-900/90 px-2.5 py-1.5 text-blue-200">
              <Star className="h-3.5 w-3.5 text-amber-300 fill-amber-300" />
              Total {mainTotalScore}
            </span>
          </div>
        </div>
      </section>

      {/* Main Game Arena */}
      <section
        className={`relative overflow-hidden rounded-2xl border-2 bg-slate-950 p-4 sm:p-5 text-white shadow-2xl space-y-4 ${
          hitFlash ? 'border-red-500' : 'border-amber-400/50'
        }`}
      >
        <CinematicVfxCanvas
          mode="ambient"
          burstNonce={vfxBurst}
          colors={['#FACC15', '#34D399', '#38BDF8', '#FB7185']}
          className="pointer-events-none absolute inset-0 z-20"
        />

        {/* Active IF Rule Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-amber-300/60 bg-gradient-to-r from-[#0D1A3B]/90 to-slate-900/90 px-4 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Cpu className="h-5 w-5 text-amber-300 shrink-0" />
            <span className="font-mono text-xs sm:text-sm font-black text-amber-200 break-words">
              {currentRule.label}
            </span>
          </div>
          <span className="rounded-lg bg-emerald-500/25 border border-emerald-400/60 px-2.5 py-0.5 font-mono text-[11px] font-black text-emerald-100 tabular-nums">
            Bot ({botPos.x}, {botPos.y}) · {capturesInRule}/4
          </span>
        </div>

        <p className="text-center text-xs font-semibold text-blue-200">{statusNote}</p>

        {/* Responsive 6x6 Interactive Coordinate Grid + Touch D-Pad */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_200px] gap-4 items-center">
          <div className="relative mx-auto w-full max-w-[420px] aspect-square rounded-2xl border-2 border-blue-400/40 bg-slate-900/90 p-2">
            <div className="grid h-full w-full grid-cols-6 grid-rows-6 gap-1.5">
              {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, idx) => {
                const x = idx % GRID_SIZE;
                const y = Math.floor(idx / GRID_SIZE);
                const isBot = botPos.x === x && botPos.y === y;
                const token = tokens.find((t) => t.x === x && t.y === y);
                const drone = drones.find((d) => d.x === x && d.y === y);

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      if (!runningRef.current) return;
                      const stepX = x > botRef.current.x ? 1 : x < botRef.current.x ? -1 : 0;
                      const stepY = y > botRef.current.y ? 1 : y < botRef.current.y ? -1 : 0;
                      if (Math.abs(x - botRef.current.x) >= Math.abs(y - botRef.current.y)) {
                        moveBot(stepX, 0);
                      } else {
                        moveBot(0, stepY);
                      }
                    }}
                    className="relative flex flex-col items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/75 hover:border-blue-400/60 transition-colors select-none"
                    aria-label={`Grid cell ${x},${y}`}
                  >
                    <span className="pointer-events-none absolute top-0.5 left-1 font-mono text-[7.5px] text-slate-600">
                      {x},{y}
                    </span>

                    {isBot ? (
                      <div className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border-2 border-white bg-gradient-to-br from-blue-400 to-blue-600 text-xs font-black text-white shadow-[0_0_20px_rgba(56,189,248,0.85)]">
                        BOT
                      </div>
                    ) : drone ? (
                      <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border-2 border-red-300 bg-[#E04E32] text-[9px] font-black text-white shadow-[0_0_16px_rgba(244,63,94,0.85)] animate-pulse">
                        BUG
                      </div>
                    ) : token ? (
                      <div
                        className={`flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border-2 font-mono text-xs font-black ${TOKEN_STYLE[token.color]}`}
                      >
                        {token.value}
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {(!running || gameOver) && (
              <div className="absolute inset-0 z-30 flex items-center justify-center rounded-2xl bg-slate-950/80 backdrop-blur-sm p-4">
                <div className="max-w-xs rounded-2xl border-2 border-amber-300/70 bg-slate-900/95 p-5 text-center space-y-3 shadow-2xl">
                  <p className="font-mono text-xs font-extrabold uppercase text-amber-300">
                    {gameOver ? 'Round Complete!' : 'Ready to Race'}
                  </p>
                  <h3 className="font-display text-2xl font-black text-white">
                    {gameOver ? `Score: ${score}` : 'Pixel Forge Racer'}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {gameOver
                      ? `Best score (${liveBest} pts) saved to your Computing profile.`
                      : 'Steer the BOT with Arrow Keys, WASD, tap any grid tile, or use the D-pad. Grab only tiles where the IF rule is TRUE!'}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={startOrRestart}
                      className="aaa-bevel-btn aaa-btn-green px-5 py-2.5 text-sm"
                    >
                      {gameOver ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      <span>{gameOver ? 'Play Again' : 'Start Game'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onBack}
                      className="rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-white/20"
                    >
                      Arcade
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Tactile iPad / Touch D-Pad */}
          <div className="flex flex-col items-center gap-2">
            <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
              Drive Controls
            </p>
            <button
              type="button"
              onClick={() => moveBot(0, -1)}
              className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-blue-400/60 bg-slate-800 text-white hover:bg-[#2554D4] active:scale-95"
              aria-label="Move Up"
            >
              <ArrowUp className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => moveBot(-1, 0)}
                className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-blue-400/60 bg-slate-800 text-white hover:bg-[#2554D4] active:scale-95"
                aria-label="Move Left"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => moveBot(0, 1)}
                className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-blue-400/60 bg-slate-800 text-white hover:bg-[#2554D4] active:scale-95"
                aria-label="Move Down"
              >
                <ArrowDown className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => moveBot(1, 0)}
                className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-blue-400/60 bg-slate-800 text-white hover:bg-[#2554D4] active:scale-95"
                aria-label="Move Right"
              >
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
            <p className="text-[11px] text-center text-slate-400 max-w-[180px]">
              Arrow keys, WASD, tap grid squares, or press D-pad.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
