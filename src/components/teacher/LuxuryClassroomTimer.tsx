import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { magicSoundFx } from '../../utils/magicSoundFx';

export interface LuxuryTimerPreset {
  minutes: number;
  shortLabel: string;
  title: string;
  gradient: string;
  ringStart: string;
  ringMid: string;
  ringEnd: string;
}

export const LUXURY_TIMER_PRESETS: LuxuryTimerPreset[] = [
  {
    minutes: 1,
    shortLabel: '1 min',
    title: '1 Min Quick Think',
    gradient: 'from-rose-500 via-fuchsia-500 to-amber-400',
    ringStart: '#FB7185',
    ringMid: '#E879F9',
    ringEnd: '#FBBF24',
  },
  {
    minutes: 2,
    shortLabel: '2 min',
    title: '2 Min Save & Log Off',
    gradient: 'from-orange-500 via-amber-400 to-yellow-300',
    ringStart: '#FB923C',
    ringMid: '#FBBF24',
    ringEnd: '#FDE047',
  },
  {
    minutes: 3,
    shortLabel: '3 min',
    title: '3 Min Retrieval Starter',
    gradient: 'from-amber-400 via-yellow-300 to-rose-400',
    ringStart: '#F59E0B',
    ringMid: '#FDE047',
    ringEnd: '#FB7185',
  },
  {
    minutes: 5,
    shortLabel: '5 min',
    title: '5 Min Guided Check',
    gradient: 'from-emerald-400 via-teal-400 to-cyan-400',
    ringStart: '#34D399',
    ringMid: '#2DD4BF',
    ringEnd: '#38BDF8',
  },
  {
    minutes: 10,
    shortLabel: '10 min',
    title: '10 Min Coding Sprint',
    gradient: 'from-violet-500 via-fuchsia-500 to-amber-400',
    ringStart: '#A78BFA',
    ringMid: '#E879F9',
    ringEnd: '#FBBF24',
  },
  {
    minutes: 15,
    shortLabel: '15 min',
    title: '15 Min Main Lab Task',
    gradient: 'from-indigo-400 via-purple-500 to-amber-400',
    ringStart: '#818CF8',
    ringMid: '#C084FC',
    ringEnd: '#F59E0B',
  },
];

export interface ClassroomTimerController {
  totalSeconds: number;
  secondsLeft: number;
  isRunning: boolean;
  activePreset: LuxuryTimerPreset;
  customLabel: string;
  soundEnabled: boolean;
  formattedClock: string;
  progressRatio: number;
  selectPreset: (minutes: number, autoStart?: boolean) => void;
  setCustomSeconds: (seconds: number, label?: string, autoStart?: boolean) => void;
  toggleRunning: () => void;
  endTimer: () => void;
  reset: () => void;
  addOneMinute: () => void;
  setSoundEnabled: (val: boolean) => void;
  setCustomLabel: (val: string) => void;
}

export function formatTimerClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function useClassroomTimer(initialMinutes = 5): ClassroomTimerController {
  const initialPreset =
    LUXURY_TIMER_PRESETS.find((p) => p.minutes === initialMinutes) ?? LUXURY_TIMER_PRESETS[3];

  const [activePreset, setActivePreset] = useState<LuxuryTimerPreset>(initialPreset);
  const [totalSeconds, setTotalSeconds] = useState<number>(initialPreset.minutes * 60);
  const [secondsLeft, setSecondsLeft] = useState<number>(initialPreset.minutes * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [customLabel, setCustomLabel] = useState<string>(initialPreset.title);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          if (soundEnabled) magicSoundFx.playVictoryFanfare();
          return 0;
        }
        if (prev <= 6 && soundEnabled) {
          magicSoundFx.playTap();
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, soundEnabled]);

  const selectPreset = useCallback((minutes: number, autoStart = false) => {
    const found =
      LUXURY_TIMER_PRESETS.find((p) => p.minutes === minutes) ?? LUXURY_TIMER_PRESETS[0];
    setActivePreset(found);
    setCustomLabel(found.title);
    setTotalSeconds(found.minutes * 60);
    setSecondsLeft(found.minutes * 60);
    setIsRunning(autoStart);
    if (soundEnabled) magicSoundFx.playTap();
  }, [soundEnabled]);

  const setCustomSeconds = useCallback(
    (seconds: number, label?: string, autoStart = false) => {
      const safeSec = Math.max(10, Math.min(3600, Math.round(seconds)));
      setActivePreset(LUXURY_TIMER_PRESETS[0]);
      setCustomLabel(label?.trim() || `${safeSec}s Classroom Timer`);
      setTotalSeconds(safeSec);
      setSecondsLeft(safeSec);
      setIsRunning(autoStart);
      if (soundEnabled) magicSoundFx.playTap();
    },
    [soundEnabled]
  );

  const toggleRunning = useCallback(() => {
    setSecondsLeft((curr) => {
      if (curr === 0) {
        setIsRunning(true);
        return totalSeconds;
      }
      setIsRunning((r) => !r);
      return curr;
    });
  }, [totalSeconds]);

  const endTimer = useCallback(() => {
    setIsRunning(false);
    setSecondsLeft(0);
    if (soundEnabled) magicSoundFx.playVictoryFanfare();
  }, [soundEnabled]);

  const reset = useCallback(() => {
    setIsRunning(false);
    setSecondsLeft(totalSeconds);
  }, [totalSeconds]);

  const addOneMinute = useCallback(() => {
    setTotalSeconds((prev) => prev + 60);
    setSecondsLeft((prev) => prev + 60);
  }, []);

  const progressRatio = totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0;

  return {
    totalSeconds,
    secondsLeft,
    isRunning,
    activePreset,
    customLabel,
    soundEnabled,
    formattedClock: formatTimerClock(secondsLeft),
    progressRatio,
    selectPreset,
    setCustomSeconds,
    toggleRunning,
    endTimer,
    reset,
    addOneMinute,
    setSoundEnabled,
    setCustomLabel,
  };
}

interface LuxuryClassroomTimerPanelProps {
  timer: ClassroomTimerController;
  compact?: boolean;
  onClose?: () => void;
  onExpandFullscreen?: () => void;
}

export function LuxuryClassroomTimerPanel({
  timer,
  compact = false,
  onClose,
  onExpandFullscreen,
}: LuxuryClassroomTimerPanelProps) {
  const isFinished = timer.secondsLeft === 0;
  const isFinalMinute = timer.secondsLeft > 0 && timer.secondsLeft <= 60;
  const ringRadius = compact ? 74 : 96;
  const ringSize = compact ? 176 : 228;
  const strokeWidth = compact ? 10 : 12;
  const circumference = 2 * Math.PI * ringRadius;
  const dashOffset = circumference * (1 - timer.progressRatio);
  const gradId = `luxe-ring-${timer.activePreset.minutes}-${compact ? 'sm' : 'lg'}`;

  return (
    <div className="relative overflow-hidden rounded-3xl border border-amber-400/45 bg-gradient-to-br from-[#13072A] via-[#211048] to-[#0B1229] text-white shadow-2xl">
      {/* Subtle Imperial Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-fuchsia-500/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-amber-400/20 blur-3xl"
      />

      <div className={`relative z-10 ${compact ? 'p-5 space-y-4' : 'p-6 sm:p-7 space-y-5'}`}>
        {/* Header Bar */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-300">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              <span>Classroom Focus Timer</span>
            </div>
            <input
              type="text"
              value={timer.customLabel}
              onChange={(e) => timer.setCustomLabel(e.target.value)}
              aria-label="Timer session label"
              className="mt-1 w-full bg-transparent font-display text-lg sm:text-xl font-extrabold text-white placeholder:text-violet-200/60 focus:outline-none border-b border-transparent focus:border-amber-300/60"
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => timer.setSoundEnabled(!timer.soundEnabled)}
              title={timer.soundEnabled ? 'Mute chime' : 'Enable chime'}
              className="rounded-xl border border-white/15 bg-white/10 p-2 text-amber-200 hover:bg-white/20 transition-colors"
            >
              {timer.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            {onExpandFullscreen && (
              <button
                type="button"
                onClick={onExpandFullscreen}
                title="Project fullscreen for whiteboard"
                className="rounded-xl border border-amber-300/40 bg-amber-400/15 p-2 text-amber-200 hover:bg-amber-400/25 transition-colors"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close timer drawer"
                className="rounded-xl border border-white/15 bg-white/10 p-2 text-slate-200 hover:bg-white/20 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* 6 Vibrant Luxurious Preset Buttons: 1, 2, 3, 5, 10, 15 minutes */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {LUXURY_TIMER_PRESETS.map((preset) => {
            const isSelected = timer.activePreset.minutes === preset.minutes;
            return (
              <button
                key={preset.minutes}
                type="button"
                onClick={() => timer.selectPreset(preset.minutes, false)}
                className={`relative rounded-xl px-2.5 py-2 text-xs font-extrabold tracking-wide transition-all whitespace-nowrap ${
                  isSelected
                    ? `bg-gradient-to-r ${preset.gradient} text-slate-950 shadow-lg shadow-amber-500/25 ring-2 ring-amber-200/80`
                    : 'border border-white/15 bg-white/8 text-violet-100 hover:border-amber-300/60 hover:bg-white/15 hover:text-white'
                }`}
              >
                {preset.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Luminous Radial Countdown Dial */}
        <div className="flex flex-col items-center justify-center py-1">
          <div className="relative flex items-center justify-center">
            <svg
              width={ringSize}
              height={ringSize}
              viewBox={`0 0 ${ringSize} ${ringSize}`}
              className="-rotate-90 drop-shadow-[0_0_24px_rgba(251,191,36,0.28)]"
            >
              <defs>
                <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop
                    offset="0%"
                    stopColor={isFinished ? '#F43F5E' : isFinalMinute ? '#FB923C' : timer.activePreset.ringStart}
                  />
                  <stop
                    offset="50%"
                    stopColor={isFinished ? '#EC4899' : isFinalMinute ? '#FBBF24' : timer.activePreset.ringMid}
                  />
                  <stop
                    offset="100%"
                    stopColor={isFinished ? '#FBBF24' : isFinalMinute ? '#FDE047' : timer.activePreset.ringEnd}
                  />
                </linearGradient>
              </defs>
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                fill="none"
                stroke="rgba(255,255,255,0.10)"
                strokeWidth={strokeWidth}
              />
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                fill="none"
                stroke={`url(#${gradId})`}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                style={{ transition: 'stroke-dashoffset 0.55s ease-out' }}
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span
                className={`font-mono font-black tracking-tight tabular-nums ${
                  compact ? 'text-4xl' : 'text-5xl sm:text-6xl'
                } ${
                  isFinished
                    ? 'text-rose-300'
                    : isFinalMinute
                      ? 'text-amber-300'
                      : 'bg-gradient-to-b from-white via-amber-50 to-amber-200 bg-clip-text text-transparent'
                }`}
              >
                {timer.formattedClock}
              </span>
              <span className="mt-1 text-[11px] font-semibold text-violet-200/85">
                {isFinished
                  ? 'Time Complete'
                  : timer.isRunning
                    ? 'In Progress'
                    : 'Ready'}
              </span>
            </div>
          </div>

          <p className="mt-2 text-center text-xs font-medium text-violet-100/85">
            {isFinished
              ? 'Time is up — hands off keyboards and eyes to the interactive board.'
              : timer.isRunning
                ? 'Stay focused on your Computing goal — timer is live.'
                : 'Select 1, 2, 3, 5, 10, or 15 minutes and press Start.'}
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={timer.toggleRunning}
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-6 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/25 hover:brightness-105 transition-all"
          >
            {timer.isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{timer.isRunning ? 'Pause' : isFinished ? 'Restart' : 'Start Timer'}</span>
          </button>

          <button
            type="button"
            onClick={timer.addOneMinute}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-fuchsia-300/40 bg-fuchsia-500/20 px-4 py-2.5 text-xs font-bold text-fuchsia-100 hover:bg-fuchsia-500/30 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>+1 Min</span>
          </button>

          <button
            type="button"
            onClick={timer.reset}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface LuxuryTimerFullscreenModalProps {
  timer: ClassroomTimerController;
  open: boolean;
  onClose: () => void;
}

export function LuxuryTimerFullscreenModal({
  timer,
  open,
  onClose,
}: LuxuryTimerFullscreenModalProps) {
  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isFinished = timer.secondsLeft === 0;
  const isFinalMinute = timer.secondsLeft > 0 && timer.secondsLeft <= 60;
  const ringRadius = 152;
  const ringSize = 340;
  const circumference = 2 * Math.PI * ringRadius;
  const dashOffset = circumference * (1 - timer.progressRatio);

  return (
    <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-gradient-to-br from-[#0B041A] via-[#1C0B3F] to-[#070E22] p-6 text-white no-print">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-10 right-16 h-96 w-96 rounded-full bg-fuchsia-600/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-10 left-16 h-96 w-96 rounded-full bg-amber-400/20 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-4xl flex flex-col items-center gap-7">
        {/* Top Bar */}
        <div className="w-full flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
            <Timer className="h-4 w-4" />
            <span>Newton International School West Bay · Computing Lab</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => timer.setSoundEnabled(!timer.soundEnabled)}
              className="rounded-xl border border-white/20 bg-white/10 p-2.5 text-amber-200 hover:bg-white/20"
              title={timer.soundEnabled ? 'Mute chime' : 'Enable chime'}
            >
              {timer.soundEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-300/40 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20"
            >
              <Minimize2 className="h-4 w-4" />
              <span>Exit Fullscreen</span>
            </button>
          </div>
        </div>

        <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-center bg-gradient-to-r from-amber-200 via-white to-fuchsia-200 bg-clip-text text-transparent">
          {timer.customLabel}
        </h2>

        {/* Giant Luminous Whiteboard Dial */}
        <div className="relative flex items-center justify-center">
          <svg
            width={ringSize}
            height={ringSize}
            viewBox={`0 0 ${ringSize} ${ringSize}`}
            className="-rotate-90 drop-shadow-[0_0_40px_rgba(251,191,36,0.35)]"
          >
            <defs>
              <linearGradient id="luxe-ring-fullscreen" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop
                  offset="0%"
                  stopColor={isFinished ? '#F43F5E' : isFinalMinute ? '#FB923C' : timer.activePreset.ringStart}
                />
                <stop
                  offset="50%"
                  stopColor={isFinished ? '#EC4899' : isFinalMinute ? '#FBBF24' : timer.activePreset.ringMid}
                />
                <stop
                  offset="100%"
                  stopColor={isFinished ? '#FBBF24' : isFinalMinute ? '#FDE047' : timer.activePreset.ringEnd}
                />
              </linearGradient>
            </defs>
            <circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={ringRadius}
              fill="none"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth={16}
            />
            <circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={ringRadius}
              fill="none"
              stroke="url(#luxe-ring-fullscreen)"
              strokeWidth={16}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 0.55s ease-out' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span
              className={`font-mono text-7xl sm:text-8xl font-black tracking-tight tabular-nums ${
                isFinished
                  ? 'text-rose-300'
                  : isFinalMinute
                    ? 'text-amber-300'
                    : 'bg-gradient-to-b from-white via-amber-50 to-amber-200 bg-clip-text text-transparent'
              }`}
            >
              {timer.formattedClock}
            </span>
          </div>
        </div>

        {/* 6 Luxury Presets */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {LUXURY_TIMER_PRESETS.map((preset) => {
            const isSelected = timer.activePreset.minutes === preset.minutes;
            return (
              <button
                key={preset.minutes}
                type="button"
                onClick={() => timer.selectPreset(preset.minutes, false)}
                className={`rounded-2xl px-4 py-2.5 text-sm font-extrabold transition-all ${
                  isSelected
                    ? `bg-gradient-to-r ${preset.gradient} text-slate-950 shadow-xl ring-2 ring-amber-200`
                    : 'border border-white/20 bg-white/10 text-violet-100 hover:border-amber-300/60 hover:bg-white/20'
                }`}
              >
                {preset.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Big Playback Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={timer.toggleRunning}
            className="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-8 py-3.5 text-base font-extrabold text-slate-950 shadow-xl shadow-amber-500/30 hover:brightness-105"
          >
            {timer.isRunning ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            <span>{timer.isRunning ? 'Pause Timer' : isFinished ? 'Restart' : 'Start Timer'}</span>
          </button>
          <button
            type="button"
            onClick={timer.addOneMinute}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-fuchsia-300/40 bg-fuchsia-500/20 px-5 py-3.5 text-sm font-bold text-fuchsia-100 hover:bg-fuchsia-500/30"
          >
            <Plus className="h-4 w-4" />
            <span>+1 Min</span>
          </button>
          <button
            type="button"
            onClick={timer.reset}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-white/20 bg-white/10 px-5 py-3.5 text-sm font-bold text-white hover:bg-white/20"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </div>
  );
}
