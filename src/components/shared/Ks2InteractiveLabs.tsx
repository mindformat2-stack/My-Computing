import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Film,
  Globe,
  Mic,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Thermometer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { type MouseEvent as ReactMouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import { PrismSelect } from './PrismSelect';
import { magicSoundFx } from '../../utils/magicSoundFx';

/* ============================================================================
 * 1. YEAR 4 AUDIO PRODUCTION — INTERACTIVE MULTI-TRACK PODCAST LAB
 * ============================================================================ */
interface AudioTrackState {
  id: 'voice' | 'music' | 'sfx';
  label: string;
  roleLabel: string;
  colour: string;
  rmsColour: string;
  bgClass: string;
  volume: number;
  fadeIn: boolean;
  fadeOut: boolean;
  muted: boolean;
  /** Deterministic high-resolution sample envelope (0..1) mimicking real recordings */
  envelope: number[];
}

const WAVEFORM_SAMPLES = 160;
const TOTAL_DURATION_SEC = 16;

function seededNoise(index: number, seed: number): number {
  const x = Math.sin(index * 12.9898 + seed * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function buildVoiceEnvelope(count: number): number[] {
  // Natural speech bursts (phrases + syllable modulation + quiet breath pauses)
  const phrases: Array<[number, number, number]> = [
    [0.08, 0.24, 0.9],
    [0.27, 0.48, 0.98],
    [0.52, 0.67, 0.85],
    [0.71, 0.89, 0.94],
  ];
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    let level = 0.025 + seededNoise(i, 3) * 0.02;
    for (const [start, end, peak] of phrases) {
      if (t >= start && t <= end) {
        const local = (t - start) / (end - start);
        const phraseShape = Math.sin(Math.PI * local) ** 0.55;
        const syllable = 0.45 + 0.55 * Math.abs(Math.sin(local * Math.PI * 6.5));
        const micro = 0.62 + 0.38 * seededNoise(i, 11);
        level = Math.max(level, peak * phraseShape * syllable * micro);
      }
    }
    return Number(Math.min(1, level).toFixed(3));
  });
}

function buildMusicEnvelope(count: number): number[] {
  // Steady rhythmic bed music with soft chord swells and gentle beat transients
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const beat = Math.exp(-((i % 10) / 3.4));
    const swell = 0.56 + 0.16 * Math.sin(t * Math.PI * 4);
    const shimmer = 0.78 + 0.22 * seededNoise(i, 29);
    const level = Math.min(0.9, (swell + beat * 0.22) * shimmer);
    return Number(level.toFixed(3));
  });
}

function buildSfxEnvelope(count: number): number[] {
  // Opening bell chime (t ≈ 0.02) and closing sparkle chime (t ≈ 0.80) with clean silence between
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    let level = 0.015 + seededNoise(i, 41) * 0.01;
    if (t >= 0.01 && t < 0.24) {
      const dt = (t - 0.01) / 0.23;
      const chime = Math.exp(-dt * 4.2) * (0.78 + 0.22 * Math.abs(Math.sin(dt * Math.PI * 10)));
      level = Math.max(level, chime * 0.96);
    }
    if (t >= 0.79 && t <= 0.98) {
      const dt = (t - 0.79) / 0.19;
      const chime = Math.exp(-dt * 4.6) * (0.76 + 0.24 * Math.abs(Math.sin(dt * Math.PI * 9)));
      level = Math.max(level, chime * 0.88);
    }
    return Number(Math.min(1, level).toFixed(3));
  });
}

const INITIAL_AUDIO_TRACKS: AudioTrackState[] = [
  {
    id: 'voice',
    label: 'Track 1 · Presenter Voice',
    roleLabel: 'Mono · 44.1 kHz',
    colour: '#C83E25',
    rmsColour: '#F07157',
    bgClass: 'border-strand-media/35 bg-white dark:bg-slate-900',
    volume: 90,
    fadeIn: false,
    fadeOut: false,
    muted: false,
    envelope: buildVoiceEnvelope(WAVEFORM_SAMPLES),
  },
  {
    id: 'music',
    label: 'Track 2 · Intro & Bed Music',
    roleLabel: 'Stereo · 44.1 kHz',
    colour: '#1E46B8',
    rmsColour: '#6088F5',
    bgClass: 'border-strand-systems/35 bg-white dark:bg-slate-900',
    volume: 35,
    fadeIn: true,
    fadeOut: true,
    muted: false,
    envelope: buildMusicEnvelope(WAVEFORM_SAMPLES),
  },
  {
    id: 'sfx',
    label: 'Track 3 · Chime & SFX',
    roleLabel: 'Stereo · 44.1 kHz',
    colour: '#0B6E56',
    rmsColour: '#2FB996',
    bgClass: 'border-strand-programming/35 bg-white dark:bg-slate-900',
    volume: 60,
    fadeIn: false,
    fadeOut: true,
    muted: false,
    envelope: buildSfxEnvelope(WAVEFORM_SAMPLES),
  },
];

function buildBipolarWaveformPaths(
  envelope: number[],
  volume: number,
  fadeIn: boolean,
  fadeOut: boolean,
  muted: boolean,
  width: number,
  height: number
): {
  peakPath: string;
  rmsPath: string;
  clippedPoints: boolean;
  fadeInPath: string | null;
  fadeOutPath: string | null;
} {
  const midY = height / 2;
  const maxAmp = midY - 4;
  const fadeSamples = Math.round(envelope.length * 0.14);
  const stepX = width / (envelope.length - 1);

  const upperPeak: string[] = [];
  const lowerPeak: string[] = [];
  const upperRms: string[] = [];
  const lowerRms: string[] = [];
  let clippedPoints = false;

  for (let i = 0; i < envelope.length; i += 1) {
    const x = (i * stepX).toFixed(1);
    const fadeInGain = fadeIn && i < fadeSamples ? i / Math.max(1, fadeSamples) : 1;
    const fadeOutGain =
      fadeOut && i >= envelope.length - fadeSamples
        ? (envelope.length - 1 - i) / Math.max(1, fadeSamples)
        : 1;
    const gain = muted ? 0 : (volume / 100) * fadeInGain * fadeOutGain;
    // Fast alternating carrier gives fine authentic spike detail inside the amplitude envelope
    const spikeJitter = 0.72 + 0.28 * Math.abs(Math.sin(i * 1.9 + envelope[i] * 7.3));
    const rawPeak = envelope[i] * gain * spikeJitter;
    if (!muted && rawPeak > 0.94) clippedPoints = true;
    const clampedPeak = Math.min(1, Math.max(muted ? 0.015 : 0.02, rawPeak));
    const rmsAmp = Math.min(clampedPeak * 0.6, clampedPeak * (0.48 + 0.16 * (i % 2)));

    upperPeak.push(`${x},${(midY - clampedPeak * maxAmp).toFixed(1)}`);
    lowerPeak.unshift(`${x},${(midY + clampedPeak * maxAmp).toFixed(1)}`);
    upperRms.push(`${x},${(midY - rmsAmp * maxAmp).toFixed(1)}`);
    lowerRms.unshift(`${x},${(midY + rmsAmp * maxAmp).toFixed(1)}`);
  }

  const fadeEndX = (fadeSamples * stepX).toFixed(1);
  const fadeOutStartX = ((envelope.length - 1 - fadeSamples) * stepX).toFixed(1);

  return {
    peakPath: `M ${upperPeak.join(' L ')} L ${lowerPeak.join(' L ')} Z`,
    rmsPath: `M ${upperRms.join(' L ')} L ${lowerRms.join(' L ')} Z`,
    clippedPoints,
    fadeInPath: fadeIn ? `M 0,${height - 2} L ${fadeEndX},4` : null,
    fadeOutPath: fadeOut ? `M ${fadeOutStartX},4 L ${width},${height - 2}` : null,
  };
}

function formatTrackTime(progress01: number): string {
  const sec = Math.max(0, Math.min(TOTAL_DURATION_SEC, progress01 * TOTAL_DURATION_SEC));
  return `0:${String(Math.floor(sec)).padStart(2, '0')}.${Math.floor((sec % 1) * 10)}`;
}

export function InteractiveAudioPodcastLab() {
  const [tracks, setTracks] = useState<AudioTrackState[]>(INITIAL_AUDIO_TRACKS);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playProgress, setPlayProgress] = useState(0); // 0..1 continuous playhead
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setPlayProgress((prev) => {
        const next = prev + 0.015;
        if (next >= 1) {
          setIsPlaying(false);
          return 0;
        }
        return next;
      });
    }, 60);
    return () => window.clearInterval(id);
  }, [isPlaying]);

  const updateTrack = (
    id: AudioTrackState['id'],
    patch: Partial<AudioTrackState>
  ) => {
    setTracks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...patch } : t))
    );
  };

  const playPreviewChime = () => {
    setPlayProgress(0);
    setIsPlaying(true);
    if (magicSoundFx.isMuted()) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const masterVol = magicSoundFx.getVolume();
      const now = ctx.currentTime;
      const voice = tracks.find((t) => t.id === 'voice');
      const music = tracks.find((t) => t.id === 'music');
      const sfx = tracks.find((t) => t.id === 'sfx');

      const playTone = (
        freq: number,
        startOffset: number,
        duration: number,
        gainLevel: number,
        type: OscillatorType
      ) => {
        const scaled = gainLevel * masterVol;
        if (scaled <= 0.005) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.001, now + startOffset);
        gain.gain.linearRampToValueAtTime(scaled, now + startOffset + 0.04);
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          now + startOffset + duration
        );
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + duration + 0.02);
      };

      if (sfx && !sfx.muted) {
        playTone(880, 0, 0.28, (sfx.volume / 100) * 0.14, 'triangle');
        playTone(1174.66, 0.12, 0.32, (sfx.volume / 100) * 0.12, 'triangle');
      }
      if (music && !music.muted) {
        playTone(261.63, 0.18, 0.85, (music.volume / 100) * 0.1, 'sine');
        playTone(329.63, 0.28, 0.75, (music.volume / 100) * 0.08, 'sine');
      }
      if (voice && !voice.muted) {
        playTone(440, 0.35, 0.35, (voice.volume / 100) * 0.12, 'sine');
        playTone(493.88, 0.72, 0.35, (voice.volume / 100) * 0.12, 'sine');
      }
    } catch {
      // Safe no-op if Web Audio is blocked in headless/muted browser
    }
  };

  const handleSeekFromWaveform = (event: ReactMouseEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = (event.clientX - rect.left) / rect.width;
    setPlayProgress(Math.max(0, Math.min(1, ratio)));
  };

  const voice = tracks.find((t) => t.id === 'voice')!;
  const music = tracks.find((t) => t.id === 'music')!;
  const sfx = tracks.find((t) => t.id === 'sfx')!;

  const checklist = [
    {
      label: 'Voice track is audible & clear (≥ 70% and not muted)',
      passed: !voice.muted && voice.volume >= 70,
    },
    {
      label: 'Background music is ducked below voice (≤ 45% or muted)',
      passed: music.muted || music.volume <= 45,
    },
    {
      label: 'Music has smooth Fade-In and Fade-Out enabled',
      passed: music.fadeIn && music.fadeOut,
    },
    {
      label: 'SFX chime is balanced (not overpowering voice)',
      passed: sfx.muted || sfx.volume <= voice.volume,
    },
  ];
  const passedCount = checklist.filter((c) => c.passed).length;

  const svgWidth = 640;
  const svgHeight = 76;
  const playheadX = (playProgress * svgWidth).toFixed(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-ink-primary dark:text-slate-100">
          <Mic className="h-4 w-4 text-strand-media" />
          <span>Multi-Track Audio Waveform Studio</span>
          <span className="hidden sm:inline font-mono text-xs font-semibold text-ink-secondary dark:text-slate-400 tabular-nums">
            · {formatTrackTime(playProgress)} / 0:{TOTAL_DURATION_SEC}.0
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={isPlaying ? () => setIsPlaying(false) : playPreviewChime}
            className="studio-btn-primary min-h-[44px] px-4 text-xs whitespace-nowrap"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                Stop Preview
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                Play Mix Preview
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setPlayProgress(0);
              setTracks(INITIAL_AUDIO_TRACKS);
            }}
            className="studio-btn-secondary min-h-[44px] px-3.5 text-xs whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Mix
          </button>
        </div>
      </div>

      {/* Shared Audacity-style Timeline Ruler */}
      <div className="hidden sm:grid sm:grid-cols-12 items-end gap-3 px-1">
        <div className="sm:col-span-4 text-xs font-mono font-bold text-slate-600 dark:text-slate-400">
          Track Controls · Gain
        </div>
        <div className="sm:col-span-8 flex items-center justify-between border-b border-slate-300 dark:border-slate-700 pb-1 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
          <span>0:00</span>
          <span>0:04</span>
          <span>0:08</span>
          <span>0:12</span>
          <span>0:16</span>
        </div>
      </div>

      {/* 3 Tracks with Realistic Continuous Bipolar Sound Waveforms */}
      <div className="space-y-3">
        {tracks.map((track) => {
          const wave = buildBipolarWaveformPaths(
            track.envelope,
            track.volume,
            track.fadeIn,
            track.fadeOut,
            track.muted,
            svgWidth,
            svgHeight
          );
          return (
            <div
              key={track.id}
              className={`rounded-xl border p-3 transition-opacity ${track.bgClass} ${
                track.muted ? 'opacity-65' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: track.colour }}
                    aria-hidden="true"
                  />
                  <span className="font-display text-xs sm:text-sm font-extrabold text-ink-primary dark:text-slate-100">
                    {track.label}
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    · {track.roleLabel}
                  </span>
                  <span className="font-mono text-xs font-bold text-ink-secondary dark:text-slate-300 tabular-nums">
                    {track.muted ? 'MUTED' : `${track.volume}%`}
                  </span>
                  {wave.clippedPoints && (
                    <span className="font-mono text-xs font-bold text-red-700 dark:text-red-400">
                      · Clipping risk
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 sm:flex items-center gap-1.5 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => updateTrack(track.id, { fadeIn: !track.fadeIn })}
                    className={`min-h-[44px] sm:min-h-[34px] rounded-lg border px-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                      track.fadeIn
                        ? 'border-strand-systems bg-strand-systems text-white'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    Fade-In
                  </button>
                  <button
                    type="button"
                    onClick={() => updateTrack(track.id, { fadeOut: !track.fadeOut })}
                    className={`min-h-[44px] sm:min-h-[34px] rounded-lg border px-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                      track.fadeOut
                        ? 'border-strand-systems bg-strand-systems text-white'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    Fade-Out
                  </button>
                  <button
                    type="button"
                    onClick={() => updateTrack(track.id, { muted: !track.muted })}
                    aria-label={`${track.muted ? 'Unmute' : 'Mute'} ${track.label}`}
                    className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                      track.muted
                        ? 'border-red-600 bg-strand-media text-white'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    {track.muted ? (
                      <VolumeX className="h-3.5 w-3.5" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                    <span>{track.muted ? 'Muted' : 'Mute'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3">
                <div className="sm:col-span-4 flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                    <label htmlFor={`audio-vol-${track.id}`}>Volume</label>
                    <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {track.muted ? '−∞ dB' : `${Math.round((track.volume / 100) * 24 - 24)} dB`}
                    </span>
                  </div>
                  <input
                    id={`audio-vol-${track.id}`}
                    type="range"
                    min={0}
                    max={100}
                    value={track.volume}
                    disabled={track.muted}
                    onChange={(e) =>
                      updateTrack(track.id, { volume: Number(e.target.value) })
                    }
                    className="w-full accent-strand-systems"
                  />
                </div>

                {/* Authentic Bipolar Sound Waveform Lane (click to seek playhead) */}
                <div className="sm:col-span-8">
                  <div className="flex items-stretch rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 overflow-hidden">
                    <div
                      aria-hidden="true"
                      className="flex shrink-0 flex-col justify-between border-r border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900 px-1.5 py-0.5 font-mono text-xs leading-none text-slate-600 dark:text-slate-400 tabular-nums select-none text-right"
                    >
                      <span>+1.0</span>
                      <span>0.0</span>
                      <span>−1.0</span>
                    </div>
                    <svg
                      viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                      preserveAspectRatio="none"
                      role="img"
                      aria-label={`${track.label} sound waveform at ${track.muted ? 'muted' : `${track.volume}%`} volume`}
                      onClick={handleSeekFromWaveform}
                      className="block h-[76px] min-w-0 flex-1 cursor-pointer select-none"
                    >
                      {/* Subtle quarter-timeline gridlines */}
                      {[0.25, 0.5, 0.75].map((ratio) => (
                        <line
                          key={ratio}
                          x1={svgWidth * ratio}
                          y1={0}
                          x2={svgWidth * ratio}
                          y2={svgHeight}
                          stroke="currentColor"
                          className="text-slate-200 dark:text-slate-800"
                          strokeWidth={1}
                        />
                      ))}
                      {/* Subtle amplitude headroom guide lines */}
                      <line
                        x1={0}
                        y1={svgHeight * 0.25}
                        x2={svgWidth}
                        y2={svgHeight * 0.25}
                        stroke="currentColor"
                        className="text-slate-200/80 dark:text-slate-800/80"
                        strokeDasharray="3 4"
                        strokeWidth={1}
                      />
                      <line
                        x1={0}
                        y1={svgHeight * 0.75}
                        x2={svgWidth}
                        y2={svgHeight * 0.75}
                        stroke="currentColor"
                        className="text-slate-200/80 dark:text-slate-800/80"
                        strokeDasharray="3 4"
                        strokeWidth={1}
                      />
                      {/* Zero-crossing centre axis */}
                      <line
                        x1={0}
                        y1={svgHeight / 2}
                        x2={svgWidth}
                        y2={svgHeight / 2}
                        stroke="currentColor"
                        className="text-slate-400 dark:text-slate-600"
                        strokeWidth={1}
                      />
                      {/* Outer peak waveform silhouette */}
                      <path
                        d={wave.peakPath}
                        fill={track.muted ? '#94A3B8' : track.colour}
                        fillOpacity={track.muted ? 0.35 : 0.88}
                      />
                      {/* Inner RMS loudness body */}
                      <path
                        d={wave.rmsPath}
                        fill={track.muted ? '#CBD5E1' : track.rmsColour}
                        fillOpacity={track.muted ? 0.45 : 0.85}
                      />
                      {/* Fade-In / Fade-Out envelope guides */}
                      {wave.fadeInPath && (
                        <path
                          d={wave.fadeInPath}
                          fill="none"
                          stroke="#D98A16"
                          strokeWidth={2}
                          strokeDasharray="4 3"
                        />
                      )}
                      {wave.fadeOutPath && (
                        <path
                          d={wave.fadeOutPath}
                          fill="none"
                          stroke="#D98A16"
                          strokeWidth={2}
                          strokeDasharray="4 3"
                        />
                      )}
                      {/* Live playhead cursor */}
                      <line
                        x1={playheadX}
                        y1={0}
                        x2={playheadX}
                        y2={svgHeight}
                        stroke="#D98A16"
                        strokeWidth={2.5}
                      />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Podcast Quality Checklist */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-900 p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-ink-primary dark:text-slate-100">
            Podcast Quality Checklist
          </span>
          <span
            className={`font-mono text-xs font-bold tabular-nums ${
              passedCount === checklist.length
                ? 'text-emerald-800 dark:text-emerald-400'
                : 'text-amber-800 dark:text-amber-400'
            }`}
          >
            {passedCount}/{checklist.length} Ready for Broadcast
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
          {checklist.map((item) => (
            <div
              key={item.label}
              className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium ${
                item.passed
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
              }`}
            >
              {item.passed ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-strand-programming" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-strand-data-deep dark:text-amber-400" />
              )}
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. YEAR 5 VIDEO PRODUCTION — INTERACTIVE VIDEO STORYBOARD & TIMELINE LAB
 * ============================================================================ */
type ShotAngle = 'Wide' | 'Mid' | 'Close-Up';
type SceneTransition = 'Hard Cut' | 'Crossfade' | 'Slide';

interface StoryboardScene {
  id: string;
  title: string;
  caption: string;
  angle: ShotAngle;
  durationSec: number;
  transitionAfter: SceneTransition;
  accent: string;
}

const INITIAL_SCENES: StoryboardScene[] = [
  {
    id: 'sc1',
    title: 'Welcome to NIS Lab',
    caption: 'Show the whole Computing lab so viewers know the setting.',
    angle: 'Wide',
    durationSec: 4,
    transitionAfter: 'Crossfade',
    accent: '#2554D4',
  },
  {
    id: 'sc2',
    title: 'Presenter Intro',
    caption: 'Frame head & shoulders clearly with steady eye contact.',
    angle: 'Mid',
    durationSec: 5,
    transitionAfter: 'Hard Cut',
    accent: '#E04E32',
  },
  {
    id: 'sc3',
    title: 'Micro:bit Close-Up',
    caption: 'Zoom in closely so viewers can read the glowing LEDs.',
    angle: 'Close-Up',
    durationSec: 4,
    transitionAfter: 'Slide',
    accent: '#0F8B6D',
  },
];

export function InteractiveVideoStoryboardLab() {
  const [scenes, setScenes] = useState<StoryboardScene[]>(INITIAL_SCENES);
  const [isPlaying, setIsPlaying] = useState(false);
  const [scrubberSec, setScrubberSec] = useState(0);

  const totalDuration = useMemo(
    () => scenes.reduce((sum, s) => sum + s.durationSec, 0),
    [scenes]
  );

  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setScrubberSec((prev) => {
        if (prev + 0.5 >= totalDuration) {
          setIsPlaying(false);
          return 0;
        }
        return Number((prev + 0.5).toFixed(1));
      });
    }, 300);
    return () => window.clearInterval(id);
  }, [isPlaying, totalDuration]);

  const activeSceneInfo = useMemo(() => {
    let cursor = 0;
    for (let i = 0; i < scenes.length; i++) {
      const end = cursor + scenes[i].durationSec;
      if (scrubberSec < end || i === scenes.length - 1) {
        return { scene: scenes[i], index: i };
      }
      cursor = end;
    }
    return { scene: scenes[0], index: 0 };
  }, [scenes, scrubberSec]);

  const moveScene = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= scenes.length) return;
    setScenes((prev) => {
      const copy = [...prev];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  const updateScene = (id: string, patch: Partial<StoryboardScene>) => {
    setScenes((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-ink-primary">
          <Film className="h-4 w-4 text-strand-media" />
          <span>Interactive Video Storyboard &amp; Timeline Editor</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold text-strand-systems tabular-nums">
            Total Runtime: {totalDuration}s
          </span>
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="studio-btn-primary py-1.5 px-3 text-xs whitespace-nowrap"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                Pause
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                Preview Cut
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setScrubberSec(0);
              setScenes(INITIAL_SCENES);
            }}
            className="studio-btn-secondary py-1.5 px-2.5 text-xs whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Live Preview Monitor + Animated Scrubber */}
      <div className="rounded-xl border-2 border-ink-primary/15 bg-ink-primary p-4 text-white space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <span className="text-amber-300 font-bold">
            MONITOR · SCENE {activeSceneInfo.index + 1}: {activeSceneInfo.scene.title}
          </span>
          <span className="rounded bg-white/10 px-2 py-0.5 font-bold text-emerald-300">
            {activeSceneInfo.scene.angle.toUpperCase()} SHOT · {scrubberSec.toFixed(1)}s / {totalDuration}s
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-5 flex items-center justify-center rounded-lg bg-slate-900 border border-white/15 h-24 relative overflow-hidden">
            <div
              className="transition-all duration-300 flex items-center justify-center rounded-lg font-mono text-xs font-bold text-white"
              style={{
                backgroundColor: activeSceneInfo.scene.accent,
                width:
                  activeSceneInfo.scene.angle === 'Wide'
                    ? '46%'
                    : activeSceneInfo.scene.angle === 'Mid'
                      ? '68%'
                      : '88%',
                height:
                  activeSceneInfo.scene.angle === 'Wide'
                    ? '48%'
                    : activeSceneInfo.scene.angle === 'Mid'
                      ? '68%'
                      : '84%',
              }}
            >
              {activeSceneInfo.scene.angle} Frame
            </div>
          </div>
          <div className="sm:col-span-7 space-y-2">
            <p className="text-xs sm:text-sm font-semibold text-slate-100">
              {activeSceneInfo.scene.caption}
            </p>
            <p className="text-xs font-mono text-slate-300">
              Next Transition:{' '}
              <strong className="text-amber-300">
                {activeSceneInfo.scene.transitionAfter}
              </strong>
            </p>
            <input
              type="range"
              min={0}
              max={totalDuration}
              step={0.5}
              value={Math.min(scrubberSec, totalDuration)}
              aria-label="Preview timeline scrubber"
              onChange={(e) => {
                setIsPlaying(false);
                setScrubberSec(Number(e.target.value));
              }}
              className="w-full accent-amber-400"
            />
          </div>
        </div>
      </div>

      {/* Reorderable Scene Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {scenes.map((scene, idx) => {
          const isCurrent = activeSceneInfo.scene.id === scene.id;
          return (
            <div
              key={scene.id}
              className={`rounded-xl border-2 p-3 space-y-2.5 bg-white transition-all ${
                isCurrent
                  ? 'border-strand-systems ring-2 ring-strand-systems/20'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-mono text-xs font-extrabold text-strand-systems">
                  Scene {idx + 1} · {scene.durationSec}s
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveScene(idx, -1)}
                    aria-label={`Move ${scene.title} earlier`}
                    className="rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                  >
                    <ArrowLeft className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === scenes.length - 1}
                    onClick={() => moveScene(idx, 1)}
                    aria-label={`Move ${scene.title} later`}
                    className="rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                  >
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <p className="font-display text-xs font-extrabold text-ink-primary">
                {scene.title}
              </p>

              {/* Shot Angle */}
              <div className="flex items-center gap-1">
                {(['Wide', 'Mid', 'Close-Up'] as const).map((angle) => (
                  <button
                    key={angle}
                    type="button"
                    onClick={() => updateScene(scene.id, { angle })}
                    className={`flex-1 rounded-lg border px-1.5 py-1 text-xs font-bold transition-colors ${
                      scene.angle === angle
                        ? 'border-ink-primary bg-ink-primary text-white'
                        : 'border-slate-200 bg-canvas text-slate-700'
                    }`}
                  >
                    {angle}
                  </button>
                ))}
              </div>

              {/* Trim Duration */}
              <div>
                <label className="flex justify-between text-xs font-bold text-slate-600">
                  <span>Trim Length</span>
                  <span className="font-mono">{scene.durationSec}s</span>
                </label>
                <input
                  type="range"
                  min={2}
                  max={8}
                  value={scene.durationSec}
                  onChange={(e) =>
                    updateScene(scene.id, { durationSec: Number(e.target.value) })
                  }
                  className="mt-0.5 w-full accent-strand-media"
                />
              </div>

              {/* Transition */}
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                <span className="text-xs font-bold text-slate-500">Transition:</span>
                <PrismSelect
                  value={scene.transitionAfter}
                  onChange={(e) =>
                    updateScene(scene.id, {
                      transitionAfter: e.target.value as SceneTransition,
                    })
                  }
                  className="rounded-lg border border-slate-300 bg-canvas px-2 py-0.5 text-xs font-bold text-slate-800"
                >
                  <option value="Hard Cut">Hard Cut</option>
                  <option value="Crossfade">Crossfade</option>
                  <option value="Slide">Slide</option>
                </PrismSelect>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. YEAR 5/6 MICRO:BIT & PHYSICAL COMPUTING SIMULATOR
 * ============================================================================ */
const MICROBIT_PATTERNS = {
  sun: [
    1, 0, 1, 0, 1,
    0, 1, 1, 1, 0,
    1, 1, 1, 1, 1,
    0, 1, 1, 1, 0,
    1, 0, 1, 0, 1,
  ],
  heart: [
    0, 1, 0, 1, 0,
    1, 1, 1, 1, 1,
    1, 1, 1, 1, 1,
    0, 1, 1, 1, 0,
    0, 0, 1, 0, 0,
  ],
  check: [
    0, 0, 0, 0, 1,
    0, 0, 0, 1, 0,
    1, 0, 1, 0, 0,
    0, 1, 0, 0, 0,
    0, 0, 0, 0, 0,
  ],
  alert: [
    0, 0, 1, 0, 0,
    0, 0, 1, 0, 0,
    0, 0, 1, 0, 0,
    0, 0, 0, 0, 0,
    0, 0, 1, 0, 0,
  ],
  moon: [
    0, 1, 1, 0, 0,
    1, 1, 0, 0, 0,
    1, 1, 0, 0, 0,
    1, 1, 0, 0, 0,
    0, 1, 1, 0, 0,
  ],
  smile: [
    0, 1, 0, 1, 0,
    0, 1, 0, 1, 0,
    0, 0, 0, 0, 0,
    1, 0, 0, 0, 1,
    0, 1, 1, 1, 0,
  ],
};

type MicrobitPresetId = 'qatar-sun' | 'step-counter' | 'heat-guard' | 'mood-badge';

const MICROBIT_PRESETS: Array<{
  id: MicrobitPresetId;
  title: string;
  rule: string;
}> = [
  {
    id: 'qatar-sun',
    title: 'Qatar Sun Light Alarm',
    rule: 'IF light_level > 180 THEN show Sun Alarm ELSE show Shade Moon',
  },
  {
    id: 'step-counter',
    title: 'Shake Step Counter',
    rule: 'ON shake -> change steps by +1 · Button B resets steps to 0',
  },
  {
    id: 'heat-guard',
    title: 'Playground Heat Guard',
    rule: 'IF temperature >= 38°C THEN show Warning (!) ELSE show Tick (✓)',
  },
  {
    id: 'mood-badge',
    title: 'Button A/B Mood Badge',
    rule: 'Button A -> Heart · Button B -> Happy Smile · Tap LEDs to draw!',
  },
];

export function InteractiveMicrobitSimulator() {
  const [preset, setPreset] = useState<MicrobitPresetId>('qatar-sun');
  const [leds, setLeds] = useState<number[]>(MICROBIT_PATTERNS.sun);
  const [lightLevel, setLightLevel] = useState(210);
  const [tempC, setTempC] = useState(32);
  const [steps, setSteps] = useState(0);
  const [statusLog, setStatusLog] = useState(
    'Qatar Sun Light Alarm active: High Doha sunlight (210) -> Sun Icon ON!'
  );

  const applyPreset = (id: MicrobitPresetId) => {
    setPreset(id);
    if (id === 'qatar-sun') {
      const bright = lightLevel > 180;
      setLeds(bright ? MICROBIT_PATTERNS.sun : MICROBIT_PATTERNS.moon);
      setStatusLog(
        bright
          ? `Light ${lightLevel} > 180 -> Sun Alarm ON (Remind class to wear hats!)`
          : `Light ${lightLevel} <= 180 -> Shade mode (Moon icon)`
      );
    } else if (id === 'step-counter') {
      setLeds(MICROBIT_PATTERNS.check);
      setStatusLog(`Step Counter ready: ${steps} steps recorded. Tap SHAKE!`);
    } else if (id === 'heat-guard') {
      const hot = tempC >= 38;
      setLeds(hot ? MICROBIT_PATTERNS.alert : MICROBIT_PATTERNS.check);
      setStatusLog(
        hot
          ? `Temperature ${tempC}°C >= 38°C -> Indoor Break Alert (!)`
          : `Temperature ${tempC}°C < 38°C -> Safe Outdoor Play (✓)`
      );
    } else {
      setLeds(MICROBIT_PATTERNS.heart);
      setStatusLog('Mood Badge active: Press Button A, Button B, or click any LED!');
    }
  };

  const handleLightChange = (val: number) => {
    setLightLevel(val);
    if (preset === 'qatar-sun') {
      const bright = val > 180;
      setLeds(bright ? MICROBIT_PATTERNS.sun : MICROBIT_PATTERNS.moon);
      setStatusLog(
        bright
          ? `Light ${val} > 180 -> Sun Alarm ON (Wear sun hats & drink water!)`
          : `Light ${val} <= 180 -> Comfortable Shade (Moon icon)`
      );
    }
  };

  const handleTempChange = (val: number) => {
    setTempC(val);
    if (preset === 'heat-guard') {
      const hot = val >= 38;
      setLeds(hot ? MICROBIT_PATTERNS.alert : MICROBIT_PATTERNS.check);
      setStatusLog(
        hot
          ? `Temperature ${val}°C >= 38°C -> Indoor Break Alert (!)`
          : `Temperature ${val}°C < 38°C -> Safe Outdoor Play (✓)`
      );
    }
  };

  const handleButtonA = () => {
    setLeds(MICROBIT_PATTERNS.heart);
    setStatusLog('INPUT: Button A pressed -> Display Heart LED pattern.');
  };

  const handleButtonB = () => {
    if (preset === 'step-counter') {
      setSteps(0);
      setLeds(MICROBIT_PATTERNS.check);
      setStatusLog('INPUT: Button B pressed -> Reset steps variable to 0.');
    } else {
      setLeds(MICROBIT_PATTERNS.smile);
      setStatusLog('INPUT: Button B pressed -> Display Happy Smile LED pattern.');
    }
  };

  const handleShake = () => {
    const nextSteps = steps + 1;
    setSteps(nextSteps);
    setLeds(nextSteps % 2 === 0 ? MICROBIT_PATTERNS.sun : MICROBIT_PATTERNS.check);
    setStatusLog(`ACCELEROMETER: Shake detected! Steps variable = ${nextSteps}.`);
  };

  const toggleLed = (idx: number) => {
    setLeds((prev) => prev.map((v, i) => (i === idx ? (v ? 0 : 1) : v)));
    setStatusLog(`Custom LED (${Math.floor(idx / 5)}, ${idx % 5}) toggled!`);
  };

  const activePresetMeta =
    MICROBIT_PRESETS.find((p) => p.id === preset) ?? MICROBIT_PRESETS[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-ink-primary">
          <Cpu className="h-4 w-4 text-strand-programming" />
          <span>Interactive micro:bit 5×5 LED &amp; Sensor Simulator</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {MICROBIT_PRESETS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => applyPreset(item.id)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${
                preset === item.id
                  ? 'border-strand-programming bg-strand-programming text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-strand-programming'
              }`}
            >
              {item.title}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        {/* Virtual micro:bit Board */}
        <div className="md:col-span-6 flex justify-center">
          <div className="w-full max-w-[300px] rounded-2xl border-4 border-slate-800 bg-[#18181B] p-4 shadow-md space-y-3">
            <div className="flex items-center justify-between text-xs font-mono font-bold text-amber-300">
              <span>BBC micro:bit · SIM</span>
              <span>STEPS: {steps}</span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleButtonA}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-slate-500 bg-slate-800 font-mono text-sm font-black text-white hover:bg-strand-systems active:scale-95 transition-all"
                title="Press Button A"
              >
                A
              </button>

              {/* Clickable 5x5 Red LED Matrix */}
              <div
                className="grid grid-cols-5 gap-1.5 rounded-xl bg-black/75 p-2.5 border border-slate-700"
                role="group"
                aria-label="5 by 5 red LED matrix"
              >
                {leds.map((on, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => toggleLed(idx)}
                    aria-label={`LED row ${Math.floor(idx / 5) + 1} column ${(idx % 5) + 1} ${on ? 'on' : 'off'}`}
                    className={`h-5 w-5 rounded-[4px] transition-all ${
                      on
                        ? 'bg-[#EF4444] shadow-[0_0_8px_rgba(239,68,68,0.9)]'
                        : 'bg-slate-800 hover:bg-slate-700'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={handleButtonB}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-slate-500 bg-slate-800 font-mono text-sm font-black text-white hover:bg-strand-programming active:scale-95 transition-all"
                title="Press Button B"
              >
                B
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleShake}
                className="flex-1 rounded-lg bg-strand-data px-3 py-1.5 font-mono text-xs font-black text-ink-primary hover:bg-amber-400 active:scale-95 transition-all"
              >
                SHAKE SENSOR
              </button>
              <button
                type="button"
                onClick={() => setLeds(new Array(25).fill(0))}
                className="rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1.5 font-mono text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                Clear
              </button>
            </div>
          </div>
        </div>

        {/* Sensor Sliders & Live Logic Trace */}
        <div className="md:col-span-6 space-y-3">
          <div className="rounded-xl border border-slate-200 bg-canvas p-3 space-y-3">
            <div>
              <label
                htmlFor="microbit-light-slider"
                className="flex items-center justify-between text-xs font-bold text-slate-800"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Sun className="h-3.5 w-3.5 text-strand-data-deep" />
                  Light Sensor (0–255)
                </span>
                <span className="font-mono text-strand-systems tabular-nums">{lightLevel}</span>
              </label>
              <input
                id="microbit-light-slider"
                type="range"
                min={0}
                max={255}
                value={lightLevel}
                onChange={(e) => handleLightChange(Number(e.target.value))}
                className="mt-1 w-full accent-strand-data"
              />
            </div>

            <div>
              <label
                htmlFor="microbit-temp-slider"
                className="flex items-center justify-between text-xs font-bold text-slate-800"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Thermometer className="h-3.5 w-3.5 text-strand-media" />
                  Temperature Sensor (10–50°C)
                </span>
                <span className="font-mono text-strand-media tabular-nums">{tempC}°C</span>
              </label>
              <input
                id="microbit-temp-slider"
                type="range"
                min={10}
                max={50}
                value={tempC}
                onChange={(e) => handleTempChange(Number(e.target.value))}
                className="mt-1 w-full accent-strand-media"
              />
            </div>
          </div>

          <div className="rounded-xl border border-strand-programming/30 bg-emerald-50/70 p-3 space-y-1">
            <p className="font-mono text-xs font-extrabold text-strand-programming-deep">
              ACTIVE RULE: {activePresetMeta.rule}
            </p>
            <p className="text-xs font-semibold text-slate-800">{statusLog}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. YEAR 6 WEBPAGE CREATION — XSS-SAFE SPLIT-PANE HTML & SAFETY CHECK LAB
 * ============================================================================ */
export function InteractiveWebpageHtmlLab() {
  const [pageTitle, setPageTitle] = useState('Qatar Coastal Wildlife Guide');
  const [bodyText, setBodyText] = useState(
    'Al Thakira mangroves shelter flamingos, herons, and juvenile fish along Qatar’s northern coast.'
  );
  const [linkUrl, setLinkUrl] = useState('https://www.bbc.co.uk/bitesize/subjects/zvnrq6f');
  const [linkLabel, setLinkLabel] = useState('Explore KS2 Computing Facts');
  const [imageCredit, setImageCredit] = useState('Photo: Qatar Wildlife Reserve (CC-BY 4.0)');
  const [auditResult, setAuditResult] = useState<{
    checked: boolean;
    issues: string[];
  }>({ checked: false, issues: [] });

  const runSafetyAudit = () => {
    const issues: string[] = [];
    const trimmedUrl = linkUrl.trim().toLowerCase();

    if (!trimmedUrl) {
      issues.push('External link is empty — add a safe https:// educational link.');
    } else if (trimmedUrl.startsWith('javascript:') || trimmedUrl.startsWith('data:')) {
      issues.push('Blocked dangerous script/data link! Use a real https:// webpage.');
    } else if (trimmedUrl.startsWith('http://')) {
      issues.push('Insecure HTTP link detected (http://). Always prefer encrypted HTTPS (https://).');
    } else if (!trimmedUrl.startsWith('https://')) {
      issues.push('Link must start with https:// so browsers verify the website safely.');
    }

    if (
      /free-?prize|win-?robux|click-?now|bit\.ly|tinyurl|192\.168\.|127\.0\.0\.1/.test(
        trimmedUrl
      )
    ) {
      issues.push('Suspicious or shortened URL detected — avoid unverified or clickbait links.');
    }

    if (!imageCredit.trim() || imageCredit.trim().length < 6) {
      issues.push(
        'Missing Copyright Attribution! Always credit the creator or Creative Commons licence for media.'
      );
    }

    if (!pageTitle.trim()) {
      issues.push('Missing <h1> Main Heading — every webpage needs a clear accessible title.');
    }

    setAuditResult({ checked: true, issues });
  };

  const loadRiskyExample = () => {
    setLinkUrl('http://free-prizes-click-now.example/claim');
    setImageCredit('');
    setAuditResult({ checked: false, issues: [] });
  };

  const loadSafeExample = () => {
    setPageTitle('Qatar Coastal Wildlife Guide');
    setBodyText(
      'Al Thakira mangroves shelter flamingos, herons, and juvenile fish along Qatar’s northern coast.'
    );
    setLinkUrl('https://www.bbc.co.uk/bitesize/subjects/zvnrq6f');
    setLinkLabel('Explore KS2 Computing Facts');
    setImageCredit('Photo: Qatar Wildlife Reserve (CC-BY 4.0)');
    setAuditResult({ checked: false, issues: [] });
  };

  const auditPassed = auditResult.checked && auditResult.issues.length === 0;
  const safeHref = /^https:\/\//i.test(linkUrl.trim()) ? linkUrl.trim() : undefined;
  const auditRef = useRef<HTMLDivElement | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-ink-primary">
          <Globe className="h-4 w-4 text-strand-systems" />
          <span>Interactive Webpage Wireframe, HTML &amp; Safety Checker</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={loadRiskyExample}
            className="studio-btn-secondary py-1 px-2.5 text-xs whitespace-nowrap"
          >
            Test Unsafe Page
          </button>
          <button
            type="button"
            onClick={loadSafeExample}
            className="studio-btn-secondary py-1 px-2.5 text-xs whitespace-nowrap"
          >
            Reset Safe Page
          </button>
          <button
            type="button"
            onClick={() => {
              runSafetyAudit();
              window.setTimeout(() => auditRef.current?.scrollIntoView({ block: 'nearest' }), 50);
            }}
            className="studio-btn-primary py-1.5 px-3 text-xs whitespace-nowrap"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Link &amp; Copyright Safety Check
          </button>
        </div>
      </div>

      {/* Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <div>
          <label className="block font-bold text-slate-700 mb-1">
            Heading (&lt;h1&gt;)
          </label>
          <input aria-label="Heading (h1)"
            type="text"
            maxLength={70}
            value={pageTitle}
            onChange={(e) => {
              setPageTitle(e.target.value);
              setAuditResult({ checked: false, issues: [] });
            }}
            className="studio-input w-full py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">
            External Link (&lt;a href&gt;)
          </label>
          <input aria-label="External Link (a href)"
            type="text"
            maxLength={120}
            value={linkUrl}
            onChange={(e) => {
              setLinkUrl(e.target.value);
              setAuditResult({ checked: false, issues: [] });
            }}
            className="studio-input w-full py-1.5 text-xs font-mono"
          />
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">
            Paragraph (&lt;p&gt;)
          </label>
          <input aria-label="Paragraph (p)"
            type="text"
            maxLength={140}
            value={bodyText}
            onChange={(e) => setBodyText(e.target.value)}
            className="studio-input w-full py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">
            Copyright Attribution (&lt;footer&gt;)
          </label>
          <input aria-label="e.g. Image Credit: CC-BY 4.0"
            type="text"
            maxLength={90}
            placeholder="e.g. Image Credit: CC-BY 4.0"
            value={imageCredit}
            onChange={(e) => {
              setImageCredit(e.target.value);
              setAuditResult({ checked: false, issues: [] });
            }}
            className="studio-input w-full py-1.5 text-xs"
          />
        </div>
      </div>

      {/* Split Pane: Safe React Rendered Preview + Colour-Coded HTML Source */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Left: XSS-Safe Rendered Webpage Preview */}
        <div className="rounded-xl border-2 border-slate-300 bg-white overflow-hidden">
          <div className="flex items-center justify-between gap-2 bg-slate-100 border-b border-slate-200 px-3 py-1.5 text-xs font-mono text-slate-600">
            <span className="truncate">
              {safeHref ? '🔒 https://niswb-site.edu' : '⚠️ Unverified URL'}
            </span>
            <span className="font-bold text-strand-systems">LIVE PREVIEW</span>
          </div>
          <div className="p-4 space-y-2.5">
            <div className="flex items-center gap-3 rounded-lg bg-strand-systems px-3 py-1.5 text-xs font-bold text-white">
              <span>Home</span>
              <span className="opacity-70">Habitats</span>
              <span className="opacity-70">Credits</span>
            </div>
            <h4 className="font-display text-base font-extrabold text-ink-primary break-words">
              {pageTitle || '(Untitled Page)'}
            </h4>
            <p className="text-xs leading-relaxed text-slate-700 break-words">
              {bodyText}
            </p>
            <div>
              {safeHref ? (
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-strand-systems underline"
                >
                  {linkLabel}
                </a>
              ) : (
                <span className="inline-flex items-center gap-1 rounded bg-strand-media-tint px-2 py-0.5 text-xs font-bold text-strand-media-deep">
                  Link disabled in preview until HTTPS verified
                </span>
              )}
            </div>
            <div className="border-t border-slate-200 pt-2 text-xs text-slate-500">
              {imageCredit.trim() ? (
                <span>© {imageCredit}</span>
              ) : (
                <span className="text-strand-media-deep font-semibold">
                  No copyright attribution provided yet
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Colour-Coded HTML Tags View */}
        <div className="rounded-xl border-2 border-slate-800 bg-ink-primary p-4 font-mono text-xs leading-relaxed text-slate-100 overflow-x-auto">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
            <span>HTML SOURCE (COLOUR-CODED)</span>
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          </div>
          <div>
            <span className="text-blue-400">&lt;header&gt;&lt;nav&gt;</span>
            <span>Home | Habitats | Credits</span>
            <span className="text-blue-400">&lt;/nav&gt;&lt;/header&gt;</span>
          </div>
          <div>
            <span className="text-red-400">&lt;h1&gt;</span>
            <span className="text-white font-semibold">{pageTitle}</span>
            <span className="text-red-400">&lt;/h1&gt;</span>
          </div>
          <div>
            <span className="text-emerald-400">&lt;p&gt;</span>
            <span className="text-slate-200">{bodyText}</span>
            <span className="text-emerald-400">&lt;/p&gt;</span>
          </div>
          <div>
            <span className="text-amber-300">&lt;a href=</span>
            <span className="text-amber-100">&quot;{linkUrl}&quot;</span>
            <span className="text-amber-300">&gt;</span>
            <span>{linkLabel}</span>
            <span className="text-amber-300">&lt;/a&gt;</span>
          </div>
          <div>
            <span className="text-blue-300">&lt;footer&gt;</span>
            <span className="text-slate-300">{imageCredit || '<!-- Add credit! -->'}</span>
            <span className="text-blue-300">&lt;/footer&gt;</span>
          </div>
        </div>
      </div>

      {/* Audit Output */}
      {auditResult.checked && (
        <div
          ref={auditRef}
          className={`rounded-xl border-2 p-3.5 text-xs space-y-1.5 ${
            auditPassed
              ? 'border-strand-programming bg-emerald-50 text-emerald-950'
              : 'border-strand-media bg-strand-media-tint text-strand-media-deep'
          }`}
        >
          <div className="flex items-center gap-2 font-extrabold">
            {auditPassed ? (
              <>
                <ShieldCheck className="h-4 w-4 text-strand-programming" />
                <span>Passed! Your webpage uses safe HTTPS links and clear copyright attribution.</span>
              </>
            ) : (
              <>
                <ShieldAlert className="h-4 w-4 text-strand-media" />
                <span>
                  Found {auditResult.issues.length} safety / copyright issue
                  {auditResult.issues.length === 1 ? '' : 's'} to fix:
                </span>
              </>
            )}
          </div>
          {!auditPassed && (
            <ul className="list-disc pl-5 space-y-0.5 font-medium">
              {auditResult.issues.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
