import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Binary,
  CheckCircle2,
  Compass,
  Cpu,
  Flame,
  Heart,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Timer,
  Trophy,
  Undo2,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { dataService } from '../../../services/dataService';
import type { Student } from '../../../types/afl';
import {
  BINARY_BLITZ_ARENA_BG,
  GAME_WORLD_CROPS,
  MAZE_OASIS_ARENA_BG,
  MAZE_ROVER_HERO_FIGURE,
  PHISH_GUARD_ARENA_BG,
} from '../../../utils/aaaGameAssets';
import { magicSoundFx } from '../../../utils/magicSoundFx';
import { CelebrationBurst } from '../../shared/MotionPrimitives';
import { CinematicVfxCanvas } from '../CinematicVfxCanvas';
import {
  FloatingScorePopups,
  GameOverlayCard,
  GameTelemetryBar,
  type ScorePopupItem,
} from './GameTelemetryBar';

interface ExtraGameProps {
  student: Student;
  bestScore?: number;
  mainTotalScore?: number;
  onBack: () => void;
}

// ============================================================================
// CUSTOM SCULPTED GAME PROPS FOR ALGORITHM MAZE RUNNER (ZERO PLAIN BOXES)
// ============================================================================
function MazeObstacleGraphic({ theme }: { theme: 'corniche' | 'mangrove' | 'quantum' }) {
  if (theme === 'quantum') {
    return (
      <svg viewBox="0 0 64 64" className="h-full w-full drop-shadow-[0_4px_8px_rgba(0,0,0,0.6)]" aria-hidden="true">
        <defs>
          <linearGradient id="qPillar" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1E3A8A" />
            <stop offset="55%" stopColor="#0F172A" />
            <stop offset="100%" stopColor="#1E293B" />
          </linearGradient>
          <linearGradient id="qCore" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="50%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#2554D4" />
          </linearGradient>
        </defs>
        <ellipse cx="32" cy="54" rx="22" ry="7" fill="rgba(2,6,23,0.65)" />
        <polygon points="32,8 52,20 48,50 32,56 16,50 12,20" fill="url(#qPillar)" stroke="#60A5FA" strokeWidth="2.2" />
        <polygon points="32,8 52,20 32,30 12,20" fill="#2554D4" fillOpacity="0.65" />
        <polygon points="32,16 39,26 32,48 25,26" fill="url(#qCore)" />
        <circle cx="32" cy="24" r="3" fill="#FFFFFF" />
      </svg>
    );
  }

  if (theme === 'mangrove') {
    return (
      <svg viewBox="0 0 64 64" className="h-full w-full drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]" aria-hidden="true">
        <defs>
          <linearGradient id="mRock" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#64748B" />
            <stop offset="100%" stopColor="#1E293B" />
          </linearGradient>
          <linearGradient id="mLeaf" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#065F46" />
          </linearGradient>
        </defs>
        <ellipse cx="32" cy="53" rx="24" ry="8" fill="rgba(6,78,59,0.55)" />
        <path d="M12 46 Q14 26 28 24 Q44 20 52 40 Q54 52 32 54 Q12 54 12 46Z" fill="url(#mRock)" stroke="#94A3B8" strokeWidth="1.5" />
        <path d="M24 30 C16 14 28 8 34 18 C42 8 54 16 44 28 C38 32 28 33 24 30Z" fill="url(#mLeaf)" stroke="#A7F3D0" strokeWidth="1.2" />
        <circle cx="29" cy="19" r="2.2" fill="#FEF08A" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 64 64" className="h-full w-full drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]" aria-hidden="true">
      <defs>
        <linearGradient id="sandFaceL" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id="sandFaceR" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#78350F" />
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="54" rx="23" ry="7" fill="rgba(69,26,3,0.6)" />
      <polygon points="32,9 12,48 32,54" fill="url(#sandFaceL)" stroke="#FEF3C7" strokeWidth="1.4" />
      <polygon points="32,9 52,48 32,54" fill="url(#sandFaceR)" stroke="#F59E0B" strokeWidth="1.4" />
      <line x1="22" y1="30" x2="32" y2="34" stroke="#FEF3C7" strokeWidth="1.5" strokeOpacity="0.6" />
      <line x1="17" y1="40" x2="32" y2="44" stroke="#FEF3C7" strokeWidth="1.5" strokeOpacity="0.5" />
      <polygon points="32,14 36,24 32,27 28,24" fill="#FEF08A" />
    </svg>
  );
}

function MazeCrystalGraphic() {
  return (
    <svg viewBox="0 0 56 56" className="h-[78%] w-[78%] animate-bounce drop-shadow-[0_0_12px_rgba(250,204,21,0.9)]" style={{ animationDuration: '2.2s' }} aria-hidden="true">
      <defs>
        <linearGradient id="cryGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="48%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#0F8B6D" />
        </linearGradient>
      </defs>
      <circle cx="28" cy="28" r="22" fill="rgba(250,204,21,0.2)" />
      <polygon points="28,6 44,24 28,50 12,24" fill="url(#cryGold)" stroke="#FFFFFF" strokeWidth="2" />
      <polygon points="28,6 36,24 28,34 20,24" fill="#FEF9C3" fillOpacity="0.72" />
      <circle cx="24" cy="18" r="2.2" fill="#FFFFFF" />
    </svg>
  );
}

function MazeGoalPortalGraphic() {
  return (
    <svg viewBox="0 0 64 64" className="h-[88%] w-[88%] drop-shadow-[0_0_14px_rgba(52,211,153,0.95)]" aria-hidden="true">
      <defs>
        <radialGradient id="portalGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ECFDF5" />
          <stop offset="45%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#065F46" stopOpacity="0.2" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="27" fill="url(#portalGlow)" />
      <circle cx="32" cy="32" r="22" fill="none" stroke="#FEF08A" strokeWidth="2.8" strokeDasharray="8 5" className="origin-center animate-spin" style={{ animationDuration: '7s' }} />
      <circle cx="32" cy="32" r="14" fill="#0F8B6D" stroke="#FFFFFF" strokeWidth="2" />
      <polygon points="32,20 35.5,27.5 43.5,28.5 37.5,34 39,42 32,38 25,42 26.5,34 20.5,28.5 28.5,27.5" fill="#FDE047" />
    </svg>
  );
}

// ============================================================================
// GAME 1: ALGORITHM MAZE RUNNER (CINEMATIC 6x6 QATAR OASIS ROVER LABYRINTH)
// ============================================================================
type MazeCmd = 'FWD' | 'LEFT' | 'RIGHT' | 'REPEAT2';
type Dir = 0 | 1 | 2 | 3; // 0=North, 1=East, 2=South, 3=West

interface MazeLevel {
  name: string;
  shortName: string;
  difficultyLabel: string;
  badgeClass: string;
  theme: 'corniche' | 'mangrove' | 'quantum';
  start: { x: number; y: number; dir: Dir };
  goal: { x: number; y: number };
  walls: string[];
  crystals: string[];
  hint: string;
}

const MAZE_LEVELS: MazeLevel[] = [
  {
    name: 'Stage 1 · Doha Corniche Path',
    shortName: '1. Corniche',
    difficultyLabel: 'Stage 1 · Easy',
    badgeClass: 'border-emerald-300 bg-emerald-500/25 text-emerald-100',
    theme: 'corniche',
    start: { x: 0, y: 4, dir: 1 },
    goal: { x: 4, y: 2 },
    walls: ['2,4', '2,3', '3,1', '1,1'],
    crystals: ['1,4', '3,4', '4,3'],
    hint: 'Steer around the sandstone blocks, collect the data crystals, and reach the finish square.',
  },
  {
    name: 'Stage 2 · Al Thakira Mangrove Loop',
    shortName: '2. Mangroves',
    difficultyLabel: 'Stage 2 · Medium',
    badgeClass: 'border-amber-300 bg-amber-500/25 text-amber-100',
    theme: 'mangrove',
    start: { x: 0, y: 5, dir: 0 },
    goal: { x: 5, y: 0 },
    walls: ['1,5', '1,4', '1,3', '3,2', '3,1', '3,0', '4,4'],
    crystals: ['0,2', '2,2', '5,2'],
    hint: 'Use Repeat 2× to travel down straight paths with fewer blocks.',
  },
  {
    name: 'Stage 3 · West Bay Challenge',
    shortName: '3. West Bay',
    difficultyLabel: 'Stage 3 · Hard',
    badgeClass: 'border-red-300 bg-strand-media/25 text-red-100',
    theme: 'quantum',
    start: { x: 0, y: 0, dir: 1 },
    goal: { x: 5, y: 5 },
    walls: ['2,0', '2,1', '2,2', '4,2', '4,3', '4,4', '1,4', '2,4'],
    crystals: ['1,2', '3,3', '5,3'],
    hint: 'Work around the walls step by step. Watch each block light up as it runs to spot mistakes.',
  },
];

const DIR_DELTA: Record<Dir, { dx: number; dy: number; label: string; deg: number }> = {
  0: { dx: 0, dy: -1, label: 'North', deg: 0 },
  1: { dx: 1, dy: 0, label: 'East', deg: 90 },
  2: { dx: 0, dy: 1, label: 'South', deg: 180 },
  3: { dx: -1, dy: 0, label: 'West', deg: 270 },
};

const CMD_META: Record<MazeCmd, { short: string; cls: string }> = {
  FWD: { short: 'FWD ↑', cls: 'border-blue-400/70 bg-blue-600/30 text-blue-100' },
  LEFT: { short: 'LEFT ↺', cls: 'border-blue-400/60 bg-strand-systems/25 text-blue-100' },
  RIGHT: { short: 'RIGHT ↻', cls: 'border-blue-400/60 bg-strand-systems/25 text-blue-100' },
  REPEAT2: { short: 'REPEAT ×2', cls: 'border-amber-400/80 bg-amber-500/30 text-amber-100' },
};

export function AlgorithmMazeRunnerGame({
  student,
  bestScore = 0,
  mainTotalScore = 0,
  onBack,
}: ExtraGameProps) {
  const [levelIdx, setLevelIdx] = useState(0);
  const level = MAZE_LEVELS[levelIdx];
  const [queue, setQueue] = useState<MazeCmd[]>([]);
  const [bot, setBot] = useState(level.start);
  const [visited, setVisited] = useState<string[]>([`${level.start.x},${level.start.y}`]);
  const [collected, setCollected] = useState<string[]>([]);
  const [completedWorlds, setCompletedWorlds] = useState<number[]>([]);
  const [running, setRunning] = useState(false);
  const [activeQueueIdx, setActiveQueueIdx] = useState<number | null>(null);
  const [bumpFlash, setBumpFlash] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string>(
    'Build your rover algorithm and press Run Algorithm to reach the Oasis Portal!'
  );
  const [score, setScore] = useState(0);
  const [lastEarned, setLastEarned] = useState<{ pts: number; crystals: number } | null>(null);
  const [wonLevel, setWonLevel] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);
  const [vfxBurst, setVfxBurst] = useState(0);
  const [popups, setPopups] = useState<ScorePopupItem[]>([]);

  const timerRef = useRef<number | null>(null);
  const popupIdRef = useRef(1);
  const pushPopup = (text: string, x = 50, y = 40, tone: ScorePopupItem['tone'] = 'emerald') => {
    const id = popupIdRef.current++;
    setPopups((prev) => [...prev.slice(-4), { id, text, x, y, tone }]);
    window.setTimeout(() => {
      setPopups((prev) => prev.filter((item) => item.id !== id));
    }, 850);
  };

  const clearRunTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearRunTimer();
  }, []);

  const liveBest = Math.max(bestScore, score);

  const resetLevel = (idx = levelIdx, clearQueue = false) => {
    clearRunTimer();
    const lv = MAZE_LEVELS[idx];
    if (clearQueue) setQueue([]);
    setBot(lv.start);
    setVisited([`${lv.start.x},${lv.start.y}`]);
    setCollected([]);
    setRunning(false);
    setActiveQueueIdx(null);
    setBumpFlash(false);
    setWonLevel(false);
    setLastEarned(null);
    setStatusMsg(`Ready on ${lv.name}. Add movement blocks and launch your Rover!`);
  };

  const selectWorld = (idx: number) => {
    if (running) return;
    magicSoundFx.playTap();
    setLevelIdx(idx);
    resetLevel(idx, true);
  };

  const addCmd = (cmd: MazeCmd) => {
    if (running || queue.length >= 20) return;
    magicSoundFx.playTap();
    setQueue((prev) => [...prev, cmd]);
  };

  const removeLastCmd = () => {
    if (running || queue.length === 0) return;
    magicSoundFx.playTap();
    setQueue((prev) => prev.slice(0, -1));
  };

  const runAlgorithm = () => {
    if (running || queue.length === 0) return;
    clearRunTimer();

    const expanded: Array<{ cmd: 'FWD' | 'LEFT' | 'RIGHT'; sourceIdx: number }> = [];
    for (let i = 0; i < queue.length; i++) {
      const c = queue[i];
      if (c === 'REPEAT2') {
        const prev = expanded[expanded.length - 1];
        if (prev) expanded.push({ cmd: prev.cmd, sourceIdx: i });
      } else {
        expanded.push({ cmd: c, sourceIdx: i });
      }
    }

    if (expanded.length === 0) {
      setStatusMsg('Add Forward, Turn Left, or Turn Right before Repeat Last 2×!');
      return;
    }

    setRunning(true);
    setWonLevel(false);
    setBumpFlash(false);
    let cur = { ...level.start };
    const found: string[] = [];
    const trail: string[] = [`${cur.x},${cur.y}`];
    setBot(cur);
    setVisited(trail);
    setCollected([]);
    setActiveQueueIdx(expanded[0].sourceIdx);
    setStatusMsg('Rover thrusters engaged — executing your algorithm...');
    magicSoundFx.playTap();

    let step = 0;
    timerRef.current = window.setInterval(() => {
      if (step >= expanded.length) {
        clearRunTimer();
        setRunning(false);
        setActiveQueueIdx(null);
        magicSoundFx.playGentleMiss();
        setStatusMsg('Rover stopped short of the Oasis Portal — add more steps and run again!');
        return;
      }

      const item = expanded[step];
      setActiveQueueIdx(item.sourceIdx);
      step += 1;

      if (item.cmd === 'LEFT') {
        cur = { ...cur, dir: (((cur.dir + 3) % 4) as Dir) };
        magicSoundFx.playTap();
      } else if (item.cmd === 'RIGHT') {
        cur = { ...cur, dir: (((cur.dir + 1) % 4) as Dir) };
        magicSoundFx.playTap();
      } else {
        const d = DIR_DELTA[cur.dir];
        const nx = cur.x + d.dx;
        const ny = cur.y + d.dy;
        const key = `${nx},${ny}`;
        if (nx < 0 || nx > 5 || ny < 0 || ny > 5 || level.walls.includes(key)) {
          clearRunTimer();
          setRunning(false);
          setActiveQueueIdx(null);
          setBumpFlash(true);
          window.setTimeout(() => setBumpFlash(false), 500);
          magicSoundFx.playGentleMiss();
          setStatusMsg('Shield Bump! Your Rover hit an obstacle — edit your blocks to steer around it.');
          return;
        }
        cur = { ...cur, x: nx, y: ny };
        if (!trail.includes(key)) {
          trail.push(key);
          setVisited([...trail]);
        }
        if (level.crystals.includes(key) && !found.includes(key)) {
          found.push(key);
          setCollected([...found]);
          setVfxBurst((b) => b + 1);
          magicSoundFx.playSpellMatch(found.length);
        } else {
          magicSoundFx.playTap();
        }
      }

      setBot({ ...cur });

      if (cur.x === level.goal.x && cur.y === level.goal.y) {
        clearRunTimer();
        setRunning(false);
        setActiveQueueIdx(null);
        setWonLevel(true);
        const earnedScore = 120 + found.length * 40 + Math.max(0, (16 - queue.length) * 5);
        const nextTotal = score + earnedScore;
        setScore(nextTotal);
        const rewardBonus = 25 + found.length * 10;
        setLastEarned({ pts: earnedScore, crystals: found.length });
        setCompletedWorlds((prev) => (prev.includes(levelIdx) ? prev : [...prev, levelIdx]));
        dataService.recordMiniGameReward(student.code, 'mazeRunner', nextTotal, rewardBonus, 1);
        setConfettiKey((k) => k + 1);
        setVfxBurst((b) => b + 1);
        pushPopup(`+${earnedScore} PORTAL!`, 50, 35, 'emerald');
        magicSoundFx.playVictoryFanfare();
        setStatusMsg(
          `Oasis Portal Reached! +${earnedScore} pts (${found.length}/${level.crystals.length} crystals collected).`
        );
      }
    }, 280);
  };

  return (
    <div className="space-y-4 relative">
      <CelebrationBurst triggerKey={confettiKey} />

      {/* Cinematic Oasis Top HUD Banner (Emerald Logic · Programming Strand) */}
      <section className="house-card-emerald relative overflow-hidden bg-slate-950 text-white">
        <img
          src={GAME_WORLD_CROPS.mazeRunner.image}
          alt={GAME_WORLD_CROPS.mazeRunner.title}
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-70"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/94 via-slate-950/80 to-slate-950/65" />

        <div className="relative z-10 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-2xl border-2 border-amber-300/80 bg-slate-900 shadow-md">
              <img
                src={MAZE_ROVER_HERO_FIGURE}
                alt="Qatar Oasis Rover"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-lg border px-2 py-0.5 text-xs font-extrabold ${level.badgeClass}`}>
                  {level.difficultyLabel}
                </span>
                <span className="text-xs font-bold text-amber-200">
                  Algorithms &amp; Loops
                </span>
              </div>
              <h3 className="font-display text-lg sm:text-xl font-extrabold text-white truncate">
                {level.name}
              </h3>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <GameTelemetryBar
              compact
              items={[
                {
                  label: 'Crystals',
                  value: `${collected.length}/${level.crystals.length}`,
                  tone: 'amber',
                  icon: <Sparkles className="h-3.5 w-3.5 text-amber-300" />,
                },
                {
                  label: 'Score',
                  value: score,
                  tone: 'emerald',
                  icon: <Trophy className="h-3.5 w-3.5 text-emerald-300" />,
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
            <button
              type="button"
              onClick={onBack}
              className="studio-btn-sm inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3 text-xs font-extrabold text-white hover:bg-white/25 whitespace-nowrap"
            >
              ← Hub
            </button>
          </div>
        </div>

        {/* World Selector Strip */}
        <div className="relative z-10 border-t border-white/10 bg-slate-950/65 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 backdrop-blur-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {MAZE_LEVELS.map((lv, idx) => {
              const active = idx === levelIdx;
              const cleared = completedWorlds.includes(idx);
              return (
                <button
                  key={lv.name}
                  type="button"
                  disabled={running}
                  onClick={() => selectWorld(idx)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-extrabold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-strand-systems text-white shadow-sm ring-1 ring-blue-300'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  {cleared && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />}
                  <span>{lv.shortName}</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-xs font-bold uppercase text-blue-200">Live Drive:</span>
            {(
              [
                { label: '↺ Left', cmd: 'LEFT' as const },
                { label: '↑ Step', cmd: 'FWD' as const },
                { label: '↻ Right', cmd: 'RIGHT' as const },
              ] as const
            ).map((step) => (
              <button
                key={step.cmd}
                type="button"
                disabled={running || wonLevel}
                onClick={() => {
                  magicSoundFx.playTap();
                  setQueue((q) => [...q.slice(-17), step.cmd]);
                  if (step.cmd === 'LEFT') {
                    setBot((prev) => ({ ...prev, dir: ((prev.dir + 3) % 4) as Dir }));
                  } else if (step.cmd === 'RIGHT') {
                    setBot((prev) => ({ ...prev, dir: ((prev.dir + 1) % 4) as Dir }));
                  } else {
                    setBot((prev) => {
                      const d = DIR_DELTA[prev.dir];
                      const nx = prev.x + d.dx;
                      const ny = prev.y + d.dy;
                      const key = `${nx},${ny}`;
                      if (nx < 0 || nx > 5 || ny < 0 || ny > 5 || level.walls.includes(key)) {
                        setBumpFlash(true);
                        window.setTimeout(() => setBumpFlash(false), 260);
                        magicSoundFx.playShieldHit();
                        setStatusMsg('Obstacle ahead! Turn left or right to steer around the wall.');
                        return prev;
                      }
                      setVisited((v) => (v.includes(key) ? v : [...v, key]));
                      if (level.crystals.includes(key)) {
                        setCollected((c) => {
                          if (c.includes(key)) return c;
                          magicSoundFx.playComboRise(c.length + 1);
                          return [...c, key];
                        });
                      }
                      if (nx === level.goal.x && ny === level.goal.y) {
                        const pts = 120 + collected.length * 25;
                        setWonLevel(true);
                        setScore((s) => s + pts);
                        setLastEarned({ pts, crystals: collected.length });
                        setCompletedWorlds((w) => (w.includes(levelIdx) ? w : [...w, levelIdx]));
                        setConfettiKey((k) => k + 1);
                        pushPopup(`+${pts}`, 50, 35, 'emerald');
                        magicSoundFx.playWaveClear();
                        dataService.recordMiniGameReward(student.code, 'mazeRunner', score + pts, 20, 1);
                        setStatusMsg('Oasis Portal reached by live driving! Try Run Algorithm for a loop challenge!');
                      }
                      return { ...prev, x: nx, y: ny };
                    });
                  }
                }}
                className="rounded-lg border border-blue-300/40 bg-strand-systems/20 px-2 py-1 text-xs font-extrabold text-blue-100 hover:bg-strand-systems/35 disabled:opacity-45"
              >
                {step.label}
              </button>
            ))}
          </div>
          <span className="text-xs font-semibold text-slate-300 flex items-center gap-1">
            <Compass className="h-3.5 w-3.5 text-amber-300" />
            Facing: <strong className="text-white">{DIR_DELTA[bot.dir].label}</strong>
          </span>
        </div>
      </section>

      {/* Main Split Arena + Futuristic Command Deck (Balanced Heights, Zero White Gaps) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:items-stretch">
        {/* LEFT: Cinematic Qatar Oasis Courtyard Arena */}
        <div className="lg:col-span-7 relative overflow-hidden rounded-2xl border-2 border-strand-systems/60 bg-slate-950 shadow-xl flex flex-col justify-between">
          <img
            src={MAZE_OASIS_ARENA_BG}
            alt="Qatar Oasis Labyrinth Courtyard"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-85"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/60 via-slate-950/35 to-slate-950/85" />

          {/* Ambient & Crystal Capture Particle Layer */}
          <CinematicVfxCanvas
            mode="ambient"
            colors={['#FACC15', '#34D399', '#38BDF8', '#FFFFFF']}
            burstNonce={vfxBurst}
            className="pointer-events-none absolute inset-0 z-10 h-full w-full"
          />
          <FloatingScorePopups popups={popups} />

          {/* Arena Board Container */}
          <div className="relative z-20 p-4 sm:p-5 flex-1 flex flex-col items-center justify-center">
            {/* Compass Rim Labels */}
            <div className="mb-1.5 font-mono text-xs font-extrabold tracking-widest text-amber-200/90 drop-shadow">
              NORTH ↑
            </div>

            <div className="flex items-center gap-2 w-full justify-center">
              <span className="hidden sm:block font-mono text-xs font-extrabold tracking-widest text-amber-200/80 [writing-mode:vertical-rl] rotate-180">
                WEST
              </span>

              {/* 6x6 Translucent Oasis Mosaic Grid */}
              <div
                className={`relative grid grid-cols-6 gap-1.5 sm:gap-2 w-full max-w-[400px] rounded-2xl border-2 border-amber-300/60 bg-slate-950/55 p-2 sm:p-2.5 backdrop-blur-[3px] shadow-[0_14px_40px_rgba(2,6,23,0.75)] transition-transform ${
                  bumpFlash ? 'ring-4 ring-red-500 scale-[0.985]' : ''
                }`}
              >
                {Array.from({ length: 36 }).map((_, idx) => {
                  const x = idx % 6;
                  const y = Math.floor(idx / 6);
                  const key = `${x},${y}`;
                  const isWall = level.walls.includes(key);
                  const isGoal = level.goal.x === x && level.goal.y === y;
                  const isBot = bot.x === x && bot.y === y;
                  const hasCrystal = level.crystals.includes(key) && !collected.includes(key);
                  const isVisited = visited.includes(key);
                  const isStart = level.start.x === x && level.start.y === y;

                  return (
                    <div
                      key={key}
                      className={`relative aspect-square rounded-xl border flex items-center justify-center overflow-hidden transition-all duration-200 ${
                        isWall
                          ? 'border-amber-200/25 bg-slate-900/70'
                          : isGoal
                            ? 'border-emerald-300/90 bg-emerald-950/60 shadow-[inset_0_0_14px_rgba(52,211,153,0.45)]'
                            : isVisited
                              ? 'border-blue-300/65 bg-strand-systems/25 shadow-[inset_0_0_12px_rgba(56,189,248,0.35)]'
                              : 'border-amber-100/25 bg-amber-950/35'
                      }`}
                    >
                      {/* Subtle Carved Courtyard Tile Inlay */}
                      {!isWall && !isGoal && (
                        <div className="pointer-events-none absolute inset-1 rounded-lg border border-white/10" />
                      )}

                      {/* Start Pad Marker */}
                      {isStart && !isBot && (
                        <span className="font-mono text-[9px] font-extrabold text-amber-200/80">
                          START
                        </span>
                      )}

                      {/* Visited Energy Trail Dot */}
                      {isVisited && !isBot && !isGoal && !hasCrystal && !isStart && (
                        <span className="h-2 w-2 rounded-full bg-blue-300 shadow-[0_0_8px_#38BDF8]" />
                      )}

                      {/* Sculpted Obstacle Graphic */}
                      {isWall && <MazeObstacleGraphic theme={level.theme} />}

                      {/* Oasis Warp Portal Goal */}
                      {isGoal && !isBot && <MazeGoalPortalGraphic />}

                      {/* Floating Faceted Data Crystal */}
                      {hasCrystal && !isBot && <MazeCrystalGraphic />}

                      {/* Hero Rover Figure with Directional Headlight Beam & Rotating Golden Prow */}
                      {isBot && (
                        <div
                          className="relative z-10 h-[92%] w-[92%] flex items-center justify-center transition-transform duration-200"
                          style={{ transform: `rotate(${DIR_DELTA[bot.dir].deg}deg)` }}
                          title={`Rover facing ${DIR_DELTA[bot.dir].label}`}
                        >
                          {/* Glowing Forward Sensor Beam */}
                          <div className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 h-4 w-7 rounded-t-full bg-gradient-to-t from-amber-300/90 to-transparent blur-[2px]" />
                          {/* Golden Directional Pointer Chevron */}
                          <div className="pointer-events-none absolute -top-1.5 left-1/2 -translate-x-1/2 h-0 w-0 border-x-[6px] border-x-transparent border-b-[9px] border-b-amber-300 drop-shadow-[0_0_6px_rgba(250,204,21,0.95)]" />
                          {/* Circular Rover Chassis with Bespoke 3D Hero Portrait */}
                          <div
                            className={`h-[84%] w-[84%] overflow-hidden rounded-full border-2 shadow-[0_0_16px_rgba(56,189,248,0.9)] ${
                              bumpFlash ? 'border-red-400' : 'border-amber-300'
                            }`}
                          >
                            <img
                              src={MAZE_ROVER_HERO_FIGURE}
                              alt="Oasis Rover"
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                              style={{ transform: `rotate(-${DIR_DELTA[bot.dir].deg}deg)` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <span className="hidden sm:block font-mono text-xs font-extrabold tracking-widest text-amber-200/80 [writing-mode:vertical-rl]">
                EAST
              </span>
            </div>

            <div className="mt-1.5 font-mono text-xs font-extrabold tracking-widest text-amber-200/90 drop-shadow">
              SOUTH ↓
            </div>
          </div>

          {/* Cinematic Victory Overlay Inside Arena */}
          {wonLevel && lastEarned && (
            <div className="relative z-30 mx-4 mb-4 rounded-2xl border-2 border-emerald-300 bg-slate-950/90 p-4 text-white backdrop-blur-md shadow-xl flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-300">
                  <Trophy className="h-4 w-4 text-amber-300" />
                  <span>STAGE COMPLETE!</span>
                </div>
                <p className="text-xs font-semibold text-slate-200">
                  +{lastEarned.pts} Score · {lastEarned.crystals}/{level.crystals.length} Crystals Collected
                </p>
              </div>
              {levelIdx < MAZE_LEVELS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => selectWorld(levelIdx + 1)}
                  className="aaa-bevel-btn aaa-btn-gold px-4 py-2 text-xs whitespace-nowrap"
                >
                  <span>Next Stage →</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => selectWorld(0)}
                  className="aaa-bevel-btn aaa-btn-green px-4 py-2 text-xs whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Play Again from Stage 1</span>
                </button>
              )}
            </div>
          )}

          {/* Arena Status Ticker Bar */}
          <div className="relative z-20 border-t border-white/15 bg-slate-950/85 px-4 py-2.5 text-center backdrop-blur-md">
            <p className="text-xs font-bold text-amber-100">{statusMsg}</p>
          </div>
        </div>

        {/* RIGHT: Futuristic Rover Command Deck */}
        <div className="lg:col-span-5 rounded-2xl border-2 border-slate-700 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 p-4 sm:p-5 text-white shadow-xl flex flex-col justify-between gap-4">
          <div className="space-y-4">
            {/* Mission Briefing Box */}
            <div className="rounded-xl border border-blue-400/35 bg-[#0D1A3B]/50 p-3 space-y-1">
              <p className="text-xs font-extrabold text-blue-300">Mission Clue</p>
              <p className="text-xs leading-relaxed text-slate-200">{level.hint}</p>
            </div>

            {/* 1. Tactile AAA Command Controls */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-white">1. Build Your Rover Program</span>
                <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                  {queue.length} / 20 blocks
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={running || queue.length >= 20}
                  onClick={() => addCmd('FWD')}
                  className="aaa-bevel-btn aaa-btn-blue py-3 text-xs justify-center disabled:opacity-45"
                >
                  <ArrowUp className="h-4 w-4 shrink-0" />
                  <span>Forward</span>
                </button>
                <button
                  type="button"
                  disabled={running || queue.length >= 20}
                  onClick={() => addCmd('REPEAT2')}
                  className="aaa-bevel-btn aaa-btn-gold py-3 text-xs justify-center disabled:opacity-45"
                >
                  <Repeat className="h-4 w-4 shrink-0" />
                  <span>Repeat 2×</span>
                </button>
                <button
                  type="button"
                  disabled={running || queue.length >= 20}
                  onClick={() => addCmd('LEFT')}
                  className="tap-bouncy inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-blue-400/50 bg-slate-800/90 px-3 py-2.5 text-xs font-extrabold text-blue-100 hover:bg-slate-700 disabled:opacity-45"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" />
                  <span>Turn Left</span>
                </button>
                <button
                  type="button"
                  disabled={running || queue.length >= 20}
                  onClick={() => addCmd('RIGHT')}
                  className="tap-bouncy inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-blue-400/50 bg-slate-800/90 px-3 py-2.5 text-xs font-extrabold text-blue-100 hover:bg-slate-700 disabled:opacity-45"
                >
                  <ArrowRight className="h-4 w-4 shrink-0" />
                  <span>Turn Right</span>
                </button>
              </div>
            </div>

            {/* 2. Live Algorithm Sequence Tray */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="font-bold">2. Active Code Sequence (tap any block to remove)</span>
                {queue.length > 0 && !running && (
                  <button
                    type="button"
                    onClick={removeLastCmd}
                    className="inline-flex items-center gap-1 font-bold text-amber-300 hover:text-amber-200"
                  >
                    <Undo2 className="h-3 w-3" /> Undo
                  </button>
                )}
              </div>

              <div className="min-h-[118px] max-h-[168px] overflow-y-auto rounded-xl border-2 border-slate-700 bg-slate-950/90 p-2.5 flex flex-wrap gap-1.5 content-start">
                {queue.length === 0 ? (
                  <div className="w-full py-6 text-center text-xs text-slate-400">
                    Tap <strong className="text-blue-300">Forward</strong>, <strong className="text-blue-300">Turn Left</strong>, or <strong className="text-amber-300">Repeat 2×</strong> to queue your rover commands!
                  </div>
                ) : (
                  queue.map((c, i) => {
                    const isExecuting = activeQueueIdx === i;
                    return (
                      <button
                        key={`${c}-${i}`}
                        type="button"
                        disabled={running}
                        onClick={() => {
                          magicSoundFx.playTap();
                          setQueue((prev) => prev.filter((_, idx) => idx !== i));
                        }}
                        title="Tap to remove block"
                        className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-extrabold transition-all ${
                          isExecuting
                            ? 'border-amber-300 bg-amber-400 text-slate-950 scale-105 shadow-[0_0_14px_rgba(250,204,21,0.9)]'
                            : `${CMD_META[c].cls} hover:border-red-400`
                        }`}
                      >
                        {i + 1}. {CMD_META[c].short}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* 3. Launch & Reset Bar */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-white/10">
            <button
              type="button"
              disabled={running || queue.length === 0}
              onClick={runAlgorithm}
              className="aaa-bevel-btn aaa-btn-green flex-1 py-3 text-xs sm:text-sm justify-center disabled:opacity-45"
            >
              <Play className="h-4 w-4 fill-current shrink-0" />
              <span>{running ? 'ROVER RUNNING...' : 'RUN ALGORITHM'}</span>
            </button>
            <button
              type="button"
              disabled={running}
              onClick={() => {
                magicSoundFx.playTap();
                resetLevel(levelIdx, true);
              }}
              className="tap-bouncy inline-flex items-center gap-1.5 rounded-xl border-2 border-white/20 bg-white/10 px-3.5 py-3 text-xs font-extrabold text-white hover:bg-white/20 disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// GAME 2: PHISH OR SAFE? CYBER BLITZ (CINEMATIC CYBER COMMAND SHIELD DECK)
// ============================================================================
interface CyberCard {
  prompt: string;
  sender: string;
  wave: 'Wave 1 · Easy' | 'Wave 2 · Medium' | 'Wave 3 · Hard';
  isPhish: boolean;
  reason: string;
}

const CYBER_DECK: CyberCard[] = [
  {
    wave: 'Wave 1 · Easy',
    sender: 'Free-Robux-Winner@prize-now.xyz',
    prompt: 'URGENT! Click here and type your school password to claim 50,000 free credits!',
    isPhish: true,
    reason: 'Never share passwords or click urgent prize links from strangers.',
  },
  {
    wave: 'Wave 1 · Easy',
    sender: 'Mr. Mohammed Omar · NIS West Bay',
    prompt: 'Open MyComputing on https://mycomputing.ai.studio and review Lesson 3 Word Wall.',
    isPhish: false,
    reason: 'Uses the official HTTPS school platform and asks for no private password.',
  },
  {
    wave: 'Wave 1 · Easy',
    sender: 'GameMod-Helper99',
    prompt: 'Send me a photo of your home street and your phone number so we can team up!',
    isPhish: true,
    reason: 'Personal information (address, phone, photos) must stay private online.',
  },
  {
    wave: 'Wave 2 · Medium',
    sender: 'BBC Bitesize KS2 Computing',
    prompt: 'Watch our free educational video on how packets travel across the internet.',
    isPhish: false,
    reason: 'Trusted educational website with no suspicious downloads or personal data requests.',
  },
  {
    wave: 'Wave 2 · Medium',
    sender: 'Security-Alert-001.net',
    prompt: 'Your tablet has 19 viruses! Download FixFast.exe in 30 seconds or lose everything!',
    isPhish: true,
    reason: 'Scareware pop-ups try to trick you into downloading unsafe files. Tell a trusted adult!',
  },
  {
    wave: 'Wave 2 · Medium',
    sender: 'Scratch MIT Edu',
    prompt: 'Use a creative nickname like "DesertCoder42" instead of your real full name.',
    isPhish: false,
    reason: 'Using a safe nickname protects your identity online.',
  },
  {
    wave: 'Wave 3 · Hard',
    sender: 'Classmate-DM (Unknown Account)',
    prompt: 'Hey! Tell me your NIS login code so I can play your MyComputing account for you.',
    isPhish: true,
    reason: 'Keep your login code secret — never share it even with someone claiming to be a friend.',
  },
  {
    wave: 'Wave 3 · Hard',
    sender: 'School Librarian · NIS West Bay',
    prompt: 'Remember to credit the author and website when using Creative Commons images.',
    isPhish: false,
    reason: 'Giving attribution respects copyright and digital citizenship.',
  },
];

export function PhishOrSafeGame({
  student,
  bestScore = 0,
  mainTotalScore = 0,
  onBack,
}: ExtraGameProps) {
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [shields, setShields] = useState(3);
  const [timeLeft, setTimeLeft] = useState(45);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [finished, setFinished] = useState(false);
  const [vfxBurst, setVfxBurst] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);
  const [packetPos, setPacketPos] = useState(0);
  const [popups, setPopups] = useState<ScorePopupItem[]>([]);
  const popupIdRef = useRef(1);

  const liveBest = Math.max(bestScore, score);
  const activePlay = started && !paused && !finished;

  const pushPopup = (text: string, tone: ScorePopupItem['tone'] = 'emerald') => {
    const id = popupIdRef.current++;
    setPopups((prev) => [...prev.slice(-4), { id, text, x: 50, y: 28, tone }]);
    window.setTimeout(() => {
      setPopups((prev) => prev.filter((item) => item.id !== id));
    }, 850);
  };

  useEffect(() => {
    if (!activePlay) return;
    const t = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [activePlay]);

  useEffect(() => {
    if (!activePlay) return;
    setPacketPos(0);
    const step = window.setInterval(() => {
      setPacketPos((prev) => Math.min(100, prev + 1.8));
    }, 100);
    return () => window.clearInterval(step);
  }, [idx, activePlay]);

  const finishRound = (finalScore: number, wonAll: boolean) => {
    setFinished(true);
    const rewardBonus = Math.max(15, Math.round(finalScore / 8));
    dataService.recordMiniGameReward(
      student.code,
      'phishGuard',
      finalScore,
      rewardBonus,
      finalScore >= 180 ? 1 : 0
    );
    if (wonAll) {
      setConfettiKey((k) => k + 1);
      magicSoundFx.playVictoryFanfare();
    }
  };

  const handleChoice = (pickedPhish: boolean) => {
    if (!activePlay) return;
    const card = CYBER_DECK[idx];
    const ok = pickedPhish === card.isPhish;
    const speedBonus = packetPos < 55 ? 15 : 0;
    const nextStreak = ok ? streak + 1 : 0;
    const delta = ok ? 30 + streak * 10 + speedBonus : 0;
    const nextScore = score + delta;
    const nextShields = ok ? shields : Math.max(0, shields - 1);

    setScore(nextScore);
    setStreak(nextStreak);
    setShields(nextShields);
    setPacketPos(0);
    setVfxBurst((b) => b + 1);
    pushPopup(ok ? `+${delta}${speedBonus > 0 ? ' FAST!' : ''}` : 'BREACH -1', ok ? 'emerald' : 'rose');
    setFeedback({
      ok,
      text: `${
        ok
          ? speedBonus > 0
            ? 'Fast Intercept! +15 speed bonus. '
            : 'Shield Deflected! '
          : 'Firewall Breach! '
      }${card.reason}`,
    });

    if (ok) {
      if (card.isPhish) magicSoundFx.playMalwareZap();
      else magicSoundFx.playPacketRoute();
    } else {
      magicSoundFx.playShieldHit();
    }

    if (nextShields <= 0) {
      finishRound(nextScore, false);
    } else if (idx + 1 >= CYBER_DECK.length) {
      finishRound(nextScore, true);
    } else {
      setIdx(idx + 1);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && started && !finished) {
        e.preventDefault();
        setPaused((p) => !p);
        return;
      }
      if (!activePlay) return;
      if (e.key === 'ArrowLeft' || e.key === '1') {
        e.preventDefault();
        handleChoice(true);
      } else if (e.key === 'ArrowRight' || e.key === '2') {
        e.preventDefault();
        handleChoice(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const restartGame = () => {
    magicSoundFx.playTap();
    setIdx(0);
    setScore(0);
    setStreak(0);
    setShields(3);
    setTimeLeft(45);
    setPacketPos(0);
    setFeedback(null);
    setFinished(false);
    setPaused(false);
    setStarted(true);
  };

  const card = CYBER_DECK[idx];

  return (
    <div className="space-y-4 relative" data-custom-sfx="true">
      <CelebrationBurst triggerKey={confettiKey} />

      {/* Cinematic Cyber Command Top HUD */}
      <section className="house-card-red relative overflow-hidden bg-slate-950 text-white">
        <img
          src={PHISH_GUARD_ARENA_BG}
          alt="Cyber Shield Command Deck"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-70"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/94 via-slate-950/80 to-slate-950/65" />

        <div className="relative z-10 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="pointer-events-none select-none font-mono text-xs font-extrabold text-rose-300">
                {card.wave}
              </span>
              <span className="text-xs font-bold text-amber-200">
                KS2 E-Safety &amp; Cyber Defence
              </span>
            </div>
            <h3 className="font-display text-lg sm:text-xl font-extrabold text-white">
              Phish or Safe? Cyber Blitz
            </h3>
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
                            i < shields ? 'fill-rose-500 text-rose-400' : 'text-slate-600'
                          }`}
                        />
                      ))}
                    </span>
                  ),
                },
                {
                  label: 'Time',
                  value: `${timeLeft}s`,
                  tone: timeLeft <= 10 ? 'rose' : 'amber',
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
                      <Trophy className="h-3.5 w-3.5 text-emerald-300" />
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
            {started && !finished && (
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="studio-btn-sm inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-extrabold text-white hover:bg-white/20"
              >
                {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                <span>{paused ? 'Resume' : 'Pause'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onBack}
              className="studio-btn-sm rounded-xl border border-white/25 bg-white/15 px-3 text-xs font-extrabold text-white hover:bg-white/25 whitespace-nowrap"
            >
              ← Hub
            </button>
          </div>
        </div>
      </section>

      {/* E-Safety Check Arena */}
      <section className="relative overflow-hidden rounded-2xl border-2 border-strand-media/55 bg-slate-950 text-white shadow-xl min-h-[380px]">
        <img
          src={PHISH_GUARD_ARENA_BG}
          alt="E-Safety inbox checker backdrop"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-40"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/82 to-slate-950/94" />

        <CinematicVfxCanvas
          mode="ambient"
          colors={feedback && !feedback.ok ? ['#F43F5E', '#FB923C', '#FEF08A'] : ['#34D399', '#38BDF8', '#FACC15']}
          burstNonce={vfxBurst}
          className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        />
        <FloatingScorePopups popups={popups} />

        <div className="relative z-20 p-5 sm:p-7">
          {!started && !finished && (
            <div className="min-h-[320px] relative">
              <GameOverlayCard
                eyebrow="Mission Briefing"
                title="Phish or Safe? Cyber Blitz"
                description="Inspect each incoming school message before it hits the firewall. Press 1 or ← to Block Phish, 2 or → to Allow Safe, and P to pause anytime."
                accent="rose"
                icon={<ShieldCheck className="h-8 w-8 text-rose-300" />}
              >
                <button
                  type="button"
                  onClick={restartGame}
                  className="aaa-bevel-btn aaa-btn-green studio-btn-lg px-6 text-sm"
                >
                  <Play className="h-4 w-4" />
                  <span>Start Cyber Shift</span>
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="studio-btn-lg rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-extrabold text-white hover:bg-white/20"
                >
                  Back to Hub
                </button>
              </GameOverlayCard>
            </div>
          )}

          {started && paused && !finished && (
            <div className="min-h-[320px] relative">
              <GameOverlayCard
                eyebrow="Game Paused"
                title="Firewall Scanner Paused"
                description="Press P, Esc, or Resume to continue checking incoming transmissions."
                accent="amber"
                icon={<Pause className="h-8 w-8 text-amber-300" />}
              >
                <button
                  type="button"
                  onClick={() => setPaused(false)}
                  className="aaa-bevel-btn aaa-btn-green studio-btn-lg px-6 text-sm"
                >
                  <Play className="h-4 w-4" />
                  <span>Resume Shift</span>
                </button>
              </GameOverlayCard>
            </div>
          )}

          {finished && (
            <div className="min-h-[320px] relative">
              <GameOverlayCard
                eyebrow={shields > 0 ? 'Cyber Shield Victory' : 'Shield Overloaded'}
                title={`Final Score: ${score} pts`}
                description={`Your Best Score (${liveBest} pts) and Cyber Defence progress are saved to your Computing profile!`}
                accent={shields > 0 ? 'emerald' : 'rose'}
                icon={<ShieldCheck className="h-8 w-8 text-emerald-300" />}
                stats={[
                  { label: 'Score', value: score, tone: 'emerald' },
                  { label: 'Best', value: liveBest, tone: 'amber' },
                ]}
              >
                <button
                  type="button"
                  onClick={restartGame}
                  className="aaa-bevel-btn aaa-btn-green studio-btn-lg px-6 text-sm"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Play Again</span>
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="studio-btn-lg rounded-xl border border-white/25 bg-white/10 px-5 text-xs font-extrabold text-white hover:bg-white/20"
                >
                  Back to Hub
                </button>
              </GameOverlayCard>
            </div>
          )}

          {activePlay && (
            <div className="mx-auto max-w-2xl space-y-5">
              {/* Progress Bar & Incoming Message Counter */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                  <span>
                    Incoming Transmission <strong className="text-white">{idx + 1}</strong> of{' '}
                    {CYBER_DECK.length}
                  </span>
                  <span className="font-mono text-amber-300">{card.wave}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-strand-media via-strand-data to-strand-programming transition-all duration-300"
                    style={{ width: `${Math.round(((idx + 1) / CYBER_DECK.length) * 100)}%` }}
                  />
                </div>
              </div>

              {/* Live Animated Radar Conveyor Track */}
              <div className="rounded-xl border border-blue-400/35 bg-slate-950/85 px-3 py-2 space-y-1">
                <div className="flex items-center justify-between text-xs font-mono font-bold text-blue-200">
                  <span>INCOMING RADAR</span>
                  <span className={packetPos > 70 ? 'text-red-300 animate-pulse' : 'text-amber-200'}>
                    {packetPos < 55 ? 'FAST INTERCEPT +15 BONUS' : 'APPROACHING FIREWALL!'}
                  </span>
                </div>
                <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-800 border border-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-100 ${
                      packetPos > 70
                        ? 'bg-gradient-to-r from-amber-400 to-strand-media'
                        : 'bg-gradient-to-r from-emerald-400 to-blue-400'
                    }`}
                    style={{ width: `${Math.min(100, packetPos)}%` }}
                  />
                </div>
                <p className="text-xs text-slate-400 text-center">
                  Keyboard: Press <strong>← Left</strong> to Block Phish · <strong>→ Right</strong> to Allow Safe
                </p>
              </div>

              {/* Incoming Message Card */}
              <div className="rounded-2xl border-2 border-blue-400/50 bg-slate-900/90 p-4 sm:p-5 space-y-3 shadow-[0_12px_36px_rgba(2,6,23,0.75)] backdrop-blur-md">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-300/60 bg-amber-500/20 text-amber-300">
                      <ShieldAlert className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-blue-300">FROM</p>
                      <p className="font-mono text-xs sm:text-sm font-extrabold text-white break-words [overflow-wrap:anywhere]">
                        {card.sender}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 font-mono text-xs font-bold text-amber-200">
                    CHECKING…
                  </span>
                </div>

                <p className="rounded-xl border border-white/10 bg-slate-950/75 p-3.5 sm:p-4 text-sm sm:text-base font-bold leading-relaxed text-white break-words [overflow-wrap:anywhere]">
                  &ldquo;{card.prompt}&rdquo;
                </p>

                {/* Two Tactile Decision Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => handleChoice(true)}
                    className="aaa-bevel-btn aaa-btn-red py-3.5 text-sm justify-center"
                  >
                    <ShieldAlert className="h-5 w-5 shrink-0" />
                    <span>BLOCK PHISH!</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChoice(false)}
                    className="aaa-bevel-btn aaa-btn-green py-3.5 text-sm justify-center"
                  >
                    <ShieldCheck className="h-5 w-5 shrink-0" />
                    <span>ALLOW SAFE</span>
                  </button>
                </div>
              </div>

              {/* Instant Feedback */}
              {feedback && (
                <div
                  className={`rounded-xl border-2 px-4 py-3 text-xs sm:text-sm font-bold flex items-start gap-2.5 backdrop-blur-md ${
                    feedback.ok
                      ? 'border-emerald-400/70 bg-emerald-950/80 text-emerald-100'
                      : 'border-red-400/70 bg-[#4A1208]/80 text-red-100'
                  }`}
                >
                  {feedback.ok ? (
                    <ShieldCheck className="h-5 w-5 text-emerald-300 shrink-0 mt-0.5" />
                  ) : (
                    <ShieldAlert className="h-5 w-5 text-red-300 shrink-0 mt-0.5" />
                  )}
                  <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
                    {feedback.text}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// GAME 3: BINARY BLITZ (CINEMATIC QUANTUM PROCESSOR CORE CHAMBER)
// ============================================================================
function pickTargetForWave(bitCount: number, solvedCount: number, prevTarget?: number): number {
  const max = bitCount === 4 ? 15 : 63;
  // Easy -> Medium -> Hard progression based on solved count
  let pool: number[] = [];
  if (solvedCount < 2) {
    // Easy: powers of 2 or simple 2-bit sums
    pool = bitCount === 4 ? [3, 5, 6, 9, 10, 12] : [5, 6, 9, 10, 12, 18, 20, 24, 34, 36];
  } else if (solvedCount < 5) {
    // Medium: mid-range numbers
    for (let n = 4; n <= Math.min(max, 31); n++) pool.push(n);
  } else {
    // Hard: full range
    for (let n = 3; n <= max; n++) pool.push(n);
  }
  const filtered = pool.filter((n) => n !== prevTarget);
  const pickFrom = filtered.length > 0 ? filtered : pool;
  return pickFrom[Math.floor(Math.random() * pickFrom.length)];
}

export function BinaryBlitzGame({
  student,
  bestScore = 0,
  mainTotalScore = 0,
  onBack,
}: ExtraGameProps) {
  const isUpperKs2 = student.yearGroup === 'Year 5' || student.yearGroup === 'Year 6';
  const bitCount = isUpperKs2 ? 6 : 4;
  const weights = isUpperKs2 ? [32, 16, 8, 4, 2, 1] : [8, 4, 2, 1];

  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [bits, setBits] = useState<number[]>(() => Array(bitCount).fill(0));
  const [target, setTarget] = useState<number>(() => pickTargetForWave(bitCount, 0));
  const [score, setScore] = useState(0);
  const [solved, setSolved] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [finished, setFinished] = useState(false);
  const [vfxBurst, setVfxBurst] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);
  const [coreFlash, setCoreFlash] = useState(false);
  const [popups, setPopups] = useState<ScorePopupItem[]>([]);
  const popupIdRef = useRef(1);

  const currentVal = bits.reduce((sum, b, idx) => sum + b * weights[idx], 0);
  const liveBest = Math.max(bestScore, score);
  const waveLabel = solved < 2 ? 'Wave 1 · Easy' : solved < 5 ? 'Wave 2 · Medium' : 'Wave 3 · Expert';
  const isOvercharged = currentVal > target;
  const chargePct = Math.min(100, Math.round((currentVal / Math.max(1, target)) * 100));
  const activePlay = started && !paused && !finished;

  const pushPopup = (text: string, tone: ScorePopupItem['tone'] = 'emerald') => {
    const id = popupIdRef.current++;
    setPopups((prev) => [...prev.slice(-4), { id, text, x: 50, y: 26, tone }]);
    window.setTimeout(() => {
      setPopups((prev) => prev.filter((item) => item.id !== id));
    }, 850);
  };

  useEffect(() => {
    if (!activePlay) return;
    const t = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [activePlay]);

  useEffect(() => {
    if (activePlay && currentVal === target) {
      const bonus = solved >= 5 ? 60 : solved >= 2 ? 50 : 40;
      const nextScore = score + bonus;
      const nextSolved = solved + 1;
      setScore(nextScore);
      setSolved(nextSolved);
      setCoreFlash(true);
      setVfxBurst((b) => b + 1);
      pushPopup(`+${bonus} LOCKED!`, 'amber');
      if (nextSolved % 3 === 0) setConfettiKey((k) => k + 1);
      magicSoundFx.playSpellMatch(Math.min(4, nextSolved));
      dataService.recordMiniGameReward(
        student.code,
        'binaryBlitz',
        nextScore,
        10,
        nextSolved % 4 === 0 ? 1 : 0
      );

      const t = window.setTimeout(() => {
        setCoreFlash(false);
        setBits(Array(bitCount).fill(0));
        setTarget((prev) => pickTargetForWave(bitCount, nextSolved, prev));
      }, 360);
      return () => window.clearTimeout(t);
    }
  }, [activePlay, currentVal, target, score, solved, bitCount, student.code]);

  const toggleBit = (index: number) => {
    if (!activePlay || coreFlash || index < 0 || index >= bitCount) return;
    magicSoundFx.playTap();
    setBits((prev) => prev.map((b, i) => (i === index ? (b ? 0 : 1) : b)));
  };

  // Keyboard shortcuts: 1-6 toggle bit switches, 0 clears bits, P/Esc pauses
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && started && !finished) {
        e.preventDefault();
        setPaused((p) => !p);
        return;
      }
      if (!activePlay || coreFlash) return;
      if (e.key === '0') {
        e.preventDefault();
        magicSoundFx.playTap();
        setBits(Array(bitCount).fill(0));
        return;
      }
      const num = Number(e.key);
      if (Number.isInteger(num) && num >= 1 && num <= bitCount) {
        e.preventDefault();
        toggleBit(num - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const startOrRestart = () => {
    magicSoundFx.playTap();
    setBits(Array(bitCount).fill(0));
    setTarget(pickTargetForWave(bitCount, 0));
    setScore(0);
    setSolved(0);
    setTimeLeft(60);
    setFinished(false);
    setPaused(false);
    setStarted(true);
  };

  const activeWeights = weights.filter((_, i) => bits[i] === 1);
  const binaryString = bits.join('');
  const ringCircumference = 2 * Math.PI * 52;
  const ringOffset = ringCircumference * (1 - chargePct / 100);

  return (
    <div className="space-y-4 relative" data-custom-sfx="true">
      <CelebrationBurst triggerKey={confettiKey} />

      {/* Binary Switches Top HUD */}
      <section className="house-card-marigold relative overflow-hidden bg-slate-950 text-white">
        <img
          src={BINARY_BLITZ_ARENA_BG}
          alt="Binary switchboard backdrop"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-70"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/94 via-slate-950/80 to-slate-950/65" />

        <div className="relative z-10 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-strand-data/85 bg-strand-data/20 text-amber-200 shadow-[0_0_16px_rgba(217,138,22,0.45)]">
              <Cpu className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="pointer-events-none select-none font-mono text-xs font-extrabold text-amber-300">
                  {waveLabel}
                </span>
                <span className="text-xs font-bold text-amber-100">
                  {bitCount}-Bit Binary Place Value
                </span>
              </div>
              <h3 className="font-display text-lg sm:text-xl font-extrabold text-white">
                Binary Blitz
              </h3>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <GameTelemetryBar
              compact
              items={[
                {
                  label: 'Time',
                  value: `${timeLeft}s`,
                  tone: timeLeft <= 12 ? 'rose' : 'amber',
                  icon: <Timer className="h-3.5 w-3.5 text-amber-300" />,
                },
                {
                  label: 'Score',
                  value: score,
                  tone: 'emerald',
                  icon: <Trophy className="h-3.5 w-3.5 text-emerald-300" />,
                },
                {
                  label: 'Best',
                  value: liveBest,
                  tone: 'amber',
                },
                {
                  label: 'Solved',
                  value: solved,
                  tone: 'blue',
                  icon: <Zap className="h-3.5 w-3.5 text-sky-300" />,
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
            {started && !finished && (
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="studio-btn-sm inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-extrabold text-white hover:bg-white/20"
              >
                {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                <span>{paused ? 'Resume' : 'Pause'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onBack}
              className="studio-btn-sm rounded-xl border border-white/25 bg-white/15 px-3 text-xs font-extrabold text-white hover:bg-white/25 whitespace-nowrap"
            >
              ← Hub
            </button>
          </div>
        </div>
      </section>

      {/* Main Binary Board */}
      <section className="relative overflow-hidden rounded-2xl border-2 border-strand-programming/60 bg-slate-950 text-white shadow-xl min-h-[380px]">
        <img
          src={BINARY_BLITZ_ARENA_BG}
          alt="Binary switchboard"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-45"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/70 via-slate-950/75 to-slate-950/92" />

        <CinematicVfxCanvas
          mode="ambient"
          colors={['#34D399', '#FACC15', '#38BDF8', '#FFFFFF']}
          burstNonce={vfxBurst}
          className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        />
        <FloatingScorePopups popups={popups} />

        <div className="relative z-20 p-5 sm:p-7">
          {!started && !finished && (
            <div className="min-h-[320px] relative">
              <GameOverlayCard
                eyebrow="Mission Briefing"
                title="Binary Blitz Processor"
                description={`Flip the ${bitCount} binary switches (Keys 1–${bitCount}, or 0 to reset) to match the Target Decimal before the 60-second timer runs out!`}
                accent="amber"
                icon={<Binary className="h-8 w-8 text-amber-300" />}
              >
                <button
                  type="button"
                  onClick={startOrRestart}
                  className="aaa-bevel-btn aaa-btn-green studio-btn-lg px-6 text-sm"
                >
                  <Play className="h-4 w-4" />
                  <span>Power Up Core</span>
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="studio-btn-lg rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-extrabold text-white hover:bg-white/20"
                >
                  Back to Hub
                </button>
              </GameOverlayCard>
            </div>
          )}

          {started && paused && !finished && (
            <div className="min-h-[320px] relative">
              <GameOverlayCard
                eyebrow="Game Paused"
                title="Processor Core on Hold"
                description="Press P, Esc, or Resume to continue charging binary targets."
                accent="amber"
                icon={<Pause className="h-8 w-8 text-amber-300" />}
              >
                <button
                  type="button"
                  onClick={() => setPaused(false)}
                  className="aaa-bevel-btn aaa-btn-green studio-btn-lg px-6 text-sm"
                >
                  <Play className="h-4 w-4" />
                  <span>Resume Blitz</span>
                </button>
              </GameOverlayCard>
            </div>
          )}

          {finished && (
            <div className="min-h-[320px] relative">
              <GameOverlayCard
                eyebrow="Round Complete"
                title={`${solved} Numbers Built · ${score} pts`}
                description={`Your Best Score (${liveBest} pts) and binary fluency progress are saved to your Computing profile!`}
                accent="emerald"
                icon={<Binary className="h-8 w-8 text-amber-300" />}
                stats={[
                  { label: 'Solved', value: solved, tone: 'blue' },
                  { label: 'Score', value: score, tone: 'emerald' },
                  { label: 'Best', value: liveBest, tone: 'amber' },
                ]}
              >
                <button
                  type="button"
                  onClick={startOrRestart}
                  className="aaa-bevel-btn aaa-btn-green studio-btn-lg px-6 text-sm"
                >
                  <Zap className="h-4 w-4" />
                  <span>Play Again</span>
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="studio-btn-lg rounded-xl border border-white/25 bg-white/10 px-5 text-xs font-extrabold text-white hover:bg-white/20"
                >
                  Back to Hub
                </button>
              </GameOverlayCard>
            </div>
          )}

          {activePlay && (
            <div className="mx-auto max-w-2xl space-y-5 text-center">
              {/* Central Holographic Quantum Core Gauge + Target & Charge Readouts */}
              <div className="grid grid-cols-3 items-center gap-3 sm:gap-5 rounded-2xl border border-emerald-400/35 bg-slate-950/75 p-4 backdrop-blur-md">
                <div className="space-y-0.5">
                  <p className="font-mono text-xs font-bold text-sky-300">TARGET DECIMAL</p>
                  <p className="font-display text-3xl sm:text-5xl font-black text-white tabular-nums drop-shadow">
                    {target}
                  </p>
                </div>

                {/* Animated Crystal Core SVG Gauge */}
                <div className="flex flex-col items-center justify-center">
                  <div className={`relative h-28 w-28 sm:h-32 sm:w-32 transition-transform duration-200 ${coreFlash ? 'scale-110' : ''}`}>
                    <svg viewBox="0 0 128 128" className="h-full w-full" aria-hidden="true">
                      <defs>
                        <linearGradient id="binCoreGem" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor={coreFlash ? '#FEF08A' : isOvercharged ? '#FDA4AF' : '#6EE7B7'} />
                          <stop offset="55%" stopColor={coreFlash ? '#FACC15' : isOvercharged ? '#E04E32' : '#0F8B6D'} />
                          <stop offset="100%" stopColor="#1E3A8A" />
                        </linearGradient>
                      </defs>
                      <circle cx="64" cy="64" r="52" fill="rgba(2,6,23,0.75)" stroke="rgba(255,255,255,0.14)" strokeWidth="8" />
                      <circle
                        cx="64"
                        cy="64"
                        r="52"
                        fill="none"
                        stroke={coreFlash ? '#FACC15' : isOvercharged ? '#FB7185' : '#34D399'}
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                        transform="rotate(-90 64 64)"
                        className="transition-all duration-200"
                      />
                      <polygon
                        points="64,26 88,64 64,102 40,64"
                        fill="url(#binCoreGem)"
                        stroke="#FEF08A"
                        strokeWidth="2.5"
                      />
                      <polygon points="64,26 75,64 64,76 53,64" fill="#FFFFFF" fillOpacity="0.45" />
                    </svg>
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <span className="rounded-lg bg-slate-950/75 px-2 py-0.5 font-mono text-xs font-extrabold text-amber-200 tabular-nums">
                        {coreFlash ? 'LOCKED!' : `${chargePct}%`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-0.5">
                  <p className="font-mono text-xs font-bold text-amber-300">YOUR CHARGE</p>
                  <p
                    className={`font-display text-3xl sm:text-5xl font-black tabular-nums drop-shadow ${
                      coreFlash
                        ? 'text-amber-300'
                        : isOvercharged
                          ? 'text-rose-400'
                          : 'text-emerald-300'
                    }`}
                  >
                    {currentVal}
                  </p>
                </div>
              </div>

              {/* Illuminated Quantum Circuit Breaker Switches with Energy Conduits */}
              <div className="flex flex-wrap items-end justify-center gap-2.5 sm:gap-3.5 pt-1">
                {bits.map((b, idx) => {
                  const isOn = b === 1;
                  return (
                    <div key={idx} className="flex flex-col items-center gap-1.5">
                      <div
                        className={`h-5 w-1.5 rounded-full transition-all duration-200 ${
                          isOn
                            ? 'bg-gradient-to-t from-emerald-400 to-amber-300 shadow-[0_0_12px_#34D399]'
                            : 'bg-slate-700/80'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => toggleBit(idx)}
                        className={`tap-bouncy relative w-16 sm:w-20 rounded-2xl border-2 py-3 px-2 transition-all duration-200 ${
                          isOn
                            ? 'border-amber-300 bg-gradient-to-b from-emerald-500 via-emerald-600 to-emerald-800 text-white shadow-[0_0_22px_rgba(52,211,153,0.65)] -translate-y-1'
                            : 'border-slate-600 bg-gradient-to-b from-slate-800 to-slate-900 text-slate-300 hover:border-sky-400 hover:text-white'
                        }`}
                      >
                        <span
                          className={`mx-auto mb-1.5 block h-1.5 w-8 rounded-full ${
                            isOn ? 'bg-amber-300 shadow-[0_0_8px_#FACC15]' : 'bg-slate-600'
                          }`}
                        />
                        <span className="block font-mono text-xs font-extrabold opacity-90">
                          +{weights[idx]}
                        </span>
                        <span className="block font-mono text-2xl sm:text-3xl font-black mt-0.5 tabular-nums">
                          {b}
                        </span>
                        <span className="block font-mono text-xs font-extrabold tracking-wider opacity-80">
                          [{idx + 1}] {isOn ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Live Binary Equation Bar */}
              <div className="rounded-xl border border-white/15 bg-slate-950/80 px-4 py-2.5 flex flex-wrap items-center justify-center gap-2 text-xs font-bold backdrop-blur-md">
                <Binary className="h-4 w-4 text-emerald-300 shrink-0" />
                <span className="font-mono text-amber-200 tabular-nums">
                  {binaryString}₂ ={' '}
                  {activeWeights.length > 0 ? activeWeights.join(' + ') : '0'} = {currentVal}₁₀
                </span>
                <span className="text-slate-400">·</span>
                <span className={isOvercharged ? 'text-rose-300' : 'text-slate-200'}>
                  {isOvercharged
                    ? `Overcharged by ${currentVal - target} — press 0 to clear or switch a bit OFF!`
                    : `Keys 1–${bitCount} toggle bits · Key 0 clears all`}
                </span>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
