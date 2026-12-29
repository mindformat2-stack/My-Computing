import {
  AlertTriangle,
  Captions,
  CheckCircle2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LessonMediaBundle } from '../../data/lessonMediaCatalog';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import type { Lesson, Unit } from '../../types/afl';
import { VisualCodePreview } from '../pupil/VisualCodePreview';
import { magicSoundFx } from '../../utils/magicSoundFx';

interface LessonExplainerVideoPlayerProps {
  unit: Unit;
  lesson: Lesson;
  bundle: LessonMediaBundle;
  initialChapterIndex?: number;
  compact?: boolean;
  reducedMotion?: boolean;
  onComplete?: () => void;
}

const SPEED_OPTIONS = [0.75, 1, 1.25] as const;

function formatTime(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * Self-contained 16:9 Narrated Animated Lesson Explainer Video Player.
 * Works 100% offline for all 144 KS2 lessons with zero YouTube ads or firewall blocks.
 *
 * © 2026–2027 Mohammed Omar. All Rights Reserved.
 */
export function LessonExplainerVideoPlayer({
  unit,
  lesson,
  bundle,
  initialChapterIndex = 0,
  compact = false,
  reducedMotion = false,
  onComplete,
}: LessonExplainerVideoPlayerProps) {
  const chapters = bundle.explainerChapters;
  const totalSec = Math.max(1, bundle.totalExplainerSec);

  const chapterStartOffsets = useMemo(() => {
    const starts: number[] = [];
    let acc = 0;
    for (const ch of chapters) {
      starts.push(acc);
      acc += ch.durationSec;
    }
    return starts;
  }, [chapters]);

  const initialSec = chapterStartOffsets[Math.min(initialChapterIndex, chapters.length - 1)] ?? 0;

  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState<number>(initialSec);
  const [speed, setSpeed] = useState<(typeof SPEED_OPTIONS)[number]>(1);
  const [showCaptions, setShowCaptions] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [imgFailedMap, setImgFailedMap] = useState<Record<string, boolean>>({});

  const lastSpokenChapterRef = useRef<number | null>(null);
  const hasEndedNotifiedRef = useRef(false);

  useLockBodyScroll(isFullscreen);

  // Determine current chapter index from elapsedSec
  const activeChapterIdx = useMemo(() => {
    for (let i = chapters.length - 1; i >= 0; i -= 1) {
      if (elapsedSec >= chapterStartOffsets[i]) return i;
    }
    return 0;
  }, [chapters.length, chapterStartOffsets, elapsedSec]);

  const activeChapter = chapters[activeChapterIdx] ?? chapters[0];
  const chapterLocalSec = Math.max(0, elapsedSec - (chapterStartOffsets[activeChapterIdx] ?? 0));
  const chapterProgress = Math.min(1, chapterLocalSec / Math.max(1, activeChapter.durationSec));

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore restricted speech API environments
      }
    }
  }, []);

  const speakChapter = useCallback(
    (idx: number) => {
      if (
        !voiceEnabled ||
        magicSoundFx.isMuted() ||
        typeof window === 'undefined' ||
        !('speechSynthesis' in window)
      ) {
        return;
      }
      const ch = chapters[idx];
      if (!ch) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(ch.narrationText);
        utter.lang = 'en-GB';
        utter.rate = Math.min(1.15, Math.max(0.75, speed * 0.95));
        utter.volume = magicSoundFx.getVolume();
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore synthesis failure on headless/muted devices
      }
    },
    [chapters, speed, voiceEnabled]
  );

  // Stop narration immediately if universal lab mute is enabled
  useEffect(() => {
    return magicSoundFx.subscribe(() => {
      if (magicSoundFx.isMuted()) {
        stopSpeech();
      }
    });
  }, [stopSpeech]);

  // Reset when switching lessons
  useEffect(() => {
    stopSpeech();
    setIsPlaying(false);
    setElapsedSec(chapterStartOffsets[Math.min(initialChapterIndex, chapters.length - 1)] ?? 0);
    setImgFailedMap({});
    lastSpokenChapterRef.current = null;
    hasEndedNotifiedRef.current = false;
  }, [lesson.id, initialChapterIndex, chapters.length, chapterStartOffsets, stopSpeech]);

  // Clean up speech synthesis on unmount
  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, [stopSpeech]);

  // Close fullscreen with Escape
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  // Smooth playback clock
  useEffect(() => {
    if (!isPlaying) return;
    const tickMs = 200;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + (tickMs / 1000) * speed;
        if (next >= totalSec) {
          setIsPlaying(false);
          if (!hasEndedNotifiedRef.current) {
            hasEndedNotifiedRef.current = true;
            onComplete?.();
          }
          return totalSec;
        }
        return next;
      });
    }, tickMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, speed, totalSec, onComplete]);

  // Narrate each chapter once as playback enters it
  useEffect(() => {
    if (!isPlaying) return;
    if (!voiceEnabled || magicSoundFx.isMuted()) {
      stopSpeech();
      return;
    }
    if (lastSpokenChapterRef.current !== activeChapterIdx) {
      lastSpokenChapterRef.current = activeChapterIdx;
      speakChapter(activeChapterIdx);
    }
  }, [activeChapterIdx, isPlaying, voiceEnabled, speakChapter, stopSpeech]);

  const togglePlay = () => {
    if (elapsedSec >= totalSec) {
      setElapsedSec(0);
      lastSpokenChapterRef.current = null;
      hasEndedNotifiedRef.current = false;
      setIsPlaying(true);
      return;
    }
    if (isPlaying) {
      stopSpeech();
      setIsPlaying(false);
    } else {
      lastSpokenChapterRef.current = null;
      setIsPlaying(true);
    }
  };

  const seekTo = (sec: number) => {
    const clamped = Math.max(0, Math.min(totalSec, sec));
    setElapsedSec(clamped);
    lastSpokenChapterRef.current = null;
    if (clamped < totalSec) {
      hasEndedNotifiedRef.current = false;
    }
    if (!isPlaying) {
      stopSpeech();
    }
  };

  const jumpToChapter = (idx: number) => {
    const target = chapterStartOffsets[idx] ?? 0;
    seekTo(target);
    if (isPlaying && voiceEnabled) {
      lastSpokenChapterRef.current = idx;
      speakChapter(idx);
    }
  };

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(speed);
    setSpeed(SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]);
  };

  const visibleStepCount = Math.max(
    1,
    Math.min(
      activeChapter.secondaryBullets.length,
      Math.ceil(chapterProgress * Math.max(1, activeChapter.secondaryBullets.length))
    )
  );

  const imgBroken = Boolean(imgFailedMap[activeChapter.imageSrc]);

  const playerBody = (
    <div
      className={`overflow-hidden rounded-2xl border-2 border-slate-800 bg-[#060B18] text-white shadow-xl ${
        isFullscreen ? 'flex h-full w-full max-w-6xl flex-col' : ''
      }`}
    >
      {/* Top Cinema Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-slate-950/95 px-3.5 py-2 sm:px-4">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-strand-systems text-white">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-xs font-bold text-amber-300 truncate">
              {unit.yearGroup} · L{lesson.lessonNumber} · Built-In 1-Min Lesson Explainer (Offline Ready)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="rounded-md border border-white/15 bg-white/10 px-2 py-0.5 font-mono text-xs font-bold text-slate-200">
            {activeChapter.label}
          </span>
          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            aria-label={isFullscreen ? 'Exit fullscreen lesson video' : 'Open fullscreen lesson video'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20 transition-colors"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* 16:9 Animated Visual Stage */}
      <button
        type="button"
        onClick={togglePlay}
        aria-label={
          isPlaying
            ? 'Pause lesson explainer video'
            : activeChapterIdx === chapters.length - 1 && chapterProgress >= 0.99
              ? 'Replay lesson explainer video'
              : 'Play lesson explainer video'
        }
        className={`relative block w-full text-left overflow-hidden cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems ${
          isFullscreen
            ? 'flex-1 min-h-0'
            : compact
              ? 'aspect-video min-h-[220px]'
              : 'aspect-video min-h-[260px] sm:min-h-[340px]'
        }`}
      >
        {/* Background Visual Layer */}
        {!imgBroken ? (
          <img
            key={`${activeChapter.id}-${activeChapter.imageSrc}`}
            src={activeChapter.imageSrc}
            alt={activeChapter.imageAlt}
            onError={() =>
              setImgFailedMap((prev) => ({ ...prev, [activeChapter.imageSrc]: true }))
            }
            className={`absolute inset-0 h-full w-full ${
              activeChapter.id === 'concept' || activeChapter.id === 'walkthrough'
                ? 'object-contain bg-slate-900/95 p-3 sm:p-5'
                : 'object-cover'
            } ${
              isPlaying && !reducedMotion && activeChapter.id === 'hook'
                ? 'topic-cinema-kenburns'
                : 'transition-transform duration-700'
            }`}
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-strand-systems-deep to-slate-950" />
        )}

        {/* Cinematic Dark Gradient Scrim for Crisp Readability */}
        <div
          aria-hidden="true"
          className={`absolute inset-0 ${
            activeChapter.id === 'detective'
              ? 'bg-gradient-to-t from-slate-950/95 via-slate-950/75 to-slate-950/45'
              : 'bg-gradient-to-t from-slate-950/92 via-slate-950/45 to-slate-950/20'
          }`}
        />

        {/* Chapter-Specific Visual Overlay */}
        <div className="relative z-10 flex h-full w-full flex-col justify-between p-4 sm:p-6">
          {/* Top Chapter Headline */}
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="max-w-2xl rounded-xl border border-white/15 bg-slate-950/65 px-3.5 py-2 backdrop-blur-xs">
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-amber-300">
                Chapter {activeChapter.index + 1} of {chapters.length} · {activeChapter.label}
              </p>
              <h3 className="font-display text-base sm:text-xl font-extrabold text-white leading-tight">
                {activeChapter.title}
              </h3>
            </div>

            {activeChapter.id === 'walkthrough' && lesson.visualPreview && !compact && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="hidden lg:block w-80 max-w-[40%] rounded-xl border border-white/25 bg-white/95 p-2 text-slate-900 shadow-lg"
              >
                <div className="max-h-40 overflow-hidden scale-[0.9] origin-top">
                  <VisualCodePreview preview={lesson.visualPreview} />
                </div>
              </div>
            )}
          </div>

          {/* Center Animated Comparison for Detective Chapter */}
          {activeChapter.id === 'detective' && (
            <div className="my-auto grid grid-cols-1 gap-2.5 sm:grid-cols-2 max-w-3xl">
              <div className="rounded-xl border-2 border-rose-400/80 bg-rose-950/85 p-3 backdrop-blur-xs">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-200">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>Common Trap</span>
                </div>
                <p className="mt-1 text-xs sm:text-sm font-medium text-white leading-snug">
                  {activeChapter.trapText}
                </p>
              </div>
              <div className="rounded-xl border-2 border-emerald-400/85 bg-emerald-950/85 p-3 backdrop-blur-xs">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Smart Fix</span>
                </div>
                <p className="mt-1 text-xs sm:text-sm font-medium text-white leading-snug">
                  {activeChapter.fixText}
                </p>
              </div>
            </div>
          )}

          {/* Animated Step Bullets for Walkthrough / Challenge */}
          {(activeChapter.id === 'walkthrough' || activeChapter.id === 'challenge') &&
            activeChapter.secondaryBullets.length > 0 && (
              <div className="my-auto hidden sm:grid max-w-xl gap-1.5">
                {activeChapter.secondaryBullets
                  .slice(0, isPlaying ? visibleStepCount : 3)
                  .map((b, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 rounded-lg border border-white/15 bg-slate-950/75 px-3 py-1.5 text-xs text-slate-100 backdrop-blur-xs"
                    >
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-strand-systems font-mono text-xs font-bold text-white">
                        {i + 1}
                      </span>
                      <span className="leading-snug">{b}</span>
                    </div>
                  ))}
              </div>
            )}

          {/* Center Play Button Overlay when paused */}
          {!isPlaying && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full border-2 border-white/70 bg-strand-systems/90 text-white shadow-2xl backdrop-blur-xs transition-transform hover:scale-105">
                {elapsedSec >= totalSec ? (
                  <RotateCcw className="h-7 w-7 sm:h-8 sm:w-8" />
                ) : (
                  <Play className="h-7 w-7 sm:h-8 sm:w-8 translate-x-0.5" fill="currentColor" />
                )}
              </div>
            </div>
          )}

          {/* Bottom Bilingual Closed Captions */}
          {showCaptions && (
            <div className="mx-auto w-full max-w-3xl rounded-xl border border-white/15 bg-slate-950/82 px-3.5 py-2 text-center backdrop-blur-xs">
              <p className="text-xs sm:text-sm font-semibold text-white leading-snug">
                {activeChapter.captionEn}
              </p>
              {activeChapter.captionAr && (
                <p
                  dir="rtl"
                  lang="ar"
                  className="mt-0.5 text-xs sm:text-xs font-medium text-amber-200 leading-snug"
                >
                  {activeChapter.captionAr}
                </p>
              )}
            </div>
          )}
        </div>
      </button>

      {/* Video Control Bar */}
      <div className="border-t border-white/10 bg-slate-950 px-3.5 py-2.5 sm:px-4 space-y-2">
        {/* Timeline Scrubber */}
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-xs font-bold text-slate-300 tabular-nums w-9 shrink-0">
            {formatTime(elapsedSec)}
          </span>
          <input
            type="range"
            min={0}
            max={totalSec}
            step={0.5}
            value={Math.min(totalSec, elapsedSec)}
            onChange={(e) => seekTo(Number(e.target.value))}
            aria-label="Lesson video timeline"
            className="h-2 flex-1 cursor-pointer appearance-none rounded-lg bg-slate-700 accent-strand-systems"
          />
          <span className="font-mono text-xs font-bold text-slate-400 tabular-nums w-9 text-right shrink-0">
            {formatTime(totalSec)}
          </span>
        </div>

        {/* Buttons Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pause lesson video' : 'Play lesson video'}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-strand-systems px-3 text-xs font-extrabold text-white hover:bg-strand-systems-deep transition-colors"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'Pause' : elapsedSec >= totalSec ? 'Replay' : 'Play'}</span>
            </button>

            <button
              type="button"
              onClick={() => setVoiceEnabled((v) => {
                if (v) stopSpeech();
                return !v;
              })}
              aria-label={voiceEnabled ? 'Mute voice narration' : 'Enable voice narration'}
              className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-bold transition-colors ${
                voiceEnabled
                  ? 'border-emerald-500/60 bg-emerald-950/60 text-emerald-200'
                  : 'border-white/15 bg-white/5 text-slate-300'
              }`}
            >
              {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{voiceEnabled ? 'Voice On' : 'Muted'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCaptions((c) => !c)}
              aria-label={showCaptions ? 'Hide captions' : 'Show captions'}
              className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-bold transition-colors ${
                showCaptions
                  ? 'border-amber-400/60 bg-amber-950/60 text-amber-200'
                  : 'border-white/15 bg-white/5 text-slate-300'
              }`}
            >
              <Captions className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">CC</span>
            </button>

            <button
              type="button"
              onClick={cycleSpeed}
              aria-label="Change playback speed"
              className="inline-flex h-9 items-center rounded-lg border border-white/15 bg-white/5 px-2.5 font-mono text-xs font-bold text-slate-200 hover:bg-white/15"
            >
              {speed}×
            </button>
          </div>

          {/* Clickable 5-Chapter Pills */}
          <div className="flex flex-wrap items-center gap-1">
            {chapters.map((ch, idx) => {
              const active = idx === activeChapterIdx;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => jumpToChapter(idx)}
                  className={`h-8 rounded-lg border px-2 font-mono text-xs font-bold transition-colors whitespace-nowrap ${
                    active
                      ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                      : 'border-white/10 bg-white/5 text-slate-400 hover:border-white/30 hover:text-white'
                  }`}
                >
                  {ch.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  if (isFullscreen) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${lesson.title} lesson video player`}
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-3 sm:p-6 backdrop-blur-xs"
        onClick={() => setIsFullscreen(false)}
      >
        <div
          className="h-full w-full flex items-center justify-center"
          onClick={(e) => e.stopPropagation()}
        >
          {playerBody}
        </div>
      </div>
    );
  }

  return playerBody;
}
