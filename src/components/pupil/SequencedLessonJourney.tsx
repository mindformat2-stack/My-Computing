import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Film,
  Gamepad2,
  Home,
  Image as ImageIcon,
  Lightbulb,
  Lock,
  PlayCircle,
  RotateCcw,
  Sparkles,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { motion } from 'motion/react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { resolveLessonMediaBundle } from '../../data/lessonMediaCatalog';
import { dataService, useAfLDatabase, useAfLSelector } from '../../services/dataService';
import type { Lesson, Student, Unit } from '../../types/afl';
import { getPupilFirstName } from '../../utils/aflHelpers';
import { buildUnitPreBaselineQuestions } from '../../utils/pedagogyUpgradesEngine';
import {
  buildLessonCompletionEncouragement,
  evaluateQuizMasteryGate,
  getMaxAllowedStepIndex,
  getStepReasoningBridge,
  MASTERY_QUIZ_PASS_PCT,
  SEQUENCED_LESSON_STEPS,
} from '../../utils/sequencedLearningEngine';
import {
  buildBilingualGlossaryMicroCards,
  buildInterleavedSpiralWarmUp,
} from '../../utils/spiralWarmUpEngine';
import { resolveUnitStrandKey, UNIT_STRAND_PALETTES } from '../../utils/unitPresentationTheme';
import { LessonExplainerVideoPlayer } from '../shared/LessonExplainerVideoPlayer';
import { PrismExpandable } from '../shared/PrismExpandable';
import { LessonPictureLightbox } from '../shared/SafeLessonMediaStrip';
import { FourStrandBar } from '../shared/SchoolBrandMark';
import { SpeechButton } from '../shared/SpeechButton';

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
  onNeedHint?: () => void;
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
  onNeedHint,
  requestedStep,
  headerNoticeSlot,
  step1StarterSlot,
  step2SlidesAndGuideSlot,
  step3PracticalLabSlot,
  step4ConfidenceSlot,
  step5QuizAndReflectSlot,
}: SequencedLessonJourneyProps) {
  const unitPalette = UNIT_STRAND_PALETTES[resolveUnitStrandKey(unit.strand)];
  const existingBaseline = useAfLSelector(
    (s) => s.settings.schedule.unitBaselines?.[`${student.code}::${unit.id}`]
  );
  const allUnits = useAfLSelector((s) => s.units);
  const allLessons = useAfLSelector((s) => s.lessons);
  const savedProgress = useAfLSelector(
    (s) => s.settings.schedule.pupilGamification?.[student.code]?.lessonStepsCompleted?.[lesson.id]
  );
  const gameScoreRow = useAfLSelector((s) =>
    s.gameScores.find((g) => g.studentCode === student.code && g.lessonId === lesson.id)
  );
  const allBugEntries = useAfLSelector((s) => s.settings.schedule.bugJournalEntries);

  const spiralWarmUpQuestions = useMemo(
    () =>
      buildInterleavedSpiralWarmUp({
        units: allUnits,
        lessons: allLessons,
        bugJournalEntries: allBugEntries,
        studentCode: student.code,
        unit,
        lesson,
      }),
    [allUnits, allLessons, allBugEntries, student.code, unit, lesson]
  );
  const [spiralOpen, setSpiralOpen] = useState(false);
  const [spiralAnswers, setSpiralAnswers] = useState<Record<string, number>>({});

  const db = useAfLDatabase();
  const mediaBundle = useMemo(
    () => resolveLessonMediaBundle(unit, lesson, db, { pupilOnly: true }),
    [unit, lesson, db]
  );
  const [showStep1Video, setShowStep1Video] = useState(false);
  const [step1LightboxIdx, setStep1LightboxIdx] = useState<number | null>(null);

  const bilingualMicroCards = useMemo(() => buildBilingualGlossaryMicroCards(unit, 4), [unit]);

  useEffect(() => {
    setSpiralAnswers({});
    setSpiralOpen(false);
    setShowStep1Video(false);
    setStep1LightboxIdx(null);
  }, [lesson.id]);

  const topAnchorRef = useRef<HTMLDivElement | null>(null);
  const firstName = getPupilFirstName(student);

  const unitLessons = useMemo(
    () => allLessons.filter((l) => l.unitId === unit.id),
    [allLessons, unit.id]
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

  const resolvedSavedProgress = savedProgress ?? {};
  const effectiveQuizPct =
    typeof quizBestPct === 'number' ? quizBestPct : gameScoreRow?.bestScorePct;
  const quizAttempts = gameScoreRow?.attempts ?? 0;

  const masteryGate = useMemo(
    () =>
      evaluateQuizMasteryGate({
        quizBestPct: effectiveQuizPct,
        quizAttempts,
        teacherCheckInFlagged: Boolean(resolvedSavedProgress.teacherCheckInFlagged),
        legacyCheckInDone: Boolean(resolvedSavedProgress.checkInDone),
      }),
    [
      effectiveQuizPct,
      quizAttempts,
      resolvedSavedProgress.teacherCheckInFlagged,
      resolvedSavedProgress.checkInDone,
    ]
  );

  const hasCompletedQuiz = masteryGate.canUnlockStep6;

  // Step 3 Proof-of-Making micro-checklist state (persisted per lesson)
  const proofBuilt = Boolean(resolvedSavedProgress.proofOfMakingBuilt);
  const proofTested = Boolean(resolvedSavedProgress.proofOfMakingTested);
  const proofOfMakingDone = proofBuilt && proofTested;

  // Upper KS2 Worked-Example Fade (Sweller Cognitive Load Fading for Year 5-6 Lessons 4-6)
  const isUpperKs2FadeEligible =
    (unit.yearGroup === 'Year 5' || unit.yearGroup === 'Year 6') && lesson.lessonNumber >= 4;
  const [workedExampleFaded, setWorkedExampleFaded] = useState(false);

  // Optional Step 3 Metacognitive Skill Pride chip (persisted per pupil + lesson)
  const skillPrideStorageKey = `mycomputing_skill_pride_v1_${student.code}_${lesson.id}`;
  const [selectedSkillPride, setSelectedSkillPride] = useState<string>(() => {
    try {
      return window.localStorage.getItem(skillPrideStorageKey) ?? '';
    } catch {
      return '';
    }
  });
  const handleSelectSkillPride = (label: string) => {
    const next = selectedSkillPride === label ? '' : label;
    setSelectedSkillPride(next);
    try {
      if (next) window.localStorage.setItem(skillPrideStorageKey, next);
      else window.localStorage.removeItem(skillPrideStorageKey);
    } catch {
      // Ignore storage restrictions
    }
  };

  useEffect(() => {
    setWorkedExampleFaded(false);
    try {
      setSelectedSkillPride(window.localStorage.getItem(skillPrideStorageKey) ?? '');
    } catch {
      setSelectedSkillPride('');
    }
  }, [lesson.id, skillPrideStorageKey]);

  const lessonMissedBugs = useMemo(
    () =>
      (allBugEntries ?? [])
        .filter((b) => b.studentCode === student.code && b.lessonId === lesson.id && !b.fixedAt)
        .slice(0, 2),
    [allBugEntries, student.code, lesson.id]
  );

  const completedSteps = useMemo(() => {
    const set = new Set<number>(
      Array.isArray(resolvedSavedProgress.completedJourneySteps)
        ? resolvedSavedProgress.completedJourneySteps
        : []
    );
    if (resolvedSavedProgress.guideStudied || resolvedSavedProgress.slidesViewed) {
      set.add(1);
      set.add(2);
    }
    if (resolvedSavedProgress.objectivesRated || miniGameUnlocked) {
      set.add(4);
    }
    if (hasCompletedQuiz) {
      set.add(5);
    } else {
      // Never allow Step 5 or Step 6 to appear complete without achieving mastery (or Teacher Check-In unlock)
      set.delete(5);
      set.delete(6);
    }
    if (resolvedSavedProgress.journeyCompletedAt && hasCompletedQuiz) {
      for (let i = 1; i <= 6; i += 1) set.add(i);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [resolvedSavedProgress, miniGameUnlocked, hasCompletedQuiz]);

  const maxAllowedStep = useMemo(
    () =>
      getMaxAllowedStepIndex({
        guidedStepPacing,
        isHomeMode,
        completedSteps,
        requireStepOrder,
        quizCompleted: hasCompletedQuiz,
        quizBestPct: effectiveQuizPct,
        teacherCheckInFlagged: Boolean(resolvedSavedProgress.teacherCheckInFlagged),
      }),
    [
      guidedStepPacing,
      isHomeMode,
      completedSteps,
      requireStepOrder,
      hasCompletedQuiz,
      effectiveQuizPct,
      resolvedSavedProgress.teacherCheckInFlagged,
    ]
  );

  const [currentStep, setCurrentStep] = useState<number>(() => {
    const saved = resolvedSavedProgress.currentJourneyStep ?? 1;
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
    // End-of-lesson quiz is strictly mandatory before advancing to Step 6
    if (safeTarget === 6 && !hasCompletedQuiz) return;
    const effectiveCompleted =
      typeof markCompleted === 'number' && (markCompleted !== 5 || hasCompletedQuiz)
        ? Array.from(new Set([...completedSteps, markCompleted]))
        : completedSteps;
    const nextCap = getMaxAllowedStepIndex({
      guidedStepPacing,
      isHomeMode,
      completedSteps: effectiveCompleted,
      requireStepOrder,
      quizCompleted: hasCompletedQuiz,
      quizBestPct: effectiveQuizPct,
      teacherCheckInFlagged: Boolean(resolvedSavedProgress.teacherCheckInFlagged),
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
              <span className="rounded-md bg-strand-systems-tint border border-strand-systems/25 px-2 py-0.5 font-mono text-strand-systems-deep">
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
                <span className="inline-flex items-center gap-1 rounded-md bg-strand-data-tint border border-strand-data/40 px-2 py-0.5 text-strand-data-deep">
                  <Home className="h-3 w-3" />
                  {isModern ? 'Home Mode' : 'Home Mode · Self-Paced'}
                </span>
              )}
            </div>

            <div
              className={`no-print w-full sm:w-auto gap-2 sm:gap-1.5 ${
                onOpenWeekSwitcher && onNeedHint
                  ? 'grid grid-cols-2 sm:flex sm:items-center'
                  : onOpenWeekSwitcher || onNeedHint
                    ? 'grid grid-cols-3 sm:flex sm:items-center'
                    : 'grid grid-cols-2 sm:flex sm:items-center'
              }`}
            >
              <button
                type="button"
                onClick={onToggleAudio}
                className={`inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl sm:rounded-lg border px-3 text-xs font-extrabold transition-colors whitespace-nowrap ${
                  lessonAudioPlaying
                    ? 'border-strand-systems-deep bg-strand-systems-deep text-white'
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
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-xl sm:rounded-lg border border-ink-primary/12 bg-white px-3 font-mono text-xs font-bold text-ink-secondary hover:bg-canvas whitespace-nowrap"
                title="Switch reading speed"
              >
                {lessonAudioRate === 1 ? '1.0×' : '0.85×'}
              </button>
              {onNeedHint && (
                <button
                  type="button"
                  onClick={onNeedHint}
                  className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl sm:rounded-lg border px-3 text-xs font-extrabold transition-opacity hover:opacity-90 whitespace-nowrap shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
                  style={{
                    backgroundColor: unitPalette.solidFillHex,
                    color: unitPalette.solidTextHex,
                    borderColor: unitPalette.solidFillHex,
                  }}
                >
                  <Lightbulb className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Need a Hint?</span>
                </button>
              )}
              {onOpenWeekSwitcher && (
                <button
                  type="button"
                  onClick={onOpenWeekSwitcher}
                  className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1 rounded-xl sm:rounded-lg border border-ink-primary/15 bg-white px-3 text-xs font-bold text-ink-primary hover:border-strand-systems whitespace-nowrap"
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
                  <span className="font-bold text-strand-systems-deep">Current Stage: </span>
                  Step {activeStepMeta.index} of 6 — {activeStepMeta.title}
                  <span className="hidden sm:inline text-ink-secondary/75">
                    {' '}({activeStepMeta.pedagogyTag})
                  </span>
                </p>
              )}
            </div>
            {!isModern && (
              <div className="shrink-0 text-left sm:text-right">
                <span className="font-mono text-xs font-extrabold text-strand-systems-deep tabular-nums">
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
                            className="pathway-here-float pointer-events-none absolute -top-5 sm:-top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink-primary px-2 py-0.5 font-mono text-xs font-extrabold uppercase tracking-wider text-amber-300 shadow-[0_4px_12px_rgba(17,24,39,0.28)]"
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
                                ? 'scale-110 -translate-y-1 border-white bg-gradient-to-b from-[#3B6EF6] via-strand-systems to-strand-systems-deep text-white'
                                : isDone
                                  ? 'border-white bg-gradient-to-b from-[#16A37F] to-strand-programming text-white group-hover:-translate-y-0.5'
                                  : isLocked
                                    ? 'border-[#CBD5E1] bg-gradient-to-b from-slate-50 to-[#E2E8F0] text-slate-500'
                                    : 'border-strand-systems/40 bg-gradient-to-b from-white to-strand-systems-tint text-strand-systems-deep group-hover:-translate-y-0.5 group-hover:border-strand-systems'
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
                              ? 'text-strand-systems-deep'
                              : isDone
                                ? 'text-strand-programming-deep'
                                : 'text-ink-secondary'
                          }`}
                        >
                          {isModern ? (EAL_STEP_LABELS[step.index] ?? step.shortLabel) : step.shortLabel}
                        </span>
                        <span
                          className={`sm:hidden w-full truncate font-display text-xs font-extrabold leading-tight ${
                            isCurrent
                              ? 'text-strand-systems-deep'
                              : isDone
                                ? 'text-strand-programming-deep'
                                : 'text-ink-secondary'
                          }`}
                        >
                          {MOBILE_STEP_LABELS[step.index] ?? step.mobileLabel}
                        </span>

                        {isTeacherLocked && !isCurrent && (
                          <span className="hidden sm:inline font-mono text-xs font-bold uppercase text-strand-data-deep">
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
          className="no-print rounded-2xl border bg-white/95 px-4 py-3 shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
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
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-strand-systems-tint text-strand-systems-deep border border-strand-systems/25">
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

              {/* Unit Hero Illustration & 1-Click Lesson Explainer Video */}
              <div className="overflow-hidden rounded-2xl border-2 border-ink-primary/10 bg-slate-950 relative no-print">
                <img
                  src={mediaBundle.heroImage}
                  alt={mediaBundle.heroAlt}
                  className="aspect-video max-h-[260px] w-full object-cover opacity-95"
                />
                <div className="relative bg-slate-950 p-3.5 sm:absolute sm:inset-0 sm:bg-transparent sm:bg-gradient-to-t sm:from-slate-950/92 sm:via-slate-950/45 sm:to-transparent flex flex-col justify-end sm:p-4 text-white">
                  <p className="text-xs sm:text-sm font-semibold text-white leading-snug max-w-2xl">
                    {mediaBundle.captionEn}
                  </p>
                  <p
                    dir="rtl"
                    lang="ar"
                    className="mt-0.5 text-xs font-medium text-amber-200 leading-snug max-w-2xl"
                  >
                    {mediaBundle.captionAr}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowStep1Video((v) => !v)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-strand-programming px-3.5 py-2 text-xs font-extrabold text-white shadow-md hover:bg-strand-programming-deep transition-colors"
                    >
                      {showStep1Video ? (
                        <Film className="h-4 w-4 shrink-0" />
                      ) : (
                        <PlayCircle className="h-4 w-4 shrink-0" />
                      )}
                      <span>
                        {showStep1Video ? 'Hide Lesson Video' : 'Watch 1-Min Lesson Video'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const bpIdx = mediaBundle.pictures.findIndex((p) => p.kind === 'blueprint');
                        setStep1LightboxIdx(bpIdx >= 0 ? bpIdx : 0);
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/30 bg-white/15 px-3 py-2 text-xs font-extrabold text-white backdrop-blur-xs hover:bg-white/25 transition-colors"
                    >
                      <ImageIcon className="h-4 w-4 shrink-0" />
                      <span>View Diagram ({mediaBundle.pictures.length})</span>
                    </button>
                  </div>
                </div>
              </div>

              {showStep1Video && (
                <div className="no-print">
                  <LessonExplainerVideoPlayer
                    unit={unit}
                    lesson={lesson}
                    bundle={mediaBundle}
                    compact
                    reducedMotion={Boolean(student.profile?.accessibility?.reducedMotion)}
                  />
                </div>
              )}

              {isModern ? (
                <PrismExpandable
                  title="Big Idea & Success Steps"
                  accent="cobalt"
                  defaultOpen={false}
                >
                  <div className="space-y-3 pt-1">
                    {lesson.homePack?.bigIdea && (
                      <div className="rounded-xl border border-strand-systems/15 bg-canvas p-3.5">
                        <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems-deep mb-1">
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
                            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-strand-systems-deep font-mono text-xs font-extrabold text-white">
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
                      <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems-deep mb-1">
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
                          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-strand-systems-deep font-mono text-xs font-extrabold text-white">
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
                <div className="rounded-xl border border-strand-programming/25 bg-strand-programming-tint/80 p-3.5 space-y-2.5 no-print">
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
                          className="rounded-lg bg-strand-systems-deep px-4 py-2 text-xs font-extrabold text-white hover:bg-strand-systems disabled:opacity-50"
                        >
                          Save My Starting Score
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Interleaved 3-Question Weekly Spiral Warm-Up (Bug Journal + Prior Unit + Today's Hook) */}
              {spiralWarmUpQuestions.length > 0 && (
                <div
                  aria-label="Weekly Spiral Warm-Up"
                  className="rounded-xl border border-strand-systems/25 bg-strand-systems-tint/65 p-3.5 space-y-2.5 no-print"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems-deep">
                        Weekly Spiral Warm-Up ({spiralWarmUpQuestions.length} Interleaved Checks · 2 min)
                      </p>
                      <p className="text-xs text-ink-primary font-semibold">
                        1 Bug Journal Recall · 1 Previous Unit Concept · 1 Today’s Lesson Hook
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSpiralOpen((v) => !v)}
                      className="rounded-lg bg-strand-systems px-3 py-1.5 min-h-[36px] text-xs font-extrabold text-white hover:bg-strand-systems-deep"
                    >
                      {spiralOpen
                        ? 'Hide Spiral Warm-Up'
                        : Object.keys(spiralAnswers).length === spiralWarmUpQuestions.length
                          ? 'Review Spiral Score'
                          : 'Start 2-Min Warm-Up'}
                    </button>
                  </div>

                  {spiralOpen && (
                    <div className="space-y-3 pt-2 border-t border-strand-systems/20">
                      {spiralWarmUpQuestions.map((q, qi) => {
                        const chosen = spiralAnswers[q.id];
                        const answered = typeof chosen === 'number';
                        const isRight = chosen === q.correctIndex;
                        return (
                          <div
                            key={q.id}
                            className="rounded-xl border border-slate-200 bg-white p-3 space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="rounded-md bg-strand-systems-tint border border-strand-systems/25 px-2 py-0.5 font-mono text-xs font-extrabold text-strand-systems-deep">
                                Q{qi + 1} · {q.badgeLabel}
                              </span>
                              <SpeechButton
                                text={q.prompt}
                                label={`Read warm-up question ${qi + 1} aloud`}
                                size="sm"
                              />
                            </div>
                            <p className="text-xs sm:text-sm font-bold text-ink-primary">
                              {q.prompt}
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {q.options.map((opt, oi) => {
                                const isPicked = chosen === oi;
                                const highlightClass = answered
                                  ? oi === q.correctIndex
                                    ? 'border-strand-programming bg-emerald-50 text-emerald-950 font-bold'
                                    : isPicked
                                      ? 'border-strand-media bg-strand-media-tint text-strand-media-deep'
                                      : 'border-slate-200 bg-slate-50 text-slate-500'
                                  : 'border-slate-200 bg-white text-ink-primary hover:border-strand-systems';
                                return (
                                  <button
                                    key={oi}
                                    type="button"
                                    disabled={answered}
                                    onClick={() =>
                                      setSpiralAnswers((prev) => ({ ...prev, [q.id]: oi }))
                                    }
                                    className={`min-h-[38px] rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition-colors ${highlightClass}`}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                            {answered && (
                              <p
                                className={`text-xs font-semibold rounded-lg px-2.5 py-1.5 ${
                                  isRight
                                    ? 'bg-emerald-50 text-emerald-900'
                                    : 'bg-amber-50 text-amber-950'
                                }`}
                              >
                                {isRight ? 'Spot on! ' : 'Good try — '}
                                {q.explanation}
                              </p>
                            )}
                          </div>
                        );
                      })}
                      {Object.keys(spiralAnswers).length === spiralWarmUpQuestions.length && (
                        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-900">
                          Warm-Up Complete:{' '}
                          {
                            spiralWarmUpQuestions.filter(
                              (q) => spiralAnswers[q.id] === q.correctIndex
                            ).length
                          }
                          /{spiralWarmUpQuestions.length} spiral checks mastered — your brain is warmed up for today’s lesson!
                        </div>
                      )}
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
            {isUpperKs2FadeEligible && (
              <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-strand-systems/30 bg-strand-systems-tint/70 px-4 py-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems-deep">
                    Upper KS2 Independent Stretch · Worked-Example Fade
                  </p>
                  <p className="text-xs font-semibold text-ink-primary">
                    {workedExampleFaded
                      ? 'Challenge Mode active: Try planning your approach from the goal before revealing the worked example.'
                      : 'Ready for a Greater Depth challenge? Hide the worked example and test your own plan first!'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setWorkedExampleFaded((prev) => !prev)}
                  className={`inline-flex min-h-[38px] items-center justify-center rounded-xl px-3.5 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 ${
                    workedExampleFaded
                      ? 'bg-strand-systems text-white hover:bg-strand-systems-deep'
                      : 'border border-strand-systems bg-white text-strand-systems-deep hover:bg-strand-systems-tint'
                  }`}
                >
                  {workedExampleFaded
                    ? 'Reveal Worked Example & Slides'
                    : 'Challenge Mode: Try Without Worked Example First'}
                </button>
              </div>
            )}

            {/* Audio-First Bilingual Glossary Micro-Cards (EAL Support inside Step 2) */}
            {bilingualMicroCards.length > 0 && (
              <section
                aria-label="Audio-First Bilingual Key Words"
                className="no-print rounded-2xl border border-strand-programming/25 bg-white p-3.5 sm:p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-programming-deep">
                    Audio-First Key Words · كلمات الدرس الأساسية
                  </p>
                  <span className="text-xs font-semibold text-ink-secondary">
                    Tap the speaker to hear each Computing term read aloud
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {bilingualMicroCards.map((card) => (
                    <div
                      key={card.term}
                      className="flex items-start justify-between gap-2.5 rounded-xl border border-slate-200 bg-canvas/80 p-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-extrabold text-ink-primary">
                            {card.term}
                          </span>
                          <span
                            dir="rtl"
                            lang="ar"
                            className="rounded-md bg-strand-programming-tint px-2 py-0.5 text-xs font-bold text-strand-programming-deep"
                          >
                            {card.arabic}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-ink-secondary">
                          {card.definition}
                        </p>
                      </div>
                      <SpeechButton
                        text={`${card.term}. ${card.definition}`}
                        label={`Read ${card.term} aloud`}
                        size="sm"
                      />
                    </div>
                  ))}
                </div>
              </section>
            )}

            {isUpperKs2FadeEligible && workedExampleFaded ? (
              <section
                aria-label="Independent Challenge Prompt"
                className="rounded-2xl border-2 border-dashed border-strand-systems/40 bg-white p-5 sm:p-6 space-y-3"
              >
                <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems-deep">
                  Independent Problem-Solving Prompt
                </p>
                <h3 className="font-display text-lg font-black text-ink-primary">
                  {lesson.title}
                </h3>
                <p className="text-sm leading-relaxed text-ink-secondary">
                  <strong>Your Challenge Goal:</strong> {lesson.learningObjective}
                </p>
                <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
                  Sketch or explain the first two steps you would build in the Practice Lab before peeking at the worked example. When you are ready to compare your solution, click <strong>Reveal Worked Example &amp; Slides</strong> above.
                </p>
              </section>
            ) : (
              step2SlidesAndGuideSlot
            )}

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

            {/* Proof of Making 2-Tick Micro-Checklist */}
            <section
              aria-label="Proof of Making Self-Check"
              className="no-print rounded-2xl border border-strand-programming/30 bg-white p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-programming-deep">
                    Step 3 Proof of Making
                  </p>
                  <h3 className="font-display text-base font-extrabold text-ink-primary">
                    Quick Practical Check Before Moving On
                  </h3>
                </div>
                <span className="font-mono text-xs font-bold text-ink-secondary tabular-nums">
                  {(proofBuilt ? 1 : 0) + (proofTested ? 1 : 0)} / 2 checked
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-canvas px-3.5 py-2.5 text-sm font-semibold text-ink-primary hover:border-strand-programming transition-colors">
                  <input
                    type="checkbox"
                    checked={proofBuilt}
                    onChange={(e) =>
                      dataService.saveProofOfMakingChecks(student.code, lesson.id, {
                        built: e.target.checked,
                        tested: proofTested,
                      })
                    }
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-strand-programming shrink-0"
                  />
                  <span>I built or tried today’s practical computing task step by step.</span>
                </label>
                <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-canvas px-3.5 py-2.5 text-sm font-semibold text-ink-primary hover:border-strand-programming transition-colors">
                  <input
                    type="checkbox"
                    checked={proofTested}
                    onChange={(e) =>
                      dataService.saveProofOfMakingChecks(student.code, lesson.id, {
                        built: proofBuilt,
                        tested: e.target.checked,
                      })
                    }
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-strand-programming shrink-0"
                  />
                  <span>I tested my work and fixed or noted any tricky bugs.</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-200/80">
                <span className="text-xs font-bold text-ink-secondary">
                  Skill I’m proudest of today (optional):
                </span>
                {(['Logic & Steps', 'Testing & Debugging', 'Digital Craft'] as const).map(
                  (habit) => {
                    const active = selectedSkillPride === habit;
                    return (
                      <button
                        key={habit}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectSkillPride(habit)}
                        className={`min-h-[34px] rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                          active
                            ? 'border-strand-programming bg-strand-programming text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:border-strand-programming hover:text-strand-programming-deep'
                        }`}
                      >
                        {habit}
                      </button>
                    );
                  }
                )}
              </div>

              <p className="text-xs text-ink-secondary">
                Tip: Upload a screenshot or record a 10-second voice explanation in the Work Evidence section above to add proof to your portfolio.
              </p>
            </section>

            <StepNavigationFooter
              stepLabel="Step 3 of 6"
              nextPreview={reasoningBridge.nextPreview}
              backLabel="Back to Step 2: Learn"
              onBack={() => goToStep(2)}
              nextLabel="Continue to Step 4: Self-Check"
              isTeacherHeld={isTeacherHeld}
              lockedReason={
                !proofOfMakingDone
                  ? 'Tick both Proof of Making checks above before continuing to Step 4'
                  : undefined
              }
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
            {!hasCompletedQuiz && !masteryGate.needsPowerUpReview && (
              <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-strand-data/50 bg-strand-data-tint/85 px-4 py-3 text-xs sm:text-sm font-bold text-ink-primary">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Lock className="h-4 w-4 shrink-0 text-strand-data-deep" />
                  <span>
                    Mandatory Knowledge Check: Score {MASTERY_QUIZ_PASS_PCT}% or higher below to unlock Lesson Complete.
                  </span>
                </div>
                {!miniGameUnlocked && (
                  <button
                    type="button"
                    onClick={() => goToStep(4)}
                    className="rounded-lg border border-strand-data bg-white px-3 py-1.5 text-xs font-extrabold text-strand-data-deep hover:bg-strand-data-tint shrink-0"
                  >
                    Rate Goals in Step 4 First
                  </button>
                )}
              </div>
            )}

            {/* Quick Power-Up Review (Guided Retry Loop when score < 60%) */}
            {masteryGate.needsPowerUpReview && (
              <section
                aria-label="Quick Power-Up Review"
                className="no-print rounded-2xl border-2 border-strand-data bg-strand-data-tint/90 p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-strand-data text-slate-950">
                      <Lightbulb className="h-5 w-5" />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-data-deep">
                        Quick Power-Up Review · Score {effectiveQuizPct ?? 0}% (Target {MASTERY_QUIZ_PASS_PCT}%+)
                      </p>
                      <h3 className="font-display text-base sm:text-lg font-black text-ink-primary">
                        Almost there, {firstName}! Let’s review one key idea and try again.
                      </h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => goToStep(2)}
                    className="studio-btn-secondary min-h-[40px] px-3.5 text-xs whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Review Worked Example
                  </button>
                </div>

                <div className="space-y-2 border-t border-strand-data/25 pt-3 text-xs sm:text-sm text-ink-primary">
                  <p className="leading-relaxed">
                    <strong>Key Takeaway:</strong>{' '}
                    {lesson.homePack?.workedExample.takeaway ?? lesson.quickTip}
                  </p>
                  {lessonMissedBugs.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="font-mono text-xs font-bold text-strand-data-deep">
                        Ideas to double-check before retrying:
                      </p>
                      <ul className="space-y-1 list-disc pl-5 text-xs sm:text-sm text-ink-secondary">
                        {lessonMissedBugs.map((bug) => (
                          <li key={bug.id}>
                            <span className="font-semibold text-ink-primary">{bug.questionPrompt}</span>{' '}
                            — {bug.explanation}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <p className="text-xs font-semibold text-strand-data-deep">
                    Tap “Replay to Beat Best” inside the quiz below to reach {MASTERY_QUIZ_PASS_PCT}%+ and unlock your celebration summary!
                  </p>
                </div>

                {/* Inclusive SEN / Accessibility Fallback after 2 attempts */}
                {masteryGate.senFallbackEligible && !masteryGate.unlockedByTeacherCheckIn && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-strand-data/25 pt-3">
                    <p className="text-xs font-semibold text-ink-secondary">
                      You have tried {quizAttempts} times with great perseverance. Would you like to continue and ask your teacher for a quick check-in?
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        dataService.flagLessonForTeacherCheckIn(
                          student.code,
                          lesson.id,
                          lesson.title
                        )
                      }
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-strand-systems bg-white px-3.5 py-2 text-xs font-extrabold text-strand-systems-deep hover:bg-strand-systems-tint whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Unlock with Teacher Check-In Flag
                    </button>
                  </div>
                )}

                {masteryGate.unlockedByTeacherCheckIn && (
                  <p className="border-t border-strand-data/25 pt-2.5 text-xs font-bold text-strand-programming-deep">
                    Teacher Check-In flag sent! You can now open Lesson Complete below, or replay anytime to beat your score.
                  </p>
                )}
              </section>
            )}

            {step5QuizAndReflectSlot}
            <StepNavigationFooter
              stepLabel="Step 5 of 6"
              nextPreview={reasoningBridge.nextPreview}
              backLabel="Back to Step 4: Self-Check"
              onBack={() => goToStep(4)}
              nextLabel="Finish Lesson & See Summary"
              isTeacherHeld={isTeacherHeld}
              lockedReason={
                !hasCompletedQuiz
                  ? masteryGate.needsPowerUpReview
                    ? `Score ${MASTERY_QUIZ_PASS_PCT}%+ on the Knowledge Check above (tap Replay to Beat Best) to finish`
                    : miniGameUnlocked
                      ? 'Complete the mandatory end-of-lesson quiz above to finish this lesson'
                      : 'Rate all “I can…” goals in Step 4 and complete the quiz to finish'
                  : undefined
              }
              completeTone
              onNext={() => goToStep(6, 5)}
            />
          </div>
        )}

        {/* ======================== STEP 6: LESSON COMPLETE (ENCOURAGEMENT & THANKS) ======================== */}
        {currentStep === 6 && (
          <section className="overflow-hidden rounded-2xl lesson-frame-emerald bg-white shadow-sm">
            <div className="bg-gradient-to-r from-strand-systems-deep via-strand-systems to-strand-programming px-6 py-8 text-center text-white space-y-2">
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
                <p className="inline-flex items-center gap-2 rounded-xl border border-strand-programming/30 bg-strand-programming-tint px-4 py-2.5 text-sm font-extrabold text-strand-programming-deep">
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
                  <p className="mt-1 font-display text-2xl font-black text-strand-systems-deep">
                    {ratedObjectivesCount} / {totalObjectivesCount}
                  </p>
                </div>
                <div className="rounded-xl border border-strand-data/30 bg-canvas p-4 text-center">
                  <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink-secondary">
                    Quiz Best Score
                  </p>
                  <p className="mt-1 font-display text-2xl font-black text-strand-data-deep">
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
                    <Award className="h-4 w-4 text-strand-data-deep shrink-0" />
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

      {step1LightboxIdx !== null && (
        <LessonPictureLightbox
          pictures={mediaBundle.pictures}
          activeIndex={step1LightboxIdx}
          onChangeIndex={setStep1LightboxIdx}
          onClose={() => setStep1LightboxIdx(null)}
        />
      )}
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
  lockedReason,
  completeTone = false,
}: {
  stepLabel: string;
  nextPreview?: string;
  backLabel?: string;
  onBack?: () => void;
  nextLabel: string;
  onNext: () => void;
  isTeacherHeld?: boolean;
  lockedReason?: string;
  completeTone?: boolean;
}) {
  const isBlocked = Boolean(isTeacherHeld || lockedReason);
  const hasBackAndNext = Boolean(onBack && backLabel && !isBlocked);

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
            {nextPreview && !isBlocked && (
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
          {nextPreview && !isBlocked && (
            <span className="block font-sans text-xs font-medium text-ink-secondary truncate">
              Up next: {nextPreview}
            </span>
          )}
        </div>
      )}

      {isTeacherHeld ? (
        <div className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-strand-data/50 bg-strand-data-tint px-4 text-xs font-extrabold text-strand-data-deep">
          <Lock className="h-4 w-4 text-strand-data-deep shrink-0" />
          <span>Waiting for your teacher to unlock the next step</span>
        </div>
      ) : lockedReason ? (
        <div
          role="status"
          className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border-2 border-strand-data/60 bg-strand-data-tint px-4 py-2 text-xs font-extrabold text-strand-data-deep"
        >
          <Lock className="h-4 w-4 text-strand-data-deep shrink-0" />
          <span>{lockedReason}</span>
        </div>
      ) : (
        <button
          type="button"
          onClick={onNext}
          className={`inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl px-3.5 sm:px-5 text-xs sm:text-sm font-extrabold text-white shadow-xs transition-colors shrink-0 ${
            completeTone
              ? 'bg-strand-programming hover:bg-strand-programming-deep'
              : 'bg-strand-systems-deep hover:bg-strand-systems'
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
