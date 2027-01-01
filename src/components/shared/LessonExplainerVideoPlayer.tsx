import {
  BarChart3,
  CheckCircle2,
  Code2,
  Film,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Network,
  Pause,
  Play,
  PlayCircle,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Subtitles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  LessonExplainerChapter,
  LessonMediaBundle,
} from '../../data/lessonMediaCatalog';
import {
  playAiStudioVoice,
  prefetchAiStudioVoice,
  stopAiStudioAudio,
  updateAiStudioPlaybackRate,
} from '../../services/geminiClient';
import type { Lesson, Unit } from '../../types/afl';
import { getPreferredBritishVoice } from '../../utils/aflHelpers';
import { normaliseBritishComputingSpeech } from '../../utils/britishSpeechNarration';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { resolveUnitStrandKey } from '../../utils/unitPresentationTheme';

interface LessonExplainerVideoPlayerProps {
  unit: Unit;
  lesson: Lesson;
  bundle: LessonMediaBundle;
  initialChapterIndex?: number;
  compact?: boolean;
  reducedMotion?: boolean;
  autoPlay?: boolean;
  onComplete?: () => void;
}

type StrandKind = 'systems' | 'programming' | 'data' | 'media';

function resolveStrandKind(unit: Unit): StrandKind {
  return resolveUnitStrandKey(unit);
}

const STRAND_VISUAL_META: Record<
  StrandKind,
  {
    label: string;
    gradientClass: string;
    accentBadgeClass: string;
    progressClass: string;
    ringClass: string;
    icon: typeof Network;
  }
> = {
  systems: {
    label: 'Computer Systems & Networks',
    gradientClass: 'from-slate-950 via-blue-950/90 to-blue-950/90',
    accentBadgeClass: 'bg-blue-500/25 text-blue-200 border-blue-400/40',
    progressClass: 'bg-blue-400',
    ringClass: 'ring-blue-400/40',
    icon: Network,
  },
  programming: {
    label: 'Programming',
    gradientClass: 'from-slate-950 via-emerald-950/90 to-slate-900',
    accentBadgeClass: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/40',
    progressClass: 'bg-emerald-400',
    ringClass: 'ring-emerald-400/40',
    icon: Code2,
  },
  data: {
    label: 'Data & Information',
    gradientClass: 'from-slate-950 via-amber-950/85 to-slate-900',
    accentBadgeClass: 'bg-amber-400/25 text-amber-200 border-amber-300/40',
    progressClass: 'bg-amber-400',
    ringClass: 'ring-amber-300/40',
    icon: BarChart3,
  },
  media: {
    label: 'Creating Media',
    gradientClass: 'from-slate-950 via-red-950/85 to-slate-900',
    accentBadgeClass: 'bg-strand-media/25 text-red-200 border-red-400/40',
    progressClass: 'bg-strand-media',
    ringClass: 'ring-red-400/40',
    icon: PlayCircle,
  },
};

const CHAPTER_STAGE_META: Record<
  number,
  { badge: string; interactivePrompt: string; sparkReply: string }
> = {
  0: {
    badge: 'Scene 1 · Mission Brief',
    interactivePrompt: 'Tap to lock in today’s mission',
    sparkReply: 'Mission locked! Look out for the big idea next.',
  },
  1: {
    badge: 'Scene 2 · Big Idea',
    interactivePrompt: 'Tap to highlight the core rule',
    sparkReply: 'Core rule spotted! Notice how each part connects.',
  },
  2: {
    badge: 'Scene 3 · Key Words',
    interactivePrompt: 'Tap to hear today’s key words',
    sparkReply: 'Use these Computing words when you explain your work in class.',
  },
  3: {
    badge: 'Scene 4 · Helpful Tip',
    interactivePrompt: 'Tap to see the common mistake to avoid',
    sparkReply: 'Good habit: test your work one step at a time instead of guessing.',
  },
  4: {
    badge: 'Scene 5 · Your Turn',
    interactivePrompt: 'Tap when you are ready to start',
    sparkReply: 'You are ready to start your Computing task.',
  },
};

/**
 * Splits a chapter's narration into crisp short sentences (3–6 seconds each) so
 * Chrome, Samsung Internet, and Safari Web Speech engines never hit the 15-second
 * silent-freeze bug and chain smoothly from scene to scene.
 */
function splitNarrationIntoSentences(raw: string): string[] {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const parts = cleaned.match(/[^.!?]+[.!?]*/g) ?? [cleaned];
  const merged: string[] = [];
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (merged.length > 0 && merged[merged.length - 1].length < 28 && trimmed.length < 70) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${trimmed}`;
    } else {
      merged.push(trimmed);
    }
  }
  return merged.length > 0 ? merged : [cleaned];
}

/**
 * Strand-specific animated SVG motion-graphics layer that reacts to chapter changes
 * and playback state so every lesson explainer feels like an engaging animated studio clip.
 */
function StrandKineticBackdrop({
  strand,
  chapterIdx,
  isPlaying,
  sceneProgress,
  reducedMotion = false,
}: {
  strand: StrandKind;
  chapterIdx: number;
  isPlaying: boolean;
  sceneProgress: number;
  reducedMotion?: boolean;
}) {
  const activeStep = reducedMotion ? chapterIdx % 4 : Math.floor(sceneProgress * 4) % 4;
  const animateMotion = isPlaying && !reducedMotion;

  if (strand === 'programming') {
    const blocks = [
      { y: 26, w: 128, label: 'WHEN START', fill: 'fill-amber-400/90', textFill: 'fill-slate-950' },
      { y: 58, w: 146, label: 'REPEAT LOOP', fill: 'fill-emerald-400/90', textFill: 'fill-slate-950' },
      { y: 90, w: 136, label: 'IF / CHECK', fill: 'fill-blue-400/90', textFill: 'fill-slate-950' },
      { y: 122, w: 118, label: 'OUTPUT!', fill: 'fill-amber-400/90', textFill: 'fill-slate-950' },
    ];
    return (
      <svg
        viewBox="0 0 220 170"
        className="w-full h-full select-none pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="codeGlow" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#34d399" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.06" />
          </linearGradient>
        </defs>
        <rect x="8" y="8" width="204" height="154" rx="18" fill="url(#codeGlow)" stroke="rgba(167,243,208,0.28)" />
        {blocks.map((b, i) => {
          const lit = animateMotion ? i === activeStep : i === chapterIdx % 4;
          return (
            <motion.g
              key={b.label}
              initial={reducedMotion ? false : { opacity: 0, x: -12 }}
              animate={{
                opacity: lit ? 1 : 0.62,
                x: reducedMotion ? 0 : lit ? 10 : 0,
                scale: reducedMotion ? 1 : lit ? 1.03 : 1,
              }}
              transition={{ duration: reducedMotion ? 0 : 0.35 }}
            >
              <rect
                x={28 + (i === 2 ? 12 : 0)}
                y={b.y}
                width={b.w}
                height="24"
                rx="7"
                className={b.fill}
              />
              {lit && (
                <circle cx={20} cy={b.y + 12} r="4.5" className="fill-amber-300" />
              )}
              <text
                x={38 + (i === 2 ? 12 : 0)}
                y={b.y + 16}
                fontSize={11}
                className={`${b.textFill} font-mono font-black`}
              >
                {b.label}
              </text>
            </motion.g>
          );
        })}
      </svg>
    );
  }

  if (strand === 'data') {
    const heights = [48, 86, 64, 108, 76];
    return (
      <svg
        viewBox="0 0 220 170"
        className="w-full h-full select-none pointer-events-none"
        aria-hidden="true"
      >
        <rect
          x="8"
          y="8"
          width="204"
          height="154"
          rx="18"
          fill="rgba(251,191,36,0.08)"
          stroke="rgba(253,224,71,0.28)"
        />
        <line x1="26" y1="142" x2="196" y2="142" stroke="rgba(255,255,255,0.3)" strokeWidth="2" />
        {heights.map((baseH, idx) => {
          const boosted = animateMotion && idx === (activeStep + chapterIdx) % heights.length;
          const h = boosted ? Math.min(116, baseH + 16) : baseH;
          return (
            <motion.rect
              key={idx}
              x={34 + idx * 32}
              width="20"
              rx="6"
              animate={{
                y: 142 - h,
                height: h,
                opacity: boosted ? 1 : 0.72,
              }}
              transition={{ duration: reducedMotion ? 0 : 0.45, ease: 'easeOut' }}
              className={boosted ? 'fill-amber-300' : 'fill-amber-500/75'}
            />
          );
        })}
        <motion.circle
          r="5"
          className="fill-white"
          animate={{
            cx: 44 + ((activeStep + chapterIdx) % 5) * 32,
            cy: 28,
          }}
          transition={{ duration: reducedMotion ? 0 : 0.4 }}
        />
      </svg>
    );
  }

  if (strand === 'media') {
    const voiceHeights = [10, 22, 34, 28, 42, 30, 18, 38, 46, 26, 16, 36, 40, 24, 14, 28];
    const musicHeights = [26, 28, 22, 16, 12, 10, 14, 10, 12, 10, 14, 18, 22, 26, 20, 12];
    const playheadX = 48 + Math.round(154 * Math.max(0.05, Math.min(0.95, sceneProgress)));
    return (
      <svg
        viewBox="0 0 220 170"
        className="w-full h-full select-none pointer-events-none"
        aria-hidden="true"
      >
        {/* Studio deck housing */}
        <rect
          x="6"
          y="6"
          width="208"
          height="158"
          rx="14"
          fill="#0f172a"
          stroke="rgba(148,163,184,0.38)"
          strokeWidth="1.5"
        />
        {/* Timecode ruler */}
        <rect x="14" y="14" width="192" height="16" rx="4" fill="#1e293b" />
        {[48, 72, 96, 120, 144, 168, 192].map((tx, idx) => (
          <g key={tx}>
            <line x1={tx} y1="22" x2={tx} y2="30" stroke="#64748b" strokeWidth="1" />
            <text x={tx} y="20" textAnchor="middle" fontSize="6.5" fill="#94a3b8" fontFamily="monospace">
              0:{String(idx * 5).padStart(2, '0')}
            </text>
          </g>
        ))}
        {/* Track 1: Voice Narration */}
        <rect x="14" y="36" width="192" height="44" rx="7" fill="rgba(30,58,138,0.38)" stroke="rgba(96,165,250,0.45)" strokeWidth="1" />
        <rect x="18" y="42" width="26" height="32" rx="4" fill="#1d4ed8" />
        <text x="31" y="56" textAnchor="middle" fontSize="7" fontWeight="bold" fill="#ffffff" fontFamily="sans-serif">
          VOX
        </text>
        <text x="31" y="66" textAnchor="middle" fontSize="6" fill="#bfdbfe" fontFamily="monospace">
          0 dB
        </text>
        <line x1="48" y1="58" x2="200" y2="58" stroke="rgba(96,165,250,0.3)" strokeWidth="1" />
        {voiceHeights.map((h, i) => {
          const bx = 50 + i * 9.5;
          const boosted = animateMotion ? h * (0.85 + 0.15 * Math.sin(activeStep + i * 0.7)) : h * 0.8;
          return (
            <rect
              key={`v-${i}`}
              x={bx}
              y={58 - boosted / 2}
              width="5.5"
              height={boosted}
              rx="2"
              fill={bx <= playheadX ? '#60a5fa' : '#3b82f6'}
              opacity={bx <= playheadX ? 1 : 0.55}
            />
          );
        })}
        {/* Track 2: Backing Music */}
        <rect x="14" y="86" width="192" height="42" rx="7" fill="rgba(120,53,15,0.32)" stroke="rgba(251,191,36,0.45)" strokeWidth="1" />
        <rect x="18" y="92" width="26" height="30" rx="4" fill="#d97706" />
        <text x="31" y="106" textAnchor="middle" fontSize="7" fontWeight="bold" fill="#ffffff" fontFamily="sans-serif">
          BGM
        </text>
        <text x="31" y="116" textAnchor="middle" fontSize="6" fill="#fef3c7" fontFamily="monospace">
          -15
        </text>
        <line x1="48" y1="107" x2="200" y2="107" stroke="rgba(251,191,36,0.28)" strokeWidth="1" />
        {musicHeights.map((h, i) => {
          const bx = 50 + i * 9.5;
          return (
            <rect
              key={`m-${i}`}
              x={bx}
              y={107 - h / 2}
              width="5.5"
              height={h}
              rx="2"
              fill={bx <= playheadX ? '#fbbf24' : '#f59e0b'}
              opacity={bx <= playheadX ? 0.95 : 0.5}
            />
          );
        })}
        {/* Moving Studio Playhead */}
        <motion.g
          animate={{ x: playheadX }}
          transition={{ duration: reducedMotion ? 0 : 0.25 }}
        >
          <polygon points="-5,24 5,24 0,32" fill="#f43f5e" />
          <line x1="0" y1="31" x2="0" y2="130" stroke="#f43f5e" strokeWidth="2" />
        </motion.g>
        {/* Transport status strip */}
        <rect x="14" y="136" width="192" height="20" rx="6" fill="#1e293b" />
        <circle cx="28" cy="146" r="4" fill={isPlaying ? '#22c55e' : '#f59e0b'} />
        <text x="38" y="149" fontSize="7.5" fontWeight="bold" fill="#e2e8f0" fontFamily="monospace">
          {isPlaying ? 'STEREO MIX · 44.1 kHz' : 'STUDIO READY · PAUSED'}
        </text>
        {/* Mini stereo level meter */}
        <rect x="150" y="142" width="48" height="3.5" rx="1.75" fill="#334155" />
        <rect x="150" y="142" width={isPlaying ? 38 : 16} height="3.5" rx="1.75" fill="#22c55e" />
        <rect x="150" y="148" width="48" height="3.5" rx="1.75" fill="#334155" />
        <rect x="150" y="148" width={isPlaying ? 32 : 14} height="3.5" rx="1.75" fill="#38bdf8" />
      </svg>
    );
  }

  // Systems & Networks animated packet topology
  const packetNodes = [
    { cx: 42, cy: 52 },
    { cx: 110, cy: 36 },
    { cx: 178, cy: 62 },
    { cx: 110, cy: 126 },
  ];
  const targetNode = packetNodes[(activeStep + chapterIdx) % packetNodes.length];

  return (
    <svg
      viewBox="0 0 220 170"
      className="w-full h-full select-none pointer-events-none"
      aria-hidden="true"
    >
      <rect
        x="8"
        y="8"
        width="204"
        height="154"
        rx="18"
        fill="rgba(59,130,246,0.1)"
        stroke="rgba(147,197,253,0.3)"
      />
      <path
        d="M42 52 Q110 36 178 62 M42 52 Q76 92 110 126 M178 62 Q144 96 110 126 M110 36 L110 126"
        fill="none"
        stroke="rgba(147,197,253,0.45)"
        strokeWidth="2"
        strokeDasharray="5 5"
      />
      {packetNodes.map((n, i) => (
        <g key={i}>
          <circle cx={n.cx} cy={n.cy} r="13" fill="rgba(30,58,138,0.85)" stroke="#93c5fd" strokeWidth="2" />
          <circle cx={n.cx} cy={n.cy} r="4.5" fill="#bfdbfe" />
        </g>
      ))}
      <motion.circle
        r="6.5"
        fill="#fbbf24"
        animate={{ cx: targetNode.cx, cy: targetNode.cy }}
        transition={{ duration: reducedMotion ? 0 : 0.65, ease: 'easeInOut' }}
      />
    </svg>
  );
}

/**
 * Interactive 5-Scene Animated Computing Explainer Video Player.
 *
 * Audio reliability architecture:
 * - Unlocks Web Speech + Web Audio directly inside the Play tap gesture.
 * - Splits each scene into short sentence utterances (3–6s) so Chromium/Samsung Browser
 *   never hits the 15s freeze, and chains Scene N -> Scene N+1 cleanly via `onend`
 *   WITHOUT synchronous `cancel()` right before `speak()`, preventing dropped narration.
 * - Plays soft musical Web Audio transition chimes and kinetic animated strand graphics.
 */
export function LessonExplainerVideoPlayer({
  unit,
  lesson,
  bundle,
  initialChapterIndex = 0,
  compact = false,
  reducedMotion = false,
  autoPlay = false,
  onComplete,
}: LessonExplainerVideoPlayerProps) {
  const osReducedMotion = useReducedMotion();
  const effectiveReducedMotion = Boolean(reducedMotion || osReducedMotion);
  const mediaBundle = bundle;
  const chapters = mediaBundle.explainerChapters;
  const totalSec = useMemo(
    () => chapters.reduce((acc, c) => acc + c.durationSec, 0) || 75,
    [chapters]
  );
  const strand = useMemo(() => resolveStrandKind(unit), [unit]);
  const strandMeta = STRAND_VISUAL_META[strand];
  const StrandIcon = strandMeta.icon;

  const [activeTab, setActiveTab] = useState<'explainer' | 'teacher-video'>(
    mediaBundle.attachedVideos.length > 0 ? 'teacher-video' : 'explainer'
  );
  const [selectedVideoIdx, setSelectedVideoIdx] = useState(0);
  const [videoLoadError, setVideoLoadError] = useState(false);
  const [chapterIdx, setChapterIdx] = useState(() =>
    Math.max(0, Math.min(chapters.length - 1, initialChapterIndex))
  );
  const [chapterElapsed, setChapterElapsed] = useState(0);
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [voiceOn, setVoiceOn] = useState(true);
  const [globalMuted, setGlobalMuted] = useState(() => magicSoundFx.isMuted());
  const [globalVolume, setGlobalVolume] = useState(() => magicSoundFx.getVolume());
  const [captionsOn, setCaptionsOn] = useState(true);
  const [speechRate, setSpeechRate] = useState<0.85 | 1.0 | 1.15>(1.0);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState(0);
  const [isSpeakingNow, setIsSpeakingNow] = useState(false);
  const [engagedScenes, setEngagedScenes] = useState<Record<number, boolean>>({});
  const [sparkToast, setSparkToast] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const preferredVoiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const speakSessionIdRef = useRef(0);
  const speakDelayTimerRef = useRef<number | null>(null);
  const sparkToastTimerRef = useRef<number | null>(null);
  const speechDoneForChapterRef = useRef(false);
  const chapterElapsedRef = useRef(0);
  const isPlayingRef = useRef(isPlaying);
  const voiceOnRef = useRef(voiceOn);
  const globalMutedRef = useRef(globalMuted);
  const globalVolumeRef = useRef(globalVolume);
  const speechRateRef = useRef(speechRate);
  const chapterIdxRef = useRef(chapterIdx);
  const onCompleteRef = useRef(onComplete);

  const effectiveVoiceOn = voiceOn && !globalMuted;

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);
  useEffect(() => {
    voiceOnRef.current = voiceOn;
  }, [voiceOn]);
  useEffect(() => {
    globalMutedRef.current = globalMuted;
  }, [globalMuted]);
  useEffect(() => {
    globalVolumeRef.current = globalVolume;
  }, [globalVolume]);
  useEffect(() => {
    speechRateRef.current = speechRate;
    updateAiStudioPlaybackRate(speechRate);
  }, [speechRate]);
  useEffect(() => {
    chapterIdxRef.current = chapterIdx;
  }, [chapterIdx]);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  // Cache preferred British voice and refresh when browser finishes loading voices
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const refreshVoice = () => {
      preferredVoiceRef.current = getPreferredBritishVoice();
    };
    refreshVoice();
    window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoice);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', refreshVoice);
    };
  }, []);

  const unlockAudioContext = useCallback(() => {
    if (typeof window === 'undefined') return null;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new Ctx();
      }
      if (audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume().catch(() => null);
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  const playTransitionChime = useCallback(
    (kind: 'scene' | 'spark' | 'finish') => {
      if (!voiceOnRef.current || globalMutedRef.current) return;
      const ctx = unlockAudioContext();
      if (!ctx) return;
      const volScale = Math.max(0, Math.min(1, globalVolumeRef.current));
      if (volScale <= 0.001) return;
      try {
        const now = ctx.currentTime;
        const notes =
          kind === 'finish'
            ? [523.25, 659.25, 783.99]
            : kind === 'spark'
              ? [587.33, 880]
              : [440, 554.37];
        const peakGain = Math.max(0.0005, 0.055 * volScale);
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + i * 0.08);
          gain.gain.setValueAtTime(0.0001, now + i * 0.08);
          gain.gain.exponentialRampToValueAtTime(peakGain, now + i * 0.08 + 0.025);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.24);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.08);
          osc.stop(now + i * 0.08 + 0.26);
        });
      } catch {
        // Ignore audio hardware restrictions
      }
    },
    [unlockAudioContext]
  );

  const cancelSpeechCleanly = useCallback(() => {
    speakSessionIdRef.current += 1;
    if (speakDelayTimerRef.current !== null) {
      window.clearTimeout(speakDelayTimerRef.current);
      speakDelayTimerRef.current = null;
    }
    setIsSpeakingNow(false);
    stopAiStudioAudio();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech cancellation errors
      }
    }
  }, []);

  /**
   * Narrates a chapter using natural Gemini 3.8 Studio Voice in one continuous take
   * (zero robotic gaps between sentences), advancing caption highlights proportionally
   * as the human voice plays and prefetching the next chapter in the background.
   * Falls back cleanly to sentence-chained browser speechSynthesis if offline or unavailable.
   */
  const startChapterNarration = useCallback(
    (idx: number, opts: { interrupt: boolean }) => {
      const targetChapter = chapters[idx];
      speechDoneForChapterRef.current = false;
      setActiveSentenceIdx(0);

      if (!targetChapter || !voiceOnRef.current || globalMutedRef.current) {
        speechDoneForChapterRef.current = true;
        setIsSpeakingNow(false);
        return;
      }

      const sentences = splitNarrationIntoSentences(targetChapter.narrationText);
      if (sentences.length === 0) {
        speechDoneForChapterRef.current = true;
        return;
      }

      const sessionId = ++speakSessionIdRef.current;
      if (speakDelayTimerRef.current !== null) {
        window.clearTimeout(speakDelayTimerRef.current);
        speakDelayTimerRef.current = null;
      }

      const fullSpoken = normaliseBritishComputingSpeech(targetChapter.narrationText);

      // Prefetch next chapter audio so scene-to-scene handoff is instant and seamless
      const nextChapter = chapters[idx + 1];
      if (nextChapter?.narrationText) {
        const nextSpoken = normaliseBritishComputingSpeech(nextChapter.narrationText);
        if (nextSpoken) {
          prefetchAiStudioVoice({
            text: nextSpoken,
            voice: 'Kore',
            language: 'en-GB',
            style:
              'Warm, engaging, natural British primary school Computing teacher narrating a short educational video with natural phrasing and clear pauses',
          });
        }
      }

      const runBrowserFallback = () => {
        if (
          speakSessionIdRef.current !== sessionId ||
          !isPlayingRef.current ||
          !voiceOnRef.current ||
          globalMutedRef.current
        ) {
          return;
        }
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
          speechDoneForChapterRef.current = true;
          setIsSpeakingNow(false);
          return;
        }

        const speakSentenceAt = (sIdx: number) => {
          if (
            speakSessionIdRef.current !== sessionId ||
            !isPlayingRef.current ||
            !voiceOnRef.current ||
            globalMutedRef.current
          ) {
            return;
          }
          if (sIdx >= sentences.length) {
            speechDoneForChapterRef.current = true;
            setIsSpeakingNow(false);
            return;
          }

          setActiveSentenceIdx(sIdx);
          try {
            const synth = window.speechSynthesis;
            if (synth.paused) {
              synth.resume();
            }
            const utter = new SpeechSynthesisUtterance(sentences[sIdx]);
            utter.lang = 'en-GB';
            utter.rate = speechRateRef.current;
            utter.pitch = 1.02;
            utter.volume = Math.max(0, Math.min(1, globalVolumeRef.current));
            const voice = preferredVoiceRef.current ?? getPreferredBritishVoice();
            if (voice) {
              preferredVoiceRef.current = voice;
              utter.voice = voice;
            }
            utter.onstart = () => {
              if (speakSessionIdRef.current === sessionId) {
                setIsSpeakingNow(true);
              }
            };
            utter.onend = () => {
              if (speakSessionIdRef.current !== sessionId) return;
              speakSentenceAt(sIdx + 1);
            };
            utter.onerror = (ev) => {
              if (speakSessionIdRef.current !== sessionId) return;
              const errCode = (ev as { error?: string })?.error;
              if (errCode === 'canceled' || errCode === 'interrupted') return;
              speakSentenceAt(sIdx + 1);
            };
            synth.speak(utter);
          } catch {
            speechDoneForChapterRef.current = true;
            setIsSpeakingNow(false);
          }
        };

        const synth = window.speechSynthesis;
        const mustCancel = opts.interrupt && (synth.speaking || synth.pending);
        if (mustCancel) {
          try {
            synth.cancel();
          } catch {
            // Ignore
          }
          speakDelayTimerRef.current = window.setTimeout(() => {
            speakDelayTimerRef.current = null;
            speakSentenceAt(0);
          }, 80);
        } else {
          speakSentenceAt(0);
        }
      };

      const totalChars = Math.max(1, sentences.reduce((acc, s) => acc + s.length, 0));

      void playAiStudioVoice({
        text: fullSpoken,
        voice: 'Kore',
        language: 'en-GB',
        playbackRate: speechRateRef.current,
        style:
          'Warm, engaging, natural British primary school Computing teacher narrating a short educational video with natural phrasing and clear pauses',
        onStart: () => {
          if (speakSessionIdRef.current === sessionId) {
            setIsSpeakingNow(true);
          }
        },
        onProgress: (fraction) => {
          if (speakSessionIdRef.current !== sessionId) return;
          const targetChar = fraction * totalChars;
          let running = 0;
          let nextIdx = sentences.length - 1;
          for (let i = 0; i < sentences.length; i += 1) {
            running += sentences[i].length;
            if (targetChar <= running) {
              nextIdx = i;
              break;
            }
          }
          setActiveSentenceIdx(nextIdx);
        },
        onEnd: () => {
          if (speakSessionIdRef.current !== sessionId) return;
          speechDoneForChapterRef.current = true;
          setIsSpeakingNow(false);
        },
      }).catch(() => {
        runBrowserFallback();
      });
    },
    [chapters]
  );

  // Sync with global AudioControlPill mute/volume (including Teacher Silent Lab Mode)
  useEffect(() => {
    return magicSoundFx.subscribe(() => {
      const muted = magicSoundFx.isMuted();
      const volume = magicSoundFx.getVolume();
      const wasMuted = globalMutedRef.current;
      globalMutedRef.current = muted;
      globalVolumeRef.current = volume;
      setGlobalMuted(muted);
      setGlobalVolume(volume);
      if (muted && !wasMuted) {
        cancelSpeechCleanly();
        speechDoneForChapterRef.current = true;
      } else if (!muted && wasMuted && isPlayingRef.current && voiceOnRef.current) {
        startChapterNarration(chapterIdxRef.current, { interrupt: true });
      }
    });
  }, [cancelSpeechCleanly, startChapterNarration]);

  // Reset when switching lessons (and kick off narration immediately when autoPlay is enabled)
  useEffect(() => {
    cancelSpeechCleanly();
    const startIdx = Math.max(0, Math.min(chapters.length - 1, initialChapterIndex));
    const nextTab = mediaBundle.attachedVideos.length > 0 ? 'teacher-video' : 'explainer';
    chapterIdxRef.current = startIdx;
    chapterElapsedRef.current = 0;
    isPlayingRef.current = autoPlay && nextTab === 'explainer';
    setChapterIdx(startIdx);
    setChapterElapsed(0);
    setActiveSentenceIdx(0);
    setIsPlaying(autoPlay && nextTab === 'explainer');
    setEngagedScenes({});
    setSparkToast(null);
    setActiveTab(nextTab);
    setSelectedVideoIdx(0);
    setVideoLoadError(false);
    if (autoPlay && nextTab === 'explainer') {
      startChapterNarration(startIdx, { interrupt: true });
    }
  }, [
    lesson.id,
    autoPlay,
    initialChapterIndex,
    chapters.length,
    mediaBundle.attachedVideos.length,
    cancelSpeechCleanly,
    startChapterNarration,
  ]);

  // Cleanup speech, sparkToast timer, and AudioContext on unmount
  useEffect(
    () => () => {
      cancelSpeechCleanly();
      if (sparkToastTimerRef.current !== null) {
        window.clearTimeout(sparkToastTimerRef.current);
        sparkToastTimerRef.current = null;
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => null);
        audioCtxRef.current = null;
      }
    },
    [cancelSpeechCleanly]
  );

  // Smooth playback clock synced with speech completion (all side effects kept outside React state updaters)
  useEffect(() => {
    if (!isPlaying || activeTab !== 'explainer') return;
    const tickMs = 200;
    const timer = window.setInterval(() => {
      // Gentle resume guard in case mobile browser paused synthesis
      if (
        voiceOnRef.current &&
        !globalMutedRef.current &&
        typeof window !== 'undefined' &&
        'speechSynthesis' in window &&
        window.speechSynthesis.paused
      ) {
        try {
          window.speechSynthesis.resume();
        } catch {
          // Ignore
        }
      }

      const curIdx = chapterIdxRef.current;
      const curDur = chapters[curIdx]?.durationSec ?? 15;
      const nextElapsed = chapterElapsedRef.current + tickMs / 1000;
      const speechFinished =
        !voiceOnRef.current || globalMutedRef.current || speechDoneForChapterRef.current;
      // Wait for speech to finish (up to +6s grace beyond nominal chapter duration)
      const readyToAdvance =
        (nextElapsed >= curDur && speechFinished) || nextElapsed >= curDur + 6;

      if (!readyToAdvance) {
        chapterElapsedRef.current = nextElapsed;
        setChapterElapsed(nextElapsed);
        return;
      }

      if (curIdx + 1 < chapters.length) {
        const nextIdx = curIdx + 1;
        chapterIdxRef.current = nextIdx;
        chapterElapsedRef.current = 0;
        setChapterIdx(nextIdx);
        setChapterElapsed(0);
        playTransitionChime('scene');
        // Seamless handoff: only interrupt if previous sentence actually timed out past grace
        startChapterNarration(nextIdx, { interrupt: !speechFinished });
        return;
      }

      // Reached end of final scene
      chapterElapsedRef.current = curDur;
      isPlayingRef.current = false;
      setChapterElapsed(curDur);
      setIsPlaying(false);
      setIsSpeakingNow(false);
      playTransitionChime('finish');
      onCompleteRef.current?.();
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, activeTab, chapters, playTransitionChime, startChapterNarration]);

  const activeChapter: LessonExplainerChapter = chapters[chapterIdx] ?? chapters[0];
  const sentences = useMemo(
    () => splitNarrationIntoSentences(activeChapter?.narrationText ?? ''),
    [activeChapter?.narrationText]
  );
  const stageMeta = CHAPTER_STAGE_META[chapterIdx] ?? CHAPTER_STAGE_META[0];
  const engagedCount = Object.values(engagedScenes).filter(Boolean).length;

  const elapsedTotalSec = useMemo(() => {
    let sum = 0;
    for (let i = 0; i < chapterIdx; i += 1) {
      sum += chapters[i]?.durationSec ?? 0;
    }
    return Math.min(totalSec, sum + Math.min(chapterElapsed, activeChapter?.durationSec ?? 15));
  }, [chapters, chapterIdx, chapterElapsed, totalSec, activeChapter?.durationSec]);

  const overallPct = Math.min(100, Math.round((elapsedTotalSec / totalSec) * 100));
  const scenePct = Math.min(1, chapterElapsed / Math.max(1, activeChapter?.durationSec ?? 15));

  const formatMmSs = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r.toString().padStart(2, '0')}`;
  };

  const handleTogglePlay = () => {
    unlockAudioContext();
    if (isPlaying) {
      isPlayingRef.current = false;
      setIsPlaying(false);
      cancelSpeechCleanly();
      return;
    }
    let startIdx = chapterIdx;
    if (chapterIdx >= chapters.length - 1 && chapterElapsed >= (activeChapter?.durationSec ?? 15) - 0.3) {
      startIdx = 0;
      chapterIdxRef.current = 0;
      chapterElapsedRef.current = 0;
      setChapterIdx(0);
      setChapterElapsed(0);
    }
    isPlayingRef.current = true;
    setIsPlaying(true);
    playTransitionChime('scene');
    // Speak directly from the click handler so mobile browsers (Samsung/iOS) unlock voice immediately!
    startChapterNarration(startIdx, { interrupt: true });
  };

  const handleJumpChapter = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(chapters.length - 1, nextIdx));
    unlockAudioContext();
    chapterIdxRef.current = clamped;
    chapterElapsedRef.current = 0;
    setChapterIdx(clamped);
    setChapterElapsed(0);
    setActiveSentenceIdx(0);
    if (isPlayingRef.current) {
      playTransitionChime('scene');
      startChapterNarration(clamped, { interrupt: true });
    } else {
      cancelSpeechCleanly();
    }
  };

  const handleRestart = () => {
    unlockAudioContext();
    chapterIdxRef.current = 0;
    chapterElapsedRef.current = 0;
    setChapterIdx(0);
    setChapterElapsed(0);
    setActiveSentenceIdx(0);
    isPlayingRef.current = true;
    setIsPlaying(true);
    playTransitionChime('scene');
    startChapterNarration(0, { interrupt: true });
  };

  const handleToggleVoice = () => {
    unlockAudioContext();
    const next = !voiceOn;
    voiceOnRef.current = next;
    setVoiceOn(next);
    if (!next) {
      cancelSpeechCleanly();
    } else if (isPlayingRef.current && !globalMutedRef.current) {
      startChapterNarration(chapterIdxRef.current, { interrupt: true });
    }
  };

  const handleCycleSpeed = () => {
    const nextRate: 0.85 | 1.0 | 1.15 =
      speechRate === 1.0 ? 1.15 : speechRate === 1.15 ? 0.85 : 1.0;
    speechRateRef.current = nextRate;
    setSpeechRate(nextRate);
    if (isPlayingRef.current && voiceOnRef.current && !globalMutedRef.current) {
      startChapterNarration(chapterIdxRef.current, { interrupt: true });
    }
  };

  const handleSceneInteract = () => {
    unlockAudioContext();
    playTransitionChime('spark');
    setEngagedScenes((prev) => ({ ...prev, [chapterIdx]: true }));
    setSparkToast(stageMeta.sparkReply);
    if (sparkToastTimerRef.current !== null) {
      window.clearTimeout(sparkToastTimerRef.current);
    }
    sparkToastTimerRef.current = window.setTimeout(() => {
      sparkToastTimerRef.current = null;
      setSparkToast((cur) => (cur === stageMeta.sparkReply ? null : cur));
    }, 3200);
  };

  const handleToggleFullscreen = () => {
    const el = stageRef.current;
    if (!el) return;
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => null);
      setIsFullscreen(false);
    } else {
      void el.requestFullscreen?.().catch(() => null);
      setIsFullscreen(true);
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const selectedTeacherVideo = mediaBundle.attachedVideos[selectedVideoIdx] ?? null;

  return (
    <div
      ref={stageRef}
      className={`rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-950 text-white overflow-hidden shadow-md ${
        isFullscreen ? 'flex flex-col h-screen w-screen rounded-none border-0 p-0' : ''
      }`}
    >
      {/* Top Bar: Mode Switcher + Engagement Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/95 px-3.5 py-2.5 border-b border-slate-800">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Film className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="font-display text-xs sm:text-sm font-extrabold text-white truncate">
              L{lesson.lessonNumber} Interactive Explainer: {lesson.title}
            </p>
            <p className="text-xs text-slate-300 truncate">
              {unit.yearGroup} · {strandMeta.label} · {formatMmSs(totalSec)} animated clip
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {engagedCount > 0 && activeTab === 'explainer' && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-2 py-1 text-xs font-extrabold text-emerald-200">
              <Zap className="h-3 w-3 text-amber-300" />
              {engagedCount}/{chapters.length} Active
            </span>
          )}
          {mediaBundle.attachedVideos.length > 0 && (
            <div className="inline-flex rounded-xl bg-slate-800 p-0.5 border border-slate-700">
              <button
                type="button"
                onClick={() => {
                  cancelSpeechCleanly();
                  setIsPlaying(false);
                  setActiveTab('teacher-video');
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                  activeTab === 'teacher-video'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Teacher Video ({mediaBundle.attachedVideos.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('explainer')}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                  activeTab === 'explainer'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Animated Studio ({formatMmSs(totalSec)})
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen video' : 'Fullscreen video'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Mode A: Teacher-Curated Safe Embedded Video */}
      {activeTab === 'teacher-video' && selectedTeacherVideo ? (
        <div className="bg-black">
          <div className="relative aspect-video w-full bg-slate-950">
            {selectedTeacherVideo.source.kind === 'html5-video' && selectedTeacherVideo.source.src ? (
              videoLoadError ? (
                <div
                  role="alert"
                  className="flex h-full flex-col items-center justify-center gap-3 bg-slate-950 p-6 text-center"
                >
                  <Film className="h-10 w-10 text-amber-400" />
                  <div className="space-y-1 max-w-md">
                    <p className="text-sm font-extrabold text-white">
                      Video could not be loaded right now
                    </p>
                    <p className="text-xs text-slate-300">
                      Check your school network connection, open the video link directly, or switch to the built-in Animated Studio explainer.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setVideoLoadError(false)}
                      className="rounded-xl border border-slate-600 bg-slate-800 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-slate-700"
                    >
                      Try Again
                    </button>
                    <a
                      href={selectedTeacherVideo.source.src}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-blue-700"
                    >
                      Open Video Link ↗
                    </a>
                    <button
                      type="button"
                      onClick={() => setActiveTab('explainer')}
                      className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-emerald-700"
                    >
                      Switch to Animated Studio
                    </button>
                  </div>
                </div>
              ) : (
                <video
                  key={selectedTeacherVideo.id}
                  src={selectedTeacherVideo.source.src}
                  poster={chapters[0]?.imageSrc}
                  controls
                  playsInline
                  preload="metadata"
                  onError={() => setVideoLoadError(true)}
                  className="h-full w-full object-contain bg-black"
                />
              )
            ) : selectedTeacherVideo.source.embedUrl ? (
              <iframe
                key={selectedTeacherVideo.id}
                src={selectedTeacherVideo.source.embedUrl}
                title={selectedTeacherVideo.title}
                className="h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                <Film className="h-10 w-10 text-blue-400" />
                <p className="text-sm font-bold text-white">{selectedTeacherVideo.title}</p>
                {selectedTeacherVideo.source.src && (
                  <a
                    href={selectedTeacherVideo.source.src}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-blue-700"
                  >
                    Open Video Resource ↗
                  </a>
                )}
              </div>
            )}
          </div>
          {mediaBundle.attachedVideos.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-900 px-3.5 py-2 border-t border-slate-800">
              {mediaBundle.attachedVideos.map((v, idx) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setSelectedVideoIdx(idx);
                    setVideoLoadError(false);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                    idx === selectedVideoIdx
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {idx + 1}. {v.title}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Mode B: Creative Animated Computing Motion-Graphics Stage */
        <div className={isFullscreen ? 'flex-1 flex flex-col min-h-0' : ''}>
          <div
            className={`relative w-full overflow-hidden bg-gradient-to-br ${strandMeta.gradientClass} ${
              isFullscreen
                ? 'flex-1 flex flex-col justify-between min-h-0'
                : compact
                  ? 'min-h-[280px]'
                  : 'min-h-[320px] sm:min-h-[370px]'
            }`}
          >
            {/* Subtle Ambient Unit Visual Backdrop with gentle Ken Burns drift */}
            <motion.img
              key={activeChapter.imageSrc}
              src={activeChapter.imageSrc}
              alt={activeChapter.imageAlt}
              initial={effectiveReducedMotion ? false : { opacity: 0, scale: 1.06 }}
              animate={{
                opacity: 0.24,
                scale: !effectiveReducedMotion && isPlaying ? 1.1 : 1,
              }}
              transition={{ duration: effectiveReducedMotion ? 0 : 4.5, ease: 'easeOut' }}
              className="absolute inset-0 h-full w-full object-cover pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/65 to-slate-950/35 pointer-events-none" />

            {/* Top Scene Header & Live Audio Waveform Equalizer */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-4 pt-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-extrabold ${strandMeta.accentBadgeClass}`}
                >
                  <StrandIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>{stageMeta.badge}</span>
                </span>
                <span className="rounded-lg bg-slate-900/80 border border-slate-700 px-2.5 py-1 font-mono text-xs font-bold text-slate-200 tabular-nums">
                  {chapterIdx + 1} / {chapters.length}
                </span>
              </div>

              {/* Live Animated Voice Waveform Equalizer */}
              <div className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/85 px-2.5 py-1 text-xs font-bold text-slate-200">
                <div className="flex items-end gap-0.5 h-3.5" aria-hidden="true">
                  {[0.4, 0.9, 0.6, 1.0, 0.5].map((bar, i) => (
                    <motion.span
                      key={i}
                      className={`w-1 rounded-full ${
                        isPlaying && effectiveVoiceOn ? strandMeta.progressClass : 'bg-slate-600'
                      }`}
                      animate={{
                        height: effectiveReducedMotion
                          ? isPlaying && effectiveVoiceOn
                            ? Math.round(10 * bar)
                            : 4
                          : isPlaying && effectiveVoiceOn && isSpeakingNow
                            ? [4, Math.round(14 * bar), 5]
                            : isPlaying
                              ? [4, 7, 4]
                              : 4,
                      }}
                      transition={{
                        duration: effectiveReducedMotion ? 0 : 0.55 + i * 0.08,
                        repeat: isPlaying && !effectiveReducedMotion ? Infinity : 0,
                        ease: 'easeInOut',
                      }}
                    />
                  ))}
                </div>
                <span className="tabular-nums">
                  {isPlaying
                    ? effectiveVoiceOn
                      ? 'Narrating'
                      : 'Visual Only'
                    : 'Paused'}
                </span>
              </div>
            </div>

            {/* Center Creative Split-Stage: Kinetic Motion Graphics + Storyboard Card */}
            <div
              className={`relative z-10 grid grid-cols-1 md:grid-cols-12 gap-5 items-center px-5 sm:px-8 ${
                isFullscreen ? 'flex-1 py-6 sm:py-10 max-w-7xl mx-auto w-full' : 'py-4 sm:py-6'
              }`}
            >
              {/* Left 5 Cols: Strand Motion-Graphics + Picture Frame */}
              <div className="md:col-span-5 flex flex-col gap-3">
                <div
                  className={`relative rounded-2xl border border-white/20 bg-slate-900/80 p-3 backdrop-blur-xs ring-1 ${strandMeta.ringClass}`}
                >
                  <div className={`grid grid-cols-1 ${isFullscreen ? 'gap-3' : 'sm:grid-cols-2 gap-2.5'} items-center`}>
                    <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-white/15 bg-slate-950">
                      <AnimatePresence mode="wait">
                        <motion.img
                          key={`thumb-${chapterIdx}-${activeChapter.imageSrc}`}
                          src={activeChapter.imageSrc}
                          alt={activeChapter.imageAlt}
                          initial={effectiveReducedMotion ? false : { opacity: 0, scale: 1.08 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={effectiveReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96 }}
                          transition={{ duration: effectiveReducedMotion ? 0 : 0.4 }}
                          className="h-full w-full object-cover"
                        />
                      </AnimatePresence>
                      <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-slate-950/85 px-2 py-0.5 text-xs font-bold text-slate-100">
                        <ImageIcon className="h-3.5 w-3.5 text-blue-300" />
                        Lesson Visual
                      </span>
                    </div>
                    <div className="aspect-[16/10] overflow-hidden rounded-xl border border-white/10 bg-slate-950/85">
                      <StrandKineticBackdrop
                        strand={strand}
                        chapterIdx={chapterIdx}
                        isPlaying={isPlaying}
                        sceneProgress={scenePct}
                        reducedMotion={effectiveReducedMotion}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Right 7 Cols: Animated Scene Storyboard + Live Sentence Karaoke + Interactive Tap */}
              <div className="md:col-span-7 space-y-4">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`scene-${chapterIdx}`}
                    initial={effectiveReducedMotion ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={effectiveReducedMotion ? { opacity: 1 } : { opacity: 0, y: -10 }}
                    transition={{ duration: effectiveReducedMotion ? 0 : 0.32 }}
                    className="space-y-3.5"
                  >
                    <h3
                      className={`font-display font-extrabold tracking-tight text-white leading-snug ${
                        isFullscreen ? 'text-2xl sm:text-4xl' : 'text-xl sm:text-2xl'
                      }`}
                    >
                      {activeChapter.title}
                    </h3>

                    {activeChapter.secondaryBullets.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        {activeChapter.secondaryBullets.slice(0, 3).map((chip, idx) => (
                          <motion.span
                            key={chip}
                            initial={effectiveReducedMotion ? false : { opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{
                              duration: effectiveReducedMotion ? 0 : 0.25,
                              delay: effectiveReducedMotion ? 0 : idx * 0.08,
                            }}
                            className="rounded-xl border border-blue-300/45 bg-slate-900/90 px-3 py-1.5 text-xs sm:text-sm font-semibold leading-snug text-blue-100 shadow-xs"
                          >
                            {chip}
                          </motion.span>
                        ))}
                      </div>
                    )}

                    {/* Kinetic Live Captions: highlights the active sentence being spoken */}
                    {captionsOn && (
                      <div className="rounded-2xl border border-white/20 bg-slate-950/85 p-4 sm:p-5 space-y-2 backdrop-blur-xs">
                        <div className={`space-y-2 leading-relaxed ${isFullscreen ? 'text-base sm:text-lg' : 'text-sm sm:text-[15px]'}`}>
                          {sentences.map((sentence, sIdx) => {
                            const isCurrent = isPlaying && sIdx === activeSentenceIdx;
                            const isPast = isPlaying && sIdx < activeSentenceIdx;
                            return (
                              <p
                                key={sIdx}
                                className={`transition-colors duration-200 ${
                                  isCurrent
                                    ? 'font-extrabold text-white'
                                    : isPast
                                      ? 'font-medium text-slate-300'
                                      : 'font-medium text-slate-200/85'
                                }`}
                              >
                                {isCurrent && (
                                  <span
                                    className="mr-1.5 inline-block h-2 w-2 rounded-full bg-amber-300 align-middle"
                                    aria-hidden="true"
                                  />
                                )}
                                {sentence}
                              </p>
                            );
                          })}
                        </div>
                        {activeChapter.captionAr && (
                          <p
                            dir="rtl"
                            lang="ar"
                            className="pt-1 border-t border-white/10 text-xs font-semibold text-amber-200/95"
                          >
                            {activeChapter.captionAr}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Interactive In-Video Action Button (Boosts student engagement) */}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={handleSceneInteract}
                        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-extrabold transition-all active:scale-95 ${
                          engagedScenes[chapterIdx]
                            ? 'border-emerald-400/60 bg-emerald-500/25 text-emerald-200'
                            : 'border-amber-300/60 bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-sm'
                        }`}
                      >
                        {engagedScenes[chapterIdx] ? (
                          <>
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                            <span>Scene Checked!</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-4 w-4 shrink-0" />
                            <span>{stageMeta.interactivePrompt}</span>
                          </>
                        )}
                      </button>

                      {sparkToast && (
                        <motion.span
                          role="status"
                          aria-live="polite"
                          initial={effectiveReducedMotion ? false : { opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: effectiveReducedMotion ? 0 : 0.2 }}
                          className="rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-1 text-xs font-bold text-emerald-200"
                        >
                          {sparkToast}
                        </motion.span>
                      )}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            {/* Big Play Overlay when paused at the very start */}
            {!isPlaying && elapsedTotalSec < 0.5 && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/35 backdrop-blur-[1px]">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label="Play lesson explainer video"
                  className="group inline-flex items-center gap-3 rounded-2xl border-2 border-white/80 bg-blue-600 px-6 py-3.5 text-sm sm:text-base font-extrabold text-white shadow-xl transition-transform hover:scale-105 hover:bg-blue-500 active:scale-95"
                >
                  <Play className="h-5 w-5 fill-current" />
                  <span>Play Interactive Explainer ({formatMmSs(totalSec)})</span>
                </button>
              </div>
            )}
          </div>

          {/* Segmented Chapter Timeline Scrubber */}
          <div className="bg-slate-900 px-3.5 pt-3 pb-2 space-y-2.5 border-t border-slate-800">
            <div className="grid grid-cols-5 gap-1.5" role="tablist" aria-label="Video chapters">
              {chapters.map((ch, idx) => {
                const isDone = idx < chapterIdx;
                const isCurrent = idx === chapterIdx;
                const fillPct = isDone ? 100 : isCurrent ? Math.min(100, Math.round(scenePct * 100)) : 0;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    role="tab"
                    aria-selected={isCurrent}
                    onClick={() => handleJumpChapter(idx)}
                    className="group text-left space-y-1 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-1 focus-visible:ring-offset-slate-900"
                  >
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full transition-all duration-200 ${
                          isCurrent || isDone ? strandMeta.progressClass : 'bg-slate-700'
                        }`}
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>
                    <p
                      className={`truncate text-xs font-bold ${
                        isCurrent
                          ? 'text-white'
                          : isDone
                            ? 'text-emerald-300'
                            : 'text-slate-400 group-hover:text-slate-200'
                      }`}
                    >
                      {idx + 1}. {ch.label}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Transport & Audio Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-blue-500 active:scale-95 transition-all"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isPlaying ? 'Pause' : elapsedTotalSec > 1 ? 'Resume' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleJumpChapter(chapterIdx - 1)}
                  disabled={chapterIdx === 0}
                  aria-label="Previous scene"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
                >
                  <SkipBack className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleJumpChapter(chapterIdx + 1)}
                  disabled={chapterIdx >= chapters.length - 1}
                  aria-label="Next scene"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleRestart}
                  aria-label="Restart explainer"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <span className="ml-1 font-mono text-xs font-bold text-slate-300 tabular-nums">
                  {formatMmSs(elapsedTotalSec)} / {formatMmSs(totalSec)} ({overallPct}%)
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCycleSpeed}
                  title="Change narration speed"
                  className="inline-flex min-h-[36px] items-center rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-1 font-mono text-xs font-extrabold text-slate-200 hover:bg-slate-700"
                >
                  {speechRate}×
                </button>
                <button
                  type="button"
                  onClick={handleToggleVoice}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold transition-colors ${
                    effectiveVoiceOn
                      ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-200'
                      : 'border-slate-700 bg-slate-800 text-slate-400'
                  }`}
                >
                  {effectiveVoiceOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                  <span>{effectiveVoiceOn ? 'Voice ON' : globalMuted ? 'Sound Muted' : 'Muted'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCaptionsOn((c) => !c)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold transition-colors ${
                    captionsOn
                      ? 'border-blue-500/50 bg-blue-500/20 text-blue-200'
                      : 'border-slate-700 bg-slate-800 text-slate-400'
                  }`}
                >
                  <Subtitles className="h-3.5 w-3.5" />
                  <span>Captions</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
