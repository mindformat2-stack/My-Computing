import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  Bell,
  BookOpen,
  Bug,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Compass,
  Diamond,
  Egg,
  Flame,
  Gamepad2,
  Gem,
  Gift,
  Hand,
  HelpCircle,
  History,
  Layers,
  Lock,
  MessageSquare,
  Palette,
  Pin,
  Presentation,
  Printer,
  RotateCw,
  Search,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  formatShortQatarDate,
  getEffectiveTermContext,
  resolveTermSchedule,
} from '../../data/academicCalendar';
import { KS2_TOOL_GUIDES } from '../../data/ks2ToolsLibrary';
import { isScratchUnit } from '../../data/scratchVisualLibrary';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  AssignedAid,
  PupilAccessibilityPrefs,
  RagRating,
  Student,
  TeachingAidCard,
  TermId,
  VirtualPushedActivity,
} from '../../types/afl';
import { getGameTypeLabel, getPupilFirstName, stopSpeech } from '../../utils/aflHelpers';
import { computePupilAwardsProfile } from '../../utils/awardsAndLabHelpers';
import { escapePrintHtml, printHtmlDocument } from '../../utils/printHelper';
import { getSchoolHouseMeta, sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { ErrorBoundary } from '../shared/ErrorBoundary';
import { LessonPresentationDeck } from '../shared/LessonPresentationDeck';
import { StageReveal } from '../shared/MotionPrimitives';
import { ProfileAvatar } from '../shared/ProfileAvatar';
import { getLocalUnitBlueprintSvg } from '../../data/houseStyleAssets';
import { HouseStyleIcon, SchoolBrandMark, SCHOOL_INFO } from '../shared/SchoolBrandMark';
import { SpeechButton } from '../shared/SpeechButton';
import {
  getUnitFlipCardTheme,
  UnitFlipCardBackdrop,
} from '../shared/UnitFlipCardBackdrop';
import { AiStudyCoach } from './AiStudyCoach';
import { type ActiveGameId, GameHubView } from './GameHubView';
import { HomeLearningPackView } from './HomeLearningPackView';
import { MiniGameEngine } from './MiniGameEngine';
import {
  getStudentScopedNotifications,
  PupilNotificationsModal,
  PupilTeacherMessageModal,
} from './PupilMessagesAndNotifications';
import { PupilHelpHubView } from './PupilHelpHubView';
import { PupilBadgeDock } from './PupilBadgeDock';
import { PupilLabStarterAndBugJournal } from './PupilLabStarterAndBugJournal';
import { PupilVirtualClassroomBar } from './PupilVirtualClassroomBar';
import { SpacedRetrievalAndParsonsCard } from './SpacedRetrievalAndParsonsCard';
import { lookupArabicComputingTerm } from '../../data/arabicComputingGlossary';
import { CinematicRewardModal } from './CinematicRewardModal';
import { GameChildWindow } from './games/GameChildWindow';
import { PupilAdaptiveFeedbackPanel } from './PupilAdaptiveFeedbackPanel';
import { buildCurriculumQuestionsForLesson } from '../../utils/magicalBirds';
import {
  getUnseenProfileUnlocks,
  resolveEquippedProfileEffects,
  type ProfilePerkDefinition,
} from '../../utils/profileUnlocks';
import { getYearTheme } from '../../utils/yearTheme';

const ComputingToolsFullAtlas = lazy(() =>
  import('../shared/ComputingToolStudio').then((m) => ({ default: m.ComputingToolsFullAtlas }))
);
const ScratchFullExplorer = lazy(() =>
  import('../shared/ScratchVisualStudio').then((m) => ({ default: m.ScratchFullExplorer }))
);
const AviaryAndMarketView = lazy(() =>
  import('./AviaryAndMarketView').then((m) => ({ default: m.AviaryAndMarketView }))
);
const CreativeStudioHub = lazy(() =>
  import('./CreativeStudioHub').then((m) => ({ default: m.CreativeStudioHub }))
);
const MagicalWordRealm = lazy(() =>
  import('./MagicalWordRealm').then((m) => ({ default: m.MagicalWordRealm }))
);
const PupilProfileView = lazy(() =>
  import('./PupilProfileView').then((m) => ({ default: m.PupilProfileView }))
);
const PupilTrophyRoom = lazy(() =>
  import('./PupilTrophyRoom').then((m) => ({ default: m.PupilTrophyRoom }))
);
const BugBusterDefenseGame = lazy(() =>
  import('./games/BugBusterDefenseGame').then((m) => ({ default: m.BugBusterDefenseGame }))
);
const SkyDashGame = lazy(() =>
  import('./games/SkyDashGame').then((m) => ({ default: m.SkyDashGame }))
);
const TreasureHuntGame = lazy(() =>
  import('./games/TreasureHuntGame').then((m) => ({ default: m.TreasureHuntGame }))
);
const VaultHeistGame = lazy(() =>
  import('./games/VaultHeistGame').then((m) => ({ default: m.VaultHeistGame }))
);
const AlgorithmMazeRunnerGame = lazy(() =>
  import('./games/ExtraComputingGames').then((m) => ({ default: m.AlgorithmMazeRunnerGame }))
);
const PhishOrSafeGame = lazy(() =>
  import('./games/ExtraComputingGames').then((m) => ({ default: m.PhishOrSafeGame }))
);
const BinaryBlitzGame = lazy(() =>
  import('./games/ExtraComputingGames').then((m) => ({ default: m.BinaryBlitzGame }))
);

type PupilTab =
  | 'pack'
  | 'games'
  | 'aviary'
  | 'journey'
  | 'wordwall'
  | 'trophies'
  | 'scratch'
  | 'studio'
  | 'profile'
  | 'help';
type LessonSubTab = 'learn' | 'presentation' | 'checkin';
type ToolsSubTab = 'scratch' | 'ks2-tools';
type WordTabMode = 'magic' | 'dictionary';

const INACTIVITY_LIMIT_SECONDS = 10 * 60;

interface PupilPortalProps {
  student: Student;
  onLockLogout: (reason?: string) => void;
  isTeacherPreview?: boolean;
  onReturnToTeacher?: () => void;
}

function AutoLockCountdown({ onExpire }: { onExpire: () => void }) {
  const [secondsLeft, setSecondsLeft] = useState(INACTIVITY_LIMIT_SECONDS);
  const lastActivityRef = useRef<number>(Date.now());
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    const resetTimer = () => {
      lastActivityRef.current = Date.now();
      setSecondsLeft(INACTIVITY_LIMIT_SECONDS);
    };

    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));

    const interval = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      const remaining = Math.max(0, INACTIVITY_LIMIT_SECONDS - elapsed);
      setSecondsLeft(remaining);
      if (remaining === 0) {
        stopSpeech();
        onExpireRef.current();
      }
    }, 1000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
      window.clearInterval(interval);
    };
  }, []);

  const formatted = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(
    secondsLeft % 60
  ).padStart(2, '0')}`;

  return (
    <div
      className={`flex items-center gap-1 sm:gap-1.5 font-mono text-[11px] sm:text-xs tabular-nums ${
        secondsLeft <= 60 ? 'font-bold text-rose-700' : 'text-slate-500'
      }`}
      title="Auto-locks after 10 minutes of inactivity"
    >
      <Clock className="h-3.5 w-3.5 shrink-0" />
      <span className="hidden sm:inline">Auto-lock</span>
      <span>{formatted}</span>
    </div>
  );
}

export function PupilPortal({
  student,
  onLockLogout,
  isTeacherPreview = false,
  onReturnToTeacher,
}: PupilPortalProps) {
  const db = useAfLDatabase();
  const liveStudent = useMemo(
    () => db.students.find((s) => s.code === student.code) ?? student,
    [db.students, student]
  );
  const firstName = getPupilFirstName(liveStudent);
  const greetingName = liveStudent.profile?.preferredName?.trim() || firstName;

  // Live date & time clock (updates every 60s so current term and lesson unlocks track real date & time)
  const [liveNow, setLiveNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setLiveNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const termContext = useMemo(
    () => getEffectiveTermContext(db.settings.schedule, liveNow),
    [db.settings.schedule, liveNow]
  );

  const [activeTab, setActiveTab] = useState<PupilTab>('pack');
  const [lessonSubTab, setLessonSubTab] = useState<LessonSubTab>('learn');
  const [toolsSubTab, setToolsSubTab] = useState<ToolsSubTab>('scratch');
  const [selectedTerm, setSelectedTerm] = useState<TermId>(termContext.currentTerm);
  const [showPastLearning, setShowPastLearning] = useState(false);
  const [selectedWeekId, setSelectedWeekId] = useState<string>('');
  const [openHelpModal, setOpenHelpModal] = useState<{
    assigned: AssignedAid;
    card: TeachingAidCard | null;
  } | null>(null);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [showTeacherMessageModal, setShowTeacherMessageModal] = useState(false);
  const [showAccessibilityMenu, setShowAccessibilityMenu] = useState(false);
  const [activeGameWindow, setActiveGameWindow] = useState<ActiveGameId>(null);

  const accessibilityPrefs: PupilAccessibilityPrefs = useMemo(
    () => ({
      readingFriendly: Boolean(liveStudent.profile?.accessibility?.readingFriendly),
      highContrast: Boolean(liveStudent.profile?.accessibility?.highContrast),
      reducedMotion: Boolean(liveStudent.profile?.accessibility?.reducedMotion),
      arabicGlossary: Boolean(liveStudent.profile?.accessibility?.arabicGlossary),
    }),
    [liveStudent.profile?.accessibility]
  );

  const toggleAccessibilityPref = (key: keyof PupilAccessibilityPrefs) => {
    const nextPrefs: PupilAccessibilityPrefs = {
      ...accessibilityPrefs,
      [key]: !accessibilityPrefs[key],
    };
    dataService.updateStudentProfile(liveStudent.code, {
      ...(liveStudent.profile ?? {}),
      accessibility: nextPrefs,
    });
  };

  const classroomFocusLight = db.settings.schedule.classroomFocusLight ?? 'green';
  const pushedFocusSignal = db.settings.schedule.pushedFocusSignal ?? null;
  const activePushedFocusSignal =
    pushedFocusSignal &&
    (!pushedFocusSignal.className || pushedFocusSignal.className === liveStudent.className)
      ? pushedFocusSignal
      : null;
  const teacherProfile = useMemo(
    () => sanitiseTeacherProfile(db.settings.teacherProfile),
    [db.settings.teacherProfile]
  );
  const teacherName = teacherProfile.displayName;
  const controls = useMemo(
    () => dataService.getEffectiveControlsForClass(liveStudent.className),
    [db.settings.schedule.teacherControls, liveStudent.className]
  );

  const yearTheme = useMemo(() => getYearTheme(liveStudent.yearGroup), [liveStudent.yearGroup]);
  const pupilGamification = useMemo(
    () => dataService.getPupilGamification(liveStudent.code),
    [db.settings.schedule.pupilGamification, liveStudent.code]
  );

  const equippedProfileEffects = useMemo(
    () => resolveEquippedProfileEffects(pupilGamification, liveStudent.profile),
    [pupilGamification, liveStudent.profile]
  );

  const unseenProfilePerks = useMemo(
    () => getUnseenProfileUnlocks(pupilGamification, liveStudent.profile),
    [pupilGamification, liveStudent.profile]
  );

  const handleMarkFeatureSeen = (perkId: string) => {
    const existing = liveStudent.profile ?? {};
    const seen = Array.from(new Set([...(existing.seenUnlockIds ?? []), perkId]));
    dataService.updateStudentProfile(liveStudent.code, {
      ...existing,
      seenUnlockIds: seen,
    });
  };

  const handleEquipUnlockedFeature = (perk: ProfilePerkDefinition) => {
    const existing = liveStudent.profile ?? {};
    const seen = Array.from(new Set([...(existing.seenUnlockIds ?? []), perk.id]));
    const patch =
      perk.category === 'theme'
        ? { profileThemeId: perk.id }
        : perk.category === 'text'
          ? { textEffectId: perk.id }
          : { buttonEffectId: perk.id };
    dataService.updateStudentProfile(liveStudent.code, {
      ...existing,
      ...patch,
      seenUnlockIds: seen,
    });
  };

  useLockBodyScroll(Boolean(openHelpModal));

  const studentNotifications = useMemo(
    () => getStudentScopedNotifications(db.settings.schedule.notifications, liveStudent),
    [db.settings.schedule.notifications, liveStudent]
  );

  const unreadNotificationCount = useMemo(
    () => studentNotifications.filter((n) => !n.readByIds.includes(liveStudent.code)).length,
    [studentNotifications, liveStudent.code]
  );

  const unreadTeacherRepliesCount = useMemo(
    () =>
      (db.settings.schedule.directMessages ?? []).filter(
        (m) => m.studentCode === liveStudent.code && m.sender === 'teacher' && !m.readByStudent
      ).length,
    [db.settings.schedule.directMessages, liveStudent.code]
  );

  // Keep selectedTerm restricted to current term or an earlier Past Learning term (when teacher allows it)
  useEffect(() => {
    const allowedTerms: TermId[] = controls.allowPastLearning
      ? [termContext.currentTerm, ...termContext.pastTerms]
      : [termContext.currentTerm];
    if (!allowedTerms.includes(selectedTerm)) {
      setSelectedTerm(termContext.currentTerm);
      setShowPastLearning(false);
    }
  }, [termContext.currentTerm, termContext.pastTerms, selectedTerm, controls.allowPastLearning]);

  const isViewingPastTerm = selectedTerm !== termContext.currentTerm;
  const availableTerms: TermId[] = useMemo(
    () =>
      controls.allowPastLearning
        ? [termContext.currentTerm, ...termContext.pastTerms]
        : [termContext.currentTerm],
    [termContext.currentTerm, termContext.pastTerms, controls.allowPastLearning]
  );

  const [savedRagPulse, setSavedRagPulse] = useState<{
    objectiveId: string;
    rating: RagRating;
    seq: number;
  } | null>(null);
  const savedRagTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (savedRagTimerRef.current !== null) {
        window.clearTimeout(savedRagTimerRef.current);
      }
    };
  }, []);
  const [reflectionSaved, setReflectionSaved] = useState(false);
  const [wordSearch, setWordSearch] = useState('');
  const [wordTabMode, setWordTabMode] = useState<WordTabMode>('magic');
  const [flashcardMode, setFlashcardMode] = useState(false);
  const [flippedTerms, setFlippedTerms] = useState<Record<string, boolean>>({});
  const [expandedLessons, setExpandedLessons] = useState<Record<string, boolean>>({});
  const [journeyUnitId, setJourneyUnitId] = useState<string>('');
  const [wordWallUnitId, setWordWallUnitId] = useState<string>('');

  // Only expose units for the current term and earlier Past Learning terms (never future terms)
  const yearGroupUnits = useMemo(
    () =>
      db.units
        .filter(
          (u) =>
            !u.isArchived &&
            u.yearGroup === liveStudent.yearGroup &&
            availableTerms.includes(u.term as TermId)
        )
        .sort((a, b) => (a.unitNumber ?? 0) - (b.unitNumber ?? 0)),
    [db.units, liveStudent.yearGroup, availableTerms]
  );

  const termScopedUnits = useMemo(
    () => yearGroupUnits.filter((u) => u.term === selectedTerm),
    [yearGroupUnits, selectedTerm]
  );

  const pupilYearToolCount = useMemo(
    () => KS2_TOOL_GUIDES.filter((t) => t.yearGroups.includes(liveStudent.yearGroup)).length,
    [liveStudent.yearGroup]
  );

  // Resolve weekly schedule using live date/time + academic calendar + teacher's custom lesson order
  const termUnitIds = useMemo(
    () => yearGroupUnits.filter((u) => u.term === selectedTerm).map((u) => u.id),
    [yearGroupUnits, selectedTerm]
  );

  const resolvedSlots = useMemo(
    () =>
      resolveTermSchedule({
        yearGroup: liveStudent.yearGroup,
        term: selectedTerm,
        lessons: db.lessons,
        unitIdsForTerm: termUnitIds,
        schedule: db.settings.schedule,
        now: liveNow,
      }),
    [liveStudent.yearGroup, selectedTerm, db.lessons, termUnitIds, db.settings.schedule, liveNow]
  );

  const unlockedSlots = useMemo(
    () => resolvedSlots.filter((s) => (s.status === 'current' || s.status === 'unlocked') && s.lesson),
    [resolvedSlots]
  );

  const currentSlot = useMemo(
    () => resolvedSlots.find((s) => s.status === 'current' && s.lesson) ?? unlockedSlots[unlockedSlots.length - 1] ?? null,
    [resolvedSlots, unlockedSlots]
  );

  // Keep selectedWeekId synced to an unlocked week whenever term switches or on initial load
  useEffect(() => {
    const validCurrent = resolvedSlots.find(
      (s) => s.week.id === selectedWeekId && (s.status === 'current' || s.status === 'unlocked') && s.lesson
    );
    if (!validCurrent) {
      if (currentSlot) {
        setSelectedWeekId(currentSlot.week.id);
      } else {
        setSelectedWeekId('');
      }
    }
  }, [resolvedSlots, selectedWeekId, currentSlot]);

  const forcedLesson = useMemo(
    () => dataService.getForcedLessonForStudent(liveStudent),
    [
      db.settings.schedule.forcedLessonsByClass,
      db.settings.schedule.forcedLessonsByYear,
      liveStudent,
    ]
  );

  const forcedLessonObj = useMemo(
    () => (forcedLesson ? db.lessons.find((l) => l.id === forcedLesson.lessonId) ?? null : null),
    [forcedLesson, db.lessons]
  );

  const activeSlot = useMemo(
    () =>
      resolvedSlots.find(
        (s) => s.week.id === selectedWeekId && (s.status === 'current' || s.status === 'unlocked')
      ) ?? currentSlot,
    [resolvedSlots, selectedWeekId, currentSlot]
  );

  const activeLesson = forcedLessonObj ?? activeSlot?.lesson ?? null;
  const activeUnit = useMemo(() => {
    if (activeLesson) {
      const found = db.units.find((u) => u.id === activeLesson.unitId);
      if (found) return found;
    }
    return termScopedUnits[0] ?? yearGroupUnits[0] ?? db.units[0];
  }, [activeLesson, db.units, termScopedUnits, yearGroupUnits]);

  useEffect(() => {
    if (activeUnit && (!journeyUnitId || !yearGroupUnits.some((u) => u.id === journeyUnitId))) {
      setJourneyUnitId(activeUnit.id);
    }
    if (activeUnit && (!wordWallUnitId || !yearGroupUnits.some((u) => u.id === wordWallUnitId))) {
      setWordWallUnitId(activeUnit.id);
    }
  }, [activeUnit, journeyUnitId, wordWallUnitId, yearGroupUnits]);

  const displayedJourneyUnit = useMemo(
    () => yearGroupUnits.find((u) => u.id === journeyUnitId) ?? activeUnit,
    [yearGroupUnits, journeyUnitId, activeUnit]
  );

  const displayedWordWallUnit = useMemo(
    () => yearGroupUnits.find((u) => u.id === wordWallUnitId) ?? activeUnit,
    [yearGroupUnits, wordWallUnitId, activeUnit]
  );

  const unitLessons = useMemo(() => {
    if (!activeUnit) return [];
    return db.lessons
      .filter((l) => l.unitId === activeUnit.id)
      .sort((a, b) => a.lessonNumber - b.lessonNumber);
  }, [db.lessons, activeUnit]);

  const journeyLessons = useMemo(() => {
    if (!displayedJourneyUnit) return [];
    return db.lessons
      .filter((l) => l.unitId === displayedJourneyUnit.id)
      .sort((a, b) => a.lessonNumber - b.lessonNumber);
  }, [db.lessons, displayedJourneyUnit]);

  // Assigned Teaching Aids from teacher for this pupil or their class
  const assignedAidsForLesson = useMemo(() => {
    if (!activeLesson) return [];
    return db.assignedAids.filter(
      (aid) =>
        aid.lessonId === activeLesson.id &&
        ((aid.targetType === 'pupil' && aid.targetId === liveStudent.code) ||
          (aid.targetType === 'class' && aid.targetId === liveStudent.className))
    );
  }, [db.assignedAids, activeLesson, liveStudent.code, liveStudent.className]);

  const pupilBadges = useMemo(() => {
    const verifiedGreens = db.assessments.filter(
      (a) => a.studentCode === liveStudent.code && a.verifiedGreen && !a.absent
    ).length;
    const exceedingDiamonds = db.gameScores.filter(
      (s) => s.studentCode === liveStudent.code && s.exceedingComplete
    ).length;
    return { verifiedGreens, exceedingDiamonds };
  }, [db.assessments, db.gameScores, liveStudent.code]);

  const awardsProfile = useMemo(
    () => computePupilAwardsProfile(db, liveStudent),
    [db, liveStudent]
  );

  const activeLessonAssessments = useMemo(() => {
    if (!activeLesson) return [];
    return db.assessments.filter(
      (a) => a.studentCode === liveStudent.code && a.lessonId === activeLesson.id
    );
  }, [db.assessments, liveStudent.code, activeLesson]);

  const activeLessonScore = useMemo(() => {
    if (!activeLesson) return undefined;
    return db.gameScores.find(
      (s) => s.studentCode === liveStudent.code && s.lessonId === activeLesson.id
    );
  }, [db.gameScores, liveStudent.code, activeLesson]);

  const existingReflection = activeLessonAssessments.find((a) => a.reflection)?.reflection ?? '';
  const [reflectionDraft, setReflectionDraft] = useState(existingReflection);

  useEffect(() => {
    setReflectionDraft(existingReflection);
  }, [activeLesson?.id, existingReflection]);

  const ratedObjectivesCount = activeLesson
    ? activeLesson.objectives.filter((obj) =>
        activeLessonAssessments.some((a) => a.objectiveId === obj.id && !a.absent)
      ).length
    : 0;
  const totalObjectivesCount = activeLesson?.objectives.length ?? 0;
  const miniGameUnlocked = totalObjectivesCount > 0 && ratedObjectivesCount >= totalObjectivesCount;

  const triggerSavedRagCelebration = (objectiveId: string, rating: RagRating) => {
    if (savedRagTimerRef.current !== null) {
      window.clearTimeout(savedRagTimerRef.current);
    }
    let nextSeq = 1;
    setSavedRagPulse((prev) => {
      nextSeq = (prev?.seq ?? 0) + 1;
      return { objectiveId, rating, seq: nextSeq };
    });
    savedRagTimerRef.current = window.setTimeout(() => {
      setSavedRagPulse((prev) => (prev && prev.seq === nextSeq ? null : prev));
      savedRagTimerRef.current = null;
    }, 2200);
  };

  const handleRateObjective = (objectiveId: string, rating: RagRating) => {
    if (!activeUnit || !activeLesson) return;
    dataService.saveObjectiveRating({
      studentCode: liveStudent.code,
      className: liveStudent.className,
      unitId: activeUnit.id,
      lessonId: activeLesson.id,
      objectiveId,
      rating,
    });
    triggerSavedRagCelebration(objectiveId, rating);
  };

  const handleToggleSilentHand = (objectiveId: string, currentlyRaised: boolean) => {
    dataService.toggleSilentHand(liveStudent.code, objectiveId, !currentlyRaised);
  };

  const handleSaveReflection = () => {
    if (!activeUnit || !activeLesson || activeLesson.objectives.length === 0) return;
    dataService.saveLessonReflection({
      studentCode: liveStudent.code,
      className: liveStudent.className,
      unitId: activeUnit.id,
      lessonId: activeLesson.id,
      firstObjectiveId: activeLesson.objectives[0].id,
      reflection: reflectionDraft.trim(),
    });
    setReflectionSaved(true);
    window.setTimeout(() => setReflectionSaved(false), 1800);
  };

  const handleLevelUpObjective = (unitId: string, lessonId: string, objectiveId: string) => {
    dataService.saveObjectiveRating({
      studentCode: liveStudent.code,
      className: liveStudent.className,
      unitId,
      lessonId,
      objectiveId,
      rating: 'green',
    });
    triggerSavedRagCelebration(objectiveId, 'green');
  };

  const handleOpenAssignedAid = (assigned: AssignedAid) => {
    if (assigned.aidId.endsWith('-presentation-aid')) {
      dataService.markAssignedAidOpened(assigned.id, liveStudent.code);
      if (activeLesson) {
        dataService.markLessonStepCompleted(liveStudent.code, activeLesson.id, 'slidesViewed');
      }
      setLessonSubTab('presentation');
      return;
    }
    const lesson = db.lessons.find((l) => l.id === assigned.lessonId);
    const card =
      lesson?.teachingAids?.assignableCards.find((c) => c.id === assigned.aidId) ?? null;
    setOpenHelpModal({ assigned, card });
  };

  const activeLessonUnlock = useMemo(
    () => dataService.getLessonUnlockStatus(liveStudent.code, activeLesson?.id ?? null),
    [liveStudent.code, activeLesson?.id, db]
  );

  const activeUnitLessons = useMemo(() => {
    if (!activeUnit) return [];
    return db.lessons
      .filter((l) => l.unitId === activeUnit.id)
      .sort((a, b) => a.lessonNumber - b.lessonNumber);
  }, [db.lessons, activeUnit]);

  const gameWindowQuestions = useMemo(
    () => buildCurriculumQuestionsForLesson(activeLesson, activeUnit, activeUnitLessons),
    [activeLesson, activeUnit, activeUnitLessons]
  );

  const totalGameHighScores =
    pupilGamification.gameHighScores.treasureHunt +
    pupilGamification.gameHighScores.skyDash +
    pupilGamification.gameHighScores.bugBuster +
    pupilGamification.gameHighScores.vaultHeist +
    (pupilGamification.gameHighScores.packetPost ?? 0) +
    (pupilGamification.gameHighScores.mazeRunner ?? 0) +
    (pupilGamification.gameHighScores.phishGuard ?? 0) +
    (pupilGamification.gameHighScores.binaryBlitz ?? 0);

  const preferredGameTier =
    controls.lockedAbilityTier !== 'auto'
      ? controls.lockedAbilityTier
      : pupilGamification.abilityTier ?? 'core';

  const handleGoToLessonStep = (step: 'guide' | 'goals' | 'checkin') => {
    setActiveTab('pack');
    if (step === 'guide') {
      setLessonSubTab('learn');
    } else {
      setLessonSubTab('checkin');
    }
  };

  const wordWallUnitLessons = useMemo(() => {
    if (!displayedWordWallUnit) return [];
    return db.lessons
      .filter((l) => l.unitId === displayedWordWallUnit.id)
      .sort((a, b) => a.lessonNumber - b.lessonNumber);
  }, [db.lessons, displayedWordWallUnit]);

  const filteredWordWall = useMemo(() => {
    if (!displayedWordWallUnit) return [];
    const q = wordSearch.trim().toLowerCase();
    if (!q) return displayedWordWallUnit.wordWall;
    return displayedWordWallUnit.wordWall.filter(
      (item) => item.term.toLowerCase().includes(q) || item.definition.toLowerCase().includes(q)
    );
  }, [displayedWordWallUnit, wordSearch]);

  const [lessonAudioPlaying, setLessonAudioPlaying] = useState(false);
  const [lessonAudioRate, setLessonAudioRate] = useState<0.85 | 1>(1);
  const [missionDrawer, setMissionDrawer] = useState<'starter' | 'bugs' | 'weeks' | null>(null);

  const stopLessonAudio = () => {
    stopSpeech();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setLessonAudioPlaying(false);
  };

  useEffect(() => {
    setLessonAudioPlaying(false);
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [activeLesson?.id]);

  // Global Escape key closes Accessibility menu, Assigned Aid modal, or open Mission drawers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showAccessibilityMenu) setShowAccessibilityMenu(false);
      if (openHelpModal) setOpenHelpModal(null);
      if (missionDrawer) setMissionDrawer(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAccessibilityMenu, openHelpModal, missionDrawer]);

  const handleToggleLessonAudio = () => {
    if (lessonAudioPlaying) {
      stopLessonAudio();
      return;
    }
    if (!activeLesson || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const pack = activeLesson.homePack;
    const stepsText = (pack?.stepByStep ?? []).slice(0, 4).join('. ');
    const vocabText = (activeUnit?.wordWall ?? [])
      .slice(0, 3)
      .map((w) => {
        const ar = accessibilityPrefs.arabicGlossary ? lookupArabicComputingTerm(w.term) : null;
        return `${w.term}: ${w.definition}${ar ? `. In Arabic: ${ar.arabic}` : ''}`;
      })
      .join('. ');
    const fullNarration = [
      `Lesson ${activeLesson.lessonNumber}: ${activeLesson.title}.`,
      pack?.bigIdea ? `Big Idea: ${pack.bigIdea}.` : activeLesson.learningObjective,
      stepsText ? `Step-by-step guide: ${stepsText}.` : '',
      vocabText ? `Key Computing vocabulary: ${vocabText}.` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const utterance = new SpeechSynthesisUtterance(fullNarration);
    utterance.lang = 'en-GB';
    utterance.rate = lessonAudioRate;
    utterance.onend = () => setLessonAudioPlaying(false);
    utterance.onerror = () => setLessonAudioPlaying(false);
    setLessonAudioPlaying(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleFinishAndLock = () => {
    stopLessonAudio();
    onLockLogout('Session locked safely. Well done for working on your Computing pack today!');
  };

  const isLearnHub =
    activeTab === 'pack' ||
    activeTab === 'journey' ||
    activeTab === 'wordwall' ||
    activeTab === 'scratch';
  const isRewardsHub =
    activeTab === 'aviary' ||
    activeTab === 'trophies' ||
    activeTab === 'profile';

  const openSecondaryTab = (tabId: PupilTab) => {
    if (tabId === 'scratch' && activeUnit) {
      setToolsSubTab(isScratchUnit(activeUnit) ? 'scratch' : 'ks2-tools');
    }
    setActiveTab(tabId);
    setShowAccessibilityMenu(false);
  };

  const todayIso = new Date().toISOString().slice(0, 10);
  const starterRec = db.settings.schedule.starterStreaksByStudent?.[liveStudent.code];
  const starterDoneToday = starterRec?.lastDate === todayIso;
  const starterStreak = starterRec?.streak ?? 0;
  const openBugCount = useMemo(
    () =>
      (db.settings.schedule.bugJournalEntries ?? []).filter(
        (b) => b.studentCode === liveStudent.code && !b.fixedAt
      ).length,
    [db.settings.schedule.bugJournalEntries, liveStudent.code]
  );

  const gamesLocked =
    controls.allowGames &&
    controls.requireLessonBeforeGames &&
    !activeLessonUnlock.unlocked;

  const primaryHubs = [
    {
      id: 'learn' as const,
      label: 'Learn',
      icon: BookOpen,
      active: isLearnHub,
      activeClass: 'border-[#2554D4] bg-[#2554D4] text-white shadow-sm',
      idleClass: 'border-[#2554D4]/25 bg-white text-[#111827] hover:bg-blue-50',
      onClick: () => {
        setActiveTab('pack');
        setShowAccessibilityMenu(false);
      },
    },
    {
      id: 'play' as const,
      label: !controls.allowGames ? 'Paused' : 'Play',
      icon: Gamepad2,
      active: activeTab === 'games',
      activeClass: 'border-[#0F8B6D] bg-[#0F8B6D] text-white shadow-sm',
      idleClass: 'border-[#0F8B6D]/30 bg-white text-[#111827] hover:bg-emerald-50',
      onClick: () => {
        setActiveTab('games');
        setShowAccessibilityMenu(false);
      },
    },
    {
      id: 'create' as const,
      label: 'Create',
      icon: Palette,
      active: activeTab === 'studio',
      activeClass: 'border-[#8A1538] bg-[#8A1538] text-white shadow-sm',
      idleClass: 'border-[#8A1538]/30 bg-white text-[#111827] hover:bg-rose-50',
      onClick: () => {
        setActiveTab('studio');
        setShowAccessibilityMenu(false);
      },
    },
    {
      id: 'rewards' as const,
      label: 'Rewards',
      icon: Award,
      active: isRewardsHub,
      activeClass: 'border-[#D98A16] bg-[#D98A16] text-white shadow-sm',
      idleClass: 'border-[#D98A16]/35 bg-white text-[#111827] hover:bg-amber-50',
      onClick: () => {
        setActiveTab('aviary');
        setShowAccessibilityMenu(false);
      },
    },
  ] as const;

  const activeAccessibilityCount =
    (accessibilityPrefs.readingFriendly ? 1 : 0) +
    (accessibilityPrefs.highContrast ? 1 : 0) +
    (accessibilityPrefs.reducedMotion ? 1 : 0) +
    (accessibilityPrefs.arabicGlossary ? 1 : 0);

  return (
    <div
      data-year-theme={yearTheme.dataAttr}
      data-reading-friendly={accessibilityPrefs.readingFriendly ? 'true' : undefined}
      data-high-contrast={accessibilityPrefs.highContrast ? 'true' : undefined}
      data-reduced-motion={accessibilityPrefs.reducedMotion ? 'true' : undefined}
      data-arabic-glossary={accessibilityPrefs.arabicGlossary ? 'true' : undefined}
      className="min-h-screen atelier-canvas flex flex-col text-[#111827]"
    >
      {/* Clean 4-Hub Kid-First Header (Zero Hidden More Dropdown) */}
      <header className="studio-header no-print">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-2 px-3 sm:px-5">
          <SchoolBrandMark compact showTagline={false} subtitle="NIS West Bay" />

          <nav
            aria-label="Primary pupil navigation"
            className="hidden lg:flex items-center gap-1.5"
          >
            {primaryHubs.map((hub) => {
              const Icon = hub.icon;
              return (
                <button
                  key={hub.id}
                  type="button"
                  onClick={hub.onClick}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-xl border-2 px-4 text-xs font-extrabold transition-all whitespace-nowrap shrink-0 ${
                    hub.active ? hub.activeClass : hub.idleClass
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{hub.label}</span>
                  {hub.id === 'play' && gamesLocked && (
                    <Lock className="h-3 w-3 opacity-70 shrink-0" />
                  )}
                  {hub.id === 'rewards' && pupilGamification.eggStage === 4 && (
                    <span className="inline-flex h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Aa EAL / SEND Accessibility Toolbar */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowAccessibilityMenu((prev) => !prev)}
                aria-expanded={showAccessibilityMenu}
                aria-label="Reading and Accessibility Settings"
                title="Reading & Accessibility Settings (Aa)"
                className={`inline-flex min-h-[44px] lg:min-h-[38px] items-center gap-1 rounded-xl border-2 px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 ${
                  activeAccessibilityCount > 0 || showAccessibilityMenu
                    ? 'border-[#2554D4] bg-blue-50 text-[#1E3A8A]'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-[#2554D4]'
                }`}
              >
                <span>Aa</span>
                {activeAccessibilityCount > 0 && (
                  <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#2554D4] px-1 font-mono text-[10px] text-white">
                    {activeAccessibilityCount}
                  </span>
                )}
              </button>

              {showAccessibilityMenu && (
                <div
                  className="absolute right-0 top-12 z-50 w-64 rounded-2xl border-2 border-[#2554D4] bg-white p-3.5 shadow-xl space-y-2.5"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Accessibility preferences"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-extrabold text-[#111827]">
                      Accessibility Toolbar (Aa)
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAccessibilityMenu(false)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                      aria-label="Close accessibility menu"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {(
                    [
                      {
                        key: 'readingFriendly' as const,
                        label: 'Reading-Friendly Spacing',
                        desc: 'Wider letter & line spacing',
                      },
                      {
                        key: 'highContrast' as const,
                        label: 'High-Contrast Mode',
                        desc: 'Crisp black ink & strong borders',
                      },
                      {
                        key: 'reducedMotion' as const,
                        label: 'Calm / Reduced Motion',
                        desc: 'Turns off fast animations',
                      },
                      {
                        key: 'arabicGlossary' as const,
                        label: 'Arabic Word Wall Support',
                        desc: 'Shows العربية terms & hints',
                      },
                    ] as const
                  ).map((opt) => {
                    const enabled = accessibilityPrefs[opt.key];
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => toggleAccessibilityPref(opt.key)}
                        className={`flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                          enabled
                            ? 'border-[#0F8B6D] bg-emerald-50 text-emerald-950'
                            : 'border-slate-200 bg-[#F7F6F2] text-slate-800 hover:bg-slate-100'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold leading-tight">{opt.label}</div>
                          <div className="text-[10px] text-slate-500">{opt.desc}</div>
                        </div>
                        <span
                          className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-extrabold shrink-0 ${
                            enabled ? 'bg-[#0F8B6D] text-white' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {enabled ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {isTeacherPreview && onReturnToTeacher && (
              <button
                type="button"
                onClick={() => {
                  stopLessonAudio();
                  onReturnToTeacher();
                }}
                className="studio-btn-secondary min-h-[44px] lg:min-h-[38px] text-[11px] sm:text-xs px-2.5 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Teacher</span>
                <span className="sm:hidden">Back</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleFinishAndLock}
              className="studio-btn-primary min-h-[44px] lg:min-h-[38px] text-[11px] sm:text-xs px-3 whitespace-nowrap shrink-0"
            >
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Finish &amp; Lock</span>
              <span className="sm:hidden">Lock</span>
            </button>
          </div>
        </div>
      </header>

      {/* Teacher-Pushed Classroom Focus Signal (Strictly hidden on login until teacher explicitly pushes it) */}
      {activePushedFocusSignal?.mode === 'eyes-front' && (
        <div
          role="status"
          aria-live="assertive"
          className="no-print border-b-2 border-indigo-900 bg-indigo-950 px-4 py-3 text-center text-white shadow-sm"
        >
          <p className="mx-auto flex max-w-6xl items-center justify-center gap-2 font-display text-sm sm:text-base font-extrabold tracking-wide">
            Eyes Front — Hands off keyboards &amp; listen to {teacherName}
          </p>
        </div>
      )}
      {activePushedFocusSignal?.mode === 'quiet-coding' && (
        <div
          role="status"
          className="no-print border-b-2 border-emerald-700 bg-emerald-800 px-4 py-2.5 text-center text-white shadow-sm"
        >
          <p className="mx-auto flex max-w-6xl items-center justify-center gap-2 font-display text-xs sm:text-sm font-extrabold tracking-wide">
            Quiet Coding — Work calmly on your PC and use Silent Hand if you need help
          </p>
        </div>
      )}
      {activePushedFocusSignal?.mode === 'save-logoff' && (
        <div
          role="status"
          aria-live="assertive"
          className="no-print border-b-2 border-rose-800 bg-rose-700 px-4 py-3 text-center text-white shadow-sm"
        >
          <p className="mx-auto flex max-w-6xl items-center justify-center gap-2 font-display text-sm sm:text-base font-extrabold tracking-wide">
            Save &amp; Log Off — Save your work, close apps, and tuck your chair neatly
          </p>
        </div>
      )}

      {/* Synced Classroom Focus Light Banner (only shown if teacher actively pushed Eyes on Board / Partner Voice) */}
      {!activePushedFocusSignal && classroomFocusLight === 'red' && (
        <div
          role="status"
          aria-live="assertive"
          className="no-print border-b-2 border-rose-700 bg-rose-600 px-4 py-2.5 text-center text-white shadow-sm"
        >
          <p className="mx-auto flex max-w-6xl items-center justify-center gap-2 font-display text-sm sm:text-base font-extrabold tracking-wide">
            Eyes on the Board — Listen to {teacherName}
          </p>
        </div>
      )}
      {!activePushedFocusSignal && classroomFocusLight === 'amber' && (
        <div
          role="status"
          className="no-print border-b border-amber-300 bg-amber-100 px-4 py-1.5 text-center text-amber-950"
        >
          <p className="mx-auto flex max-w-6xl items-center justify-center gap-2 text-xs font-bold">
            Partner Voice Mode — Quiet pair discussion &amp; debugging with your lab neighbour
          </p>
        </div>
      )}

      {/* Synced Live Virtual Classroom Bar (Whiteboard, Online Call, Pushed Simulators/Visual Aids & Live Assessments) */}
      <PupilVirtualClassroomBar
        student={liveStudent}
        onLaunchActivity={(activity: VirtualPushedActivity) => {
          setShowAccessibilityMenu(false);
          if (activity.kind === 'studio') {
            setActiveTab('studio');
            return;
          }
          if (activity.lessonId) {
            const matchedSlot = resolvedSlots.find(
              (s) =>
                s.lesson?.id === activity.lessonId &&
                (s.status === 'current' || s.status === 'unlocked')
            );
            if (matchedSlot) {
              setSelectedWeekId(matchedSlot.week.id);
            }
          }
          setActiveTab('pack');
          if (activity.kind === 'slides') {
            setLessonSubTab('presentation');
          } else if (activity.kind === 'checkin') {
            setLessonSubTab('checkin');
          } else {
            setLessonSubTab('learn');
          }
        }}
      />

      {/* Mobile/iPad Clean 4-Hub Navigation Bar (Matches Desktop 1-to-1, 48px Touch Targets, Zero Truncation) */}
      <nav
        aria-label="Pupil portal sections"
        className="lg:hidden border-b border-[#2554D4]/20 bg-white px-2.5 py-2 no-print"
      >
        <div className="mx-auto grid max-w-6xl grid-cols-4 gap-1.5">
          {primaryHubs.map((hub) => {
            const Icon = hub.icon;
            return (
              <button
                key={hub.id}
                type="button"
                onClick={hub.onClick}
                className={`flex min-h-[48px] w-full flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-xl border-2 px-1 text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                  hub.active ? hub.activeClass : hub.idleClass
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{hub.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Calm 4-Essential Greeting & Status Strip */}
      <div className="border-b border-[#111827]/10 bg-white/95 no-print">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs min-w-0">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-2 pr-1 transition-colors hover:text-[#2554D4]"
              title="Open and customise your Computing profile"
            >
              <ProfileAvatar
                name={greetingName}
                avatarDataUrl={liveStudent.profile?.avatarDataUrl}
                avatarPresetId={liveStudent.profile?.avatarPresetId}
                size="xs"
              />
              <span className="font-display font-bold text-[#111827]">
                Hi,{' '}
                <span className={equippedProfileEffects.textEffect.cssClass || 'text-[#2554D4]'}>
                  {greetingName}
                </span>
              </span>
            </button>
            <span className="text-[#111827]/25" aria-hidden="true">·</span>
            <span className="font-mono text-xs text-[#475467]">{liveStudent.className}</span>
            {liveStudent.profile?.houseTeam && (() => {
              const hm = getSchoolHouseMeta(liveStudent.profile.houseTeam);
              return hm ? (
                <span
                  className={`inline-flex items-center rounded-md border px-1.5 py-0.5 font-display text-[10px] font-black uppercase ${hm.badgeCls}`}
                >
                  {hm.name}
                </span>
              ) : null;
            })()}
            {(db.settings.schedule.classPointsByClass?.[liveStudent.className] ?? 0) > 0 && (
              <span className="inline-flex items-center rounded-md border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#0057E7]">
                Class {db.settings.schedule.classPointsByClass?.[liveStudent.className]}★
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('aviary')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 font-mono text-xs font-extrabold text-amber-950 hover:bg-amber-100"
              title="Your Coins & Gems — spend in Rewards & Aviary"
            >
              <Coins className="h-3.5 w-3.5 text-amber-600" />
              <span>{pupilGamification.coins}</span>
              <span className="text-amber-300">|</span>
              <Gem className="h-3.5 w-3.5 text-sky-600" />
              <span>{pupilGamification.gems}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowNotificationsModal(true)}
              className="relative inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-800 hover:border-indigo-500 hover:bg-indigo-50 whitespace-nowrap"
              title="View notices from your teacher"
            >
              <Bell className="h-3.5 w-3.5 text-indigo-700" />
              <span className="hidden sm:inline">Notices</span>
              {unreadNotificationCount > 0 && (
                <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[10px] font-extrabold text-white">
                  {unreadNotificationCount}
                </span>
              )}
            </button>

            <button
              type="button"
              disabled={!controls.allowStudentMessages}
              onClick={() => setShowTeacherMessageModal(true)}
              className={`relative inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-2.5 text-xs font-bold whitespace-nowrap ${
                controls.allowStudentMessages
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-950 hover:bg-indigo-100'
                  : 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
              }`}
              title={
                controls.allowStudentMessages
                  ? 'Send a private Computing message to your teacher'
                  : 'Your teacher has paused messages for now'
              }
            >
              {controls.allowStudentMessages ? (
                <MessageSquare className="h-3.5 w-3.5 text-indigo-700" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-slate-400" />
              )}
              <span className="hidden sm:inline">Message</span>
              {controls.allowStudentMessages && unreadTeacherRepliesCount > 0 && (
                <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-indigo-800 px-1 font-mono text-[10px] font-extrabold text-white">
                  {unreadTeacherRepliesCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('help')}
              className={`inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-2.5 text-xs font-bold whitespace-nowrap ${
                activeTab === 'help'
                  ? 'border-[#2554D4] bg-[#2554D4] text-white'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-950 hover:bg-emerald-100'
              }`}
              title="Open the Student Help Centre"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Help</span>
            </button>

            <div className="shrink-0">
              <AutoLockCountdown
                onExpire={() =>
                  onLockLogout(
                    'Your session locked automatically after 10 minutes of inactivity to protect your work.'
                  )
                }
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-3 sm:px-6 pt-3 pb-6">
        {/* Contextual Sub-Navigation Pill Strip inside Learn or Rewards (Zero Hidden Menus!) */}
        {isLearnHub && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-2.5 py-1.5 shadow-2xs no-print">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'pack' as const, label: 'My Lesson', icon: BookOpen },
                  { id: 'journey' as const, label: 'Unit Journey', icon: Compass },
                  { id: 'wordwall' as const, label: 'Word Wall', icon: Sparkles },
                  { id: 'scratch' as const, label: `${liveStudent.yearGroup} Tools`, icon: Layers },
                ] as const
              ).map((sub) => {
                const Icon = sub.icon;
                const active = activeTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => openSecondaryTab(sub.id)}
                    className={`inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition-colors ${
                      active
                        ? 'bg-[#2554D4] text-white shadow-2xs'
                        : 'text-slate-700 hover:bg-[#EEF3FF] hover:text-[#1A3DA0]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{sub.label}</span>
                  </button>
                );
              })}
            </div>
            <span className="hidden md:inline-flex items-center gap-1.5 px-2 font-mono text-[11px] font-bold text-slate-500">
              <HouseStyleIcon id="verified-green" className="h-3.5 w-3.5" />
              {pupilBadges.verifiedGreens} Verified Green{pupilBadges.verifiedGreens === 1 ? '' : 's'}
            </span>
          </div>
        )}

        {isRewardsHub && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-2.5 py-1.5 shadow-2xs no-print">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'aviary' as const, label: 'Qatar Aviary & Shop', icon: Award },
                  { id: 'trophies' as const, label: 'Trophies & Certs', icon: Trophy },
                  { id: 'profile' as const, label: 'My Profile & Styles', icon: Star },
                ] as const
              ).map((sub) => {
                const Icon = sub.icon;
                const active = activeTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => openSecondaryTab(sub.id)}
                    className={`inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition-colors ${
                      active
                        ? 'bg-[#D98A16] text-white shadow-2xs'
                        : 'text-slate-700 hover:bg-[#FFF8EB] hover:text-[#9A5D0A]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{sub.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 px-1 font-mono text-[11px] font-extrabold text-slate-700">
              <span className="rounded-lg bg-[#EEF3FF] px-2 py-0.5 text-[#1A3DA0]">
                {awardsProfile.xp} Score
              </span>
              <span className="rounded-lg bg-[#FFF8EB] px-2 py-0.5 text-[#9A5D0A]">
                Lv {awardsProfile.rank.level} · {awardsProfile.unlockedBadgeCount}★
              </span>
              <span className="rounded-lg bg-[#ECFBF6] px-2 py-0.5 text-[#0B6650]">
                Games: {totalGameHighScores}
              </span>
            </div>
          </div>
        )}

        {/* Live Anonymous Class Exit Ticket Poll (only shown while teacher opens a poll for this class) */}
        {db.settings.schedule.activeExitPoll &&
          db.settings.schedule.activeExitPoll.isOpen &&
          db.settings.schedule.activeExitPoll.className === liveStudent.className && (
            <section className="mb-4 rounded-2xl border-2 border-indigo-700 bg-indigo-50/70 p-4 shadow-xs no-print space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-800">
                    Quick Class Exit Ticket · Anonymous
                  </p>
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-950">
                    {db.settings.schedule.activeExitPoll.question}
                  </h2>
                </div>
                {db.settings.schedule.activeExitPoll.studentVotes[liveStudent.code] !== undefined && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-extrabold text-white">
                    <Check className="h-3.5 w-3.5" />
                    Answer Sent!
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {db.settings.schedule.activeExitPoll.options.map((opt, idx) => {
                  const chosen =
                    db.settings.schedule.activeExitPoll?.studentVotes[liveStudent.code] === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => dataService.voteExitPoll(liveStudent.code, idx)}
                      className={`min-h-[44px] text-left rounded-xl border-2 px-4 py-2 text-xs sm:text-sm font-bold transition-all ${
                        chosen
                          ? 'border-indigo-800 bg-indigo-800 text-white shadow-xs'
                          : 'border-slate-300 bg-white text-slate-900 hover:border-indigo-500 hover:bg-indigo-50'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

        <ErrorBoundary resetKey={activeTab} inline sectionLabel="Pupil Computing Portal">
        <Suspense
          fallback={
            <div className="studio-card p-8 text-center text-sm font-semibold text-slate-500">
              Loading your Computing studio…
            </div>
          }
        >
        <StageReveal stageKey={activeTab}>
        {/* ======================== TAB A: WEEKLY LEARNING PACK (LESSON FIRST — ZERO DISTRACTION!) ======================== */}
        {activeTab === 'pack' && (
          <div className="space-y-5">
            {/* Teacher Forced Focus Lesson Banner */}
            {forcedLesson && forcedLessonObj && (
              <section className="house-card-blue bg-blue-50/80 px-4 py-3.5 sm:px-5 no-print">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#2554D4] text-white">
                      <Pin className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#2554D4]">
                        Teacher’s Focus Lesson · Open Now
                      </p>
                      <h2 className="font-display text-sm sm:text-base font-extrabold text-[#111827]">
                        Lesson {forcedLessonObj.lessonNumber}: {forcedLessonObj.title}
                      </h2>
                      {forcedLesson.teacherNote && (
                        <p className="mt-0.5 text-xs font-semibold text-[#1E3A8A]">
                          Note from your teacher: “{forcedLesson.teacherNote}”
                        </p>
                      )}
                    </div>
                  </div>
                  {forcedLesson.lockedToLesson && (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-[#2554D4]/30 bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#1E3A8A]">
                      <Lock className="h-3 w-3" />
                      Focused on this lesson
                    </span>
                  )}
                </div>
              </section>
            )}

            {/* Empty state if Term 3 hasn't unlocked yet */}
            {!activeLesson || !activeUnit ? (
              <section className="studio-card p-8 text-center space-y-3">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                  <Lock className="h-5 w-5" />
                </div>
                <h1 className="font-display text-lg font-bold text-slate-900">
                  {selectedTerm} Lessons Unlock Automatically on Schedule
                </h1>
                <p className="mx-auto max-w-md text-sm text-slate-600">
                  {selectedTerm === 'Term 3'
                    ? 'Term 3 (Units 5 & 6) begins on Sunday 4 April 2027. Switch to Term 1 or Term 2 to revise your unlocked lessons!'
                    : selectedTerm === 'Term 2'
                      ? 'Term 2 (Units 3 & 4) begins on Sunday 4 January 2027. Switch to Term 1 to revise your unlocked lessons!'
                      : 'Your teacher has not unlocked a lesson for this term yet.'}
                </p>
                {selectedTerm === 'Term 3' && (
                  <button
                    type="button"
                    onClick={() => setSelectedTerm('Term 2')}
                    className="studio-btn-primary text-xs min-h-[44px]"
                  >
                    Return to Term 2 Lessons
                  </button>
                )}
                {selectedTerm === 'Term 2' && (
                  <button
                    type="button"
                    onClick={() => setSelectedTerm('Term 1')}
                    className="studio-btn-primary text-xs min-h-[44px]"
                  >
                    Open Term 1 Lessons
                  </button>
                )}
              </section>
            ) : (
              <>
                {/* Compact Unified Mission & Lesson Hero Card (Title + Steps + Audio + Starters above the fold) */}
                <section className="studio-card lesson-frame-ink overflow-hidden">
                  <div className="grid h-1.5 w-full grid-cols-4" aria-hidden="true">
                    <div className="bg-[#2554D4]" />
                    <div className="bg-[#E04E32]" />
                    <div className="bg-[#0F8B6D]" />
                    <div className="bg-[#D98A16]" />
                  </div>
                  <div className="p-4 sm:p-5 space-y-3">
                    {/* Row 1: Meta + Switch Week + Compact 3-Step Pills */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-600 min-w-0">
                        <span className="rounded-md bg-[#EEF3FF] px-2 py-0.5 font-extrabold text-[#1A3DA0]">
                          {activeSlot?.week.label ?? activeUnit.term} · Lesson {activeLesson.lessonNumber}
                        </span>
                        <span className="truncate font-bold text-slate-700">
                          {activeUnit.title}
                        </span>
                        {!forcedLesson?.lockedToLesson && (
                          <button
                            type="button"
                            onClick={() =>
                              setMissionDrawer((prev) => (prev === 'weeks' ? null : 'weeks'))
                            }
                            className={`no-print inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                              missionDrawer === 'weeks'
                                ? 'border-[#2554D4] bg-[#2554D4] text-white'
                                : 'border-slate-300 bg-white text-slate-700 hover:border-[#2554D4] hover:text-[#2554D4]'
                            }`}
                          >
                            <Calendar className="h-3.5 w-3.5" />
                            <span>Switch Week</span>
                            {missionDrawer === 'weeks' ? (
                              <ChevronUp className="h-3 w-3" />
                            ) : (
                              <ChevronDown className="h-3 w-3" />
                            )}
                          </button>
                        )}
                      </div>

                      {/* Compact Clickable 3-Step Mission Progress */}
                      <div className="no-print flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: 'guide' as const, label: '1. Guide', done: activeLessonUnlock.guideStudied },
                            { id: 'goals' as const, label: '2. Goals', done: activeLessonUnlock.objectivesRated },
                            { id: 'checkin' as const, label: '3. Quiz', done: activeLessonUnlock.checkInDone },
                          ] as const
                        ).map((step) => (
                          <button
                            key={step.id}
                            type="button"
                            onClick={() => handleGoToLessonStep(step.id)}
                            className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-extrabold transition-colors ${
                              step.done
                                ? 'border-[#0F8B6D] bg-[#0F8B6D] text-white'
                                : 'border-[#D98A16] bg-amber-50 text-[#92400E] hover:bg-amber-100'
                            }`}
                          >
                            {step.done ? (
                              <Check className="h-3 w-3 stroke-[3]" />
                            ) : (
                              <span className="h-1.5 w-1.5 rounded-full bg-[#D98A16]" />
                            )}
                            <span>{step.label}</span>
                          </button>
                        ))}
                        {controls.allowGames &&
                          (!controls.requireLessonBeforeGames || activeLessonUnlock.unlocked) && (
                            <button
                              type="button"
                              onClick={() => setActiveTab('games')}
                              className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#0F8B6D] px-2.5 py-0.5 text-[11px] font-extrabold text-white hover:bg-[#0B6650] ${equippedProfileEffects.buttonEffect.cssClass}`}
                            >
                              <Gamepad2 className="h-3.5 w-3.5" />
                              <span>Game Hub</span>
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                      </div>
                    </div>

                    {/* Row 2: Lesson Title + Objective + Quick Action Chips */}
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 leading-tight">
                          {activeLesson.title}
                        </h1>
                        <p className="text-sm leading-snug text-slate-600">
                          <span className="font-bold text-slate-900">Goal: </span>
                          {activeLesson.learningObjective}
                        </p>
                      </div>

                      <div className="no-print flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={handleToggleLessonAudio}
                          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                            lessonAudioPlaying
                              ? 'border-[#2554D4] bg-[#2554D4] text-white'
                              : 'border-slate-300 bg-slate-50 text-slate-800 hover:border-[#2554D4] hover:bg-[#EEF3FF]'
                          }`}
                          aria-label={lessonAudioPlaying ? 'Stop reading lesson aloud' : 'Listen to lesson aloud'}
                        >
                          {lessonAudioPlaying ? (
                            <VolumeX className="h-3.5 w-3.5" />
                          ) : (
                            <Volume2 className="h-3.5 w-3.5 text-[#2554D4]" />
                          )}
                          <span>{lessonAudioPlaying ? 'Stop' : 'Listen'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setLessonAudioRate((r) => (r === 1 ? 0.85 : 1))
                          }
                          title="Switch narration speed (normal or slower)"
                          className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-[11px] font-extrabold text-slate-700 hover:bg-slate-50"
                        >
                          {lessonAudioRate === 1 ? '1.0×' : '0.85×'}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setMissionDrawer((prev) => (prev === 'starter' ? null : 'starter'))
                          }
                          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                            missionDrawer === 'starter'
                              ? 'border-[#D98A16] bg-[#D98A16] text-white'
                              : starterDoneToday
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                                : 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100'
                          }`}
                        >
                          {starterDoneToday ? (
                            <Flame className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Zap className="h-3.5 w-3.5 text-amber-600" />
                          )}
                          <span>60s Starter</span>
                          {starterStreak > 0 && (
                            <span className="rounded-md bg-white/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-900">
                              {starterStreak}d
                            </span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setMissionDrawer((prev) => (prev === 'bugs' ? null : 'bugs'))
                          }
                          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                            missionDrawer === 'bugs'
                              ? 'border-rose-700 bg-rose-700 text-white'
                              : 'border-rose-200 bg-rose-50/70 text-rose-900 hover:bg-rose-100'
                          }`}
                        >
                          <Bug className="h-3.5 w-3.5" />
                          <span>Bug Journal</span>
                          {openBugCount > 0 && (
                            <span className="rounded-md bg-rose-600 px-1.5 py-0.5 font-mono text-[10px] text-white">
                              {openBugCount}
                            </span>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Row 3: Clean 3-Mode Lesson Switcher */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 border-t border-slate-200 pt-3 no-print">
                      <button
                        type="button"
                        onClick={() => setLessonSubTab('learn')}
                        className={`min-h-[44px] sm:min-h-[40px] w-full justify-center px-3 text-xs sm:text-sm ${
                          lessonSubTab === 'learn'
                            ? 'studio-tab-active'
                            : 'studio-tab-inactive'
                        }`}
                      >
                        <Compass className="h-4 w-4 shrink-0" />
                        <span className="truncate">1. Learn &amp; Steps</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLessonSubTab('presentation');
                          if (activeLesson) {
                            dataService.markLessonStepCompleted(liveStudent.code, activeLesson.id, 'slidesViewed');
                          }
                        }}
                        className={`min-h-[44px] sm:min-h-[40px] w-full justify-center px-3 text-xs sm:text-sm ${
                          lessonSubTab === 'presentation'
                            ? 'studio-tab-active'
                            : 'studio-tab-inactive'
                        }`}
                      >
                        <Presentation className="h-4 w-4 shrink-0" />
                        <span className="truncate">2. Slides &amp; AI Coach</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLessonSubTab('checkin')}
                        className={`min-h-[44px] sm:min-h-[40px] w-full justify-center px-3 text-xs sm:text-sm ${
                          lessonSubTab === 'checkin'
                            ? 'studio-tab-active'
                            : 'studio-tab-inactive'
                        }`}
                      >
                        <Gamepad2 className="h-4 w-4 shrink-0" />
                        <span className="truncate">3. Check-In &amp; Game</span>
                        {activeLessonScore && (
                          <span
                            className={`ml-1 shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                              lessonSubTab === 'checkin'
                                ? 'bg-white/20 text-white'
                                : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                            }`}
                          >
                            {activeLessonScore.bestScorePct}%
                          </span>
                        )}
                      </button>
                    </div>
                  </div>
                </section>

                {/* On-Demand Expandable Drawer: 60s Lab Starter OR My Bug Journal */}
                {(missionDrawer === 'starter' || missionDrawer === 'bugs') && (
                  <PupilLabStarterAndBugJournal
                    student={liveStudent}
                    activeLesson={activeLesson}
                    externalPanel={missionDrawer}
                    onExternalPanelChange={(panel) => setMissionDrawer(panel)}
                  />
                )}

                {/* On-Demand Collapsible Week 1–12 & Past Learning Picker */}
                {missionDrawer === 'weeks' && !forcedLesson?.lockedToLesson && (
                  <section className="house-card-blue p-4 no-print space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-indigo-900">
                        <Calendar className="h-3.5 w-3.5" />
                        <span>
                          {selectedTerm} Lessons · {liveStudent.yearGroup}
                        </span>
                        <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-bold">
                          {formatShortQatarDate(termContext.isoDate)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {isViewingPastTerm ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTerm(termContext.currentTerm);
                              setShowPastLearning(false);
                            }}
                            className="studio-btn-primary text-xs px-3 py-1.5 whitespace-nowrap"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" />
                            Return to {termContext.currentTerm}
                          </button>
                        ) : (
                          controls.allowPastLearning &&
                          termContext.pastTerms.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setShowPastLearning((prev) => !prev)}
                              className="studio-btn-secondary text-xs px-3 py-1.5 whitespace-nowrap"
                            >
                              <History className="h-3.5 w-3.5 text-slate-600" />
                              Past Learning ({termContext.pastTerms.length})
                            </button>
                          )
                        )}
                        <button
                          type="button"
                          onClick={() => setMissionDrawer(null)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                          aria-label="Close week switcher"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {controls.allowPastLearning &&
                      termContext.pastTerms.length > 0 &&
                      (showPastLearning || isViewingPastTerm) && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2">
                          <span className="text-xs font-bold text-amber-950">Revise an earlier term:</span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {termContext.pastTerms.map((pastTerm) => {
                              const active = selectedTerm === pastTerm;
                              const unitSpan = pastTerm === 'Term 1' ? '(Units 1–2)' : '(Units 3–4)';
                              return (
                                <button
                                  key={pastTerm}
                                  type="button"
                                  onClick={() => setSelectedTerm(pastTerm)}
                                  className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                                    active
                                      ? 'border-amber-900 bg-amber-700 text-white'
                                      : 'border-amber-300 bg-white text-amber-950 hover:bg-amber-100'
                                  }`}
                                >
                                  {pastTerm} {unitSpan}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                    <div className="flex gap-2 overflow-x-auto pb-1.5">
                      {resolvedSlots.map((slot) => {
                        if (slot.status === 'holiday') {
                          return (
                            <div
                              key={slot.week.id}
                              className="flex w-[164px] h-[82px] shrink-0 flex-col justify-between overflow-hidden rounded-xl border border-dashed border-amber-300 bg-amber-50/60 px-3 py-2 text-left"
                            >
                              <span className="font-mono text-[11px] font-bold text-amber-800 truncate">
                                {slot.week.label}
                              </span>
                              <span className="text-xs font-semibold text-amber-950 truncate">
                                Holiday Break
                              </span>
                              <span className="font-mono text-[10px] text-amber-800/80 truncate">
                                {slot.week.dateRangeLabel}
                              </span>
                            </div>
                          );
                        }

                        const isLocked = slot.status === 'locked' || !slot.lesson;
                        const isSelected = activeSlot?.week.id === slot.week.id;
                        const isCurrent = slot.status === 'current';
                        const slotScore = slot.lesson
                          ? db.gameScores.find(
                              (s) => s.studentCode === liveStudent.code && s.lessonId === slot.lesson?.id
                            )
                          : undefined;
                        const hasAid = slot.lesson
                          ? db.assignedAids.some(
                              (aid) =>
                                aid.lessonId === slot.lesson?.id &&
                                ((aid.targetType === 'pupil' && aid.targetId === liveStudent.code) ||
                                  (aid.targetType === 'class' && aid.targetId === liveStudent.className))
                            )
                          : false;

                        if (isLocked) {
                          return (
                            <div
                              key={slot.week.id}
                              title={`Unlocks ${formatShortQatarDate(slot.week.startDate)}`}
                              className="flex w-[164px] h-[82px] shrink-0 flex-col justify-between overflow-hidden rounded-xl border border-[#111827]/12 bg-[#F7F6F2] px-3 py-2 text-left opacity-75"
                            >
                              <div className="flex items-center justify-between gap-2 w-full">
                                <span className="font-mono text-[11px] font-bold text-[#475467] truncate">
                                  {slot.week.label}
                                </span>
                                <Lock className="h-3 w-3 text-[#475467] shrink-0" />
                              </div>
                              <p className="text-xs font-semibold text-[#475467] truncate">
                                {slot.lesson?.title ?? 'Upcoming Lesson'}
                              </p>
                              <span className="font-mono text-[10px] text-[#475467] truncate">
                                Unlocks {slot.week.dateRangeLabel.split('–')[0].trim()}
                              </span>
                            </div>
                          );
                        }

                        return (
                          <button
                            key={slot.week.id}
                            type="button"
                            onClick={() => {
                              setSelectedWeekId(slot.week.id);
                              setMissionDrawer(null);
                            }}
                            className={`flex w-[164px] h-[82px] shrink-0 flex-col justify-between overflow-hidden rounded-xl border px-3 py-2 text-left transition-all ${
                              isSelected
                                ? 'border-[#1B3FA8] bg-[#2554D4] text-white shadow-xs'
                                : isCurrent
                                  ? 'border-[#2554D4] bg-[#2554D4]/8 text-[#111827] hover:bg-[#2554D4]/14'
                                  : 'border-[#111827]/15 bg-white text-[#111827] hover:border-[#2554D4]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5 w-full min-w-0">
                              <span
                                className={`font-mono text-[11px] font-bold truncate ${
                                  isSelected ? 'text-white/90' : 'text-[#2554D4]'
                                }`}
                              >
                                {slot.week.label}
                                {isCurrent ? ' · Now' : ''}
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                {hasAid && (
                                  <Gift
                                    className={`h-3.5 w-3.5 ${
                                      isSelected ? 'text-amber-300' : 'text-[#D98A16]'
                                    }`}
                                  />
                                )}
                                {slotScore && slotScore.bestScorePct >= 80 && (
                                  <CheckCircle2
                                    className={`h-3.5 w-3.5 ${
                                      isSelected ? 'text-emerald-300' : 'text-[#0F8B6D]'
                                    }`}
                                  />
                                )}
                              </div>
                            </div>
                            <p
                              className={`w-full text-xs font-semibold truncate ${
                                isSelected ? 'text-white' : 'text-[#111827]'
                              }`}
                              title={slot.lesson?.title}
                            >
                              {slot.lesson?.title}
                            </p>
                            <span
                              className={`w-full font-mono text-[10px] truncate ${
                                isSelected ? 'text-white/80' : 'text-[#475467]'
                              }`}
                            >
                              {slot.week.dateRangeLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Assigned Help Pack Banner from Mr. Mohammed Omar (compact strip when present) */}
                {assignedAidsForLesson.length > 0 && (
                  <section className="studio-card lesson-frame-marigold bg-[#D98A16]/8 px-4 py-3 no-print">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                          <Gift className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-amber-950 truncate">
                            From {teacherName} — Assigned Help Pack ({assignedAidsForLesson.length})
                          </p>
                          {assignedAidsForLesson[0].teacherNote && (
                            <p className="text-xs text-amber-900 truncate">
                              {assignedAidsForLesson[0].teacherNote}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {assignedAidsForLesson.map((aid) => (
                          <button
                            key={aid.id}
                            type="button"
                            onClick={() => handleOpenAssignedAid(aid)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            <span>{aid.aidTitle}</span>
                            {aid.openedByPupil && <Check className="h-3.5 w-3.5" />}
                          </button>
                        ))}
                      </div>
                    </div>
                  </section>
                )}

                {/* Automated RAG Adaptive Support Pack, Teacher WWW/EBI Feedback & Positive Commendations */}
                <PupilAdaptiveFeedbackPanel
                  student={liveStudent}
                  activeLesson={activeLesson}
                  onJumpToAction={(action) => {
                    if (action === 'simulator') {
                      setLessonSubTab('learn');
                    } else if (action === 'wordwall') {
                      setActiveTab('wordwall');
                    } else {
                      setActiveTab('studio');
                    }
                  }}
                />

                {/* SUB-TAB 1: BEGINNER HOME LEARNING PACK */}
                {lessonSubTab === 'learn' && (
                  <HomeLearningPackView
                    lesson={activeLesson}
                    unit={activeUnit}
                    student={liveStudent}
                    studentCode={liveStudent.code}
                    weekLabel={activeSlot?.week.label}
                    dateRangeLabel={activeSlot?.week.dateRangeLabel}
                    onStartCheckIn={() => {
                      dataService.markLessonStepCompleted(liveStudent.code, activeLesson.id, 'guideStudied');
                      setLessonSubTab('checkin');
                    }}
                    onOpenScratchGuide={() => {
                      setToolsSubTab('scratch');
                      setActiveTab('scratch');
                    }}
                    onOpenToolsGuide={() => {
                      setToolsSubTab('ks2-tools');
                      setActiveTab('scratch');
                    }}
                  />
                )}

                {/* SUB-TAB 2: INTERACTIVE LESSON PRESENTATION TEACHING AID + AI STUDY COACH */}
                {lessonSubTab === 'presentation' && (
                  <div className="space-y-6">
                    <LessonPresentationDeck
                      lesson={activeLesson}
                      unit={activeUnit}
                      weekLabel={activeSlot?.week.label}
                    />
                    <AiStudyCoach lesson={activeLesson} unit={activeUnit} />
                  </div>
                )}

                {/* SUB-TAB 2: AFL CHECK-IN, MINI-GAME & EXIT REFLECTION */}
                {lessonSubTab === 'checkin' && (
                  <div className="space-y-8">
                    {/* Step 1: RAG Self-Assessment */}
                    <section className="studio-card lesson-frame-cobalt p-6 sm:p-7">
                      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
                        <div>
                          <h2 className="font-display text-lg font-bold text-slate-900">
                            Step 1 — How confident do you feel?
                          </h2>
                          <p className="mt-0.5 text-sm leading-relaxed text-slate-600">
                            Rate all {totalObjectivesCount} “I can…” statements honestly to unlock this week’s mini-game.
                          </p>
                        </div>
                        <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                          {ratedObjectivesCount} / {totalObjectivesCount} rated
                        </span>
                      </div>

                      <div className="mt-5 divide-y divide-slate-100">
                        {activeLesson.objectives.map((objective, idx) => {
                          const record = activeLessonAssessments.find(
                            (a) => a.objectiveId === objective.id && !a.absent
                          );
                          const currentRating = record?.currentRating;
                          const verified = Boolean(record?.verifiedGreen);
                          const needsHelp = Boolean(record?.needsHelp);
                          const activePulse =
                            savedRagPulse && savedRagPulse.objectiveId === objective.id
                              ? savedRagPulse
                              : null;

                          return (
                            <div key={objective.id} className="py-5 first:pt-1 last:pb-1 space-y-4">
                              <div className="flex items-start justify-between gap-4">
                                <div className="flex items-start gap-3">
                                  <span className="mt-1 font-mono text-xs font-bold text-slate-400 tabular-nums">
                                    0{idx + 1}
                                  </span>
                                  <div>
                                    <p className="text-base font-medium leading-relaxed text-slate-900">
                                      {objective.text}
                                    </p>
                                    <div className="mt-1.5 flex min-h-[22px] flex-wrap items-center gap-3 text-xs">
                                      <AnimatePresence mode="wait">
                                        {activePulse && (
                                          <motion.span
                                            key={`${activePulse.objectiveId}-${activePulse.seq}`}
                                            initial={{ opacity: 0, y: 6, scale: 0.9 }}
                                            animate={{ opacity: 1, y: 0, scale: 1 }}
                                            exit={{ opacity: 0, y: -4, scale: 0.94 }}
                                            transition={{
                                              duration: 0.28,
                                              ease: [0.22, 1, 0.36, 1],
                                            }}
                                            role="status"
                                            aria-live="polite"
                                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 font-bold shadow-xs ${
                                              activePulse.rating === 'green'
                                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                                : activePulse.rating === 'amber'
                                                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                                                  : 'border-rose-300 bg-rose-50 text-rose-800'
                                            }`}
                                          >
                                            {activePulse.rating === 'green' ? (
                                              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                                            ) : (
                                              <CheckCircle2 className="h-3.5 w-3.5" />
                                            )}
                                            <span>
                                              {activePulse.rating === 'green'
                                                ? 'Saved · Brilliant confidence!'
                                                : activePulse.rating === 'amber'
                                                  ? 'Saved · Great progress!'
                                                  : 'Saved · Support ready!'}
                                            </span>
                                          </motion.span>
                                        )}
                                      </AnimatePresence>
                                      {verified && (
                                        <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800">
                                          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white verified-gold-ring verified-gold-ring-animate">
                                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                                          </span>
                                          Verified Green (Gold Ring)
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <SpeechButton text={objective.text} label="Read objective aloud" />
                              </div>

                              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <RagChoiceButton
                                  rating="red"
                                  selected={currentRating === 'red'}
                                  verified={false}
                                  celebrateSeq={
                                    activePulse?.rating === 'red' ? activePulse.seq : null
                                  }
                                  onClick={() => handleRateObjective(objective.id, 'red')}
                                />
                                <RagChoiceButton
                                  rating="amber"
                                  selected={currentRating === 'amber'}
                                  verified={false}
                                  celebrateSeq={
                                    activePulse?.rating === 'amber' ? activePulse.seq : null
                                  }
                                  onClick={() => handleRateObjective(objective.id, 'amber')}
                                />
                                <RagChoiceButton
                                  rating="green"
                                  selected={currentRating === 'green'}
                                  verified={verified}
                                  celebrateSeq={
                                    activePulse?.rating === 'green' ? activePulse.seq : null
                                  }
                                  onClick={() => handleRateObjective(objective.id, 'green')}
                                />
                              </div>

                              {currentRating === 'red' && (
                                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3">
                                  <div className="flex items-center gap-2.5 text-sm text-rose-800">
                                    <span
                                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                                        needsHelp
                                          ? 'bg-rose-500 text-white animate-pulse'
                                          : 'bg-rose-100 text-rose-700'
                                      }`}
                                    >
                                      <Hand className="h-3.5 w-3.5" />
                                    </span>
                                    <span>
                                      {needsHelp
                                        ? `${teacherName} has been quietly notified — you can also check the Home Guide while you wait.`
                                        : `Would you like quiet help from ${teacherName} on this objective?`}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleSilentHand(objective.id, needsHelp)}
                                    className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0 ${
                                      needsHelp
                                        ? 'border border-rose-300 bg-white text-rose-700 hover:bg-rose-100'
                                        : 'bg-rose-500 text-white hover:bg-rose-600 shadow-xs'
                                    }`}
                                  >
                                    {needsHelp ? 'Lower Silent Hand' : 'Raise Silent Hand'}
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </section>

                    {/* Step 2: Gated Interactive Mini-Game */}
                    <section>
                      {miniGameUnlocked ? (
                        <MiniGameEngine
                          student={liveStudent}
                          unit={activeUnit}
                          unitLessons={unitLessons}
                          lesson={activeLesson}
                          lessonAssessments={activeLessonAssessments}
                          existingScore={activeLessonScore}
                        />
                      ) : (
                        <div className="studio-card lesson-frame-emerald p-8 text-center">
                          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                            <Lock className="h-5 w-5" />
                          </div>
                          <h3 className="mt-4 font-display text-lg font-bold text-slate-900">
                            Step 2 — Prove Your Green Mini-Game
                          </h3>
                          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-600">
                            Rate all {totalObjectivesCount} “I can…” statements above to unlock this week’s interactive challenge ({ratedObjectivesCount} of {totalObjectivesCount} complete).
                          </p>
                          <div className="mx-auto mt-4 h-2.5 w-60 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-indigo-800 transition-all duration-200"
                              style={{
                                width: `${totalObjectivesCount ? Math.round((ratedObjectivesCount / totalObjectivesCount) * 100) : 0}%`,
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </section>

                    {/* Brain Boost (Spaced Retrieval) + Parsons Code Ordering Micro-Challenge */}
                    {activeUnit && activeLesson && (
                      <SpacedRetrievalAndParsonsCard
                        student={liveStudent}
                        activeUnit={activeUnit}
                        activeLesson={activeLesson}
                      />
                    )}

                    {/* Optional One-Line Exit Reflection + 1-Tap Zero-Typing Chips */}
                    <section className="studio-card lesson-frame-marigold p-6 space-y-3.5">
                      <div>
                        <p className="text-xs font-extrabold text-slate-700">
                          Quick 1-Tap Reflection (No Typing Needed)
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {[
                            "I nailed today's main Computing skill!",
                            'I debugged a tricky problem myself!',
                            'I would like a bit more practice next week.',
                            'I helped a classmate in the lab today.',
                          ].map((chipText) => {
                            const selected = reflectionDraft.trim() === chipText;
                            return (
                              <button
                                key={chipText}
                                type="button"
                                onClick={() => {
                                  setReflectionDraft(chipText);
                                  if (activeUnit && activeLesson && activeLesson.objectives.length > 0) {
                                    dataService.saveLessonReflection({
                                      studentCode: liveStudent.code,
                                      className: liveStudent.className,
                                      unitId: activeUnit.id,
                                      lessonId: activeLesson.id,
                                      firstObjectiveId: activeLesson.objectives[0].id,
                                      reflection: chipText,
                                    });
                                    setReflectionSaved(true);
                                    window.setTimeout(() => setReflectionSaved(false), 1800);
                                  }
                                }}
                                className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                                  selected
                                    ? 'border-[#0F8B6D] bg-[#0F8B6D] text-white shadow-xs'
                                    : 'border-amber-300 bg-amber-50/70 text-amber-950 hover:bg-amber-100'
                                }`}
                              >
                                {chipText}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleSaveReflection();
                        }}
                        className="flex flex-col gap-3 sm:flex-row sm:items-center"
                      >
                        <div className="flex-1">
                          <label htmlFor="exit-reflection" className="block text-xs font-semibold text-slate-600">
                            Or Write Your Own Plenary Exit Reflection
                          </label>
                          <input
                            id="exit-reflection"
                            type="text"
                            maxLength={180}
                            placeholder="One thing I learnt or still want to practise…"
                            value={reflectionDraft}
                            onChange={(e) => setReflectionDraft(e.target.value)}
                            onBlur={handleSaveReflection}
                            className="studio-input mt-1.5 w-full"
                          />
                        </div>
                        <div className="flex items-center gap-3 sm:pt-5">
                          {reflectionSaved && (
                            <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap">
                              Saved!
                            </span>
                          )}
                          <button
                            type="submit"
                            className="studio-btn-secondary whitespace-nowrap shrink-0"
                          >
                            Save Note
                          </button>
                        </div>
                      </form>
                    </section>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ======================== TAB B: MULTI-TERM UNIT JOURNEY ======================== */}
        {activeTab === 'journey' && displayedJourneyUnit && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
                  Unit Journey — {displayedJourneyUnit.title}
                </h1>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  Track every lesson across {liveStudent.yearGroup}. Tap any earlier Red or Amber objective once you have mastered it to level up to Green.
                </p>
              </div>
            </div>

            {(() => {
              const blueprintSvg = getLocalUnitBlueprintSvg(displayedJourneyUnit);
              if (!blueprintSvg) return null;
              return (
                <div className="studio-card overflow-hidden p-2 bg-[#F7F6F2]">
                  <img
                    src={blueprintSvg}
                    alt={`${displayedJourneyUnit.yearGroup} ${displayedJourneyUnit.title} visual curriculum blueprint`}
                    className="w-full h-auto rounded-xl object-contain block"
                  />
                </div>
              );
            })()}

            <div>
              {yearGroupUnits.length > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-3 w-full rounded-2xl border-2 border-slate-200 bg-white p-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-700 mr-1">
                      {selectedTerm === termContext.currentTerm ? 'Current Term:' : 'Past Learning:'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTerm(termContext.currentTerm);
                        const firstInTerm = yearGroupUnits.find((u) => u.term === termContext.currentTerm);
                        if (firstInTerm) setJourneyUnitId(firstInTerm.id);
                      }}
                      className={
                        selectedTerm === termContext.currentTerm
                          ? 'studio-tab-active text-xs px-3 py-1.5'
                          : 'studio-tab-inactive text-xs px-3 py-1.5'
                      }
                    >
                      {termContext.currentTerm}
                    </button>
                    {controls.allowPastLearning && termContext.pastTerms.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setSelectedTerm(t);
                          const firstInTerm = yearGroupUnits.find((u) => u.term === t);
                          if (firstInTerm) setJourneyUnitId(firstInTerm.id);
                        }}
                        className={
                          selectedTerm === t
                            ? 'studio-tab-active text-xs px-3 py-1.5'
                            : 'studio-tab-inactive text-xs px-3 py-1.5'
                        }
                      >
                        Past: {t}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 w-full">
                    {(termScopedUnits.length > 0 ? termScopedUnits : yearGroupUnits).map((u) => {
                      const active = u.id === displayedJourneyUnit.id;
                      const label = u.title.startsWith('Unit ')
                        ? u.title
                        : `Unit ${u.unitNumber ?? ''}: ${u.title}`;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => setJourneyUnitId(u.id)}
                          title={label}
                          className={`${
                            active
                              ? 'studio-tab-active'
                              : 'studio-tab-inactive'
                          } h-9 w-full justify-start sm:justify-center text-xs px-3`}
                        >
                          <span className="truncate">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Crystal-Clear Week Selector Bar for Direct Material Access */}
            <div className="house-card-blue bg-white p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-[#111827]">
                    Choose a Week to Open Its Materials
                  </h2>
                  <p className="text-xs text-[#475467]">
                    Click any unlocked week below to open its Lesson Guide, Slides, and Check-In right away.
                  </p>
                </div>
                <span className="rounded-lg bg-blue-50 border border-[#2554D4]/25 px-2.5 py-1 font-mono text-[11px] font-bold text-[#2554D4]">
                  {unlockedSlots.length} of {resolvedSlots.filter((s) => s.lesson).length} Weeks Unlocked
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                {resolvedSlots
                  .filter((slot) => slot.lesson)
                  .map((slot) => {
                    const isUnlocked = slot.status === 'current' || slot.status === 'unlocked';
                    const isSelectedWeek = slot.week.id === selectedWeekId;
                    const slotLesson = slot.lesson!;
                    const slotUnlock = dataService.getLessonUnlockStatus(liveStudent.code, slotLesson.id);
                    const done = slotUnlock.unlocked;
                    return (
                      <button
                        key={slot.week.id}
                        type="button"
                        disabled={!isUnlocked}
                        onClick={() => {
                          if (!isUnlocked) return;
                          setSelectedWeekId(slot.week.id);
                          setActiveTab('pack');
                          setLessonSubTab('learn');
                        }}
                        className={`flex flex-col items-start rounded-xl border-2 p-2.5 text-left transition-all min-w-0 overflow-hidden ${
                          !isUnlocked
                            ? 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'
                            : isSelectedWeek
                              ? 'border-[#2554D4] bg-blue-50 text-[#111827] ring-2 ring-[#2554D4]/20 shadow-xs'
                              : done
                                ? 'border-[#0F8B6D]/50 bg-emerald-50/60 text-[#111827] hover:border-[#0F8B6D]'
                                : 'border-[#D98A16]/55 bg-amber-50/50 text-[#111827] hover:border-[#2554D4]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-1">
                          <span className="font-mono text-[11px] font-extrabold text-[#2554D4]">
                            Wk {slot.week.teachingWeekNumber ?? '—'}
                          </span>
                          {!isUnlocked ? (
                            <Lock className="h-3 w-3 text-slate-400 shrink-0" />
                          ) : done ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#0F8B6D] shrink-0" />
                          ) : (
                            <span className="h-2 w-2 rounded-full bg-[#D98A16] shrink-0" />
                          )}
                        </div>
                        <span className="mt-1 w-full truncate text-[11px] font-bold">
                          {slotLesson.title}
                        </span>
                        <span className="mt-0.5 text-[10px] font-semibold text-[#475467]">
                          {!isUnlocked ? 'Locked' : done ? 'Finished ✓' : 'Open Week →'}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>

            <div className="space-y-4">
              {journeyLessons.map((lesson) => {
                const lessonAssessments = db.assessments.filter(
                  (a) => a.studentCode === liveStudent.code && a.lessonId === lesson.id
                );
                const score = db.gameScores.find(
                  (s) => s.studentCode === liveStudent.code && s.lessonId === lesson.id
                );
                const matchedSlot = resolvedSlots.find((s) => s.lesson?.id === lesson.id) ?? null;
                const isSlotUnlocked =
                  matchedSlot !== null &&
                  (matchedSlot.status === 'current' || matchedSlot.status === 'unlocked');
                const isAbsent = lessonAssessments.some((a) => a.absent);
                const isCurrent = activeLesson?.id === lesson.id;
                const isExpanded = expandedLessons[lesson.id] ?? true;
                const isLessonDone = dataService.getLessonUnlockStatus(liveStudent.code, lesson.id).unlocked;

                const openWeekMaterial = (sub: LessonSubTab) => {
                  if (!matchedSlot || !isSlotUnlocked) return;
                  setSelectedWeekId(matchedSlot.week.id);
                  setActiveTab('pack');
                  setLessonSubTab(sub);
                };

                return (
                  <div
                    key={lesson.id}
                    className={`studio-card overflow-hidden border-2 ${
                      isLessonDone
                        ? 'border-[#0F8B6D]/45'
                        : isCurrent
                          ? 'border-[#2554D4]'
                          : isAbsent
                            ? 'border-amber-300'
                            : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedLessons((prev) => ({
                            ...prev,
                            [lesson.id]: !isExpanded,
                          }))
                        }
                        className="flex-1 min-w-0 text-left space-y-1"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          {matchedSlot?.week.teachingWeekNumber && (
                            <span className="rounded-md bg-[#2554D4]/10 px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#2554D4]">
                              Week {matchedSlot.week.teachingWeekNumber}
                            </span>
                          )}
                          <span className="font-mono font-semibold text-slate-700">
                            Lesson {lesson.lessonNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{getGameTypeLabel(lesson.gameType)}</span>
                          {isLessonDone ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-extrabold text-[#065F46]">
                              <CheckCircle2 className="h-3 w-3" />
                              Completed
                            </span>
                          ) : isSlotUnlocked ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-extrabold text-[#92400E]">
                              In Progress
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500">
                              <Lock className="h-3 w-3" />
                              Coming Soon
                            </span>
                          )}
                          {isAbsent && (
                            <span className="rounded-lg border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                              Catch-Up Lesson
                            </span>
                          )}
                        </div>
                        <h2 className="font-display text-base font-extrabold text-slate-900 break-words">
                          {lesson.title}
                        </h2>
                      </button>

                      <div className="flex flex-wrap items-center gap-2">
                        {isSlotUnlocked && (
                          <>
                            <button
                              type="button"
                              onClick={() => openWeekMaterial('learn')}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2554D4] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#1D46B8] transition-colors"
                            >
                              <BookOpen className="h-3.5 w-3.5" />
                              Open Guide
                            </button>
                            <button
                              type="button"
                              onClick={() => openWeekMaterial('presentation')}
                              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#2554D4]/30 bg-blue-50 px-3 py-1.5 text-xs font-extrabold text-[#2554D4] hover:bg-blue-100 transition-colors"
                            >
                              <Presentation className="h-3.5 w-3.5" />
                              Slides
                            </button>
                            <button
                              type="button"
                              onClick={() => openWeekMaterial('checkin')}
                              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#0F8B6D]/35 bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-[#065F46] hover:bg-emerald-100 transition-colors"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Check-In
                            </button>
                          </>
                        )}

                        {score && !isAbsent && (
                          <div className="flex items-center gap-2 text-xs tabular-nums pl-1">
                            <span className="rounded-lg bg-slate-100 px-2 py-1 text-slate-600 font-mono font-bold">
                              Best {score.bestScorePct}%
                            </span>
                            {score.exceedingComplete && (
                              <span className="inline-flex items-center gap-1 rounded-lg exceeding-gradient px-2 py-1 text-xs font-semibold shadow-xs">
                                <Diamond className="h-3 w-3" />
                                Diamond
                              </span>
                            )}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedLessons((prev) => ({
                              ...prev,
                              [lesson.id]: !isExpanded,
                            }))
                          }
                          aria-label={isExpanded ? 'Collapse lesson details' : 'Expand lesson details'}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                        >
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-slate-100 px-6 py-4 space-y-3">
                        {isAbsent && (
                          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-300 rounded-xl px-4 py-2.5 leading-relaxed">
                            You were marked absent for this lesson. Use its Home Guide in your Weekly Learning Pack, then tap “Level Up to Green” once you have caught up!
                          </p>
                        )}
                        <div className="divide-y divide-slate-100">
                          {lesson.objectives.map((obj) => {
                            const rec = lessonAssessments.find((a) => a.objectiveId === obj.id);
                            const rating = rec && !rec.absent ? rec.currentRating : null;
                            const levelledUp =
                              Boolean(rec && !rec.absent && rec.initialRating !== 'green' && rec.currentRating === 'green');
                            const verified = Boolean(rec && !rec.absent && rec.verifiedGreen);

                            return (
                              <div
                                key={obj.id}
                                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm leading-relaxed text-slate-800">{obj.text}</p>
                                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                                    {levelledUp && (
                                      <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800">
                                        <Sparkles className="h-3 w-3" />
                                        Levelled Up! (from {rec?.initialRating === 'red' ? 'Red' : 'Amber'})
                                      </span>
                                    )}
                                    {verified && (
                                      <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                                        <Award className="h-3.5 w-3.5 text-amber-500" />
                                        Verified Green
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-2.5 shrink-0">
                                  <RagStatusChip
                                    rating={rating}
                                    verified={verified}
                                    celebrateSeq={
                                      savedRagPulse?.objectiveId === obj.id
                                        ? savedRagPulse.seq
                                        : null
                                    }
                                  />
                                  {(rating === 'red' || rating === 'amber' || isAbsent) && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleLevelUpObjective(displayedJourneyUnit.id, lesson.id, obj.id)
                                      }
                                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 active:scale-95 transition-all whitespace-nowrap"
                                    >
                                      <ArrowUpRight className="h-3.5 w-3.5" />
                                      Level Up to Green
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ======================== TAB C: MAGICAL WORD REALM + UNIT WORD WALL ======================== */}
        {activeTab === 'wordwall' && displayedWordWallUnit && !controls.allowWordWallAndTools && (
          <section className="house-card-blue bg-white p-8 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#2554D4]">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="font-display text-xl font-extrabold text-[#111827]">
              Word Wall is Paused by Your Teacher
            </h1>
            <p className="mx-auto max-w-md text-sm text-[#475467]">
              Your teacher has paused the Word Wall during this lesson so you can focus on your lesson pack.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('pack')}
              className="studio-btn-primary text-xs px-4 py-2"
            >
              Back to My Lesson
            </button>
          </section>
        )}
        {activeTab === 'wordwall' && displayedWordWallUnit && controls.allowWordWallAndTools && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex items-center gap-3">
                <HouseStyleIcon id="word-wall" className="h-10 w-10" />
                <div>
                  <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
                    Magic Word Game &amp; Word Wall
                  </h1>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">
                    Practise key words for {displayedWordWallUnit.title} with fun word games, flip cards and read-aloud meanings.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWordTabMode('magic')}
                  className={
                    wordTabMode === 'magic'
                      ? 'studio-tab-active text-xs sm:text-sm px-4 py-2'
                      : 'studio-tab-inactive text-xs sm:text-sm px-4 py-2'
                  }
                >
                  <Wand2 className="h-4 w-4" />
                  Magical Word Game
                </button>
                <button
                  type="button"
                  onClick={() => setWordTabMode('dictionary')}
                  className={
                    wordTabMode === 'dictionary'
                      ? 'studio-tab-active text-xs sm:text-sm px-4 py-2'
                      : 'studio-tab-inactive text-xs sm:text-sm px-4 py-2'
                  }
                >
                  <BookOpen className="h-4 w-4" />
                  Word Wall &amp; Flashcards
                </button>
              </div>
            </div>

            {yearGroupUnits.length > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-slate-200 bg-white p-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-700 mr-1">
                    {selectedTerm === termContext.currentTerm ? 'Current Term:' : 'Past Learning:'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTerm(termContext.currentTerm);
                      const firstInTerm = yearGroupUnits.find((u) => u.term === termContext.currentTerm);
                      if (firstInTerm) setWordWallUnitId(firstInTerm.id);
                    }}
                    className={
                      selectedTerm === termContext.currentTerm
                        ? 'studio-tab-active text-xs px-3 py-1.5'
                        : 'studio-tab-inactive text-xs px-3 py-1.5'
                    }
                  >
                    {termContext.currentTerm}
                  </button>
                  {controls.allowPastLearning && termContext.pastTerms.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setSelectedTerm(t);
                        const firstInTerm = yearGroupUnits.find((u) => u.term === t);
                        if (firstInTerm) setWordWallUnitId(firstInTerm.id);
                      }}
                      className={
                        selectedTerm === t
                          ? 'studio-tab-active text-xs px-3 py-1.5'
                          : 'studio-tab-inactive text-xs px-3 py-1.5'
                      }
                    >
                      Past: {t}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 w-full">
                  {(termScopedUnits.length > 0 ? termScopedUnits : yearGroupUnits).map((u) => {
                    const active = u.id === displayedWordWallUnit.id;
                    const label = u.title.startsWith('Unit ')
                      ? u.title
                      : `Unit ${u.unitNumber ?? ''}: ${u.title}`;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setWordWallUnitId(u.id)}
                        title={label}
                        className={`${
                          active
                            ? 'studio-tab-active'
                            : 'studio-tab-inactive'
                        } h-9 w-full justify-start sm:justify-center text-xs px-3`}
                      >
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {wordTabMode === 'magic' ? (
              <MagicalWordRealm
                student={liveStudent}
                unit={displayedWordWallUnit}
                unitLessons={wordWallUnitLessons}
              />
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setFlashcardMode((m) => !m);
                      setFlippedTerms({});
                    }}
                    className={
                      flashcardMode
                        ? 'studio-btn-primary text-xs px-3.5 py-2'
                        : 'studio-btn-secondary text-xs px-3.5 py-2'
                    }
                  >
                    <Layers className="h-3.5 w-3.5" />
                    {flashcardMode ? 'Exit Flashcard Practise' : 'Flashcard Practise'}
                  </button>
                  <div className="relative flex-1 sm:max-w-xs">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      placeholder="Search computing words…"
                      value={wordSearch}
                      onChange={(e) => setWordSearch(e.target.value)}
                      className="studio-input w-full pl-10 bg-white"
                    />
                  </div>
                </div>

                {filteredWordWall.length === 0 ? (
                  <div className="studio-card p-10 text-center">
                    <BookOpen className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-3 text-sm font-medium text-slate-700">
                      No vocabulary cards match “{wordSearch}”.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredWordWall.map((entry, idx) => {
                      const flipped = Boolean(flippedTerms[entry.term]);
                      const wordCardTheme = getUnitFlipCardTheme(displayedWordWallUnit);
                      if (flashcardMode) {
                        return (
                          <motion.div
                            key={entry.term}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: Math.min(idx * 0.03, 0.2), duration: 0.2 }}
                            className="perspective-1200"
                          >
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() =>
                                setFlippedTerms((prev) => ({ ...prev, [entry.term]: !flipped }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setFlippedTerms((prev) => ({ ...prev, [entry.term]: !flipped }));
                                }
                              }}
                              className="w-full cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-700"
                            >
                              <AnimatePresence mode="wait" initial={false}>
                                {!flipped ? (
                                  <motion.div
                                    key={`wc-front-${entry.term}`}
                                    initial={{ rotateY: -80, opacity: 0 }}
                                    animate={{ rotateY: 0, opacity: 1 }}
                                    exit={{ rotateY: 80, opacity: 0 }}
                                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                                    className={`relative min-h-[180px] rounded-2xl overflow-hidden flex flex-col justify-between gap-2 p-5 text-left border-2 shadow-sm transition-colors ${wordCardTheme.frontBorderClass} ${wordCardTheme.frontHoverBorderClass} ${wordCardTheme.frontSurfaceClass}`}
                                  >
                                    <UnitFlipCardBackdrop
                                      unit={displayedWordWallUnit}
                                      side="front"
                                      variant="grid"
                                    />
                                    <div className="relative z-10 flex items-center justify-between gap-2 text-[11px] font-semibold tracking-wide text-[#475467]">
                                      <span>Key Term · {displayedWordWallUnit.yearGroup}</span>
                                      <RotateCw className={`h-3.5 w-3.5 ${wordCardTheme.frontAccentTextClass}`} />
                                    </div>
                                    <h2 className="relative z-10 my-2 font-display text-xl font-extrabold text-[#111827]">
                                      {entry.term}
                                    </h2>
                                    <div className={`relative z-10 text-xs font-semibold ${wordCardTheme.frontAccentTextClass}`}>
                                      Tap to flip &amp; reveal meaning
                                    </div>
                                  </motion.div>
                                ) : (
                                  <motion.div
                                    key={`wc-back-${entry.term}`}
                                    initial={{ rotateY: 80, opacity: 0 }}
                                    animate={{ rotateY: 0, opacity: 1 }}
                                    exit={{ rotateY: -80, opacity: 0 }}
                                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                                    className={`relative min-h-[180px] rounded-2xl overflow-hidden flex flex-col justify-between gap-2 p-5 text-left border-2 shadow-sm ${wordCardTheme.backBorderClass} ${wordCardTheme.backSurfaceClass}`}
                                  >
                                    <UnitFlipCardBackdrop
                                      unit={displayedWordWallUnit}
                                      side="back"
                                      variant="grid"
                                    />
                                    <div className={`relative z-10 flex items-center justify-between gap-2 text-[11px] font-semibold tracking-wide ${wordCardTheme.backAccentTextClass}`}>
                                      <span>{entry.term}</span>
                                      <RotateCw className="h-3.5 w-3.5" />
                                    </div>
                                    <p className="relative z-10 my-2 text-sm leading-relaxed text-[#111827] font-medium">
                                      {entry.definition}
                                    </p>
                                    {accessibilityPrefs.arabicGlossary && (() => {
                                      const ar = lookupArabicComputingTerm(entry.term);
                                      if (!ar) return null;
                                      return (
                                        <div
                                          dir="rtl"
                                          lang="ar"
                                          className="relative z-10 rounded-xl border border-amber-300 bg-amber-50/95 px-3 py-1.5 text-right"
                                        >
                                          <div className="flex items-center justify-between gap-2">
                                            <span className="text-sm font-black text-amber-950">{ar.arabic}</span>
                                            <span dir="ltr" className="font-mono text-[10px] font-bold text-amber-800">
                                              {ar.phonetic}
                                            </span>
                                          </div>
                                          <p className="text-[11px] font-medium text-amber-950/90">{ar.simpleArabicDef}</p>
                                        </div>
                                      );
                                    })()}
                                    <div className={`relative z-10 text-xs font-semibold ${wordCardTheme.backAccentTextClass}`}>
                                      Tap to flip back
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          </motion.div>
                        );
                      }

                      return (
                        <motion.div
                          key={entry.term}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: Math.min(idx * 0.03, 0.2), duration: 0.2 }}
                          whileHover={{ y: -3 }}
                          className="studio-card-interactive flex flex-col justify-between p-5"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-3">
                              <h2 className="font-display text-lg font-bold text-slate-900">
                                {entry.term}
                              </h2>
                              <SpeechButton
                                text={`${entry.term}. ${entry.definition}`}
                                label={`Read ${entry.term} aloud`}
                              />
                            </div>
                            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                              {entry.definition}
                            </p>
                            {accessibilityPrefs.arabicGlossary && (() => {
                              const ar = lookupArabicComputingTerm(entry.term);
                              if (!ar) return null;
                              return (
                                <div
                                  dir="rtl"
                                  lang="ar"
                                  className="mt-3 rounded-xl border border-amber-300 bg-amber-50/90 px-3 py-2 text-right"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-sm font-black text-amber-950">{ar.arabic}</span>
                                    <span dir="ltr" className="font-mono text-[10px] font-bold text-amber-800">
                                      {ar.phonetic}
                                    </span>
                                  </div>
                                  <p className="mt-0.5 text-xs font-medium text-amber-950/90">
                                    {ar.simpleArabicDef}
                                  </p>
                                </div>
                              );
                            })()}
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ======================== TAB D: TROPHIES, RANKS & CERTIFICATES ======================== */}
        {activeTab === 'trophies' && <PupilTrophyRoom student={liveStudent} />}

        {/* ======================== TAB E: MY COMPUTING PROFILE ======================== */}
        {activeTab === 'profile' && (
          <PupilProfileView
            student={liveStudent}
            onOpenTrophies={() => setActiveTab('trophies')}
          />
        )}

        {/* ======================== TAB F: MY YEAR GROUP TOOLS & SCRATCH ======================== */}
        {activeTab === 'scratch' && !controls.allowWordWallAndTools && (
          <section className="house-card-blue bg-white p-8 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#2554D4]">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="font-display text-xl font-extrabold text-[#111827]">
              Tools &amp; Guides are Paused by Your Teacher
            </h1>
            <p className="mx-auto max-w-md text-sm text-[#475467]">
              Your teacher has paused the software guides for now. Go back to your lesson pack to carry on.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('pack')}
              className="studio-btn-primary text-xs px-4 py-2"
            >
              Back to My Lesson
            </button>
          </section>
        )}
        {activeTab === 'scratch' && controls.allowWordWallAndTools && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-slate-300 bg-white p-3 shadow-xs">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setToolsSubTab('scratch')}
                  className={
                    toolsSubTab === 'scratch'
                      ? 'studio-tab-active text-xs sm:text-sm px-4 py-2'
                      : 'studio-tab-inactive text-xs sm:text-sm px-4 py-2'
                  }
                >
                  Scratch 3.0 Guide ({liveStudent.yearGroup})
                </button>
                <button
                  type="button"
                  onClick={() => setToolsSubTab('ks2-tools')}
                  className={
                    toolsSubTab === 'ks2-tools'
                      ? 'studio-tab-active text-xs sm:text-sm px-4 py-2'
                      : 'studio-tab-inactive text-xs sm:text-sm px-4 py-2'
                  }
                >
                  My {liveStudent.yearGroup} Software Tools ({pupilYearToolCount})
                </button>
              </div>
              <span className="px-2 text-xs font-semibold text-indigo-900">
                Showing only tools &amp; guides for {liveStudent.yearGroup}
                {activeLesson ? ` · Lesson ${activeLesson.lessonNumber}` : ''}
              </span>
            </div>

            {toolsSubTab === 'scratch' ? (
              <ScratchFullExplorer
                yearGroup={liveStudent.yearGroup}
                activeLesson={activeLesson}
                activeUnit={activeUnit}
              />
            ) : (
              <ComputingToolsFullAtlas
                yearGroup={liveStudent.yearGroup}
                activeLesson={activeLesson}
                activeUnit={activeUnit}
              />
            )}
          </div>
        )}

        {/* ======================== TAB G: DEDICATED GAME HUB (UNLOCKED AFTER LESSON) ======================== */}
        {activeTab === 'games' && (
          <GameHubView
            student={liveStudent}
            lesson={activeLesson}
            unit={activeUnit}
            unitLessons={activeUnitLessons}
            gamification={pupilGamification}
            unlockState={activeLessonUnlock}
            mainTotalScore={awardsProfile.xp}
            rankLevel={awardsProfile.rank.level}
            rankTitle={awardsProfile.rank.title}
            isTeacherPreview={isTeacherPreview}
            onLaunchGame={(gameId) => setActiveGameWindow(gameId)}
            onGoToLessonStep={handleGoToLessonStep}
          />
        )}

        {/* ======================== TAB H: REWARDS PATHWAY, AVIARY & CLASS-ONLY MARKET ======================== */}
        {activeTab === 'aviary' && (
          <AviaryAndMarketView
            db={db}
            student={liveStudent}
            activeLesson={activeLesson}
            activeUnit={activeUnit}
            gamification={pupilGamification}
            onOpenGames={() => setActiveTab('games')}
            onGoToLesson={() => setActiveTab('pack')}
            onGoToTrophies={() => setActiveTab('trophies')}
          />
        )}

        {/* ======================== TAB H2: CREATIVE STUDIO & QATAR HERITAGE LAB ======================== */}
        {activeTab === 'studio' && (
          <CreativeStudioHub
            student={liveStudent}
            onOpenProfile={() => setActiveTab('profile')}
          />
        )}

        {/* ======================== TAB I: STUDENT HELP CENTRE ======================== */}
        {activeTab === 'help' && (
          <PupilHelpHubView
            student={liveStudent}
            teacherName={teacherName}
            allowStudentMessages={controls.allowStudentMessages}
            onGoToLesson={() => setActiveTab('pack')}
            onGoToGames={() => setActiveTab('games')}
            onGoToRewards={() => setActiveTab('aviary')}
            onGoToTrophies={() => setActiveTab('trophies')}
            onOpenMessageTeacher={() => {
              if (controls.allowStudentMessages) {
                setShowTeacherMessageModal(true);
              }
            }}
          />
        )}
        </StageReveal>
        </Suspense>
        </ErrorBoundary>
      </main>

      {/* Assigned Help Pack Modal */}
      {openHelpModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-2 sm:p-4 backdrop-blur-xs"
          onClick={() => setOpenHelpModal(null)}
          role="dialog"
          aria-modal="true"
          aria-label={openHelpModal.card?.title ?? openHelpModal.assigned.aidTitle}
        >
          <div
            className="studio-card flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 bg-amber-50/75 px-4 sm:px-5 py-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-amber-900 truncate">
                  From {teacherName}
                </p>
                <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 truncate">
                  {openHelpModal.card?.title ?? openHelpModal.assigned.aidTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpenHelpModal(null)}
                aria-label="Close help sheet"
                className="studio-btn-secondary p-1.5 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-5 py-4 space-y-4">
              {openHelpModal.assigned.teacherNote && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-sm text-indigo-950">
                  <strong className="font-semibold">Teacher Note: </strong>
                  {openHelpModal.assigned.teacherNote}
                </div>
              )}

              {openHelpModal.card ? (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm sm:text-base leading-relaxed text-slate-700">
                      {openHelpModal.card.summary}
                    </p>
                    <SpeechButton
                      text={`${openHelpModal.card.title}. ${openHelpModal.card.summary}. ${openHelpModal.card.steps.join('. ')}`}
                      label="Read help sheet aloud"
                    />
                  </div>

                  <ol className="space-y-2.5">
                    {openHelpModal.card.steps.map((step, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm text-slate-800"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-800 font-mono text-xs font-bold text-white">
                          {i + 1}
                        </span>
                        <span className="leading-relaxed">{step}</span>
                      </li>
                    ))}
                  </ol>

                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs sm:text-sm text-emerald-950">
                    <strong className="font-semibold">Tip: </strong>
                    {openHelpModal.card.printableTip}
                  </div>
                </>
              ) : (
                <p className="text-sm text-slate-600">
                  Look at this week’s Step-by-Step Guide and Example inside your Weekly Learning Pack.
                </p>
              )}
            </div>

            <div className="shrink-0 flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 sm:px-5 py-3 no-print">
              <button
                type="button"
                onClick={() => {
                  const title = openHelpModal.card?.title ?? openHelpModal.assigned.aidTitle;
                  const subtitle = `${SCHOOL_INFO.schoolName} · Assigned by ${teacherName} · ${liveStudent.yearGroup} (${liveStudent.className})`;
                  const noteHtml = openHelpModal.assigned.teacherNote
                    ? `<div class="print-note"><strong>Note from ${escapePrintHtml(teacherName)}:</strong> ${escapePrintHtml(openHelpModal.assigned.teacherNote)}</div>`
                    : '';
                  const cardHtml = openHelpModal.card
                    ? `
                      <div class="print-card">
                        <p style="margin:0;font-size:14px;">${escapePrintHtml(openHelpModal.card.summary)}</p>
                      </div>
                      <ol class="print-steps">
                        ${openHelpModal.card.steps
                          .map(
                            (step, idx) =>
                              `<li><span class="print-step-num">${idx + 1}</span><span>${escapePrintHtml(step)}</span></li>`
                          )
                          .join('')}
                      </ol>
                      <div class="print-tip"><strong>Helpful Reminder:</strong> ${escapePrintHtml(openHelpModal.card.printableTip)}</div>
                    `
                    : `<div class="print-card"><p style="margin:0;font-size:14px;">Look at this week's Step-by-Step Guide and Example inside your Weekly Learning Pack.</p></div>`;
                  printHtmlDocument({
                    title,
                    subtitle,
                    bodyHtml: `${noteHtml}${cardHtml}`,
                    strictPrintOnly: true,
                  });
                }}
                className="studio-btn-secondary text-xs px-3 py-2"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
              <button
                type="button"
                onClick={() => {
                  dataService.markAssignedAidOpened(openHelpModal.assigned.id, liveStudent.code);
                  setOpenHelpModal(null);
                }}
                className="studio-btn-primary text-xs px-4 py-2"
              >
                <Check className="h-4 w-4" />
                Got It
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Student Notifications Modal (strictly scoped to this pupil / class / year) */}
      <PupilNotificationsModal
        open={showNotificationsModal}
        onClose={() => setShowNotificationsModal(false)}
        student={liveStudent}
        onOpenTeacherMessages={() => setShowTeacherMessageModal(true)}
        onOpenTrophies={() => setActiveTab('trophies')}
        onOpenWeeklyPack={() => setActiveTab('pack')}
      />

      {/* Private 1-to-1 Student -> Teacher Message Modal (zero peer-to-peer messaging) */}
      <PupilTeacherMessageModal
        open={showTeacherMessageModal}
        onClose={() => setShowTeacherMessageModal(false)}
        student={liveStudent}
        activeLesson={activeLesson}
      />

      {/* Persistent Scrollable Child Game Window (Maximise, Minimise & Close — stays alive across tabs!) */}
      {activeGameWindow && (
        <GameChildWindow
          title={
            activeGameWindow === 'bugbuster'
              ? 'Bug Buster Defence'
              : activeGameWindow === 'skydash'
                ? 'Sky Dash · Cloud Speed Track'
                : activeGameWindow === 'vault'
                  ? 'Royal Vault Heist'
                  : activeGameWindow === 'maze-runner'
                    ? 'Algorithm Maze Runner'
                    : activeGameWindow === 'phish-guard'
                      ? 'Phish or Safe? Cyber Blitz'
                      : activeGameWindow === 'binary-blitz'
                        ? 'Binary Blitz'
                        : 'Treasure Hunt Island'
          }
          subtitle="Scroll inside this game window · Minimise to check your lesson without losing your score"
          accent={
            activeGameWindow === 'bugbuster' || activeGameWindow === 'binary-blitz'
              ? 'green'
              : activeGameWindow === 'skydash' || activeGameWindow === 'maze-runner'
                ? 'blue'
                : activeGameWindow === 'vault' || activeGameWindow === 'phish-guard'
                  ? 'red'
                  : 'yellow'
          }
          gameBestScore={
            activeGameWindow === 'bugbuster'
              ? pupilGamification.gameHighScores.bugBuster
              : activeGameWindow === 'skydash'
                ? pupilGamification.gameHighScores.skyDash
                : activeGameWindow === 'vault'
                  ? pupilGamification.gameHighScores.vaultHeist
                  : activeGameWindow === 'maze-runner'
                    ? pupilGamification.gameHighScores.mazeRunner ?? 0
                    : activeGameWindow === 'phish-guard'
                      ? pupilGamification.gameHighScores.phishGuard ?? 0
                      : activeGameWindow === 'binary-blitz'
                        ? pupilGamification.gameHighScores.binaryBlitz ?? 0
                        : pupilGamification.gameHighScores.treasureHunt
          }
          mainTotalScore={awardsProfile.xp}
          rankLevel={awardsProfile.rank.level}
          onClose={() => setActiveGameWindow(null)}
        >
          <ErrorBoundary resetKey={activeGameWindow} inline sectionLabel="Arcade Mini-Game">
            <Suspense
              fallback={
                <div className="p-10 text-center text-sm font-bold text-slate-500">
                  Loading game arena…
                </div>
              }
            >
              {activeGameWindow === 'bugbuster' && (
                <BugBusterDefenseGame
                  student={liveStudent}
                  gamification={{ ...pupilGamification, abilityTier: preferredGameTier }}
                  questions={gameWindowQuestions}
                  mainTotalScore={awardsProfile.xp}
                  onBack={() => setActiveGameWindow(null)}
                />
              )}
              {activeGameWindow === 'skydash' && (
                <SkyDashGame
                  student={liveStudent}
                  gamification={{ ...pupilGamification, abilityTier: preferredGameTier }}
                  questions={gameWindowQuestions}
                  mainTotalScore={awardsProfile.xp}
                  onBack={() => setActiveGameWindow(null)}
                />
              )}
              {activeGameWindow === 'vault' && (
                <VaultHeistGame
                  student={liveStudent}
                  gamification={{ ...pupilGamification, abilityTier: preferredGameTier }}
                  questions={gameWindowQuestions}
                  mainTotalScore={awardsProfile.xp}
                  onBack={() => setActiveGameWindow(null)}
                />
              )}
              {activeGameWindow === 'treasure' && (
                <TreasureHuntGame
                  student={liveStudent}
                  gamification={{ ...pupilGamification, abilityTier: preferredGameTier }}
                  questions={gameWindowQuestions}
                  mainTotalScore={awardsProfile.xp}
                  onBack={() => setActiveGameWindow(null)}
                />
              )}
              {activeGameWindow === 'maze-runner' && (
                <AlgorithmMazeRunnerGame
                  student={liveStudent}
                  bestScore={pupilGamification.gameHighScores.mazeRunner ?? 0}
                  mainTotalScore={awardsProfile.xp}
                  onBack={() => setActiveGameWindow(null)}
                />
              )}
              {activeGameWindow === 'phish-guard' && (
                <PhishOrSafeGame
                  student={liveStudent}
                  bestScore={pupilGamification.gameHighScores.phishGuard ?? 0}
                  mainTotalScore={awardsProfile.xp}
                  onBack={() => setActiveGameWindow(null)}
                />
              )}
              {activeGameWindow === 'binary-blitz' && (
                <BinaryBlitzGame
                  student={liveStudent}
                  bestScore={pupilGamification.gameHighScores.binaryBlitz ?? 0}
                  mainTotalScore={awardsProfile.xp}
                  onBack={() => setActiveGameWindow(null)}
                />
              )}
            </Suspense>
          </ErrorBoundary>
        </GameChildWindow>
      )}

      {/* Visual Computing Badges Dock — scoped to Rewards Hub so My Lesson stays calm */}
      {!activeGameWindow && isRewardsHub && (
        <PupilBadgeDock
          student={liveStudent}
          badges={awardsProfile.badges}
          allowPrinting={controls.allowPrintingCertificates}
          onOpenTrophyRoom={() => setActiveTab('trophies')}
        />
      )}

      {/* Automatic Cinematic Popup When Birds Unlock a New Profile Theme / Text Effect / Button Style */}
      {!activeGameWindow && activeTab !== 'aviary' && unseenProfilePerks.length > 0 && (
        <CinematicRewardModal
          payload={{
            kind: 'feature',
            perk: unseenProfilePerks[0],
            pupilDisplayName: greetingName,
            moreCount: unseenProfilePerks.length - 1,
          }}
          onEquipFeature={handleEquipUnlockedFeature}
          onClose={() => handleMarkFeatureSeen(unseenProfilePerks[0].id)}
        />
      )}
    </div>
  );
}

const RAG_SPARKLE_VECTORS = [
  { x: -24, y: -22, scale: 1, delay: 0, star: true },
  { x: 26, y: -20, scale: 0.92, delay: 0.03, star: false },
  { x: -30, y: 4, scale: 0.85, delay: 0.05, star: false },
  { x: 32, y: 6, scale: 1.05, delay: 0.02, star: true },
  { x: -18, y: 24, scale: 0.88, delay: 0.07, star: false },
  { x: 22, y: 22, scale: 0.95, delay: 0.04, star: true },
  { x: 0, y: -28, scale: 1.1, delay: 0.01, star: true },
  { x: 4, y: 28, scale: 0.8, delay: 0.08, star: false },
];

function RagChoiceButton({
  rating,
  selected,
  verified,
  celebrateSeq,
  onClick,
}: {
  rating: RagRating;
  selected: boolean;
  verified: boolean;
  celebrateSeq?: number | null;
  onClick: () => void;
}) {
  const config = {
    red: {
      symbol: '?',
      title: 'I need help',
      badgeLabel: 'Red',
      idle: 'border-rose-400 bg-rose-50 text-slate-900 hover:border-rose-600 hover:bg-rose-100',
      active: 'border-rose-700 bg-rose-600 text-white ring-2 ring-rose-300 ring-offset-2 ring-offset-white shadow-sm',
      circleIdle: 'bg-rose-600 text-white',
      circleActive: 'bg-white/20 text-white',
      haloBorder: 'border-rose-400/80',
      sparklePrimary: '#FDA4AF',
      sparkleSecondary: '#FDE68A',
      sheen: 'from-transparent via-white/35 to-transparent',
    },
    amber: {
      symbol: '~',
      title: "I'm getting there",
      badgeLabel: 'Amber',
      idle: 'border-amber-400 bg-amber-50 text-slate-900 hover:border-amber-600 hover:bg-amber-100',
      active: 'border-amber-600 bg-amber-400 text-slate-950 ring-2 ring-amber-300 ring-offset-2 ring-offset-white shadow-sm',
      circleIdle: 'bg-amber-400 text-slate-950',
      circleActive: 'bg-slate-950/15 text-slate-950',
      haloBorder: 'border-amber-400/90',
      sparklePrimary: '#F59E0B',
      sparkleSecondary: '#FEF3C7',
      sheen: 'from-transparent via-white/45 to-transparent',
    },
    green: {
      symbol: '✓',
      title: "I've got it!",
      badgeLabel: 'Green',
      idle: 'border-emerald-400 bg-emerald-50 text-slate-900 hover:border-emerald-600 hover:bg-emerald-100',
      active: 'border-emerald-700 bg-emerald-600 text-white ring-2 ring-emerald-300 ring-offset-2 ring-offset-white shadow-sm',
      circleIdle: 'bg-emerald-600 text-white',
      circleActive: 'bg-white/20 text-white',
      haloBorder: 'border-emerald-400/90',
      sparklePrimary: '#FBBF24',
      sparkleSecondary: '#6EE7B7',
      sheen: 'from-transparent via-amber-100/45 to-transparent',
    },
  }[rating];

  const isCelebrating = Boolean(celebrateSeq);

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      whileTap={{ scale: 0.975 }}
      animate={isCelebrating ? { scale: [1, 1.045, 0.992, 1] } : { scale: 1 }}
      transition={{ duration: 0.46, ease: [0.22, 1, 0.36, 1] }}
      className={`rag-tactile relative flex min-h-[54px] items-center gap-3.5 rounded-xl border-2 px-4 py-3 text-left text-sm font-bold ${
        selected ? config.active : config.idle
      } ${selected && verified ? 'verified-gold-ring' : ''}`}
    >
      {/* Expanding luminous aura ring on save */}
      {isCelebrating && (
        <motion.span
          key={`halo-${celebrateSeq}`}
          aria-hidden="true"
          initial={{ opacity: 0.85, scale: 0.97 }}
          animate={{ opacity: 0, scale: 1.08 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className={`pointer-events-none absolute -inset-1 rounded-[14px] border-2 ${config.haloBorder}`}
        />
      )}

      {/* Subtle diagonal gloss sweep clipped cleanly inside button */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[10px]"
      >
        {isCelebrating && (
          <motion.span
            key={`sheen-${celebrateSeq}`}
            initial={{ x: '-130%', opacity: 0 }}
            animate={{ x: '160%', opacity: [0, 0.75, 0] }}
            transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
            className={`absolute inset-y-0 w-1/2 -skew-x-18 bg-gradient-to-r ${config.sheen}`}
          />
        )}
      </span>

      {/* Circular RAG symbol badge with joyful micro-sparkle burst */}
      <span className="relative flex h-8 w-8 shrink-0 items-center justify-center">
        {isCelebrating && (
          <span
            key={`burst-${celebrateSeq}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 overflow-visible"
          >
            {RAG_SPARKLE_VECTORS.map((particle, idx) => (
              <motion.span
                key={idx}
                initial={{ opacity: 0, x: 0, y: 0, scale: 0, rotate: 0 }}
                animate={{
                  opacity: [0, 1, 1, 0],
                  x: particle.x,
                  y: particle.y,
                  scale: [0, particle.scale, particle.scale * 0.7, 0],
                  rotate: particle.star ? [0, 90, 160] : [0, 45],
                }}
                transition={{
                  duration: rating === 'green' ? 0.68 : 0.56,
                  delay: particle.delay,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="absolute left-1/2 top-1/2 -ml-1.5 -mt-1.5 flex h-3 w-3 items-center justify-center"
              >
                {particle.star ? (
                  <svg
                    viewBox="0 0 12 12"
                    className="h-3 w-3 drop-shadow-[0_1px_2px_rgba(15,23,42,0.18)]"
                    fill={idx % 2 === 0 ? config.sparklePrimary : config.sparkleSecondary}
                  >
                    <path d="M6 0.5L7.4 4.6L11.5 6L7.4 7.4L6 11.5L4.6 7.4L0.5 6L4.6 4.6Z" />
                  </svg>
                ) : (
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor:
                        idx % 2 === 0 ? config.sparkleSecondary : config.sparklePrimary,
                    }}
                  />
                )}
              </motion.span>
            ))}
          </span>
        )}

        <motion.span
          key={isCelebrating ? `icon-${celebrateSeq}` : 'icon-idle'}
          aria-hidden="true"
          initial={isCelebrating ? { scale: 0.78, rotate: rating === 'green' ? -16 : -6 } : false}
          animate={
            isCelebrating
              ? { scale: [0.78, 1.24, 0.96, 1], rotate: rating === 'green' ? [-16, 10, 0] : [0, 0] }
              : { scale: 1, rotate: 0 }
          }
          transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
          className={`relative z-0 flex h-8 w-8 items-center justify-center rounded-full font-mono text-base font-bold shadow-xs ${
            selected ? config.circleActive : config.circleIdle
          }`}
        >
          {config.symbol}
        </motion.span>
      </span>

      <div className="relative z-0 min-w-0 flex-1">
        <div className="truncate leading-tight">{config.title}</div>
        <div
          className={`text-[11px] font-medium ${
            selected
              ? rating === 'amber'
                ? 'text-slate-900/75'
                : 'text-white/85'
              : 'text-slate-500'
          }`}
        >
          {config.badgeLabel}
        </div>
      </div>

      {/* Subtle right-side check confirmation wink when freshly saved */}
      <AnimatePresence>
        {isCelebrating && (
          <motion.span
            key={`wink-${celebrateSeq}`}
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.75 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            aria-hidden="true"
            className={`relative z-0 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
              rating === 'amber'
                ? 'bg-slate-950/12 text-slate-950'
                : 'bg-white/22 text-white'
            }`}
          >
            <Check className="h-3 w-3 stroke-[3]" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

function RagStatusChip({
  rating,
  verified,
  celebrateSeq,
}: {
  rating: RagRating | null;
  verified: boolean;
  celebrateSeq?: number | null;
}) {
  if (!rating) {
    return <span className="text-xs text-slate-400">Not rated</span>;
  }

  const styles = {
    red: 'border-rose-300 bg-rose-50 text-rose-700',
    amber: 'border-amber-300 bg-amber-50 text-amber-800',
    green: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  }[rating];

  const symbol = rating === 'red' ? '?' : rating === 'amber' ? '~' : '✓';
  const label = rating === 'red' ? 'Red' : rating === 'amber' ? 'Amber' : 'Green';
  const isCelebrating = Boolean(celebrateSeq);

  return (
    <motion.span
      key={isCelebrating ? `chip-${celebrateSeq}` : 'chip-idle'}
      initial={isCelebrating ? { scale: 0.88 } : false}
      animate={isCelebrating ? { scale: [0.88, 1.12, 1] } : { scale: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={`relative inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold ${styles} ${
        verified ? 'verified-gold-ring' : ''
      }`}
    >
      {isCelebrating && (
        <motion.span
          aria-hidden="true"
          initial={{ opacity: 0.9, scale: 0.95 }}
          animate={{ opacity: 0, scale: 1.3 }}
          transition={{ duration: 0.62, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none absolute -inset-1 rounded-xl border-2 border-emerald-400"
        />
      )}
      <span className="font-mono font-bold">{symbol}</span>
      <span>{label}</span>
    </motion.span>
  );
}
