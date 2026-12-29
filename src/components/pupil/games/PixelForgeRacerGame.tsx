import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Cpu,
  Flame,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { dataService } from '../../../services/dataService';
import type { Student } from '../../../types/afl';
import { magicSoundFx } from '../../../utils/magicSoundFx';
import { CelebrationBurst } from '../../shared/MotionPrimitives';
import { CinematicVfxCanvas } from '../CinematicVfxCanvas';
import {
  FloatingScorePopups,
  type FloatingScorePopupItem,
  GameOverlayCard,
  GameTelemetryBar,
} from './GameTelemetryBar';

interface PixelToken {
  id: number;
  x: number;
  y: number;
  value: number;
  color: 'cobalt' | 'emerald' | 'marigold' | 'vermilion';
}

interface GlitchDrone {
  id: number;
  x: number;
  y: number;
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
  cobalt: 'border-sky-300 bg-gradient-to-br from-[#3B82F6] to-[#1E3A8A] text-white shadow-[0_0_18px_rgba(59,130,246,0.75)]',
  emerald: 'border-emerald-200 bg-gradient-to-br from-[#10B981] to-[#065F46] text-white shadow-[0_0_18px_rgba(16,185,129,0.75)]',
  marigold: 'border-amber-200 bg-gradient-to-br from-[#F59E0B] to-[#92400E] text-white shadow-[0_0_18px_rgba(245,158,11,0.75)]',
  vermilion: 'border-rose-200 bg-gradient-to-br from-[#F43F5E] to-[#9F1239] text-white shadow-[0_0_18px_rgba(244,63,94,0.75)]',
};

const COLORS: PixelToken['color'][] = ['cobalt', 'emerald', 'marigold', 'vermilion'];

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

function CyberRoverSprite({ deg }: { deg: number }) {
  return (
    <div
      className="h-[80%] w-[80%] transition-transform duration-150 drop-shadow-[0_0_14px_rgba(56,189,248,0.85)]"
      style={{ transform: `rotate(${deg}deg)` }}
    >
      <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden="true">
        <rect x="6" y="8" width="8" height="32" rx="3" fill="#334155" stroke="#93C5FD" strokeWidth="1.4" />
        <rect x="34" y="8" width="8" height="32" rx="3" fill="#334155" stroke="#93C5FD" strokeWidth="1.4" />
        <rect x="12" y="10" width="24" height="28" rx="7" fill="#1D4ED8" stroke="#E0F2FE" strokeWidth="2" />
        <polygon points="24,4 30,13 18,13" fill="#FACC15" />
        <rect x="16" y="15" width="16" height="9" rx="3" fill="#38BDF8" />
        <circle cx="24" cy="30" r="4" fill="#34D399" />
      </svg>
    </div>
  );
}

function GlitchDroneSprite() {
  return (
    <div className="h-[78%] w-[78%] relative drop-shadow-[0_0_14px_rgba(244,63,94,0.85)]">
      <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden="true">
        <g className="arcade-slow-spin" style={{ transformOrigin: '24px 24px' }}>
          <line x1="6" y1="6" x2="42" y2="42" stroke="#FB7185" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="42" y1="6" x2="6" y2="42" stroke="#FB7185" strokeWidth="3.5" strokeLinecap="round" />
        </g>
        <circle cx="24" cy="24" r="11" fill="#B91C1C" stroke="#FECDD3" strokeWidth="2" />
        <circle cx="24" cy="24" r="4.5" fill="#FEF08A" />
        <circle cx="24" cy="24" r="2" fill="#0F172A" />
      </svg>
    </div>
  );
}

export function PixelForgeRacerGame({
  student,
  bestScore = 0,
  mainTotalScore: _mainTotalScore = 0,
  onBack,
}: PixelForgeRacerGameProps) {
  const isUpperKs2 = student.yearGroup === 'Year 5' || student.yearGroup === 'Year 6';
  const rules = isUpperKs2 ? UPPER_RULES : LOWER_RULES;

  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [botPos, setBotPos] = useState<{ x: number; y: number }>({ x: 1, y: 4 });
  const [botDeg, setBotDeg] = useState(0);
  const [tokens, setTokens] = useState<PixelToken[]>([]);
  const [drones, setDrones] = useState<GlitchDrone[]>([]);
  const [ruleIdx, setRuleIdx] = useState(0);
  const [capturesInRule, setCapturesInRule] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [shields, setShields] = useState(3);
  const [timeLeft, setTimeLeft] = useState(75);
  const [popups, setPopups] = useState<FloatingScorePopupItem[]>([]);
  const [statusNote, setStatusNote] = useState('Steer the Cyber Rover with Arrow Keys, WASD, tap tiles, or the D-pad!');
  const [vfxBurst, setVfxBurst] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);
  const [hitFlash, setHitFlash] = useState(false);

  const botRef = useRef({ x: 1, y: 4 });
  const tokensRef = useRef<PixelToken[]>([]);
  const dronesRef = useRef<GlitchDrone[]>([]);
  const ruleIdxRef = useRef(0);
  const capturesRef = useRef(0);
  const scoreRef = useRef(0);
  const streakRef = useRef(0);
  const shieldsRef = useRef(3);
  const nextIdRef = useRef(1);
  const popupIdRef = useRef(1);
  const runningRef = useRef(false);
  const pausedRef = useRef(false);
  const scoreSavedRef = useRef(false);

  const liveBest = Math.max(bestScore, score);
  const isNewRecord = gameOver && score > 0 && score > bestScore;
  const currentRule = rules[ruleIdx];

  const pushPopup = useCallback(
    (text: string, x: number, y: number, tone: FloatingScorePopupItem['tone'] = 'amber') => {
      const id = popupIdRef.current++;
      const xPct = ((x + 0.5) / GRID_SIZE) * 100;
      const yPct = ((y + 0.5) / GRID_SIZE) * 100;
      setPopups((prev) => [...prev.slice(-4), { id, text, xPct, yPct, tone }]);
      window.setTimeout(() => {
        setPopups((prev) => prev.filter((p) => p.id !== id));
      }, 850);
    },
    []
  );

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

  const togglePause = useCallback(() => {
    if (!runningRef.current) return;
    setPaused((prev) => {
      const next = !prev;
      pausedRef.current = next;
      return next;
    });
  }, []);

  const startOrRestart = useCallback(() => {
    magicSoundFx.playWaveClear();
    scoreSavedRef.current = false;
    pausedRef.current = false;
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
    setBotDeg(0);
    setTokens(initTokens);
    setDrones(initDrones);
    setPopups([]);
    setRuleIdx(0);
    setCapturesInRule(0);
    setScore(0);
    setStreak(0);
    setShields(3);
    setTimeLeft(75);
    setHitFlash(false);
    setPaused(false);
    setGameOver(false);
    setRunning(true);
    setStatusNote(`Live Rule: ${startRule.label} — Collect matching tiles & dodge drones!`);
  }, [isUpperKs2, rules, spawnTokenSet]);

  const moveBot = useCallback(
    (dx: number, dy: number) => {
      if (!runningRef.current || pausedRef.current) return;
      if (dy < 0) setBotDeg(0);
      else if (dx > 0) setBotDeg(90);
      else if (dy > 0) setBotDeg(180);
      else if (dx < 0) setBotDeg(270);

      const next = {
        x: Math.max(0, Math.min(GRID_SIZE - 1, botRef.current.x + dx)),
        y: Math.max(0, Math.min(GRID_SIZE - 1, botRef.current.y + dy)),
      };
      if (next.x === botRef.current.x && next.y === botRef.current.y) return;
      botRef.current = next;
      setBotPos(next);
      magicSoundFx.playTap();

      if (dronesRef.current.some((d) => d.x === next.x && d.y === next.y)) {
        shieldsRef.current = Math.max(0, shieldsRef.current - 1);
        streakRef.current = 0;
        setShields(shieldsRef.current);
        setStreak(0);
        setHitFlash(true);
        pushPopup('DRONE HIT!', next.x, next.y, 'rose');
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
        pushPopup(
          capturesRef.current >= 4 ? `RULE CLEAR +${pts}!` : `+${pts}`,
          next.x,
          next.y,
          capturesRef.current >= 4 ? 'amber' : 'emerald'
        );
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
          const nextSet = stillMatching === 0 ? spawnTokenSet(activeRule, next) : remaining;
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
        pushPopup('FALSE!', next.x, next.y, 'rose');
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
    [rules, saveScore, spawnTokenSet, pushPopup]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!runningRef.current) return;
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        e.preventDefault();
        togglePause();
        return;
      }
      if (pausedRef.current) return;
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
  }, [moveBot, togglePause]);

  useEffect(() => {
    if (!running || gameOver || timeLeft > 0) return;
    runningRef.current = false;
    setRunning(false);
    setGameOver(true);
    saveScore(scoreRef.current, scoreRef.current >= 120);
  }, [gameOver, running, saveScore, timeLeft]);

  useEffect(() => {
    if (!running || gameOver || paused) return;
    const secTimer = window.setInterval(() => {
      setTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    const droneTimer = window.setInterval(() => {
      if (!runningRef.current || pausedRef.current) return;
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
        pushPopup('BUMPED!', botRef.current.x, botRef.current.y, 'rose');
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
  }, [running, gameOver, paused, isUpperKs2, saveScore, pushPopup]);

  return (
    <div className="flex flex-col gap-2.5 flex-1 relative" data-custom-sfx="true">
      <CelebrationBurst triggerKey={confettiKey} />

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
            disabled={!running || gameOver}
            onClick={togglePause}
            className="studio-btn-secondary studio-btn-sm border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white disabled:opacity-40"
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            <span>{paused ? 'Resume' : 'Pause'}</span>
          </button>
        </div>

        <GameTelemetryBar
          tone="dark"
          compact
          items={[
            { label: 'Time', value: `${timeLeft}s`, accent: timeLeft <= 15 ? 'rose' : 'amber' },
            {
              label: 'Shields',
              value: (
                <span className="inline-flex items-center gap-0.5">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Heart
                      key={i}
                      className={`h-3.5 w-3.5 ${
                        i < shields ? 'fill-rose-500 text-rose-400' : 'text-slate-700'
                      }`}
                    />
                  ))}
                </span>
              ),
              accent: 'rose',
            },
            { label: 'Score', value: score, accent: 'emerald' },
            { label: 'Best', value: liveBest, accent: 'amber', icon: <Trophy className="h-3 w-3 text-amber-300" /> },
            ...(streak >= 2
              ? [{ label: 'Combo', value: `×${streak}`, accent: 'amber' as const, icon: <Flame className="h-3 w-3 text-amber-300" /> }]
              : []),
            { label: 'Rule', value: `${capturesInRule}/4`, accent: 'blue', hideOnMobile: true },
          ]}
        />
      </div>

      {/* Main Arena */}
      <section
        className={`relative flex-1 flex flex-col gap-3 overflow-hidden rounded-2xl border-2 bg-[#070E1F] p-3 sm:p-4 text-white shadow-2xl ${
          hitFlash ? 'border-rose-500' : 'border-emerald-400/45'
        }`}
      >
        <CinematicVfxCanvas
          mode="ambient"
          burstNonce={vfxBurst}
          colors={['#FACC15', '#34D399', '#38BDF8', '#FB7185']}
          className="pointer-events-none absolute inset-0 z-20"
        />

        {/* Active IF Rule Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/50 bg-gradient-to-r from-[#0F2047] to-slate-900 px-3.5 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <Cpu className="h-4 w-4 text-amber-300 shrink-0" />
            <span className="font-mono text-xs sm:text-sm font-black text-amber-200 break-words">
              {currentRule.label}
            </span>
          </div>
          <span className="font-mono text-xs font-bold text-emerald-200 tabular-nums pointer-events-none">
            Rover ({botPos.x}, {botPos.y}) · {capturesInRule}/4 to next rule
          </span>
        </div>

        <p className="text-center text-xs font-medium text-slate-200">{statusNote}</p>

        {/* Responsive Coordinate PCB Board + Side-by-Side Tactile D-Pad */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-[1fr_190px] gap-4 items-center">
          <div className="relative mx-auto w-full max-w-[min(58vh,500px)] aspect-square rounded-2xl border-2 border-sky-400/45 bg-[radial-gradient(circle_at_50%_50%,rgba(15,139,109,0.12),rgba(2,6,23,0.96))] p-2 sm:p-2.5 shadow-[0_0_40px_rgba(16,185,129,0.18)]">
            <FloatingScorePopups items={popups} />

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
                      if (!runningRef.current || pausedRef.current) return;
                      const stepX = x > botRef.current.x ? 1 : x < botRef.current.x ? -1 : 0;
                      const stepY = y > botRef.current.y ? 1 : y < botRef.current.y ? -1 : 0;
                      if (Math.abs(x - botRef.current.x) >= Math.abs(y - botRef.current.y)) {
                        moveBot(stepX, 0);
                      } else {
                        moveBot(0, stepY);
                      }
                    }}
                    className={`relative flex items-center justify-center rounded-xl border transition-colors select-none ${
                      isBot
                        ? 'border-sky-300/80 bg-sky-500/15'
                        : 'border-slate-700/75 bg-slate-950/80 hover:border-sky-400/60'
                    }`}
                    aria-label={`Grid cell ${x},${y}`}
                  >
                    <span className="pointer-events-none absolute top-0.5 left-1 font-mono text-xs font-semibold text-slate-300/75">
                      {x},{y}
                    </span>

                    {isBot ? (
                      <CyberRoverSprite deg={botDeg} />
                    ) : drone ? (
                      <GlitchDroneSprite />
                    ) : token ? (
                      <div
                        className={`flex h-[74%] w-[74%] items-center justify-center rounded-xl border-2 font-mono text-xs sm:text-sm font-black transition-transform hover:scale-105 ${TOKEN_STYLE[token.color]}`}
                      >
                        {token.value}
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {!running && !gameOver && (
              <GameOverlayCard
                badge="Selection (IF / ELSE) & Coordinates"
                title="Pixel Forge Racer"
                icon={<Cpu className="h-6 w-6 text-emerald-300" />}
                accent="emerald"
                description="Steer the Cyber Rover with Arrow Keys, WASD, tap tiles, or the D-pad. Grab only chips where the IF rule is TRUE and dodge Glitch Drones!"
                primaryLabel="Start Game"
                primaryIcon={<Play className="h-4 w-4" />}
                onPrimary={startOrRestart}
                secondaryLabel="Back to Games"
                onSecondary={onBack}
              />
            )}

            {paused && !gameOver && (
              <GameOverlayCard
                badge="Game Paused"
                title="Race Paused"
                icon={<Pause className="h-6 w-6 text-amber-300" />}
                accent="amber"
                stats={[
                  { label: 'Score', value: score, accent: 'emerald' },
                  { label: 'Time', value: `${timeLeft}s`, accent: 'amber' },
                ]}
                description="Press P, Escape, or tap Resume to keep collecting matching data chips."
                primaryLabel="Resume"
                primaryIcon={<Play className="h-4 w-4" />}
                onPrimary={togglePause}
                secondaryLabel="Restart"
                onSecondary={startOrRestart}
              />
            )}

            {gameOver && (
              <GameOverlayCard
                badge={isNewRecord ? 'New Personal Best!' : 'Round Complete'}
                title={`Final Score: ${score} pts`}
                icon={<Trophy className="h-6 w-6 text-amber-300" />}
                accent="emerald"
                stats={[
                  { label: 'Score', value: score, accent: 'emerald' },
                  { label: 'Best', value: liveBest, accent: 'amber' },
                ]}
                description="Your best Pixel Forge Racer score is saved to your Computing profile."
                primaryLabel="Play Again"
                primaryIcon={<RotateCcw className="h-4 w-4" />}
                onPrimary={startOrRestart}
                secondaryLabel="Back to Games"
                onSecondary={onBack}
              />
            )}
          </div>

          {/* Tactile iPad / Touch D-Pad */}
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-slate-950/60 p-4">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-slate-300">
              Rover Controls
            </p>
            <button
              type="button"
              onClick={() => moveBot(0, -1)}
              className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-sky-400/60 bg-slate-800 text-white hover:bg-strand-systems active:scale-95 transition-colors"
              aria-label="Move Up"
            >
              <ArrowUp className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => moveBot(-1, 0)}
                className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-sky-400/60 bg-slate-800 text-white hover:bg-strand-systems active:scale-95 transition-colors"
                aria-label="Move Left"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => moveBot(0, 1)}
                className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-sky-400/60 bg-slate-800 text-white hover:bg-strand-systems active:scale-95 transition-colors"
                aria-label="Move Down"
              >
                <ArrowDown className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => moveBot(1, 0)}
                className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-sky-400/60 bg-slate-800 text-white hover:bg-strand-systems active:scale-95 transition-colors"
                aria-label="Move Right"
              >
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-center text-slate-300 leading-snug">
              Arrow keys, WASD, tap grid tiles, or D-pad.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
