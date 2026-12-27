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
  Star,
  Timer,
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
  GameOverlayCard,
  GameTelemetryBar,
  type ScorePopupItem,
} from './GameTelemetryBar';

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
  {
    label: 'IF colour = MARIGOLD OR EMERALD',
    check: (t) => t.color === 'marigold' || t.color === 'emerald',
  },
  { label: 'IF number is ODD AND > 5', check: (t) => t.value % 2 === 1 && t.value > 5 },
];

const TOKEN_STYLE: Record<PixelToken['color'], string> = {
  cobalt: 'border-sky-300 bg-strand-systems text-white shadow-[0_0_16px_rgba(37,84,212,0.75)]',
  emerald: 'border-emerald-200 bg-strand-programming text-white shadow-[0_0_16px_rgba(15,139,109,0.75)]',
  marigold: 'border-amber-200 bg-strand-data text-white shadow-[0_0_16px_rgba(217,138,22,0.75)]',
  vermilion: 'border-rose-200 bg-strand-media text-white shadow-[0_0_16px_rgba(224,78,50,0.75)]',
};

const COLORS: PixelToken['color'][] = ['cobalt', 'emerald', 'marigold', 'vermilion'];

function CyberRoverSvg({ headingDeg }: { headingDeg: number }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className="h-10 w-10 sm:h-11 sm:w-11 drop-shadow-[0_0_14px_rgba(56,189,248,0.85)] transition-transform duration-150"
      style={{ transform: `rotate(${headingDeg}deg)` }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="roverBody" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>
      {/* Wheels */}
      <rect x="6" y="10" width="6" height="10" rx="2.5" fill="#0F172A" stroke="#93C5FD" strokeWidth="1.5" />
      <rect x="36" y="10" width="6" height="10" rx="2.5" fill="#0F172A" stroke="#93C5FD" strokeWidth="1.5" />
      <rect x="6" y="28" width="6" height="10" rx="2.5" fill="#0F172A" stroke="#93C5FD" strokeWidth="1.5" />
      <rect x="36" y="28" width="6" height="10" rx="2.5" fill="#0F172A" stroke="#93C5FD" strokeWidth="1.5" />
      {/* Chassis */}
      <rect x="12" y="9" width="24" height="30" rx="7" fill="url(#roverBody)" stroke="#E0F2FE" strokeWidth="2" />
      {/* Forward visor / prow */}
      <polygon points="24,3 30,11 18,11" fill="#FDE047" />
      <rect x="17" y="16" width="14" height="8" rx="3" fill="#060B18" stroke="#7DD3FC" strokeWidth="1.5" />
      <circle cx="21" cy="20" r="1.8" fill="#34D399" />
      <circle cx="27" cy="20" r="1.8" fill="#34D399" />
      {/* Thruster core */}
      <rect x="19" y="29" width="10" height="5" rx="2" fill="#38BDF8" fillOpacity="0.6" />
    </svg>
  );
}

function GlitchDroneSvg() {
  return (
    <svg
      viewBox="0 0 48 48"
      className="arcade-hover-bob h-9 w-9 sm:h-10 sm:w-10 drop-shadow-[0_0_14px_rgba(244,63,94,0.85)]"
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="18" fill="rgba(224,78,50,0.22)" />
      <line x1="8" y1="12" x2="17" y2="19" stroke="#FDA4AF" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="40" y1="12" x2="31" y2="19" stroke="#FDA4AF" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="8" y1="36" x2="17" y2="29" stroke="#FDA4AF" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="40" y1="36" x2="31" y2="29" stroke="#FDA4AF" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="8" cy="12" r="3" fill="#FDE047" />
      <circle cx="40" cy="12" r="3" fill="#FDE047" />
      <circle cx="8" cy="36" r="3" fill="#FDE047" />
      <circle cx="40" cy="36" r="3" fill="#FDE047" />
      <polygon
        points="24,12 34,24 24,36 14,24"
        fill="#E04E32"
        stroke="#FECDD3"
        strokeWidth="2"
      />
      <circle cx="24" cy="24" r="4.5" fill="#060B18" />
      <circle cx="24" cy="24" r="2.2" fill="#FDE047" />
    </svg>
  );
}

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

export function PixelForgeRacerGame({
  student,
  bestScore = 0,
  mainTotalScore = 0,
  onBack,
}: PixelForgeRacerGameProps) {
  const isUpperKs2 = student.yearGroup === 'Year 5' || student.yearGroup === 'Year 6';
  const rules = isUpperKs2 ? UPPER_RULES : LOWER_RULES;

  const [started, setStarted] = useState(false);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [botPos, setBotPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [botHeading, setBotHeading] = useState<number>(0);
  const [tokens, setTokens] = useState<PixelToken[]>([]);
  const [drones, setDrones] = useState<GlitchDrone[]>([]);
  const [ruleIdx, setRuleIdx] = useState(0);
  const [capturesInRule, setCapturesInRule] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [shields, setShields] = useState(3);
  const [timeLeft, setTimeLeft] = useState(75);
  const [statusNote, setStatusNote] = useState(
    'Steer the Cyber Rover using Arrow Keys, WASD, or the D-pad below!'
  );
  const [vfxBurst, setVfxBurst] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);
  const [hitFlash, setHitFlash] = useState(false);
  const [popups, setPopups] = useState<ScorePopupItem[]>([]);

  const botRef = useRef({ x: 0, y: 0 });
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
  const scoreSavedRef = useRef(false);

  const liveBest = Math.max(bestScore, score);
  const currentRule = rules[ruleIdx];

  const pushPopup = useCallback(
    (text: string, gridX: number, gridY: number, tone: ScorePopupItem['tone'] = 'emerald') => {
      const id = popupIdRef.current++;
      const x = ((gridX + 0.5) / GRID_SIZE) * 100;
      const y = ((gridY + 0.5) / GRID_SIZE) * 100;
      setPopups((prev) => [...prev.slice(-5), { id, text, x, y, tone }]);
      window.setTimeout(() => {
        setPopups((prev) => prev.filter((item) => item.id !== id));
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
    if (!started || gameOver) return;
    setPaused((prev) => {
      const next = !prev;
      runningRef.current = !next;
      setRunning(!next);
      return next;
    });
  }, [gameOver, started]);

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
    setBotHeading(0);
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
    setStarted(true);
    setPaused(false);
    setRunning(true);
    setStatusNote(`Live Rule: ${startRule.label} — Collect matching tiles & dodge drones!`);
  }, [isUpperKs2, rules, spawnTokenSet]);

  const moveBot = useCallback(
    (dx: number, dy: number) => {
      if (!runningRef.current) return;
      if (dy < 0) setBotHeading(0);
      else if (dx > 0) setBotHeading(90);
      else if (dy > 0) setBotHeading(180);
      else if (dx < 0) setBotHeading(270);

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
        pushPopup(`+${pts} TRUE`, next.x, next.y, 'emerald');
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
        pushPopup('FALSE -1', next.x, next.y, 'rose');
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
    [pushPopup, rules, saveScore, spawnTokenSet]
  );

  // Keyboard movement + Universal Pause (P / Esc)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && started && !gameOver) {
        e.preventDefault();
        togglePause();
        return;
      }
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
  }, [gameOver, moveBot, started, togglePause]);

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
        pushPopup('DRONE HIT!', botRef.current.x, botRef.current.y, 'rose');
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
  }, [running, gameOver, paused, isUpperKs2, pushPopup, saveScore]);

  return (
    <div className="space-y-4 relative" data-custom-sfx="true">
      <CelebrationBurst triggerKey={confettiKey} />

      {/* Top HUD */}
      <section className="house-card-emerald relative overflow-hidden bg-slate-950 text-white">
        <div className="relative z-10 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="studio-btn-sm inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-extrabold text-white hover:bg-white/20 shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Hub</span>
            </button>
            <div className="min-w-0">
              <p className="text-xs font-bold text-emerald-200">
                Selection (IF/ELSE) &amp; Coordinates
              </p>
              <h2 className="font-display text-lg sm:text-xl font-black text-white truncate">
                Pixel Forge Racer
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <GameTelemetryBar
              compact
              items={[
                {
                  label: 'Hearts',
                  tone: 'rose',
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
                },
                {
                  label: 'Time',
                  value: `${timeLeft}s`,
                  tone: timeLeft <= 15 ? 'rose' : 'amber',
                  icon: <Timer className="h-3.5 w-3.5 text-amber-300" />,
                },
                {
                  label: 'Score',
                  value: streak >= 2 ? `${score} (×${streak})` : score,
                  tone: 'emerald',
                  icon:
                    streak >= 2 ? (
                      <Flame className="h-3.5 w-3.5 text-amber-300" />
                    ) : (
                      <Trophy className="h-3.5 w-3.5 text-amber-300" />
                    ),
                },
                {
                  label: 'Best',
                  value: liveBest,
                  tone: 'amber',
                },
                {
                  label: 'Total',
                  value: mainTotalScore,
                  tone: 'blue',
                  icon: <Star className="h-3.5 w-3.5 text-sky-300 fill-sky-300" />,
                  hideBelowSm: true,
                },
              ]}
            />
            {started && !gameOver && (
              <button
                type="button"
                onClick={togglePause}
                className="studio-btn-sm inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-extrabold text-white hover:bg-white/20"
              >
                {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                <span>{paused ? 'Resume' : 'Pause'}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main Game Arena */}
      <section
        className={`relative overflow-hidden rounded-2xl border-2 bg-slate-950 p-4 sm:p-5 text-white shadow-2xl space-y-4 ${
          hitFlash ? 'border-rose-500' : 'border-amber-400/50'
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
          <span className="pointer-events-none select-none font-mono text-xs font-black text-emerald-200 tabular-nums">
            Rover ({botPos.x}, {botPos.y}) · {capturesInRule}/4
          </span>
        </div>

        <p className="text-center text-xs font-semibold text-sky-200">{statusNote}</p>

        {/* Responsive 6x6 Interactive Coordinate Grid + Touch D-Pad */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_220px] gap-4 items-center">
          <div className="relative mx-auto w-full max-w-[440px] aspect-square rounded-2xl border-2 border-sky-400/40 bg-slate-900/90 p-2">
            <FloatingScorePopups popups={popups} />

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
                    className="relative flex flex-col items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/75 hover:border-sky-400/60 transition-colors select-none"
                    aria-label={`Grid cell ${x},${y}`}
                  >
                    <span className="pointer-events-none absolute top-0.5 left-1 font-mono text-[9px] text-slate-500">
                      {x},{y}
                    </span>

                    {isBot ? (
                      <CyberRoverSvg headingDeg={botHeading} />
                    ) : drone ? (
                      <GlitchDroneSvg />
                    ) : token ? (
                      <div
                        className={`flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg border-2 font-mono text-xs sm:text-sm font-black ${TOKEN_STYLE[token.color]}`}
                      >
                        {token.value}
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {(!started || paused || gameOver) && (
              <GameOverlayCard
                eyebrow={gameOver ? 'Round Complete' : paused ? 'Game Paused' : 'Mission Briefing'}
                title={
                  gameOver
                    ? `Score: ${score}`
                    : paused
                      ? 'Cyber Rover Paused'
                      : 'Pixel Forge Racer'
                }
                description={
                  gameOver
                    ? `Best score (${liveBest} pts) saved to your Computing profile.`
                    : paused
                      ? 'Press P, Esc, or Resume to continue collecting matching tiles.'
                      : 'Steer the Cyber Rover with Arrow Keys, WASD, tap grid tiles, or use the D-pad. Grab only tiles where the IF rule is TRUE!'
                }
                accent={gameOver ? 'emerald' : paused ? 'amber' : 'blue'}
                stats={
                  gameOver
                    ? [
                        { label: 'Score', value: score, tone: 'emerald' },
                        { label: 'Best', value: liveBest, tone: 'amber' },
                      ]
                    : undefined
                }
              >
                {paused ? (
                  <button
                    type="button"
                    onClick={togglePause}
                    className="aaa-bevel-btn aaa-btn-green studio-btn-lg px-5 text-sm"
                  >
                    <Play className="h-4 w-4" />
                    <span>Resume</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startOrRestart}
                    className="aaa-bevel-btn aaa-btn-green studio-btn-lg px-5 text-sm"
                  >
                    {gameOver ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    <span>{gameOver ? 'Play Again' : 'Start Game'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onBack}
                  className="studio-btn-lg rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-extrabold text-white hover:bg-white/20"
                >
                  Hub
                </button>
              </GameOverlayCard>
            )}
          </div>

          {/* Tactile iPad / Touch D-Pad */}
          <div className="flex flex-col items-center gap-2">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-slate-400">
              Drive Controls
            </p>
            <button
              type="button"
              onClick={() => moveBot(0, -1)}
              className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-sky-400/60 bg-slate-800 text-white hover:bg-strand-systems active:scale-95"
              aria-label="Move Up"
            >
              <ArrowUp className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => moveBot(-1, 0)}
                className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-sky-400/60 bg-slate-800 text-white hover:bg-strand-systems active:scale-95"
                aria-label="Move Left"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => moveBot(0, 1)}
                className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-sky-400/60 bg-slate-800 text-white hover:bg-strand-systems active:scale-95"
                aria-label="Move Down"
              >
                <ArrowDown className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => moveBot(1, 0)}
                className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-sky-400/60 bg-slate-800 text-white hover:bg-strand-systems active:scale-95"
                aria-label="Move Right"
              >
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-center text-slate-400 max-w-[190px]">
              Arrow keys, WASD, tap grid squares, or press D-pad. Press P to pause.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
