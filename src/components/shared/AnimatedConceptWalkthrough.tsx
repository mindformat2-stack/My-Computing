import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Film,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Lesson, Unit } from '../../types/afl';
import {
  type HighlightedNarrationController,
  speakHighlightedBritishSentences,
} from '../../utils/britishSpeechNarration';
import {
  CONCEPT_WALKTHROUGH_CATALOG,
  CONCEPT_WALKTHROUGH_IDS,
  type ConceptWalkthroughId,
  type ConceptWalkthroughSpec,
  resolveConceptWalkthroughForLesson,
} from '../../utils/conceptWalkthroughCatalog';
import { magicSoundFx } from '../../utils/magicSoundFx';
import {
  CINEMATIC_SIM_BACKDROPS,
  resolveCinematicBackdropForLesson,
  type CinematicBackdropSpec,
} from '../../utils/cinematicSimBackdrop';

interface AnimatedConceptWalkthroughProps {
  unit: Unit;
  lesson?: Lesson | null;
  /** Optional explicit domain override */
  initialWalkthroughId?: ConceptWalkthroughId;
  /** Whether to show bilingual Arabic key-term ribbon by default */
  showArabicTerms?: boolean;
  /** Allow switching between all 5 concept walkthroughs (useful in Explore / Teacher Preview) */
  allowDomainSwitcher?: boolean;
  /** Honour pupil or OS reduced-motion preference */
  reducedMotion?: boolean;
  /** Optional compact density for embedded cards */
  compact?: boolean;
  /** Optional callback fired when pupil watches past 80% or steps through chapters */
  onWalkthroughCompleted?: (walkthroughId: ConceptWalkthroughId) => void;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function usePrefersReducedMotion(override?: boolean): boolean {
  const [osReduced, setOsReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const listener = (e: MediaQueryListEvent) => setOsReduced(e.matches);
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  return Boolean(override || osReduced);
}

export function AnimatedConceptWalkthrough({
  unit,
  lesson,
  initialWalkthroughId,
  showArabicTerms = true,
  allowDomainSwitcher = false,
  reducedMotion = false,
  compact = false,
  onWalkthroughCompleted,
}: AnimatedConceptWalkthroughProps) {
  const resolvedDefault = useMemo(
    () =>
      initialWalkthroughId
        ? CONCEPT_WALKTHROUGH_CATALOG[initialWalkthroughId]
        : resolveConceptWalkthroughForLesson(unit, lesson),
    [initialWalkthroughId, unit, lesson]
  );

  const [selectedId, setSelectedId] = useState<ConceptWalkthroughId>(resolvedDefault.id);
  const spec: ConceptWalkthroughSpec = CONCEPT_WALKTHROUGH_CATALOG[selectedId] ?? resolvedDefault;

  // Match the exact photorealistic real-world cinematic sci-fi studio for EVERY unit & lesson
  // when viewing the lesson's own concept film; when manually switching tabs, show that tab's scene.
  const activeCinemaBackdrop: CinematicBackdropSpec = useMemo(() => {
    if (selectedId === resolvedDefault.id) {
      return resolveCinematicBackdropForLesson(unit, lesson);
    }
    return CINEMATIC_SIM_BACKDROPS[selectedId];
  }, [selectedId, resolvedDefault.id, unit, lesson]);

  const isReducedMotion = usePrefersReducedMotion(reducedMotion);
  const [isPlaying, setIsPlaying] = useState<boolean>(!isReducedMotion);
  const [progress, setProgress] = useState<number>(isReducedMotion ? 0.35 : 0);
  const [showTranscript, setShowTranscript] = useState(false);
  const [showFlowPrompt, setShowFlowPrompt] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [unlockedHintTier, setUnlockedHintTier] = useState<0 | 1 | 2 | 3>(0);
  const [speakingChapterIdx, setSpeakingChapterIdx] = useState<number | null>(null);
  const [completedNotified, setCompletedNotified] = useState(false);

  const narrationRef = useRef<HighlightedNarrationController | null>(null);
  const lastFrameRef = useRef<number | null>(null);

  // Sync when lesson/unit changes
  useEffect(() => {
    setSelectedId(resolvedDefault.id);
    setProgress(isReducedMotion ? 0.35 : 0);
    setIsPlaying(!isReducedMotion);
    setUnlockedHintTier(0);
    setCompletedNotified(false);
    narrationRef.current?.stop();
    narrationRef.current = null;
    setSpeakingChapterIdx(null);
  }, [resolvedDefault.id, lesson?.id, isReducedMotion]);

  // Cleanup narration on unmount
  useEffect(() => {
    return () => {
      narrationRef.current?.stop();
      narrationRef.current = null;
    };
  }, []);

  // Smooth 60fps requestAnimationFrame timeline loop (automatically paused under reduced motion)
  useEffect(() => {
    if (!isPlaying || isReducedMotion) {
      lastFrameRef.current = null;
      return;
    }

    let rafId = 0;
    const durationMs = spec.durationSeconds * 1000;

    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const deltaMs = Math.min(80, now - lastFrameRef.current);
      lastFrameRef.current = now;

      setProgress((prev) => {
        const next = prev + deltaMs / durationMs;
        if (next >= 1) {
          return 0;
        }
        return next;
      });
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      lastFrameRef.current = null;
    };
  }, [isPlaying, isReducedMotion, spec.durationSeconds]);

  // Notify completion once pupil has watched past 82%
  useEffect(() => {
    if (progress >= 0.82 && !completedNotified) {
      setCompletedNotified(true);
      onWalkthroughCompleted?.(spec.id);
    }
  }, [progress, completedNotified, onWalkthroughCompleted, spec.id]);

  const activeChapterIdx = useMemo(() => {
    if (speakingChapterIdx !== null) return speakingChapterIdx;
    const found = spec.chapters.findIndex((c) => progress >= c.start && progress < c.end);
    return found >= 0 ? found : spec.chapters.length - 1;
  }, [progress, spec.chapters, speakingChapterIdx]);

  const activeChapter = spec.chapters[activeChapterIdx] ?? spec.chapters[0];

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      const next = !prev;
      magicSoundFx.playTap();
      return next;
    });
  }, []);

  const handleRestart = useCallback(() => {
    magicSoundFx.playTap();
    setProgress(0);
    setIsPlaying(!isReducedMotion);
  }, [isReducedMotion]);

  const handleJumpChapter = useCallback(
    (idx: number) => {
      const target = spec.chapters[idx];
      if (!target) return;
      magicSoundFx.playTap();
      setProgress(target.start + 0.02);
      if (idx === spec.chapters.length - 1 && !completedNotified) {
        setCompletedNotified(true);
        onWalkthroughCompleted?.(spec.id);
      }
    },
    [spec.chapters, spec.id, completedNotified, onWalkthroughCompleted]
  );

  const handleToggleNarration = useCallback(() => {
    if (speakingChapterIdx !== null) {
      narrationRef.current?.stop();
      narrationRef.current = null;
      setSpeakingChapterIdx(null);
      return;
    }
    const sentences = spec.chapters.map((c) => c.caption);
    narrationRef.current = speakHighlightedBritishSentences(sentences, {
      rate: 0.94,
      onSentenceIndex: (idx) => {
        setSpeakingChapterIdx(idx);
        if (idx !== null && spec.chapters[idx]) {
          setProgress(spec.chapters[idx].start + 0.04);
        }
      },
      onDone: () => {
        setSpeakingChapterIdx(null);
        narrationRef.current = null;
      },
    });
  }, [speakingChapterIdx, spec.chapters]);

  const handleCopyFlowPrompt = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(spec.googleFlowPrompt);
      setCopiedPrompt(true);
      magicSoundFx.playSuccess();
      window.setTimeout(() => setCopiedPrompt(false), 2400);
    } catch {
      setCopiedPrompt(false);
    }
  }, [spec.googleFlowPrompt]);

  const elapsedSec = Math.round(progress * spec.durationSeconds);

  return (
    <section
      aria-label={`Animated concept walkthrough: ${spec.title}`}
      className="studio-card overflow-hidden"
    >
      {/* Top Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 px-4 py-3.5 sm:px-5">
        <div className="min-w-0 flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-900 text-amber-300">
            <Film className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span className="text-blue-900 dark:text-blue-300">Concept film</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-800 dark:text-amber-300">
                {spec.ncStrandBadge}
              </span>
            </div>
            <h3 className="mt-0.5 font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
              {spec.title}
            </h3>
            {!compact && (
              <p className="mt-0.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                {spec.subtitle}
              </p>
            )}
          </div>
        </div>

        {/* Optional 5-Domain Switcher */}
        {allowDomainSwitcher && (
          <div
            className="grid w-full grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 pt-1"
            role="tablist"
            aria-label="Choose concept walkthrough"
          >
            {CONCEPT_WALKTHROUGH_IDS.map((id, idx) => {
              const item = CONCEPT_WALKTHROUGH_CATALOG[id];
              const active = id === spec.id;
              const isLastOddMobile =
                idx === CONCEPT_WALKTHROUGH_IDS.length - 1 &&
                CONCEPT_WALKTHROUGH_IDS.length % 2 === 1;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    magicSoundFx.playTap();
                    setSelectedId(id);
                    setProgress(isReducedMotion ? 0.35 : 0);
                    setUnlockedHintTier(0);
                    narrationRef.current?.stop();
                    setSpeakingChapterIdx(null);
                  }}
                  className={`min-h-[48px] w-full rounded-xl border transition-colors duration-150 px-3 py-1.5 text-center text-xs font-semibold ${
                    isLastOddMobile ? 'col-span-2 sm:col-span-1' : ''
                  } ${
                    active
                      ? 'border-blue-900 bg-blue-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-400 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 16:9 Responsive Motion Stage — Unobstructed Scene & Calm Reading Caption Bar */}
      <div className="p-4 sm:p-5 space-y-3.5">
        <div className="mx-auto w-full max-w-4xl space-y-3">
          {/* Calm Mascot Cue & Live Chapter Readout (above the canvas) */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-1">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
              <img
                src={spec.mascotAvatarSrc}
                alt={spec.mascotName}
                className="h-9 w-9 rounded-full ring-1 ring-amber-400/70 object-cover shrink-0 bg-blue-950"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-blue-900 dark:text-amber-300 leading-tight">
                  {spec.mascotName} &amp; {spec.coMascotName}
                </p>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-snug">
                  {spec.companionBubble}
                </p>
              </div>
            </div>
            <p className="self-start sm:self-center shrink-0 font-mono text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
              {activeChapter.label} · {elapsedSec}s / {spec.durationSeconds}s
            </p>
          </div>

          {/* 100% Unobstructed 16:9 Animated Concept Canvas */}
          <div className="relative w-full aspect-video overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-950">
            <WalkthroughSceneSvg
              specId={spec.id}
              backdrop={activeCinemaBackdrop}
              progress={progress}
              reducedMotion={isReducedMotion}
            />
          </div>

          {/* Synchronised High-Contrast Captions Strip (Dedicated Below-Stage Area) */}
          <div
            aria-live="polite"
            className="w-full rounded-xl bg-slate-950 px-4 py-3 text-white"
          >
            <p className="text-xs sm:text-sm font-medium leading-relaxed text-white max-w-[75ch]">
              <span
                className={
                  speakingChapterIdx === activeChapterIdx
                    ? 'rounded bg-amber-400 px-1.5 py-0.5 text-slate-950 font-bold'
                    : ''
                }
              >
                {activeChapter.caption}
              </span>
            </p>
          </div>
        </div>

        {/* Interactive Scrubber & Symmetric Controls Deck */}
        <div className="mx-auto w-full max-w-4xl space-y-3">
          {/* Timeline Scrubber */}
          <div className="flex items-center gap-3">
            <label htmlFor={`walkthrough-scrubber-${spec.id}`} className="sr-only">
              Walkthrough timeline progress
            </label>
            <input
              id={`walkthrough-scrubber-${spec.id}`}
              type="range"
              min={0}
              max={100}
              value={Math.round(progress * 100)}
              onChange={(e) => {
                setProgress(Number(e.target.value) / 100);
                setIsPlaying(false);
              }}
              className="h-2.5 w-full cursor-pointer rounded-full accent-amber-500"
            />
            <span className="font-mono text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
              {Math.round(progress * 100)}%
            </span>
          </div>

          {/* Symmetric Primary Action Row (min-h-[48px] tactile) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border-b-2 border-blue-950 bg-blue-900 px-3 py-2 text-xs font-extrabold text-white hover:bg-blue-800 active:border-b active:translate-y-[3px] transition-all duration-150"
            >
              {isPlaying && !isReducedMotion ? (
                <>
                  <Pause className="h-4 w-4 shrink-0" />
                  <span>Pause Scene</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 shrink-0" />
                  <span>{isReducedMotion ? 'Step Motion' : 'Play Scene'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleNarration}
              className={`min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-b-2 active:border-b active:translate-y-[1px] transition-all duration-150 px-3 py-2 text-xs font-extrabold ${
                speakingChapterIdx !== null
                  ? 'border-amber-700 bg-amber-400 text-slate-950'
                  : 'border-amber-600 bg-amber-500 text-slate-950 hover:bg-amber-400'
              }`}
            >
              {speakingChapterIdx !== null ? (
                <>
                  <VolumeX className="h-4 w-4 shrink-0" />
                  <span>Stop Reading</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4 shrink-0" />
                  <span>Read to Me</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleRestart}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-b-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-extrabold text-slate-800 dark:text-slate-100 hover:border-blue-600 active:border-b active:translate-y-[1px] transition-all duration-150"
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              <span>Replay</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTranscript((v) => !v)}
              aria-expanded={showTranscript}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-b-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-extrabold text-slate-800 dark:text-slate-100 hover:border-blue-600 active:border-b active:translate-y-[1px] transition-all duration-150"
            >
              <FileText className="h-4 w-4 shrink-0" />
              <span>{showTranscript ? 'Hide Script' : 'Full Script'}</span>
            </button>
          </div>

          {/* 4-Chapter Symmetric Jump Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {spec.chapters.map((chapter, idx) => {
              const isActive = idx === activeChapterIdx;
              const isSpoken = idx === speakingChapterIdx;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => handleJumpChapter(idx)}
                  className={`min-h-[48px] rounded-xl border border-b-2 active:border-b active:translate-y-[1px] transition-all duration-150 px-3 py-2 text-start text-xs font-bold ${
                    isSpoken
                      ? 'border-amber-600 bg-amber-100 text-slate-950 ring-2 ring-amber-400'
                      : isActive
                        ? 'border-blue-900 bg-blue-50 text-blue-950 dark:border-blue-400 dark:bg-blue-950/60 dark:text-blue-100'
                        : 'border-slate-300 bg-slate-50 text-slate-700 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200'
                  }`}
                >
                  {chapter.label}
                </button>
              );
            })}
          </div>

          {/* Bilingual Arabic Key-Term Ribbon */}
          {showArabicTerms && (
            <div className="rounded-xl border border-blue-200/80 dark:border-slate-700 bg-blue-50/55 dark:bg-slate-800/70 px-3.5 py-2.5">
              <p className="text-xs font-extrabold text-blue-950 dark:text-blue-200 mb-2">
                Key Computing Words (English &amp; Arabic)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {spec.arabicKeyTerms.map((term) => (
                  <div
                    key={term.english}
                    className="rounded-lg border border-white/80 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 flex items-center justify-between gap-2"
                  >
                    <bdi dir="ltr" className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {term.english}
                    </bdi>
                    <span dir="rtl" className="font-arabic text-xs font-bold text-blue-900 dark:text-amber-300">
                      {term.arabic}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sentence-Highlighted Full Transcript Drawer */}
          {showTranscript && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 p-3.5 space-y-2">
              <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                Synchronised British English Transcript
              </p>
              <ol className="space-y-1.5">
                {spec.chapters.map((chapter, idx) => {
                  const highlighted = idx === speakingChapterIdx || idx === activeChapterIdx;
                  return (
                    <li
                      key={chapter.id}
                      className={`rounded-lg px-2.5 py-1.5 text-xs leading-relaxed transition-colors ${
                        highlighted
                          ? 'bg-amber-100 text-slate-950 font-bold border border-amber-300'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span className="font-extrabold mr-1.5">{chapter.label}:</span>
                      {chapter.caption}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {/* 3-Step Progressive Hint Coach + Companion Google Flow Prompt */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* 3-Step Progressive Hint */}
            <div className="rounded-xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/75 dark:bg-slate-800/80 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-950 dark:text-amber-200">
                  <Lightbulb className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  3-Step Thinking Hints ({unlockedHintTier}/3)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    magicSoundFx.playTap();
                    setUnlockedHintTier((t) => (t >= 3 ? 0 : ((t + 1) as 0 | 1 | 2 | 3)));
                  }}
                  className="min-h-[48px] rounded-xl border-b-2 border-amber-600 bg-amber-400 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300 active:border-b active:translate-y-[1px] transition-all duration-150"
                >
                  {unlockedHintTier === 0
                    ? 'Show Hint 1'
                    : unlockedHintTier < 3
                      ? `Next Hint (${unlockedHintTier + 1}/3)`
                      : 'Hide Hints'}
                </button>
              </div>
              {unlockedHintTier > 0 && (
                <div className="space-y-1.5">
                  {spec.progressiveHints.slice(0, unlockedHintTier).map((hint) => (
                    <p
                      key={hint.step}
                      className="rounded-lg bg-white/90 dark:bg-slate-900/90 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 leading-relaxed"
                    >
                      <strong className="text-blue-900 dark:text-amber-300">
                        Step {hint.step} ({hint.tierLabel}):
                      </strong>{' '}
                      {hint.text}
                    </p>
                  ))}
                </div>
              )}
            </div>

            {/* Collapsible Google Flow 16:9 Companion Prompt */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/85 dark:bg-slate-800/80 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowFlowPrompt((v) => !v)}
                  aria-expanded={showFlowPrompt}
                  className="min-h-[48px] flex-1 inline-flex items-center justify-between gap-2 rounded-xl border border-b-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-start text-xs font-extrabold text-slate-800 dark:text-slate-100 hover:border-blue-500 active:border-b active:translate-y-[1px] transition-all duration-150"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-blue-800 dark:text-amber-300" />
                    Google Flow 16:9 Video Prompt
                  </span>
                  {showFlowPrompt ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleCopyFlowPrompt}
                  className="min-h-[48px] inline-flex items-center gap-1.5 rounded-xl border-b-2 border-blue-950 bg-blue-900 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-blue-800 active:border-b active:translate-y-[1px] transition-all duration-150 shrink-0"
                >
                  {copiedPrompt ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedPrompt ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              {showFlowPrompt && (
                <p className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                  {spec.googleFlowPrompt}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
 * 16:9 REAL-WORLD CINEMATIC SCI-FI SIMULATION STAGES (60FPS LIVE HUD OVERLAYS)
 * Photorealistic cinema backdrops + crisp holographic telemetry in house palette:
 * Royal Blue #1E3A8A · Deep Navy #0F172A · Warm Gold #F59E0B · Emerald #0F8B6D · Vermilion #E04E32
 * ============================================================================ */

function WalkthroughSceneSvg({
  specId,
  backdrop,
  progress,
  reducedMotion,
}: {
  specId: ConceptWalkthroughId;
  backdrop: CinematicBackdropSpec;
  progress: number;
  reducedMotion: boolean;
}) {
  const p = clamp01(progress);
  const media = backdrop;
  const cameraScale = reducedMotion
    ? media.baseScale
    : lerp(media.baseScale, media.driftScale, 0.5 - Math.cos(p * Math.PI * 2) * 0.5);
  const cameraPanX = reducedMotion ? 0 : Math.sin(p * Math.PI * 2) * 0.8;

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-950 select-none">
      {/* Real-world cinematic backdrop with subtle optical camera drift */}
      <img
        src={media.src}
        alt={media.alt}
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-150 ease-linear will-change-transform"
        style={{
          objectPosition: media.objectPosition,
          transform: `scale(${cameraScale.toFixed(4)}) translate3d(${cameraPanX.toFixed(2)}%, 0, 0)`,
        }}
      />

      {/* Subtle architectural vignette & edge contrast scrim (preserves photo brightness & depth) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(15,23,42,0.06)_0%,rgba(15,23,42,0.48)_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/75 via-slate-950/25 to-transparent"
      />

      {/* Subtle Live Environment Tag */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-3 end-3 z-20 rounded-lg border border-amber-300/40 bg-slate-950/75 px-2.5 py-1 text-xs font-bold tracking-wide text-amber-200 backdrop-blur-sm"
      >
        {media.environmentLabel}
      </div>

      {/* Live 60fps Holographic Telemetry Overlay */}
      <div className="relative z-10 h-full w-full">
        {specId === 'networks-packets' && (
          <NetworksPacketsScene progress={p} reducedMotion={reducedMotion} />
        )}
        {specId === 'coding-loops' && (
          <CodingLoopsScene progress={p} reducedMotion={reducedMotion} />
        )}
        {specId === 'data-sensors' && (
          <DataSensorsScene progress={p} reducedMotion={reducedMotion} />
        )}
        {specId === 'media-pixels' && (
          <MediaPixelsScene progress={p} reducedMotion={reducedMotion} />
        )}
        {specId === 'safety-shield' && (
          <SafetyShieldScene progress={p} reducedMotion={reducedMotion} />
        )}
      </div>
    </div>
  );
}

function NetworksPacketsScene({ progress, reducedMotion }: { progress: number; reducedMotion: boolean }) {
  // Packets strictly travel across open optical airspace:
  // Tablet exit (234, 266) -> Router entry (326, 200) -> Router exit (478, 200) -> Server entry (616, 212)
  // Labels sit cleanly underneath each real hardware plinth so packets can NEVER overlap text.
  const packetPositions = [0, 1, 2].map((i) => {
    const startOffset = i * 0.1;
    const local = clamp01((progress - startOffset) / 0.72);
    const inTransit = local > 0.02 && local < 0.98;
    const arrived = local >= 0.96;

    // Two smooth quadratic Bezier legs with gentle vertical separation per packet
    const legSpread = (i - 1) * 20;
    let x = 234;
    let y = 266;

    if (local < 0.5) {
      const t = local * 2;
      const omt = 1 - t;
      const cx = 278;
      const cy = 176 + legSpread;
      x = omt * omt * 234 + 2 * omt * t * cx + t * t * 326;
      y = omt * omt * 266 + 2 * omt * t * cy + t * t * 200;
    } else {
      const t = (local - 0.5) * 2;
      const omt = 1 - t;
      const cx = 548;
      const cy = 148 + legSpread;
      x = omt * omt * 478 + 2 * omt * t * cx + t * t * 616;
      y = omt * omt * 200 + 2 * omt * t * cy + t * t * 212;
    }

    return {
      x,
      y,
      label: `${i + 1}/3`,
      arrived,
      inTransit,
      opacity: local < 0.01 ? 0 : arrived ? 0.92 : 1,
    };
  });

  const allArrived = progress >= 0.82;
  const dashOffset = reducedMotion ? 0 : -progress * 180;
  const ringOpacity = reducedMotion ? 0.55 : 0.4 + Math.sin(progress * Math.PI * 8) * 0.25;
  const ringR = reducedMotion ? 74 : 70 + Math.sin(progress * Math.PI * 8) * 6;
  const receivedCount = packetPositions.filter((pkt) => pkt.arrived).length;

  return (
    <svg
      viewBox="0 0 800 450"
      className="h-full w-full"
      role="img"
      aria-label="Live fibre-optic packet routing simulation over real-world network hall"
    >
      <defs>
        <filter id="netGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="3.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id="netBeamLeft" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#34D399" />
        </linearGradient>
        <linearGradient id="netBeamRight" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
      </defs>

      {/* Luminous Optical Laser Pathways Bridging the Real Hardware */}
      <path
        d="M 234 266 Q 278 176 326 200"
        fill="none"
        stroke="#60A5FA"
        strokeWidth="5"
        strokeLinecap="round"
        strokeOpacity="0.34"
        filter="url(#netGlow)"
      />
      <path
        d="M 234 266 Q 278 176 326 200"
        fill="none"
        stroke="url(#netBeamLeft)"
        strokeWidth="2.5"
        strokeDasharray="10 8"
        strokeDashoffset={dashOffset}
        strokeLinecap="round"
      />
      <path
        d="M 478 200 Q 548 148 616 212"
        fill="none"
        stroke="#34D399"
        strokeWidth="5"
        strokeLinecap="round"
        strokeOpacity="0.32"
        filter="url(#netGlow)"
      />
      <path
        d="M 478 200 Q 548 148 616 212"
        fill="none"
        stroke="url(#netBeamRight)"
        strokeWidth="2.5"
        strokeDasharray="10 8"
        strokeDashoffset={dashOffset}
        strokeLinecap="round"
      />

      {/* Subtle Optical Target Halo Around Hovering Glass Router */}
      <circle
        cx="402"
        cy="200"
        r={ringR}
        fill="none"
        stroke="#F59E0B"
        strokeWidth="1.5"
        strokeDasharray="6 6"
        strokeOpacity={ringOpacity}
      />

      {/* Hardware Port Anchor Dots */}
      <circle cx="234" cy="266" r="5" fill="#60A5FA" stroke="#FFFFFF" strokeWidth="1.5" />
      <circle cx="326" cy="200" r="4.5" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1.5" />
      <circle cx="478" cy="200" r="4.5" fill="#34D399" stroke="#FFFFFF" strokeWidth="1.5" />
      <circle
        cx="616"
        cy="212"
        r="5.5"
        fill={allArrived ? '#10B981' : '#F59E0B'}
        stroke="#FFFFFF"
        strokeWidth="1.5"
      />

      {/* Subtle Top-Left Live Status Telemetry Chip */}
      <g transform="translate(22, 22)">
        <rect
          width="174"
          height="30"
          rx="10"
          fill="#0F172A"
          fillOpacity="0.72"
          stroke="#60A5FA"
          strokeOpacity="0.55"
          strokeWidth="1.2"
        />
        <circle cx="16" cy="15" r="4" fill={allArrived ? '#10B981' : '#F59E0B'} />
        <text x="28" y="19" fill="#F8FAFC" fontSize="11" fontWeight="800" letterSpacing="0.5">
          {allArrived ? 'FILE REASSEMBLED' : `PACKETS ARRIVED: ${receivedCount}/3`}
        </text>
      </g>

      {/* Non-Overlapping Hardware Plinth Labels (safely below optical lanes) */}
      <g transform="translate(46, 392)">
        <rect
          width="162"
          height="36"
          rx="10"
          fill="#0F172A"
          fillOpacity="0.8"
          stroke="#93C5FD"
          strokeOpacity="0.55"
          strokeWidth="1.2"
        />
        <text x="81" y="16" textAnchor="middle" fill="#FDE68A" fontSize="10.5" fontWeight="900" letterSpacing="0.6">
          TABLET
        </text>
        <text x="81" y="29" textAnchor="middle" fill="#E2E8F0" fontSize="9.5" fontWeight="700">
          Splits file: 1/3 · 2/3 · 3/3
        </text>
      </g>

      <g transform="translate(321, 306)">
        <rect
          width="162"
          height="34"
          rx="10"
          fill="#0F172A"
          fillOpacity="0.78"
          stroke="#F59E0B"
          strokeOpacity="0.65"
          strokeWidth="1.2"
        />
        <text x="81" y="15" textAnchor="middle" fill="#FDE68A" fontSize="10.5" fontWeight="900" letterSpacing="0.6">
          OPTICAL ROUTER
        </text>
        <text x="81" y="27" textAnchor="middle" fill="#CBD5E1" fontSize="9.2" fontWeight="700">
          Reads address &amp; steers
        </text>
      </g>

      <g transform="translate(598, 392)">
        <rect
          width="166"
          height="36"
          rx="10"
          fill={allArrived ? '#064E3B' : '#0F172A'}
          fillOpacity="0.84"
          stroke={allArrived ? '#10B981' : '#93C5FD'}
          strokeOpacity="0.7"
          strokeWidth="1.3"
        />
        <text x="83" y="16" textAnchor="middle" fill={allArrived ? '#6EE7B7' : '#FDE68A'} fontSize="10.5" fontWeight="900" letterSpacing="0.6">
          {allArrived ? 'SERVER · COMPLETE' : 'CLOUD SERVER'}
        </text>
        <text x="83" y="29" textAnchor="middle" fill="#E2E8F0" fontSize="9.5" fontWeight="700">
          {allArrived ? 'All 3 packets rebuilt' : `Receiving ${receivedCount}/3`}
        </text>
      </g>

      {/* Moving Numbered Optical Data Packets (confined strictly to open airspace) */}
      {packetPositions.map((pkt) =>
        pkt.opacity <= 0 ? null : (
          <g
            key={pkt.label}
            transform={`translate(${pkt.x - 21}, ${pkt.y - 14})`}
            opacity={pkt.opacity}
            filter="url(#netGlow)"
          >
            <rect
              width="42"
              height="28"
              rx="8"
              fill={pkt.arrived ? '#0F8B6D' : '#F59E0B'}
              stroke="#FFFFFF"
              strokeWidth="2"
            />
            <text
              x="21"
              y="18"
              textAnchor="middle"
              fill={pkt.arrived ? '#FFFFFF' : '#0F172A'}
              fontSize="11.5"
              fontWeight="900"
            >
              {pkt.label}
            </text>
          </g>
        )
      )}
    </svg>
  );
}

function CodingLoopsScene({ progress, reducedMotion }: { progress: number; reducedMotion: boolean }) {
  // Perspective-aligned waypoints tracing the real glowing gold laser square in the robotics bay
  // Corner 1 (front-left rover start) -> Corner 2 (back-left) -> Corner 3 (back-right) -> Corner 4 (front-right)
  const loopPhase = clamp01((progress - 0.14) / 0.74);
  const seg = loopPhase * 4;
  const corners = [
    { id: 1, x: 406, y: 342 },
    { id: 2, x: 406, y: 248 },
    { id: 3, x: 734, y: 248 },
    { id: 4, x: 758, y: 342 },
  ];

  let botX = corners[0].x;
  let botY = corners[0].y;
  let cornersLit = 0;

  if (seg <= 1) {
    botX = lerp(corners[0].x, corners[1].x, seg);
    botY = lerp(corners[0].y, corners[1].y, seg);
    cornersLit = seg > 0.04 ? 1 : 0;
  } else if (seg <= 2) {
    botX = lerp(corners[1].x, corners[2].x, seg - 1);
    botY = lerp(corners[1].y, corners[2].y, seg - 1);
    cornersLit = 2;
  } else if (seg <= 3) {
    botX = lerp(corners[2].x, corners[3].x, seg - 2);
    botY = lerp(corners[2].y, corners[3].y, seg - 2);
    cornersLit = 3;
  } else {
    botX = lerp(corners[3].x, corners[0].x, seg - 3);
    botY = lerp(corners[3].y, corners[0].y, seg - 3);
    cornersLit = 4;
  }

  const activeBlock = seg % 1 < 0.72 ? 'move' : 'turn';
  const pulseR = reducedMotion ? 19 : 17 + Math.sin(progress * Math.PI * 10) * 4;

  return (
    <svg
      viewBox="0 0 800 450"
      className="h-full w-full"
      role="img"
      aria-label="Repeat 4 times loop simulation overlaid on real-world robotics testing bay"
    >
      <defs>
        <filter id="codeGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Left Zone: Frosted Dark Glass Holographic Code Stack */}
      <g transform="translate(28, 108)">
        <rect
          width="282"
          height="226"
          rx="18"
          fill="#0F172A"
          fillOpacity="0.74"
          stroke="#60A5FA"
          strokeOpacity="0.55"
          strokeWidth="1.5"
        />
        <text x="20" y="28" fill="#93C5FD" fontSize="10.5" fontWeight="800" letterSpacing="0.8">
          AUTONOMOUS LOOP HUD
        </text>

        {/* REPEAT 4x C-Block */}
        <rect
          x="18"
          y="42"
          width="246"
          height="42"
          rx="11"
          fill="#F59E0B"
          stroke="#FEF3C7"
          strokeWidth="1.8"
        />
        <text x="34" y="68" fill="#0F172A" fontSize="14" fontWeight="900">
          REPEAT 4×
        </text>
        <text x="248" y="68" textAnchor="end" fill="#0F172A" fontSize="12.5" fontWeight="900">
          {Math.min(4, Math.floor(seg) + 1)}/4
        </text>

        {/* Nested MOVE FORWARD */}
        <rect
          x="42"
          y="96"
          width="222"
          height="42"
          rx="10"
          fill={activeBlock === 'move' ? '#0F8B6D' : '#1E3A8A'}
          fillOpacity="0.92"
          stroke={activeBlock === 'move' ? '#6EE7B7' : '#60A5FA'}
          strokeWidth={activeBlock === 'move' ? 2.4 : 1.2}
        />
        <text x="58" y="122" fill="#FFFFFF" fontSize="12.8" fontWeight="800">
          MOVE FORWARD 100
        </text>

        {/* Nested TURN RIGHT 90 */}
        <rect
          x="42"
          y="150"
          width="222"
          height="42"
          rx="10"
          fill={activeBlock === 'turn' ? '#0F8B6D' : '#1E3A8A'}
          fillOpacity="0.92"
          stroke={activeBlock === 'turn' ? '#6EE7B7' : '#60A5FA'}
          strokeWidth={activeBlock === 'turn' ? 2.4 : 1.2}
        />
        <text x="58" y="176" fill="#FFFFFF" fontSize="12.8" fontWeight="800">
          TURN RIGHT 90°
        </text>

        <text x="20" y="212" fill="#CBD5E1" fontSize="10" fontWeight="700">
          8 lines saved → 1 clean loop
        </text>
      </g>

      {/* Subtle Guide Path Aligned With Real Laser Square Floor */}
      <polygon
        points="406,342 406,248 734,248 758,342"
        fill="none"
        stroke="#FDE68A"
        strokeWidth="1.8"
        strokeDasharray="6 6"
        strokeOpacity="0.45"
      />

      {/* Luminous Gold Traced Progress Segments */}
      {seg > 0 && (
        <line
          x1={corners[0].x}
          y1={corners[0].y}
          x2={seg >= 1 ? corners[1].x : botX}
          y2={seg >= 1 ? corners[1].y : botY}
          stroke="#F59E0B"
          strokeWidth="4.5"
          strokeLinecap="round"
          filter="url(#codeGlow)"
        />
      )}
      {seg > 1 && (
        <line
          x1={corners[1].x}
          y1={corners[1].y}
          x2={seg >= 2 ? corners[2].x : botX}
          y2={seg >= 2 ? corners[2].y : botY}
          stroke="#F59E0B"
          strokeWidth="4.5"
          strokeLinecap="round"
          filter="url(#codeGlow)"
        />
      )}
      {seg > 2 && (
        <line
          x1={corners[2].x}
          y1={corners[2].y}
          x2={seg >= 3 ? corners[3].x : botX}
          y2={seg >= 3 ? corners[3].y : botY}
          stroke="#F59E0B"
          strokeWidth="4.5"
          strokeLinecap="round"
          filter="url(#codeGlow)"
        />
      )}
      {seg > 3 && (
        <line
          x1={corners[3].x}
          y1={corners[3].y}
          x2={botX}
          y2={botY}
          stroke="#10B981"
          strokeWidth="4.5"
          strokeLinecap="round"
          filter="url(#codeGlow)"
        />
      )}

      {/* Corner Telemetry Beacons 1..4 */}
      {corners.map((c) => {
        const lit = cornersLit >= c.id;
        return (
          <g key={c.id}>
            <circle
              cx={c.x}
              cy={c.y}
              r="14"
              fill={lit ? '#0F8B6D' : '#0F172A'}
              fillOpacity={lit ? 0.92 : 0.78}
              stroke={lit ? '#6EE7B7' : '#FDE68A'}
              strokeWidth="2"
            />
            <text x={c.x} y={c.y + 4.5} textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="900">
              {c.id}
            </text>
          </g>
        );
      })}

      {/* Sleek Live Tracking Target Reticle (never covers rover detail with a cartoon face) */}
      <g transform={`translate(${botX}, ${botY})`} filter="url(#codeGlow)">
        <circle r={pulseR} fill="none" stroke="#F59E0B" strokeWidth="1.6" strokeOpacity="0.85" />
        <circle r="7" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2" />
      </g>

      {/* Bottom Right Status Readout */}
      <g transform="translate(534, 396)">
        <rect
          width="234"
          height="32"
          rx="10"
          fill="#0F172A"
          fillOpacity="0.8"
          stroke="#F59E0B"
          strokeOpacity="0.6"
          strokeWidth="1.2"
        />
        <text x="117" y="20" textAnchor="middle" fill="#FDE68A" fontSize="10.5" fontWeight="800" letterSpacing="0.5">
          {cornersLit === 4 ? 'SQUARE CLOSED · 360° COMPLETE' : `TRACKING SIDE ${Math.min(4, Math.floor(seg) + 1)} OF 4`}
        </text>
      </g>
    </svg>
  );
}

function DataSensorsScene({ progress, reducedMotion }: { progress: number; reducedMotion: boolean }) {
  const barLevel = clamp01((progress - 0.18) / 0.66);
  const optimal = progress >= 0.78;
  const bar1 = lerp(34, 118, barLevel);
  const bar2 = lerp(48, 146, barLevel);
  const bar3 = lerp(60, 174, barLevel);
  const pulseT = (progress * 2.8) % 1;
  // Optical photon travels from the actual brushed-metal probe emerald ring (130, 232) -> panel (458, 214)
  const pulseX = lerp(130, 458, pulseT);
  const pulseY = lerp(232, 214, pulseT) - Math.sin(pulseT * Math.PI) * 32;
  const ringCircumference = 2 * Math.PI * 36;
  const ringOffset = ringCircumference * (1 - lerp(0.32, 0.94, barLevel));

  return (
    <svg
      viewBox="0 0 800 450"
      className="h-full w-full"
      role="img"
      aria-label="Live botanical sensor telemetry simulation overlaid on real-world conservatory"
    >
      <defs>
        <filter id="sensorGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="3.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Sensor Probe Optical Origin Ping */}
      <circle
        cx="130"
        cy="232"
        r={reducedMotion ? 16 : 12 + pulseT * 18}
        fill="none"
        stroke={optimal ? '#34D399' : '#F59E0B'}
        strokeWidth="2"
        strokeOpacity={reducedMotion ? 0.65 : (1 - pulseT) * 0.85}
      />
      <circle cx="130" cy="232" r="5" fill={optimal ? '#10B981' : '#F59E0B'} stroke="#FFFFFF" strokeWidth="1.5" />

      {/* Wireless Optical Signal Arc */}
      <path
        d="M 130 232 Q 294 160 458 214"
        fill="none"
        stroke="#6EE7B7"
        strokeWidth="2"
        strokeDasharray="6 6"
        strokeOpacity="0.65"
      />
      {!reducedMotion && (
        <circle cx={pulseX} cy={pulseY} r="7" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2" filter="url(#sensorGlow)" />
      )}

      {/* Probe Label Chip Anchored Cleanly Under Planter */}
      <g transform="translate(52, 392)">
        <rect
          width="174"
          height="32"
          rx="10"
          fill="#0F172A"
          fillOpacity="0.82"
          stroke="#10B981"
          strokeOpacity="0.65"
          strokeWidth="1.2"
        />
        <text x="87" y="20" textAnchor="middle" fill="#6EE7B7" fontSize="10.2" fontWeight="800" letterSpacing="0.5">
          OPTICAL SOIL PROBE
        </text>
      </g>

      {/* Right Zone: Frosted Dark Smoked-Glass Live Telemetry Console */}
      <g transform="translate(458, 92)">
        <rect
          width="314"
          height="268"
          rx="20"
          fill="#0F172A"
          fillOpacity="0.74"
          stroke="#6EE7B7"
          strokeOpacity="0.48"
          strokeWidth="1.5"
        />
        <circle cx="24" cy="26" r="4.5" fill={optimal ? '#10B981' : '#F59E0B'} />
        <text x="36" y="30" fill="#FDE68A" fontSize="11.5" fontWeight="800" letterSpacing="0.7">
          LIVE SENSOR TELEMETRY
        </text>
        <line x1="20" y1="44" x2="294" y2="44" stroke="#64748B" strokeOpacity="0.4" strokeWidth="1" />

        {/* Subtle Horizontal Chart Guides */}
        {[90, 140, 190, 232].map((gy) => (
          <line key={gy} x1="22" y1={gy} x2="196" y2={gy} stroke="#94A3B8" strokeOpacity="0.16" strokeWidth="1" />
        ))}

        {/* Animated Rising Bars */}
        <rect x="26" y={232 - bar1} width="42" height={bar1} rx="8" fill="#F59E0B" />
        <rect x="84" y={232 - bar2} width="42" height={bar2} rx="8" fill="#3B82F6" />
        <rect x="142" y={232 - bar3} width="42" height={bar3} rx="8" fill="#10B981" />

        <text x="47" y="250" textAnchor="middle" fill="#E2E8F0" fontSize="10.5" fontWeight="800">
          LUX
        </text>
        <text x="105" y="250" textAnchor="middle" fill="#E2E8F0" fontSize="10.5" fontWeight="800">
          °C
        </text>
        <text x="163" y="250" textAnchor="middle" fill="#E2E8F0" fontSize="10.5" fontWeight="800">
          SOIL
        </text>

        {/* Live Circular Gauge Ring */}
        <circle cx="250" cy="144" r="36" fill="none" stroke="#1E293B" strokeWidth="7" />
        <circle
          cx="250"
          cy="144"
          r="36"
          fill="none"
          stroke={optimal ? '#10B981' : '#F59E0B'}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={ringCircumference}
          strokeDashoffset={ringOffset}
          transform="rotate(-90 250 144)"
        />
        <text x="250" y="140" textAnchor="middle" fill="#FFFFFF" fontSize="9.8" fontWeight="900">
          {optimal ? 'OPTIMAL' : 'LOGGING'}
        </text>
        <text x="250" y="156" textAnchor="middle" fill="#FDE68A" fontSize="11.5" fontWeight="800">
          {Math.round(lerp(420, 760, barLevel))} lux
        </text>

        <text x="250" y="210" textAnchor="middle" fill="#CBD5E1" fontSize="9.5" fontWeight="700">
          {Math.round(lerp(18, 22, barLevel))}°C · {Math.round(lerp(38, 66, barLevel))}% moist
        </text>
      </g>
    </svg>
  );
}

function MediaPixelsScene({ progress }: { progress: number; reducedMotion: boolean }) {
  // Smooth zoom-in on the bitmap star grid while RGB prism mixer blends to Warm Gold #F59E0B
  const zoomIn =
    progress < 0.72 ? clamp01((progress - 0.16) / 0.36) : clamp01(1 - (progress - 0.72) / 0.22);
  const rgbMix = clamp01((progress - 0.42) / 0.3);
  const starGrid = [
    [0, 0, 0, 1, 0, 0, 0],
    [0, 0, 1, 1, 1, 0, 0],
    [1, 1, 1, 1, 1, 1, 1],
    [0, 1, 1, 1, 1, 1, 0],
    [0, 0, 1, 1, 1, 0, 0],
    [0, 1, 1, 0, 1, 1, 0],
    [1, 1, 0, 0, 0, 1, 1],
  ];

  const redPct = Math.round(lerp(38, 96, rgbMix));
  const greenPct = Math.round(lerp(30, 62, rgbMix));
  const bluePct = Math.round(lerp(78, 4, rgbMix));

  const mixedR = Math.round(lerp(97, 245, rgbMix));
  const mixedG = Math.round(lerp(76, 158, rgbMix));
  const mixedB = Math.round(lerp(199, 11, rgbMix));
  const mixedHex = `#${mixedR.toString(16).padStart(2, '0')}${mixedG
    .toString(16)
    .padStart(2, '0')}${mixedB.toString(16).padStart(2, '0')}`.toUpperCase();

  return (
    <svg
      viewBox="0 0 800 450"
      className="h-full w-full"
      role="img"
      aria-label="Bitmap pixel matrix and RGB colour mixer overlaid on real-world optical prism studio"
    >
      <defs>
        <filter id="pixelGlow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Left Zone: Translucent Micro-LED Bitmap Pixel Inspector (echoing physical LED wall) */}
      <g transform="translate(30, 88)">
        <rect
          width="244"
          height="268"
          rx="18"
          fill="#0F172A"
          fillOpacity="0.72"
          stroke="#93C5FD"
          strokeOpacity="0.52"
          strokeWidth="1.5"
        />
        <text x="122" y="26" textAnchor="middle" fill="#FDE68A" fontSize="10.5" fontWeight="800" letterSpacing="0.8">
          BITMAP PIXEL GRID · 7×7
        </text>
        <g transform={`translate(${122 - 84 * lerp(0.92, 1.06, zoomIn)}, ${146 - 84 * lerp(0.92, 1.06, zoomIn)}) scale(${lerp(0.92, 1.06, zoomIn)})`}>
          {starGrid.map((row, r) =>
            row.map((cell, c) => {
              const isSelected = r === 2 && c === 3;
              const fill = !cell
                ? 'rgba(15,23,42,0.5)'
                : isSelected
                  ? `rgb(${mixedR}, ${mixedG}, ${mixedB})`
                  : '#F59E0B';
              return (
                <rect
                  key={`${r}-${c}`}
                  x={c * 24}
                  y={r * 24}
                  width="22"
                  height="22"
                  rx={lerp(6, 2, zoomIn)}
                  fill={fill}
                  stroke={isSelected ? '#FFFFFF' : '#1E3A8A'}
                  strokeWidth={isSelected ? 2.6 : 0.8}
                />
              );
            })
          )}
        </g>
        <text x="122" y="252" textAnchor="middle" fill="#CBD5E1" fontSize="9.8" fontWeight="700">
          Highlighted pixel: Row 3, Col 4
        </text>
      </g>

      {/* Delicate Laser Link From Crystal Prism Apex to RGB Mixer */}
      <path
        d="M 358 216 Q 422 204 494 222"
        fill="none"
        stroke={`rgb(${mixedR}, ${mixedG}, ${mixedB})`}
        strokeWidth="2.2"
        strokeDasharray="6 6"
        strokeOpacity="0.8"
        filter="url(#pixelGlow)"
      />

      {/* Right Zone: Frosted Dark Smoked-Glass RGB Light Mixer */}
      <g transform="translate(494, 108)">
        <rect
          width="276"
          height="234"
          rx="18"
          fill="#0F172A"
          fillOpacity="0.78"
          stroke="#F59E0B"
          strokeOpacity="0.62"
          strokeWidth="1.5"
        />
        <text x="20" y="30" fill="#FDE68A" fontSize="11.2" fontWeight="800" letterSpacing="0.7">
          SELECTED PIXEL · RGB MIXER
        </text>

        {/* Red Bar */}
        <text x="20" y="68" fill="#FCA5A5" fontSize="11.5" fontWeight="800">
          RED
        </text>
        <rect x="74" y="55" width="144" height="16" rx="8" fill="#1E293B" />
        <rect x="74" y="55" width={(144 * redPct) / 100} height="16" rx="8" fill="#E04E32" />
        <text x="256" y="68" textAnchor="end" fill="#FECACA" fontSize="11" fontWeight="800">
          {redPct}%
        </text>

        {/* Green Bar */}
        <text x="20" y="106" fill="#6EE7B7" fontSize="11.5" fontWeight="800">
          GREEN
        </text>
        <rect x="74" y="93" width="144" height="16" rx="8" fill="#1E293B" />
        <rect x="74" y="93" width={(144 * greenPct) / 100} height="16" rx="8" fill="#0F8B6D" />
        <text x="256" y="106" textAnchor="end" fill="#A7F3D0" fontSize="11" fontWeight="800">
          {greenPct}%
        </text>

        {/* Blue Bar */}
        <text x="20" y="144" fill="#93C5FD" fontSize="11.5" fontWeight="800">
          BLUE
        </text>
        <rect x="74" y="131" width="144" height="16" rx="8" fill="#1E293B" />
        <rect x="74" y="131" width={(144 * bluePct) / 100} height="16" rx="8" fill="#1E3A8A" />
        <text x="256" y="144" textAnchor="end" fill="#BFDBFE" fontSize="11" fontWeight="800">
          {bluePct}%
        </text>

        {/* Resulting Blended Swatch */}
        <rect
          x="20"
          y="172"
          width="236"
          height="42"
          rx="10"
          fill={`rgb(${mixedR}, ${mixedG}, ${mixedB})`}
          stroke="#FFFFFF"
          strokeWidth="1.8"
        />
        <text
          x="138"
          y="198"
          textAnchor="middle"
          fill={rgbMix > 0.35 ? '#0F172A' : '#FFFFFF'}
          fontSize="12.5"
          fontWeight="900"
          letterSpacing="0.5"
        >
          {rgbMix >= 0.9 ? `WARM GOLD · ${mixedHex}` : `MIXED LIGHT · ${mixedHex}`}
        </text>
      </g>
    </svg>
  );
}

function SafetyShieldScene({ progress, reducedMotion }: { progress: number; reducedMotion: boolean }) {
  // Real brushed-gold hardware core sits inside the refractive glass sphere at (400, 198), radius ~78
  const keysLocked = progress >= 0.36;
  const keySlide = clamp01((progress - 0.14) / 0.24);
  const shieldPulse = reducedMotion ? 0.85 : 0.65 + Math.sin(progress * Math.PI * 10) * 0.28;

  // Phishing envelope approaches right outer rim of glass dome (504, 198), then deflects & dissolves
  const envApproach = clamp01((progress - 0.48) / 0.22);
  const envBounce = clamp01((progress - 0.7) / 0.24);
  const envX = envBounce > 0 ? lerp(532, 720, envBounce) : lerp(742, 532, envApproach);
  const envY = envBounce > 0 ? lerp(198, 112, envBounce) : 198;
  const envOpacity = envBounce > 0 ? Math.max(0, 1 - envBounce * 1.15) : envApproach > 0 ? 1 : 0.45;
  const impactRingR = envBounce > 0 ? lerp(14, 72, envBounce) : 0;

  return (
    <svg
      viewBox="0 0 800 450"
      className="h-full w-full"
      role="img"
      aria-label="Cyber-security force-field simulation over real-world digital security vault"
    >
      <defs>
        <filter id="shieldGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="3.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Delicate Hexagonal Energy Shield Reticle Hugging Real Glass Dome (never covers the gold core!) */}
      {keysLocked && (
        <polygon
          points="400,98 486,148 486,248 400,298 314,248 314,148"
          fill="none"
          stroke="#F59E0B"
          strokeWidth="2.8"
          strokeOpacity={shieldPulse}
          filter="url(#shieldGlow)"
        />
      )}

      {/* Subtle Outer Shield Calibration Ring */}
      <circle
        cx="400"
        cy="198"
        r={keysLocked ? 106 : 94}
        fill="none"
        stroke={keysLocked ? '#34D399' : '#93C5FD'}
        strokeWidth="1.6"
        strokeDasharray={keysLocked ? '10 6' : '4 8'}
        strokeOpacity={keysLocked ? 0.8 : 0.45}
      />

      {/* Three Geometric Safety Verification Keys Slotting Into Left Shield Rim */}
      {[
        { label: 'CHECK SENDER', y: 146, colour: '#0F8B6D', textColour: '#FFFFFF' },
        { label: 'CHECK HTTPS', y: 198, colour: '#F59E0B', textColour: '#0F172A' },
        { label: 'CHECK LINK', y: 250, colour: '#1E3A8A', textColour: '#FFFFFF' },
      ].map((k) => {
        const kx = lerp(96, 214, keySlide);
        return (
          <g key={k.label}>
            <line
              x1={kx + 56}
              y1={k.y}
              x2="306"
              y2={198 + (k.y - 198) * 0.55}
              stroke={keysLocked ? '#6EE7B7' : '#93C5FD'}
              strokeWidth="1.6"
              strokeDasharray="5 5"
              strokeOpacity="0.7"
            />
            <g transform={`translate(${kx}, ${k.y})`}>
              <rect
                x="-62"
                y="-17"
                width="124"
                height="34"
                rx="10"
                fill={k.colour}
                stroke="#FFFFFF"
                strokeWidth="1.8"
              />
              <text
                x="0"
                y="4.5"
                textAnchor="middle"
                fill={k.textColour}
                fontSize="10.2"
                fontWeight="900"
                letterSpacing="0.5"
              >
                {k.label}
              </text>
            </g>
          </g>
        );
      })}

      {/* Impact Ripple Wave On Right Surface of Glass Dome */}
      {envBounce > 0.02 && envBounce < 0.95 && (
        <circle
          cx="492"
          cy="198"
          r={impactRingR}
          fill="none"
          stroke="#FDE68A"
          strokeWidth="3"
          strokeOpacity={1 - envBounce}
          filter="url(#shieldGlow)"
        />
      )}

      {/* Suspicious Vermilion Phishing Threat Deflected & Dissolving */}
      <g transform={`translate(${envX}, ${envY})`} opacity={envOpacity}>
        <rect
          x="-48"
          y="-29"
          width="96"
          height="58"
          rx="10"
          fill="#E04E32"
          stroke="#FFFFFF"
          strokeWidth="2"
        />
        <polyline points="-42,-23 0,4 42,-23" fill="none" stroke="#FFFFFF" strokeWidth="2" />
        <text x="0" y="21" textAnchor="middle" fill="#FEF3C7" fontSize="11" fontWeight="900" letterSpacing="0.6">
          PHISHING?
        </text>
      </g>

      {/* Bottom Vault Status Pill */}
      <g transform="translate(274, 392)">
        <rect
          width="252"
          height="34"
          rx="10"
          fill={keysLocked ? '#064E3B' : '#0F172A'}
          fillOpacity="0.84"
          stroke={keysLocked ? '#10B981' : '#93C5FD'}
          strokeOpacity="0.7"
          strokeWidth="1.3"
        />
        <text x="126" y="21" textAnchor="middle" fill={keysLocked ? '#6EE7B7' : '#FDE68A'} fontSize="10.8" fontWeight="900" letterSpacing="0.6">
          {envBounce > 0.1
            ? 'THREAT DEFLECTED · VAULT SECURE'
            : keysLocked
              ? '3/3 KEYS LOCKED · SHIELD ACTIVE'
              : 'INSERTING SAFETY KEYS…'}
        </text>
      </g>
    </svg>
  );
}
