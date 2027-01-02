import {
  CheckCircle2,
  Cpu,
  Database,
  Lightbulb,
  Network,
  Palette,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SkipForward,
  Sparkles,
  Wifi,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Lesson, Unit } from '../../types/afl';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { recordPupilAutoSaveEvent } from '../../utils/pupilAutoSaveState';
import { resolveUnitStrandKey } from '../../utils/unitPresentationTheme';
import {
  CINEMATIC_SIM_BACKDROPS,
  resolveCinematicBackdropForLesson,
  type CinematicBackdropSpec,
} from '../../utils/cinematicSimBackdrop';

/** Shared full-bleed photorealistic real-world cinematic backdrop for every simulation stage. */
function CinemaStageShell({
  backdrop,
  children,
  className = '',
}: {
  backdrop: CinematicBackdropSpec;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-blue-400/40 dark:border-blue-500/40 bg-slate-950 text-white shadow-lg ring-1 ring-amber-400/15 ${className}`}
    >
      <img
        src={backdrop.src}
        alt={backdrop.alt}
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        style={{
          objectPosition: backdrop.objectPosition,
          transform: `scale(${backdrop.baseScale})`,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-slate-950/80 via-blue-950/60 to-slate-950/88"
      />
      <div className="relative z-10 p-4 flex flex-col justify-between gap-3 h-full">
        {children}
      </div>
    </div>
  );
}

/** Compact Ultra-HD Cinematic Sci-Fi Studio Hero Banner for each flagship simulator. */
function SciFiLabHeroBanner({
  src,
  alt,
  title,
  subtitle,
  badge = 'LIVE SCI-FI LAB',
}: {
  src: string;
  alt: string;
  title: string;
  subtitle: string;
  badge?: string;
}) {
  return (
    <div className="relative h-28 sm:h-36 w-full overflow-hidden rounded-2xl border border-blue-400/40 dark:border-blue-500/40 bg-slate-950 shadow-md ring-1 ring-amber-400/20">
      <img
        src={src}
        alt={alt}
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/92 via-blue-950/75 to-slate-950/40"
      />
      <div className="relative z-10 flex h-full flex-col justify-end p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold tracking-wide text-slate-950 shadow-sm">
            <Sparkles className="h-3.5 w-3.5" />
            {badge}
          </span>
        </div>
        <h4 className="mt-1.5 font-display text-sm sm:text-base font-extrabold text-white drop-shadow-xs">
          {title}
        </h4>
        <p className="text-xs font-medium text-blue-100 line-clamp-1">
          {subtitle}
        </p>
      </div>
    </div>
  );
}

export type FlagshipSimulationId =
  | 'packet-router'
  | 'code-trace'
  | 'sensor-branching'
  | 'pixel-phishing';

export interface SimulationProgressSnapshot {
  simId: FlagshipSimulationId;
  actionsCount: number;
  summary: string;
  updatedAt: string;
}

interface FlagshipRealWorldSimulationLabProps {
  unit: Unit;
  lesson?: Lesson | null;
  studentCode?: string;
  initialSimId?: FlagshipSimulationId;
  allowLabSwitcher?: boolean;
  onSimulationProgress?: (snapshot: SimulationProgressSnapshot) => void;
}

interface SimulationTabMeta {
  id: FlagshipSimulationId;
  shortTitle: string;
  fullTitle: string;
  strandTag: string;
  hints: readonly [string, string, string];
}

const SIMULATION_TABS: readonly SimulationTabMeta[] = [
  {
    id: 'packet-router',
    shortTitle: 'Packet Router',
    fullTitle: 'Packet Routing & Wi-Fi Simulator',
    strandTag: 'Networks & Internet · Y3–Y6',
    hints: [
      'Visual Clue: Watch the three numbered cubes (1/3, 2/3, 3/3) cross the router towards the server.',
      'Guided Question: What happens to delivery speed when you raise Packet Loss above 20%?',
      'Worked Strategy: Try Wi-Fi first, then switch to Fibre-Optic Direct and compare how quickly dropped packets retransmit.',
    ],
  },
  {
    id: 'code-trace',
    shortTitle: 'Code & Variables',
    fullTitle: 'Live Step-by-Step Code & Variable Trace Lab',
    strandTag: 'Coding & Algorithms · Y3–Y6',
    hints: [
      'Visual Clue: Look at the highlighted code line while GearBot moves around the golden grid.',
      'Guided Question: Which variable box increases by 90 every time GearBot reaches a corner?',
      'Worked Strategy: Press Step Forward one click at a time and watch loopCount, stepsMoved, and headingDeg update live.',
    ],
  },
  {
    id: 'sensor-branching',
    shortTitle: 'Sensors & Data',
    fullTitle: 'Smart Classroom Sensor & Branching Database Lab',
    strandTag: 'Data & Information · Y3–Y6',
    hints: [
      'Visual Clue: Adjust Sunlight (lux), Temperature (°C), and Soil Moisture (%) and watch the glass bars rise.',
      'Guided Question: What combination of sensor values turns the circular status ring Emerald Optimal?',
      'Worked Strategy: Aim for 550–850 lux, 20–25 °C, and 45–70% moisture, then click Log Reading to record your data.',
    ],
  },
  {
    id: 'pixel-phishing',
    shortTitle: 'Pixels & E-Safety',
    fullTitle: 'Bitmap Pixel RGB Mixer & Phishing Detective',
    strandTag: 'Creating Media & E-Safety · Y3–Y6',
    hints: [
      'Visual Clue: Switch to 8×8 Pixel Grid to tap any square and mix Red, Green, and Blue light.',
      'Guided Question: In the Security Dome tab, which three keys must lock before the hexagonal shield activates?',
      'Worked Strategy: Mix high Red + Green for Warm Gold (#F59E0B), or test all 3 safety checks to deflect tricky phishing envelopes.',
    ],
  },
] as const;

export function resolveFlagshipSimulationForLesson(
  unit: Pick<Unit, 'id' | 'title' | 'strand' | 'yearGroup'>,
  lesson?: Pick<Lesson, 'title' | 'objectives'> | null
): FlagshipSimulationId {
  const combined = [
    unit.title,
    lesson?.title ?? '',
    ...(lesson?.objectives?.map((o) => o.text) ?? []),
  ].join(' ');

  if (/\b(phish|safety|privacy|password|cyber|security)\b/i.test(combined)) {
    return 'pixel-phishing';
  }

  const explicitStrand = (unit.strand ?? '').toLowerCase();
  if (explicitStrand.includes('data')) return 'sensor-branching';
  if (explicitStrand.includes('media')) return 'pixel-phishing';
  if (explicitStrand.includes('program')) return 'code-trace';
  if (explicitStrand.includes('system') || explicitStrand.includes('network')) return 'packet-router';

  const strand = resolveUnitStrandKey(unit as Unit);
  switch (strand) {
    case 'systems':
      return 'packet-router';
    case 'programming':
      return 'code-trace';
    case 'data':
      return 'sensor-branching';
    case 'media':
      return 'pixel-phishing';
    default:
      return 'packet-router';
  }
}

export function FlagshipRealWorldSimulationLab({
  unit,
  lesson,
  studentCode = 'guest',
  initialSimId,
  allowLabSwitcher = true,
  onSimulationProgress,
}: FlagshipRealWorldSimulationLabProps) {
  const defaultSimId = useMemo(
    () => initialSimId ?? resolveFlagshipSimulationForLesson(unit, lesson),
    [initialSimId, unit, lesson]
  );

  const [activeSim, setActiveSim] = useState<FlagshipSimulationId>(defaultSimId);
  const [hintStep, setHintStep] = useState<0 | 1 | 2 | 3>(0);
  const [savedLabel, setSavedLabel] = useState<string | null>(null);
  const [actionsTotal, setActionsTotal] = useState(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setActiveSim(defaultSimId);
    setHintStep(0);
  }, [defaultSimId, lesson?.id]);

  const storageKey = `mycomputing_sim_v1::${studentCode}::${lesson?.id ?? unit.id}::${activeSim}`;

  const recordProgress = useCallback(
    (summary: string) => {
      setActionsTotal((prev) => {
        const nextCount = prev + 1;
        const snapshot: SimulationProgressSnapshot = {
          simId: activeSim,
          actionsCount: nextCount,
          summary,
          updatedAt: new Date().toISOString(),
        };
        try {
          if (typeof window !== 'undefined') {
            window.localStorage.setItem(storageKey, JSON.stringify(snapshot));
          }
        } catch {
          // Ignore storage quota errors in restricted lab profiles
        }
        if (studentCode) {
          recordPupilAutoSaveEvent({
            studentCode,
            lessonId: lesson?.id ?? unit.id,
            action: 'simulation-save',
            stage: 3,
          });
        }
        setSavedLabel('Saved ✓');
        onSimulationProgress?.(snapshot);
        return nextCount;
      });
    },
    [activeSim, lesson?.id, onSimulationProgress, storageKey, studentCode, unit.id]
  );

  const currentMeta = useMemo(
    () => SIMULATION_TABS.find((t) => t.id === activeSim) ?? SIMULATION_TABS[0],
    [activeSim]
  );

  // Match every single lesson across all 24 KS2 units to its real-world cinematic sci-fi backdrop
  const lessonBackdrop = useMemo(
    () => resolveCinematicBackdropForLesson(unit, lesson),
    [unit, lesson]
  );
  const activeStageBackdrop = useMemo(() => {
    if (activeSim === defaultSimId) return lessonBackdrop;
    switch (activeSim) {
      case 'packet-router':
        return CINEMATIC_SIM_BACKDROPS['networks-packets'];
      case 'code-trace':
        return CINEMATIC_SIM_BACKDROPS['coding-loops'];
      case 'sensor-branching':
        return CINEMATIC_SIM_BACKDROPS['data-sensors'];
      case 'pixel-phishing':
        return CINEMATIC_SIM_BACKDROPS['media-pixels'];
    }
  }, [activeSim, defaultSimId, lessonBackdrop]);

  return (
    <section
      aria-label={`Interactive simulation lab: ${currentMeta.fullTitle}`}
      className="liquid-glass-card overflow-hidden border border-blue-200/80 dark:border-slate-700/80 bg-white/95 dark:bg-slate-900/95 shadow-sm"
    >
      {/* Header Bar */}
      <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-3 sm:px-5 bg-gradient-to-r from-blue-50/90 via-white to-amber-50/65 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800/90 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-md bg-blue-900 px-2 py-0.5 text-xs font-extrabold text-white">
                Real-World Sandbox
              </span>
              <span className="text-xs font-bold text-amber-800 dark:text-amber-300">
                {currentMeta.strandTag}
              </span>
            </div>
            <h3 className="mt-1 font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              {currentMeta.fullTitle}
            </h3>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {savedLabel && (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/60 px-3 py-1.5 text-xs font-extrabold text-emerald-900 dark:text-emerald-200"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>{savedLabel}</span>
                <span className="font-mono tabular-nums">({actionsTotal})</span>
              </span>
            )}
          </div>
        </div>

        {/* Symmetric 4-Lab Switcher Bar (min-h-[48px] tactile + ARIA roving arrow keys) */}
        {allowLabSwitcher && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2" role="tablist" aria-label="Choose real-world simulation">
            {SIMULATION_TABS.map((tab, tabIdx) => {
              const active = tab.id === activeSim;
              return (
                <button
                  key={tab.id}
                  id={`sim-tab-${tab.id}`}
                  ref={(el) => {
                    tabRefs.current[tabIdx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls="flagship-sim-panel"
                  tabIndex={active ? 0 : -1}
                  onClick={() => {
                    magicSoundFx.playTap();
                    setActiveSim(tab.id);
                    setHintStep(0);
                  }}
                  onKeyDown={(e) => {
                    let nextIdx: number | null = null;
                    if (e.key === 'ArrowRight') nextIdx = (tabIdx + 1) % SIMULATION_TABS.length;
                    else if (e.key === 'ArrowLeft')
                      nextIdx = (tabIdx - 1 + SIMULATION_TABS.length) % SIMULATION_TABS.length;
                    else if (e.key === 'Home') nextIdx = 0;
                    else if (e.key === 'End') nextIdx = SIMULATION_TABS.length - 1;
                    if (nextIdx !== null) {
                      e.preventDefault();
                      const nextTab = SIMULATION_TABS[nextIdx];
                      magicSoundFx.playTap();
                      setActiveSim(nextTab.id);
                      setHintStep(0);
                      tabRefs.current[nextIdx]?.focus();
                    }
                  }}
                  className={`min-h-[48px] active:border-b active:translate-y-[3px] transition-all duration-150 inline-flex items-center justify-center gap-1.5 rounded-xl border border-b-2 px-3 py-2 text-xs font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 ${
                    active
                      ? 'border-blue-950 bg-blue-900 text-white shadow-xs'
                      : 'border-slate-300 bg-white text-slate-800 hover:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                  }`}
                >
                  {tab.id === 'packet-router' && <Network className="h-4 w-4 shrink-0" />}
                  {tab.id === 'code-trace' && <Cpu className="h-4 w-4 shrink-0" />}
                  {tab.id === 'sensor-branching' && <Database className="h-4 w-4 shrink-0" />}
                  {tab.id === 'pixel-phishing' && <Palette className="h-4 w-4 shrink-0" />}
                  <span>{tab.shortTitle}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Two-Zone Sandbox Stage + Control Deck */}
      <div
        id="flagship-sim-panel"
        role="tabpanel"
        aria-labelledby={`sim-tab-${activeSim}`}
        className="p-4 sm:p-5 space-y-4"
      >
        {activeSim === 'packet-router' && (
          <PacketRoutingWifiSimulator backdrop={activeStageBackdrop} onActivity={recordProgress} />
        )}
        {activeSim === 'code-trace' && (
          <CodeVariableTraceLab backdrop={activeStageBackdrop} onActivity={recordProgress} />
        )}
        {activeSim === 'sensor-branching' && (
          <SmartSensorAndBranchingLab backdrop={activeStageBackdrop} onActivity={recordProgress} />
        )}
        {activeSim === 'pixel-phishing' && (
          <PixelRgbAndPhishingLab
            backdrop={activeStageBackdrop}
            initialSubTab={
              /\b(phish|safety|privacy|password|cyber|security)\b/i.test(
                `${unit.title} ${lesson?.title ?? ''}`
              )
                ? 'phishing'
                : 'pixels'
            }
            onActivity={recordProgress}
          />
        )}

        {/* 3-Step Progressive Hint Coach */}
        <div className="rounded-xl border border-amber-300/90 dark:border-amber-700/60 bg-amber-50/70 dark:bg-slate-800/80 p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-950 dark:text-amber-200">
              <Lightbulb className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              Need a Clue? 3-Step Progressive Hints ({hintStep}/3)
            </span>
            <button
              type="button"
              onClick={() => {
                magicSoundFx.playTap();
                setHintStep((prev) => (prev >= 3 ? 0 : ((prev + 1) as 0 | 1 | 2 | 3)));
              }}
              className="min-h-[48px] active:translate-y-[1px] transition-all duration-150 rounded-xl border border-amber-500 bg-amber-400 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300 transition-colors"
            >
              {hintStep === 0
                ? 'Reveal Hint 1'
                : hintStep < 3
                  ? `Reveal Hint ${hintStep + 1}`
                  : 'Hide Hints'}
            </button>
          </div>
          {hintStep > 0 && (
            <div className="space-y-1.5">
              {currentMeta.hints.slice(0, hintStep).map((text, idx) => (
                <p
                  key={idx}
                  className="rounded-lg bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 leading-relaxed border border-amber-200/80 dark:border-slate-700"
                >
                  {text}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
 * 1. PACKET ROUTING & WI-FI SIMULATOR (NETWORKS & INTERNET Y3–Y6)
 * ============================================================================ */

type PacketStatus = 'ready' | 'routing' | 'dropped' | 'retransmitting' | 'delivered';

interface PacketState {
  id: number;
  label: string;
  chunk: string;
  progress: number;
  status: PacketStatus;
  retries: number;
}

const SAMPLE_MESSAGES = [
  'HELLO NIS LAB!',
  'SCIENCE REPORT',
  'CODING BADGE!!',
] as const;

function PacketRoutingWifiSimulator({
  backdrop,
  onActivity,
}: {
  backdrop: CinematicBackdropSpec;
  onActivity: (summary: string) => void;
}) {
  const [messageText, setMessageText] = useState<string>(SAMPLE_MESSAGES[0]);
  const [routeMode, setRouteMode] = useState<'wifi' | 'fibre'>('wifi');
  const [bandwidthMbps, setBandwidthMbps] = useState(50);
  const [packetLossPct, setPacketLossPct] = useState(15);
  const [running, setRunning] = useState(false);
  const [statusNote, setStatusNote] = useState('Choose your settings and press Send Message to split it into 3 packets.');

  const makeInitialPackets = useCallback((msg: string): PacketState[] => {
    const clean = msg.trim() || 'HELLO LAB!';
    const len = Math.max(1, Math.ceil(clean.length / 3));
    return [0, 1, 2].map((i) => ({
      id: i + 1,
      label: `${i + 1}/3`,
      chunk: clean.slice(i * len, (i + 1) * len) || '·',
      progress: 0,
      status: 'ready',
      retries: 0,
    }));
  }, []);

  const [packets, setPackets] = useState<PacketState[]>(() => makeInitialPackets(SAMPLE_MESSAGES[0]));
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, []);

  const handleReset = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRunning(false);
    setPackets(makeInitialPackets(messageText));
    setStatusNote('Reset complete. Ready to transmit 3 fresh numbered packets.');
  }, [makeInitialPackets, messageText]);

  const handleSend = useCallback(() => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    const fresh = makeInitialPackets(messageText).map((p) => ({
      ...p,
      status: 'routing' as PacketStatus,
    }));
    setPackets(fresh);
    setRunning(true);
    setStatusNote(
      `Splitting "${messageText}" into packets 1/3, 2/3, 3/3 via ${routeMode === 'fibre' ? 'Fibre-Optic Direct' : 'School Wi-Fi Router'}…`
    );
    magicSoundFx.playPacketPulse();

    const stepSpeed = (routeMode === 'fibre' ? 12 : 8) + Math.round(bandwidthMbps / 14);
    const effectiveLoss = routeMode === 'fibre' ? Math.max(0, packetLossPct - 12) : packetLossPct;
    let tickCount = 0;

    timerRef.current = window.setInterval(() => {
      tickCount += 1;
      setPackets((prev) => {
        let anyDropped = false;
        const next = prev.map((pkt, idx) => {
          if (pkt.status === 'delivered') return pkt;
          // Stagger packet departures slightly
          if (tickCount <= idx * 2) return pkt;

          if (pkt.status === 'dropped') {
            return { ...pkt, status: 'retransmitting' as PacketStatus, progress: 12 };
          }

          const nextProg = Math.min(100, pkt.progress + stepSpeed);
          // Simulate deterministic-feeling packet loss near router midpoint
          const shouldDrop =
            pkt.progress < 52 &&
            nextProg >= 52 &&
            pkt.retries === 0 &&
            effectiveLoss > 0 &&
            ((idx * 37 + tickCount * 19) % 100) < effectiveLoss;

          if (shouldDrop) {
            anyDropped = true;
            return {
              ...pkt,
              progress: 50,
              status: 'dropped' as PacketStatus,
              retries: pkt.retries + 1,
            };
          }

          if (nextProg >= 100) {
            return { ...pkt, progress: 100, status: 'delivered' as PacketStatus };
          }
          const nextStatus: PacketStatus =
            pkt.status === 'retransmitting' ? 'retransmitting' : 'routing';
          return { ...pkt, progress: nextProg, status: nextStatus };
        });

        if (anyDropped) {
          setStatusNote('Packet drop detected at the router! TCP automatically retransmits the missing packet.');
        }

        const allDone = next.every((p) => p.status === 'delivered');
        if (allDone) {
          if (timerRef.current !== null) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
          }
          setRunning(false);
          magicSoundFx.playSuccess();
          const retries = next.reduce((acc, p) => acc + p.retries, 0);
          const summary = `Delivered "${messageText}" over ${routeMode.toUpperCase()} (${bandwidthMbps} Mbps, ${retries} retransmission${retries === 1 ? '' : 's'})`;
          setStatusNote(`All 3 packets reassembled in order: "${messageText}" (${retries} retries).`);
          onActivity(summary);
        }
        return next;
      });
    }, 180);
  }, [bandwidthMbps, makeInitialPackets, messageText, onActivity, packetLossPct, routeMode]);

  const deliveredCount = packets.filter((p) => p.status === 'delivered').length;

  return (
    <div className="space-y-4">
      <SciFiLabHeroBanner
        src="/assets/games/cover-packet-dash.jpg"
        alt="Packet Routing and Network Tracer Sci-Fi Lab"
        title="Packet Routing & Network Tracer"
        subtitle="Split live messages into numbered packets, test Wi-Fi vs Fibre-Optic speed, and watch TCP retransmission."
      />
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
        {/* Zone 1: Interactive Real-World Cinematic Network Stage (60%+) */}
        <CinemaStageShell backdrop={backdrop} className="md:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950/70 px-2.5 py-1 text-xs font-extrabold text-amber-300 backdrop-blur-sm">
            <Wifi className="h-4 w-4" />
            {routeMode === 'fibre' ? 'Fibre-Optic Direct Route' : 'School Wi-Fi Router Route'}
          </span>
          <span className="rounded-lg bg-slate-950/70 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300 tabular-nums backdrop-blur-sm">
            ● {deliveredCount}/3 PACKETS REASSEMBLED
          </span>
        </div>

        <svg
          viewBox="0 0 600 220"
          className="w-full h-auto rounded-xl border border-white/20 bg-slate-950/35 backdrop-blur-[1px]"
          role="img"
          aria-label="Interactive packet routing canvas"
        >
          {/* Luminous Fibre / Wi-Fi Laser Lines */}
          <line
            x1="108"
            y1="110"
            x2="264"
            y2="110"
            stroke={routeMode === 'fibre' ? '#F59E0B' : '#60A5FA'}
            strokeWidth="4"
            strokeDasharray={routeMode === 'fibre' ? 'none' : '8 6'}
          />
          <line
            x1="336"
            y1="110"
            x2="492"
            y2="110"
            stroke={routeMode === 'fibre' ? '#F59E0B' : '#60A5FA'}
            strokeWidth="4"
            strokeDasharray={routeMode === 'fibre' ? 'none' : '8 6'}
          />

          {/* Tablet Node */}
          <rect x="24" y="68" width="84" height="84" rx="14" fill="#0F172A" fillOpacity="0.82" stroke="#93C5FD" strokeWidth="2.2" />
          <text x="66" y="106" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="800">TABLET</text>
          <text x="66" y="124" textAnchor="middle" fill="#FDE68A" fontSize="10.5" fontWeight="700">Sender</text>

          {/* Router Node */}
          <circle cx="300" cy="110" r="36" fill="#0F172A" fillOpacity="0.88" stroke="#F59E0B" strokeWidth="2.8" />
          <text x="300" y="108" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="900">ROUTER</text>
          <text x="300" y="123" textAnchor="middle" fill="#FDE68A" fontSize="9.8" fontWeight="800">{bandwidthMbps} Mbps</text>

          {/* Server Node */}
          <rect x="492" y="68" width="84" height="84" rx="14" fill={deliveredCount === 3 ? '#064E3B' : '#0F172A'} fillOpacity="0.86" stroke={deliveredCount === 3 ? '#10B981' : '#93C5FD'} strokeWidth="2.2" />
          <text x="534" y="106" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="800">SERVER</text>
          <text x="534" y="124" textAnchor="middle" fill="#FDE68A" fontSize="10.5" fontWeight="700">{deliveredCount}/3</text>

          {/* Animated Optical Packets (confined between hardware nodes so text never overlaps) */}
          {packets.map((pkt, idx) => {
            const x = 142 + (pkt.progress / 100) * 316;
            const y = 44 + idx * 66;
            const fill =
              pkt.status === 'delivered'
                ? '#0F8B6D'
                : pkt.status === 'dropped'
                  ? '#E04E32'
                  : '#F59E0B';
            return (
              <g key={pkt.id} transform={`translate(${x - 30}, ${y - 16})`}>
                <rect width="60" height="32" rx="8" fill={fill} stroke="#FFFFFF" strokeWidth="2" />
                <text x="30" y="14" textAnchor="middle" fill={pkt.status === 'delivered' || pkt.status === 'dropped' ? '#FFFFFF' : '#0F172A'} fontSize="10" fontWeight="900">
                  {pkt.label}
                </text>
                <text x="30" y="26" textAnchor="middle" fill={pkt.status === 'delivered' || pkt.status === 'dropped' ? '#FFFFFF' : '#0F172A'} fontSize="9" fontWeight="800">
                  {pkt.chunk}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Live Telemetry Readout Strip */}
        <div
          aria-live="polite"
          className="rounded-xl border border-blue-400/35 bg-slate-950/78 px-3.5 py-2.5 text-xs text-blue-100 leading-relaxed backdrop-blur-sm"
        >
          <strong className="text-amber-300">Network Log: </strong>
          {statusNote}
        </div>
      </CinemaStageShell>

      {/* Zone 2: Labelled Control Deck (40%) */}
      <div className="md:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4 space-y-3.5">
        <div>
          <p className="text-xs font-extrabold text-slate-900 dark:text-white mb-1.5">
            1. Choose Message to Split
          </p>
          <div className="grid grid-cols-1 gap-1.5">
            {SAMPLE_MESSAGES.map((msg) => (
              <button
                key={msg}
                type="button"
                disabled={running}
                onClick={() => {
                  setMessageText(msg);
                  setPackets(makeInitialPackets(msg));
                }}
                className={`min-h-[48px] active:translate-y-[1px] transition-all duration-150 rounded-xl border px-3 py-2 text-start font-mono text-xs font-bold transition-colors ${
                  messageText === msg
                    ? 'border-blue-900 bg-blue-900 text-white'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
                }`}
              >
                {msg}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-extrabold text-slate-900 dark:text-white mb-1.5">
            2. Route Type
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={running}
              onClick={() => setRouteMode('wifi')}
              className={`min-h-[48px] active:translate-y-[1px] transition-all duration-150 rounded-xl border px-3 py-2 text-xs font-extrabold transition-colors ${
                routeMode === 'wifi'
                  ? 'border-blue-900 bg-blue-900 text-white'
                  : 'border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              Wi-Fi Router
            </button>
            <button
              type="button"
              disabled={running}
              onClick={() => setRouteMode('fibre')}
              className={`min-h-[48px] active:translate-y-[1px] transition-all duration-150 rounded-xl border px-3 py-2 text-xs font-extrabold transition-colors ${
                routeMode === 'fibre'
                  ? 'border-amber-600 bg-amber-400 text-slate-950'
                  : 'border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              Fibre-Optic
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          <div>
            <label htmlFor="sim-bandwidth-slider" className="flex justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
              <span>Bandwidth</span>
              <span className="font-mono text-blue-900 dark:text-amber-300 tabular-nums">{bandwidthMbps} Mbps</span>
            </label>
            <input
              id="sim-bandwidth-slider"
              type="range"
              min={10}
              max={100}
              step={10}
              value={bandwidthMbps}
              onChange={(e) => setBandwidthMbps(Number(e.target.value))}
              className="mt-1 w-full accent-blue-900"
            />
          </div>

          <div>
            <label htmlFor="sim-loss-slider" className="flex justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
              <span>Packet Loss Rate</span>
              <span className="font-mono text-red-700 dark:text-amber-300 tabular-nums">{packetLossPct}%</span>
            </label>
            <input
              id="sim-loss-slider"
              type="range"
              min={0}
              max={40}
              step={5}
              value={packetLossPct}
              onChange={(e) => setPacketLossPct(Number(e.target.value))}
              className="mt-1 w-full accent-amber-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            disabled={running}
            onClick={handleSend}
            className="min-h-[48px] active:border-b active:translate-y-[1px] transition-all duration-150 inline-flex items-center justify-center gap-1.5 rounded-xl border-b-2 border-blue-950 bg-blue-900 px-3 py-2 text-xs font-extrabold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            <Play className="h-4 w-4" />
            <span>{running ? 'Sending…' : 'Send Message'}</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[48px] active:translate-y-[1px] transition-all duration-150 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-extrabold text-slate-800 dark:text-slate-100 hover:border-blue-600"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset</span>
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. LIVE STEP-BY-STEP CODE & VARIABLE TRACE LAB (CODING & ALGORITHMS Y3–Y6)
 * ============================================================================ */

function CodeVariableTraceLab({
  backdrop,
  onActivity,
}: {
  backdrop: CinematicBackdropSpec;
  onActivity: (summary: string) => void;
}) {
  const [repeatCount, setRepeatCount] = useState(4);
  const [enableCornerCheck, setEnableCornerCheck] = useState(true);
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // Each loop iteration has 3 micro-steps: 0=MOVE FORWARD, 1=IF/ELSE CORNER CHECK, 2=TURN RIGHT 90°
  const totalSteps = repeatCount * 3;
  const completedLoops = Math.floor(stepIndex / 3);
  const activeMicro = stepIndex < totalSteps ? stepIndex % 3 : -1;

  const stepsMoved = Math.min(repeatCount, Math.floor((stepIndex + 2) / 3)) * 100;
  const turnsTaken = Math.floor(stepIndex / 3);
  const headingDeg = (turnsTaken * 90) % 360;
  const cornersLit = enableCornerCheck ? Math.min(4, Math.floor((stepIndex + 1) / 3)) : 0;

  // GearBot grid coordinates along a 4-corner square path
  const cornerCoords = [
    { x: 90, y: 70 },
    { x: 250, y: 70 },
    { x: 250, y: 210 },
    { x: 90, y: 210 },
  ];
  const currentCornerIdx = Math.floor((stepIndex + 2) / 3) % 4;
  const botPos = cornerCoords[currentCornerIdx] ?? cornerCoords[0];

  const handleStepForward = useCallback(() => {
    setStepIndex((prev) => {
      if (prev >= totalSteps) return prev;
      const next = prev + 1;
      magicSoundFx.playLoopTick();
      if (next === totalSteps) {
        setIsPlaying(false);
        magicSoundFx.playSuccess();
        onActivity(`Traced REPEAT ${repeatCount}× loop (${repeatCount * 100} steps, ${cornersLit} corners lit)`);
      }
      return next;
    });
  }, [cornersLit, onActivity, repeatCount, totalSteps]);

  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= totalSteps) {
          setIsPlaying(false);
          return prev;
        }
        const next = prev + 1;
        magicSoundFx.playLoopTick();
        if (next === totalSteps) {
          setIsPlaying(false);
          magicSoundFx.playSuccess();
          onActivity(`Executed REPEAT ${repeatCount}× trace to completion`);
        }
        return next;
      });
    }, 520);
    return () => window.clearInterval(id);
  }, [isPlaying, onActivity, repeatCount, totalSteps]);

  const handleReset = () => {
    setIsPlaying(false);
    setStepIndex(0);
    magicSoundFx.playTap();
  };

  return (
    <div className="space-y-4">
      <SciFiLabHeroBanner
        src="/assets/games/arena-bug-buster-hd.jpg"
        alt="Code and Variable Trace Sci-Fi Lab"
        title="Live Code & Variable Trace Lab"
        subtitle="Step through REPEAT loops and IF/ELSE branches while tracking live memory variables."
      />
      <div
        className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch"
        onKeyDown={(e) => {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (e.key === 'ArrowRight' && !isPlaying && stepIndex < totalSteps) {
          e.preventDefault();
          handleStepForward();
        } else if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey) {
          e.preventDefault();
          handleReset();
        }
      }}
    >
      {/* Zone 1: Real-World Cinematic Robotics / Microcontroller Stage + Live Variable Boxes */}
      <CinemaStageShell backdrop={backdrop} className="md:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-lg bg-slate-950/70 px-2.5 py-1 text-xs font-extrabold text-amber-300 backdrop-blur-sm">
            {backdrop.environmentLabel} · Active Trace
          </span>
          <span className="rounded-lg bg-slate-950/70 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300 tabular-nums backdrop-blur-sm">
            Step {stepIndex} / {totalSteps}
          </span>
        </div>

        <svg
          viewBox="0 0 340 270"
          className="w-full max-h-[230px] rounded-xl border border-white/20 bg-slate-950/32 backdrop-blur-[1px]"
          role="img"
          aria-label="Autonomous loop trace laser grid"
        >
          <rect x="90" y="70" width="160" height="140" fill="none" stroke="#F59E0B" strokeWidth="3.5" strokeDasharray="8 6" strokeOpacity="0.6" />
          {/* Traced golden edges */}
          {stepIndex >= 1 && <line x1="90" y1="70" x2="250" y2="70" stroke="#F59E0B" strokeWidth="5" />}
          {stepIndex >= 4 && <line x1="250" y1="70" x2="250" y2="210" stroke="#F59E0B" strokeWidth="5" />}
          {stepIndex >= 7 && <line x1="250" y1="210" x2="90" y2="210" stroke="#F59E0B" strokeWidth="5" />}
          {stepIndex >= 10 && <line x1="90" y1="210" x2="90" y2="70" stroke="#10B981" strokeWidth="5" />}

          {cornerCoords.map((pt, idx) => {
            const lit = cornersLit >= idx + 1;
            return (
              <g key={idx}>
                <circle cx={pt.x} cy={pt.y} r="14" fill={lit ? '#0F8B6D' : '#0F172A'} fillOpacity="0.9" stroke={lit ? '#6EE7B7' : '#FDE68A'} strokeWidth="2.2" />
                <text x={pt.x} y={pt.y + 4} textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="900">
                  {idx + 1}
                </text>
              </g>
            );
          })}

          {/* Bespoke GearBot SVG Grid Token */}
          <g transform={`translate(${botPos.x}, ${botPos.y})`}>
            <circle r="23" fill="#1E3A8A" fillOpacity="0.22" stroke="#F59E0B" strokeWidth="1.6" strokeDasharray="4 3" />
            {/* Wheels */}
            <rect x="-15" y="-12" width="4" height="8" rx="2" fill="#0F172A" stroke="#F59E0B" strokeWidth="1" />
            <rect x="11" y="-12" width="4" height="8" rx="2" fill="#0F172A" stroke="#F59E0B" strokeWidth="1" />
            <rect x="-15" y="4" width="4" height="8" rx="2" fill="#0F172A" stroke="#F59E0B" strokeWidth="1" />
            <rect x="11" y="4" width="4" height="8" rx="2" fill="#0F172A" stroke="#F59E0B" strokeWidth="1" />
            {/* Chassis */}
            <rect x="-12" y="-12" width="24" height="24" rx="7" fill="#1E3A8A" stroke="#FFFFFF" strokeWidth="2" />
            {/* Warm Gold Interlocking Gear Accent */}
            <circle cx="0" cy="-14" r="3.5" fill="#F59E0B" />
            <rect x="-8" y="-6" width="16" height="7" rx="3.5" fill="#0F172A" />
            <circle cx="-3.5" cy="-2.5" r="2" fill="#38BDF8" />
            <circle cx="3.5" cy="-2.5" r="2" fill="#38BDF8" />
            <path d="M-4.5 5.5 Q0 8.5 4.5 5.5" fill="none" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
          </g>
        </svg>

        {/* Live Variable Memory Boxes (Tabular Numerals) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums">
          {[
            { name: 'loopCount', value: `${Math.min(repeatCount, completedLoops)} / ${repeatCount}` },
            { name: 'stepsMoved', value: `${stepsMoved}` },
            { name: 'headingDeg', value: `${headingDeg}°` },
            { name: 'cornersLit', value: `${cornersLit}` },
          ].map((v) => (
            <div key={v.name} className="rounded-xl border border-blue-400/35 bg-slate-950/78 px-3 py-2 backdrop-blur-sm">
              <p className="font-mono text-xs text-blue-200">{v.name}</p>
              <p className="font-mono text-base font-extrabold text-amber-300">{v.value}</p>
            </div>
          ))}
        </div>
      </CinemaStageShell>

      {/* Zone 2: Editable Code Block Stack & Execution Controls */}
      <div className="md:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4 space-y-3">
        <div>
          <label htmlFor="sim-repeat-slider" className="flex justify-between text-xs font-bold text-slate-900 dark:text-white">
            <span>REPEAT Count</span>
            <span className="font-mono text-blue-900 dark:text-amber-300 tabular-nums">REPEAT {repeatCount}×</span>
          </label>
          <input
            id="sim-repeat-slider"
            type="range"
            min={1}
            max={6}
            value={repeatCount}
            onChange={(e) => {
              setRepeatCount(Number(e.target.value));
              setStepIndex(0);
              setIsPlaying(false);
            }}
            className="mt-1 w-full accent-blue-900"
          />
        </div>

        {/* Interlocking Colour-Coded Scratch / Python Code Blocks */}
        <div className="space-y-0 font-mono text-xs">
          <div className="relative rounded-t-xl rounded-br-xl border-b-4 border-amber-600 bg-amber-400 px-3 py-2 font-extrabold text-slate-950 flex items-center justify-between gap-2">
            <span>REPEAT {repeatCount}×</span>
            <span className="rounded bg-slate-950/15 px-1.5 py-0.5 text-xs font-bold">
              for i in range({repeatCount}):
            </span>
          </div>
          <div className="ml-3 border-l-4 border-amber-400 pl-2.5 py-1.5 space-y-1.5">
            <div
              className={`relative rounded-xl border-b-4 px-3 py-2 font-bold transition-all ${
                activeMicro === 0
                  ? 'border-emerald-800 bg-emerald-600 text-white ring-2 ring-emerald-300/70'
                  : 'border-blue-950 bg-blue-900 text-white'
              }`}
            >
              <span className="block">1. MOVE FORWARD (100 steps)</span>
              <span className="block text-xs opacity-80">rover.forward(100)</span>
            </div>
            <div
              className={`relative rounded-xl border-b-4 px-3 py-2 font-bold transition-all ${
                activeMicro === 1
                  ? 'border-emerald-800 bg-emerald-600 text-white ring-2 ring-emerald-300/70'
                  : 'border-amber-600 bg-amber-50 text-slate-950 dark:border-amber-500 dark:bg-slate-900 dark:text-amber-100'
              }`}
            >
              <span className="block">2. IF cornerCheck == {enableCornerCheck ? 'True' : 'False'}:</span>
              <span className="block text-xs opacity-80">light_corner()</span>
            </div>
            <div
              className={`relative rounded-xl border-b-4 px-3 py-2 font-bold transition-all ${
                activeMicro === 2
                  ? 'border-emerald-800 bg-emerald-600 text-white ring-2 ring-emerald-300/70'
                  : 'border-blue-950 bg-blue-800 text-white'
              }`}
            >
              <span className="block">3. TURN RIGHT (90°)</span>
              <span className="block text-xs opacity-80">rover.turn_right(90)</span>
            </div>
          </div>
          <div className="rounded-b-xl rounded-tr-xl border-b-4 border-amber-600 bg-amber-400/90 px-3 py-1.5 font-extrabold text-slate-950">
            END REPEAT
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEnableCornerCheck((v) => !v);
            setStepIndex(0);
            setIsPlaying(false);
          }}
          className="min-h-[48px] border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-extrabold text-slate-800 dark:text-slate-100 hover:border-blue-600"
        >
          Selection Branch: cornerCheck is {enableCornerCheck ? 'TRUE (Glow On)' : 'FALSE (Skip Glow)'}
        </button>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              if (stepIndex >= totalSteps) setStepIndex(0);
              setIsPlaying((p) => !p);
            }}
            className="min-h-[48px] border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 inline-flex items-center justify-center gap-1 rounded-xl border-blue-950 bg-blue-900 px-2.5 py-2 text-xs font-extrabold text-white hover:bg-blue-800"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{isPlaying ? 'Pause' : 'Run'}</span>
          </button>
          <button
            type="button"
            disabled={isPlaying || stepIndex >= totalSteps}
            onClick={handleStepForward}
            className="min-h-[48px] border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 inline-flex items-center justify-center gap-1 rounded-xl border-amber-600 bg-amber-400 px-2.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
          >
            <SkipForward className="h-4 w-4" />
            <span>Step</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[48px] border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs font-extrabold text-slate-800 dark:text-slate-100"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset</span>
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. SMART CLASSROOM SENSOR & BRANCHING DATABASE LAB (DATA & INFORMATION Y3–Y6)
 * ============================================================================ */

interface LoggedSensorReading {
  id: number;
  lux: number;
  tempC: number;
  moisturePct: number;
  status: 'OPTIMAL' | 'NEEDS CARE';
}

function SmartSensorAndBranchingLab({
  backdrop,
  onActivity,
}: {
  backdrop: CinematicBackdropSpec;
  onActivity: (summary: string) => void;
}) {
  const [subMode, setSubMode] = useState<'sensors' | 'branching'>('sensors');
  const [lux, setLux] = useState(640);
  const [tempC, setTempC] = useState(22);
  const [moisturePct, setMoisturePct] = useState(55);
  const [readings, setReadings] = useState<LoggedSensorReading[]>([
    { id: 1, lux: 480, tempC: 19, moisturePct: 38, status: 'NEEDS CARE' },
  ]);

  // Branching Database state
  const [livesInWater, setLivesInWater] = useState<boolean | null>(null);
  const [hasShellOrFins, setHasShellOrFins] = useState<boolean | null>(null);

  const isOptimal = lux >= 550 && lux <= 850 && tempC >= 20 && tempC <= 25 && moisturePct >= 45 && moisturePct <= 70;

  const handleLogReading = () => {
    magicSoundFx.playSensorChime();
    const status = isOptimal ? 'OPTIMAL' : 'NEEDS CARE';
    setReadings((prev) => [
      { id: prev.length + 1, lux, tempC, moisturePct, status },
      ...prev.slice(0, 3),
    ]);
    onActivity(`Logged conservatory sensor reading: ${lux} lux, ${tempC}°C, ${moisturePct}% (${status})`);
  };

  const branchingResult = useMemo(() => {
    if (livesInWater === null || hasShellOrFins === null) return null;
    if (livesInWater && hasShellOrFins) return 'Sea Turtle (Water + Protective Shell)';
    if (livesInWater && !hasShellOrFins) return 'Dolphin (Water + Smooth Skin)';
    if (!livesInWater && hasShellOrFins) return 'Desert Tortoise (Land + Protective Shell)';
    return 'Arabian Oryx (Land + Hooves)';
  }, [livesInWater, hasShellOrFins]);

  return (
    <div className="space-y-4">
      <SciFiLabHeroBanner
        src="/assets/unit-visuals/y6-u6.jpg"
        alt="Smart Classroom Sensors and Branching Database Sci-Fi Lab"
        title="Smart Classroom Sensors & Branching Lab"
        subtitle="Calibrate live sunlight, temperature, and moisture probes or classify specimens with Yes/No decision trees."
      />
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSubMode('sensors')}
          className={`min-h-[48px] border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 rounded-xl border px-3 py-2 text-xs font-extrabold ${
            subMode === 'sensors'
              ? 'border-blue-950 bg-blue-900 text-white'
              : 'border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
          }`}
        >
          Smart Conservatory Sensors
        </button>
        <button
          type="button"
          onClick={() => setSubMode('branching')}
          className={`min-h-[48px] border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 rounded-xl border px-3 py-2 text-xs font-extrabold ${
            subMode === 'branching'
              ? 'border-blue-950 bg-blue-900 text-white'
              : 'border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
          }`}
        >
          Yes / No Branching Database
        </button>
      </div>

      {subMode === 'sensors' ? (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
          {/* Live Real-World Cinematic Sensor Stage & Glass Bar Chart */}
          <CinemaStageShell backdrop={backdrop} className="md:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-lg bg-slate-950/70 px-2.5 py-1 text-xs font-extrabold text-amber-300 backdrop-blur-sm">
                {backdrop.environmentLabel} · Live Telemetry
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                  isOptimal ? 'bg-emerald-500 text-slate-950' : 'bg-amber-400 text-slate-950'
                }`}
              >
                {isOptimal ? '● OPTIMAL' : '▲ NEEDS CARE'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 items-end h-40 rounded-xl bg-slate-950/60 border border-white/20 p-4 backdrop-blur-sm">
              {[
                { label: 'Sunlight', value: `${lux} lux`, pct: Math.round((lux / 1000) * 100), barClass: 'bg-amber-400' },
                { label: 'Temp', value: `${tempC} °C`, pct: Math.round(((tempC - 10) / 25) * 100), barClass: 'bg-blue-500' },
                { label: 'Moisture', value: `${moisturePct}%`, pct: moisturePct, barClass: 'bg-emerald-500' },
              ].map((bar) => (
                <div key={bar.label} className="flex flex-col items-center justify-end h-full gap-1.5">
                  <span className="font-mono text-xs font-bold text-white tabular-nums">{bar.value}</span>
                  <div className="w-full max-w-[64px] h-24 rounded-t-lg bg-slate-900/80 flex items-end overflow-hidden border border-white/10">
                    <div
                      className={`w-full rounded-t-lg transition-all duration-300 ${bar.barClass}`}
                      style={{ height: `${Math.max(10, Math.min(100, bar.pct))}%` }}
                    />
                  </div>
                  <span className="text-xs font-bold text-slate-200">{bar.label}</span>
                </div>
              ))}
            </div>

            {/* Logged Readings Table */}
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-blue-100">Recent Logged Readings</p>
              <div className="space-y-1">
                {readings.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-950/75 border border-white/10 px-3 py-1.5 font-mono text-xs tabular-nums backdrop-blur-sm"
                  >
                    <span className="text-slate-100">
                      #{r.id}: {r.lux} lux · {r.tempC}°C · {r.moisturePct}%
                    </span>
                    <span className={r.status === 'OPTIMAL' ? 'font-extrabold text-emerald-300' : 'font-extrabold text-amber-300'}>
                      {r.status === 'OPTIMAL' ? '● OPTIMAL' : '▲ NEEDS CARE'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </CinemaStageShell>

          {/* Sensor Control Sliders */}
          <div className="md:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4 space-y-3.5">
            <div>
              <label htmlFor="sim-lux-slider" className="flex justify-between text-xs font-bold text-slate-900 dark:text-white">
                <span>Sunlight Sensor</span>
                <span className="font-mono text-blue-900 dark:text-amber-300 tabular-nums">{lux} lux</span>
              </label>
              <input
                id="sim-lux-slider"
                type="range"
                min={100}
                max={1000}
                step={20}
                value={lux}
                onChange={(e) => setLux(Number(e.target.value))}
                className="mt-1 w-full accent-amber-500"
              />
              <p className="text-xs text-slate-600 dark:text-slate-300">Healthy range: 550–850 lux</p>
            </div>

            <div>
              <label htmlFor="sim-temp-slider" className="flex justify-between text-xs font-bold text-slate-900 dark:text-white">
                <span>Temperature Sensor</span>
                <span className="font-mono text-blue-900 dark:text-amber-300 tabular-nums">{tempC} °C</span>
              </label>
              <input
                id="sim-temp-slider"
                type="range"
                min={14}
                max={32}
                step={1}
                value={tempC}
                onChange={(e) => setTempC(Number(e.target.value))}
                className="mt-1 w-full accent-blue-900"
              />
              <p className="text-xs text-slate-600 dark:text-slate-300">Healthy range: 20–25 °C</p>
            </div>

            <div>
              <label htmlFor="sim-moisture-slider" className="flex justify-between text-xs font-bold text-slate-900 dark:text-white">
                <span>Soil Moisture Probe</span>
                <span className="font-mono text-emerald-700 dark:text-emerald-300 tabular-nums">{moisturePct}%</span>
              </label>
              <input
                id="sim-moisture-slider"
                type="range"
                min={10}
                max={90}
                step={5}
                value={moisturePct}
                onChange={(e) => setMoisturePct(Number(e.target.value))}
                className="mt-1 w-full accent-emerald-600"
              />
              <p className="text-xs text-slate-600 dark:text-slate-300">Healthy range: 45–70%</p>
            </div>

            <button
              type="button"
              onClick={handleLogReading}
              className="min-h-[48px] active:border-b active:translate-y-[1px] transition-all duration-150 w-full inline-flex items-center justify-center gap-2 rounded-xl border-b-2 border-blue-950 bg-blue-900 px-4 py-2 text-xs font-extrabold text-white hover:bg-blue-800"
            >
              <Database className="h-4 w-4" />
              <span>Log Sensor Reading</span>
            </button>
          </div>
        </div>
      ) : (
        /* Mode B: Interactive Yes / No Branching Database Tree over Real-World Data Atrium */
        <CinemaStageShell backdrop={CINEMATIC_SIM_BACKDROPS['databases-grid']}>
          <div className="space-y-2">
            <p className="text-xs font-extrabold text-amber-300">
              Question 1: Does this animal live mostly in water?
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  magicSoundFx.playTap();
                  setLivesInWater(true);
                  setHasShellOrFins(null);
                }}
                className={`min-h-[48px] border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 rounded-xl border px-3 py-2 text-xs font-extrabold backdrop-blur-sm ${
                  livesInWater === true
                    ? 'border-amber-600 bg-amber-400 text-slate-950'
                    : 'border-white/25 bg-slate-950/70 text-white hover:border-blue-400'
                }`}
              >
                YES — Lives in Water
              </button>
              <button
                type="button"
                onClick={() => {
                  magicSoundFx.playTap();
                  setLivesInWater(false);
                  setHasShellOrFins(null);
                }}
                className={`min-h-[48px] border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 rounded-xl border px-3 py-2 text-xs font-extrabold backdrop-blur-sm ${
                  livesInWater === false
                    ? 'border-amber-600 bg-amber-400 text-slate-950'
                    : 'border-white/25 bg-slate-950/70 text-white hover:border-blue-400'
                }`}
              >
                NO — Lives on Land
              </button>
            </div>
          </div>

          {/* Geometric SVG Decision-Tree Diagram */}
          <div className="rounded-xl border border-blue-400/35 bg-slate-950/78 p-3 backdrop-blur-sm">
            <svg
              viewBox="0 0 360 120"
              className="w-full h-28"
              role="img"
              aria-label="Yes or No branching database decision tree diagram"
            >
              {/* Branches */}
              <line
                x1="180" y1="26" x2="95" y2="62"
                stroke={livesInWater === true ? '#F59E0B' : '#475569'}
                strokeWidth={livesInWater === true ? '3' : '1.8'}
              />
              <line
                x1="180" y1="26" x2="265" y2="62"
                stroke={livesInWater === false ? '#F59E0B' : '#475569'}
                strokeWidth={livesInWater === false ? '3' : '1.8'}
              />
              <line
                x1="95" y1="74" x2="50" y2="100"
                stroke={livesInWater === true && hasShellOrFins === true ? '#10B981' : '#334155'}
                strokeWidth={livesInWater === true && hasShellOrFins === true ? '3' : '1.5'}
              />
              <line
                x1="95" y1="74" x2="140" y2="100"
                stroke={livesInWater === true && hasShellOrFins === false ? '#10B981' : '#334155'}
                strokeWidth={livesInWater === true && hasShellOrFins === false ? '3' : '1.5'}
              />
              <line
                x1="265" y1="74" x2="220" y2="100"
                stroke={livesInWater === false && hasShellOrFins === true ? '#10B981' : '#334155'}
                strokeWidth={livesInWater === false && hasShellOrFins === true ? '3' : '1.5'}
              />
              <line
                x1="265" y1="74" x2="310" y2="100"
                stroke={livesInWater === false && hasShellOrFins === false ? '#10B981' : '#334155'}
                strokeWidth={livesInWater === false && hasShellOrFins === false ? '3' : '1.5'}
              />

              {/* Root Node */}
              <rect x="122" y="6" width="116" height="22" rx="7" fill="#1E3A8A" stroke="#F59E0B" strokeWidth="1.5" />
              <text x="180" y="21" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700">Lives in Water?</text>

              {/* Level 2 Nodes */}
              <rect x="52" y="54" width="86" height="22" rx="7" fill={livesInWater === true ? '#F59E0B' : '#0F172A'} stroke="#F59E0B" strokeWidth="1.4" />
              <text x="95" y="69" textAnchor="middle" fill={livesInWater === true ? '#0F172A' : '#E2E8F0'} fontSize="9.5" fontWeight="700">YES · Shell?</text>

              <rect x="222" y="54" width="86" height="22" rx="7" fill={livesInWater === false ? '#F59E0B' : '#0F172A'} stroke="#F59E0B" strokeWidth="1.4" />
              <text x="265" y="69" textAnchor="middle" fill={livesInWater === false ? '#0F172A' : '#E2E8F0'} fontSize="9.5" fontWeight="700">NO · Shell?</text>

              {/* Leaf Nodes */}
              <rect x="12" y="96" width="76" height="20" rx="6" fill={livesInWater === true && hasShellOrFins === true ? '#0F8B6D' : '#1E293B'} stroke="#6EE7B7" strokeWidth="1" />
              <text x="50" y="109" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="700">Sea Turtle</text>

              <rect x="102" y="96" width="76" height="20" rx="6" fill={livesInWater === true && hasShellOrFins === false ? '#0F8B6D' : '#1E293B'} stroke="#6EE7B7" strokeWidth="1" />
              <text x="140" y="109" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="700">Dolphin</text>

              <rect x="182" y="96" width="76" height="20" rx="6" fill={livesInWater === false && hasShellOrFins === true ? '#0F8B6D' : '#1E293B'} stroke="#6EE7B7" strokeWidth="1" />
              <text x="220" y="109" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="700">Tortoise</text>

              <rect x="272" y="96" width="76" height="20" rx="6" fill={livesInWater === false && hasShellOrFins === false ? '#0F8B6D' : '#1E293B'} stroke="#6EE7B7" strokeWidth="1" />
              <text x="310" y="109" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="700">Oryx</text>
            </svg>
          </div>

          {livesInWater !== null && (
            <div className="space-y-2">
              <p className="text-xs font-extrabold text-amber-300">
                Question 2: Does it have a hard protective shell?
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    magicSoundFx.playSensorChime();
                    setHasShellOrFins(true);
                    onActivity('Classified specimen using Yes/No branching tree (Shell = YES)');
                  }}
                  className={`min-h-[48px] border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 rounded-xl border px-3 py-2 text-xs font-extrabold backdrop-blur-sm ${
                    hasShellOrFins === true
                      ? 'border-emerald-700 bg-emerald-500 text-slate-950'
                      : 'border-white/25 bg-slate-950/70 text-white hover:border-emerald-400'
                  }`}
                >
                  YES — Protective Shell
                </button>
                <button
                  type="button"
                  onClick={() => {
                    magicSoundFx.playSensorChime();
                    setHasShellOrFins(false);
                    onActivity('Classified specimen using Yes/No branching tree (Shell = NO)');
                  }}
                  className={`min-h-[48px] border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 rounded-xl border px-3 py-2 text-xs font-extrabold backdrop-blur-sm ${
                    hasShellOrFins === false
                      ? 'border-emerald-700 bg-emerald-500 text-slate-950'
                      : 'border-white/25 bg-slate-950/70 text-white hover:border-emerald-400'
                  }`}
                >
                  NO — No Shell
                </button>
              </div>
            </div>
          )}

          {branchingResult && (
            <div className="rounded-xl border border-emerald-400/80 bg-emerald-950/82 p-3.5 text-xs font-extrabold text-emerald-100 flex items-center justify-between gap-2 backdrop-blur-sm">
              <span>● Classified Match: {branchingResult}</span>
              <button
                type="button"
                onClick={() => {
                  setLivesInWater(null);
                  setHasShellOrFins(null);
                }}
                className="min-h-[48px] border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 rounded-lg border border-emerald-400 bg-slate-950/80 px-3 py-1 text-xs font-extrabold text-emerald-200 hover:bg-emerald-900/70"
              >
                Try Another
              </button>
            </div>
          )}
        </CinemaStageShell>
      )}
    </div>
  );
}

/* ============================================================================
 * 4. BITMAP PIXEL & RGB COLOUR MIXER + PHISHING & PRIVACY DETECTIVE (Y3–Y6)
 * ============================================================================ */

interface PhishingScenario {
  id: string;
  sender: string;
  subject: string;
  snippet: string;
  isPhishing: boolean;
  reason: string;
}

const PHISHING_SCENARIOS: readonly PhishingScenario[] = [
  {
    id: 'phish-1',
    sender: 'free-prizes@win-fast-now.xyz',
    subject: 'URGENT!! Claim 10,000 FREE Game Coins Today!',
    snippet: 'Click this secret link right now and type your school password before midnight!',
    isPhishing: true,
    reason: 'Unknown web address, urgent pressure, and asking for your password are classic phishing warning signs.',
  },
  {
    id: 'safe-1',
    sender: 'computing@niswestbay.edu.qa',
    subject: 'Year 4 Computing Club · Thursday Robotics Showcase',
    snippet: 'Reminder to bring your micro:bit project notes to Lab 2 on Thursday afternoon.',
    isPhishing: false,
    reason: 'Recognised school address, calm tone, and never asks for passwords or secret links.',
  },
  {
    id: 'phish-2',
    sender: 'security-alert@pay-verify-login.net',
    subject: 'Your tablet will lock in 5 minutes — Verify now',
    snippet: 'Enter your full name, home address, and parent bank card to keep your account open.',
    isPhishing: true,
    reason: 'Scary countdown threats and asking for personal private details are phishing tricks — deflect and tell an adult!',
  },
  {
    id: 'safe-2',
    sender: 'library@niswestbay.edu.qa',
    subject: 'New KS2 Coding & Science Books Ready to Borrow',
    snippet: 'Visit the school library desk during break time to browse our new computing shelves.',
    isPhishing: false,
    reason: 'Genuine school library notice with zero suspicious links or requests for private data.',
  },
];

const INITIAL_STAR_PIXELS: string[] = [
  '#0F172A', '#0F172A', '#0F172A', '#F59E0B', '#F59E0B', '#0F172A', '#0F172A', '#0F172A',
  '#0F172A', '#0F172A', '#F59E0B', '#F59E0B', '#F59E0B', '#F59E0B', '#0F172A', '#0F172A',
  '#F59E0B', '#F59E0B', '#F59E0B', '#FDE68A', '#FDE68A', '#F59E0B', '#F59E0B', '#F59E0B',
  '#0F172A', '#F59E0B', '#F59E0B', '#F59E0B', '#F59E0B', '#F59E0B', '#F59E0B', '#0F172A',
  '#0F172A', '#0F172A', '#F59E0B', '#F59E0B', '#F59E0B', '#F59E0B', '#0F172A', '#0F172A',
  '#0F172A', '#F59E0B', '#F59E0B', '#0F172A', '#0F172A', '#F59E0B', '#F59E0B', '#0F172A',
  '#F59E0B', '#F59E0B', '#0F172A', '#0F172A', '#0F172A', '#0F172A', '#F59E0B', '#F59E0B',
  '#0F172A', '#0F172A', '#0F172A', '#1E3A8A', '#1E3A8A', '#0F172A', '#0F172A', '#0F172A',
];

function toHexByte(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0').toUpperCase();
}

function toBinary8(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n))).toString(2).padStart(8, '0');
}

function PixelRgbAndPhishingLab({
  backdrop,
  initialSubTab = 'pixels',
  onActivity,
}: {
  backdrop: CinematicBackdropSpec;
  initialSubTab?: 'pixels' | 'phishing';
  onActivity: (summary: string) => void;
}) {
  const [subTab, setSubTab] = useState<'pixels' | 'phishing'>(initialSubTab);

  // Bitmap Pixel & RGB state
  const [pixels, setPixels] = useState<string[]>(INITIAL_STAR_PIXELS);
  const [zoomGrid, setZoomGrid] = useState(true);
  const [red, setRed] = useState(245);
  const [green, setGreen] = useState(158);
  const [blue, setBlue] = useState(11);

  const mixedHex = `#${toHexByte(red)}${toHexByte(green)}${toHexByte(blue)}`;

  const handlePaintPixel = (idx: number) => {
    magicSoundFx.playPixelSnap();
    setPixels((prev) => {
      const copy = [...prev];
      copy[idx] = mixedHex;
      return copy;
    });
    onActivity(`Painted pixel #${idx + 1} with RGB(${red}, ${green}, ${blue}) = ${mixedHex}`);
  };

  // Phishing & Privacy Detective state
  const pixelRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [focusedPixelIdx, setFocusedPixelIdx] = useState(0);
  const [keySender, setKeySender] = useState(false);
  const [keyHttps, setKeyHttps] = useState(false);
  const [keyLink, setKeyLink] = useState(false);
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [feedback, setFeedback] = useState<{ correct: boolean; message: string } | null>(null);
  const [deflectedCount, setDeflectedCount] = useState(0);

  const shieldArmed = keySender && keyHttps && keyLink;
  const scenario = PHISHING_SCENARIOS[scenarioIdx] ?? PHISHING_SCENARIOS[0];

  const handleDecision = (decision: 'deflect' | 'approve') => {
    const isCorrect =
      (decision === 'deflect' && scenario.isPhishing) ||
      (decision === 'approve' && !scenario.isPhishing);

    if (isCorrect) {
      magicSoundFx.playShieldDeflect();
      setDeflectedCount((c) => c + 1);
      setFeedback({
        correct: true,
        message: `Spot on! ${scenario.reason}`,
      });
      onActivity(`Verified e-safety scenario (${scenario.id}): ${decision.toUpperCase()} correct`);
    } else {
      magicSoundFx.playTap();
      setFeedback({
        correct: false,
        message: `Pause and inspect closely: ${scenario.reason}`,
      });
    }
  };

  return (
    <div className="space-y-4">
      <SciFiLabHeroBanner
        src={subTab === 'phishing' ? '/assets/games/cover-logic-quest.jpg' : '/assets/games/cover-pixel-forge.jpg'}
        alt={
          subTab === 'phishing'
            ? 'Phishing and Cyber-Shield Detective Sci-Fi Lab'
            : 'Bitmap RGB Pixel Zoomer and Media Sci-Fi Lab'
        }
        title={
          subTab === 'phishing'
            ? 'Phishing & Cyber-Shield Detective Lab'
            : 'Bitmap RGB Pixel Mixer & Optical Media Lab'
        }
        subtitle={
          subTab === 'phishing'
            ? 'Lock all three security keys to arm the hexagonal shield and deflect suspicious messages.'
            : 'Mix 8-bit Red, Green, and Blue light values to paint crisp bitmap mosaics and inspect binary colour codes.'
        }
      />
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSubTab('pixels')}
          className={`min-h-[48px] active:translate-y-[1px] transition-all duration-150 inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition-colors ${
            subTab === 'pixels'
              ? 'border-blue-900 bg-blue-900 text-white'
              : 'border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
          }`}
        >
          <Palette className="h-4 w-4" />
          <span>Bitmap Pixel &amp; RGB Mixer</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('phishing')}
          className={`min-h-[48px] active:translate-y-[1px] transition-all duration-150 inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition-colors ${
            subTab === 'phishing'
              ? 'border-blue-900 bg-blue-900 text-white'
              : 'border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          <span>Phishing &amp; Privacy Dome</span>
        </button>
      </div>

      {subTab === 'pixels' ? (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
          {/* Interactive 8x8 Pixel Canvas over Real-World Cinematic Optical Studio */}
          <CinemaStageShell backdrop={backdrop} className="md:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-lg bg-slate-950/70 px-2.5 py-1 text-xs font-extrabold text-amber-300 backdrop-blur-sm">
                {backdrop.environmentLabel} · 8×8 Mosaic
              </span>
              <button
                type="button"
                onClick={() => setZoomGrid((z) => !z)}
                className="min-h-[48px] active:translate-y-[1px] transition-all duration-150 rounded-xl border border-blue-400/70 bg-blue-900/90 px-3 py-1 text-xs font-extrabold text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                {zoomGrid ? 'Zoom Out (Mosaic)' : 'Zoom In (Pixel Grid)'}
              </button>
            </div>

            <div className="flex justify-center">
              <div
                role="grid"
                aria-label="8 by 8 bitmap pixel canvas"
                className={`grid grid-cols-8 w-full max-w-[272px] aspect-square rounded-xl overflow-hidden border-2 border-amber-400/80 bg-slate-950/75 shadow-lg ${
                  zoomGrid ? 'gap-0.5 p-1' : 'gap-0 p-0'
                }`}
              >
                {pixels.map((hex, idx) => {
                  const row = Math.floor(idx / 8);
                  const col = idx % 8;
                  return (
                    <button
                      key={idx}
                      ref={(el) => {
                        pixelRefs.current[idx] = el;
                      }}
                      type="button"
                      tabIndex={focusedPixelIdx === idx ? 0 : -1}
                      aria-label={`Row ${row + 1}, Column ${col + 1}: Paint pixel with colour ${mixedHex}`}
                      onFocus={() => setFocusedPixelIdx(idx)}
                      onClick={() => {
                        setFocusedPixelIdx(idx);
                        handlePaintPixel(idx);
                      }}
                      onKeyDown={(e) => {
                        let nextIdx: number | null = null;
                        if (e.key === 'ArrowRight') nextIdx = row * 8 + ((col + 1) % 8);
                        else if (e.key === 'ArrowLeft') nextIdx = row * 8 + ((col + 7) % 8);
                        else if (e.key === 'ArrowDown') nextIdx = ((row + 1) % 8) * 8 + col;
                        else if (e.key === 'ArrowUp') nextIdx = ((row + 7) % 8) * 8 + col;
                        if (nextIdx !== null) {
                          e.preventDefault();
                          setFocusedPixelIdx(nextIdx);
                          pixelRefs.current[nextIdx]?.focus();
                        }
                      }}
                      style={{ backgroundColor: hex }}
                      className={`w-full h-full transition-transform hover:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:z-10 ${
                        zoomGrid ? 'rounded-[3px]' : 'rounded-none'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-950/78 border border-white/15 px-3 py-2 font-mono text-xs tabular-nums backdrop-blur-sm">
              <span className="text-blue-200">HEX: <strong className="text-amber-300">{mixedHex}</strong></span>
              <span className="text-slate-200">
                8-bit R:{toBinary8(red)}
              </span>
            </div>
          </CinemaStageShell>

          {/* RGB Light Sliders & House Presets */}
          <div className="md:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4 space-y-3">
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3">
              <div
                className="h-12 w-12 rounded-xl border-2 border-slate-300 shrink-0"
                style={{ backgroundColor: mixedHex }}
              />
              <div className="min-w-0 font-mono text-xs tabular-nums">
                <p className="font-extrabold text-slate-900 dark:text-white">Active Brush Colour</p>
                <p className="text-slate-600 dark:text-slate-300">
                  RGB({red}, {green}, {blue}) · {mixedHex}
                </p>
              </div>
            </div>

            {[
              { id: 'r', label: 'Red Light', val: red, set: setRed, accent: 'accent-red-600' },
              { id: 'g', label: 'Green Light', val: green, set: setGreen, accent: 'accent-emerald-600' },
              { id: 'b', label: 'Blue Light', val: blue, set: setBlue, accent: 'accent-blue-800' },
            ].map((ch) => (
              <div key={ch.id}>
                <label htmlFor={`rgb-${ch.id}`} className="flex justify-between text-xs font-bold text-slate-900 dark:text-white">
                  <span>{ch.label}</span>
                  <span className="font-mono tabular-nums">{ch.val} / 255</span>
                </label>
                <input
                  id={`rgb-${ch.id}`}
                  type="range"
                  min={0}
                  max={255}
                  value={ch.val}
                  onChange={(e) => ch.set(Number(e.target.value))}
                  className={`mt-1 w-full ${ch.accent}`}
                />
              </div>
            ))}

            <div className="grid grid-cols-2 gap-2">
              {[
                { name: 'Warm Gold', r: 245, g: 158, b: 11 },
                { name: 'Royal Blue', r: 30, g: 58, b: 138 },
                { name: 'Emerald', r: 16, g: 185, b: 129 },
                { name: 'Vermilion', r: 224, g: 78, b: 50 },
              ].map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => {
                    magicSoundFx.playTap();
                    setRed(preset.r);
                    setGreen(preset.g);
                    setBlue(preset.b);
                  }}
                  className="min-h-[48px] border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-extrabold text-slate-900 dark:text-white hover:border-blue-600"
                >
                  {preset.name}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setPixels(INITIAL_STAR_PIXELS)}
              className="min-h-[48px] border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-extrabold text-slate-800 dark:text-slate-100"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset Star Mosaic</span>
            </button>
          </div>
        </div>
      ) : (
        /* Mode B: Real-World Phishing & Privacy Dome */
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
          {/* Real-World Cinematic Cyber-Security Vault Atrium + Incoming Message Inspector */}
          <CinemaStageShell backdrop={CINEMATIC_SIM_BACKDROPS['safety-shield']} className="md:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950/70 px-2.5 py-1 text-xs font-extrabold text-amber-300 backdrop-blur-sm">
                <ShieldCheck className="h-4 w-4" />
                {shieldArmed ? '● HEXAGONAL SHIELD ARMED' : '▲ LOCK ALL 3 SAFETY KEYS FIRST'}
              </span>
              <span className="rounded-lg bg-slate-950/70 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300 tabular-nums backdrop-blur-sm">
                Checked: {deflectedCount}
              </span>
            </div>

            {/* Bespoke Hexagonal Royal Blue & Warm Gold Cyber-Shield SVG */}
            <div className="flex items-center gap-4 rounded-xl border border-blue-400/40 bg-slate-950/72 px-4 py-2.5 backdrop-blur-sm">
              <svg
                viewBox="0 0 88 88"
                className="h-16 w-16 shrink-0"
                role="img"
                aria-label="Hexagonal Royal Blue and Warm Gold Cyber-Shield indicator"
              >
                <defs>
                  <linearGradient id="cyber-hex-shield" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#1E3A8A" />
                    <stop offset="100%" stopColor="#0F172A" />
                  </linearGradient>
                </defs>
                <polygon
                  points="44,6 76,24 76,64 44,82 12,64 12,24"
                  fill="url(#cyber-hex-shield)"
                  stroke={shieldArmed ? '#F59E0B' : '#60A5FA'}
                  strokeWidth="3"
                />
                <polygon
                  points="44,15 68,29 68,59 44,73 20,59 20,29"
                  fill="none"
                  stroke="#F59E0B"
                  strokeOpacity={shieldArmed ? '0.95' : '0.4'}
                  strokeWidth="1.5"
                />
                {/* 3 Safety Key Nodes */}
                <circle cx="44" cy="24" r="4.5" fill={keySender ? '#10B981' : '#475569'} stroke="#FFFFFF" strokeWidth="1.2" />
                <circle cx="29" cy="54" r="4.5" fill={keyHttps ? '#10B981' : '#475569'} stroke="#FFFFFF" strokeWidth="1.2" />
                <circle cx="59" cy="54" r="4.5" fill={keyLink ? '#10B981' : '#475569'} stroke="#FFFFFF" strokeWidth="1.2" />
                {/* Centre Padlock Emblem */}
                <rect x="37" y="40" width="14" height="11" rx="2.5" fill="#F59E0B" />
                <path d="M40 40 V36 A4 4 0 0 1 48 36 V40" fill="none" stroke="#F59E0B" strokeWidth="2.2" />
                <circle cx="44" cy="45.5" r="1.6" fill="#0F172A" />
              </svg>
              <div className="min-w-0 space-y-0.5 text-xs">
                <p className="font-mono font-extrabold text-amber-300">
                  CYBER-SHIELD STATUS · {[keySender, keyHttps, keyLink].filter(Boolean).length}/3 KEYS
                </p>
                <p className="text-blue-100 leading-relaxed">
                  {shieldArmed
                    ? 'All three inspection keys are locked — choose Deflect Phishing or Approve Safe.'
                    : 'Check Sender, HTTPS, and Links on the right to arm the hexagonal shield.'}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-blue-400/45 bg-slate-950/78 p-4 space-y-2 backdrop-blur-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono text-amber-300 font-bold">From: {scenario.sender}</span>
                <span className="rounded bg-slate-800/90 px-2 py-0.5 text-xs font-bold text-slate-200">
                  Message {scenarioIdx + 1} of {PHISHING_SCENARIOS.length}
                </span>
              </div>
              <p className="font-display text-sm sm:text-base font-extrabold text-white">
                {scenario.subject}
              </p>
              <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
                {scenario.snippet}
              </p>
            </div>

            {feedback && (
              <div
                role="status"
                aria-live="polite"
                className={`rounded-xl border p-3 text-xs font-bold leading-relaxed flex items-start gap-2 backdrop-blur-sm ${
                  feedback.correct
                    ? 'border-emerald-400 bg-emerald-950/82 text-emerald-100'
                    : 'border-amber-400 bg-amber-950/82 text-amber-100'
                }`}
              >
                <Sparkles className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" />
                <span>{feedback.message}</span>
              </div>
            )}
          </CinemaStageShell>

          {/* 3-Key Security Padlock Controls */}
          <div className="md:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4 space-y-3">
            <p className="text-xs font-extrabold text-slate-900 dark:text-white">
              1. Slot All 3 Safety Check Keys Into the Padlock
            </p>
            <div className="space-y-2">
              {[
                { label: 'Key 1: Check Trusted Sender Address', checked: keySender, toggle: () => setKeySender((v) => !v) },
                { label: 'Key 2: Check HTTPS Padlock & Privacy', checked: keyHttps, toggle: () => setKeyHttps((v) => !v) },
                { label: 'Key 3: Inspect Links & Urgent Pressure', checked: keyLink, toggle: () => setKeyLink((v) => !v) },
              ].map((k) => (
                <button
                  key={k.label}
                  type="button"
                  onClick={() => {
                    magicSoundFx.playTap();
                    k.toggle();
                  }}
                  className={`min-h-[48px] border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 w-full rounded-xl border px-3 py-2 text-start text-xs font-extrabold flex items-center justify-between gap-2 ${
                    k.checked
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/50 dark:text-emerald-200'
                      : 'border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
                  }`}
                >
                  <span>{k.label}</span>
                  <span>{k.checked ? '✓ LOCKED' : 'TAP'}</span>
                </button>
              ))}
            </div>

            <p className="text-xs font-extrabold text-slate-900 dark:text-white pt-1">
              2. Make Your Security Decision
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!shieldArmed}
                onClick={() => handleDecision('deflect')}
                className="min-h-[48px] border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 inline-flex items-center justify-center gap-1.5 rounded-xl border-red-900 bg-red-700 px-3 py-2 text-xs font-extrabold text-white hover:bg-red-600 disabled:opacity-50"
              >
                <ShieldAlert className="h-4 w-4" />
                <span>Deflect Phishing</span>
              </button>
              <button
                type="button"
                disabled={!shieldArmed}
                onClick={() => handleDecision('approve')}
                className="min-h-[48px] border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 inline-flex items-center justify-center gap-1.5 rounded-xl border-emerald-800 bg-emerald-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Approve Safe</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                magicSoundFx.playTap();
                setScenarioIdx((i) => (i + 1) % PHISHING_SCENARIOS.length);
                setFeedback(null);
              }}
              className="min-h-[48px] border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 w-full rounded-xl border-blue-950 bg-blue-900 px-3 py-2 text-xs font-extrabold text-white hover:bg-blue-800"
            >
              Inspect Next Message →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
