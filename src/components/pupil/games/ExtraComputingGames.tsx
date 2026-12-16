import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Binary,
  CheckCircle2,
  Coins,
  Cpu,
  Play,
  Repeat,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { dataService } from '../../../services/dataService';
import type { Student } from '../../../types/afl';

interface ExtraGameProps {
  student: Student;
  onBack: () => void;
}

// ============================================================================
// GAME 1: ALGORITHM MAZE RUNNER (6x6 Qatar Desert Oasis Programmable Robot)
// ============================================================================
type MazeCmd = 'FWD' | 'LEFT' | 'RIGHT' | 'REPEAT2';
type Dir = 0 | 1 | 2 | 3; // 0=North, 1=East, 2=South, 3=West

interface MazeLevel {
  name: string;
  start: { x: number; y: number; dir: Dir };
  goal: { x: number; y: number };
  walls: string[];
  crystals: string[];
  hint: string;
}

const MAZE_LEVELS: MazeLevel[] = [
  {
    name: 'Level 1 · Doha Corniche Path',
    start: { x: 0, y: 4, dir: 1 },
    goal: { x: 4, y: 2 },
    walls: ['2,4', '2,3', '3,1', '1,1'],
    crystals: ['1,4', '3,4', '4,3'],
    hint: 'Turn North before the stone dune, or go around to collect the Data Crystals!',
  },
  {
    name: 'Level 2 · Al Thakira Mangrove Loop',
    start: { x: 0, y: 5, dir: 0 },
    goal: { x: 5, y: 0 },
    walls: ['1,5', '1,4', '1,3', '3,2', '3,1', '3,0', '4,4'],
    crystals: ['0,2', '2,2', '5,2'],
    hint: 'Use REPEAT 2x to move faster across straight sections with fewer instructions!',
  },
  {
    name: 'Level 3 · West Bay Quantum Grid',
    start: { x: 0, y: 0, dir: 1 },
    goal: { x: 5, y: 5 },
    walls: ['2,0', '2,1', '2,2', '4,2', '4,3', '4,4', '1,4', '2,4'],
    crystals: ['1,2', '3,3', '5,3'],
    hint: 'Debug your sequence step-by-step if your robot bumps into a wall.',
  },
];

const DIR_DELTA: Record<Dir, { dx: number; dy: number; arrow: string }> = {
  0: { dx: 0, dy: -1, arrow: 'N' },
  1: { dx: 1, dy: 0, arrow: 'E' },
  2: { dx: 0, dy: 1, arrow: 'S' },
  3: { dx: -1, dy: 0, arrow: 'W' },
};

export function AlgorithmMazeRunnerGame({ student, onBack }: ExtraGameProps) {
  const [levelIdx, setLevelIdx] = useState(0);
  const level = MAZE_LEVELS[levelIdx];
  const [queue, setQueue] = useState<MazeCmd[]>([]);
  const [bot, setBot] = useState(level.start);
  const [collected, setCollected] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string>(
    'Build an algorithm to guide your Rover to the Oasis Flag!'
  );
  const [score, setScore] = useState(0);
  const [wonLevel, setWonLevel] = useState(false);

  const resetLevel = (idx = levelIdx) => {
    const lv = MAZE_LEVELS[idx];
    setBot(lv.start);
    setCollected([]);
    setRunning(false);
    setWonLevel(false);
    setStatusMsg(`Ready on ${lv.name}. Add commands and press Run Algorithm!`);
  };

  const addCmd = (cmd: MazeCmd) => {
    if (running || queue.length >= 20) return;
    setQueue((prev) => [...prev, cmd]);
  };

  const runAlgorithm = () => {
    if (running || queue.length === 0) return;
    const expanded: Array<'FWD' | 'LEFT' | 'RIGHT'> = [];
    for (let i = 0; i < queue.length; i++) {
      const c = queue[i];
      if (c === 'REPEAT2') {
        const prev = expanded[expanded.length - 1];
        if (prev) expanded.push(prev);
      } else {
        expanded.push(c);
      }
    }

    setRunning(true);
    setWonLevel(false);
    let cur = { ...level.start };
    const found: string[] = [];
    setBot(cur);
    setCollected([]);
    setStatusMsg('Running your algorithm...');

    let step = 0;
    const timer = window.setInterval(() => {
      if (step >= expanded.length) {
        window.clearInterval(timer);
        setRunning(false);
        setStatusMsg('Algorithm finished before reaching the Oasis Flag — debug and try again!');
        return;
      }

      const cmd = expanded[step];
      step += 1;
      if (cmd === 'LEFT') {
        cur = { ...cur, dir: (((cur.dir + 3) % 4) as Dir) };
      } else if (cmd === 'RIGHT') {
        cur = { ...cur, dir: (((cur.dir + 1) % 4) as Dir) };
      } else {
        const d = DIR_DELTA[cur.dir];
        const nx = cur.x + d.dx;
        const ny = cur.y + d.dy;
        const key = `${nx},${ny}`;
        if (nx < 0 || nx > 5 || ny < 0 || ny > 5 || level.walls.includes(key)) {
          window.clearInterval(timer);
          setRunning(false);
          setStatusMsg('Bump! Your rover hit an obstacle. Remove or tweak a step and test again!');
          return;
        }
        cur = { ...cur, x: nx, y: ny };
        if (level.crystals.includes(key) && !found.includes(key)) {
          found.push(key);
          setCollected([...found]);
        }
      }

      setBot({ ...cur });

      if (cur.x === level.goal.x && cur.y === level.goal.y) {
        window.clearInterval(timer);
        setRunning(false);
        setWonLevel(true);
        const earnedScore = 120 + found.length * 40 + Math.max(0, (16 - queue.length) * 5);
        const nextTotal = score + earnedScore;
        setScore(nextTotal);
        const coins = 25 + found.length * 10;
        dataService.recordMiniGameReward(student.code, 'mazeRunner', nextTotal, coins, 1);
        setStatusMsg(
          `Oasis Reached! +${earnedScore} pts, +${coins} Coins & +1 Gem earned!`
        );
      }
    }, 260);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2554D4]/25 bg-[#EEF3FF] p-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#2554D4]">
            KS2 Algorithms &amp; Decomposition
          </p>
          <h3 className="font-display text-lg font-extrabold text-[#111827]">{level.name}</h3>
          <p className="text-xs text-slate-700">{level.hint}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-extrabold text-[#111827]">
            Score: {score} pts
          </span>
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Back to Hub
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* 6x6 Interactive Grid */}
        <div className="md:col-span-6 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="grid grid-cols-6 gap-1.5 max-w-[340px] mx-auto">
            {Array.from({ length: 36 }).map((_, idx) => {
              const x = idx % 6;
              const y = Math.floor(idx / 6);
              const key = `${x},${y}`;
              const isWall = level.walls.includes(key);
              const isGoal = level.goal.x === x && level.goal.y === y;
              const isBot = bot.x === x && bot.y === y;
              const hasCrystal = level.crystals.includes(key) && !collected.includes(key);

              return (
                <div
                  key={key}
                  className={`aspect-square rounded-xl border flex items-center justify-center text-xs font-extrabold transition ${
                    isWall
                      ? 'border-slate-700 bg-slate-800 text-slate-300'
                      : isGoal
                        ? 'border-[#0F8B6D] bg-[#ECFBF6] text-[#0B6650]'
                        : 'border-slate-200 bg-[#F7F6F2] text-slate-500'
                  }`}
                >
                  {isBot ? (
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2554D4] text-white shadow-xs">
                      {DIR_DELTA[bot.dir].arrow}
                    </span>
                  ) : isGoal ? (
                    <Trophy className="h-5 w-5 text-[#0F8B6D]" />
                  ) : hasCrystal ? (
                    <Sparkles className="h-4 w-4 text-[#D98A16]" />
                  ) : isWall ? (
                    '#'
                  ) : null}
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-center text-xs font-bold text-slate-700">{statusMsg}</p>
        </div>

        {/* Command Queue Builder */}
        <div className="md:col-span-6 rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <p className="text-xs font-extrabold text-[#111827]">
            1. Tap blocks to build your sequence ({queue.length}/20)
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={running}
              onClick={() => addCmd('FWD')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2554D4] px-3 py-2.5 text-xs font-extrabold text-white hover:bg-[#1E44B3] disabled:opacity-50"
            >
              <ArrowUp className="h-4 w-4" /> Forward
            </button>
            <button
              type="button"
              disabled={running}
              onClick={() => addCmd('REPEAT2')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#D98A16] px-3 py-2.5 text-xs font-extrabold text-white hover:bg-[#9A5D0A] disabled:opacity-50"
            >
              <Repeat className="h-4 w-4" /> Repeat Last 2×
            </button>
            <button
              type="button"
              disabled={running}
              onClick={() => addCmd('LEFT')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-[#F7F6F2] px-3 py-2.5 text-xs font-extrabold text-[#111827] hover:bg-slate-200 disabled:opacity-50"
            >
              <ArrowLeft className="h-4 w-4" /> Turn Left
            </button>
            <button
              type="button"
              disabled={running}
              onClick={() => addCmd('RIGHT')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-[#F7F6F2] px-3 py-2.5 text-xs font-extrabold text-[#111827] hover:bg-slate-200 disabled:opacity-50"
            >
              <ArrowRight className="h-4 w-4" /> Turn Right
            </button>
          </div>

          <div className="min-h-[84px] rounded-xl border border-slate-200 bg-[#F7F6F2] p-2.5 flex flex-wrap gap-1.5 content-start">
            {queue.length === 0 ? (
              <span className="text-xs text-slate-400">Your algorithm blocks appear here...</span>
            ) : (
              queue.map((c, i) => (
                <button
                  key={`${c}-${i}`}
                  type="button"
                  disabled={running}
                  onClick={() => setQueue((prev) => prev.filter((_, idx) => idx !== i))}
                  title="Tap to remove block"
                  className="rounded-lg bg-white border border-slate-300 px-2 py-1 text-[11px] font-extrabold text-slate-800 hover:border-rose-400"
                >
                  {i + 1}. {c}
                </button>
              ))
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={running || queue.length === 0}
              onClick={runAlgorithm}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F8B6D] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#0B6650] disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5 fill-current" /> Run Algorithm
            </button>
            <button
              type="button"
              disabled={running}
              onClick={() => {
                setQueue([]);
                resetLevel();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Clear
            </button>
            {wonLevel && levelIdx < MAZE_LEVELS.length - 1 && (
              <button
                type="button"
                onClick={() => {
                  const next = levelIdx + 1;
                  setLevelIdx(next);
                  setQueue([]);
                  resetLevel(next);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2554D4] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#1E44B3]"
              >
                Next Oasis Level →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// GAME 2: PHISH OR SAFE? CYBER BLITZ (KS2 Online Safety Rapid Classifier)
// ============================================================================
interface CyberCard {
  prompt: string;
  sender: string;
  isPhish: boolean;
  reason: string;
}

const CYBER_DECK: CyberCard[] = [
  {
    sender: 'Free-Robux-Winner@prize-now.xyz',
    prompt: 'URGENT! Click here and type your school password to claim 50,000 free gems!',
    isPhish: true,
    reason: 'Never share passwords or click urgent prize links from strangers.',
  },
  {
    sender: 'Mr. Mohammed Omar · NIS West Bay',
    prompt: 'Open MyComputing on https://mycomputing.ai.studio and review Lesson 3 Word Wall.',
    isPhish: false,
    reason: 'Uses the official HTTPS school platform and asks for no private password.',
  },
  {
    sender: 'GameMod-Helper99',
    prompt: 'Send me a photo of your home street and your phone number so we can team up!',
    isPhish: true,
    reason: 'Personal information (address, phone, photos) must stay private online.',
  },
  {
    sender: 'BBC Bitesize KS2 Computing',
    prompt: 'Watch our free educational video on how packets travel across the internet.',
    isPhish: false,
    reason: 'Trusted educational website with no suspicious downloads or personal data requests.',
  },
  {
    sender: 'Security-Alert-001.net',
    prompt: 'Your tablet has 19 viruses! Download FixFast.exe in 30 seconds or lose everything!',
    isPhish: true,
    reason: 'Scareware pop-ups try to trick you into downloading unsafe files. Tell a trusted adult!',
  },
  {
    sender: 'Scratch MIT Edu',
    prompt: 'Use a creative nickname like "DesertCoder42" instead of your real full name.',
    isPhish: false,
    reason: 'Using a safe nickname protects your identity online.',
  },
  {
    sender: 'Classmate-DM (Unknown Account)',
    prompt: 'Hey! Tell me your NIS login code so I can play your Aviary account for you.',
    isPhish: true,
    reason: 'Keep your login code secret — never share it even with someone claiming to be a friend.',
  },
  {
    sender: 'School Librarian · NIS West Bay',
    prompt: 'Remember to credit the author and website when using Creative Commons images.',
    isPhish: false,
    reason: 'Giving attribution respects copyright and digital citizenship.',
  },
];

export function PhishOrSafeGame({ student, onBack }: ExtraGameProps) {
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [timeLeft, setTimeLeft] = useState(45);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (finished) return;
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
  }, [finished]);

  const finishRound = (finalScore: number) => {
    setFinished(true);
    const coins = Math.max(15, Math.round(finalScore / 8));
    dataService.recordMiniGameReward(student.code, 'phishGuard', finalScore, coins, finalScore >= 180 ? 1 : 0);
  };

  const handleChoice = (pickedPhish: boolean) => {
    if (finished) return;
    const card = CYBER_DECK[idx];
    const ok = pickedPhish === card.isPhish;
    const nextStreak = ok ? streak + 1 : 0;
    const delta = ok ? 30 + streak * 10 : 0;
    const nextScore = score + delta;
    setScore(nextScore);
    setStreak(nextStreak);
    setFeedback({
      ok,
      text: `${ok ? 'Spot on!' : 'Watch out!'} ${card.reason}`,
    });

    if (idx + 1 >= CYBER_DECK.length) {
      finishRound(nextScore);
    } else {
      setIdx(idx + 1);
    }
  };

  const card = CYBER_DECK[idx];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E04E32]/30 bg-[#FFF1EE] p-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#E04E32]">
            KS2 E-Safety &amp; Cyber Citizenship
          </p>
          <h3 className="font-display text-lg font-extrabold text-[#111827]">
            Phish or Safe? Cyber Blitz
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-extrabold">
            {timeLeft}s · {score} pts · Streak ×{streak}
          </span>
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700"
          >
            Back
          </button>
        </div>
      </div>

      {finished ? (
        <div className="rounded-2xl border border-[#0F8B6D]/30 bg-[#ECFBF6] p-6 text-center space-y-3">
          <ShieldCheck className="h-10 w-10 text-[#0F8B6D] mx-auto" />
          <h4 className="font-display text-xl font-extrabold text-[#111827]">
            Cyber Blitz Complete! Score: {score} pts
          </h4>
          <p className="text-xs text-slate-700">
            Coins &amp; high score saved automatically to your Pupil Profile!
          </p>
          <button
            type="button"
            onClick={() => {
              setIdx(0);
              setScore(0);
              setStreak(0);
              setTimeLeft(45);
              setFeedback(null);
              setFinished(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F8B6D] px-4 py-2 text-xs font-extrabold text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Play Again
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Message {idx + 1} of {CYBER_DECK.length}</span>
            <span>From: {card.sender}</span>
          </div>
          <p className="rounded-xl border border-slate-200 bg-[#F7F6F2] p-4 text-sm font-bold text-[#111827]">
            &ldquo;{card.prompt}&rdquo;
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleChoice(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E04E32] px-4 py-3 text-sm font-extrabold text-white hover:bg-[#B2361F]"
            >
              <ShieldAlert className="h-4 w-4" /> PHISH / UNSAFE
            </button>
            <button
              type="button"
              onClick={() => handleChoice(false)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F8B6D] px-4 py-3 text-sm font-extrabold text-white hover:bg-[#0B6650]"
            >
              <ShieldCheck className="h-4 w-4" /> SAFE MESSAGE
            </button>
          </div>
          {feedback && (
            <div
              className={`rounded-xl border px-3.5 py-2 text-xs font-bold ${
                feedback.ok
                  ? 'border-[#0F8B6D]/30 bg-[#ECFBF6] text-[#0B6650]'
                  : 'border-[#E04E32]/30 bg-[#FFF1EE] text-[#B2361F]'
              }`}
            >
              {feedback.text}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// GAME 3: BINARY BLITZ (4-Bit / 8-Bit Live Bit Switch Challenge)
// ============================================================================
function randomTarget(bitCount: number): number {
  const max = bitCount === 4 ? 15 : 63;
  return Math.floor(Math.random() * max) + 1;
}

export function BinaryBlitzGame({ student, onBack }: ExtraGameProps) {
  const isUpperKs2 = student.yearGroup === 'Year 5' || student.yearGroup === 'Year 6';
  const bitCount = isUpperKs2 ? 6 : 4;
  const weights = isUpperKs2 ? [32, 16, 8, 4, 2, 1] : [8, 4, 2, 1];

  const [bits, setBits] = useState<number[]>(() => Array(bitCount).fill(0));
  const [target, setTarget] = useState<number>(() => randomTarget(bitCount));
  const [score, setScore] = useState(0);
  const [solved, setSolved] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [finished, setFinished] = useState(false);

  const currentVal = bits.reduce((sum, b, idx) => sum + b * weights[idx], 0);

  useEffect(() => {
    if (finished) return;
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
  }, [finished]);

  useEffect(() => {
    if (!finished && currentVal === target) {
      const nextScore = score + 40;
      const nextSolved = solved + 1;
      setScore(nextScore);
      setSolved(nextSolved);
      setBits(Array(bitCount).fill(0));
      setTarget(randomTarget(bitCount));
      dataService.recordMiniGameReward(student.code, 'binaryBlitz', nextScore, 10, 0);
    }
  }, [currentVal, target, finished, score, solved, bitCount, student.code]);

  const toggleBit = (index: number) => {
    if (finished) return;
    setBits((prev) => prev.map((b, i) => (i === index ? (b ? 0 : 1) : b)));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0F8B6D]/30 bg-[#ECFBF6] p-4">
        <div className="flex items-center gap-2.5">
          <Cpu className="h-6 w-6 text-[#0F8B6D]" />
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0B6650]">
              Data Representation · {bitCount}-Bit Computer Memory
            </p>
            <h3 className="font-display text-lg font-extrabold text-[#111827]">Binary Blitz</h3>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-extrabold">
            {timeLeft}s · {score} pts · {solved} Solved
          </span>
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700"
          >
            Back
          </button>
        </div>
      </div>

      {finished ? (
        <div className="rounded-2xl border border-[#2554D4]/30 bg-[#EEF3FF] p-6 text-center space-y-3">
          <Binary className="h-10 w-10 text-[#2554D4] mx-auto" />
          <h4 className="font-display text-xl font-extrabold text-[#111827]">
            Time&apos;s Up! You decoded {solved} binary numbers ({score} pts)
          </h4>
          <p className="text-xs text-slate-700 flex items-center justify-center gap-1">
            <Coins className="h-4 w-4 text-[#D98A16]" /> Coins &amp; high score recorded automatically!
          </p>
          <button
            type="button"
            onClick={() => {
              setBits(Array(bitCount).fill(0));
              setTarget(randomTarget(bitCount));
              setScore(0);
              setSolved(0);
              setTimeLeft(60);
              setFinished(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2554D4] px-4 py-2 text-xs font-extrabold text-white"
          >
            <Zap className="h-3.5 w-3.5" /> Play Again
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 text-center">
          <div className="flex items-center justify-center gap-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Target Decimal Number
              </p>
              <p className="font-display text-4xl font-extrabold text-[#2554D4]">{target}</p>
            </div>
            <div className="h-12 w-px bg-slate-200" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Your Current Total
              </p>
              <p className="font-display text-4xl font-extrabold text-[#111827]">{currentVal}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {bits.map((b, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => toggleBit(idx)}
                className={`w-16 rounded-2xl border-2 py-3 transition ${
                  b === 1
                    ? 'border-[#0F8B6D] bg-[#0F8B6D] text-white shadow-sm'
                    : 'border-slate-300 bg-[#F7F6F2] text-slate-700 hover:border-[#2554D4]'
                }`}
              >
                <span className="block text-[10px] font-bold opacity-80">+{weights[idx]}</span>
                <span className="block font-mono text-2xl font-extrabold">{b}</span>
              </button>
            ))}
          </div>

          <p className="text-xs text-slate-600 flex items-center justify-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-[#0F8B6D]" />
            Toggle the binary switches (1 = ON, 0 = OFF) so the bit weights add up to {target}!
          </p>
        </div>
      )}
    </div>
  );
}
