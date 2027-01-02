import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Clock,
  Cpu,
  Flame,
  Heart,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { dataService } from '../../../services/dataService';
import type { Student } from '../../../types/afl';
import { magicSoundFx } from '../../../utils/magicSoundFx';
import { CelebrationBurst } from '../../shared/MotionPrimitives';
import {
  FloatingScorePopups,
  GameOverlayCard,
  GameTelemetryBar,
  type HowToPlayGuide,
  type ScorePopupItem,
} from './GameTelemetryBar';
import {
  PixelForge3DViewport,
  type ForgeBurstEvent,
  type ForgeCameraMode,
} from './PixelForge3DViewport';

function playArcadeCue(
  name: 'playArcadeCombo' | 'playArcadePowerUp' | 'playArcadeImpact' | 'playArcadeVictory' | 'playArcadeTick',
  ...args: number[]
) {
  const fn = (magicSoundFx as unknown as Record<string, ((...a: number[]) => void) | undefined>)[name];
  fn?.(...args);
}

interface ForgeSparkParticle {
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
  burstEvent,
}: {
  burstEvent: ForgeBurstEvent | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<ForgeSparkParticle[]>([]);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!burstEvent) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = canvas.clientWidth || 600;
    const h = canvas.clientHeight || 400;
    const cx = ((burstEvent.x + 0.5) / GRID_SIZE) * w;
    const cy = ((burstEvent.y + 0.5) / GRID_SIZE) * h;
    const palette =
      burstEvent.tone === 'rose'
        ? ['#FB7185', '#F43F5E', '#FDE047']
        : burstEvent.tone === 'amber'
          ? ['#F59E0B', '#FDE047', '#38BDF8']
          : ['#34D399', '#38BDF8', '#F59E0B'];
    for (let i = 0; i < 16; i++) {
      const angle = (Math.PI * 2 * i) / 16 + Math.random() * 0.3;
      const speed = 1.6 + Math.random() * 3.6;
      particlesRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2 + Math.random() * 2.8,
        color: palette[i % palette.length],
        alpha: 1,
        decay: 0.03 + Math.random() * 0.02,
      });
    }
    if (particlesRef.current.length > 96) {
      particlesRef.current = particlesRef.current.slice(-96);
    }
  }, [burstEvent]);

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

      const next: ForgeSparkParticle[] = [];
      for (const p of particlesRef.current) {
        p.x += p.vx;
        p.y += p.vy;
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

/**
 * Pixel Forge Racer — HD 3D Realistic Live Arcade (IF/ELSE Selection & Coordinates)
 * © 2026–2027 Mohammed Omar. All Rights Reserved.
 */

const GRID_SIZE = 6;

type TokenColor = 'cobalt' | 'emerald' | 'marigold' | 'vermilion';

export interface ForgeToken {
  id: number;
  x: number;
  y: number;
  color: TokenColor;
  num: number;
}

interface GlitchDrone {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export interface SelectionRule {
  id: string;
  codeText: string;
  plainHint: string;
  test: (t: ForgeToken) => boolean;
}

const COLOR_STYLE: Record<
  TokenColor,
  { label: string; bg: string; border: string; text: string }
> = {
  cobalt: {
    label: 'BLUE',
    bg: 'bg-strand-systems',
    border: 'border-blue-300',
    text: 'text-white',
  },
  emerald: {
    label: 'GREEN',
    bg: 'bg-strand-programming',
    border: 'border-emerald-300',
    text: 'text-white',
  },
  marigold: {
    label: 'YELLOW',
    bg: 'bg-strand-data',
    border: 'border-amber-200',
    text: 'text-white',
  },
  vermilion: {
    label: 'RED',
    bg: 'bg-strand-media',
    border: 'border-red-300',
    text: 'text-white',
  },
};

export const LOWER_RULES: SelectionRule[] = [
  {
    id: 'color-green',
    codeText: 'IF (color == GREEN)',
    plainHint: 'Collect any GREEN tile',
    test: (t) => t.color === 'emerald',
  },
  {
    id: 'color-blue',
    codeText: 'IF (color == BLUE)',
    plainHint: 'Collect any BLUE tile',
    test: (t) => t.color === 'cobalt',
  },
  {
    id: 'color-yellow',
    codeText: 'IF (color == YELLOW)',
    plainHint: 'Collect any YELLOW tile',
    test: (t) => t.color === 'marigold',
  },
  {
    id: 'even-num',
    codeText: 'IF (number is EVEN)',
    plainHint: 'Collect 2, 4, 6, 8, 10 or 12',
    test: (t) => t.num % 2 === 0,
  },
  {
    id: 'gt-6',
    codeText: 'IF (number > 6)',
    plainHint: 'Collect any tile bigger than 6',
    test: (t) => t.num > 6,
  },
  {
    id: 'x-right',
    codeText: 'IF (x >= 3)',
    plainHint: 'Collect any tile in columns 3, 4, or 5',
    test: (t) => t.x >= 3,
  },
];

export const UPPER_RULES: SelectionRule[] = [
  ...LOWER_RULES,
  {
    id: 'green-and-even',
    codeText: 'IF (color == GREEN AND number is EVEN)',
    plainHint: 'Must be GREEN and an EVEN number',
    test: (t) => t.color === 'emerald' && t.num % 2 === 0,
  },
  {
    id: 'blue-or-gt8',
    codeText: 'IF (color == BLUE OR number > 8)',
    plainHint: 'Either BLUE or bigger than 8',
    test: (t) => t.color === 'cobalt' || t.num > 8,
  },
  {
    id: 'not-red-and-odd',
    codeText: 'IF (NOT RED AND number is ODD)',
    plainHint: 'Any non-RED tile with an ODD number',
    test: (t) => t.color !== 'vermilion' && t.num % 2 === 1,
  },
  {
    id: 'top-half-even',
    codeText: 'IF (y <= 2 AND number is EVEN)',
    plainHint: 'Rows 0, 1, or 2 AND an EVEN number',
    test: (t) => t.y <= 2 && t.num % 2 === 0,
  },
];

const PIXEL_FORGE_HOW_TO_PLAY: HowToPlayGuide = {
  goal: 'Read the live IF rule at the top and drive your 3D Cyber Rover onto glowing data cubes that make the rule TRUE before the 60-second timer runs out.',
  controls: [
    'Arrow Keys / WASD: Drive Rover',
    'Click / Tap 3D Tile: Steer Toward It',
    'Camera Button: 3D Chase / Tactical',
    'P or Esc: Pause Anytime',
  ],
  tip: 'Check the coordinates etched onto every floor tile (x, y) and dodge hovering red Glitch Drones!',
};

/**
 * Generates a playable 6x6 token layout guaranteed to contain at least 2 matching
 * TRUE tiles and 3 distractor FALSE tiles so every round is fair and verifiable.
 */
export function buildPixelForgeTokenSet(
  rule: SelectionRule,
  rover: { x: number; y: number },
  startId: number
): ForgeToken[] {
  const colors: TokenColor[] = ['cobalt', 'emerald', 'marigold', 'vermilion'];
  const used = new Set<string>([`${rover.x},${rover.y}`]);
  const tokens: ForgeToken[] = [];
  let id = startId;

  const tryAdd = (wantMatch: boolean) => {
    for (let attempt = 0; attempt < 90; attempt++) {
      const x = Math.floor(Math.random() * GRID_SIZE);
      const y = Math.floor(Math.random() * GRID_SIZE);
      const key = `${x},${y}`;
      if (used.has(key)) continue;
      const color = colors[Math.floor(Math.random() * colors.length)];
      const num = 1 + Math.floor(Math.random() * 12);
      const candidate: ForgeToken = { id: id++, x, y, color, num };
      if (rule.test(candidate) === wantMatch) {
        used.add(key);
        tokens.push(candidate);
        return true;
      }
    }
    return false;
  };

  tryAdd(true);
  tryAdd(true);
  tryAdd(true);
  tryAdd(false);
  tryAdd(false);
  tryAdd(false);
  return tokens;
}

type FacingDir = 'up' | 'down' | 'left' | 'right';

/**
 * Photorealistic 3D sci-fi Cyber Rover sprite inside a glowing Royal Blue & Warm Gold plasma halo.
 */
function CyberRoverSprite({ dir }: { dir: FacingDir }) {
  const rotate =
    dir === 'right'
      ? 'rotate(90deg)'
      : dir === 'down'
        ? 'rotate(180deg)'
        : dir === 'left'
          ? 'rotate(-90deg)'
          : 'rotate(0deg)';
  return (
    <div
      className="relative h-10 w-10 sm:h-12 sm:w-12 rounded-full border-2 border-blue-400 bg-blue-950/90 ring-2 ring-amber-400/75 shadow-lg shadow-blue-500/50 overflow-hidden transition-transform duration-150"
      style={{ transform: rotate }}
    >
      <img
        src="/assets/extracted-characters/prop-pixel-forge-cyber-rover.jpg"
        alt="Cyber Rover"
        draggable={false}
        className="h-full w-full object-cover"
      />
    </div>
  );
}

/**
 * Photorealistic 3D sci-fi Glitch Drone sprite inside a glowing Crimson plasma halo.
 */
function GlitchDroneSprite() {
  return (
    <div className="relative h-10 w-10 sm:h-11 sm:w-11 rounded-full border-2 border-red-400 bg-red-950/90 ring-2 ring-red-500/75 shadow-lg shadow-red-600/50 overflow-hidden arcade-hover-bob">
      <img
        src="/assets/extracted-characters/prop-pixel-forge-glitch-drone.jpg"
        alt="Glitch Drone"
        draggable={false}
        className="h-full w-full object-cover"
      />
    </div>
  );
}

export function PixelForgeRacerGame({
  student,
  bestScore = 0,
  mainTotalScore = 0,
  onBack,
}: {
  student: Student;
  bestScore?: number;
  mainTotalScore?: number;
  onBack: () => void;
}) {
  const isUpper = student.yearGroup === 'Year 5' || student.yearGroup === 'Year 6';
  const rulePool = isUpper ? UPPER_RULES : LOWER_RULES;

  const [started, setStarted] = useState(false);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [cameraMode, setCameraMode] = useState<ForgeCameraMode>('chase');
  const [score, setScore] = useState(0);
  const [liveBest, setLiveBest] = useState(bestScore);
  const [hearts, setHearts] = useState(3);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [correctActions, setCorrectActions] = useState(0);
  const [totalActions, setTotalActions] = useState(0);
  const [collected, setCollected] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [ruleIdx, setRuleIdx] = useState(0);
  const [rover, setRover] = useState({ x: 2, y: 2 });
  const [roverDir, setRoverDir] = useState<FacingDir>('up');
  const [tokens, setTokens] = useState<ForgeToken[]>(() =>
    buildPixelForgeTokenSet(rulePool[0], { x: 2, y: 2 }, 1)
  );
  const [drones, setDrones] = useState<GlitchDrone[]>([
    { id: 1, x: 0, y: 0, dx: 1, dy: 0 },
    { id: 2, x: 5, y: 5, dx: -1, dy: 0 },
  ]);
  const [statusMsg, setStatusMsg] = useState(
    'Drive onto glowing 3D cubes matching the live IF rule!'
  );
  const [hitFlash, setHitFlash] = useState(false);
  const [burstEvent, setBurstEvent] = useState<ForgeBurstEvent | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);
  const [popups, setPopups] = useState<ScorePopupItem[]>([]);

  const nextTokenIdRef = useRef(200);
  const burstNonceRef = useRef(1);
  const popupIdRef = useRef(1);
  const roverRef = useRef(rover);
  const tokensRef = useRef(tokens);
  const dronesRef = useRef(drones);
  const ruleRef = useRef(rulePool[ruleIdx]);
  const scoreRef = useRef(score);
  const heartsRef = useRef(hearts);
  const streakRef = useRef(streak);

  roverRef.current = rover;
  tokensRef.current = tokens;
  dronesRef.current = drones;
  ruleRef.current = rulePool[ruleIdx];
  scoreRef.current = score;
  heartsRef.current = hearts;
  streakRef.current = streak;

  const comboMultiplier = Math.min(5, Math.max(1, streak));
  const accuracyPct = totalActions > 0 ? Math.min(100, Math.round((correctActions / totalActions) * 100)) : 100;

  const pushPopup = useCallback(
    (text: string, x: number, y: number, tone: ScorePopupItem['tone'] = 'emerald') => {
      const id = popupIdRef.current++;
      setPopups((prev) => [...prev.slice(-6), { id, text, x, y, tone }]);
      window.setTimeout(() => {
        setPopups((prev) => prev.filter((p) => p.id !== id));
      }, 900);
    },
    []
  );

  const emitBurst = useCallback((x: number, y: number, tone: ForgeBurstEvent['tone']) => {
    setBurstEvent({ nonce: burstNonceRef.current++, x, y, tone });
  }, []);

  const persistScore = useCallback(
    (finalScore: number, victory: boolean) => {
      const rewardBonus = Math.max(8, Math.floor(finalScore / 10));
      dataService.recordMiniGameReward(
        student.code,
        'pixelRacer',
        finalScore,
        rewardBonus,
        victory ? 1 : 0
      );
      setLiveBest((b) => Math.max(b, finalScore));
      if (victory || finalScore >= 100) {
        setConfettiKey((k) => k + 1);
        magicSoundFx.playVictoryFanfare();
        playArcadeCue('playArcadeVictory');
      } else {
        playArcadeCue('playArcadeImpact');
      }
    },
    [student.code]
  );

  const advanceRule = useCallback(
    (currentRover: { x: number; y: number }, nextIdx: number) => {
      const wrapped = nextIdx % rulePool.length;
      setRuleIdx(wrapped);
      const nextRule = rulePool[wrapped];
      ruleRef.current = nextRule;
      const freshTokens = buildPixelForgeTokenSet(
        nextRule,
        currentRover,
        nextTokenIdRef.current
      );
      nextTokenIdRef.current += 20;
      setTokens(freshTokens);
      tokensRef.current = freshTokens;
    },
    [rulePool]
  );

  const startOrRestart = () => {
    const startRover = { x: 2, y: 2 };
    const startRule = rulePool[0];
    const startTokens = buildPixelForgeTokenSet(startRule, startRover, 1);
    nextTokenIdRef.current = 50;

    setStarted(true);
    setRunning(true);
    setPaused(false);
    setShowHowToPlay(false);
    setGameOver(false);
    setScore(0);
    setHearts(3);
    setStreak(0);
    setBestStreak(0);
    setXpEarned(0);
    setCorrectActions(0);
    setTotalActions(0);
    setCollected(0);
    setTimeLeft(60);
    setRuleIdx(0);
    setRover(startRover);
    setRoverDir('up');
    setTokens(startTokens);
    setDrones([
      { id: 1, x: 0, y: 0, dx: 1, dy: 0 },
      { id: 2, x: 5, y: 5, dx: -1, dy: 0 },
    ]);
    setStatusMsg('LIVE 3D RACE! Grab glowing cubes where the IF rule is TRUE!');
    magicSoundFx.playTap();
    playArcadeCue('playArcadePowerUp');
  };

  const togglePause = useCallback(() => {
    if (!started || gameOver) return;
    setPaused((p) => {
      const next = !p;
      if (!next) setShowHowToPlay(false);
      return next;
    });
    magicSoundFx.playTap();
  }, [started, gameOver]);

  const openHowToPlay = useCallback(() => {
    if (started && !gameOver) {
      setPaused(true);
    }
    setShowHowToPlay(true);
    magicSoundFx.playTap();
  }, [started, gameOver]);

  const closeHowToPlay = useCallback(() => {
    setShowHowToPlay(false);
    if (started && !gameOver) {
      setPaused(false);
    }
    magicSoundFx.playTap();
  }, [started, gameOver]);

  const moveRover = useCallback(
    (dx: number, dy: number) => {
      if (!running || paused || gameOver) return;
      if (dx > 0) setRoverDir('right');
      else if (dx < 0) setRoverDir('left');
      else if (dy > 0) setRoverDir('down');
      else if (dy < 0) setRoverDir('up');

      const cur = roverRef.current;
      const nx = Math.max(0, Math.min(GRID_SIZE - 1, cur.x + dx));
      const ny = Math.max(0, Math.min(GRID_SIZE - 1, cur.y + dy));
      if (nx === cur.x && ny === cur.y) return;

      const nextPos = { x: nx, y: ny };
      roverRef.current = nextPos;
      setRover(nextPos);
      magicSoundFx.playTap();

      const popX = ((nx + 0.5) / GRID_SIZE) * 76 + 12;
      const popY = ((ny + 0.5) / GRID_SIZE) * 68 + 16;

      // Check drone collision
      const hitDrone = dronesRef.current.some((d) => d.x === nx && d.y === ny);
      if (hitDrone) {
        const nextHearts = Math.max(0, heartsRef.current - 1);
        heartsRef.current = nextHearts;
        setHearts(nextHearts);
        streakRef.current = 0;
        setStreak(0);
        setTotalActions((t) => t + 1);
        setHitFlash(true);
        window.setTimeout(() => setHitFlash(false), 320);
        emitBurst(nx, ny, 'rose');
        magicSoundFx.playShieldHit();
        playArcadeCue('playArcadeImpact');
        pushPopup('DRONE HIT! -1 ♥', popX, popY, 'rose');
        setStatusMsg('Hit by a Glitch Drone! Watch their patrol lane.');
        if (nextHearts <= 0) {
          setRunning(false);
          setGameOver(true);
          persistScore(scoreRef.current, false);
        }
        return;
      }

      // Check token pickup
      const hitToken = tokensRef.current.find((t) => t.x === nx && t.y === ny);
      if (!hitToken) return;

      const isMatch = ruleRef.current.test(hitToken);
      const remaining = tokensRef.current.filter((t) => t.id !== hitToken.id);
      tokensRef.current = remaining;
      setTokens(remaining);

      if (isMatch) {
        const nextStreak = streakRef.current + 1;
        const mult = Math.min(5, Math.max(1, nextStreak));
        const xpGain = mult >= 3 ? 25 : 10;
        streakRef.current = nextStreak;
        setStreak(nextStreak);
        setBestStreak((b) => Math.max(b, nextStreak));
        setXpEarned((xp) => xp + xpGain);
        setCorrectActions((c) => c + 1);
        setTotalActions((t) => t + 1);
        const pts = 25 + mult * 5;
        const nextScore = scoreRef.current + pts;
        scoreRef.current = nextScore;
        setScore(nextScore);
        setCollected((c) => c + 1);
        emitBurst(nx, ny, mult >= 3 ? 'amber' : 'emerald');
        magicSoundFx.playComboRise(nextStreak);
        playArcadeCue('playArcadeCombo', mult);
        pushPopup(
          mult >= 2 ? `+${xpGain} XP · ×${mult}` : `+${xpGain} XP`,
          popX,
          popY,
          mult >= 3 ? 'amber' : 'emerald'
        );
        setStatusMsg(
          `TRUE! (${hitToken.x},${hitToken.y}) ${COLOR_STYLE[hitToken.color].label} ${hitToken.num} matched (+${pts} pts, +${xpGain} XP)`
        );

        const anyLeft = remaining.some((t) => ruleRef.current.test(t));
        if (!anyLeft) {
          magicSoundFx.playWaveClear();
          playArcadeCue('playArcadePowerUp');
          setStatusMsg('Rule cleared! Loading next IF condition…');
          advanceRule(nextPos, ruleIdx + 1);
        }
      } else {
        const nextHearts = Math.max(0, heartsRef.current - 1);
        heartsRef.current = nextHearts;
        setHearts(nextHearts);
        streakRef.current = 0;
        setStreak(0);
        setTotalActions((t) => t + 1);
        setHitFlash(true);
        window.setTimeout(() => setHitFlash(false), 320);
        emitBurst(nx, ny, 'rose');
        magicSoundFx.playShieldHit();
        playArcadeCue('playArcadeImpact');
        pushPopup('FALSE! -1 ♥', popX, popY, 'rose');
        setStatusMsg(
          `FALSE! That cube (${COLOR_STYLE[hitToken.color].label} ${hitToken.num}) did not match ${ruleRef.current.codeText}.`
        );
        if (nextHearts <= 0) {
          setRunning(false);
          setGameOver(true);
          persistScore(scoreRef.current, false);
        }
      }
    },
    [running, paused, gameOver, ruleIdx, advanceRule, persistScore, pushPopup, emitBurst]
  );

  const handleTileTap = useCallback(
    (gx: number, gy: number) => {
      if (!running || paused || gameOver) return;
      const cur = roverRef.current;
      const dx = gx - cur.x;
      const dy = gy - cur.y;
      if (dx === 0 && dy === 0) return;
      if (Math.abs(dx) >= Math.abs(dy)) moveRover(Math.sign(dx), 0);
      else moveRover(0, Math.sign(dy));
    },
    [running, paused, gameOver, moveRover]
  );

  // Keyboard controls (Arrows / WASD / P / Esc)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (showHowToPlay) {
          e.preventDefault();
          closeHowToPlay();
          return;
        }
        if (started && !gameOver) {
          e.preventDefault();
          togglePause();
        }
        return;
      }
      if (!running || paused || gameOver) return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        moveRover(0, -1);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        moveRover(0, 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        moveRover(-1, 0);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        moveRover(1, 0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [running, paused, started, gameOver, showHowToPlay, moveRover, togglePause, closeHowToPlay]);

  // Countdown timer
  useEffect(() => {
    if (!running || paused || gameOver) return;
    const t = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setGameOver(true);
          persistScore(scoreRef.current, true);
          return 0;
        }
        if (prev <= 11) {
          playArcadeCue('playArcadeTick');
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [running, paused, gameOver, persistScore]);

  // Glitch Drone patrol loop
  useEffect(() => {
    if (!running || paused || gameOver) return;
    const t = window.setInterval(() => {
      setDrones((prev) => {
        const next = prev.map((d) => {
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
        dronesRef.current = next;

        const r = roverRef.current;
        if (next.some((d) => d.x === r.x && d.y === r.y)) {
          const nextHearts = Math.max(0, heartsRef.current - 1);
          heartsRef.current = nextHearts;
          setHearts(nextHearts);
          streakRef.current = 0;
          setStreak(0);
          setHitFlash(true);
          window.setTimeout(() => setHitFlash(false), 320);
          emitBurst(r.x, r.y, 'rose');
          magicSoundFx.playShieldHit();
          setStatusMsg('Glitch Drone caught the Cyber Rover! Keep moving!');
          if (nextHearts <= 0) {
            setRunning(false);
            setGameOver(true);
            persistScore(scoreRef.current, false);
          }
        }
        return next;
      });
    }, 1050);
    return () => window.clearInterval(t);
  }, [running, paused, gameOver, persistScore, emitBurst]);

  const activeRule = rulePool[ruleIdx];

  // 2D Tactical Fallback Arena (rendered if WebGL is unavailable on device)
  const fallback2DGrid = (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden p-4 bg-slate-950">
      <img
        src="/assets/games/cover-pixel-forge.jpg"
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-slate-950/45" />
      <div className="relative z-10 w-full max-w-[520px] aspect-square grid grid-cols-6 gap-1.5 rounded-2xl border border-blue-400/45 bg-slate-950/60 p-2.5 shadow-2xl">
        {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, idx) => {
          const x = idx % GRID_SIZE;
          const y = Math.floor(idx / GRID_SIZE);
          const isRover = rover.x === x && rover.y === y;
          const drone = drones.find((d) => d.x === x && d.y === y);
          const token = tokens.find((t) => t.x === x && t.y === y);
          return (
            <button
              key={`${x}-${y}`}
              type="button"
              onClick={() => handleTileTap(x, y)}
              className={`relative flex flex-col items-center justify-center rounded-xl border transition-all ${
                isRover
                  ? 'border-amber-400 bg-blue-900/75 ring-2 ring-blue-400/60 shadow-lg shadow-blue-500/40'
                  : drone
                    ? 'border-red-400 bg-red-950/80 ring-2 ring-red-500/50 shadow-lg shadow-red-600/40'
                    : token
                      ? `${COLOR_STYLE[token.color].border} ${COLOR_STYLE[token.color].bg} shadow-md`
                      : 'border-blue-400/25 bg-slate-950/65 hover:border-amber-400/60 hover:bg-blue-950/60'
              }`}
            >
              <span className="pointer-events-none select-none absolute top-0.5 left-1 font-mono text-xs font-bold text-white/75">
                {x},{y}
              </span>
              {isRover ? (
                <CyberRoverSprite dir={roverDir} />
              ) : drone ? (
                <GlitchDroneSprite />
              ) : token ? (
                <span className="font-mono text-lg font-black text-white">{token.num}</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="flex flex-1 flex-col gap-2.5 relative" data-custom-sfx="true">
      <CelebrationBurst triggerKey={confettiKey} />

      {/* Compact Single Tactical Command Bar — Leaves Maximum Screen Space for 3D Arena */}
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
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 px-2.5 py-1 font-mono text-xs font-extrabold text-emerald-300 shrink-0">
            <Cpu className="h-3.5 w-3.5" />
            3D HD · IF/ELSE
          </span>
        </div>

        <GameTelemetryBar
          compact
          combo={comboMultiplier}
          xpEarned={xpEarned}
          items={[
            {
              label: 'Time',
              value: `${timeLeft}s`,
              tone: timeLeft <= 12 ? 'rose' : 'amber',
              icon: <Clock className="h-3.5 w-3.5 text-amber-300" />,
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
                        i < hearts ? 'fill-red-500 text-red-400' : 'text-slate-700'
                      }`}
                    />
                  ))}
                </span>
              ),
            },
            {
              label: 'Score',
              value: score,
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
            onClick={() => setCameraMode((m) => (m === 'chase' ? 'tactical' : 'chase'))}
            className="studio-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-blue-400/35 bg-blue-500/15 px-2.5 text-xs font-extrabold text-blue-200 hover:bg-blue-500/25"
            title="Switch between 3D Studio Chase camera and 3D Overhead Tactical view"
          >
            <Camera className="h-3.5 w-3.5" />
            <span className="hidden md:inline">
              {cameraMode === 'chase' ? '3D Chase' : '3D Overhead'}
            </span>
          </button>

          <button
            type="button"
            onClick={openHowToPlay}
            className="studio-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 text-xs font-extrabold text-amber-200 hover:bg-amber-500/25"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">How to Play</span>
          </button>

          {started && !gameOver && (
            <button
              type="button"
              onClick={togglePause}
              className="studio-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 text-xs font-extrabold text-white hover:bg-white/20"
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{paused ? 'Resume' : 'Pause'}</span>
            </button>
          )}
        </div>
      </section>

      {/* Active IF Selection Rule Banner — Compact High-Contrast Telemetry */}
      <div className="rounded-xl border border-emerald-400/45 bg-slate-950 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-white">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="rounded-md bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 font-mono text-xs font-black text-emerald-300 shrink-0">
            LIVE RULE
          </span>
          <span className="font-mono text-sm sm:text-base font-black text-white">
            {activeRule.codeText}
          </span>
          <span className="text-xs font-bold text-amber-200">— {activeRule.plainHint}</span>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono text-blue-200 shrink-0">
          <span>
            Rover: ({rover.x}, {rover.y})
          </span>
          <span className="hidden md:inline text-slate-300 truncate max-w-xs">{statusMsg}</span>
        </div>
      </div>

      {/* Full-Viewport HD 3D Arena Stage */}
      <section
        className={`relative flex-1 min-h-[440px] h-[clamp(440px,calc(100dvh-205px),760px)] overflow-hidden rounded-2xl border-2 bg-slate-950 text-white shadow-2xl transition-colors ${
          hitFlash ? 'border-red-500' : 'border-blue-400/50'
        }`}
      >
        <img
          src="/assets/games/cover-pixel-forge.jpg"
          alt=""
          aria-hidden="true"
          draggable={false}
          className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-slate-950/45"
        />
        <div className="relative z-10 h-full w-full">
          <PixelForge3DViewport
            gridSize={GRID_SIZE}
            rover={rover}
            roverDir={roverDir}
            tokens={tokens}
            drones={drones}
            cameraMode={cameraMode}
            hitFlash={hitFlash}
            burstEvent={burstEvent}
            onTileTap={handleTileTap}
            fallback2D={fallback2DGrid}
          />
        </div>

        <RetinaParticleCanvas burstEvent={burstEvent} />
        <FloatingScorePopups popups={popups} />

        {/* Compact Solid-Surface Floating Touch D-Pad (No backdrop-blur over WebGL) */}
        <div className="absolute bottom-3 right-3 z-20 flex flex-col items-center gap-1.5 rounded-2xl border border-white/15 bg-slate-950/92 p-2 shadow-xl">
          <button
            type="button"
            onClick={() => moveRover(0, -1)}
            aria-label="Drive Up"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-400/50 bg-blue-500/25 text-white hover:bg-blue-500/40 active:scale-95"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => moveRover(-1, 0)}
              aria-label="Drive Left"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-400/50 bg-blue-500/25 text-white hover:bg-blue-500/40 active:scale-95"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => moveRover(0, 1)}
              aria-label="Drive Down"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-400/50 bg-blue-500/25 text-white hover:bg-blue-500/40 active:scale-95"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => moveRover(1, 0)}
              aria-label="Drive Right"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-400/50 bg-blue-500/25 text-white hover:bg-blue-500/40 active:scale-95"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Compact Color & Drone Key (Bottom-Left, solid dark surface, pointer-events-none) */}
        <div className="pointer-events-none select-none absolute bottom-3 left-3 z-20 hidden sm:flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/92 px-3 py-1.5 text-xs font-bold text-slate-200">
          <ShieldAlert className="h-3.5 w-3.5 text-red-400 shrink-0" />
          <span>Dodge Red Drones · Tap any 3D tile or use WASD / Arrows</span>
        </div>

        {/* Start / How to Play / Pause / Game Over Overlay */}
        {(!started || paused || showHowToPlay || gameOver) && (
          <GameOverlayCard
            eyebrow={
              showHowToPlay
                ? 'Game Guide'
                : gameOver
                  ? hearts > 0
                    ? 'Time Up · Great Driving!'
                    : 'Rover Shield Depleted'
                  : paused
                    ? 'Game Paused'
                    : '3D Mission Briefing'
            }
            title={
              showHowToPlay
                ? 'Pixel Forge Racer 3D'
                : gameOver
                  ? `Score: ${score} pts`
                  : paused
                    ? 'Cyber Rover Standing By'
                    : 'Pixel Forge Racer 3D'
            }
            description={
              showHowToPlay
                ? 'Pilot your 3D metallic Cyber Rover across the robotics courtyard and collect glowing data cubes that match the live IF statement.'
                : gameOver
                  ? `Collected ${collected} TRUE data cubes across the 3D arena! Best score (${liveBest}) saved.`
                  : paused
                    ? 'Press P, Esc, or Resume to keep racing across the 3D forge.'
                    : 'Drive your 3D Cyber Rover to grab glowing data cubes where the IF rule is TRUE — and dodge red Glitch Drones!'
            }
            accent={gameOver ? (hearts > 0 ? 'emerald' : 'rose') : paused ? 'amber' : 'emerald'}
            icon={
              showHowToPlay ? (
                <HelpCircle className="h-7 w-7 text-blue-300" />
              ) : (
                <Sparkles className="h-7 w-7 text-emerald-300" />
              )
            }
            howToPlay={!gameOver && (!started || showHowToPlay) ? PIXEL_FORGE_HOW_TO_PLAY : undefined}
            stats={
              gameOver
                ? [
                    { label: 'Final Score', value: score, tone: 'emerald' },
                    { label: 'Best Streak', value: `×${Math.min(5, Math.max(1, bestStreak))}`, tone: 'amber' },
                    { label: 'Accuracy', value: `${accuracyPct}%`, tone: 'blue' },
                    { label: 'XP Earned', value: `+${xpEarned} XP`, tone: 'amber' },
                  ]
                : undefined
            }
          >
            {showHowToPlay ? (
              started && !gameOver ? (
                <button
                  type="button"
                  onClick={closeHowToPlay}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-700 bg-emerald-500 px-6 text-sm font-black text-slate-950 shadow-lg transition-all hover:bg-emerald-400 active:border-b-0 active:translate-y-[3px]"
                >
                  <Play className="h-4 w-4" />
                  <span>Resume 3D Race</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startOrRestart}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border-b-4 border-amber-600 bg-amber-400 px-6 text-sm font-black text-slate-950 shadow-lg transition-all hover:bg-amber-300 active:border-b-0 active:translate-y-[3px]"
                >
                  <Play className="h-4 w-4" />
                  <span>Start 3D Race</span>
                </button>
              )
            ) : paused ? (
              <button
                type="button"
                onClick={togglePause}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-700 bg-emerald-500 px-6 text-sm font-black text-slate-950 shadow-lg transition-all hover:bg-emerald-400 active:border-b-0 active:translate-y-[3px]"
              >
                <Play className="h-4 w-4" />
                <span>Resume Race</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={startOrRestart}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border-b-4 border-amber-600 bg-amber-400 px-6 text-sm font-black text-slate-950 shadow-lg transition-all hover:bg-amber-300 active:border-b-0 active:translate-y-[3px]"
              >
                {gameOver ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{gameOver ? 'Play Again' : 'Launch 3D Race'}</span>
              </button>
            )}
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
      </section>
    </div>
  );
}
