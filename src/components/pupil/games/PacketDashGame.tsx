import {
  ArrowLeft,
  Flame,
  Heart,
  HelpCircle,
  Network,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Star,
  Trophy,
  Zap,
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

interface PacketParticle {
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
  const particlesRef = useRef<PacketParticle[]>([]);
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
    const cx = w * (0.48 + Math.random() * 0.36);
    const cy = h * (0.22 + Math.random() * 0.56);
    const palette = colorsRef.current;
    for (let i = 0; i < 16; i++) {
      const angle = (Math.PI * 2 * i) / 16 + Math.random() * 0.3;
      const speed = 1.5 + Math.random() * 3.5;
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

      const next: PacketParticle[] = [];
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

const PACKET_DASH_HOW_TO_PLAY: HowToPlayGuide = {
  goal: 'Route 28 live data packets to their matching destination servers (Web, Media, Code) while stopping red VIRUS packets.',
  controls: [
    'Keys 1, 2, 3 (or Tap Port): Switch Route',
    'Spacebar (or Tap CORE): Firewall Trap',
    'Tap Red VIRUS Packet: Instant Zap',
    'P or Esc: Pause Anytime',
  ],
  tip: 'Keep your eyes on the central Quantum Router Core — switch lanes just before each packet crosses the junction!',
};

type PacketKind = 'web' | 'media' | 'code' | 'malware';
type LaneIdx = 0 | 1 | 2;

interface LivePacket {
  id: number;
  kind: PacketKind;
  x: number; // 0..100 (% across arena)
  sourceLane: LaneIdx;
  targetPort: LaneIdx;
  routed: boolean;
  speed: number;
}

interface PacketDashGameProps {
  student: Student;
  bestScore?: number;
  mainTotalScore?: number;
  onBack: () => void;
}

const PORT_META: Record<
  Exclude<PacketKind, 'malware'>,
  { label: string; short: string; color: string; bg: string; border: string; glow: string }
> = {
  web: {
    label: 'Web Server',
    short: 'WEB',
    color: '#38BDF8',
    bg: 'bg-blue-600/30',
    border: 'border-blue-400',
    glow: 'shadow-[0_0_20px_rgba(56,189,248,0.55)]',
  },
  media: {
    label: 'Media Cloud',
    short: 'MEDIA',
    color: '#FB7185',
    bg: 'bg-strand-media/30',
    border: 'border-red-400',
    glow: 'shadow-[0_0_20px_rgba(251,113,133,0.55)]',
  },
  code: {
    label: 'Code Lab',
    short: 'CODE',
    color: '#34D399',
    bg: 'bg-emerald-600/30',
    border: 'border-emerald-400',
    glow: 'shadow-[0_0_20px_rgba(52,211,153,0.55)]',
  },
};

const KIND_TO_PORT: Record<Exclude<PacketKind, 'malware'>, LaneIdx> = {
  web: 0,
  media: 1,
  code: 2,
};

const JUNCTION_X = 52;
const PORT_X = 88;
const MAX_WAVES = 3;

function QuantumRouterCoreSvg({
  firewallArmed,
  activeColor,
}: {
  firewallArmed: boolean;
  activeColor: string;
}) {
  const accent = firewallArmed ? '#FB7185' : activeColor;
  return (
    <svg viewBox="0 0 64 64" className="h-11 w-11 shrink-0" aria-hidden="true">
      <circle
        cx="32"
        cy="32"
        r="27"
        fill="rgba(6,11,24,0.85)"
        stroke={accent}
        strokeWidth="2"
        strokeDasharray="6 4"
        className="arcade-slow-spin origin-center"
      />
      <polygon
        points="32,10 50,21 50,43 32,54 14,43 14,21"
        fill={firewallArmed ? 'rgba(224,78,50,0.3)' : 'rgba(15,23,42,0.92)'}
        stroke={accent}
        strokeWidth="2.2"
      />
      <circle cx="32" cy="32" r="9" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="2" />
      <circle cx="32" cy="32" r="4" fill="#FFFFFF" />
    </svg>
  );
}

export function PacketDashGame({
  student,
  bestScore = 0,
  mainTotalScore = 0,
  onBack,
}: PacketDashGameProps) {
  const isUpperKs2 = student.yearGroup === 'Year 5' || student.yearGroup === 'Year 6';
  const [started, setStarted] = useState(false);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [correctActions, setCorrectActions] = useState(0);
  const [totalActions, setTotalActions] = useState(0);
  const [shields, setShields] = useState(4);
  const [wave, setWave] = useState(1);
  const [delivered, setDelivered] = useState(0);
  const [blockedMalware, setBlockedMalware] = useState(0);
  const [activePort, setActivePort] = useState<LaneIdx>(0);
  const [firewallArmed, setFirewallArmed] = useState(false);
  const [packets, setPackets] = useState<LivePacket[]>([]);
  const [statusNote, setStatusNote] = useState(
    'Tap a destination port (or press 1, 2, 3) to steer packets — press Space to arm the Firewall Trap!'
  );
  const [vfxBurst, setVfxBurst] = useState(0);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);
  const [hitFlash, setHitFlash] = useState(false);
  const [popups, setPopups] = useState<ScorePopupItem[]>([]);

  const runningRef = useRef(false);
  const activePortRef = useRef<LaneIdx>(0);
  const firewallArmedRef = useRef(false);
  const packetsRef = useRef<LivePacket[]>([]);
  const scoreRef = useRef(0);
  const streakRef = useRef(0);
  const shieldsRef = useRef(4);
  const waveRef = useRef(1);
  const deliveredRef = useRef(0);
  const blockedRef = useRef(0);
  const nextIdRef = useRef(1);
  const popupIdRef = useRef(1);
  const spawnTimerRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      setStageSize({ w: el.clientWidth, h: el.clientHeight });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const liveBest = Math.max(bestScore, score);
  const comboMultiplier = Math.min(5, Math.max(1, streak));
  const accuracyPct = totalActions > 0 ? Math.min(100, Math.round((correctActions / totalActions) * 100)) : 100;
  const activePortMeta =
    activePort === 0 ? PORT_META.web : activePort === 1 ? PORT_META.media : PORT_META.code;

  const pushPopup = useCallback(
    (text: string, x: number, y: number, tone: ScorePopupItem['tone'] = 'emerald') => {
      const id = popupIdRef.current++;
      setPopups((prev) => [...prev.slice(-5), { id, text, x, y, tone }]);
      window.setTimeout(() => {
        setPopups((prev) => prev.filter((item) => item.id !== id));
      }, 850);
    },
    []
  );

  const saveScore = useCallback(
    (finalScore: number, won: boolean) => {
      const coins = Math.max(12, Math.round(finalScore / 10));
      dataService.recordMiniGameReward(
        student.code,
        'packetDash',
        finalScore,
        coins,
        finalScore >= 200 ? 1 : 0
      );
      if (won) {
        setConfettiKey((k) => k + 1);
        magicSoundFx.playVictoryFanfare();
        playArcadeCue('playArcadeVictory');
      } else {
        playArcadeCue('playArcadeImpact');
      }
    },
    [student.code]
  );

  const selectPort = useCallback((port: LaneIdx) => {
    activePortRef.current = port;
    firewallArmedRef.current = false;
    setActivePort(port);
    setFirewallArmed(false);
    magicSoundFx.playTap();
  }, []);

  const toggleFirewall = useCallback(() => {
    const next = !firewallArmedRef.current;
    firewallArmedRef.current = next;
    setFirewallArmed(next);
    magicSoundFx.playToggle(next);
  }, []);

  const togglePause = useCallback(() => {
    if (!started || gameOver) return;
    setPaused((prev) => {
      const next = !prev;
      setRunning(!next);
      return next;
    });
  }, [started, gameOver]);

  const zapPacketDirectly = useCallback(
    (packetId: number) => {
      if (!runningRef.current) return;
      const target = packetsRef.current.find((p) => p.id === packetId);
      if (!target) return;
      const yPct = (target.routed ? target.targetPort : target.sourceLane) === 0 ? 22 : (target.routed ? target.targetPort : target.sourceLane) === 1 ? 50 : 78;
      if (target.kind === 'malware') {
        packetsRef.current = packetsRef.current.filter((p) => p.id !== packetId);
        setPackets([...packetsRef.current]);
        const nextStreak = streakRef.current + 1;
        const mult = Math.min(5, Math.max(1, nextStreak));
        const gain = 40 + mult * 5;
        const xpGain = 25;
        streakRef.current = nextStreak;
        scoreRef.current += gain;
        blockedRef.current += 1;
        setStreak(nextStreak);
        setBestStreak((b) => Math.max(b, nextStreak));
        setXpEarned((xp) => xp + xpGain);
        setCorrectActions((c) => c + 1);
        setTotalActions((t) => t + 1);
        setScore(scoreRef.current);
        setBlockedMalware(blockedRef.current);
        setVfxBurst((b) => b + 1);
        pushPopup(`+${xpGain} XP · ×${mult}`, target.x, yPct, 'amber');
        setStatusNote(`Malware zapped! +${gain} pts, +${xpGain} XP (Combo ×${mult})`);
        magicSoundFx.playMalwareZap();
        playArcadeCue('playArcadeCombo', mult);
      } else {
        setTotalActions((t) => t + 1);
        setStatusNote('Careful! Only zap red Malware — guide valid packets to their matching port!');
        magicSoundFx.playGentleMiss();
        playArcadeCue('playArcadeImpact');
      }
    },
    [pushPopup]
  );

  const startOrRestart = useCallback(() => {
    magicSoundFx.playWaveClear();
    playArcadeCue('playArcadePowerUp');
    packetsRef.current = [];
    scoreRef.current = 0;
    streakRef.current = 0;
    shieldsRef.current = 4;
    waveRef.current = 1;
    deliveredRef.current = 0;
    blockedRef.current = 0;
    spawnTimerRef.current = 0.25;
    activePortRef.current = 0;
    firewallArmedRef.current = false;

    setPackets([]);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setXpEarned(0);
    setCorrectActions(0);
    setTotalActions(0);
    setShields(4);
    setWave(1);
    setDelivered(0);
    setBlockedMalware(0);
    setActivePort(0);
    setFirewallArmed(false);
    setGameOver(false);
    setHitFlash(false);
    setStarted(true);
    setPaused(false);
    setRunning(true);
    runningRef.current = true;
    setStatusNote('Wave 1 Active! Switch the router to match incoming packets.');
  }, []);

  // Keyboard shortcuts including universal Pause (P / Esc)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && started && !gameOver) {
        e.preventDefault();
        togglePause();
        return;
      }
      if (!runningRef.current) return;
      if (e.key === '1') {
        e.preventDefault();
        selectPort(0);
      } else if (e.key === '2') {
        e.preventDefault();
        selectPort(1);
      } else if (e.key === '3') {
        e.preventDefault();
        selectPort(2);
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        selectPort(((activePortRef.current + 2) % 3) as LaneIdx);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        selectPort(((activePortRef.current + 1) % 3) as LaneIdx);
      } else if (e.code === 'Space' || e.key === '0') {
        e.preventDefault();
        toggleFirewall();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameOver, selectPort, started, toggleFirewall, togglePause]);

  // Real-time 60fps requestAnimationFrame loop
  useEffect(() => {
    if (!running || gameOver || paused) {
      runningRef.current = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      return;
    }
    runningRef.current = true;
    lastTimeRef.current = performance.now();

    const tick = (now: number) => {
      if (!runningRef.current) return;
      const dt = Math.min(0.06, Math.max(0.004, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      const curWave = waveRef.current;
      const spawnInterval = Math.max(
        isUpperKs2 ? 1.05 : 1.35,
        (isUpperKs2 ? 2.1 : 2.55) - (curWave - 1) * 0.42
      );
      spawnTimerRef.current -= dt;

      const nextList = packetsRef.current.map((p) => ({ ...p }));

      if (spawnTimerRef.current <= 0) {
        spawnTimerRef.current = spawnInterval;
        const pool: PacketKind[] =
          curWave === 1
            ? ['web', 'media', 'code', 'web', 'media']
            : ['web', 'media', 'code', 'malware', 'web', 'media', 'code'];
        const kind = pool[Math.floor(Math.random() * pool.length)];
        const sourceLane = Math.floor(Math.random() * 3) as LaneIdx;
        const baseSpeed = isUpperKs2 ? 18 : 14;
        nextList.push({
          id: nextIdRef.current++,
          kind,
          x: 6,
          sourceLane,
          targetPort: sourceLane,
          routed: false,
          speed: baseSpeed + (curWave - 1) * 4.5 + Math.random() * 2.5,
        });
      }

      const survivors: LivePacket[] = [];
      let didHit = false;

      for (const p of nextList) {
        const prevX = p.x;
        p.x += p.speed * dt;

        if (!p.routed && prevX < JUNCTION_X && p.x >= JUNCTION_X) {
          p.routed = true;
          if (firewallArmedRef.current) {
            if (p.kind === 'malware') {
              const nextStreak = streakRef.current + 1;
              const mult = Math.min(5, Math.max(1, nextStreak));
              const pts = 45 + mult * 5;
              const xpGain = 25;
              streakRef.current = nextStreak;
              scoreRef.current += pts;
              blockedRef.current += 1;
              setStreak(nextStreak);
              setBestStreak((b) => Math.max(b, nextStreak));
              setXpEarned((xp) => xp + xpGain);
              setCorrectActions((c) => c + 1);
              setTotalActions((t) => t + 1);
              setScore(scoreRef.current);
              setBlockedMalware(blockedRef.current);
              setVfxBurst((b) => b + 1);
              pushPopup(`+${xpGain} XP · ×${mult}`, JUNCTION_X, 50, 'amber');
              setStatusNote(`Firewall Trap blocked Malware! +${xpGain} XP (Combo ×${mult})`);
              magicSoundFx.playMalwareZap();
              playArcadeCue('playArcadeCombo', mult);
              continue;
            } else {
              streakRef.current = 0;
              shieldsRef.current = Math.max(0, shieldsRef.current - 1);
              setStreak(0);
              setTotalActions((t) => t + 1);
              setShields(shieldsRef.current);
              didHit = true;
              pushPopup('-1 SHIELD', JUNCTION_X, 50, 'rose');
              setStatusNote('Oops! Firewall Trap burned a safe packet — switch it OFF for valid traffic.');
              magicSoundFx.playShieldHit();
              playArcadeCue('playArcadeImpact');
              continue;
            }
          }
          p.targetPort = activePortRef.current;
        }

        if (p.x >= PORT_X) {
          const laneY = p.targetPort === 0 ? 22 : p.targetPort === 1 ? 50 : 78;
          if (p.kind === 'malware') {
            streakRef.current = 0;
            shieldsRef.current = Math.max(0, shieldsRef.current - 1);
            setStreak(0);
            setTotalActions((t) => t + 1);
            setShields(shieldsRef.current);
            didHit = true;
            pushPopup('BREACH -1', PORT_X - 6, laneY, 'rose');
            setStatusNote('Malware breached the Server! Tap red Malware or arm the Firewall Trap!');
            magicSoundFx.playShieldHit();
            playArcadeCue('playArcadeImpact');
          } else {
            const expectedPort = KIND_TO_PORT[p.kind];
            if (p.targetPort === expectedPort) {
              const nextStreak = streakRef.current + 1;
              const mult = Math.min(5, Math.max(1, nextStreak));
              const pts = 25 + mult * 5;
              const xpGain = mult >= 3 ? 25 : 10;
              streakRef.current = nextStreak;
              scoreRef.current += pts;
              deliveredRef.current += 1;
              setStreak(nextStreak);
              setBestStreak((b) => Math.max(b, nextStreak));
              setXpEarned((xp) => xp + xpGain);
              setCorrectActions((c) => c + 1);
              setTotalActions((t) => t + 1);
              setScore(scoreRef.current);
              setDelivered(deliveredRef.current);
              setVfxBurst((b) => b + 1);
              pushPopup(mult >= 2 ? `+${xpGain} XP · ×${mult}` : `+${xpGain} XP`, PORT_X - 6, laneY, mult >= 3 ? 'amber' : 'emerald');
              if (nextStreak >= 3) magicSoundFx.playComboRise(nextStreak);
              else magicSoundFx.playPacketRoute();
              playArcadeCue('playArcadeCombo', mult);
              setStatusNote(`Routed ${PORT_META[p.kind].short} packet cleanly! +${pts} pts (+${xpGain} XP)`);
            } else {
              streakRef.current = 0;
              shieldsRef.current = Math.max(0, shieldsRef.current - 1);
              setStreak(0);
              setTotalActions((t) => t + 1);
              setShields(shieldsRef.current);
              didHit = true;
              pushPopup('WRONG PORT', PORT_X - 6, laneY, 'rose');
              setStatusNote(`Wrong port! ${PORT_META[p.kind].short} needed ${PORT_META[p.kind].label}.`);
              magicSoundFx.playShieldHit();
              playArcadeCue('playArcadeImpact');
            }
          }
          continue;
        }

        survivors.push(p);
      }

      if (didHit) {
        setHitFlash(true);
        window.setTimeout(() => setHitFlash(false), 260);
      }

      const totalCleared = deliveredRef.current + blockedRef.current;
      const nextWave = totalCleared >= 18 ? 3 : totalCleared >= 8 ? 2 : 1;
      if (nextWave > waveRef.current && nextWave <= MAX_WAVES) {
        waveRef.current = nextWave;
        setWave(nextWave);
        setStatusNote(`Wave ${nextWave}! Traffic speed increased — stay sharp!`);
        magicSoundFx.playWaveClear();
      }

      if (shieldsRef.current <= 0) {
        packetsRef.current = [];
        setPackets([]);
        setRunning(false);
        setGameOver(true);
        runningRef.current = false;
        saveScore(scoreRef.current, false);
        return;
      }

      if (totalCleared >= 28) {
        packetsRef.current = [];
        setPackets([]);
        setRunning(false);
        setGameOver(true);
        runningRef.current = false;
        const finalWithBonus = scoreRef.current + shieldsRef.current * 25;
        saveScore(finalWithBonus, true);
        setScore(finalWithBonus);
        setStatusNote('Network Secured! All 3 waves routed with zero meltdown.');
        return;
      }

      packetsRef.current = survivors;
      setPackets(survivors);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      runningRef.current = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [running, gameOver, paused, isUpperKs2, pushPopup, saveScore]);

  return (
    <div className="flex flex-1 flex-col gap-2.5 relative" data-custom-sfx="true">
      <CelebrationBurst triggerKey={confettiKey} />

      {/* Compact Cyber Network HUD */}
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
          <span className="pointer-events-none select-none rounded-lg border border-blue-400/35 bg-blue-500/15 px-2.5 py-1 font-mono text-xs font-extrabold text-blue-300 shrink-0">
            Wave {wave}/{MAX_WAVES}
          </span>
        </div>

        <GameTelemetryBar
          compact
          combo={comboMultiplier}
          xpEarned={xpEarned}
          items={[
            {
              label: 'Hearts',
              tone: 'rose',
              value: (
                <span className="inline-flex items-center gap-0.5">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Heart
                      key={i}
                      className={`h-3.5 w-3.5 ${
                        i < shields ? 'fill-red-500 text-red-400' : 'text-slate-700'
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
              if (started && !gameOver && !paused) togglePause();
              setShowHowToPlay(true);
            }}
            className="studio-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 text-xs font-extrabold text-amber-200 hover:bg-amber-500/25"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">How to Play</span>
          </button>
          {started && !gameOver && (
            <button
              type="button"
              onClick={() => {
                setShowHowToPlay(false);
                togglePause();
              }}
              className="studio-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 text-xs font-extrabold text-white hover:bg-white/20"
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{paused ? 'Resume' : 'Pause'}</span>
            </button>
          )}
        </div>
      </section>

      {/* Live Fibre-Optic Switchboard Arena */}
      <section
        className={`relative flex-1 flex flex-col overflow-hidden rounded-2xl border-2 bg-slate-950 p-3 sm:p-4 text-white shadow-2xl gap-3 transition-colors ${
          hitFlash ? 'border-red-500' : 'border-blue-400/50'
        }`}
      >
        <CinematicVfxCanvas
          mode="crack"
          burstNonce={vfxBurst}
          colors={['#38BDF8', '#34D399', '#FB7185', '#F59E0B']}
          className="pointer-events-none absolute inset-0 z-20"
        />
        <RetinaParticleCanvas
          burstNonce={vfxBurst}
          colors={['#F59E0B', '#38BDF8', '#34D399', '#1E3A8A']}
        />

        {/* Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-500/30 bg-slate-900/85 px-3.5 py-2 text-xs font-bold">
          <span className="text-blue-100 flex items-center gap-2">
            <Network className="h-4 w-4 text-blue-300 shrink-0" />
            {statusNote}
          </span>
          <span className="pointer-events-none select-none font-mono text-xs text-slate-300 tabular-nums">
            Routed: {delivered} · Zapped: {blockedMalware} / 28
          </span>
        </div>

        {/* Full-Height Interactive Switchboard Canvas */}
        <div
          ref={stageRef}
          className="relative flex-1 min-h-[400px] h-[clamp(400px,calc(100dvh-265px),620px)] w-full overflow-hidden rounded-2xl border border-blue-400/35 bg-[radial-gradient(circle_at_30%_20%,rgba(37,84,212,0.28),transparent_55%),radial-gradient(circle_at_75%_80%,rgba(15,139,109,0.25),transparent_55%),#020617] select-none"
        >
          <FloatingScorePopups popups={popups} />

          {/* Animated SVG Fibre-Optic Conduits */}
          <svg
            viewBox="0 0 1000 360"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            {[0, 1, 2].map((lane) => {
              const y = lane === 0 ? 79 : lane === 1 ? 180 : 281;
              const isSelectedPort = !firewallArmed && activePort === lane;
              const portKey = lane === 0 ? 'web' : lane === 1 ? 'media' : 'code';
              const meta = PORT_META[portKey];
              return (
                <g key={lane}>
                  <line
                    x1="0"
                    y1={y}
                    x2="520"
                    y2={y}
                    stroke="rgba(148,163,184,0.35)"
                    strokeWidth="6"
                  />
                  <line
                    x1="0"
                    y1={y}
                    x2="520"
                    y2={y}
                    stroke="#38BDF8"
                    strokeOpacity="0.45"
                    strokeWidth="2.5"
                    strokeDasharray="10 14"
                    className="arcade-fibre-flow"
                  />
                  <path
                    d={`M 520 180 C 620 180, 620 ${y}, 880 ${y}`}
                    fill="none"
                    stroke={isSelectedPort ? meta.color : 'rgba(71,85,105,0.4)'}
                    strokeWidth={isSelectedPort ? 7 : 4}
                    strokeOpacity={isSelectedPort ? 0.9 : 0.6}
                  />
                  {isSelectedPort && (
                    <path
                      d={`M 520 180 C 620 180, 620 ${y}, 880 ${y}`}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="2.5"
                      strokeDasharray="10 14"
                      className="arcade-fibre-flow"
                    />
                  )}
                </g>
              );
            })}
          </svg>

          {/* 3 Tappable Destination Server Ports */}
          {[0, 1, 2].map((lane) => {
            const topPct = lane === 0 ? 22 : lane === 1 ? 50 : 78;
            const isSelectedPort = !firewallArmed && activePort === lane;
            const portKey = lane === 0 ? 'web' : lane === 1 ? 'media' : 'code';
            const meta = PORT_META[portKey];
            return (
              <button
                key={lane}
                type="button"
                onClick={() => selectPort(lane as LaneIdx)}
                style={{ top: `${topPct}%` }}
                className={`absolute right-2 sm:right-3 -translate-y-1/2 flex h-16 w-24 sm:w-32 flex-col items-center justify-center rounded-2xl border-2 px-1.5 text-center transition-all ${
                  isSelectedPort
                    ? `${meta.border} ${meta.bg} ${meta.glow} scale-105 text-white`
                    : 'border-slate-700 bg-slate-900/90 text-slate-300 hover:border-slate-400'
                }`}
              >
                <span className="font-mono text-xs font-black opacity-80">KEY {lane + 1}</span>
                <span className="font-display text-xs sm:text-sm font-black leading-tight">
                  {meta.short}
                </span>
              </button>
            );
          })}

          {/* Central Quantum Router Core Junction */}
          <div
            style={{ left: `${JUNCTION_X}%` }}
            className={`absolute inset-y-4 -translate-x-1/2 w-16 sm:w-20 rounded-2xl border-2 flex flex-col items-center justify-center gap-1.5 z-10 transition-all ${
              firewallArmed
                ? 'border-red-400 bg-strand-media/35 shadow-[0_0_28px_rgba(244,63,94,0.6)]'
                : 'border-amber-300/70 bg-slate-900/92 shadow-[0_0_22px_rgba(250,204,21,0.3)]'
            }`}
          >
            <button
              type="button"
              onClick={toggleFirewall}
              className="flex h-full w-full flex-col items-center justify-center gap-1 px-1 text-center"
              title="Toggle Firewall Trap (Spacebar)"
            >
              <QuantumRouterCoreSvg
                firewallArmed={firewallArmed}
                activeColor={activePortMeta.color}
              />
              <span className="font-mono text-xs font-black leading-tight text-white">
                {firewallArmed ? 'TRAP' : 'CORE'}
              </span>
              <span className="font-mono text-xs font-bold text-amber-200/90">[SPACE]</span>
            </button>
          </div>

          {/* Live Moving Data Packets */}
          {packets.map((p) => {
            const drawLane = p.routed ? p.targetPort : p.sourceLane;
            const topPct = drawLane === 0 ? 22 : drawLane === 1 ? 50 : 78;
            const isMalware = p.kind === 'malware';
            const meta = p.kind === 'malware' ? null : PORT_META[p.kind];
            const useGpuTransform = stageSize.w > 0 && stageSize.h > 0;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => zapPacketDirectly(p.id)}
                style={
                  useGpuTransform
                    ? {
                        left: 0,
                        top: 0,
                        transform: `translate3d(${((p.x / 100) * stageSize.w).toFixed(1)}px, ${((topPct / 100) * stageSize.h).toFixed(1)}px, 0) translate(-50%, -50%)`,
                        willChange: 'transform',
                      }
                    : {
                        left: `${p.x}%`,
                        top: `${topPct}%`,
                      }
                }
                className={`absolute z-20 ${useGpuTransform ? '' : '-translate-x-1/2 -translate-y-1/2'} flex h-11 sm:h-12 min-w-[62px] items-center justify-center gap-1 rounded-xl border-2 px-2.5 font-mono text-xs font-black transition-transform active:scale-90 ${
                  isMalware
                    ? 'border-red-300 bg-gradient-to-br from-strand-media to-red-900 text-white shadow-[0_0_18px_rgba(244,63,94,0.85)] cursor-crosshair animate-pulse'
                    : `${meta!.border} bg-slate-900/95 text-white ${meta!.glow}`
                }`}
                title={
                  isMalware
                    ? 'Tap to Zap Malware!'
                    : `${meta!.short} Packet — Route to ${meta!.label}`
                }
              >
                {isMalware ? (
                  <ShieldAlert className="h-3.5 w-3.5" />
                ) : (
                  <Zap className="h-3.5 w-3.5" style={{ color: meta!.color }} />
                )}
                <span>{isMalware ? 'VIRUS' : meta!.short}</span>
              </button>
            );
          })}

          {/* Start / How to Play / Pause / Game Over Overlay */}
          {(!started || paused || showHowToPlay || gameOver) && (
            <GameOverlayCard
              eyebrow={
                showHowToPlay
                  ? 'Game Guide'
                  : gameOver
                    ? shields > 0
                      ? 'Network Secured'
                      : 'Server Overloaded'
                    : paused
                      ? 'Game Paused'
                      : 'Mission Briefing'
              }
              title={
                showHowToPlay
                  ? 'Packet Dash Arcade'
                  : gameOver
                    ? `Score: ${score} pts`
                    : paused
                      ? 'Router Standing By'
                      : 'Packet Dash Arcade'
              }
              description={
                showHowToPlay
                  ? 'Act as the school network’s Quantum Router — guide good packets to their servers and zap incoming malware.'
                  : gameOver
                    ? `Routed ${delivered} valid packets and blocked ${blockedMalware} malware threats. Best score (${liveBest}) saved!`
                    : paused
                      ? 'Press P, Esc, or Resume to restart packet traffic through the Quantum Router Core.'
                      : 'Guide live Web, Media, and Code packets to the right destination ports before they reach the junction!'
              }
              accent={gameOver ? (shields > 0 ? 'emerald' : 'rose') : paused ? 'amber' : 'blue'}
              howToPlay={!gameOver && (!started || showHowToPlay) ? PACKET_DASH_HOW_TO_PLAY : undefined}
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
              {showHowToPlay && started && !gameOver ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowHowToPlay(false);
                    if (paused) togglePause();
                  }}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-700 bg-emerald-500 px-6 text-sm font-black text-slate-950 shadow-lg transition-all hover:bg-emerald-400 active:border-b-0 active:translate-y-[3px]"
                >
                  <Play className="h-4 w-4" />
                  <span>Resume Routing</span>
                </button>
              ) : paused ? (
                <button
                  type="button"
                  onClick={togglePause}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border-b-4 border-emerald-700 bg-emerald-500 px-6 text-sm font-black text-slate-950 shadow-lg transition-all hover:bg-emerald-400 active:border-b-0 active:translate-y-[3px]"
                >
                  <Play className="h-4 w-4" />
                  <span>Resume Routing</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setShowHowToPlay(false);
                    startOrRestart();
                  }}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border-b-4 border-amber-600 bg-amber-400 px-6 text-sm font-black text-slate-950 shadow-lg transition-all hover:bg-amber-300 active:border-b-0 active:translate-y-[3px]"
                >
                  {gameOver ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  <span>{gameOver ? 'Play Again' : 'Start Routing'}</span>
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
        </div>

        {/* Big Touch-Friendly Bottom Switch Deck */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(['web', 'media', 'code'] as const).map((k, idx) => {
            const meta = PORT_META[k];
            const active = !firewallArmed && activePort === idx;
            return (
              <button
                key={k}
                type="button"
                onClick={() => selectPort(idx as LaneIdx)}
                className={`studio-btn-lg rounded-xl border-2 px-3 text-xs font-extrabold transition-all ${
                  active
                    ? `${meta.border} ${meta.bg} text-white scale-[1.02]`
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                }`}
              >
                {idx + 1}. {meta.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={toggleFirewall}
            className={`studio-btn-lg rounded-xl border-2 px-3 text-xs font-extrabold transition-all ${
              firewallArmed
                ? 'border-red-400 bg-strand-media/40 text-white shadow-[0_0_16px_rgba(244,63,94,0.5)]'
                : 'border-amber-400/60 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
            }`}
          >
            {firewallArmed ? 'Firewall Trap: ON' : 'Firewall Trap (Space)'}
          </button>
        </div>
      </section>
    </div>
  );
}
