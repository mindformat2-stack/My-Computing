import {
  ArrowLeft,
  Flame,
  Heart,
  Network,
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

type PacketKind = 'web' | 'media' | 'code' | 'malware';
type LaneIdx = 0 | 1 | 2;

interface LivePacket {
  id: number;
  kind: PacketKind;
  x: number; // 0..100 (% across arena)
  sourceLane: LaneIdx;
  targetPort: LaneIdx; // final routed lane after junction switch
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
    bg: 'bg-[#E04E32]/30',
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

export function PacketDashGame({
  student,
  bestScore = 0,
  mainTotalScore = 0,
  onBack,
}: PacketDashGameProps) {
  const isUpperKs2 = student.yearGroup === 'Year 5' || student.yearGroup === 'Year 6';
  const [running, setRunning] = useState(false);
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
  const [statusNote, setStatusNote] = useState(
    'Tap a destination port (or press 1, 2, 3) to steer packets — press Space / Firewall Trap to zap red Malware!'
  );
  const [vfxBurst, setVfxBurst] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);
  const [hitFlash, setHitFlash] = useState(false);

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
  const spawnTimerRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);

  const liveBest = Math.max(bestScore, score);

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

  const zapPacketDirectly = useCallback((packetId: number) => {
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
      setStatusNote(`Malware zapped! +${gain} pts (Combo ×${nextStreak})`);
      magicSoundFx.playMalwareZap();
    } else {
      setStatusNote('Careful! Only zap red Malware — guide valid packets to their matching port!');
      magicSoundFx.playGentleMiss();
    }
  }, []);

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

    setPackets([]);
    setScore(0);
    setStreak(0);
    setShields(4);
    setWave(1);
    setDelivered(0);
    setBlockedMalware(0);
    setActivePort(0);
    setFirewallArmed(false);
    setGameOver(false);
    setHitFlash(false);
    setRunning(true);
    runningRef.current = true;
    setStatusNote('Wave 1 Active! Switch the router to match incoming packets.');
  }, []);

  // Keyboard shortcuts for fast desktop/laptop arcade play
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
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
  }, [selectPort, toggleFirewall]);

  // Real-time 60fps requestAnimationFrame loop
  useEffect(() => {
    if (!running || gameOver) {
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

        // Pass through central Router Switchboard junction
        if (!p.routed && prevX < JUNCTION_X && p.x >= JUNCTION_X) {
          p.routed = true;
          if (firewallArmedRef.current) {
            if (p.kind === 'malware') {
              const nextStreak = streakRef.current + 1;
              streakRef.current = nextStreak;
              scoreRef.current += 45 + Math.min(nextStreak, 6) * 5;
              blockedRef.current += 1;
              setStreak(nextStreak);
              setScore(scoreRef.current);
              setBlockedMalware(blockedRef.current);
              setVfxBurst((b) => b + 1);
              setStatusNote(`Firewall Trap blocked Malware! Combo ×${nextStreak}`);
              magicSoundFx.playMalwareZap();
              continue; // destroyed cleanly
            } else {
              // Accidentally incinerated a valid packet
              streakRef.current = 0;
              shieldsRef.current = Math.max(0, shieldsRef.current - 1);
              setStreak(0);
              setShields(shieldsRef.current);
              didHit = true;
              setStatusNote('Oops! Firewall Trap burned a safe packet — switch it OFF for valid traffic.');
              magicSoundFx.playShieldHit();
              continue;
            }
          }
          p.targetPort = activePortRef.current;
        }

        // Arrives at right-side Destination Server Port
        if (p.x >= PORT_X) {
          if (p.kind === 'malware') {
            streakRef.current = 0;
            shieldsRef.current = Math.max(0, shieldsRef.current - 1);
            setStreak(0);
            setShields(shieldsRef.current);
            didHit = true;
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
              if (nextStreak >= 3) magicSoundFx.playComboRise(nextStreak);
              else magicSoundFx.playPacketRoute();
              setStatusNote(
                `Routed ${PORT_META[p.kind].short} packet cleanly! +${pts} pts`
              );
            } else {
              streakRef.current = 0;
              shieldsRef.current = Math.max(0, shieldsRef.current - 1);
              setStreak(0);
              setShields(shieldsRef.current);
              didHit = true;
              setStatusNote(
                `Wrong port! ${PORT_META[p.kind].short} needed ${PORT_META[p.kind].label}.`
              );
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

      // Progressive wave transitions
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
        saveScore(scoreRef.current + shieldsRef.current * 25, true);
        setScore(scoreRef.current + shieldsRef.current * 25);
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
  }, [running, gameOver, isUpperKs2, saveScore]);

  return (
    <div className="space-y-4 relative" data-custom-sfx="true">
      <CelebrationBurst triggerKey={confettiKey} />

      {/* Top Cyber Network HUD */}
      <section className="house-card-blue relative overflow-hidden bg-slate-950 text-white">
        <div className="relative z-10 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="aaa-bevel-btn aaa-btn-blue px-3 py-2 text-xs shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Arcade</span>
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg border border-blue-300/60 bg-[#EEF3FF]0/20 px-2 py-0.5 text-[10px] font-extrabold text-blue-100">
                  Wave {wave} / {MAX_WAVES}
                </span>
                <span className="text-[11px] font-bold text-amber-200">
                  Networks &amp; Packet Routing
                </span>
              </div>
              <h2 className="font-display text-lg sm:text-xl font-black text-white truncate">
                Packet Dash · Router Switchboard
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-extrabold tabular-nums">
            <span className="inline-flex items-center gap-1 rounded-xl border border-red-400/60 bg-slate-900/90 px-2.5 py-1.5">
              {Array.from({ length: 4 }).map((_, i) => (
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

      {/* Live Fibre-Optic Switchboard Arena */}
      <section
        className={`relative overflow-hidden rounded-2xl border-2 bg-slate-950 p-4 sm:p-5 text-white shadow-2xl space-y-4 transition-colors ${
          hitFlash ? 'border-red-500' : 'border-blue-400/50'
        }`}
      >
        <CinematicVfxCanvas
          mode="crack"
          burstNonce={vfxBurst}
          colors={['#38BDF8', '#34D399', '#FB7185', '#FACC15']}
          className="pointer-events-none absolute inset-0 z-20"
        />

        {/* Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-500/30 bg-slate-900/85 px-3.5 py-2 text-xs font-bold">
          <span className="text-blue-100 flex items-center gap-2">
            <Network className="h-4 w-4 text-blue-300 shrink-0" />
            {statusNote}
          </span>
          <span className="font-mono text-[11px] text-slate-300 tabular-nums">
            Routed: {delivered} · Zapped: {blockedMalware} / 28 Goal
          </span>
        </div>

        {/* Interactive Switchboard Canvas */}
        <div className="relative h-72 sm:h-80 w-full overflow-hidden rounded-2xl border border-blue-400/35 bg-[radial-gradient(circle_at_30%_20%,rgba(37,84,212,0.28),transparent_55%),radial-gradient(circle_at_75%_80%,rgba(15,139,109,0.25),transparent_55%),#020617] select-none">
          {/* 3 Fibre-Optic Tracks */}
          {[0, 1, 2].map((lane) => {
            const topPct = lane === 0 ? 22 : lane === 1 ? 50 : 78;
            const isSelectedPort = !firewallArmed && activePort === lane;
            const portKey = lane === 0 ? 'web' : lane === 1 ? 'media' : 'code';
            const meta = PORT_META[portKey];
            return (
              <div key={lane}>
                {/* Incoming track left -> junction */}
                <div
                  style={{ top: `${topPct}%`, width: `${JUNCTION_X}%` }}
                  className="pointer-events-none absolute left-0 -translate-y-1/2 h-1.5 bg-slate-700/80"
                />
                {/* Outgoing port track junction -> port */}
                <div
                  style={{
                    top: `${topPct}%`,
                    left: `${JUNCTION_X}%`,
                    width: `${PORT_X - JUNCTION_X}%`,
                    backgroundColor: isSelectedPort ? meta.color : 'rgba(71,85,105,0.55)',
                    boxShadow: isSelectedPort ? `0 0 18px ${meta.color}` : 'none',
                  }}
                  className="pointer-events-none absolute -translate-y-1/2 h-2 rounded-full transition-all duration-150"
                />

                {/* Tappable Destination Server Port */}
                <button
                  type="button"
                  onClick={() => selectPort(lane as LaneIdx)}
                  style={{ top: `${topPct}%` }}
                  className={`absolute right-2 sm:right-3 -translate-y-1/2 flex h-16 w-20 sm:w-28 flex-col items-center justify-center rounded-2xl border-2 px-1.5 text-center transition-all ${
                    isSelectedPort
                      ? `${meta.border} ${meta.bg} ${meta.glow} scale-105 text-white`
                      : 'border-slate-700 bg-slate-900/90 text-slate-300 hover:border-slate-400'
                  }`}
                >
                  <span className="font-mono text-[10px] font-black opacity-80">KEY {lane + 1}</span>
                  <span className="font-display text-xs sm:text-sm font-black leading-tight">
                    {meta.short}
                  </span>
                </button>
              </div>
            );
          })}

          {/* Central Router Switch Junction Column */}
          <div
            style={{ left: `${JUNCTION_X}%` }}
            className={`absolute inset-y-4 -translate-x-1/2 w-12 sm:w-14 rounded-2xl border-2 flex flex-col items-center justify-center gap-2 z-10 transition-all ${
              firewallArmed
                ? 'border-red-400 bg-[#E04E32]/35 shadow-[0_0_28px_rgba(244,63,94,0.6)]'
                : 'border-amber-300/70 bg-slate-900/90 shadow-[0_0_22px_rgba(250,204,21,0.3)]'
            }`}
          >
            <button
              type="button"
              onClick={toggleFirewall}
              className="flex h-full w-full flex-col items-center justify-center px-1 text-center"
              title="Toggle Firewall Trap (Spacebar)"
            >
              <ShieldAlert
                className={`h-5 w-5 ${firewallArmed ? 'text-red-200 animate-pulse' : 'text-amber-300'}`}
              />
              <span className="mt-1 font-mono text-[8.5px] font-black uppercase leading-tight text-white">
                {firewallArmed ? 'TRAP ON' : 'ROUTER'}
              </span>
            </button>
          </div>

          {/* Live Moving Data Packets */}
          {packets.map((p) => {
            const drawLane = p.routed ? p.targetPort : p.sourceLane;
            const topPct = drawLane === 0 ? 22 : drawLane === 1 ? 50 : 78;
            const isMalware = p.kind === 'malware';
            const meta = p.kind === 'malware' ? null : PORT_META[p.kind];
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => zapPacketDirectly(p.id)}
                style={{
                  left: `${p.x}%`,
                  top: `${topPct}%`,
                }}
                className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 flex h-11 sm:h-12 min-w-[54px] items-center justify-center gap-1 rounded-xl border-2 px-2 font-mono text-[10px] font-black transition-transform active:scale-90 ${
                  isMalware
                    ? 'border-red-300 bg-gradient-to-br from-[#E04E32] to-red-900 text-white shadow-[0_0_18px_rgba(244,63,94,0.85)] cursor-crosshair animate-pulse'
                    : `${meta!.border} bg-slate-900/95 text-white ${meta!.glow}`
                }`}
                title={isMalware ? 'Tap to Zap Malware!' : `${meta!.short} Packet — Route to ${meta!.label}`}
              >
                {isMalware ? <ShieldAlert className="h-3.5 w-3.5" /> : <Zap className="h-3.5 w-3.5" style={{ color: meta!.color }} />}
                <span>{isMalware ? 'VIRUS' : meta!.short}</span>
              </button>
            );
          })}

          {/* Idle / Game Over Overlay */}
          {(!running || gameOver) && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
              <div className="max-w-md rounded-2xl border-2 border-blue-400/60 bg-slate-900/95 p-5 sm:p-6 text-center space-y-3 shadow-2xl">
                <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-amber-300">
                  {gameOver ? (shields > 0 ? 'Network Secured!' : 'Server Overloaded') : 'Ready to Route'}
                </p>
                <h3 className="font-display text-2xl font-black text-white">
                  {gameOver ? `Score: ${score} pts` : 'Packet Dash Arcade'}
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {gameOver
                    ? `Routed ${delivered} valid packets and blocked ${blockedMalware} malware threats. Best score (${liveBest}) saved!`
                    : 'Switch the live router (Keys 1, 2, 3 or tap ports) to guide every packet home. Tap red VIRUS packets or press Space to arm the Firewall Trap!'}
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={startOrRestart}
                    className="aaa-bevel-btn aaa-btn-green px-6 py-2.5 text-sm"
                  >
                    {gameOver ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    <span>{gameOver ? 'Play Again' : 'Start Routing'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onBack}
                    className="rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-white/20"
                  >
                    Back to Arcade
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Big Touch-Friendly Bottom Switch Deck (Great for iPads!) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(['web', 'media', 'code'] as const).map((k, idx) => {
            const meta = PORT_META[k];
            const active = !firewallArmed && activePort === idx;
            return (
              <button
                key={k}
                type="button"
                onClick={() => selectPort(idx as LaneIdx)}
                className={`min-h-[46px] rounded-xl border-2 px-3 py-2 text-xs font-extrabold transition-all ${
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
            className={`min-h-[46px] rounded-xl border-2 px-3 py-2 text-xs font-extrabold transition-all ${
              firewallArmed
                ? 'border-red-400 bg-[#E04E32]/40 text-white shadow-[0_0_16px_rgba(244,63,94,0.5)]'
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
