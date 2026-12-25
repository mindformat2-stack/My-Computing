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
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Lesson, Student, Unit } from '../../types/afl';
import { getPupilFirstName } from '../../utils/aflHelpers';
import {
  buildLessonCompletionEncouragement,
  getMaxAllowedStepIndex,
  SEQUENCED_LESSON_STEPS,
} from '../../utils/sequencedLearningEngine';

interface SequencedLessonJourneyProps {
  student: Student;
  unit: Unit;
  lesson: Lesson;
  weekLabel?: string;
  dateRangeLabel?: string;
  teacherName: string;
  isHomeMode: boolean;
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

  // Reset to saved step when switching lessons
  useEffect(() => {
    const rawGam = dataService.getPupilGamification(student.code);
    const saved = rawGam.lessonStepsCompleted?.[lesson.id]?.currentJourneyStep ?? 1;
    setCurrentStep(Math.max(1, Math.min(6, saved)));
  }, [lesson.id, student.code]);

  // Keep student inside teacher pacing cap in school mode
  useEffect(() => {
    if (currentStep > maxAllowedStep) {
      setCurrentStep(maxAllowedStep);
    }
  }, [currentStep, maxAllowedStep]);

  // Handle programmatic step jumps from Help Packs / Adaptive Feedback / Next Mission buttons
  useEffect(() => {
    if (!requestedStep) return;
    const clamped = Math.max(1, Math.min(maxAllowedStep, Math.round(requestedStep.step)));
    setCurrentStep(clamped);
    dataService.savePupilJourneyStep(student.code, lesson.id, clamped);
    window.setTimeout(() => {
      topAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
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
    setCurrentStep(safeTarget);
    dataService.savePupilJourneyStep(student.code, lesson.id, safeTarget, markCompleted);
    window.setTimeout(() => {
      topAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const progressPct = Math.round((Math.min(currentStep, 6) / 6) * 100);
  const activeStepMeta =
    SEQUENCED_LESSON_STEPS.find((s) => s.index === currentStep) ?? SEQUENCED_LESSON_STEPS[0];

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
      {/* Academic Lesson Header & Persistent Full-Path Progress Tracker */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="grid grid-cols-4 h-[4px] w-full" aria-hidden="true">
          <span className="bg-[#1E3A8A]" />
          <span className="bg-[#2554D4]" />
          <span className="bg-[#0F8B6D]" />
          <span className="bg-[#D98A16]" />
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          {/* Top Metadata Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
              <span className="rounded-md bg-[#EEF3FF] border border-blue-200 px-2 py-0.5 font-mono text-[#1E3A8A]">
                {unit.yearGroup} · {weekLabel ?? `Lesson ${lesson.lessonNumber}`}
              </span>
              <span className="sm:hidden rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-extrabold text-white">
                Step {currentStep} / 6
              </span>
              <span className="text-slate-600 truncate max-w-[260px]">{unit.title}</span>
              {dateRangeLabel && (
                <span className="hidden sm:inline font-mono text-slate-400">
                  · {dateRangeLabel}
                </span>
              )}
              {isHomeMode && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-amber-900">
                  <Home className="h-3 w-3" />
                  Home Mode · Self-Paced
                </span>
              )}
            </div>

            <div className="no-print flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleAudio}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-extrabold transition-colors ${
                  lessonAudioPlaying
                    ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                    : 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-blue-50'
                }`}
              >
                {lessonAudioPlaying ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-[#1E3A8A]" />
                )}
                <span>{lessonAudioPlaying ? 'Stop' : 'Listen'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleAudioRate}
                className="inline-flex min-h-[36px] items-center rounded-lg border border-slate-200 bg-white px-2 font-mono text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                title="Switch reading speed"
              >
                {lessonAudioRate === 1 ? '1.0×' : '0.85×'}
              </button>
              {onOpenWeekSwitcher && (
                <button
                  type="button"
                  onClick={onOpenWeekSwitcher}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 hover:border-[#2554D4]"
                >
                  <span>Change Week</span>
                </button>
              )}
            </div>
          </div>

          {/* Academic Title & Step Context */}
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-black tracking-tight text-[#111827] leading-tight">
                {lesson.title}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                <span className="font-bold text-[#1E3A8A]">Current Stage: </span>
                Step {activeStepMeta.index} of 6 — {activeStepMeta.title}
                <span className="hidden sm:inline text-slate-400">
                  {' '}({activeStepMeta.pedagogyTag})
                </span>
              </p>
            </div>
            <div className="shrink-0 text-left sm:text-right">
              <span className="font-mono text-xs font-extrabold text-[#1E3A8A] tabular-nums">
                {progressPct}% of path
              </span>
              <div className="mt-1 h-2 w-full sm:w-40 overflow-hidden rounded-full bg-slate-100 border border-slate-200">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    currentStep === 6 ? 'bg-[#0F8B6D]' : 'bg-[#2554D4]'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Persistent Full Learning Path Stepper (Desktop + Mobile Scrollable) */}
          <nav aria-label="Lesson learning path" className="no-print border-t border-slate-100 pt-3.5">
            <div className="flex items-stretch gap-1.5 overflow-x-auto pb-1 no-scrollbar">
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
                    className={`flex min-w-[104px] flex-1 flex-col items-start gap-1 rounded-xl border px-3 py-2 text-left transition-all ${
                      isCurrent
                        ? 'border-[#1E3A8A] bg-[#EEF3FF] ring-2 ring-[#2554D4]/25 shadow-2xs'
                        : isDone
                          ? 'border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70'
                          : isLocked
                            ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                            : 'border-slate-200 bg-white hover:border-[#2554D4]/50 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span
                        className={`inline-flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-extrabold ${
                          isCurrent
                            ? 'bg-[#1E3A8A] text-white'
                            : isDone
                              ? 'bg-[#0F8B6D] text-white'
                              : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {isDone ? (
                          <Check className="h-3 w-3 stroke-[3]" />
                        ) : isLocked ? (
                          <Lock className="h-2.5 w-2.5" />
                        ) : (
                          step.index
                        )}
                      </span>
                      {isCurrent && (
                        <span className="rounded bg-[#1E3A8A] px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white">
                          Here
                        </span>
                      )}
                      {isTeacherLocked && !isCurrent && (
                        <span className="text-[9px] font-bold text-slate-500">Paused</span>
                      )}
                    </div>
                    <span
                      className={`text-xs font-extrabold leading-tight truncate w-full ${
                        isCurrent
                          ? 'text-[#1E3A8A]'
                          : isDone
                            ? 'text-emerald-950'
                            : 'text-slate-700'
                      }`}
                    >
                      {step.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
        </div>
      </section>

      {headerNoticeSlot}

      {/* ======================== STEP 1: STARTER & LEARNING GOALS ======================== */}
      {currentStep === 1 && (
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF3FF] text-[#1E3A8A] border border-blue-200">
                <Target className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#2554D4]">
                  Step 1 of 6 · Learning Intent &amp; Big Idea
                </p>
                <h2 className="font-display text-lg sm:text-xl font-black text-[#111827]">
                  Today’s Learning Objective
                </h2>
                <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                  {lesson.learningObjective}
                </p>
              </div>
            </div>

            {lesson.homePack?.bigIdea && (
              <div className="rounded-xl border border-blue-100 bg-[#F8FAFC] p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                  Big Idea
                </p>
                <p className="text-sm text-slate-800 leading-relaxed">
                  {lesson.homePack.bigIdea}
                </p>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                By the end of this lesson, I can:
              </p>
              <ol className="space-y-2">
                {lesson.objectives.map((obj, idx) => (
                  <li
                    key={obj.id}
                    className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-800"
                  >
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1E3A8A] font-mono text-[11px] font-extrabold text-white">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{obj.text}</span>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {step1StarterSlot}

          <StepNavigationFooter
            stepLabel="Step 1 of 6"
            nextLabel="Start Step 2: Learn & Examples"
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
        <section className="overflow-hidden rounded-2xl border-2 border-[#0F8B6D]/40 bg-white shadow-sm">
          <div className="bg-gradient-to-r from-[#1E3A8A] via-[#2554D4] to-[#0F8B6D] px-6 py-8 text-center text-white space-y-2">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/15 ring-4 ring-white/25">
              <CheckCircle2 className="h-9 w-9 text-emerald-200" />
            </div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-blue-100">
              All 6 of 6 Learning Steps Complete
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight">
              {completionMessage.headline}
            </h2>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            <div className="mx-auto max-w-2xl text-center space-y-3">
              <p className="text-base text-slate-700 leading-relaxed">
                {completionMessage.encouragement}
              </p>
              <p className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-extrabold text-emerald-950">
                <Sparkles className="h-4 w-4 text-[#0F8B6D] shrink-0" />
                <span>{completionMessage.thankYou}</span>
              </p>
              <p className="text-xs italic text-slate-500 pt-1">
                {completionMessage.reflectionQuote}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto">
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Pathway Completed
                </p>
                <p className="mt-1 font-display text-2xl font-black text-[#0F8B6D]">6 / 6</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Goals Self-Checked
                </p>
                <p className="mt-1 font-display text-2xl font-black text-[#1E3A8A]">
                  {ratedObjectivesCount} / {totalObjectivesCount}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Quiz Best Score
                </p>
                <p className="mt-1 font-display text-2xl font-black text-[#D98A16]">
                  {typeof quizBestPct === 'number' ? `${quizBestPct}%` : '—'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              {onOpenGames && (
                <button
                  type="button"
                  onClick={onOpenGames}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0F8B6D] px-5 text-xs sm:text-sm font-extrabold text-white hover:bg-[#0B6650]"
                >
                  <Gamepad2 className="h-4 w-4" />
                  <span>Play Computing Game</span>
                </button>
              )}
              {onOpenWords && (
                <button
                  type="button"
                  onClick={onOpenWords}
                  className="studio-btn-secondary min-h-[44px] px-4 text-xs sm:text-sm"
                >
                  <BookOpen className="h-4 w-4 text-[#2554D4]" />
                  <span>Practice Key Words</span>
                </button>
              )}
              {onOpenGallery && (
                <button
                  type="button"
                  onClick={onOpenGallery}
                  className="studio-btn-secondary min-h-[44px] px-4 text-xs sm:text-sm"
                >
                  <Award className="h-4 w-4 text-[#D98A16]" />
                  <span>Achievement Gallery</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => goToStep(1)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Review Lesson</span>
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function StepNavigationFooter({
  stepLabel,
  backLabel,
  onBack,
  nextLabel,
  onNext,
  isTeacherHeld = false,
  completeTone = false,
}: {
  stepLabel: string;
  backLabel?: string;
  onBack?: () => void;
  nextLabel: string;
  onNext: () => void;
  isTeacherHeld?: boolean;
  completeTone?: boolean;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-2xs no-print">
      <div className="flex items-center gap-3">
        {onBack && backLabel && (
          <button
            type="button"
            onClick={onBack}
            className="studio-btn-secondary min-h-[44px] px-3.5 text-xs sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{backLabel}</span>
          </button>
        )}
        <span className="hidden sm:inline font-mono text-[11px] font-bold text-slate-500">
          {stepLabel}
        </span>
      </div>

      {isTeacherHeld ? (
        <div className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-xs font-extrabold text-amber-950">
          <Lock className="h-4 w-4 text-amber-700 shrink-0" />
          <span>Waiting for your teacher to unlock the next step</span>
        </div>
      ) : (
        <button
          type="button"
          onClick={onNext}
          className={`inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl px-5 text-xs sm:text-sm font-extrabold text-white shadow-xs transition-colors ${
            completeTone
              ? 'bg-[#0F8B6D] hover:bg-[#0B6650]'
              : 'bg-[#1E3A8A] hover:bg-[#2554D4]'
          }`}
        >
          <span>{nextLabel}</span>
          {completeTone ? <CheckCircle2 className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
        </button>
      )}
    </div>
  );
}
