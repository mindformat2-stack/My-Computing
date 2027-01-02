import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Film,
  Gamepad2,
  Home,
  Image as ImageIcon,
  Lightbulb,
  Lock,
  LogOut,
  PlayCircle,
  RotateCcw,
  Sparkles,
  Target,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { resolveLessonMediaBundle } from '../../data/lessonMediaCatalog';
import { dataService, useAfLDatabase, useAfLSelector } from '../../services/dataService';
import type { Lesson, Student, Unit } from '../../types/afl';
import { getPupilFirstName } from '../../utils/aflHelpers';
import { magicSoundFx } from '../../utils/magicSoundFx';
import {
  flushPupilOfflineQueue,
  persistPupilAutoSaveAction,
  resolvePupilAutoSavePill,
  subscribePupilAutoSave,
  type PupilAutoSavePillDisplay,
} from '../../utils/pupilAutoSaveState';
import { buildUnitPreBaselineQuestions } from '../../utils/pedagogyUpgradesEngine';
import { getSafetyTipForMascot } from '../../utils/physicalSafety';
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
import {
  type PresentationStrandKey,
  resolveUnitStrandKey,
  UNIT_STRAND_PALETTES,
} from '../../utils/unitPresentationTheme';
import { MascotAvatar, getWellnessCharacterId } from '../characters';
import {
  AnimatedPlatformCharacter,
  RIG_CHARACTER_NAMES,
  type RigCharacterId,
} from '../shared/AnimatedPlatformCharacter';
import { AnimatedConceptWalkthrough } from '../shared/AnimatedConceptWalkthrough';
import { FlagshipRealWorldSimulationLab } from '../shared/FlagshipRealWorldSimulations';
import { LessonExplainerVideoPlayer } from '../shared/LessonExplainerVideoPlayer';
import { PrismExpandable } from '../shared/PrismExpandable';
import { LessonPictureLightbox } from '../shared/SafeLessonMediaStrip';
import cardBgDataGold from '../../assets/images/card_bg_data_gold_1798841298752.jpg';
import cardBgMediaVermilion from '../../assets/images/card_bg_media_vermilion_clean_1798841314340.jpg';
import cardBgProgrammingEmerald from '../../assets/images/card_bg_programming_emerald_1798841297798.jpg';
import cardBgSafetyEmerald from '../../assets/images/card_bg_safety_emerald_1798841297211.jpg';
import cardBgSystemsCobalt from '../../assets/images/card_bg_systems_cobalt_1798841298507.jpg';
import { FourStrandBar } from '../shared/SchoolBrandMark';
import { SpeechButton } from '../shared/SpeechButton';

const STRAND_MASCOT_MAP: Record<PresentationStrandKey, RigCharacterId> = {
  systems: 'bitbot',
  media: 'pixelina',
  programming: 'sparkychip',
  data: 'datapanda',
};

const MASCOT_CHEER_LINES = [
  'Ready to think, code, and create today?',
  'Take it one step at a time and test as you go.',
  'Spot a bug? Debugging is how real programmers learn!',
] as const;

const HOUSE_CONFETTI_PIECES = [
  { id: 'c1', left: '10%', top: '18%', cx: '-24px', cy: '54px', rot: '-140deg', color: '#F59E0B', delay: '0ms' },
  { id: 'c2', left: '22%', top: '12%', cx: '-12px', cy: '66px', rot: '180deg', color: '#60A5FA', delay: '90ms' },
  { id: 'c3', left: '34%', top: '20%', cx: '14px', cy: '58px', rot: '120deg', color: '#34D399', delay: '40ms' },
  { id: 'c4', left: '64%', top: '16%', cx: '-16px', cy: '62px', rot: '-160deg', color: '#FB7185', delay: '70ms' },
  { id: 'c5', left: '78%', top: '14%', cx: '18px', cy: '68px', rot: '150deg', color: '#F59E0B', delay: '20ms' },
  { id: 'c6', left: '89%', top: '22%', cx: '26px', cy: '52px', rot: '-115deg', color: '#60A5FA', delay: '110ms' },
] as const;

const EAL_STEP_LABELS: Record<number, string> = {
  1: 'Mission',
  2: 'Explore',
  3: 'Build',
  4: 'Check',
  5: 'Quiz',
  6: 'Finished',
};

const MOBILE_STEP_LABELS: Record<number, string> = {
  1: 'Mission',
  2: 'Explore',
  3: 'Build',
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
  reducedMotion?: boolean;
  showArabicGlossary?: boolean;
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
  onStartWellnessBreak?: (tipId?: string) => void;
  onOpenWeekSwitcher?: () => void;
  onOpenGames?: () => void;
  onOpenWords?: () => void;
  onOpenGallery?: () => void;
  onNeedHint?: () => void;
  onFinishAndSignOut?: () => void;
  requestedStep?: { step: number; nonce: number } | null;
  /** Gentle highlight pulse on the Next button when a live teacher nudge is active */
  nudgePulseActive?: boolean;
  /** Optional inline content slots (reuses existing wired components cleanly) */
  headerNoticeSlot?: ReactNode;
  step1StarterSlot?: ReactNode;
  step2SlidesAndGuideSlot: ReactNode;
  step3PracticalLabSlot: ReactNode;
  step4ConfidenceSlot: ReactNode;
  step5QuizAndReflectSlot: ReactNode;
  earlyFinisherChallengeSlot?: ReactNode;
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
  reducedMotion = false,
  showArabicGlossary = false,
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
  onStartWellnessBreak,
  onOpenWeekSwitcher,
  onOpenGames,
  onOpenWords,
  onOpenGallery,
  onNeedHint,
  onFinishAndSignOut,
  requestedStep,
  nudgePulseActive = false,
  headerNoticeSlot,
  step1StarterSlot,
  step2SlidesAndGuideSlot,
  step3PracticalLabSlot,
  step4ConfidenceSlot,
  step5QuizAndReflectSlot,
  earlyFinisherChallengeSlot,
}: SequencedLessonJourneyProps) {
  const unitStrandKey = resolveUnitStrandKey(unit);
  const unitPalette = UNIT_STRAND_PALETTES[unitStrandKey];
  const unitMascotId = STRAND_MASCOT_MAP[unitStrandKey] ?? 'bitbot';
  const unitMascotName = RIG_CHARACTER_NAMES[unitMascotId];
  const lessonHueVariation = Math.max(0, (lesson.lessonNumber - 1) % 6);
  const effectiveReducedMotion = Boolean(reducedMotion || student.profile?.accessibility?.reducedMotion);
  const [showEarlyChallenge, setShowEarlyChallenge] = useState(false);
  const [flippedVocabTerms, setFlippedVocabTerms] = useState<Record<string, boolean>>({});
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );
  const [autoSavePill, setAutoSavePill] = useState<PupilAutoSavePillDisplay>(() =>
    resolvePupilAutoSavePill(typeof navigator !== 'undefined' ? navigator.onLine !== false : true, 0)
  );
  const [stageOverviewOpen, setStageOverviewOpen] = useState(false);
  const [stage2MediaTab, setStage2MediaTab] = useState<'film' | 'slides'>('film');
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
    setFlippedVocabTerms({});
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
  const [mascotCheerIdx, setMascotCheerIdx] = useState(0);
  const [buildTipDismissed, setBuildTipDismissed] = useState(false);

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

  const offlineStepStorageKey = `mycomputing_offline_step_v1_${student.code}_${lesson.id}`;

  useEffect(() => {
    return subscribePupilAutoSave(({ record, pill }) => {
      if (record.studentCode === student.code && record.lessonId === lesson.id) {
        setAutoSavePill(pill);
      }
    });
  }, [student.code, lesson.id]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => {
      setIsOffline(false);
      const storage = typeof window !== 'undefined' ? window.localStorage : null;
      flushPupilOfflineQueue(
        storage,
        student.code,
        (item) => {
          try {
            if (item.lastAction === 'stage-change') {
              dataService.savePupilJourneyStep(student.code, item.lessonId, item.stage);
            } else if (
              item.lastAction === 'rag-rating' ||
              item.lastAction === 'quiz-answer' ||
              item.lastAction === 'simulation-save' ||
              item.lastAction === 'hint-reveal' ||
              item.lastAction === 'stretch-complete'
            ) {
              dataService.savePupilJourneyStep(student.code, item.lessonId, item.stage);
              void dataService.flushDirtyOfflineChanges();
            }
            return true;
          } catch {
            return false;
          }
        }
      );
      void dataService.flushDirtyOfflineChanges();
      const remainingRaw = storage?.getItem(`mycomputing_pupil_offline_queue_v1::${student.code}`);
      let remainingCount = 0;
      if (remainingRaw) {
        try {
          const parsedRemaining = JSON.parse(remainingRaw);
          remainingCount = Array.isArray(parsedRemaining) ? parsedRemaining.length : 0;
        } catch {
          remainingCount = 0;
        }
      }
      setAutoSavePill(resolvePupilAutoSavePill(remainingCount === 0, remainingCount));
      try {
        const queuedRaw = window.localStorage.getItem(offlineStepStorageKey);
        if (queuedRaw) {
          const parsed = JSON.parse(queuedRaw) as { step?: number; markCompleted?: number };
          if (typeof parsed.step === 'number') {
            dataService.savePupilJourneyStep(student.code, lesson.id, parsed.step, parsed.markCompleted);
          }
          window.localStorage.removeItem(offlineStepStorageKey);
        }
      } catch {
        // Ignore storage errors
      }
    };
    const handleOffline = () => {
      setIsOffline(true);
      setAutoSavePill(resolvePupilAutoSavePill(false, 1));
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [offlineStepStorageKey, student.code, lesson.id]);

  const [currentStep, setCurrentStep] = useState<number>(() => {
    const saved = resolvedSavedProgress.currentJourneyStep ?? 1;
    let offlineFallback = saved;
    try {
      const queuedRaw = window.localStorage.getItem(offlineStepStorageKey);
      if (queuedRaw) {
        const parsed = JSON.parse(queuedRaw) as { step?: number };
        if (typeof parsed.step === 'number') offlineFallback = Math.max(saved, parsed.step);
      }
    } catch {
      // Ignore storage errors
    }
    return Math.max(1, Math.min(offlineFallback, maxAllowedStep));
  });
  const [stepDirection, setStepDirection] = useState<1 | -1>(1);

  // Restore saved/offline step when switching lessons (strictly respecting teacher pacing cap)
  useEffect(() => {
    const rawGam = dataService.getPupilGamification(student.code);
    const saved = rawGam.lessonStepsCompleted?.[lesson.id]?.currentJourneyStep ?? 1;
    let offlineFallback = saved;
    try {
      const queuedRaw = window.localStorage.getItem(offlineStepStorageKey);
      if (queuedRaw) {
        const parsed = JSON.parse(queuedRaw) as { step?: number };
        if (typeof parsed.step === 'number' && Number.isFinite(parsed.step)) {
          offlineFallback = Math.max(saved, parsed.step);
        }
      }
    } catch {
      // Ignore storage errors
    }
    setStepDirection(1);
    setShowEarlyChallenge(false);
    setCurrentStep(Math.max(1, Math.min(maxAllowedStep, offlineFallback)));
  }, [lesson.id, student.code, offlineStepStorageKey, maxAllowedStep]);

  // Keep student inside teacher pacing cap in school mode
  useEffect(() => {
    if (currentStep > maxAllowedStep) {
      setStepDirection(-1);
      setCurrentStep(maxAllowedStep);
    }
  }, [currentStep, maxAllowedStep]);

  // Handle programmatic step jumps from Help Packs / Adaptive Feedback / Wrap-Up Lock
  useEffect(() => {
    if (!requestedStep) return;
    const clamped = Math.max(1, Math.min(maxAllowedStep, Math.round(requestedStep.step)));
    setStepDirection(clamped >= currentStep ? 1 : -1);
    setCurrentStep(clamped);
    dataService.savePupilJourneyStep(student.code, lesson.id, clamped);
    window.setTimeout(() => {
      topAnchorRef.current?.scrollIntoView({ behavior: effectiveReducedMotion ? 'auto' : 'smooth', block: 'start' });
    }, 40);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedStep, maxAllowedStep, student.code, lesson.id]);

  const isTeacherHeld =
    !isHomeMode &&
    Boolean(guidedStepPacing) &&
    /^step-([1-5])$/.test(guidedStepPacing ?? '') &&
    currentStep >= Number((guidedStepPacing ?? '').slice(5));

  const goToStep = useCallback(
    (nextStep: number, markCompleted?: number) => {
      const safeTarget = Math.max(1, Math.min(6, nextStep));
      // Strict Teacher Spotlight Lock: hold class on target stage until unlocked or auto-expired
      if (
        !isHomeMode &&
        Boolean(guidedStepPacing) &&
        /^step-([1-5])$/.test(guidedStepPacing ?? '')
      ) {
        const lockedStage = Number((guidedStepPacing ?? '').slice(5));
        if (safeTarget !== lockedStage && currentStep === lockedStage) return;
      }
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
      if (safeTarget === 6) {
        magicSoundFx.playVictoryFanfare();
      } else if (safeTarget > currentStep) {
        magicSoundFx.playStepAdvance();
      } else if (safeTarget < currentStep) {
        magicSoundFx.playTabSwitch();
      }
      const { pill } = persistPupilAutoSaveAction(
        typeof window !== 'undefined' ? window.localStorage : null,
        {
          studentCode: student.code,
          lessonId: lesson.id,
          action: 'stage-change',
          stage: safeTarget,
          isOnline: !isOffline,
        }
      );
      setAutoSavePill(pill);
      setStageOverviewOpen(false);
      try {
        window.localStorage.setItem(
          offlineStepStorageKey,
          JSON.stringify({ step: safeTarget, markCompleted, savedAt: Date.now() })
        );
      } catch {
        // Ignore storage errors
      }
      dataService.savePupilJourneyStep(student.code, lesson.id, safeTarget, markCompleted);
      window.setTimeout(() => {
        topAnchorRef.current?.scrollIntoView({
          behavior: effectiveReducedMotion ? 'auto' : 'smooth',
          block: 'start',
        });
      }, 40);
    },
    [
      hasCompletedQuiz,
      completedSteps,
      guidedStepPacing,
      isHomeMode,
      requireStepOrder,
      effectiveQuizPct,
      resolvedSavedProgress.teacherCheckInFlagged,
      currentStep,
      offlineStepStorageKey,
      student.code,
      lesson.id,
      effectiveReducedMotion,
    ]
  );

  // Keyboard Left/Right arrow navigation between focused lesson screens
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleKeyNav = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const activeEl = document.activeElement as HTMLElement | null;
      const tag = activeEl?.tagName?.toLowerCase() ?? '';
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        activeEl?.isContentEditable ||
        activeEl?.getAttribute('role') === 'tab' ||
        document.querySelector('[role="dialog"]')
      ) {
        return;
      }
      const isRtl = typeof document !== 'undefined' && document.documentElement.dir === 'rtl';
      const backKey = isRtl ? 'ArrowRight' : 'ArrowLeft';
      const forwardKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
      if (e.key === backKey && currentStep > 1 && !isTeacherHeld) {
        e.preventDefault();
        goToStep(currentStep - 1);
      } else if (e.key === forwardKey && currentStep < maxAllowedStep && !isTeacherHeld) {
        if (currentStep === 3 && !proofBuilt && !proofTested) return;
        e.preventDefault();
        goToStep(currentStep + 1, currentStep);
      }
    };
    window.addEventListener('keydown', handleKeyNav);
    return () => window.removeEventListener('keydown', handleKeyNav);
  }, [currentStep, maxAllowedStep, proofBuilt, proofTested, goToStep, isTeacherHeld]);

  const progressPct = Math.round((Math.min(currentStep, 6) / 6) * 100);
  const railFillPct = ((Math.min(currentStep, 6) - 1) / 5) * 100;
  const activeStepMeta =
    SEQUENCED_LESSON_STEPS.find((s) => s.index === currentStep) ?? SEQUENCED_LESSON_STEPS[0];
  const reasoningBridge = useMemo(() => getStepReasoningBridge(currentStep), [currentStep]);
  const activePhaseNumber: 1 | 2 | 3 | 4 =
    currentStep <= 1 ? 1 : currentStep === 2 ? 2 : currentStep === 3 ? 3 : 4;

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

  return (
    <div ref={topAnchorRef} className="space-y-4 sm:space-y-5 scroll-mt-20">
      {/* Academic Lesson Header & Persistent Full-Width 3D Glowing Pathway */}
      <section
        className="liquid-glass-pro overflow-hidden rounded-2xl border-2 shadow-sm"
        style={{
          borderColor: unitPalette.borders[lessonHueVariation % unitPalette.borders.length],
        }}
      >
        <div className="relative z-10">
        {!isModern && <FourStrandBar className="w-full" heightClass="h-[5px]" />}

        <div className="p-3.5 sm:p-5 space-y-3.5">
          {isTeacherHeld && (
            <div
              role="status"
              aria-live="polite"
              className="liquid-glass-card flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-amber-500/80 dark:border-amber-400/75 bg-amber-50/90 dark:bg-slate-900/90 px-4 py-2.5 text-slate-900 dark:text-amber-50 shadow-sm"
            >
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-extrabold">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
                  <Lock className="h-4 w-4" />
                </span>
                <span>
                  Spotlight Active — {teacherName} has locked the class on Stage{' '}
                  {Number((guidedStepPacing ?? '').slice(5)) || currentStep}. Eyes on the board!
                </span>
              </div>
              <span className="rounded-lg border border-amber-500/50 bg-white/80 dark:bg-slate-800/80 px-2.5 py-1 font-mono text-xs font-extrabold text-amber-900 dark:text-amber-200">
                Auto-unlocks after 20m
              </span>
            </div>
          )}
          {/* Top Metadata Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
              <span
                className="rounded-md border px-2 py-0.5 font-mono font-extrabold"
                style={{
                  backgroundColor: unitPalette.tints[lessonHueVariation % unitPalette.tints.length],
                  borderColor: unitPalette.borders[lessonHueVariation % unitPalette.borders.length],
                  color: unitPalette.inkDeepHex,
                }}
              >
                {unit.yearGroup} · {weekLabel ?? `Lesson ${lesson.lessonNumber}`}
              </span>
              {!isModern && (
                <span className="sm:hidden rounded-md bg-ink-primary px-2 py-0.5 font-mono text-xs font-extrabold text-white">
                  Step {activePhaseNumber} / 4
                </span>
              )}
              <span className="font-sans text-ink-secondary truncate max-w-[260px]">{unit.title}</span>
              {!isModern && dateRangeLabel && (
                <span className="hidden sm:inline font-mono text-ink-secondary/75">
                  · {dateRangeLabel}
                </span>
              )}
              {/* Action-Level Auto-Save Status Pill (☁️ Saved / 📴 Saved Offline) */}
              <span
                role="status"
                aria-live="polite"
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-extrabold ${
                  isOffline || autoSavePill.tone === 'offline'
                    ? 'border-amber-400 bg-amber-50 text-amber-950 dark:border-amber-500/70 dark:bg-amber-950/60 dark:text-amber-200'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                }`}
              >
                {isOffline ? (
                  <>
                    <WifiOff className="h-3 w-3 shrink-0" />
                    <span>📴 Saved Offline</span>
                  </>
                ) : (
                  <span>{autoSavePill.label}</span>
                )}
              </span>

              {/* Quick-Jump Stage Overview Popover (Harmonised Stages 1–5) */}
              <div className="relative no-print">
                <button
                  type="button"
                  aria-expanded={stageOverviewOpen}
                  aria-haspopup="menu"
                  onClick={() => {
                    magicSoundFx.playTap();
                    setStageOverviewOpen((v) => !v);
                  }}
                  className="inline-flex min-h-[48px] items-center gap-1 rounded-xl border border-b-4 border-blue-900/25 dark:border-blue-400/35 bg-white/95 dark:bg-slate-800/95 px-3 py-1.5 text-xs font-extrabold text-blue-950 dark:text-slate-100 hover:border-blue-700 active:border-b-0 active:translate-y-[3px] transition-all duration-150"
                >
                  <span>Stages ({Math.min(5, currentStep)}/5)</span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                </button>
                {stageOverviewOpen && (
                  <div
                    role="menu"
                    aria-label="Quick-jump stage overview"
                    className="liquid-glass-card absolute left-0 top-full z-40 mt-1.5 w-72 rounded-2xl border-2 border-blue-900/20 dark:border-blue-400/35 bg-white/95 dark:bg-slate-900/95 p-2 shadow-xl space-y-1.5"
                  >
                    {[
                      { index: 1, title: 'Mission', stepTarget: 1 },
                      { index: 2, title: 'Explore', stepTarget: 2 },
                      { index: 3, title: 'Build', stepTarget: 3 },
                      { index: 4, title: 'Check & Traffic Light AfL', stepTarget: 4 },
                      { index: 5, title: 'Complete', stepTarget: 6 },
                    ].map((st) => {
                      const isDone =
                        st.index === 5
                          ? completedSteps.includes(5) || completedSteps.includes(6)
                          : completedSteps.includes(st.index);
                      const isLocked = st.stepTarget > maxAllowedStep || (isTeacherHeld && st.stepTarget !== currentStep);
                      const isCurrent =
                        st.index === 4
                          ? currentStep === 4 || currentStep === 5
                          : st.index === 5
                            ? currentStep === 6
                            : currentStep === st.index;
                      return (
                        <button
                          key={st.index}
                          type="button"
                          role="menuitem"
                          disabled={isLocked}
                          onClick={() => goToStep(st.stepTarget)}
                          className={`min-h-[48px] w-full flex items-center justify-between gap-2 rounded-xl border-b-4 px-3 py-2 text-start text-xs font-extrabold active:border-b-0 active:translate-y-[3px] transition-all duration-150 ${
                            isCurrent
                              ? 'border-blue-950 bg-blue-900 text-white'
                              : isLocked
                                ? 'border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800/50 text-slate-400 cursor-not-allowed'
                                : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-blue-50 dark:hover:bg-blue-950/60'
                          }`}
                        >
                          <span>
                            Stage {st.index}/5 · {st.title}
                          </span>
                          <span className="font-mono text-xs">
                            {isDone ? '✓' : isLocked ? '🔒' : isCurrent ? '●' : '→'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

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
                    ? 'grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:flex sm:items-center'
                    : 'grid grid-cols-2 sm:flex sm:items-center'
              }`}
            >
              <button
                type="button"
                onClick={onToggleAudio}
                className={`inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-b-4 px-2 sm:px-3 text-xs font-extrabold active:border-b-0 active:translate-y-[3px] transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems ${
                  lessonAudioPlaying
                    ? 'border-strand-systems-deep bg-strand-systems-deep text-white'
                    : 'border-ink-primary/20 bg-canvas text-ink-primary hover:bg-strand-systems-tint'
                }`}
              >
                {lessonAudioPlaying ? (
                  <VolumeX className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-strand-systems shrink-0" />
                )}
                <span>{lessonAudioPlaying ? 'Stop Reading' : 'Read to Me'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleAudioRate}
                className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center rounded-xl border border-b-4 border-ink-primary/15 bg-white dark:bg-slate-800 px-2.5 sm:px-3 font-mono text-xs font-bold text-ink-secondary hover:bg-canvas active:border-b-0 active:translate-y-[3px] transition-all duration-150 whitespace-nowrap"
                title="Switch reading speed"
              >
                {lessonAudioRate === 1 ? '1.0×' : '0.85×'}
              </button>
              {onNeedHint && (
                <button
                  type="button"
                  onClick={onNeedHint}
                  className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-1 sm:gap-1.5 rounded-xl border border-b-4 px-1.5 sm:px-3 text-xs font-extrabold active:border-b-0 active:translate-y-[3px] transition-all duration-150 hover:opacity-90 whitespace-nowrap shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
                  style={{
                    backgroundColor: unitPalette.solidFillHex,
                    color: unitPalette.solidTextHex,
                    borderColor: unitPalette.solidFillHex,
                  }}
                >
                  <Lightbulb className="h-3.5 w-3.5 shrink-0" />
                  <span>Need a Hint?</span>
                </button>
              )}
              {onOpenWeekSwitcher && (
                <button
                  type="button"
                  onClick={onOpenWeekSwitcher}
                  className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-1 rounded-xl border border-b-4 border-ink-primary/20 bg-white dark:bg-slate-800 px-3 text-xs font-bold text-ink-primary hover:border-strand-systems active:border-b-0 active:translate-y-[3px] transition-all duration-150 whitespace-nowrap"
                >
                  <span className="truncate">Week</span>
                </button>
              )}
            </div>
          </div>

          {/* Academic Title & Live Progress Readout */}
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-ink-primary leading-tight">
                {lesson.title}
              </h1>
              {isModern ? (
                <p className="font-sans text-sm sm:text-base text-ink-secondary leading-relaxed">
                  <span className="font-bold text-strand-systems-deep">Focus Screen: </span>
                  Screen {activePhaseNumber} of 4 — {
                    activePhaseNumber === 1
                      ? 'Mission & WALT'
                      : activePhaseNumber === 2
                        ? 'Explore & Vocab'
                        : activePhaseNumber === 3
                          ? 'Build & Practice'
                          : 'Quick Check & AfL'
                  }
                </p>
              ) : (
                <p className="font-sans text-sm sm:text-base text-ink-secondary leading-relaxed">
                  <span className="font-bold text-strand-systems-deep">Current Stage: </span>
                  Step {activeStepMeta.index} of 6 — {activeStepMeta.title}
                  <span className="hidden sm:inline text-ink-secondary/75">
                    {' '}({activeStepMeta.pedagogyTag})
                  </span>
                </p>
              )}
            </div>
            <div className="shrink-0 text-left sm:text-right">
              <span className="font-mono text-xs font-extrabold text-strand-systems-deep tabular-nums">
                {isModern ? Math.round((activePhaseNumber / 4) * 100) : progressPct}% complete
              </span>
              <div className="mt-1 h-2 w-full sm:w-40 overflow-hidden rounded-full bg-canvas border border-ink-primary/10">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${isModern ? Math.round((activePhaseNumber / 4) * 100) : progressPct}%`,
                    background:
                      (isModern ? activePhaseNumber === 4 : currentStep === 6)
                        ? '#0F8B6D'
                        : 'linear-gradient(90deg, #0F8B6D 0%, #2554D4 65%, #D98A16 100%)',
                  }}
                />
              </div>
            </div>
          </div>

          {/* 4 Focused Screen Switcher Pills (Mission -> Explore -> Build -> Quick Check & AfL) */}
          <div
            role="group"
            aria-label="Lesson focus stages"
            className="grid grid-cols-2 lg:grid-cols-4 gap-2 no-print"
          >
            {(
              [
                { phase: 1, stepTarget: 1, label: '1. Mission & WALT', short: '1. Mission' },
                { phase: 2, stepTarget: 2, label: '2. Explore & Vocab', short: '2. Explore' },
                { phase: 3, stepTarget: 3, label: '3. Build & Practice', short: '3. Build' },
                { phase: 4, stepTarget: 4, label: '4. Quick Check & AfL', short: '4. Check & AfL' },
              ] as const
            ).map((item) => {
              const active = activePhaseNumber === item.phase;
              const locked = item.stepTarget > maxAllowedStep;
              return (
                <button
                  key={item.phase}
                  type="button"
                  data-custom-sfx="true"
                  disabled={locked}
                  onClick={() => goToStep(item.stepTarget)}
                  aria-current={active ? 'step' : undefined}
                  className={`tactile-pill flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs sm:text-sm font-extrabold transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems ${
                    active
                      ? 'text-white shadow-md'
                      : locked
                        ? 'border-slate-200 border-b-slate-300 dark:border-slate-700 dark:border-b-slate-900 bg-slate-100 dark:bg-slate-800/60 text-slate-400 cursor-not-allowed'
                        : 'border-slate-200 border-b-slate-300 dark:border-slate-700 dark:border-b-slate-950 bg-white dark:bg-slate-900 text-ink-primary hover:border-strand-systems hover:bg-blue-50/40 dark:hover:bg-slate-800'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: unitPalette.solidFillHex,
                          borderColor: unitPalette.solidFillHex,
                          color: unitPalette.solidTextHex,
                        }
                      : undefined
                  }
                >
                  {locked && <Lock className="h-3.5 w-3.5 shrink-0" />}
                  <span className="sm:hidden truncate">{item.short}</span>
                  <span className="hidden sm:inline truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* FULL-WIDTH 3D GLOWING PATHWAY (100% visible inside window, zero horizontal scroll!) */}
          {!isModern && (
            <nav
              aria-label="3D lesson learning pathway"
              className="no-print border-t border-ink-primary/10 pt-3.5"
            >
              <div className="pathway-3d-stage w-full pt-6 pb-2.5">
                <div className="pathway-3d-deck relative w-full rounded-2xl px-1.5 sm:px-4 pt-5 pb-3.5">
                  {/* Luminous Continuous 3D Rail linking Centers of Steps 1..6 */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-[39px] sm:top-[43px] left-[8.33%] right-[8.33%] h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 shadow-inner overflow-hidden"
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
                              className="pathway-here-float pointer-events-none absolute -top-5 sm:-top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink-primary px-2 py-0.5 text-xs font-bold text-amber-300 shadow-xs"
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
                                  ? 'scale-110 -translate-y-1 border-white bg-gradient-to-b from-blue-500 via-strand-systems to-strand-systems-deep text-white'
                                  : isDone
                                    ? 'border-white bg-gradient-to-b from-emerald-500 to-strand-programming text-white group-hover:-translate-y-0.5'
                                    : isLocked
                                      ? 'border-slate-300 dark:border-slate-600 bg-gradient-to-b from-slate-50 to-slate-200 dark:from-slate-800 dark:to-slate-900 text-slate-500 dark:text-slate-400'
                                      : 'border-strand-systems/40 dark:border-blue-500/60 bg-gradient-to-b from-white to-strand-systems-tint dark:from-slate-800 dark:to-blue-950/75 text-strand-systems-deep dark:text-blue-200 group-hover:-translate-y-0.5 group-hover:border-strand-systems'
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
                            <span className="hidden sm:inline text-xs font-semibold text-strand-data-deep">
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
          )}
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
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-ink-secondary">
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
      <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={`step-stage-${lesson.id}-${currentStep}`}
        initial={effectiveReducedMotion ? false : { opacity: 0, x: stepDirection * 18 }}
        animate={{ opacity: 1, x: 0 }}
        exit={effectiveReducedMotion ? undefined : { opacity: 0, x: -stepDirection * 18 }}
        transition={
          effectiveReducedMotion
            ? { duration: 0 }
            : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
        }
      >
        {/* ======================== STEP 1: MISSION & WALT ======================== */}
        {currentStep === 1 && (
          <div className="space-y-4">
            <section className={isModern ? 'surface-elevated rounded-2xl p-4 sm:p-5 space-y-4' : 'studio-card surface-elevated lesson-frame-cobalt p-4 sm:p-5 space-y-4'}>
              {/* World-Class House-Themed Hero Mission Banner & 3D Mascot Spotlight */}
              <div
                className={`hero-mission-banner hero-strand-${unitStrandKey} relative overflow-hidden rounded-2xl p-5 sm:p-6 text-white no-print`}
              >
                {/* Faint Geometric Computing Circuit SVG Watermark */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 640 240"
                  fill="none"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.07]"
                >
                  <path
                    d="M24 52 H160 L194 86 H340 M410 34 V96 L446 132 H616 M64 188 H210 L248 150 H392 L430 188 H580 M286 16 V74 M516 24 V92"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="160" cy="52" r="6" fill="currentColor" />
                  <circle cx="340" cy="86" r="6" fill="currentColor" />
                  <circle cx="410" cy="34" r="6" fill="currentColor" />
                  <circle cx="210" cy="188" r="6" fill="currentColor" />
                  <circle cx="430" cy="188" r="6" fill="currentColor" />
                  <rect x="272" y="74" width="28" height="28" rx="6" stroke="currentColor" strokeWidth="3" />
                  <rect x="502" y="92" width="28" height="28" rx="6" stroke="currentColor" strokeWidth="3" />
                </svg>

                <div className="relative z-10 flex flex-col-reverse md:flex-row md:items-center justify-between gap-5">
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold">
                      <span className="inline-flex items-center gap-1.5 text-amber-300">
                        <Target className="h-3.5 w-3.5 shrink-0" />
                        <span>Stage 1 of 5 · Mission &amp; WALT</span>
                      </span>
                      <span aria-hidden="true" className="text-blue-200/60">·</span>
                      <span className="inline-flex items-center gap-1.5 text-blue-100">
                        <Cpu className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                        <span>{unitPalette.strandName}</span>
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                        {isModern ? 'Today’s Goal (WALT)' : 'Today’s Learning Objective (WALT)'}
                      </h2>
                      <p className="font-sans text-base sm:text-lg leading-relaxed text-blue-50/95 max-w-2xl">
                        {lesson.learningObjective}
                      </p>
                      <p className="text-sm sm:text-base font-medium text-blue-100/90 leading-relaxed max-w-2xl">
                        {mediaBundle.captionEn}
                      </p>
                      {showArabicGlossary && mediaBundle.captionAr && (
                        <p
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-sm sm:text-base font-medium text-amber-200 leading-relaxed max-w-2xl"
                        >
                          {mediaBundle.captionAr}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => goToStep(2, 1)}
                        className="tactile-btn-gold min-h-[48px] px-5 text-sm sm:text-base border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150"
                      >
                        <span>Start Lesson</span>
                        <ArrowRight className="h-4 w-4 shrink-0" />
                      </button>
                      <SpeechButton
                        text={`Today's learning mission: ${lesson.learningObjective}${lesson.homePack?.bigIdea ? `. Big idea: ${lesson.homePack.bigIdea}` : ''}`}
                        label="Read to Me"
                        size="md"
                      />
                      <button
                        type="button"
                        onClick={() => setShowStep1Video((v) => !v)}
                        className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-b-4 border-white/30 bg-white/12 px-3.5 py-2 text-xs sm:text-sm font-extrabold text-white backdrop-blur-xs hover:bg-white/22 active:border-b-0 active:translate-y-[3px] transition-all duration-150"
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
                        className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-b-4 border-white/25 bg-white/10 px-3.5 py-2 text-xs sm:text-sm font-extrabold text-white backdrop-blur-xs hover:bg-white/20 active:border-b-0 active:translate-y-[3px] transition-all duration-150"
                      >
                        <ImageIcon className="h-4 w-4 shrink-0" />
                        <span>View Diagram ({mediaBundle.pictures.length})</span>
                      </button>
                    </div>
                  </div>

                  {/* 3D Unit Mascot inside Circular Frosted-Glass Spotlight + Interactive Speech Bubble */}
                  <div className="flex flex-col sm:flex-row md:flex-col items-center gap-3 shrink-0 md:w-56">
                    <button
                      type="button"
                      data-custom-sfx="true"
                      onClick={() => {
                        magicSoundFx.playTap();
                        setMascotCheerIdx((idx) => (idx + 1) % MASCOT_CHEER_LINES.length);
                      }}
                      title={`Tap ${unitMascotName} for a lesson cheer`}
                      aria-label={`Tap ${unitMascotName} for encouragement`}
                      className={`group relative flex aspect-square h-[132px] w-[132px] shrink-0 items-center justify-center overflow-hidden rounded-full p-1 backdrop-blur-md bg-white/10 ring-4 ring-amber-400/30 shadow-xl transition-transform hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300 ${
                        effectiveReducedMotion ? '' : 'mascot-float'
                      }`}
                    >
                      <MascotAvatar
                        characterId={unitMascotId}
                        size="hero"
                        mood={mascotCheerIdx > 0 ? 'celebrate' : 'idle'}
                        reducedMotion={effectiveReducedMotion}
                        showSpotlight={false}
                        ariaLabel={`${unitMascotName} — Lesson Hero Coach`}
                      />
                    </button>
                    <div className="mascot-speech-bubble rounded-2xl border border-white/25 bg-slate-900/55 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-white">
                      {(() => {
                        const stage1SafetyTip = getSafetyTipForMascot(unitMascotId, Math.max(0, mascotCheerIdx - 1));
                        const showingSafetyTip = mascotCheerIdx > 0 && mascotCheerIdx % 2 === 1;
                        return (
                          <>
                            <p className="leading-snug">
                              {mascotCheerIdx === 0 ? (
                                <>
                                  Hi <span className="text-amber-300 font-extrabold">{firstName}</span>! Ready for Lesson {lesson.lessonNumber}?
                                </>
                              ) : showingSafetyTip ? (
                                <>
                                  <span className="text-amber-300 font-extrabold">{stage1SafetyTip.categoryLabel}:</span>{' '}
                                  {stage1SafetyTip.tipText}
                                </>
                              ) : (
                                MASCOT_CHEER_LINES[mascotCheerIdx % MASCOT_CHEER_LINES.length]
                              )}
                            </p>
                            <p className="mt-1 font-mono text-xs font-bold text-blue-100/90">
                              Coach: {unitMascotName} · Tap for tip
                            </p>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              </div>

              {/* Real-World Lesson Visual Scene Card (Always Visible in Stage 1) */}
              {mediaBundle.heroImage && (
                <div className="liquid-glass-card overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-3 sm:p-4 no-print">
                  <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-4">
                    <div className="md:col-span-5 relative overflow-hidden rounded-xl border border-slate-200/70 dark:border-slate-700 bg-slate-950 aspect-[16/9] shadow-sm">
                      <img
                        src={mediaBundle.heroImage}
                        alt={mediaBundle.heroAlt}
                        className="h-full w-full object-cover object-center"
                        loading="eager"
                        decoding="async"
                      />
                      <span className="absolute top-2 left-2 rounded-full bg-slate-950/80 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-300 backdrop-blur-xs">
                        Real-World Scene
                      </span>
                    </div>
                    <div className="md:col-span-7 space-y-2 text-start">
                      <p className="text-xs font-extrabold uppercase tracking-wide text-strand-systems dark:text-amber-300">
                        {unit.title} · Visual Guide
                      </p>
                      <p className="text-sm font-bold text-ink-primary dark:text-slate-100 leading-snug">
                        {mediaBundle.captionEn}
                      </p>
                      {student.profile?.accessibility?.arabicGlossary && mediaBundle.captionAr && (
                        <p dir="rtl" lang="ar" className="font-arabic text-xs font-semibold text-ink-secondary dark:text-slate-300">
                          {mediaBundle.captionAr}
                        </p>
                      )}
                      <p className="text-xs text-ink-secondary dark:text-slate-300 leading-relaxed">
                        {mediaBundle.realWorldContext}
                      </p>
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setShowStep1Video((prev) => !prev)}
                          className="tactile-pill inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-b-4 border-blue-950 bg-strand-systems-deep px-4 text-xs font-extrabold text-white hover:bg-blue-800 active:border-b-0 active:translate-y-[3px] transition-all duration-150"
                        >
                          <PlayCircle className="h-4 w-4 shrink-0 text-amber-300" />
                          <span>{showStep1Video ? 'Hide Animated Explainer' : 'Watch 5-Chapter Animated Explainer'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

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
                        <p className="text-xs font-semibold text-strand-systems-deep mb-1">
                          Big Idea
                        </p>
                        <p className="font-sans text-sm text-ink-primary leading-relaxed">
                          {lesson.homePack.bigIdea}
                        </p>
                      </div>
                    )}
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-ink-secondary">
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
                      <p className="text-xs font-semibold text-strand-systems-deep mb-1">
                        Big Idea
                      </p>
                      <p className="font-sans text-sm text-ink-primary leading-relaxed">
                        {lesson.homePack.bigIdea}
                      </p>
                    </div>
                  )}

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-ink-secondary">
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
                <div className="surface-elevated rounded-2xl border-strand-programming/30 bg-strand-programming-tint/75 dark:bg-emerald-950/35 p-4 space-y-3 no-print">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div>
                      <p className="text-xs font-semibold text-strand-programming-deep dark:text-emerald-300">
                        Start-of-Unit Check (Optional · 3 min)
                      </p>
                      <p className="text-sm text-ink-primary font-semibold leading-relaxed">
                        {existingBaseline
                          ? `Completed! Starting score: ${existingBaseline.preCorrect}/${existingBaseline.preTotal} (${existingBaseline.preScorePct}%) — we’ll compare this at the end of the unit.`
                          : 'Quick check to see what you already know before we begin!'}
                      </p>
                    </div>
                    {!existingBaseline && (
                      <button
                        type="button"
                        onClick={() => {
                          magicSoundFx.playToggle(!baselineOpen);
                          setBaselineOpen((v) => !v);
                        }}
                        className="tactile-btn-emerald px-4 text-xs sm:text-sm whitespace-nowrap"
                      >
                        {baselineOpen ? 'Hide Check' : 'Start Check'}
                      </button>
                    )}
                  </div>
                  {!existingBaseline && baselineOpen && (
                    <div className="space-y-3 pt-2.5 border-t border-strand-programming/20">
                      {baselineQuestions.map((q, qi) => (
                        <div key={q.id} className="space-y-2">
                          <p className="text-sm font-bold text-ink-primary">
                            {qi + 1}. {q.prompt}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {q.options.map((opt, oi) => {
                              const picked = baselineAnswers[q.id] === oi;
                              return (
                                <button
                                  key={oi}
                                  type="button"
                                  data-custom-sfx="true"
                                  onClick={() => {
                                    magicSoundFx.playTap();
                                    setBaselineAnswers((prev) => ({ ...prev, [q.id]: oi }));
                                  }}
                                  className={`tactile-pill rounded-xl px-3 py-2 text-start text-xs sm:text-sm font-bold transition-all ${
                                    picked
                                      ? 'border-strand-programming-deep border-b-emerald-950 bg-strand-programming text-white'
                                      : 'border-slate-200 border-b-slate-300 dark:border-slate-700 dark:border-b-slate-950 bg-white dark:bg-slate-900 text-ink-primary hover:border-strand-programming'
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
                          onClick={() => {
                            magicSoundFx.playSaveSuccess();
                            handleSubmitBaseline();
                          }}
                          className="tactile-btn-primary px-5 text-xs sm:text-sm"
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
                  className="surface-elevated rounded-2xl border-strand-systems/25 bg-strand-systems-tint/65 dark:bg-slate-900/90 p-4 space-y-3 no-print"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div>
                      <p className="text-xs font-semibold text-strand-systems-deep dark:text-blue-300">
                        Weekly Spiral Warm-Up ({spiralWarmUpQuestions.length} Interleaved Checks · 2 min)
                      </p>
                      <p className="text-sm text-ink-primary font-semibold leading-relaxed">
                        1 Bug Journal Recall · 1 Previous Unit Concept · 1 Today’s Lesson Hook
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        magicSoundFx.playToggle(!spiralOpen);
                        setSpiralOpen((v) => !v);
                      }}
                      className="tactile-btn-primary px-4 text-xs sm:text-sm whitespace-nowrap"
                    >
                      {spiralOpen
                        ? 'Hide Spiral Warm-Up'
                        : Object.keys(spiralAnswers).length === spiralWarmUpQuestions.length
                          ? 'Review Spiral Score'
                          : 'Start 2-Min Warm-Up'}
                    </button>
                  </div>

                  {spiralOpen && (
                    <div className="space-y-3 pt-2.5 border-t border-strand-systems/20">
                      {spiralWarmUpQuestions.map((q, qi) => {
                        const chosen = spiralAnswers[q.id];
                        const answered = typeof chosen === 'number';
                        const isRight = chosen === q.correctIndex;
                        return (
                          <div
                            key={q.id}
                            className="surface-elevated rounded-2xl p-3.5 space-y-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="rounded-md bg-strand-systems-tint dark:bg-blue-950/60 border border-strand-systems/25 px-2.5 py-0.5 font-mono text-xs font-extrabold text-strand-systems-deep dark:text-blue-200">
                                Q{qi + 1} · {q.badgeLabel}
                              </span>
                              <SpeechButton
                                text={q.prompt}
                                label={`Read warm-up question ${qi + 1} aloud`}
                                size="sm"
                              />
                            </div>
                            <p className="text-sm sm:text-base font-bold text-ink-primary leading-relaxed">
                              {q.prompt}
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {q.options.map((opt, oi) => {
                                const isPicked = chosen === oi;
                                const highlightClass = answered
                                  ? oi === q.correctIndex
                                    ? 'border-strand-programming border-b-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100 font-extrabold'
                                    : isPicked
                                      ? 'border-strand-media border-b-rose-800 bg-strand-media-tint dark:bg-red-950/60 text-strand-media-deep dark:text-red-200'
                                      : 'border-slate-200 border-b-slate-300 dark:border-slate-700 dark:border-b-slate-900 bg-slate-50 dark:bg-slate-800/50 text-slate-500'
                                  : 'border-slate-200 border-b-slate-300 dark:border-slate-700 dark:border-b-slate-950 bg-white dark:bg-slate-900 text-ink-primary hover:border-strand-systems';
                                return (
                                  <button
                                    key={oi}
                                    type="button"
                                    data-custom-sfx="true"
                                    disabled={answered}
                                    onClick={() => {
                                      if (oi === q.correctIndex) magicSoundFx.playSpellMatch();
                                      else magicSoundFx.playGentleMiss();
                                      setSpiralAnswers((prev) => ({ ...prev, [q.id]: oi }));
                                    }}
                                    className={`tactile-pill rounded-xl px-3 py-2 text-start text-xs sm:text-sm font-semibold transition-all ${highlightClass}`}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                            {answered && (
                              <p
                                className={`text-xs sm:text-sm font-semibold rounded-xl px-3 py-2 ${
                                  isRight
                                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-100'
                                    : 'bg-amber-50 dark:bg-amber-950/50 text-amber-950 dark:text-amber-100'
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
                        <div className="rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 px-3.5 py-2.5 text-xs sm:text-sm font-extrabold text-emerald-900 dark:text-emerald-100">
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
              activePhase={1}
              stepLabel="Stage 1 of 5 · Mission & WALT"
              nextPreview={isModern ? undefined : reasoningBridge.nextPreview}
              nextLabel="Next: Explore & Vocab"
              isTeacherHeld={isTeacherHeld}
              pulseNext={nudgePulseActive}
              onJumpPhase={(target) => goToStep(target)}
              onNext={() => goToStep(2, 1)}
            />
          </div>
        )}

        {/* ======================== STEP 2: EXPLORE & VOCAB ======================== */}
        {currentStep === 2 && (
          <div className="space-y-4">
            <div className="surface-elevated flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3.5 no-print">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-strand-systems dark:text-blue-300">
                  Stage 2 of 5 · Explore &amp; Vocab
                </p>
                <p className="text-base leading-[1.6] font-semibold text-ink-primary">
                  Study the key Computing words and worked example before building.
                </p>
              </div>
              <SpeechButton
                text={`Stage 2: Explore and Vocabulary. Study the key Computing words and worked example for ${lesson.title}.`}
                label="Read to Me"
                size="md"
              />
            </div>
            {isUpperKs2FadeEligible && (
              <div className="surface-elevated no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border-strand-systems/30 bg-strand-systems-tint/70 dark:bg-slate-900/90 px-4 py-3.5">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-semibold text-strand-systems-deep dark:text-blue-300">
                    Upper KS2 Independent Stretch · Worked-Example Fade
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-ink-primary">
                    {workedExampleFaded
                      ? 'Challenge Mode active: Try planning your approach from the goal before revealing the worked example.'
                      : 'Ready for a Greater Depth challenge? Hide the worked example and test your own plan first!'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    magicSoundFx.playToggle(!workedExampleFaded);
                    setWorkedExampleFaded((prev) => !prev);
                  }}
                  className={`${
                    workedExampleFaded ? 'tactile-btn-primary' : 'tactile-btn-secondary'
                  } w-full sm:w-auto px-4 text-xs sm:text-sm text-center shrink-0`}
                >
                  {workedExampleFaded
                    ? 'Reveal Worked Example & Slides'
                    : 'Challenge Mode: Try Without Worked Example First'}
                </button>
              </div>
            )}

            {/* Audio-First Interactive 3D Flip Key Word Flashcards (Step 2 Explore) */}
            {bilingualMicroCards.length > 0 && (() => {
              const unitCue = `${unit.strand ?? ''} ${unit.title ?? ''} ${lesson.title ?? ''}`.toLowerCase();
              const isMedia = /audio|podcast|sound|voice|media|video|film|photo|animat|music|publish|3d|vector/.test(unitCue);
              const isCoding = /program|cod|scratch|algorithm|loop|repeat|select|variab|logo|micro:bit|crumble|debug/.test(unitCue);
              const isData = /data|database|sheet|branch|logger|graph|chart|sensor|table/.test(unitCue);
              const isSafety = /safety|online|cyber|privacy|password|report/.test(unitCue);

              const themeStyle = isMedia
                ? {
                    band: 'from-strand-media via-strand-media-deep to-strand-data',
                    softBg: 'from-[#FFF1EE] via-[#FFF8F6] to-amber-50/90 dark:from-slate-900 dark:via-slate-900 dark:to-red-950/55',
                    border: 'border-strand-media/35 hover:border-strand-media/75 dark:border-red-400/35 dark:hover:border-red-400/70',
                    badge: 'bg-strand-media text-white',
                    accentText: 'text-strand-media-deep dark:text-red-300',
                    scrim: 'from-[#FFF1EE]/92 via-[#FFF1EE]/74 to-transparent dark:from-slate-900/95 dark:via-slate-900/84 dark:to-slate-900/35',
                    backScrim: 'from-[#FFF1EE]/95 via-white/92 to-[#FFF1EE]/82 dark:from-slate-900/96 dark:via-slate-900/92 dark:to-slate-900/75',
                    backBorder: 'border-strand-media/65 dark:border-red-400/60',
                    backBg: 'from-strand-media-tint via-white to-amber-50/80 dark:from-red-950/55 dark:via-slate-900 dark:to-slate-900',
                    bgImage: cardBgMediaVermilion,
                    kind: 'media' as const,
                  }
                : isCoding
                  ? {
                      band: 'from-strand-programming via-strand-programming-deep to-strand-systems',
                      softBg: 'from-[#ECFBF6] via-[#F5FDFB] to-blue-50/85 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/55',
                      border: 'border-strand-programming/35 hover:border-strand-programming/75 dark:border-emerald-400/35 dark:hover:border-emerald-400/70',
                      badge: 'bg-strand-programming text-white',
                      accentText: 'text-strand-programming-deep dark:text-emerald-300',
                      scrim: 'from-[#ECFBF6]/92 via-[#ECFBF6]/74 to-transparent dark:from-slate-900/95 dark:via-slate-900/84 dark:to-slate-900/35',
                      backScrim: 'from-[#ECFBF6]/95 via-white/92 to-[#ECFBF6]/82 dark:from-slate-900/96 dark:via-slate-900/92 dark:to-slate-900/75',
                      backBorder: 'border-strand-programming/65 dark:border-emerald-400/60',
                      backBg: 'from-strand-programming-tint via-white to-slate-50 dark:from-emerald-950/55 dark:via-slate-900 dark:to-slate-900',
                      bgImage: cardBgProgrammingEmerald,
                      kind: 'coding' as const,
                    }
                  : isData
                    ? {
                        band: 'from-strand-data via-amber-500 to-strand-data-deep',
                        softBg: 'from-[#FFFBEB] via-[#FFFDF5] to-amber-100/75 dark:from-slate-900 dark:via-slate-900 dark:to-amber-950/55',
                        border: 'border-strand-data/40 hover:border-strand-data/80 dark:border-amber-400/35 dark:hover:border-amber-400/70',
                        badge: 'bg-strand-data text-slate-950',
                        accentText: 'text-strand-data-deep dark:text-amber-300',
                        scrim: 'from-[#FFFBEB]/92 via-[#FFFBEB]/74 to-transparent dark:from-slate-900/95 dark:via-slate-900/84 dark:to-slate-900/35',
                        backScrim: 'from-[#FFFBEB]/95 via-white/92 to-[#FFFBEB]/82 dark:from-slate-900/96 dark:via-slate-900/92 dark:to-slate-900/75',
                        backBorder: 'border-strand-data/70 dark:border-amber-400/60',
                        backBg: 'from-strand-data-tint via-white to-slate-50 dark:from-amber-950/55 dark:via-slate-900 dark:to-slate-900',
                        bgImage: cardBgDataGold,
                        kind: 'data' as const,
                      }
                    : isSafety
                      ? {
                          band: 'from-strand-programming via-house-royal to-strand-data',
                          softBg: 'from-[#ECFBF6] via-[#F4FBF9] to-blue-50/85 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/55',
                          border: 'border-strand-programming/35 hover:border-strand-programming/75 dark:border-emerald-400/35 dark:hover:border-emerald-400/70',
                          badge: 'bg-strand-programming text-white',
                          accentText: 'text-strand-programming-deep dark:text-emerald-300',
                          scrim: 'from-[#ECFBF6]/92 via-[#ECFBF6]/74 to-transparent dark:from-slate-900/95 dark:via-slate-900/84 dark:to-slate-900/35',
                          backScrim: 'from-[#ECFBF6]/95 via-white/92 to-[#ECFBF6]/82 dark:from-slate-900/96 dark:via-slate-900/92 dark:to-slate-900/75',
                          backBorder: 'border-strand-programming/65 dark:border-emerald-400/60',
                          backBg: 'from-strand-programming-tint via-white to-slate-50 dark:from-blue-950/55 dark:via-slate-900 dark:to-slate-900',
                          bgImage: cardBgSafetyEmerald,
                          kind: 'safety' as const,
                        }
                      : {
                          band: 'from-strand-systems via-house-royal to-strand-data',
                          softBg: 'from-[#EEF3FF] via-[#F6F9FF] to-blue-100/75 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/55',
                          border: 'border-strand-systems/35 hover:border-strand-systems/75 dark:border-blue-400/35 dark:hover:border-blue-400/70',
                          badge: 'bg-strand-systems text-white',
                          accentText: 'text-strand-systems-deep dark:text-blue-300',
                          scrim: 'from-[#EEF3FF]/92 via-[#EEF3FF]/74 to-transparent dark:from-slate-900/95 dark:via-slate-900/84 dark:to-slate-900/35',
                          backScrim: 'from-[#EEF3FF]/95 via-white/92 to-[#EEF3FF]/82 dark:from-slate-900/96 dark:via-slate-900/92 dark:to-slate-900/75',
                          backBorder: 'border-strand-systems/65 dark:border-blue-400/60',
                          backBg: 'from-strand-systems-tint via-white to-slate-50 dark:from-blue-950/55 dark:via-slate-900 dark:to-slate-900',
                          bgImage: cardBgSystemsCobalt,
                          kind: 'systems' as const,
                        };

              const renderTermMotif = (termText: string, kind: 'media' | 'coding' | 'data' | 'safety' | 'systems', stroke: string) => {
                const t = termText.toLowerCase();
                if (t.includes('wave') || t.includes('audio') || t.includes('sound') || t.includes('podcast') || t.includes('mic') || kind === 'media') {
                  return (
                    <svg viewBox="0 0 110 54" className="h-14 w-28 opacity-25 dark:opacity-35" aria-hidden="true">
                      {[10, 22, 34, 46, 58, 70, 82, 94].map((x, i) => {
                        const h = [12, 26, 40, 20, 44, 30, 18, 12][i];
                        return <rect key={x} x={x} y={27 - h / 2} width="6" height={h} rx="3" fill={stroke} />;
                      })}
                    </svg>
                  );
                }
                if (kind === 'coding' || t.includes('loop') || t.includes('code') || t.includes('algorithm')) {
                  return (
                    <svg viewBox="0 0 110 54" className="h-14 w-28 opacity-20 dark:opacity-30" aria-hidden="true" fill="none" stroke={stroke} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="34,12 16,27 34,42" />
                      <polyline points="76,12 94,27 76,42" />
                      <line x1="60" y1="10" x2="50" y2="44" />
                    </svg>
                  );
                }
                if (kind === 'data' || t.includes('chart') || t.includes('graph') || t.includes('data')) {
                  return (
                    <svg viewBox="0 0 110 54" className="h-14 w-28 opacity-20 dark:opacity-30" aria-hidden="true">
                      <rect x="14" y="28" width="14" height="20" rx="3" fill={stroke} />
                      <rect x="36" y="16" width="14" height="32" rx="3" fill={stroke} />
                      <rect x="58" y="8" width="14" height="40" rx="3" fill={stroke} />
                      <rect x="80" y="22" width="14" height="26" rx="3" fill={stroke} />
                    </svg>
                  );
                }
                if (kind === 'safety' || t.includes('safe') || t.includes('password') || t.includes('lock')) {
                  return (
                    <svg viewBox="0 0 110 54" className="h-14 w-28 opacity-20 dark:opacity-30" aria-hidden="true" fill="none" stroke={stroke} strokeWidth="3.5" strokeLinejoin="round">
                      <path d="M55 6 L80 15 V29 C80 41 68 48 55 51 C42 48 30 41 30 29 V15 Z" fill={stroke} fillOpacity="0.2" />
                      <polyline points="45,28 52,35 66,21" />
                    </svg>
                  );
                }
                return (
                  <svg viewBox="0 0 110 54" className="h-14 w-28 opacity-20 dark:opacity-30" aria-hidden="true" fill="none" stroke={stroke} strokeWidth="3">
                    <line x1="20" y1="27" x2="55" y2="12" />
                    <line x1="55" y1="12" x2="90" y2="27" />
                    <line x1="55" y1="12" x2="55" y2="42" />
                    <circle cx="20" cy="27" r="6" fill={stroke} />
                    <circle cx="55" cy="12" r="7" fill={stroke} />
                    <circle cx="90" cy="27" r="6" fill={stroke} />
                    <circle cx="55" cy="42" r="6" fill={stroke} />
                  </svg>
                );
              };

              return (
                <section
                  aria-label="Audio-First Key Word Flashcards"
                  className="no-print studio-card surface-elevated overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-700"
                >
                  <div className={`h-2 w-full bg-gradient-to-r ${themeStyle.band}`} />
                  <div className="p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-3">
                      <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${themeStyle.band} text-white shadow-xs`}>
                        <BookOpen className="h-4.5 w-4.5" />
                      </span>
                      <div>
                        <p className={`text-xs font-semibold ${themeStyle.accentText}`}>
                          {showArabicGlossary ? 'Audio-First Key Words · كلمات الدرس الأساسية' : 'Audio-First Key Words'}
                        </p>
                        <p className="text-xs font-medium text-ink-secondary">
                          {unit.title} — tap any card to flip in 3D, or tap Read to Me
                        </p>
                      </div>
                    </div>
                    <span className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/90 dark:bg-slate-800/80 px-3 py-1.5 font-mono text-xs font-extrabold text-ink-primary">
                      {bilingualMicroCards.length} Key Terms
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {bilingualMicroCards.map((card, cardIdx) => {
                      const isFlipped = Boolean(flippedVocabTerms[card.term]);
                      return (
                        <div key={card.term} className="vocab-flip-scene relative">
                          <div className="absolute top-5 right-4 z-20 rounded-full bg-white/95 dark:bg-slate-900/95 p-0.5 shadow-sm ring-1 ring-slate-200/80 dark:ring-slate-700">
                            <SpeechButton
                              text={`${card.term}. ${card.definition}`}
                              label="Read to Me"
                              size="sm"
                            />
                          </div>
                          <button
                            type="button"
                            data-custom-sfx="true"
                            aria-pressed={isFlipped}
                            aria-label={`${card.term} vocabulary card — ${isFlipped ? 'showing meaning, tap to flip back' : 'tap to flip and reveal meaning'}`}
                            onClick={() => {
                              magicSoundFx.playFlip();
                              setFlippedVocabTerms((prev) => ({
                                ...prev,
                                [card.term]: !prev[card.term],
                              }));
                            }}
                            className="block w-full text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems rounded-2xl"
                          >
                            <div className={`vocab-flip-inner ${isFlipped ? 'is-flipped' : ''}`}>
                              {/* Front Face — Topic-Illustrated House-Style Flashcard */}
                              <div className={`vocab-flip-face vocab-flip-front relative overflow-hidden rounded-2xl border ${themeStyle.border} bg-gradient-to-br ${themeStyle.softBg} shadow-[0_12px_28px_-14px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_14px_30px_-14px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)] transition-all`}>
                                <img
                                  src={themeStyle.bgImage}
                                  alt=""
                                  aria-hidden="true"
                                  referrerPolicy="no-referrer"
                                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-95 dark:opacity-25 rtl:-scale-x-100"
                                />
                                <div
                                  aria-hidden="true"
                                  className={`pointer-events-none absolute inset-0 bg-gradient-to-r rtl:bg-gradient-to-l ${themeStyle.scrim}`}
                                />
                                <div className={`relative z-10 h-2.5 w-full bg-gradient-to-r ${themeStyle.band}`} />
                                <div className="relative z-10 flex h-[calc(100%-0.625rem)] flex-col justify-between p-5 pe-16">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-extrabold shadow-xs ${themeStyle.badge}`}>
                                      {cardIdx + 1}
                                    </span>
                                    <span className={`text-xs font-bold ${themeStyle.accentText}`}>
                                      Key Term · {unit.strand ?? 'Computing'}
                                    </span>
                                    {showArabicGlossary && card.arabic && (
                                      <span
                                        dir="rtl"
                                        lang="ar"
                                        className="font-arabic rounded-md bg-white/95 dark:bg-emerald-950/90 border border-emerald-300/70 dark:border-emerald-700 px-2 py-0.5 text-xs font-bold text-emerald-900 dark:text-emerald-200"
                                      >
                                        {card.arabic}
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-3 max-w-[75%] font-display text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white drop-shadow-[0_1px_0_rgba(255,255,255,0.75)] dark:drop-shadow-none">
                                    {card.term}
                                  </p>
                                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-900/10 dark:border-white/10 pt-2.5 text-xs">
                                    <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                                      Tap card to reveal definition
                                    </span>
                                    <span className={`shrink-0 rounded-md bg-white/90 dark:bg-slate-900/90 px-2 py-0.5 font-mono font-extrabold shadow-2xs ${themeStyle.accentText}`}>
                                      Flip ↻
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Back Face */}
                              <div className={`vocab-flip-face vocab-flip-back relative overflow-hidden rounded-2xl border ${themeStyle.backBorder} bg-gradient-to-br ${themeStyle.backBg} shadow-[0_12px_28px_-14px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_14px_30px_-14px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)]`}>
                                <img
                                  src={themeStyle.bgImage}
                                  alt=""
                                  aria-hidden="true"
                                  referrerPolicy="no-referrer"
                                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-45 dark:opacity-15 rtl:-scale-x-100"
                                />
                                <div
                                  aria-hidden="true"
                                  className={`pointer-events-none absolute inset-0 bg-gradient-to-r rtl:bg-gradient-to-l ${themeStyle.backScrim}`}
                                />
                                <div className={`relative z-10 h-2.5 w-full bg-gradient-to-r ${themeStyle.band}`} />
                                <div className="relative z-10 flex h-[calc(100%-0.625rem)] flex-col justify-between p-5 pe-16">
                                  <div className="flex items-center gap-2">
                                    <span className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-extrabold ${themeStyle.badge}`}>
                                      ✓
                                    </span>
                                    <span className={`text-xs font-bold ${themeStyle.accentText}`}>
                                      {card.term} · Meaning
                                    </span>
                                  </div>
                                  <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed font-semibold text-slate-900 dark:text-slate-100 line-clamp-3">
                                    {card.definition}
                                  </p>
                                  <div className={`mt-3 flex items-center justify-between border-t border-slate-900/10 dark:border-white/10 pt-2.5 text-xs font-mono font-extrabold ${themeStyle.accentText}`}>
                                    <span>Got it!</span>
                                    <span>Flip back ↺</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </button>
                        </div>
                      );
                    })}
                    </div>
                  </div>
                </section>
              );
            })()}

            {/* Compact Stage 2 Switcher: 16:9 Concept Film vs Lesson Slides & Worked Guide (single-viewport fit) */}
            <div
              role="tablist"
              aria-label="Stage 2 learning mode"
              className="no-print grid grid-cols-2 gap-2 rounded-2xl border border-blue-900/15 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 p-1.5 shadow-xs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={stage2MediaTab === 'film'}
                onClick={() => {
                  magicSoundFx.playTap();
                  setStage2MediaTab('film');
                }}
                className={`min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-b-2 px-3 py-2 text-xs sm:text-sm font-extrabold active:border-b active:translate-y-[1px] transition-all duration-150 ${
                  stage2MediaTab === 'film'
                    ? 'border-blue-950 bg-blue-900 text-white shadow-xs'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:border-blue-500'
                }`}
              >
                <Film className="h-4 w-4 shrink-0" />
                <span>16:9 Concept Film</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={stage2MediaTab === 'slides'}
                onClick={() => {
                  magicSoundFx.playTap();
                  setStage2MediaTab('slides');
                }}
                className={`min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-b-2 px-3 py-2 text-xs sm:text-sm font-extrabold active:border-b active:translate-y-[1px] transition-all duration-150 ${
                  stage2MediaTab === 'slides'
                    ? 'border-blue-950 bg-blue-900 text-white shadow-xs'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:border-blue-500'
                }`}
              >
                <BookOpen className="h-4 w-4 shrink-0" />
                <span>Lesson Slides &amp; Guide</span>
              </button>
            </div>

            {stage2MediaTab === 'film' ? (
              <AnimatedConceptWalkthrough
                unit={unit}
                lesson={lesson}
                showArabicTerms={showArabicGlossary}
                allowDomainSwitcher
                reducedMotion={effectiveReducedMotion}
              />
            ) : isUpperKs2FadeEligible && workedExampleFaded ? (
              <section
                aria-label="Independent Challenge Prompt"
                className="studio-card surface-elevated rounded-2xl border-dashed border-strand-systems/40 p-5 sm:p-6 space-y-3"
              >
                <p className="text-xs font-semibold text-strand-systems-deep">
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
              activePhase={2}
              stepLabel="Stage 2 of 5 · Explore & Vocab"
              nextPreview={reasoningBridge.nextPreview}
              backLabel="Back: Mission"
              onBack={() => goToStep(1)}
              nextLabel="Next: Build & Practice"
              isTeacherHeld={isTeacherHeld}
              pulseNext={nudgePulseActive}
              onJumpPhase={(target) => goToStep(target)}
              onNext={() => goToStep(3, 2)}
            />
          </div>
        )}

        {/* ======================== STEP 3: BUILD & PRACTICE ======================== */}
        {currentStep === 3 && (
          <div className="space-y-4">
            <div className="surface-elevated flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3.5 no-print">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-strand-programming dark:text-emerald-300">
                  Stage 3 of 5 · Build &amp; Practice
                </p>
                <p className="text-base leading-[1.6] font-semibold text-ink-primary">
                  Follow your build steps carefully, test your code, and ask for a 3-step hint if you get stuck.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <SpeechButton
                  text={`Stage 3: Build and Practice. Follow your build steps carefully and test your work for ${lesson.title}.`}
                  label="Read to Me"
                  size="md"
                />
                {onNeedHint && (
                  <button
                    type="button"
                    onClick={onNeedHint}
                    className="tactile-btn-primary px-4 text-xs sm:text-sm"
                  >
                    <Lightbulb className="h-4 w-4 shrink-0 text-amber-300" />
                    <span>Need a Hint? (3 Steps)</span>
                  </button>
                )}
              </div>
            </div>

            <FlagshipRealWorldSimulationLab
              unit={unit}
              lesson={lesson}
              studentCode={student.code}
              onSimulationProgress={() => {
                if (!proofBuilt) {
                  dataService.saveProofOfMakingChecks(student.code, lesson.id, {
                    built: true,
                    tested: proofTested,
                  });
                }
              }}
            />

            {step3PracticalLabSlot}

            {/* Dedicated In-Task 3-Tier Progressive Hint Callout */}
            {onNeedHint && (
              <section
                aria-label="3-Step Progressive Hint Helper"
                className="no-print surface-elevated flex flex-wrap items-center justify-between gap-3 rounded-2xl border-strand-systems/25 bg-strand-systems-tint/60 dark:bg-slate-800/80 px-4 py-3.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-ink-primary">
                    Stuck on a step or debugging a trick?
                  </p>
                  <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
                    Open <strong>Need a Hint?</strong> for a 3-step clue (1. Nudge → {unit.strand?.toLowerCase().includes('programming') ? '2. Block Clue' : '2. Visual Clue'} → 3. Worked Example) without giving away the answer.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onNeedHint}
                  className="tactile-btn-primary px-4 text-xs sm:text-sm shrink-0"
                >
                  <Lightbulb className="h-4 w-4 shrink-0 text-amber-300" />
                  <span>Open 3-Step Hint</span>
                </button>
              </section>
            )}

            {/* Proof of Making 2-Tick Micro-Checklist */}
            <section
              aria-label="Proof of Making Self-Check"
              className="no-print surface-elevated rounded-2xl border-strand-programming/30 p-4 sm:p-5 space-y-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-strand-programming-deep dark:text-emerald-300">
                    Step 3 · Practical Success Criteria Check
                  </p>
                  <h3 className="font-display text-base sm:text-lg font-extrabold tracking-tight text-ink-primary">
                    Check Your Success Criteria Before Moving On
                  </h3>
                </div>
                <span className="rounded-lg bg-strand-programming-tint dark:bg-emerald-950/60 px-2.5 py-1 font-mono text-xs font-extrabold text-strand-programming-deep dark:text-emerald-200 tabular-nums">
                  {(proofBuilt ? 1 : 0) + (proofTested ? 1 : 0)} / 2 checked
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label
                  className={`flex min-h-[54px] cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm font-semibold text-ink-primary transition-all shadow-2xs ${
                    proofBuilt
                      ? 'border-strand-programming/70 bg-strand-programming-tint/70 dark:bg-emerald-950/50'
                      : 'border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-slate-800/70 hover:border-strand-programming/60'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={proofBuilt}
                    onChange={(e) => {
                      const nextBuilt = e.target.checked;
                      if (nextBuilt && proofTested) magicSoundFx.playSaveSuccess();
                      else magicSoundFx.playTap();
                      dataService.saveProofOfMakingChecks(student.code, lesson.id, {
                        built: nextBuilt,
                        tested: proofTested,
                      });
                    }}
                    className="mt-0.5 h-5 w-5 rounded border-slate-300 accent-strand-programming shrink-0"
                  />
                  <span className="leading-relaxed">I built or tried today’s practical computing task step by step.</span>
                </label>
                <label
                  className={`flex min-h-[54px] cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm font-semibold text-ink-primary transition-all shadow-2xs ${
                    proofTested
                      ? 'border-strand-programming/70 bg-strand-programming-tint/70 dark:bg-emerald-950/50'
                      : 'border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-slate-800/70 hover:border-strand-programming/60'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={proofTested}
                    onChange={(e) => {
                      const nextTested = e.target.checked;
                      if (proofBuilt && nextTested) magicSoundFx.playSaveSuccess();
                      else magicSoundFx.playTap();
                      dataService.saveProofOfMakingChecks(student.code, lesson.id, {
                        built: proofBuilt,
                        tested: nextTested,
                      });
                    }}
                    className="mt-0.5 h-5 w-5 rounded border-slate-300 accent-strand-programming shrink-0"
                  />
                  <span className="leading-relaxed">I tested my work and fixed or noted any tricky bugs.</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-700">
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
                        data-custom-sfx="true"
                        aria-pressed={active}
                        onClick={() => {
                          magicSoundFx.playTap();
                          handleSelectSkillPride(habit);
                        }}
                        className={`tactile-pill rounded-xl px-3.5 text-xs font-extrabold transition-all ${
                          active
                            ? 'border-strand-programming-deep border-b-emerald-950 bg-strand-programming text-white'
                            : 'border-slate-200 border-b-slate-300 dark:border-slate-700 dark:border-b-slate-950 bg-white dark:bg-slate-900 text-ink-primary hover:border-strand-programming'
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

            {/* Subtle Dismissible Stage 3 Physical Safety Mascot Tip (Liquid Glass) */}
            {!buildTipDismissed && (() => {
              const buildTip = getSafetyTipForMascot(unitMascotId, 1);
              return (
                <aside
                  aria-label="Healthy screen habit tip"
                  className="no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 liquid-glass-card rounded-2xl p-4"
                >
                  <div className="relative z-10 flex items-start gap-3 min-w-0 w-full lg:w-auto lg:flex-1">
                    <MascotAvatar
                      characterId={getWellnessCharacterId()}
                      size="sm"
                      mood="wellness"
                      reducedMotion={effectiveReducedMotion}
                      ariaLabel="Screen-Smart Wellness Guide"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs font-extrabold text-blue-900 dark:text-amber-300 leading-snug">
                        20-20-20 Eye &amp; Posture Tip · {buildTip.categoryLabel}
                      </p>
                      <p className="text-sm sm:text-base font-medium text-ink-primary leading-relaxed">
                        {buildTip.tipText}
                      </p>
                    </div>
                  </div>
                  <div className="relative z-10 grid grid-cols-[auto_1fr_1fr] sm:flex sm:flex-wrap sm:items-center gap-2 w-full lg:w-auto lg:shrink-0">
                    <SpeechButton
                      text={`${buildTip.mascotName} says: ${buildTip.tipText}`}
                      label="Read tip aloud"
                      size="sm"
                    />
                    {onStartWellnessBreak && (
                      <button
                        type="button"
                        onClick={() => onStartWellnessBreak(buildTip.id)}
                        className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl border-b-4 border-emerald-900 bg-emerald-700 px-3.5 text-xs font-extrabold text-white hover:bg-emerald-800 active:border-b-0 active:translate-y-[3px] transition-all duration-150"
                      >
                        <span>20s Break</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setBuildTipDismissed(true)}
                      className="min-h-[48px] inline-flex items-center justify-center rounded-xl border border-b-4 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 active:border-b-0 active:translate-y-[3px] transition-all duration-150"
                    >
                      Dismiss
                    </button>
                  </div>
                </aside>
              );
            })()}

            <StepNavigationFooter
              activePhase={3}
              stepLabel="Stage 3 of 5 · Build & Practice"
              nextPreview={reasoningBridge.nextPreview}
              backLabel="Back: Explore"
              onBack={() => goToStep(2)}
              nextLabel="Next: Quick Check & AfL"
              isTeacherHeld={isTeacherHeld}
              lockedReason={
                !proofOfMakingDone
                  ? 'Tick both Proof of Making checks above before continuing to Step 4'
                  : undefined
              }
              onJumpPhase={(target) => goToStep(target)}
              pulseNext={nudgePulseActive}
              onNext={() => goToStep(4, 3)}
            />
          </div>
        )}

        {/* ======================== STEP 4: TRAFFIC LIGHT AfL ======================== */}
        {currentStep === 4 && (
          <div className="space-y-4">
            <div className="surface-elevated flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3.5 no-print">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-strand-systems dark:text-blue-300">
                  Stage 4 of 5 · Traffic Light Self-Check
                </p>
                <p className="text-base leading-[1.6] font-semibold text-ink-primary">
                  Choose Red, Amber, or Green honestly for each goal, then open your Quick Check Quiz.
                </p>
              </div>
              <SpeechButton
                text="Stage 4: Traffic Light Self-Check. Tap Red if you need help, Amber if you are getting there, or Green if you have mastered the goal."
                label="Read to Me"
                size="md"
              />
            </div>
            {step4ConfidenceSlot}
            {ratedObjectivesCount === totalObjectivesCount && totalObjectivesCount > 0 && (
              <div
                role="status"
                className="no-print relative overflow-hidden rounded-2xl border border-emerald-300/80 dark:border-emerald-600/60 bg-emerald-50/90 dark:bg-emerald-950/50 px-5 py-4 text-emerald-950 dark:text-emerald-100 shadow-sm"
              >
                {!effectiveReducedMotion &&
                  HOUSE_CONFETTI_PIECES.map((piece) => (
                    <span
                      key={`step4-${piece.id}`}
                      aria-hidden="true"
                      className="confetti-burst-piece pointer-events-none absolute h-2.5 w-2.5 rounded-xs"
                      style={
                        {
                          left: piece.left,
                          top: piece.top,
                          backgroundColor: piece.color,
                          animationDelay: piece.delay,
                          '--confetti-x': piece.cx,
                          '--confetti-y': piece.cy,
                          '--confetti-rot': piece.rot,
                        } as Record<string, string>
                      }
                    />
                  ))}
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="font-display text-sm sm:text-base font-extrabold">
                      All {totalObjectivesCount} goals checked, {firstName}! Tap Open Quick Check Quiz below to finish.
                    </span>
                  </div>
                  <span className="rounded-lg bg-emerald-600 px-2.5 py-1 font-mono text-xs font-extrabold text-white">
                    {ratedObjectivesCount} / {totalObjectivesCount}
                  </span>
                </div>
              </div>
            )}
            <StepNavigationFooter
              activePhase={4}
              stepLabel="Stage 4 of 5 · Traffic Light AfL"
              nextPreview={reasoningBridge.nextPreview}
              backLabel="Back: Build"
              onBack={() => goToStep(3)}
              nextLabel="Open Quick Check Quiz"
              isTeacherHeld={isTeacherHeld}
              pulseNext={nudgePulseActive}
              onJumpPhase={(target) => goToStep(target)}
              onNext={() => goToStep(5, 4)}
            />
          </div>
        )}

        {/* ======================== STEP 5: KNOWLEDGE CHECK & REFLECT ======================== */}
        {currentStep === 5 && (
          <div className="space-y-5">
            {!hasCompletedQuiz && !masteryGate.needsPowerUpReview && (
              <div className="surface-elevated no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-strand-data/40 bg-strand-data-tint/85 dark:bg-amber-950/45 px-5 py-4 text-sm font-bold text-ink-primary">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Lock className="h-4 w-4 shrink-0 text-strand-data-deep dark:text-amber-300" />
                  <span>
                    Mandatory Knowledge Check: Score {MASTERY_QUIZ_PASS_PCT}% or higher below to unlock Lesson Complete.
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <SpeechButton
                    text={`Quick Check Quiz. Score ${MASTERY_QUIZ_PASS_PCT} percent or higher to unlock Lesson Complete.`}
                    label="Read to Me"
                    size="sm"
                  />
                  {!miniGameUnlocked && (
                    <button
                      type="button"
                      onClick={() => goToStep(4)}
                      className="tactile-btn-secondary px-4 text-xs sm:text-sm shrink-0"
                    >
                      Rate Goals in Step 4 First
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Quick Power-Up Review (Guided Retry Loop when score < 60%) */}
            {masteryGate.needsPowerUpReview && (
              <section
                aria-label="Quick Power-Up Review"
                className="surface-elevated no-print rounded-2xl border border-strand-data/60 bg-strand-data-tint/90 dark:bg-amber-950/45 p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-strand-data text-slate-950">
                      <Lightbulb className="h-5 w-5" />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs font-semibold text-strand-data-deep dark:text-amber-300">
                        Formative Review &amp; Retry · Score {effectiveQuizPct ?? 0}% (Target {MASTERY_QUIZ_PASS_PCT}%+)
                      </p>
                      <h3 className="font-display text-base sm:text-lg font-black text-ink-primary">
                        Almost there, {firstName}! Let’s review one key idea and try again.
                      </h3>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <SpeechButton
                      text={`Almost there ${firstName}. Key Takeaway: ${lesson.homePack?.workedExample.takeaway ?? lesson.quickTip}`}
                      label="Read to Me"
                      size="sm"
                    />
                    <button
                      type="button"
                      onClick={() => goToStep(2)}
                      className="tactile-btn-secondary px-4 text-xs sm:text-sm whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Review Worked Example
                    </button>
                  </div>
                </div>

                <div className="space-y-2 border-t border-strand-data/25 pt-3 text-sm text-ink-primary">
                  <p className="leading-relaxed">
                    <strong>Key Takeaway:</strong>{' '}
                    {lesson.homePack?.workedExample.takeaway ?? lesson.quickTip}
                  </p>
                  {lessonMissedBugs.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="font-mono text-xs font-bold text-strand-data-deep dark:text-amber-300">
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
                  <p className="text-xs font-semibold text-strand-data-deep dark:text-amber-300">
                    Tap “Replay to Beat Best” inside the quiz below to reach {MASTERY_QUIZ_PASS_PCT}%+ and unlock your celebration summary!
                  </p>
                </div>

                {/* Inclusive SEN / Accessibility Fallback after 2 attempts */}
                {masteryGate.senFallbackEligible && !masteryGate.unlockedByTeacherCheckIn && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-strand-data/25 pt-3">
                    <p className="text-xs sm:text-sm font-semibold text-ink-secondary">
                      You have tried {quizAttempts} times with great perseverance. Would you like to continue and ask your teacher for a quick check-in?
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        magicSoundFx.playSaveSuccess();
                        dataService.flagLessonForTeacherCheckIn(
                          student.code,
                          lesson.id,
                          lesson.title
                        );
                      }}
                      className="tactile-btn-secondary px-4 text-xs sm:text-sm whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2 className="h-4 w-4 text-strand-systems" />
                      Unlock with Teacher Check-In Flag
                    </button>
                  </div>
                )}

                {masteryGate.unlockedByTeacherCheckIn && (
                  <p className="border-t border-strand-data/25 pt-2.5 text-xs sm:text-sm font-bold text-strand-programming-deep dark:text-emerald-300">
                    Teacher Check-In flag sent! You can now open Lesson Complete below, or replay anytime to beat your score.
                  </p>
                )}
              </section>
            )}

            {step5QuizAndReflectSlot}
            <StepNavigationFooter
              activePhase={4}
              stepLabel="Stage 4 of 5 · Quick Check Quiz"
              nextPreview={reasoningBridge.nextPreview}
              backLabel="Back: Traffic Light"
              onBack={() => goToStep(4)}
              nextLabel="Finish Lesson & Sign Out Options"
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
              pulseNext={nudgePulseActive}
              onJumpPhase={(target) => goToStep(target)}
              onNext={() => goToStep(6, 5)}
            />
          </div>
        )}

        {/* ======================== STEP 6: LESSON COMPLETE & EARLY FINISHER HUB ======================== */}
        {currentStep === 6 && (
          <section className="surface-elevated overflow-hidden rounded-2xl lesson-frame-emerald">
            <div className={`hero-mission-banner hero-strand-${unitStrandKey} relative overflow-hidden px-6 py-8 text-center text-white space-y-3`}>
              {/* Faint Geometric Circuit SVG Watermark */}
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07]"
                xmlns="http://www.w3.org/2000/svg"
              >
                <defs>
                  <pattern
                    id={`circuit-celebrate-${lesson.id}`}
                    width="64"
                    height="64"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M8 8 H32 V24 H56 M20 56 V36 H44"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                    <circle cx="8" cy="8" r="2.5" fill="currentColor" />
                    <circle cx="56" cy="24" r="2.5" fill="currentColor" />
                    <circle cx="44" cy="36" r="2.5" fill="currentColor" />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill={`url(#circuit-celebrate-${lesson.id})`} />
              </svg>
              {!effectiveReducedMotion &&
                HOUSE_CONFETTI_PIECES.map((piece) => (
                  <span
                    key={`step6-${piece.id}`}
                    aria-hidden="true"
                    className="confetti-burst-piece pointer-events-none absolute h-3 w-3 rounded-xs"
                    style={
                      {
                        left: piece.left,
                        top: piece.top,
                        backgroundColor: piece.color,
                        animationDelay: piece.delay,
                        '--confetti-x': piece.cx,
                        '--confetti-y': piece.cy,
                        '--confetti-rot': piece.rot,
                      } as Record<string, string>
                    }
                  />
                ))}
              <div className="relative z-10 mx-auto flex items-center justify-center gap-4">
                <MascotAvatar
                  characterId={unitMascotId}
                  size="lg"
                  mood="celebrate"
                  reducedMotion={effectiveReducedMotion}
                  ariaLabel={`${unitMascotName} celebrating lesson completion`}
                />
                <div
                  aria-hidden="true"
                  className={`relative hidden sm:flex h-16 w-16 items-center justify-center overflow-hidden rounded-full p-1 backdrop-blur-md bg-white/10 ring-2 ring-amber-400/40 shadow-lg ${
                    effectiveReducedMotion ? '' : 'mascot-float'
                  }`}
                >
                  <AnimatedPlatformCharacter
                    character={unitMascotId}
                    action="dance"
                    size={56}
                    reducedMotion={effectiveReducedMotion}
                    className="h-full w-full"
                  />
                </div>
              </div>
              <p className="relative z-10 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                <span>Stage 5 of 5 · Lesson Complete · Coach {unitMascotName}</span>
              </p>
              <h2 className="relative z-10 font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                {completionMessage.headline}
              </h2>
            </div>

            <div className="p-5 sm:p-7 space-y-5">
              <div className="mx-auto max-w-2xl text-center space-y-2.5">
                <p className="font-sans text-base sm:text-[17px] leading-relaxed text-ink-secondary">
                  {completionMessage.encouragement}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <p className="inline-flex items-center gap-2 rounded-xl border border-strand-programming/30 bg-strand-programming-tint px-4 py-2 text-sm font-extrabold text-strand-programming-deep">
                    <Sparkles className="h-4 w-4 text-strand-programming shrink-0" />
                    <span>{completionMessage.thankYou}</span>
                  </p>
                  <SpeechButton
                    text={`${completionMessage.headline}. ${completionMessage.encouragement} ${completionMessage.thankYou}`}
                    label="Read to Me"
                    size="sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto">
                <div className="surface-elevated rounded-xl p-3.5 text-center">
                  <p className="text-xs font-semibold text-ink-secondary">
                    Pathway Completed
                  </p>
                  <p className="mt-1 font-display text-2xl font-black text-strand-programming">4 / 4</p>
                </div>
                <div className="surface-elevated rounded-xl p-3.5 text-center">
                  <p className="text-xs font-semibold text-ink-secondary">
                    Goals Self-Checked
                  </p>
                  <p className="mt-1 font-display text-2xl font-black text-strand-systems-deep dark:text-blue-300">
                    {ratedObjectivesCount} / {totalObjectivesCount}
                  </p>
                </div>
                <div className="surface-elevated rounded-xl p-3.5 text-center">
                  <p className="text-xs font-semibold text-ink-secondary">
                    Quiz Best Score
                  </p>
                  <p className="mt-1 font-display text-2xl font-black text-strand-data-deep dark:text-amber-300">
                    {typeof quizBestPct === 'number' ? `${quizBestPct}%` : '—'}
                  </p>
                </div>
              </div>

              {/* Early Finisher Pathways (Zero Dead Ends!) */}
              <div className="rounded-2xl border border-strand-systems/20 bg-canvas/80 dark:bg-slate-800/70 p-4 space-y-3">
                <p className="text-center text-xs font-semibold text-strand-systems-deep dark:text-blue-300">
                  Finished Early? Choose Your Next Mission
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {earlyFinisherChallengeSlot && (
                    <button
                      type="button"
                      onClick={() => setShowEarlyChallenge((v) => !v)}
                      aria-expanded={showEarlyChallenge}
                      className="tactile-btn-gold w-full px-3 text-xs sm:text-sm"
                    >
                      <Sparkles className="h-4 w-4 shrink-0" />
                      <span className="truncate">Exceeding Challenge</span>
                    </button>
                  )}
                  {onOpenGames && (
                    <button
                      type="button"
                      onClick={onOpenGames}
                      className="tactile-btn-emerald w-full px-3 text-xs sm:text-sm"
                    >
                      <Gamepad2 className="h-4 w-4 shrink-0" />
                      <span className="truncate">Practice &amp; Arcade</span>
                    </button>
                  )}
                  {onOpenWords && (
                    <button
                      type="button"
                      onClick={onOpenWords}
                      className="tactile-btn-secondary w-full px-3 text-xs sm:text-sm"
                    >
                      <BookOpen className="h-4 w-4 text-strand-systems shrink-0" />
                      <span className="truncate">Key Words</span>
                    </button>
                  )}
                  {onOpenGallery && (
                    <button
                      type="button"
                      onClick={onOpenGallery}
                      className="tactile-btn-secondary w-full px-3 text-xs sm:text-sm"
                    >
                      <Award className="h-4 w-4 text-strand-data-deep shrink-0" />
                      <span className="truncate">My Passport</span>
                    </button>
                  )}
                </div>

                {showEarlyChallenge && earlyFinisherChallengeSlot && (
                  <div className="pt-2">{earlyFinisherChallengeSlot}</div>
                )}
              </div>

              {/* Giant Shared ICT Lab Sign-Out Safety Button */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                {onFinishAndSignOut && (
                  <button
                    type="button"
                    onClick={onFinishAndSignOut}
                    className="tactile-btn-primary min-h-[52px] w-full sm:w-auto sm:min-w-[300px] px-6 py-3 text-sm sm:text-base font-black"
                  >
                    <LogOut className="h-5 w-5 shrink-0" />
                    <span>Finish &amp; Sign Out for Next Class</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="tactile-btn-secondary w-full sm:w-auto px-4 text-xs sm:text-sm"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" />
                  <span>Review Lesson</span>
                </button>
              </div>
            </div>
          </section>
        )}
      </motion.div>
      </AnimatePresence>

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
  activePhase,
  stepLabel,
  nextPreview,
  backLabel,
  onBack,
  nextLabel,
  onNext,
  onJumpPhase,
  isTeacherHeld = false,
  lockedReason,
  completeTone = false,
  pulseNext = false,
}: {
  activePhase: 1 | 2 | 3 | 4;
  stepLabel: string;
  nextPreview?: string;
  backLabel?: string;
  onBack?: () => void;
  nextLabel: string;
  onNext: () => void;
  onJumpPhase?: (stepTarget: number) => void;
  isTeacherHeld?: boolean;
  lockedReason?: string;
  completeTone?: boolean;
  pulseNext?: boolean;
}) {
  const isBlocked = Boolean(isTeacherHeld || lockedReason);

  return (
    <div className="surface-elevated rounded-2xl px-3.5 sm:px-4 py-3 no-print space-y-2.5">
      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2.5">
        {/* Left: Back */}
        <div className="flex justify-start">
          {onBack && backLabel ? (
            <button
              type="button"
              onClick={onBack}
              disabled={isTeacherHeld}
              className="tactile-btn-secondary min-h-[48px] w-full sm:w-auto sm:min-w-[148px] px-3.5 text-xs sm:text-sm border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span>{backLabel}</span>
            </button>
          ) : (
            <span className="hidden sm:inline-flex min-h-[48px] items-center font-mono text-xs font-bold text-ink-secondary">
              {stepLabel}
            </span>
          )}
        </div>

        {/* Centre: Symmetric Step 1 · 2 · 3 · 4 Indicator */}
        <div className="flex items-center justify-center gap-1.5" aria-label="Lesson step progress">
          {([1, 2, 3, 4] as const).map((phase) => {
            const current = activePhase === phase;
            const done = activePhase > phase;
            return (
              <button
                key={phase}
                type="button"
                disabled={isTeacherHeld && !current}
                onClick={() => onJumpPhase?.(phase)}
                aria-label={`Step ${phase}`}
                aria-current={current ? 'step' : undefined}
                className={`inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl font-mono text-xs font-black border border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems disabled:opacity-50 disabled:cursor-not-allowed ${
                  current
                    ? 'bg-strand-systems border-strand-systems-deep text-white px-3 shadow-xs'
                    : done
                      ? 'bg-strand-programming-tint text-strand-programming-deep border border-strand-programming/40 border-b-strand-programming/70'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 border-b-slate-300 dark:border-b-slate-950'
                }`}
              >
                {phase}
              </button>
            );
          })}
        </div>

        {/* Right: Next or Friendly Hold Banner */}
        <div className="flex justify-end">
          {isTeacherHeld ? (
            <div
              role="status"
              className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-strand-data/60 bg-strand-data-tint px-3.5 text-xs font-extrabold text-strand-data-deep"
            >
              <Lock className="h-4 w-4 text-strand-data-deep shrink-0" />
              <span>Eyes on the board — teacher paused Next</span>
            </div>
          ) : lockedReason ? (
            <div
              role="status"
              className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border-2 border-strand-data/60 bg-strand-data-tint px-3.5 py-2 text-xs font-extrabold text-strand-data-deep"
            >
              <Lock className="h-4 w-4 text-strand-data-deep shrink-0" />
              <span>{lockedReason}</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={onNext}
              className={`min-h-[48px] w-full sm:w-auto sm:min-w-[168px] px-4 text-xs sm:text-sm border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150 ${
                completeTone ? 'tactile-btn-emerald' : 'tactile-btn-primary'
              } ${
                pulseNext
                  ? 'ring-4 ring-amber-400/90 ring-offset-2 ring-offset-white dark:ring-offset-slate-900 motion-safe:animate-pulse'
                  : ''
              }`}
            >
              <span className="truncate">{nextLabel}</span>
              {completeTone ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <ArrowRight className="h-4 w-4 shrink-0" />
              )}
            </button>
          )}
        </div>
      </div>

      {nextPreview && !isBlocked && (
        <p className="hidden sm:block text-center font-sans text-xs font-medium text-ink-secondary truncate">
          Up next: {nextPreview} · Tip: Use ← and → arrow keys to switch screens
        </p>
      )}
    </div>
  );
}
