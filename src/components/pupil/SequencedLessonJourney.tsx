import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Gamepad2,
  Home,
  Lock,
  Sparkles,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { motion } from 'motion/react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Lesson, Student, Unit } from '../../types/afl';
import { getPupilFirstName } from '../../utils/aflHelpers';
import { buildUnitPreBaselineQuestions } from '../../utils/pedagogyUpgradesEngine';
import {
  buildLessonCompletionEncouragement,
  getMaxAllowedStepIndex,
  getStepReasoningBridge,
  SEQUENCED_LESSON_STEPS,
} from '../../utils/sequencedLearningEngine';
import { PrismExpandable } from '../shared/PrismExpandable';
import { FourStrandBar } from '../shared/SchoolBrandMark';

const EAL_STEP_LABELS: Record<number, string> = {
  1: 'Warm-Up',
  2: 'Learn',
  3: 'Try It',
  4: 'Check Yourself',
  5: 'Quiz',
  6: 'Finished',
};

const MOBILE_STEP_LABELS: Record<number, string> = {
  1: 'Start',
  2: 'Learn',
  3: 'Try',
  4: 'Check',
  5: 'Quiz',
  6: 'Done',
};

interface SequencedLessonJourneyProps {
  student: Student;
  unit: Unit;
  lesson: Lesson;
  weekLabel?: string;
  dateRangeLabel?: string;
  teacherName: string;
  isHomeMode: boolean;
  isModern?: boolean;
  guidedStepPacing?: string;
  requireStepOrder?: boolean;
  quizBestPct?: number;
  ratedObjectivesCount: number;
  totalObjectivesCount: number;
  miniGameUnlocked: boolean;
  lessonAudioPlaying: boolean;
  lessonAudioRate: number;
  onToggleAudio: () => void;
  onToggleAudioRate: () => void;
  onOpenWeekSwitcher?: () => void;
  onOpenGames?: () => void;
  onOpenWords?: () => void;
  onOpenGallery?: () => void;
  requestedStep?: { step: number; nonce: number } | null;
  /** Optional inline content slots (reuses existing wired components cleanly) */
  headerNoticeSlot?: ReactNode;
  step1StarterSlot?: ReactNode;
  step2SlidesAndGuideSlot: ReactNode;
  step3PracticalLabSlot: ReactNode;
  step4ConfidenceSlot: ReactNode;
  step5QuizAndReflectSlot: ReactNode;
}

export function SequencedLessonJourney({
  student,
  unit,
  lesson,
  weekLabel,
  dateRangeLabel,
  teacherName,
  isHomeMode,
  isModern = false,
  guidedStepPacing,
  requireStepOrder = false,
  quizBestPct,
  ratedObjectivesCount,
  totalObjectivesCount,
  miniGameUnlocked,
  lessonAudioPlaying,
  lessonAudioRate,
  onToggleAudio,
  onToggleAudioRate,
  onOpenWeekSwitcher,
  onOpenGames,
  onOpenWords,
  onOpenGallery,
  requestedStep,
  headerNoticeSlot,
  step1StarterSlot,
  step2SlidesAndGuideSlot,
  step3PracticalLabSlot,
  step4ConfidenceSlot,
  step5QuizAndReflectSlot,
}: SequencedLessonJourneyProps) {
  const db = useAfLDatabase();
  const topAnchorRef = useRef<HTMLDivElement | null>(null);
  const firstName = getPupilFirstName(student);

  // Pre-Unit Baseline Check state (Lesson 1 only, optional 3-minute diagnostic)
  const existingBaseline = useMemo(
    () => db.settings.schedule.unitBaselines?.[`${student.code}::${unit.id}`],
    [db.settings.schedule.unitBaselines, student.code, unit.id]
  );
  const unitLessons = useMemo(
    () => db.lessons.filter((l) => l.unitId === unit.id),
    [db.lessons, unit.id]
  );
  const baselineQuestions = useMemo(
    () => (lesson.lessonNumber === 1 ? buildUnitPreBaselineQuestions(unit, unitLessons) : []),
    [lesson.lessonNumber, unit, unitLessons]
  );
  const [baselineAnswers, setBaselineAnswers] = useState<Record<string, number>>({});
  const [baselineOpen, setBaselineOpen] = useState(false);

  const handleSubmitBaseline = () => {
    if (baselineQuestions.length === 0) return;
    let correct = 0;
    for (const q of baselineQuestions) {
      if (baselineAnswers[q.id] === q.correctIndex) correct += 1;
    }
    dataService.saveUnitBaselineCheck({
      studentCode: student.code,
      unitId: unit.id,
      preCorrect: correct,
      preTotal: baselineQuestions.length,
    });
    setBaselineOpen(false);
  };

  const savedProgress = useMemo(() => {
    const gam = db.settings.schedule.pupilGamification?.[student.code];
    return gam?.lessonStepsCompleted?.[lesson.id] ?? {};
  }, [db.settings.schedule.pupilGamification, student.code, lesson.id]);

  const completedSteps = useMemo(() => {
    const set = new Set<number>(
      Array.isArray(savedProgress.completedJourneySteps) ? savedProgress.completedJourneySteps : []
    );
    if (savedProgress.guideStudied || savedProgress.slidesViewed) {
      set.add(1);
      set.add(2);
    }
    if (savedProgress.objectivesRated || miniGameUnlocked) {
      set.add(4);
    }
    if (savedProgress.checkInDone || typeof quizBestPct === 'number') {
      set.add(5);
    }
    if (savedProgress.journeyCompletedAt) {
      for (let i = 1; i <= 6; i += 1) set.add(i);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [savedProgress, miniGameUnlocked, quizBestPct]);

  const maxAllowedStep = useMemo(
    () =>
      getMaxAllowedStepIndex({
        guidedStepPacing,
        isHomeMode,
        completedSteps,
        requireStepOrder,
      }),
    [guidedStepPacing, isHomeMode, completedSteps, requireStepOrder]
  );

  const [currentStep, setCurrentStep] = useState<number>(() => {
    const saved = savedProgress.currentJourneyStep ?? 1;
    return Math.max(1, Math.min(saved, maxAllowedStep));
  });
  const [stepDirection, setStepDirection] = useState<1 | -1>(1);

  // Reset to saved step when switching lessons
  useEffect(() => {
    const rawGam = dataService.getPupilGamification(student.code);
    const saved = rawGam.lessonStepsCompleted?.[lesson.id]?.currentJourneyStep ?? 1;
    setStepDirection(1);
    setCurrentStep(Math.max(1, Math.min(6, saved)));
  }, [lesson.id, student.code]);

  // Keep student inside teacher pacing cap in school mode
  useEffect(() => {
    if (currentStep > maxAllowedStep) {
      setStepDirection(-1);
      setCurrentStep(maxAllowedStep);
    }
  }, [currentStep, maxAllowedStep]);

  // Handle programmatic step jumps from Help Packs / Adaptive Feedback / Next Mission buttons
  useEffect(() => {
    if (!requestedStep) return;
    const clamped = Math.max(1, Math.min(maxAllowedStep, Math.round(requestedStep.step)));
    setStepDirection(clamped >= currentStep ? 1 : -1);
    setCurrentStep(clamped);
    dataService.savePupilJourneyStep(student.code, lesson.id, clamped);
    window.setTimeout(() => {
      topAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedStep, maxAllowedStep, student.code, lesson.id]);

  const goToStep = (nextStep: number, markCompleted?: number) => {
    const safeTarget = Math.max(1, Math.min(6, nextStep));
    const effectiveCompleted =
      typeof markCompleted === 'number'
        ? Array.from(new Set([...completedSteps, markCompleted]))
        : completedSteps;
    const nextCap = getMaxAllowedStepIndex({
      guidedStepPacing,
      isHomeMode,
      completedSteps: effectiveCompleted,
      requireStepOrder,
    });
    if (safeTarget > nextCap) return;
    setStepDirection(safeTarget >= currentStep ? 1 : -1);
    setCurrentStep(safeTarget);
    dataService.savePupilJourneyStep(student.code, lesson.id, safeTarget, markCompleted);
    window.setTimeout(() => {
      topAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const progressPct = Math.round((Math.min(currentStep, 6) / 6) * 100);
  const railFillPct = ((Math.min(currentStep, 6) - 1) / 5) * 100;
  const activeStepMeta =
    SEQUENCED_LESSON_STEPS.find((s) => s.index === currentStep) ?? SEQUENCED_LESSON_STEPS[0];
  const reasoningBridge = useMemo(() => getStepReasoningBridge(currentStep), [currentStep]);

  const completionMessage = useMemo(
    () =>
      buildLessonCompletionEncouragement({
        firstName,
        lessonTitle: lesson.title,
        teacherName,
        quizBestPct,
        isHomeMode,
      }),
    [firstName, lesson.title, teacherName, quizBestPct, isHomeMode]
  );

  const isTeacherHeld =
    !isHomeMode &&
    Boolean(guidedStepPacing) &&
    /^step-([1-5])$/.test(guidedStepPacing ?? '') &&
    currentStep >= Number((guidedStepPacing ?? '').slice(5));

  return (
    <div ref={topAnchorRef} className="space-y-4 sm:space-y-5 scroll-mt-20">
      {/* Academic Lesson Header & Persistent Full-Width 3D Glowing Pathway */}
      <section className="liquid-glass-pro overflow-hidden rounded-2xl border-2 border-strand-systems/20 shadow-sm">
        <div className="relative z-10">
        {!isModern && <FourStrandBar className="w-full" heightClass="h-[5px]" />}

        <div className="p-3.5 sm:p-6 space-y-4">
          {/* Top Metadata Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
              <span className="rounded-md bg-strand-systems-tint border border-strand-systems/25 px-2 py-0.5 font-mono text-[#1E3A8A]">
                {unit.yearGroup} · {weekLabel ?? `Lesson ${lesson.lessonNumber}`}
              </span>
              {!isModern && (
                <span className="sm:hidden rounded-md bg-ink-primary px-2 py-0.5 font-mono text-xs font-extrabold text-white">
                  Step {currentStep} / 6
                </span>
              )}
              <span className="font-sans text-ink-secondary truncate max-w-[260px]">{unit.title}</span>
              {!isModern && dateRangeLabel && (
                <span className="hidden sm:inline font-mono text-ink-secondary/75">
                  · {dateRangeLabel}
                </span>
              )}
              {isHomeMode && (
                <span className="inline-flex items-center gap-1 rounded-md bg-strand-data-tint border border-strand-data/40 px-2 py-0.5 text-[#92400E]">
                  <Home className="h-3 w-3" />
                  {isModern ? 'Home Mode' : 'Home Mode · Self-Paced'}
                </span>
              )}
            </div>

            <div
              className={`no-print w-full sm:w-auto gap-2 sm:gap-1.5 ${
                onOpenWeekSwitcher
                  ? 'grid grid-cols-3 sm:flex sm:items-center'
                  : 'grid grid-cols-2 sm:flex sm:items-center'
              }`}
            >
              <button
                type="button"
                onClick={onToggleAudio}
                className={`inline-flex min-h-[42px] sm:min-h-[36px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl sm:rounded-lg border px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                  lessonAudioPlaying
                    ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                    : 'border-ink-primary/15 bg-canvas text-ink-primary hover:bg-strand-systems-tint'
                }`}
              >
                {lessonAudioPlaying ? (
                  <VolumeX className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-strand-systems shrink-0" />
                )}
                <span>{lessonAudioPlaying ? 'Stop' : 'Listen'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleAudioRate}
                className="inline-flex min-h-[42px] sm:min-h-[36px] w-full sm:w-auto items-center justify-center rounded-xl sm:rounded-lg border border-ink-primary/12 bg-white px-2.5 font-mono text-xs font-bold text-ink-secondary hover:bg-canvas whitespace-nowrap"
                title="Switch reading speed"
              >
                {lessonAudioRate === 1 ? '1.0×' : '0.85×'}
              </button>
              {onOpenWeekSwitcher && (
                <button
                  type="button"
                  onClick={onOpenWeekSwitcher}
                  className="inline-flex min-h-[42px] sm:min-h-[36px] w-full sm:w-auto items-center justify-center gap-1 rounded-xl sm:rounded-lg border border-ink-primary/15 bg-white px-2.5 text-xs font-bold text-ink-primary hover:border-strand-systems whitespace-nowrap"
                >
                  <span className="truncate">Week</span>
                </button>
              )}
            </div>
          </div>

          {/* Academic Title & Live Progress Readout */}
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-black tracking-tight text-ink-primary leading-tight">
                {lesson.title}
              </h1>
              {!isModern && (
                <p className="font-sans text-xs sm:text-sm text-ink-secondary leading-relaxed">
                  <span className="font-bold text-[#1E3A8A]">Current Stage: </span>
                  Step {activeStepMeta.index} of 6 — {activeStepMeta.title}
                  <span className="hidden sm:inline text-ink-secondary/75">
                    {' '}({activeStepMeta.pedagogyTag})
                  </span>
                </p>
              )}
            </div>
            {!isModern && (
              <div className="shrink-0 text-left sm:text-right">
                <span className="font-mono text-xs font-extrabold text-[#1E3A8A] tabular-nums">
                  {progressPct}% complete
                </span>
                <div className="mt-1 h-2 w-full sm:w-40 overflow-hidden rounded-full bg-canvas border border-ink-primary/10">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${progressPct}%`,
                      background:
                        currentStep === 6
                          ? '#0F8B6D'
                          : 'linear-gradient(90deg, #0F8B6D 0%, #2554D4 65%, #D98A16 100%)',
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* FULL-WIDTH 3D GLOWING PATHWAY (100% visible inside window, zero horizontal scroll!) */}
          <nav
            aria-label="3D lesson learning pathway"
            className="no-print border-t border-ink-primary/10 pt-3.5"
          >
            <div className="pathway-3d-stage w-full pt-6 pb-2.5">
              <div className="pathway-3d-deck relative w-full rounded-2xl px-1.5 sm:px-4 pt-5 pb-3.5">
                {/* Luminous Continuous 3D Rail linking Centers of Steps 1..6 */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[39px] sm:top-[43px] left-[8.33%] right-[8.33%] h-2.5 rounded-full bg-[#E2E8F0] shadow-inner overflow-hidden"
                >
                  <div
                    className="pathway-beam-flow h-full rounded-full transition-all duration-500 ease-out"
                    style={{ width: `${railFillPct}%` }}
                  />
                </div>

                {/* All 6 Steps Side-by-Side — Full Pathway Always Visible */}
                <div className="relative z-10 grid grid-cols-6 w-full gap-1 sm:gap-2">
                  {SEQUENCED_LESSON_STEPS.map((step) => {
                    const isCurrent = currentStep === step.index;
                    const isDone = completedSteps.includes(step.index) && !isCurrent;
                    const isLocked = step.index > maxAllowedStep;
                    const isTeacherLocked =
                      !isHomeMode &&
                      Boolean(guidedStepPacing) &&
                      /^step-([1-5])$/.test(guidedStepPacing ?? '') &&
                      step.index > Number((guidedStepPacing ?? '').slice(5));

                    return (
                      <button
                        key={step.id}
                        type="button"
                        disabled={isLocked}
                        onClick={() => goToStep(step.index)}
                        aria-current={isCurrent ? 'step' : undefined}
                        title={`Step ${step.index}: ${step.title}`}
                        className={`group relative flex flex-col items-center gap-1.5 rounded-xl px-0.5 py-1 text-center transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems ${
                          isLocked ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
                        }`}
                      >
                        {/* Floating "HERE" Beacon Above the Glowing Current Step */}
                        {isCurrent && (
                          <span
                            aria-hidden="true"
                            className="pathway-here-float pointer-events-none absolute -top-5 sm:-top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink-primary px-1.5 sm:px-2 py-0.5 font-mono text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-amber-300 shadow-[0_4px_12px_rgba(17,24,39,0.28)]"
                          >
                            Here
                          </span>
                        )}

                        {/* 3D Sculpted Stepping-Stone Pedestal */}
                        <div className="relative flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center">
                          {/* Multi-Layer Pulsing Luminescence on Current Step */}
                          {isCurrent && (
                            <>
                              <span
                                aria-hidden="true"
                                className="pathway-current-beacon pointer-events-none absolute -inset-2 sm:-inset-2.5 rounded-full"
                              />
                              <span
                                aria-hidden="true"
                                className="pathway-current-ring pointer-events-none absolute -inset-0.5 sm:-inset-1 rounded-full p-[2.5px]"
                              >
                                <span className="block h-full w-full rounded-full bg-white" />
                              </span>
                            </>
                          )}

                          <span
                            className={`pathway-node-3d relative z-10 flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-full border-2 font-mono text-xs sm:text-sm font-black transition-all duration-200 ${
                              isCurrent
                                ? 'scale-110 -translate-y-1 border-white bg-gradient-to-b from-[#3B6EF6] via-strand-systems to-[#1E3A8A] text-white'
                                : isDone
                                  ? 'border-white bg-gradient-to-b from-[#16A37F] to-strand-programming text-white group-hover:-translate-y-0.5'
                                  : isLocked
                                    ? 'border-[#CBD5E1] bg-gradient-to-b from-[#F8FAFC] to-[#E2E8F0] text-[#64748B]'
                                    : 'border-strand-systems/40 bg-gradient-to-b from-white to-strand-systems-tint text-[#1E3A8A] group-hover:-translate-y-0.5 group-hover:border-strand-systems'
                            }`}
                          >
                            {/* Glossy 3D Ceramic Specular Highlight */}
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute top-1 left-2 right-2 h-1.5 rounded-full bg-white/45 blur-[0.5px]"
                            />
                            {isDone ? (
                              <Check className="relative z-10 h-4 w-4 sm:h-5 sm:w-5 stroke-[3]" />
                            ) : isLocked ? (
                              <Lock className="relative z-10 h-3.5 w-3.5 sm:h-4 sm:w-4" />
                            ) : (
                              <span className="relative z-10">{step.index}</span>
                            )}
                          </span>
                        </div>

                        {/* Crisp Short Label Guaranteed Zero Overflow on 375px & Desktop */}
                        <span
                          className={`hidden sm:block w-full truncate font-display text-xs font-extrabold leading-tight ${
                            isCurrent
                              ? 'text-[#1E3A8A]'
                              : isDone
                                ? 'text-[#065F46]'
                                : 'text-ink-secondary'
                          }`}
                        >
                          {isModern ? (EAL_STEP_LABELS[step.index] ?? step.shortLabel) : step.shortLabel}
                        </span>
                        <span
                          className={`sm:hidden w-full truncate font-display text-xs font-extrabold leading-tight ${
                            isCurrent
                              ? 'text-[#1E3A8A]'
                              : isDone
                                ? 'text-[#065F46]'
                                : 'text-ink-secondary'
                          }`}
                        >
                          {MOBILE_STEP_LABELS[step.index] ?? step.mobileLabel}
                        </span>

                        {isTeacherLocked && !isCurrent && (
                          <span className="hidden sm:inline font-mono text-xs font-bold uppercase text-[#92400E]">
                            Paused
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </nav>
        </div>
        </div>
      </section>

      {headerNoticeSlot}

      {/* Connected Logical Reasoning Bridge (Classic mode only) */}
      {!isModern && currentStep < 6 && (
        <div
          className="no-print rounded-2xl border bg-[#FFFFFF]/95 px-4 py-3 shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
          style={{
            borderColor: `${activeStepMeta.accentHex}38`,
            borderLeftWidth: '5px',
            borderLeftColor: activeStepMeta.accentHex,
          }}
        >
          <div className="space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-ink-secondary">
              {reasoningBridge.previous && (
                <>
                  <span>{reasoningBridge.previous.shortLabel}</span>
                  <span aria-hidden="true" className="text-strand-systems">→</span>
                </>
              )}
              <span style={{ color: activeStepMeta.accentHex }}>
                Now: {reasoningBridge.current.shortLabel}
              </span>
              {reasoningBridge.next && (
                <>
                  <span aria-hidden="true" className="text-strand-programming">→</span>
                  <span>Next: {reasoningBridge.next.shortLabel}</span>
                </>
              )}
            </div>
            <p className="font-sans text-xs sm:text-sm font-semibold text-ink-primary leading-snug">
              {reasoningBridge.whyNow}
            </p>
          </div>
          <span className="hidden md:inline-flex shrink-0 items-center rounded-lg bg-canvas border border-ink-primary/10 px-2.5 py-1 font-mono text-xs font-bold text-ink-secondary">
            {activeStepMeta.pedagogyTag}
          </span>
        </div>
      )}

      {/* Directional Connected Content Stage */}
      <motion.div
        key={`step-stage-${lesson.id}-${currentStep}`}
        initial={{ opacity: 0, x: stepDirection * 18 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* ======================== STEP 1: STARTER & LEARNING GOALS ======================== */}
        {currentStep === 1 && (
          <div className="space-y-4">
            <section className={isModern ? 'modern-bento-tile p-5 sm:p-6 space-y-4' : 'studio-card lesson-frame-cobalt p-5 sm:p-6 space-y-4'}>
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-strand-systems-tint text-[#1E3A8A] border border-strand-systems/25">
                  <Target className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems">
                    {isModern ? 'Step 1 · Warm-Up Goal' : 'Step 1 of 6 · Learning Intent & Big Idea'}
                  </p>
                  <h2 className="font-display text-lg sm:text-xl font-black text-ink-primary">
                    {isModern ? 'Today’s Goal' : 'Today’s Learning Objective'}
                  </h2>
                  <p className="font-sans text-sm sm:text-base text-ink-secondary leading-relaxed">
                    {lesson.learningObjective}
                  </p>
                </div>
              </div>

              {isModern ? (
                <PrismExpandable
                  title="Big Idea & Success Steps"
                  accent="cobalt"
                  defaultOpen={false}
                >
                  <div className="space-y-3 pt-1">
                    {lesson.homePack?.bigIdea && (
                      <div className="rounded-xl border border-strand-systems/15 bg-canvas p-3.5">
                        <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-[#1E3A8A] mb-1">
                          Big Idea
                        </p>
                        <p className="font-sans text-sm text-ink-primary leading-relaxed">
                          {lesson.homePack.bigIdea}
                        </p>
                      </div>
                    )}
                    <div className="space-y-2">
                      <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-ink-secondary">
                        I can:
                      </p>
                      <ol className="space-y-1.5">
                        {lesson.objectives.map((obj, idx) => (
                          <li
                            key={obj.id}
                            className="flex items-start gap-2.5 rounded-xl border border-ink-primary/10 bg-canvas/70 px-3 py-2 font-sans text-sm font-medium text-ink-primary"
                          >
                            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1E3A8A] font-mono text-xs font-extrabold text-white">
                              {idx + 1}
                            </span>
                            <span className="leading-relaxed">{obj.text}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>
                </PrismExpandable>
              ) : (
                <>
                  {lesson.homePack?.bigIdea && (
                    <div className="rounded-xl border border-strand-systems/15 bg-canvas p-4">
                      <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-[#1E3A8A] mb-1">
                        Big Idea
                      </p>
                      <p className="font-sans text-sm text-ink-primary leading-relaxed">
                        {lesson.homePack.bigIdea}
                      </p>
                    </div>
                  )}

                  <div className="space-y-2">
                    <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-ink-secondary">
                      By the end of this lesson, I can:
                    </p>
                    <ol className="space-y-2">
                      {lesson.objectives.map((obj, idx) => (
                        <li
                          key={obj.id}
                          className="flex items-start gap-3 rounded-xl border border-ink-primary/10 bg-canvas/70 px-3.5 py-2.5 font-sans text-sm font-medium text-ink-primary"
                        >
                          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1E3A8A] font-mono text-xs font-extrabold text-white">
                            {idx + 1}
                          </span>
                          <span className="leading-relaxed">{obj.text}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </>
              )}

              {/* Optional 3-Min Pre-Unit Baseline Check (Lesson 1) */}
              {lesson.lessonNumber === 1 && baselineQuestions.length > 0 && (
                <div className="rounded-xl border border-strand-programming/25 bg-[#F2FAF7]/80 p-3.5 space-y-2.5 no-print">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-programming-deep">
                        Start-of-Unit Check (Optional · 3 min)
                      </p>
                      <p className="text-xs text-ink-primary font-semibold">
                        {existingBaseline
                          ? `Completed! Starting score: ${existingBaseline.preCorrect}/${existingBaseline.preTotal} (${existingBaseline.preScorePct}%) — we’ll compare this at the end of the unit.`
                          : 'Quick check to see what you already know before we begin!'}
                      </p>
                    </div>
                    {!existingBaseline && (
                      <button
                        type="button"
                        onClick={() => setBaselineOpen((v) => !v)}
                        className="rounded-lg bg-strand-programming px-3 py-1.5 text-xs font-extrabold text-white hover:bg-strand-programming-deep"
                      >
                        {baselineOpen ? 'Hide Check' : 'Start Check'}
                      </button>
                    )}
                  </div>
                  {!existingBaseline && baselineOpen && (
                    <div className="space-y-3 pt-2 border-t border-strand-programming/20">
                      {baselineQuestions.map((q, qi) => (
                        <div key={q.id} className="space-y-1.5">
                          <p className="text-xs font-bold text-ink-primary">
                            {qi + 1}. {q.prompt}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {q.options.map((opt, oi) => {
                              const picked = baselineAnswers[q.id] === oi;
                              return (
                                <button
                                  key={oi}
                                  type="button"
                                  onClick={() =>
                                    setBaselineAnswers((prev) => ({ ...prev, [q.id]: oi }))
                                  }
                                  className={`rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                                    picked
                                      ? 'border-strand-programming bg-strand-programming text-white'
                                      : 'border-slate-200 bg-white text-ink-primary hover:border-strand-programming'
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={baselineQuestions.some(
                            (q) => typeof baselineAnswers[q.id] !== 'number'
                          )}
                          onClick={handleSubmitBaseline}
                          className="rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-extrabold text-white hover:bg-strand-systems disabled:opacity-50"
                        >
                          Save My Starting Score
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>

            {step1StarterSlot}

            <StepNavigationFooter
              stepLabel={isModern ? 'Step 1 / 6' : 'Step 1 of 6'}
              nextPreview={isModern ? undefined : reasoningBridge.nextPreview}
              nextLabel={isModern ? 'Next: Learn' : 'Start Step 2: Learn & Examples'}
              isTeacherHeld={isTeacherHeld}
              onNext={() => goToStep(2, 1)}
            />
          </div>
        )}

        {/* ======================== STEP 2: LEARN & WORKED EXAMPLES ======================== */}
        {currentStep === 2 && (
          <div className="space-y-5">
            {step2SlidesAndGuideSlot}
            <StepNavigationFooter
              stepLabel="Step 2 of 6"
              nextPreview={reasoningBridge.nextPreview}
              backLabel="Back to Step 1: Goals"
              onBack={() => goToStep(1)}
              nextLabel="Continue to Step 3: Practice Lab"
              isTeacherHeld={isTeacherHeld}
              onNext={() => goToStep(3, 2)}
            />
          </div>
        )}

        {/* ======================== STEP 3: TRY & CREATE LAB (PRIMM) ======================== */}
        {currentStep === 3 && (
          <div className="space-y-5">
            {step3PracticalLabSlot}
            <StepNavigationFooter
              stepLabel="Step 3 of 6"
              nextPreview={reasoningBridge.nextPreview}
              backLabel="Back to Step 2: Learn"
              onBack={() => goToStep(2)}
              nextLabel="Continue to Step 4: Self-Check"
              isTeacherHeld={isTeacherHeld}
              onNext={() => goToStep(4, 3)}
            />
          </div>
        )}

        {/* ======================== STEP 4: CONFIDENCE CHECK (AfL) ======================== */}
        {currentStep === 4 && (
          <div className="space-y-5">
            {step4ConfidenceSlot}
            <StepNavigationFooter
              stepLabel="Step 4 of 6"
              nextPreview={reasoningBridge.nextPreview}
              backLabel="Back to Step 3: Practice Lab"
              onBack={() => goToStep(3)}
              nextLabel="Continue to Step 5: Quiz & Reflect"
              isTeacherHeld={isTeacherHeld}
              onNext={() => goToStep(5, 4)}
            />
          </div>
        )}

        {/* ======================== STEP 5: KNOWLEDGE CHECK & REFLECT ======================== */}
        {currentStep === 5 && (
          <div className="space-y-5">
            {step5QuizAndReflectSlot}
            <StepNavigationFooter
              stepLabel="Step 5 of 6"
              nextPreview={reasoningBridge.nextPreview}
              backLabel="Back to Step 4: Self-Check"
              onBack={() => goToStep(4)}
              nextLabel="Finish Lesson & See Summary"
              isTeacherHeld={isTeacherHeld}
              completeTone
              onNext={() => goToStep(6, 5)}
            />
          </div>
        )}

        {/* ======================== STEP 6: LESSON COMPLETE (ENCOURAGEMENT & THANKS) ======================== */}
        {currentStep === 6 && (
          <section className="overflow-hidden rounded-2xl lesson-frame-emerald bg-white shadow-sm">
            <div className="bg-gradient-to-r from-[#1E3A8A] via-strand-systems to-strand-programming px-6 py-8 text-center text-white space-y-2">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/15 ring-4 ring-white/25">
                <CheckCircle2 className="h-9 w-9 text-emerald-200" />
              </div>
              <p className="font-mono text-xs font-bold uppercase tracking-widest text-blue-100">
                All 6 of 6 Learning Steps Complete
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight">
                {completionMessage.headline}
              </h2>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="mx-auto max-w-2xl text-center space-y-3">
                <p className="font-sans text-base text-ink-secondary leading-relaxed">
                  {completionMessage.encouragement}
                </p>
                <p className="inline-flex items-center gap-2 rounded-xl border border-strand-programming/30 bg-strand-programming-tint px-4 py-2.5 text-sm font-extrabold text-[#065F46]">
                  <Sparkles className="h-4 w-4 text-strand-programming shrink-0" />
                  <span>{completionMessage.thankYou}</span>
                </p>
                <p className="font-editorial text-sm italic text-ink-secondary pt-1">
                  {completionMessage.reflectionQuote}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto">
                <div className="rounded-xl border border-strand-programming/25 bg-canvas p-4 text-center">
                  <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink-secondary">
                    Pathway Completed
                  </p>
                  <p className="mt-1 font-display text-2xl font-black text-strand-programming">6 / 6</p>
                </div>
                <div className="rounded-xl border border-strand-systems/25 bg-canvas p-4 text-center">
                  <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink-secondary">
                    Goals Self-Checked
                  </p>
                  <p className="mt-1 font-display text-2xl font-black text-[#1E3A8A]">
                    {ratedObjectivesCount} / {totalObjectivesCount}
                  </p>
                </div>
                <div className="rounded-xl border border-strand-data/30 bg-canvas p-4 text-center">
                  <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink-secondary">
                    Quiz Best Score
                  </p>
                  <p className="mt-1 font-display text-2xl font-black text-strand-data">
                    {typeof quizBestPct === 'number' ? `${quizBestPct}%` : '—'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:justify-center pt-2">
                {onOpenGames && (
                  <button
                    type="button"
                    onClick={onOpenGames}
                    className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-strand-programming px-3.5 sm:px-5 text-xs sm:text-sm font-extrabold text-white hover:bg-strand-programming-deep"
                  >
                    <Gamepad2 className="h-4 w-4 shrink-0" />
                    <span className="truncate">Play Game</span>
                  </button>
                )}
                {onOpenWords && (
                  <button
                    type="button"
                    onClick={onOpenWords}
                    className="studio-btn-secondary min-h-[44px] w-full sm:w-auto justify-center px-3.5 sm:px-4 text-xs sm:text-sm"
                  >
                    <BookOpen className="h-4 w-4 text-strand-systems shrink-0" />
                    <span className="truncate">Key Words</span>
                  </button>
                )}
                {onOpenGallery && (
                  <button
                    type="button"
                    onClick={onOpenGallery}
                    className="studio-btn-secondary min-h-[44px] w-full sm:w-auto justify-center px-3.5 sm:px-4 text-xs sm:text-sm"
                  >
                    <Award className="h-4 w-4 text-strand-data shrink-0" />
                    <span className="truncate">Awards</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-ink-primary/20 bg-white px-3.5 sm:px-4 text-xs sm:text-sm font-bold text-ink-primary hover:bg-canvas"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" />
                  <span className="truncate">Review Lesson</span>
                </button>
              </div>
            </div>
          </section>
        )}
      </motion.div>
    </div>
  );
}

function StepNavigationFooter({
  stepLabel,
  nextPreview,
  backLabel,
  onBack,
  nextLabel,
  onNext,
  isTeacherHeld = false,
  completeTone = false,
}: {
  stepLabel: string;
  nextPreview?: string;
  backLabel?: string;
  onBack?: () => void;
  nextLabel: string;
  onNext: () => void;
  isTeacherHeld?: boolean;
  completeTone?: boolean;
}) {
  const hasBackAndNext = Boolean(onBack && backLabel && !isTeacherHeld);

  return (
    <div
      className={`rounded-2xl border border-ink-primary/12 bg-white px-3.5 sm:px-4 py-3.5 shadow-2xs no-print ${
        hasBackAndNext
          ? 'grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:justify-between'
          : 'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5'
      }`}
    >
      {onBack && backLabel && (
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="studio-btn-secondary min-h-[44px] w-full sm:w-auto justify-center px-3 sm:px-3.5 text-xs sm:text-sm shrink-0"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span className="sm:hidden">Back</span>
            <span className="hidden sm:inline">{backLabel}</span>
          </button>
          <div className="hidden sm:block min-w-0">
            <span className="block font-mono text-xs font-bold text-ink-secondary">
              {stepLabel}
            </span>
            {nextPreview && !isTeacherHeld && (
              <span className="block font-sans text-xs font-medium text-ink-secondary truncate">
                Up next: {nextPreview}
              </span>
            )}
          </div>
        </div>
      )}

      {!onBack && (
        <div className="hidden sm:block min-w-0">
          <span className="block font-mono text-xs font-bold text-ink-secondary">
            {stepLabel}
          </span>
          {nextPreview && !isTeacherHeld && (
            <span className="block font-sans text-xs font-medium text-ink-secondary truncate">
              Up next: {nextPreview}
            </span>
          )}
        </div>
      )}

      {isTeacherHeld ? (
        <div className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-strand-data/50 bg-strand-data-tint px-4 text-xs font-extrabold text-[#92400E]">
          <Lock className="h-4 w-4 text-strand-data shrink-0" />
          <span>Waiting for your teacher to unlock the next step</span>
        </div>
      ) : (
        <button
          type="button"
          onClick={onNext}
          className={`inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl px-3.5 sm:px-5 text-xs sm:text-sm font-extrabold text-white shadow-xs transition-colors shrink-0 ${
            completeTone
              ? 'bg-strand-programming hover:bg-strand-programming-deep'
              : 'bg-[#1E3A8A] hover:bg-strand-systems'
          }`}
        >
          <span className="sm:hidden truncate">{completeTone ? 'Finish' : 'Next Step'}</span>
          <span className="hidden sm:inline">{nextLabel}</span>
          {completeTone ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <ArrowRight className="h-4 w-4 shrink-0" />
          )}
        </button>
      )}
    </div>
  );
}
