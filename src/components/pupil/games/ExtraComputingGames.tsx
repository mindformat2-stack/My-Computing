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
  HelpCircle,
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
import { magicSoundFx } from '../../../utils/magicSoundFx';

const MAZE_ULTRA_HD_BG = '/assets/games/cover-maze-rover.jpg';
const MAZE_ROVER_3D_IMG = '/assets/extracted-characters/game-maze-rover-hero.jpg';
const MAZE_PORTAL_3D_IMG = '/assets/extracted-characters/prop-maze-goal-portal.jpg';
const PHISH_ULTRA_HD_BG = '/assets/games/cover-sky-dash.jpg';
const PHISH_ANALYST_3D_IMG = '/assets/extracted-characters/avatar-bitbot.jpg';
const BINARY_ULTRA_HD_BG = '/assets/games/cover-logic-quest.jpg';
const BINARY_CORE_3D_IMG = '/assets/extracted-characters/avatar-sparkychip.jpg';
import {
  buildNonRepeatingPhishRound,
  PHISH_SCENARIO_DECK,
  type PhishScenarioCard,
} from '../../../utils/phishDeckEngine';
import { CelebrationBurst } from '../../shared/MotionPrimitives';
import { CinematicVfxCanvas } from '../CinematicVfxCanvas';
import {
  FloatingScorePopups,
  GameOverlayCard,
  GameTelemetryBar,
  type HowToPlayGuide,
  type ScorePopupItem,
} from './GameTelemetryBar';

type ArcadeSoundExtras = {
  playArcadeCombo?: (streak: number) => void;
  playArcadeVictory?: () => void;
};

function playArcadeComboCue(streak: number): void {
  const sfx = magicSoundFx as typeof magicSoundFx & ArcadeSoundExtras;
  if (typeof sfx.playArcadeCombo === 'function') {
    sfx.playArcadeCombo(streak);
  } else {
    magicSoundFx.playComboRise(streak);
  }
}

function playArcadeVictoryCue(): void {
  const sfx = magicSoundFx as typeof magicSoundFx & ArcadeSoundExtras;
  if (typeof sfx.playArcadeVictory === 'function') {
    sfx.playArcadeVictory();
  } else {
    magicSoundFx.playVictoryFanfare();
  }
}

const MAZE_HOW_TO_PLAY: HowToPlayGuide = {
  goal: 'Guide your Oasis Rover around obstacles, collect glowing data crystals, and reach the emerald Oasis Warp Portal across all 3 stages.',
  controls: [
    'Build Sequence: Forward, Left, Right, Repeat 2×',
    'RUN ALGORITHM: Execute Your Full Programme',
    'Live Drive Strip: Step-by-Step Test Moves',
    'Tap Queued Block: Remove / Debug Step',
  ],
  tip: 'Use Repeat 2× right after Forward to shorten your algorithm and earn extra efficiency points!',
};

const PHISH_HOW_TO_PLAY: HowToPlayGuide = {
  goal: 'Inspect 10 unique incoming messages per shift (from a 36-scenario non-repeating bank) and block phishing tricks while allowing safe messages.',
  controls: [
    'Key ← or 1: Block Phish',
    'Key → or 2: Allow Safe',
    'Buttons: Tap BLOCK PHISH or ALLOW SAFE',
    'P or Esc: Pause Anytime',
  ],
  tip: 'Always inspect the sender email, check the web address (URL), and watch out for fake countdown panic or password requests!',
};

const BINARY_HOW_TO_PLAY: HowToPlayGuide = {
  goal: 'Flip binary bit switches ON (1) or OFF (0) so their place values add up to match the Target Decimal before the 60-second timer ends.',
  controls: [
    'Tap Switches: Toggle Each Bit ON (1) / OFF (0)',
    'Keys 1–6: Fast Keyboard Switch Toggle',
    'Key 0: Reset All Bits to 0',
    'P or Esc: Pause Anytime',
  ],
  tip: 'Start from the largest place value on the left — turn it ON if it fits inside the target, then keep adding smaller bits!',
};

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
    <svg viewBox="0 0 56 56" className="h-[78%] w-[78%] animate-bounce motion-reduce:animate-none drop-shadow-[0_0_12px_rgba(250,204,21,0.9)]" style={{ animationDuration: '2.2s' }} aria-hidden="true">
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
    <div
      className="relative flex h-[90%] w-[90%] items-center justify-center"
      title="Oasis Warp Goal Portal"
    >
      <div
        className="pointer-events-none absolute inset-0 rounded-full border-2 border-dashed border-emerald-300/80 animate-spin motion-reduce:animate-none"
        style={{ animationDuration: '7s' }}
      />
      <div className="relative h-[84%] w-[84%] overflow-hidden rounded-full border-2 border-emerald-400 ring-2 ring-emerald-300/70 bg-slate-950 shadow-[0_0_18px_rgba(52,211,153,0.95)]">
        <img
          src={MAZE_PORTAL_3D_IMG}
          alt="Oasis Warp Portal"
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
        />
      </div>
    </div>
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
  const [streak, setStreak] = useState(0);
  const [lastEarned, setLastEarned] = useState<{ pts: number; crystals: number; xp: number; mult: number } | null>(null);
  const [started, setStarted] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [wonLevel, setWonLevel] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);
  const [vfxBurst, setVfxBurst] = useState(0);
  const [popups, setPopups] = useState<ScorePopupItem[]>([]);

  const timerRef = useRef<number | null>(null);
  const popupIdRef = useRef(1);
  const multiplier = Math.min(5, Math.max(1, streak));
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
    let localStreak = streak;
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
        setStreak(0);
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
          setStreak(0);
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
          localStreak += 1;
          const mult = Math.min(5, Math.max(1, localStreak));
          setStreak(localStreak);
          setCollected([...found]);
          setVfxBurst((b) => b + 1);
          pushPopup(`+${40 * mult} XP · ×${mult}`, 50, 32, 'amber');
          playArcadeComboCue(mult);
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
        localStreak += 1;
        const finalMult = Math.min(5, Math.max(1, localStreak));
        setStreak(localStreak);
        const baseScore = 120 + found.length * 40 + Math.max(0, (16 - queue.length) * 5);
        const earnedScore = Math.round(baseScore * (1 + (finalMult - 1) * 0.15));
        const nextTotal = score + earnedScore;
        setScore(nextTotal);
        const rewardBonus = 25 + found.length * 10;
        setLastEarned({ pts: earnedScore, crystals: found.length, xp: rewardBonus, mult: finalMult });
        setCompletedWorlds((prev) => (prev.includes(levelIdx) ? prev : [...prev, levelIdx]));
        dataService.recordMiniGameReward(student.code, 'mazeRunner', nextTotal, rewardBonus, 1);
        setConfettiKey((k) => k + 1);
        setVfxBurst((b) => b + 1);
        pushPopup(`+${earnedScore} PORTAL · ×${finalMult}!`, 50, 35, 'emerald');
        playArcadeVictoryCue();
        setStatusMsg(
          `Oasis Portal Reached! +${earnedScore} pts (${found.length}/${level.crystals.length} crystals · ×${finalMult} streak).`
        );
      }
    }, 280);
  };

  return (
    <div className="flex flex-1 flex-col gap-2.5 relative">
      <CelebrationBurst triggerKey={confettiKey} />

      {/* Compact Oasis Tactical HUD + World Selector */}
      <section className="rounded-2xl border-2 border-blue-900/70 bg-slate-900/95 text-white backdrop-blur-xl shadow-[0_12px_32px_rgba(15,23,42,0.5)] overflow-hidden">
        <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="studio-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 text-xs font-extrabold text-white hover:bg-white/20 shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Hub</span>
            </button>
            <span className={`pointer-events-none select-none rounded-lg border px-2 py-0.5 text-xs font-extrabold shrink-0 ${level.badgeClass}`}>
              {level.difficultyLabel}
            </span>
            <span className="hidden md:inline font-display text-sm font-extrabold text-white truncate">
              {level.name}
            </span>
          </div>

          <GameTelemetryBar
            compact
            items={[
              {
                label: 'Streak',
                value: `×${multiplier}`,
                tone: multiplier >= 2 ? 'amber' : 'blue',
                icon: <Flame className="h-3.5 w-3.5 text-amber-500" />,
              },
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
                icon: <Star className="h-3.5 w-3.5 text-blue-300 fill-blue-300" />,
                hideBelowSm: true,
              },
            ]}
          />

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowHowToPlay(true)}
              className="studio-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/20 px-2.5 text-xs font-extrabold text-amber-200 hover:bg-amber-500/30"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">How to Play</span>
            </button>
          </div>
        </div>

        {/* World Selector Strip */}
        <div className="border-t border-blue-900/45 bg-slate-900/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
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
                      ? 'bg-blue-900 text-white shadow-sm ring-1 ring-amber-500/70'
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
            <span className="font-mono text-xs font-bold text-blue-200">Live Drive:</span>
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
                        setStreak(0);
                        window.setTimeout(() => setBumpFlash(false), 260);
                        magicSoundFx.playShieldHit();
                        setStatusMsg('Obstacle ahead! Turn left or right to steer around the wall.');
                        return prev;
                      }
                      setVisited((v) => (v.includes(key) ? v : [...v, key]));
                      if (level.crystals.includes(key)) {
                        setCollected((c) => {
                          if (c.includes(key)) return c;
                          const nextStreak = streak + 1;
                          const nextMult = Math.min(5, Math.max(1, nextStreak));
                          setStreak(nextStreak);
                          pushPopup(`+${25 * nextMult} XP · ×${nextMult}`, 50, 32, 'amber');
                          playArcadeComboCue(nextMult);
                          return [...c, key];
                        });
                      }
                      if (nx === level.goal.x && ny === level.goal.y) {
                        const nextStreak = streak + 1;
                        const finalMult = Math.min(5, Math.max(1, nextStreak));
                        setStreak(nextStreak);
                        const pts = 120 + collected.length * 25;
                        setWonLevel(true);
                        setScore((s) => s + pts);
                        setLastEarned({ pts, crystals: collected.length, xp: 20, mult: finalMult });
                        setCompletedWorlds((w) => (w.includes(levelIdx) ? w : [...w, levelIdx]));
                        setConfettiKey((k) => k + 1);
                        pushPopup(`+${pts} XP · ×${finalMult}`, 50, 35, 'emerald');
                        playArcadeVictoryCue();
                        dataService.recordMiniGameReward(student.code, 'mazeRunner', score + pts, 20, 1);
                        setStatusMsg('Oasis Portal reached by live driving! Try Run Algorithm for a loop challenge!');
                      }
                      return { ...prev, x: nx, y: ny };
                    });
                  }
                }}
                className="rounded-lg border border-blue-300/40 bg-blue-900/45 px-2 py-1 text-xs font-extrabold text-blue-100 hover:bg-blue-900/70 disabled:opacity-45"
              >
                {step.label}
              </button>
            ))}
          </div>
          <span className="text-xs font-semibold text-slate-300 flex items-center gap-1">
            <Compass className="h-3.5 w-3.5 text-amber-500" />
            Facing: <strong className="text-white">{DIR_DELTA[bot.dir].label}</strong>
          </span>
        </div>
      </section>

      {/* Main Split Arena + Futuristic Command Deck (Full-Viewport Stage) */}
      <div className="relative flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 lg:items-stretch min-h-[clamp(440px,calc(100dvh-230px),720px)]">
        {(!started || showHowToPlay) && (
          <GameOverlayCard
            eyebrow={showHowToPlay ? 'Game Guide' : 'Mission Briefing'}
            title="Algorithm Maze Runner"
            description="Plan step-by-step rover algorithms using sequence and loops to collect crystals and reach the Oasis Warp Portal."
            accent="emerald"
            icon={
              showHowToPlay ? (
                <HelpCircle className="h-7 w-7 text-blue-300" />
              ) : (
                <Compass className="h-7 w-7 text-emerald-300" />
              )
            }
            howToPlay={MAZE_HOW_TO_PLAY}
          >
            <button
              type="button"
              onClick={() => {
                magicSoundFx.playTap();
                setStarted(true);
                setShowHowToPlay(false);
              }}
              className="aaa-bevel-btn aaa-btn-green studio-btn-lg px-6 text-sm"
            >
              <Play className="h-4 w-4" />
              <span>{started ? 'Back to Maze' : 'Launch Rover Mission'}</span>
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

        {/* LEFT: Cinematic Ultra-HD Sci-Fi Rover Labyrinth Arena */}
        <div className="lg:col-span-7 relative overflow-hidden rounded-2xl border-2 border-strand-systems/60 bg-slate-950 shadow-xl flex flex-col justify-between">
          <img
            src={MAZE_ULTRA_HD_BG}
            alt="Ultra-HD Sci-Fi Rover Labyrinth Arena"
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
          />
          <div className="pointer-events-none absolute inset-0 bg-slate-950/55" />

          {/* Ambient & Crystal Capture Particle Layer */}
          <CinematicVfxCanvas
            mode="ambient"
            colors={['#FACC15', '#34D399', '#38BDF8', '#FFFFFF']}
            burstNonce={vfxBurst}
            className="pointer-events-none absolute inset-0 z-10 h-full w-full"
          />
          <FloatingScorePopups popups={popups} />

          {/* Arena Board Container */}
          <div className="relative z-20 p-3 sm:p-4 flex-1 flex flex-col items-center justify-center">
            {/* Compass Rim Labels */}
            <div className="mb-1.5 font-mono text-xs font-extrabold tracking-widest text-amber-200/90 drop-shadow">
              NORTH ↑
            </div>

            <div className="flex items-center gap-2 w-full justify-center">
              <span className="hidden sm:block font-mono text-xs font-extrabold tracking-widest text-amber-200/80 [writing-mode:vertical-rl] rotate-180">
                WEST
              </span>

              {/* Expanded 6x6 Translucent Oasis Mosaic Grid */}
              <div
                className={`relative grid grid-cols-6 gap-1.5 sm:gap-2 w-full max-w-[540px] rounded-2xl border-2 border-amber-300/60 bg-slate-950/55 p-2 sm:p-3 backdrop-blur-[3px] shadow-[0_14px_40px_rgba(2,6,23,0.75)] transition-transform ${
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
                        <span className="font-mono text-xs font-extrabold text-amber-200/80">
                          START
                        </span>
                      )}

                      {/* Visited Energy Trail Dot */}
                      {isVisited && !isBot && !isGoal && !hasCrystal && !isStart && (
                        <span className="h-2 w-2 rounded-full bg-blue-300 shadow-[0_0_8px_rgba(56,189,248,0.85)]" />
                      )}

                      {/* Sculpted Obstacle Graphic */}
                      {isWall && <MazeObstacleGraphic theme={level.theme} />}

                      {/* Oasis Warp Portal Goal */}
                      {isGoal && !isBot && <MazeGoalPortalGraphic />}

                      {/* Floating Faceted Data Crystal */}
                      {hasCrystal && !isBot && <MazeCrystalGraphic />}

                      {/* Hero Rover Figure with Directional Headlight Beam & Glowing Warm Gold Plasma Ring */}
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
                          {/* Circular Rover Chassis with Bespoke 3D Hero Portrait in Warm Gold Plasma Ring */}
                          <div
                            className={`h-[84%] w-[84%] overflow-hidden rounded-full border-2 ring-2 bg-slate-950 ${
                              bumpFlash
                                ? 'border-red-400 ring-red-400/75 shadow-[0_0_20px_rgba(248,113,113,0.95)]'
                                : 'border-amber-400 ring-amber-300/75 shadow-[0_0_20px_rgba(251,191,36,0.95)]'
                            }`}
                          >
                            <img
                              src={MAZE_ROVER_3D_IMG}
                              alt="Oasis Rover"
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              decoding="async"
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
            <div className="relative z-30 mx-3 sm:mx-4 mb-4 rounded-2xl border-2 border-amber-500/80 bg-gradient-to-br from-slate-900/95 via-blue-900/90 to-slate-900/95 p-4 text-white backdrop-blur-xl shadow-[0_16px_40px_rgba(15,23,42,0.85)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500 text-slate-950 shadow-sm">
                    <Trophy className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="font-display text-sm font-black tracking-wide text-amber-200">
                      STAGE COMPLETE!
                    </div>
                    <p className="text-xs font-semibold text-slate-200">
                      +{lastEarned.pts} Score · +{lastEarned.xp} XP · {lastEarned.crystals}/{level.crystals.length} Crystals
                    </p>
                  </div>
                </div>
                <span className="pointer-events-none select-none rounded-full bg-amber-500 px-3 py-1 font-mono text-xs font-black text-slate-950">
                  ×{lastEarned.mult} STREAK
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {levelIdx < MAZE_LEVELS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => selectWorld(levelIdx + 1)}
                    className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-amber-500 border-b-4 border-b-amber-700 bg-amber-500 px-4 text-xs sm:text-sm font-black text-slate-950 hover:bg-amber-400 active:translate-y-[1px] active:border-b-2 transition-all whitespace-nowrap"
                  >
                    <span>Next Stage →</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => selectWorld(0)}
                    className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-emerald-400 border-b-4 border-b-emerald-800 bg-emerald-500 px-4 text-xs sm:text-sm font-black text-slate-950 hover:bg-emerald-400 active:translate-y-[1px] active:border-b-2 transition-all whitespace-nowrap"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Play Again from Stage 1</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => resetLevel(levelIdx, false)}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-white/25 border-b-4 border-b-slate-950 bg-white/10 px-4 text-xs sm:text-sm font-extrabold text-white hover:bg-white/20 active:translate-y-[1px] active:border-b-2 transition-all whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Replay Stage</span>
                </button>
              </div>
            </div>
          )}

          {/* Arena Status Ticker Bar */}
          <div className="relative z-20 border-t border-white/15 bg-slate-900/90 px-4 py-2.5 text-center backdrop-blur-md">
            <p className="text-xs font-bold text-amber-100">{statusMsg}</p>
          </div>
        </div>

        {/* RIGHT: Futuristic Rover Command Deck */}
        <div className="lg:col-span-5 rounded-2xl border-2 border-blue-900/75 bg-gradient-to-b from-slate-900 via-slate-900/95 to-blue-900/35 p-4 sm:p-5 text-white backdrop-blur-xl shadow-[0_14px_36px_rgba(15,23,42,0.55)] flex flex-col justify-between gap-4">
          <div className="space-y-4">
            {/* Mission Briefing Box */}
            <div className="rounded-xl border border-blue-900/70 bg-blue-900/25 p-3 space-y-1">
              <p className="text-xs font-extrabold text-amber-300">Mission Clue</p>
              <p className="text-xs leading-relaxed text-slate-200">{level.hint}</p>
            </div>

            {/* 1. Tactile AAA Command Controls */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-white">1. Build Your Rover Programme</span>
                <span className="font-mono text-xs font-bold text-amber-500 tabular-nums">
                  {queue.length} / 20 blocks
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={running || queue.length >= 20}
                  onClick={() => addCmd('FWD')}
                  className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-blue-400/70 border-b-4 border-b-blue-950 bg-blue-900 px-3 py-2.5 text-xs font-extrabold text-white hover:bg-blue-800 active:translate-y-[1px] active:border-b-2 transition-all disabled:opacity-45"
                >
                  <ArrowUp className="h-4 w-4 shrink-0" />
                  <span>Forward</span>
                </button>
                <button
                  type="button"
                  disabled={running || queue.length >= 20}
                  onClick={() => addCmd('REPEAT2')}
                  className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-amber-300 border-b-4 border-b-amber-700 bg-amber-500 px-3 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-400 active:translate-y-[1px] active:border-b-2 transition-all disabled:opacity-45"
                >
                  <Repeat className="h-4 w-4 shrink-0" />
                  <span>Repeat 2×</span>
                </button>
                <button
                  type="button"
                  disabled={running || queue.length >= 20}
                  onClick={() => addCmd('LEFT')}
                  className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-blue-400/50 border-b-4 border-b-slate-950 bg-slate-800/90 px-3 py-2.5 text-xs font-extrabold text-blue-100 hover:bg-slate-700 active:translate-y-[1px] active:border-b-2 transition-all disabled:opacity-45"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" />
                  <span>Turn Left</span>
                </button>
                <button
                  type="button"
                  disabled={running || queue.length >= 20}
                  onClick={() => addCmd('RIGHT')}
                  className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-blue-400/50 border-b-4 border-b-slate-950 bg-slate-800/90 px-3 py-2.5 text-xs font-extrabold text-blue-100 hover:bg-slate-700 active:translate-y-[1px] active:border-b-2 transition-all disabled:opacity-45"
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
              className="min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 rounded-xl border-2 border-emerald-400 border-b-4 border-b-emerald-800 bg-emerald-500 px-4 text-xs sm:text-sm font-black text-slate-950 hover:bg-emerald-400 active:translate-y-[1px] active:border-b-2 transition-all disabled:opacity-45"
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
              className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-white/25 border-b-4 border-b-slate-950 bg-white/10 px-4 text-xs font-extrabold text-white hover:bg-white/20 active:translate-y-[1px] active:border-b-2 transition-all disabled:opacity-45"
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
// GAME 2: PHISH OR SAFE? CYBER BLITZ (36-SCENARIO NON-REPEATING SHUFFLED DECK)
// ============================================================================
const PHISH_SEEN_STORAGE_KEY = 'mycomputing_phish_seen_ids_v1';
const PHISH_ROUND_SIZE = 10;

function readSeenPhishIds(): string[] {
  try {
    const raw = window.sessionStorage.getItem(PHISH_SEEN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeSeenPhishIds(ids: string[]) {
  try {
    window.sessionStorage.setItem(PHISH_SEEN_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors in restricted iframe sandboxes
  }
}

function waveBadgeText(wave: 1 | 2 | 3): string {
  return wave === 1 ? 'Wave 1 · Easy' : wave === 2 ? 'Wave 2 · Medium' : 'Wave 3 · Hard';
}

export function PhishOrSafeGame({
  student,
  bestScore = 0,
  mainTotalScore = 0,
  onBack,
}: ExtraGameProps) {
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [roundCards, setRoundCards] = useState<PhishScenarioCard[]>(() => {
    const initial = buildNonRepeatingPhishRound(readSeenPhishIds(), PHISH_ROUND_SIZE);
    writeSeenPhishIds(initial.nextSeenIds);
    return initial.cards;
  });
  const [uniqueSeenCount, setUniqueSeenCount] = useState<number>(() => readSeenPhishIds().length);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [shields, setShields] = useState(3);
  const [timeLeft, setTimeLeft] = useState(60);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [finished, setFinished] = useState(false);
  const [vfxBurst, setVfxBurst] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);
  const [packetPos, setPacketPos] = useState(0);
  const [popups, setPopups] = useState<ScorePopupItem[]>([]);
  const popupIdRef = useRef(1);

  const liveBest = Math.max(bestScore, score);
  const activePlay = started && !paused && !showHowToPlay && !finished;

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
      playArcadeVictoryCue();
    }
  };

  const multiplier = Math.min(5, Math.max(1, streak));

  const handleChoice = (pickedPhish: boolean) => {
    if (!activePlay) return;
    const card = roundCards[idx];
    if (!card) return;
    const ok = pickedPhish === card.isPhish;
    const speedBonus = packetPos < 55 ? 15 : 0;
    const nextStreak = ok ? streak + 1 : 0;
    const nextMult = Math.min(5, Math.max(1, nextStreak));
    const delta = ok ? (30 + speedBonus) * nextMult : 0;
    const nextScore = score + delta;
    const nextShields = ok ? shields : Math.max(0, shields - 1);

    setScore(nextScore);
    setStreak(nextStreak);
    setShields(nextShields);
    setPacketPos(0);
    setVfxBurst((b) => b + 1);
    pushPopup(
      ok ? `+${delta} XP${nextMult > 1 ? ` · ×${nextMult}` : ''}${speedBonus > 0 ? ' FAST!' : ''}` : 'BREACH -1',
      ok ? 'emerald' : 'rose'
    );
    setFeedback({
      ok,
      text: `${
        ok
          ? speedBonus > 0
            ? `Fast Intercept (×${nextMult})! +15 speed bonus. `
            : `Shield Deflected (×${nextMult})! `
          : 'Firewall Breach! '
      }${card.tip}`,
    });

    if (ok) {
      if (nextMult >= 2) playArcadeComboCue(nextMult);
      else if (card.isPhish) magicSoundFx.playMalwareZap();
      else magicSoundFx.playPacketRoute();
    } else {
      magicSoundFx.playShieldHit();
    }

    if (nextShields <= 0) {
      finishRound(nextScore, false);
    } else if (idx + 1 >= roundCards.length) {
      finishRound(nextScore, true);
    } else {
      setIdx(idx + 1);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && started && !finished) {
        e.preventDefault();
        if (showHowToPlay) {
          setShowHowToPlay(false);
          setPaused(false);
        } else {
          setPaused((p) => !p);
        }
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

  const startNewRound = (dealFreshDeck = false) => {
    magicSoundFx.playTap();
    if (dealFreshDeck) {
      const dealt = buildNonRepeatingPhishRound(readSeenPhishIds(), PHISH_ROUND_SIZE);
      writeSeenPhishIds(dealt.nextSeenIds);
      setRoundCards(dealt.cards);
      setUniqueSeenCount(dealt.nextSeenIds.length);
    }
    setIdx(0);
    setScore(0);
    setStreak(0);
    setShields(3);
    setTimeLeft(60);
    setPacketPos(0);
    setFeedback(null);
    setFinished(false);
    setPaused(false);
    setShowHowToPlay(false);
    setStarted(true);
  };

  const card = roundCards[idx] ?? roundCards[0];

  return (
    <div className="flex flex-1 flex-col gap-2.5 relative" data-custom-sfx="true">
      <CelebrationBurst triggerKey={confettiKey} />

      {/* Compact Cyber Command Top HUD */}
      <section className="rounded-2xl border-2 border-blue-900/70 bg-slate-900/95 px-3 py-2 text-white backdrop-blur-xl shadow-[0_12px_32px_rgba(15,23,42,0.5)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="studio-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 text-xs font-extrabold text-white hover:bg-white/20 shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Hub</span>
          </button>
          <span className="pointer-events-none select-none rounded-lg border border-amber-500/50 bg-amber-500 px-2.5 py-1 font-mono text-xs font-black text-slate-950 shrink-0">
            {waveBadgeText(card.wave)}
          </span>
          <span className="hidden lg:inline pointer-events-none select-none font-mono text-xs font-bold text-slate-300">
            Deck: {uniqueSeenCount}/{PHISH_SCENARIO_DECK.length} unique
          </span>
        </div>

        <GameTelemetryBar
          compact
          items={[
            {
              label: 'Streak',
              value: `×${multiplier}`,
              tone: multiplier >= 2 ? 'amber' : 'blue',
              icon: <Flame className="h-3.5 w-3.5 text-amber-500" />,
            },
            {
              label: 'Hearts',
              tone: 'rose',
              value: (
                <span className="inline-flex items-center gap-0.5">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Heart
                      key={i}
                      className={`h-3.5 w-3.5 ${
                        i < shields ? 'fill-red-500 text-red-400' : 'text-slate-600'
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
              icon: <Star className="h-3.5 w-3.5 text-blue-300 fill-blue-300" />,
              hideBelowSm: true,
            },
          ]}
        />

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (started && !finished) setPaused(true);
              setShowHowToPlay(true);
            }}
            className="studio-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 text-xs font-extrabold text-amber-200 hover:bg-amber-500/25"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">How to Play</span>
          </button>
          {started && !finished && (
            <button
              type="button"
              onClick={() => {
                setShowHowToPlay(false);
                setPaused((p) => !p);
              }}
              className="studio-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 text-xs font-extrabold text-white hover:bg-white/20"
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{paused ? 'Resume' : 'Pause'}</span>
            </button>
          )}
        </div>
      </section>

      {/* Full-Viewport Ultra-HD Cyber-Shield Command Arena */}
      <section className="relative flex-1 flex flex-col justify-center overflow-hidden rounded-2xl border-2 border-strand-media/55 bg-slate-950 text-white shadow-xl min-h-[clamp(440px,calc(100dvh-210px),720px)]">
        <img
          src={PHISH_ULTRA_HD_BG}
          alt="Ultra-HD Cyber-Shield Command Backdrop"
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="pointer-events-none absolute inset-0 bg-slate-950/55" />

        <CinematicVfxCanvas
          mode="ambient"
          colors={feedback && !feedback.ok ? ['#F43F5E', '#FB923C', '#FEF08A'] : ['#34D399', '#38BDF8', '#FACC15']}
          burstNonce={vfxBurst}
          className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        />
        <FloatingScorePopups popups={popups} />

        {/* Start / How to Play Overlay */}
        {((!started && !finished) || showHowToPlay) && (
          <GameOverlayCard
            eyebrow={showHowToPlay ? 'Game Guide' : 'Mission Briefing'}
            title="Phish or Safe? Cyber Blitz"
            description={`Each shift deals ${PHISH_ROUND_SIZE} fresh scenarios shuffled from our ${PHISH_SCENARIO_DECK.length}-question E-Safety bank — no repeats across consecutive rounds!`}
            accent="rose"
            icon={
              showHowToPlay ? (
                <HelpCircle className="h-7 w-7 text-blue-300" />
              ) : (
                <ShieldCheck className="h-7 w-7 text-red-300" />
              )
            }
            howToPlay={PHISH_HOW_TO_PLAY}
          >
            {showHowToPlay && started && !finished ? (
              <button
                type="button"
                onClick={() => {
                  setShowHowToPlay(false);
                  setPaused(false);
                }}
                className="aaa-bevel-btn aaa-btn-green studio-btn-lg px-6 text-sm"
              >
                <Play className="h-4 w-4" />
                <span>Resume Shift</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => startNewRound(false)}
                className="aaa-bevel-btn aaa-btn-green studio-btn-lg px-6 text-sm"
              >
                <Play className="h-4 w-4" />
                <span>Start Cyber Shift</span>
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
        {started && paused && !showHowToPlay && !finished && (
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
        )}

        {/* Finished Overlay — Play Again always deals a fresh non-repeating set */}
        {finished && !showHowToPlay && (
          <GameOverlayCard
            eyebrow={shields > 0 ? 'Cyber Shield Victory' : 'Shield Overloaded'}
            title={`Final Score: ${score} pts`}
            description={`Played ${uniqueSeenCount}/${PHISH_SCENARIO_DECK.length} unique E-Safety cases. Click Play Fresh Shift for 10 brand-new questions!`}
            accent={shields > 0 ? 'emerald' : 'rose'}
            icon={<ShieldCheck className="h-8 w-8 text-emerald-300" />}
            stats={[
              { label: 'Score', value: score, tone: 'emerald' },
              { label: 'Best', value: liveBest, tone: 'amber' },
              { label: 'Unique Bank', value: `${uniqueSeenCount}/${PHISH_SCENARIO_DECK.length}`, tone: 'blue' },
            ]}
          >
            <button
              type="button"
              onClick={() => startNewRound(true)}
              className="aaa-bevel-btn aaa-btn-green studio-btn-lg px-6 text-sm"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Play Fresh Shift (New Questions)</span>
            </button>
            <button
              type="button"
              onClick={onBack}
              className="studio-btn-lg rounded-xl border border-white/25 bg-white/10 px-5 text-xs font-extrabold text-white hover:bg-white/20"
            >
              Back to Hub
            </button>
          </GameOverlayCard>
        )}

        <div className="relative z-20 p-4 sm:p-6 lg:p-8">
          {activePlay && (
            <div className="mx-auto max-w-3xl space-y-5">
              {/* Progress Bar & Incoming Message Counter */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                  <span>
                    Incoming Transmission <strong className="text-white">{idx + 1}</strong> of{' '}
                    {roundCards.length}
                  </span>
                  <span className="font-mono text-amber-300">
                    {waveBadgeText(card.wave)} · Bank {uniqueSeenCount}/{PHISH_SCENARIO_DECK.length}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-strand-media via-strand-data to-strand-programming transition-all duration-300"
                    style={{ width: `${Math.round(((idx + 1) / roundCards.length) * 100)}%` }}
                  />
                </div>
              </div>

              {/* 3D BitBot Security Analyst Stage + Live Animated Radar Conveyor Track */}
              <div className="rounded-xl border border-blue-400/40 bg-slate-950/85 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3 backdrop-blur-md">
                <div className="flex items-center gap-3 shrink-0">
                  <div className="h-12 w-12 overflow-hidden rounded-full border-2 border-amber-400 ring-2 ring-blue-400/65 bg-slate-950 shadow-[0_0_16px_rgba(56,189,248,0.75)] shrink-0">
                    <img
                      src={PHISH_ANALYST_3D_IMG}
                      alt="BitBot Cyber-Shield Security Analyst"
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-extrabold text-amber-300">
                      BITBOT · SECURITY ANALYST
                    </p>
                    <p className="text-xs font-semibold text-slate-200">
                      {packetPos < 55 ? 'Scanning headers for fast intercept' : 'Firewall alert — decide now!'}
                    </p>
                  </div>
                </div>
                <div className="flex-1 space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono font-bold text-blue-200">
                    <span className="whitespace-nowrap">INCOMING RADAR</span>
                    <span
                      className={`whitespace-nowrap ${
                        packetPos > 70 ? 'text-red-300 animate-pulse motion-reduce:animate-none' : 'text-amber-200'
                      }`}
                    >
                      {packetPos < 55 ? 'FAST INTERCEPT +15 BONUS' : 'APPROACHING FIREWALL!'}
                    </span>
                  </div>
                  <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-slate-800 border border-white/10">
                    <div
                      className={`h-full rounded-full transition-all duration-100 ${
                        packetPos > 70
                          ? 'bg-gradient-to-r from-amber-400 to-strand-media'
                          : 'bg-gradient-to-r from-emerald-400 to-blue-400'
                      }`}
                      style={{ width: `${Math.min(100, packetPos)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Expanded Incoming Message Inspector Card */}
              <div className="rounded-2xl border-2 border-blue-900/80 bg-slate-900/95 p-4 sm:p-6 space-y-4 backdrop-blur-xl shadow-[0_14px_38px_rgba(15,23,42,0.75)]">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-white/10 pb-3.5">
                  <div className="flex items-start sm:items-center gap-3 w-full sm:flex-1 sm:min-w-[200px]">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/60 bg-amber-500/20 text-amber-300">
                      <ShieldAlert className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-xs font-bold text-blue-300">
                        From
                      </p>
                      <p className="font-mono text-sm sm:text-base font-extrabold text-white leading-snug break-words">
                        {card.sender}
                      </p>
                    </div>
                  </div>
                  <div className="w-full sm:w-auto sm:max-w-[48%] rounded-xl border border-blue-400/35 bg-blue-900/35 px-3 py-2 font-mono text-xs font-bold text-blue-200 leading-snug break-all">
                    {card.urlOrTag}
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-slate-950/80 p-4 sm:p-5 space-y-2">
                  <p className="font-display text-base sm:text-lg font-extrabold text-amber-200 leading-snug break-words">
                    Subject: {card.subject}
                  </p>
                  <p className="text-sm sm:text-base font-semibold leading-relaxed text-white break-words">
                    &ldquo;{card.message}&rdquo;
                  </p>
                </div>

                {/* Two Tactile Symmetrical Decision Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => handleChoice(true)}
                    className="min-h-[52px] w-full rounded-xl border-2 border-red-400 border-b-4 border-b-red-900 bg-red-600 px-4 py-3 text-sm sm:text-base font-black text-white hover:bg-red-500 active:translate-y-[1px] active:border-b-2 transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <ShieldAlert className="h-5 w-5 shrink-0" />
                    <span>BLOCK PHISH! (← / 1)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChoice(false)}
                    className="min-h-[52px] w-full rounded-xl border-2 border-emerald-400 border-b-4 border-b-emerald-800 bg-emerald-500 px-4 py-3 text-sm sm:text-base font-black text-slate-950 hover:bg-emerald-400 active:translate-y-[1px] active:border-b-2 transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <ShieldCheck className="h-5 w-5 shrink-0" />
                    <span>ALLOW SAFE (→ / 2)</span>
                  </button>
                </div>
              </div>

              {/* Instant Educational Feedback */}
              {feedback && (
                <div
                  className={`rounded-xl border-2 px-4 py-3 text-xs sm:text-sm font-bold flex items-start gap-2.5 ${
                    feedback.ok
                      ? 'border-emerald-400/70 bg-emerald-950/85 text-emerald-100'
                      : 'border-red-400/70 bg-red-950/90 text-red-100'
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
  const [showHowToPlay, setShowHowToPlay] = useState(false);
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
  const multiplier = Math.min(5, Math.max(1, solved + 1 > 1 ? Math.min(5, solved) : 1));
  const waveLabel = solved < 2 ? 'Wave 1 · Easy' : solved < 5 ? 'Wave 2 · Medium' : 'Wave 3 · Expert';
  const isOvercharged = currentVal > target;
  const chargePct = Math.min(100, Math.round((currentVal / Math.max(1, target)) * 100));
  const activePlay = started && !paused && !showHowToPlay && !finished;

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
          if (solved > 0) playArcadeVictoryCue();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [activePlay, solved]);

  useEffect(() => {
    if (activePlay && currentVal === target) {
      const nextSolved = solved + 1;
      const nextMult = Math.min(5, Math.max(1, nextSolved));
      const baseBonus = solved >= 5 ? 60 : solved >= 2 ? 50 : 40;
      const bonus = Math.round(baseBonus * (1 + (nextMult - 1) * 0.25));
      const nextScore = score + bonus;
      setScore(nextScore);
      setSolved(nextSolved);
      setCoreFlash(true);
      setVfxBurst((b) => b + 1);
      pushPopup(`+${bonus} XP · ×${nextMult}`, 'amber');
      if (nextSolved % 3 === 0) setConfettiKey((k) => k + 1);
      playArcadeComboCue(nextMult);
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
    <div className="flex flex-1 flex-col gap-2.5 relative" data-custom-sfx="true">
      <CelebrationBurst triggerKey={confettiKey} />

      {/* Compact Binary Switches Top HUD */}
      <section className="rounded-2xl border-2 border-blue-900/70 bg-slate-900/95 px-3 py-2 text-white backdrop-blur-xl shadow-[0_12px_32px_rgba(15,23,42,0.5)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="studio-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 text-xs font-extrabold text-white hover:bg-white/20 shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Hub</span>
          </button>
          <span className="pointer-events-none select-none rounded-lg border border-amber-500/50 bg-amber-500 px-2.5 py-1 font-mono text-xs font-black text-slate-950 shrink-0">
            {waveLabel}
          </span>
          <span className="hidden md:inline text-xs font-bold text-slate-300">
            {bitCount}-Bit Place Value
          </span>
        </div>

        <GameTelemetryBar
          compact
          items={[
            {
              label: 'Streak',
              value: `×${multiplier}`,
              tone: multiplier >= 2 ? 'amber' : 'blue',
              icon: <Flame className="h-3.5 w-3.5 text-amber-500" />,
            },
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
              icon: <Zap className="h-3.5 w-3.5 text-blue-300" />,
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
              if (started && !finished) setPaused(true);
              setShowHowToPlay(true);
            }}
            className="studio-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 text-xs font-extrabold text-amber-200 hover:bg-amber-500/25"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">How to Play</span>
          </button>
          {started && !finished && (
            <button
              type="button"
              onClick={() => {
                setShowHowToPlay(false);
                setPaused((p) => !p);
              }}
              className="studio-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 text-xs font-extrabold text-white hover:bg-white/20"
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{paused ? 'Resume' : 'Pause'}</span>
            </button>
          )}
        </div>
      </section>

      {/* Full-Viewport Ultra-HD Quantum Observatory Processor Stage */}
      <section className="relative flex-1 flex flex-col justify-center overflow-hidden rounded-2xl border-2 border-strand-programming/60 bg-slate-950 text-white shadow-xl min-h-[clamp(440px,calc(100dvh-210px),720px)]">
        <img
          src={BINARY_ULTRA_HD_BG}
          alt="Ultra-HD Quantum Observatory Backdrop"
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="pointer-events-none absolute inset-0 bg-slate-950/55" />

        <CinematicVfxCanvas
          mode="ambient"
          colors={['#34D399', '#FACC15', '#38BDF8', '#FFFFFF']}
          burstNonce={vfxBurst}
          className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        />
        <FloatingScorePopups popups={popups} />

        {/* Start / How to Play Overlay */}
        {((!started && !finished) || showHowToPlay) && (
          <GameOverlayCard
            eyebrow={showHowToPlay ? 'Game Guide' : 'Mission Briefing'}
            title="Binary Blitz Processor"
            description={`Flip the ${bitCount} binary switches to build each Target Decimal number before the 60-second clock runs out!`}
            accent="amber"
            icon={
              showHowToPlay ? (
                <HelpCircle className="h-7 w-7 text-blue-300" />
              ) : (
                <Binary className="h-7 w-7 text-amber-300" />
              )
            }
            howToPlay={BINARY_HOW_TO_PLAY}
          >
            {showHowToPlay && started && !finished ? (
              <button
                type="button"
                onClick={() => {
                  setShowHowToPlay(false);
                  setPaused(false);
                }}
                className="aaa-bevel-btn aaa-btn-green studio-btn-lg px-6 text-sm"
              >
                <Play className="h-4 w-4" />
                <span>Resume Blitz</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setShowHowToPlay(false);
                  startOrRestart();
                }}
                className="aaa-bevel-btn aaa-btn-green studio-btn-lg px-6 text-sm"
              >
                <Play className="h-4 w-4" />
                <span>Power Up Core</span>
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
        {started && paused && !showHowToPlay && !finished && (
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
        )}

        {/* Finished Overlay */}
        {finished && !showHowToPlay && (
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
        )}

        <div className="relative z-20 p-4 sm:p-6 lg:p-8">
          {activePlay && (
            <div className="mx-auto max-w-3xl space-y-6 text-center">
              {/* Central Holographic Quantum Core Gauge + Target & Charge Readouts */}
              <div className="grid grid-cols-3 items-center gap-4 sm:gap-6 rounded-2xl border border-emerald-400/35 bg-slate-950/85 p-5 sm:p-6">
                <div className="space-y-1">
                  <p className="font-mono text-xs font-bold text-blue-300">TARGET DECIMAL</p>
                  <p className="font-display text-4xl sm:text-6xl font-black text-white tabular-nums drop-shadow">
                    {target}
                  </p>
                </div>

                {/* 3D SparkyChip Quantum Core Stage + Charge Ring */}
                <div className="flex flex-col items-center justify-center gap-1.5">
                  <div className={`relative h-32 w-32 sm:h-40 sm:w-40 transition-transform duration-200 ${coreFlash ? 'scale-110' : ''}`}>
                    <svg viewBox="0 0 128 128" className="h-full w-full" aria-hidden="true">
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
                    </svg>
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div
                        className={`h-20 w-20 sm:h-24 sm:w-24 overflow-hidden rounded-full border-2 ring-2 bg-slate-950 ${
                          coreFlash
                            ? 'border-amber-300 ring-amber-400/80 shadow-[0_0_24px_rgba(251,191,36,0.95)]'
                            : isOvercharged
                              ? 'border-red-400 ring-red-400/75 shadow-[0_0_20px_rgba(248,113,113,0.85)]'
                              : 'border-emerald-400 ring-emerald-300/70 shadow-[0_0_20px_rgba(52,211,153,0.8)]'
                        }`}
                      >
                        <img
                          src={BINARY_CORE_3D_IMG}
                          alt="SparkyChip Quantum Processor Core"
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    </div>
                    <div className="pointer-events-none absolute inset-x-0 -bottom-1 flex justify-center">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-black tabular-nums shadow ${
                          coreFlash
                            ? 'bg-amber-400 text-slate-950'
                            : isOvercharged
                              ? 'bg-red-600 text-white'
                              : 'bg-slate-950/90 text-amber-200 border border-amber-400/50'
                        }`}
                      >
                        {coreFlash ? 'LOCKED!' : `${chargePct}%`}
                      </span>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-extrabold text-emerald-200">
                    SPARKYCHIP CORE
                  </span>
                </div>

                <div className="space-y-1">
                  <p className="font-mono text-xs font-bold text-amber-300">YOUR CHARGE</p>
                  <p
                    className={`font-display text-4xl sm:text-6xl font-black tabular-nums drop-shadow ${
                      coreFlash
                        ? 'text-amber-300'
                        : isOvercharged
                          ? 'text-red-400'
                          : 'text-emerald-300'
                    }`}
                  >
                    {currentVal}
                  </p>
                </div>
              </div>

              {/* Illuminated Quantum Circuit Breaker Switches with Energy Conduits */}
              <div className="flex flex-wrap items-end justify-center gap-3 sm:gap-4 pt-1">
                {bits.map((b, idx) => {
                  const isOn = b === 1;
                  return (
                    <div key={idx} className="flex flex-col items-center gap-1.5">
                      <div
                        className={`h-6 w-2 rounded-full transition-all duration-200 ${
                          isOn
                            ? 'bg-gradient-to-t from-emerald-400 to-amber-300 shadow-[0_0_14px_rgba(52,211,153,0.85)]'
                            : 'bg-slate-700/80'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => toggleBit(idx)}
                        className={`tap-bouncy relative w-20 sm:w-24 rounded-2xl border-2 py-4 px-2 transition-all duration-200 ${
                          isOn
                            ? 'border-amber-300 bg-gradient-to-b from-emerald-500 via-emerald-600 to-emerald-800 text-white shadow-[0_0_24px_rgba(52,211,153,0.7)] -translate-y-1'
                            : 'border-slate-600 bg-gradient-to-b from-slate-800 to-slate-900 text-slate-300 hover:border-blue-400 hover:text-white'
                        }`}
                      >
                        <span
                          className={`mx-auto mb-2 block h-1.5 w-10 rounded-full ${
                            isOn ? 'bg-amber-300 shadow-[0_0_8px_rgba(250,204,21,0.85)]' : 'bg-slate-600'
                          }`}
                        />
                        <span className="block font-mono text-xs sm:text-sm font-extrabold opacity-90">
                          +{weights[idx]}
                        </span>
                        <span className="block font-mono text-3xl sm:text-4xl font-black mt-0.5 tabular-nums">
                          {b}
                        </span>
                        <span className="block font-mono text-xs font-extrabold tracking-wider opacity-85 mt-1">
                          [{idx + 1}] {isOn ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Live Binary Equation Bar */}
              <div className="rounded-xl border border-white/15 bg-slate-950/85 px-4 py-3 flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm font-bold">
                <Binary className="h-4 w-4 text-emerald-300 shrink-0" />
                <span className="font-mono text-amber-200 tabular-nums">
                  {binaryString}₂ ={' '}
                  {activeWeights.length > 0 ? activeWeights.join(' + ') : '0'} = {currentVal}₁₀
                </span>
                <span className="text-slate-400">·</span>
                <span className={isOvercharged ? 'text-red-300' : 'text-slate-200'}>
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
