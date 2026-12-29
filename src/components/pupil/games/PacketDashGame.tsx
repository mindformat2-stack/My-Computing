import {
  ArrowLeft,
  Flame,
  Heart,
  Network,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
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

type PacketKind = 'web' | 'media' | 'code' | 'malware';
type LaneIdx = 0 | 1 | 2;

interface LivePacket {
  id: number;
  kind: PacketKind;
  x: number;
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
    bg: 'bg-sky-500/25',
    border: 'border-sky-400',
    glow: 'shadow-[0_0_22px_rgba(56,189,248,0.5)]',
  },
  media: {
    label: 'Media Cloud',
    short: 'MEDIA',
    color: '#FB7185',
    bg: 'bg-rose-500/25',
    border: 'border-rose-400',
    glow: 'shadow-[0_0_22px_rgba(251,113,133,0.5)]',
  },
  code: {
    label: 'Code Lab',
    short: 'CODE',
    color: '#34D399',
    bg: 'bg-emerald-500/25',
    border: 'border-emerald-400',
    glow: 'shadow-[0_0_22px_rgba(52,211,153,0.5)]',
  },
};

const KIND_TO_PORT: Record<Exclude<PacketKind, 'malware'>, LaneIdx> = {
  web: 0,
  media: 1,
  code: 2,
};

const JUNCTION_X = 52;
const PORT_X = 87;
const MAX_WAVES = 3;
const LANE_Y = [22, 50, 78] as const;

function PacketSpriteSvg({ kind }: { kind: PacketKind }) {
  if (kind === 'malware') {
    return (
      <svg viewBox="0 0 40 40" className="h-6 w-6 shrink-0" aria-hidden="true">
        <g stroke="#FCA5A5" strokeWidth="2.4" strokeLinecap="round">
          <line x1="20" y1="3" x2="20" y2="9" />
          <line x1="20" y1="31" x2="20" y2="37" />
          <line x1="3" y1="20" x2="9" y2="20" />
          <line x1="31" y1="20" x2="37" y2="20" />
          <line x1="8" y1="8" x2="12" y2="12" />
          <line x1="28" y1="28" x2="32" y2="32" />
          <line x1="32" y1="8" x2="28" y2="12" />
          <line x1="12" y1="28" x2="8" y2="32" />
        </g>
        <circle cx="20" cy="20" r="11" fill="#DC2626" stroke="#FEE2E2" strokeWidth="1.8" />
        <polygon points="15,17 18,19 15,21" fill="#FEF08A" />
        <polygon points="25,17 22,19 25,21" fill="#FEF08A" />
        <path d="M15 25 Q20 22 25 25" stroke="#FEF08A" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  const color = PORT_META[kind].color;
  return (
    <svg viewBox="0 0 36 28" className="h-5 w-6 shrink-0" aria-hidden="true">
      <rect x="2" y="4" width="32" height="20" rx="5" fill="#0F172A" stroke={color} strokeWidth="2.2" />
      {kind === 'web' && (
        <>
          <circle cx="18" cy="14" r="6" fill="none" stroke={color} strokeWidth="1.8" />
          <ellipse cx="18" cy="14" rx="2.7" ry="6" fill="none" stroke={color} strokeWidth="1.4" />
          <line x1="12" y1="14" x2="24" y2="14" stroke={color} strokeWidth="1.4" />
        </>
      )}
      {kind === 'media' && <polygon points="15,9 24,14 15,19" fill={color} />}
      {kind === 'code' && (
        <path
          d="M14 10 L9.5 14 L14 18 M22 10 L26.5 14 L22 18 M19.5 9 L16.5 19"
          stroke={color}
          strokeWidth="1.9"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

export function PacketDashGame({
  student,
  bestScore = 0,
  mainTotalScore: _mainTotalScore = 0,
  onBack,
}: PacketDashGameProps) {
  const isUpperKs2 = student.yearGroup === 'Year 5' || student.yearGroup === 'Year 6';
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [shields, setShields] = useState(4);
  const [wave, setWave] = useState(1);
  const [delivered, setDelivered] = useState(0);
  const [blockedMalware, setBlockedMalware] = useState(0);
  const [activePort, setActivePort] = useState<LaneIdx>(0);
  const [firewallArmed, setFirewallArmed] = useState(false);
  const [packets, setPackets] = useState<LivePacket[]>([]);
  const [popups, setPopups] = useState<FloatingScorePopupItem[]>([]);
  const [statusNote, setStatusNote] = useState(
    'Tap destination ports (or keys 1, 2, 3) to steer packets — press Space to arm Firewall Trap!'
  );
  const [vfxBurst, setVfxBurst] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);
  const [hitFlash, setHitFlash] = useState(false);

  const runningRef = useRef(false);
  const pausedRef = useRef(false);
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

  const liveBest = Math.max(bestScore, score);
  const isNewRecord = gameOver && score > 0 && score > bestScore;

  const pushPopup = useCallback(
    (text: string, xPct: number, yPct: number, tone: FloatingScorePopupItem['tone'] = 'amber') => {
      const id = popupIdRef.current++;
      setPopups((prev) => [...prev.slice(-5), { id, text, xPct, yPct, tone }]);
      window.setTimeout(() => {
        setPopups((prev) => prev.filter((p) => p.id !== id));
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
    if (!runningRef.current) return;
    setPaused((prev) => {
      const next = !prev;
      pausedRef.current = next;
      return next;
    });
  }, []);

  const zapPacketDirectly = useCallback(
    (packetId: number) => {
      if (pausedRef.current) return;
      const target = packetsRef.current.find((p) => p.id === packetId);
      if (!target) return;
      if (target.kind === 'malware') {
        packetsRef.current = packetsRef.current.filter((p) => p.id !== packetId);
        setPackets([...packetsRef.current]);
        const nextStreak = streakRef.current + 1;
        const gain = 40 + Math.min(nextStreak, 6) * 5;
        streakRef.current = nextStreak;
        scoreRef.current += gain;
        blockedRef.current += 1;
        setStreak(nextStreak);
        setScore(scoreRef.current);
        setBlockedMalware(blockedRef.current);
        setVfxBurst((b) => b + 1);
        pushPopup(`+${gain} ZAPPED!`, target.x, LANE_Y[target.routed ? target.targetPort : target.sourceLane], 'emerald');
        setStatusNote(`Malware zapped! +${gain} pts (Combo ×${nextStreak})`);
        magicSoundFx.playMalwareZap();
      } else {
        setStatusNote('Careful! Only zap red Malware — guide valid packets to their matching port!');
        magicSoundFx.playGentleMiss();
      }
    },
    [pushPopup]
  );

  const startOrRestart = useCallback(() => {
    magicSoundFx.playWaveClear();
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
    pausedRef.current = false;

    setPackets([]);
    setPopups([]);
    setScore(0);
    setStreak(0);
    setShields(4);
    setWave(1);
    setDelivered(0);
    setBlockedMalware(0);
    setActivePort(0);
    setFirewallArmed(false);
    setPaused(false);
    setGameOver(false);
    setHitFlash(false);
    setRunning(true);
    runningRef.current = true;
    setStatusNote('Wave 1 Active! Switch the router to match incoming packets.');
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!runningRef.current) return;
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        e.preventDefault();
        togglePause();
        return;
      }
      if (pausedRef.current) return;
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
        selectPort((((activePortRef.current + 2) % 3) as LaneIdx));
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        selectPort((((activePortRef.current + 1) % 3) as LaneIdx));
      } else if (e.code === 'Space') {
        e.preventDefault();
        toggleFirewall();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectPort, toggleFirewall, togglePause]);

  useEffect(() => {
    if (!running || gameOver || paused) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (!running || gameOver) runningRef.current = false;
      return;
    }
    runningRef.current = true;
    lastTimeRef.current = performance.now();

    const tick = (now: number) => {
      if (!runningRef.current || pausedRef.current) return;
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
          x: 5,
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
              const pts = 45 + Math.min(nextStreak, 6) * 5;
              streakRef.current = nextStreak;
              scoreRef.current += pts;
              blockedRef.current += 1;
              setStreak(nextStreak);
              setScore(scoreRef.current);
              setBlockedMalware(blockedRef.current);
              setVfxBurst((b) => b + 1);
              pushPopup(`+${pts} BLOCKED!`, JUNCTION_X, LANE_Y[p.sourceLane], 'emerald');
              setStatusNote(`Firewall Trap blocked Malware! Combo ×${nextStreak}`);
              magicSoundFx.playMalwareZap();
              continue;
            } else {
              streakRef.current = 0;
              shieldsRef.current = Math.max(0, shieldsRef.current - 1);
              setStreak(0);
              setShields(shieldsRef.current);
              didHit = true;
              pushPopup('-1 SHIELD', JUNCTION_X, LANE_Y[p.sourceLane], 'rose');
              setStatusNote('Oops! Firewall Trap burned a safe packet — switch it OFF for valid traffic.');
              magicSoundFx.playShieldHit();
              continue;
            }
          }
          p.targetPort = activePortRef.current;
        }

        if (p.x >= PORT_X) {
          if (p.kind === 'malware') {
            streakRef.current = 0;
            shieldsRef.current = Math.max(0, shieldsRef.current - 1);
            setStreak(0);
            setShields(shieldsRef.current);
            didHit = true;
            pushPopup('BREACH!', PORT_X - 4, LANE_Y[p.targetPort], 'rose');
            setStatusNote('Malware breached the Server! Tap red Malware or arm the Firewall Trap!');
            magicSoundFx.playShieldHit();
          } else {
            const expectedPort = KIND_TO_PORT[p.kind];
            if (p.targetPort === expectedPort) {
              const nextStreak = streakRef.current + 1;
              const pts = 25 + Math.min(nextStreak, 6) * 5;
              streakRef.current = nextStreak;
              scoreRef.current += pts;
              deliveredRef.current += 1;
              setStreak(nextStreak);
              setScore(scoreRef.current);
              setDelivered(deliveredRef.current);
              setVfxBurst((b) => b + 1);
              pushPopup(
                nextStreak >= 3 ? `+${pts} ×${nextStreak}` : `+${pts}`,
                PORT_X - 6,
                LANE_Y[p.targetPort],
                nextStreak >= 3 ? 'amber' : 'sky'
              );
              if (nextStreak >= 3) magicSoundFx.playComboRise(nextStreak);
              else magicSoundFx.playPacketRoute();
              setStatusNote(`Routed ${PORT_META[p.kind].short} packet cleanly! +${pts} pts`);
            } else {
              streakRef.current = 0;
              shieldsRef.current = Math.max(0, shieldsRef.current - 1);
              setStreak(0);
              setShields(shieldsRef.current);
              didHit = true;
              pushPopup('MISROUTED', PORT_X - 6, LANE_Y[p.targetPort], 'rose');
              setStatusNote(`Wrong port! ${PORT_META[p.kind].short} needed ${PORT_META[p.kind].label}.`);
              magicSoundFx.playShieldHit();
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
        pushPopup(`WAVE ${nextWave}!`, 50, 18, 'amber');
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
        const finalBonusScore = scoreRef.current + shieldsRef.current * 25;
        setPackets([]);
        setRunning(false);
        setGameOver(true);
        runningRef.current = false;
        saveScore(finalBonusScore, true);
        setScore(finalBonusScore);
        setStatusNote('Network Secured! All 3 waves routed with zero meltdown.');
        return;
      }

      packetsRef.current = survivors;
      setPackets(survivors);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [running, gameOver, paused, isUpperKs2, saveScore, pushPopup]);

  const totalCleared = delivered + blockedMalware;

  return (
    <div className="flex flex-col gap-2.5 flex-1 relative" data-custom-sfx="true">
      <CelebrationBurst triggerKey={confettiKey} />

      {/* Compact Single-Row Control & Non-Interactive Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-400/30 bg-[#0B1426] px-3 py-2 text-white">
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
            { label: 'Wave', value: `${wave}/${MAX_WAVES}`, accent: 'blue' },
            {
              label: 'Shields',
              value: (
                <span className="inline-flex items-center gap-0.5">
                  {Array.from({ length: 4 }).map((_, i) => (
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
            { label: 'Goal', value: `${totalCleared}/28`, accent: 'neutral', hideOnMobile: true },
          ]}
        />
      </div>

      {/* Full-Viewport Animated Fibre-Optic Switchboard Arena */}
      <section
        className={`relative flex-1 flex flex-col gap-2.5 overflow-hidden rounded-2xl border-2 bg-[#070E1F] p-3 sm:p-4 text-white shadow-2xl transition-colors ${
          hitFlash ? 'border-rose-500' : 'border-sky-400/45'
        }`}
      >
        <CinematicVfxCanvas
          mode="crack"
          burstNonce={vfxBurst}
          colors={['#38BDF8', '#34D399', '#FB7185', '#FACC15']}
          className="pointer-events-none absolute inset-0 z-20"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-400/25 bg-slate-950/75 px-3 py-1.5 text-xs font-semibold">
          <span className="text-sky-100 flex items-center gap-2 min-w-0">
            <Network className="h-4 w-4 text-sky-300 shrink-0" />
            <span className="truncate">{statusNote}</span>
          </span>
          <span className="font-mono text-xs text-slate-300 tabular-nums shrink-0">
            Routed: {delivered} · Blocked: {blockedMalware}
          </span>
        </div>

        {/* Interactive SVG Fibre-Optic Stage */}
        <div className="relative flex-1 min-h-[340px] sm:min-h-[400px] lg:min-h-[460px] w-full overflow-hidden rounded-2xl border border-sky-400/35 bg-[radial-gradient(circle_at_24%_22%,rgba(37,84,212,0.3),transparent_55%),radial-gradient(circle_at_76%_80%,rgba(15,139,109,0.24),transparent_55%),#030816] select-none">
          <FloatingScorePopups items={popups} />

          {/* Animated Fibre-Optic Conduit Layer */}
          <svg
            viewBox="0 0 1000 400"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            {/* Subtle network grid */}
            <defs>
              <pattern id="pdGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(56,189,248,0.08)" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="1000" height="400" fill="url(#pdGrid)" />

            {LANE_Y.map((yPct, lane) => {
              const y = yPct * 4;
              const isSelectedPort = !firewallArmed && activePort === lane;
              const portKey = lane === 0 ? 'web' : lane === 1 ? 'media' : 'code';
              const meta = PORT_META[portKey];
              return (
                <g key={lane}>
                  {/* Incoming track left -> junction */}
                  <line x1="0" y1={y} x2="520" y2={y} stroke="rgba(100,116,139,0.45)" strokeWidth="12" />
                  <line
                    x1="0"
                    y1={y}
                    x2="520"
                    y2={y}
                    stroke="#38BDF8"
                    strokeOpacity="0.45"
                    strokeWidth="2.5"
                    strokeDasharray="16 24"
                    className={running && !paused ? 'arcade-fibre-flow' : ''}
                  />
                  {/* Outgoing track junction -> server */}
                  <line
                    x1="520"
                    y1={y}
                    x2="870"
                    y2={y}
                    stroke={isSelectedPort ? meta.color : 'rgba(71,85,105,0.4)'}
                    strokeWidth={isSelectedPort ? '12' : '8'}
                    strokeOpacity={isSelectedPort ? '0.42' : '1'}
                  />
                  {isSelectedPort && (
                    <line
                      x1="520"
                      y1={y}
                      x2="870"
                      y2={y}
                      stroke={meta.color}
                      strokeWidth="3.5"
                      strokeDasharray="18 22"
                      className={running && !paused ? 'arcade-fibre-flow' : ''}
                    />
                  )}
                </g>
              );
            })}
          </svg>

          {/* Source Ingress Nodes (Left Edge) */}
          {LANE_Y.map((yPct, lane) => (
            <div
              key={`src-${lane}`}
              style={{ top: `${yPct}%` }}
              className="pointer-events-none absolute left-2 -translate-y-1/2 hidden sm:flex flex-col items-center gap-0.5 rounded-lg border border-slate-700/80 bg-slate-900/90 px-2 py-1.5"
            >
              <span className="h-2 w-2 rounded-full bg-sky-400 shadow-[0_0_8px_#38BDF8]" />
              <span className="font-mono text-xs font-bold text-slate-300">IN {lane + 1}</span>
            </div>
          ))}

          {/* Right-Side Destination Server Racks */}
          {LANE_Y.map((yPct, lane) => {
            const isSelectedPort = !firewallArmed && activePort === lane;
            const portKey = lane === 0 ? 'web' : lane === 1 ? 'media' : 'code';
            const meta = PORT_META[portKey];
            return (
              <button
                key={`port-${lane}`}
                type="button"
                onClick={() => selectPort(lane as LaneIdx)}
                style={{ top: `${yPct}%` }}
                className={`absolute right-2 sm:right-3 -translate-y-1/2 flex h-18 sm:h-20 w-20 sm:w-28 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-1.5 text-center transition-all ${
                  isSelectedPort
                    ? `${meta.border} ${meta.bg} ${meta.glow} scale-105 text-white`
                    : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-slate-400'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: meta.color, boxShadow: isSelectedPort ? `0 0 10px ${meta.color}` : 'none' }}
                  />
                  <span className="font-mono text-xs font-bold text-slate-200">KEY {lane + 1}</span>
                </div>
                <span className="font-display text-xs sm:text-sm font-black leading-tight">
                  {meta.short}
                </span>
              </button>
            );
          })}

          {/* Sculpted Central Quantum Router Core */}
          <div
            style={{ left: `${JUNCTION_X}%` }}
            className={`absolute inset-y-4 -translate-x-1/2 w-14 sm:w-16 rounded-2xl border-2 flex flex-col items-center justify-center z-10 transition-all ${
              firewallArmed
                ? 'border-rose-400 bg-gradient-to-b from-rose-900/80 via-[#9F1239]/70 to-rose-950/90 shadow-[0_0_32px_rgba(244,63,94,0.65)]'
                : 'border-amber-300/80 bg-gradient-to-b from-slate-800/95 via-[#0F1F44]/95 to-slate-900/95 shadow-[0_0_24px_rgba(250,204,21,0.28)]'
            }`}
          >
            <button
              type="button"
              onClick={toggleFirewall}
              className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-1 text-center"
              title="Toggle Firewall Trap (Spacebar)"
            >
              <div
                className={`relative flex h-10 w-10 items-center justify-center rounded-full border-2 ${
                  firewallArmed ? 'border-rose-300 bg-rose-500/30' : 'border-amber-300/70 bg-amber-400/15'
                }`}
              >
                <ShieldAlert
                  className={`h-5 w-5 ${firewallArmed ? 'text-rose-200 animate-pulse' : 'text-amber-300'}`}
                />
              </div>
              <span className="font-mono text-xs font-black uppercase tracking-wider leading-tight text-white">
                {firewallArmed ? 'TRAP ON' : 'ROUTER'}
              </span>
              <span className="font-mono text-xs text-slate-300">[SPACE]</span>
            </button>
          </div>

          {/* Live Moving Data Packets & Spiky Malware Sprites */}
          {packets.map((p) => {
            const drawLane = p.routed ? p.targetPort : p.sourceLane;
            const topPct = LANE_Y[drawLane];
            const isMalware = p.kind === 'malware';
            const meta = p.kind === 'malware' ? null : PORT_META[p.kind];
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => zapPacketDirectly(p.id)}
                style={{ left: `${p.x}%`, top: `${topPct}%` }}
                className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 flex h-11 sm:h-12 items-center justify-center gap-1.5 rounded-xl border-2 px-2 font-mono text-xs font-black transition-transform active:scale-90 ${
                  isMalware
                    ? 'border-rose-300 bg-gradient-to-br from-red-600 to-rose-950 text-white shadow-[0_0_20px_rgba(244,63,94,0.85)] cursor-crosshair animate-pulse'
                    : `${meta!.border} bg-[#0A1328]/95 text-white ${meta!.glow}`
                }`}
                title={isMalware ? 'Tap to Zap Malware!' : `${meta!.short} Packet — Route to ${meta!.label}`}
              >
                <PacketSpriteSvg kind={p.kind} />
                <span className="hidden sm:inline">{isMalware ? 'VIRUS' : meta!.short}</span>
              </button>
            );
          })}

          {!running && !gameOver && (
            <GameOverlayCard
              badge="Networks & Packet Routing"
              title="Packet Dash · Router Switchboard"
              icon={<Network className="h-6 w-6 text-sky-300" />}
              accent="blue"
              description="Switch the live router (Keys 1, 2, 3 or tap ports) to guide every packet to its matching server. Tap red VIRUS sprites or press Space to arm the Firewall Trap!"
              primaryLabel="Start Routing"
              primaryIcon={<Play className="h-4 w-4" />}
              onPrimary={startOrRestart}
              secondaryLabel="Back to Games"
              onSecondary={onBack}
            />
          )}

          {paused && !gameOver && (
            <GameOverlayCard
              badge="Game Paused"
              title="Routing Paused"
              icon={<Pause className="h-6 w-6 text-amber-300" />}
              accent="amber"
              stats={[
                { label: 'Score', value: score, accent: 'emerald' },
                { label: 'Wave', value: `${wave}/${MAX_WAVES}`, accent: 'blue' },
              ]}
              description="Press P, Escape, or tap Resume whenever you are ready to continue."
              primaryLabel="Resume"
              primaryIcon={<Play className="h-4 w-4" />}
              onPrimary={togglePause}
              secondaryLabel="Restart"
              onSecondary={startOrRestart}
            />
          )}

          {gameOver && (
            <GameOverlayCard
              badge={isNewRecord ? 'New Personal Best!' : shields > 0 ? 'Network Secured!' : 'Server Overloaded'}
              title={`Final Score: ${score} pts`}
              icon={<Trophy className="h-6 w-6 text-amber-300" />}
              accent={shields > 0 ? 'emerald' : 'rose'}
              stats={[
                { label: 'Routed', value: delivered, accent: 'sky' === 'sky' ? 'blue' : 'blue' },
                { label: 'Blocked', value: blockedMalware, accent: 'emerald' },
                { label: 'Best', value: liveBest, accent: 'amber' },
              ]}
              description="Great network engineering! Your best score is saved to your Computing profile."
              primaryLabel="Play Again"
              primaryIcon={<RotateCcw className="h-4 w-4" />}
              onPrimary={startOrRestart}
              secondaryLabel="Back to Games"
              onSecondary={onBack}
            />
          )}
        </div>

        {/* Uniform 44px Touch Switch Deck */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(['web', 'media', 'code'] as const).map((k, idx) => {
            const meta = PORT_META[k];
            const active = !firewallArmed && activePort === idx;
            return (
              <button
                key={k}
                type="button"
                onClick={() => selectPort(idx as LaneIdx)}
                className={`min-h-[44px] inline-flex items-center justify-center rounded-xl border-2 px-3 text-xs font-extrabold transition-all whitespace-nowrap ${
                  active
                    ? `${meta.border} ${meta.bg} text-white`
                    : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
                }`}
              >
                {idx + 1}. {meta.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={toggleFirewall}
            className={`min-h-[44px] inline-flex items-center justify-center rounded-xl border-2 px-3 text-xs font-extrabold transition-all whitespace-nowrap ${
              firewallArmed
                ? 'border-rose-400 bg-rose-600/35 text-white shadow-[0_0_16px_rgba(244,63,94,0.45)]'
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
