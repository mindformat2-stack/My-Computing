import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Bug,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Egg,
  ExternalLink,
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
  ShieldAlert,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  formatShortQatarDate,
  getEffectiveTermContext,
  resolveTermSchedule,
} from '../../data/academicCalendar';
import { KS2_TOOL_GUIDES } from '../../data/ks2ToolsLibrary';
import { isScratchUnit } from '../../data/scratchVisualLibrary';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useLessonAudio } from '../../hooks/useLessonAudio';
import { useRewardQueue } from '../../hooks/useRewardQueue';
import { useScrollToTop } from '../../hooks/useScrollToTop';
import { dataService, useAfLDatabase } from '../../services/dataService';
import { useOpenBugCount } from '../../services/domain';
import type {
  AssignedAid,
  PupilAccessibilityPrefs,
  RagRating,
  Student,
  TeachingAidCard,
  TermId,
  VirtualPushedActivity,
} from '../../types/afl';
import { getPupilFirstName } from '../../utils/aflHelpers';
import { computePupilAwardsProfile } from '../../utils/awardsAndLabHelpers';
import {
  isFocusSignalVisibleToPupil,
  resolveEffectiveOutOfHoursAccess,
  sortAllUnitsForYear,
  sortUnitsForTerm,
} from '../../utils/classroomGovernance';
import { requestSafeFullscreen } from '../../utils/gameTopicFilter';
import { IP_COPYRIGHT } from '../../utils/ipProtection';
import { buildCurriculumQuestionsForLesson } from '../../utils/magicalBirds';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { getSchoolHouseMeta, sanitiseTeacherProfile } from '../../utils/profileHelpers';
import {
  getUnseenProfileUnlocks,
  resolveEquippedProfileEffects,
  type ProfilePerkDefinition,
} from '../../utils/profileUnlocks';
import { isSchoolInSessionNow } from '../../utils/schoolTimetableEngine';
import { getYearTheme } from '../../utils/yearTheme';
import { ErrorBoundary } from '../shared/ErrorBoundary';
import { LessonPresentationDeck } from '../shared/LessonPresentationDeck';
import { StageReveal } from '../shared/MotionPrimitives';
import { ProfileAvatar } from '../shared/ProfileAvatar';
import { HouseStyleIcon, SchoolBrandMark } from '../shared/SchoolBrandMark';
import { SpeechButton } from '../shared/SpeechButton';
import { TopicPlaceholderScene } from '../shared/TopicPlaceholderScene';
import { AiStudyCoach } from './AiStudyCoach';
import { CinematicRewardModal } from './CinematicRewardModal';
import { type ActiveGameId, GameHubView } from './GameHubView';
import { GameChildWindow } from './games/GameChildWindow';
import { HomeModePanel } from './HomeModePanel';
import { HomeLearningPackView, type PackCategory } from './HomeLearningPackView';
import { MiniGameEngine } from './MiniGameEngine';
import { PupilAdaptiveFeedbackPanel } from './PupilAdaptiveFeedbackPanel';
import { PupilAssignedHelpModal } from './PupilAssignedHelpModal';
import { PupilBadgeDock } from './PupilBadgeDock';
import { PupilHelpHubView } from './PupilHelpHubView';
import { PupilLabStarterAndBugJournal } from './PupilLabStarterAndBugJournal';
import {
  getStudentScopedNotifications,
  PupilNotificationsModal,
  PupilTeacherMessageModal,
} from './PupilMessagesAndNotifications';
import { PupilMissionControlView } from './PupilMissionControlView';
import { PupilToolsHubView } from './PupilToolsHubView';
import { PupilUnitJourneyView } from './PupilUnitJourneyView';
import { PupilVirtualClassroomBar } from './PupilVirtualClassroomBar';
import { PupilWordWallView } from './PupilWordWallView';
import { AutoLockCountdown, RagChoiceButton } from './RagControls';
import { SpacedRetrievalAndParsonsCard } from './SpacedRetrievalAndParsonsCard';

const AchievementGalleryView = lazy(() =>
  import('./AchievementGalleryView').then((m) => ({ default: m.AchievementGalleryView }))
);
const AviaryAndMarketView = lazy(() =>
  import('./AviaryAndMarketView').then((m) => ({ default: m.AviaryAndMarketView }))
);
const CreativeStudioHub = lazy(() =>
  import('./CreativeStudioHub').then((m) => ({ default: m.CreativeStudioHub }))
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
  | 'gallery'
  | 'journey'
  | 'wordwall'
  | 'trophies'
  | 'scratch'
  | 'studio'
  | 'profile'
  | 'help';
type LessonSubTab = 'learn' | 'presentation' | 'checkin';
type ToolsSubTab = 'scratch' | 'ks2-tools';

const VALID_PUPIL_TABS: readonly PupilTab[] = [
  'pack',
  'games',
  'aviary',
  'gallery',
  'journey',
  'wordwall',
  'trophies',
  'scratch',
  'studio',
  'profile',
  'help',
];
const VALID_LESSON_SUBTABS: readonly LessonSubTab[] = ['learn', 'presentation', 'checkin'];

function parsePupilHashRoute(studentCode: string): {
  tab: PupilTab | null;
  subTab: LessonSubTab | null;
} {
  try {
    const parts = window.location.hash.replace(/^#\/?/, '').split('/');
    if (parts[0] === 'pupil' && parts[1] === studentCode) {
      const tab = VALID_PUPIL_TABS.includes(parts[2] as PupilTab) ? (parts[2] as PupilTab) : null;
      const subTab = VALID_LESSON_SUBTABS.includes(parts[3] as LessonSubTab)
        ? (parts[3] as LessonSubTab)
        : null;
      return { tab, subTab };
    }
  } catch {
    // Ignore hash parse issues
  }
  return { tab: null, subTab: null };
}

interface PupilPortalProps {
  student: Student;
  onLockLogout: (reason?: string) => void;
  isTeacherPreview?: boolean;
  onReturnToTeacher?: () => void;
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

  const [activeTab, setActiveTabState] = useState<PupilTab>(
    () => parsePupilHashRoute(student.code).tab ?? 'pack'
  );
  const [lessonSubTab, setLessonSubTabState] = useState<LessonSubTab>(
    () => parsePupilHashRoute(student.code).subTab ?? 'learn'
  );
  const isPoppingHistoryRef = useRef(false);

  const pushPupilHistory = useCallback(
    (nextTab: PupilTab, nextSubTab: LessonSubTab) => {
      try {
        const nextHash =
          nextTab === 'pack'
            ? `#/pupil/${student.code}/${nextTab}/${nextSubTab}`
            : `#/pupil/${student.code}/${nextTab}`;
        if (!isPoppingHistoryRef.current && window.location.hash !== nextHash) {
          const base = `${window.location.pathname}${window.location.search}`;
          window.history.pushState({ pupilTab: nextTab, pupilSubTab: nextSubTab }, '', `${base}${nextHash}`);
        }
      } catch {
        // Ignore restricted history frames
      }
    },
    [student.code]
  );

  const navigatePupilRoute = useCallback(
    (nextTab: PupilTab, nextSubTab?: LessonSubTab) => {
      const resolvedSubTab = nextSubTab ?? lessonSubTab;
      setActiveTabState(nextTab);
      if (nextSubTab !== undefined) {
        setLessonSubTabState(nextSubTab);
      }
      pushPupilHistory(nextTab, resolvedSubTab);
    },
    [lessonSubTab, pushPupilHistory]
  );

  const setActiveTab = useCallback(
    (next: PupilTab) => {
      setActiveTabState(next);
      pushPupilHistory(next, lessonSubTab);
    },
    [lessonSubTab, pushPupilHistory]
  );

  const setLessonSubTab = useCallback(
    (next: LessonSubTab) => {
      setLessonSubTabState(next);
      pushPupilHistory(activeTab, next);
    },
    [activeTab, pushPupilHistory]
  );

  useEffect(() => {
    try {
      const expectedPrefix = `#/pupil/${student.code}/`;
      if (!window.location.hash.startsWith(expectedPrefix)) {
        const base = `${window.location.pathname}${window.location.search}`;
        const initialHash =
          activeTab === 'pack'
            ? `#/pupil/${student.code}/pack/${lessonSubTab}`
            : `#/pupil/${student.code}/${activeTab}`;
        window.history.replaceState({ pupilTab: activeTab, pupilSubTab: lessonSubTab }, '', `${base}${initialHash}`);
      }
    } catch {
      // Ignore restricted frames
    }
    const handleHistoryPop = () => {
      const parsed = parsePupilHashRoute(student.code);
      if (parsed.tab) {
        isPoppingHistoryRef.current = true;
        setActiveTabState(parsed.tab);
        if (parsed.subTab) setLessonSubTabState(parsed.subTab);
        window.setTimeout(() => {
          isPoppingHistoryRef.current = false;
        }, 0);
      }
    };
    window.addEventListener('popstate', handleHistoryPop);
    window.addEventListener('hashchange', handleHistoryPop);
    return () => {
      window.removeEventListener('popstate', handleHistoryPop);
      window.removeEventListener('hashchange', handleHistoryPop);
    };
  }, [student.code]);

  const [toolsSubTab, setToolsSubTab] = useState<ToolsSubTab>('scratch');
  const initialClassLessonTerm = (() => {
    const cs = db.classStates.find((c) => c.className === liveStudent.className);
    if (!cs?.activeLessonId) return termContext.currentTerm;
    const lesson = db.lessons.find((l) => l.id === cs.activeLessonId);
    const unit = lesson ? db.units.find((u) => u.id === lesson.unitId) : null;
    if (
      unit &&
      !unit.isArchived &&
      unit.yearGroup === liveStudent.yearGroup &&
      (unit.term === termContext.currentTerm ||
        termContext.pastTerms.includes(unit.term as TermId) ||
        db.settings.schedule.unlockMode === 'manual')
    ) {
      return unit.term as TermId;
    }
    return termContext.currentTerm;
  })();
  const [selectedTerm, setSelectedTerm] = useState<TermId>(initialClassLessonTerm);
  const [fallbackTermOverride, setFallbackTermOverride] = useState<TermId | null>(null);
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
  const [rulerY, setRulerY] = useState<number>(220);

  const [audioMuted, setAudioMuted] = useState(() => magicSoundFx.isMuted());

  useEffect(() => {
    magicSoundFx.setTeacherSilentLab(Boolean(db.settings.schedule.mutePupilAudio));
    setAudioMuted(magicSoundFx.isMuted());
  }, [db.settings.schedule.mutePupilAudio]);

  useEffect(() => {
    return magicSoundFx.subscribe(() => setAudioMuted(magicSoundFx.isMuted()));
  }, []);

  const accessibilityPrefs: PupilAccessibilityPrefs = useMemo(
    () => ({
      readingFriendly: Boolean(liveStudent.profile?.accessibility?.readingFriendly),
      highContrast: Boolean(liveStudent.profile?.accessibility?.highContrast),
      reducedMotion: Boolean(liveStudent.profile?.accessibility?.reducedMotion),
      arabicGlossary: Boolean(liveStudent.profile?.accessibility?.arabicGlossary),
      calmFocusMode: Boolean(liveStudent.profile?.accessibility?.calmFocusMode),
      readingOverlay: liveStudent.profile?.accessibility?.readingOverlay ?? 'none',
      readingRuler: Boolean(liveStudent.profile?.accessibility?.readingRuler),
      extraTimeNoPressure: Boolean(liveStudent.profile?.accessibility?.extraTimeNoPressure),
    }),
    [liveStudent.profile?.accessibility]
  );

  useEffect(() => {
    if (!accessibilityPrefs.readingRuler) return;
    const onMove = (e: PointerEvent) => setRulerY(e.clientY);
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [accessibilityPrefs.readingRuler]);

  const updateAccessibilityPrefs = (patch: Partial<PupilAccessibilityPrefs>) => {
    const nextPrefs: PupilAccessibilityPrefs = {
      ...accessibilityPrefs,
      ...patch,
    };
    dataService.updateStudentProfile(liveStudent.code, {
      ...(liveStudent.profile ?? {}),
      accessibility: nextPrefs,
    });
  };

  const toggleAccessibilityPref = (
    key: Exclude<keyof PupilAccessibilityPrefs, 'readingOverlay'>
  ) => {
    updateAccessibilityPrefs({ [key]: !accessibilityPrefs[key] });
  };

  const pushedFocusSignal = db.settings.schedule.pushedFocusSignal ?? null;
  const teacherProfile = useMemo(
    () => sanitiseTeacherProfile(db.settings.teacherProfile),
    [db.settings.teacherProfile]
  );
  const teacherName = teacherProfile.displayName;
  const examLockdown = db.settings.schedule.examLockdownClasses?.[liveStudent.className] ?? null;
  const isExamLocked = Boolean(examLockdown?.active);
  const homeModeSettings = useMemo(
    () => dataService.getHomeModeSettings(),
    [db.settings.schedule.homeModeSettings]
  );
  const uiLayout = useMemo(
    () => dataService.getUiLayoutSettings(),
    [db.settings.schedule.uiLayoutSettings]
  );
  const isMissionControlLayout = uiLayout.studentLayout !== 'classic';
  const schoolHoursStatus = useMemo(
    () => isSchoolInSessionNow(db.settings.schedule.schoolBellSchedule, liveNow),
    [db.settings.schedule.schoolBellSchedule, liveNow]
  );
  const outOfHoursAccess = useMemo(
    () =>
      resolveEffectiveOutOfHoursAccess({
        homeModeSettings,
        className: liveStudent.className,
        inSchoolHours: schoolHoursStatus.inSchoolHours,
      }),
    [homeModeSettings, liveStudent.className, schoolHoursStatus.inSchoolHours]
  );
  const isHomeMode = outOfHoursAccess.isOutOfHours;
  const restrictToCurrentLesson = outOfHoursAccess.restrictToCurrentLesson;
  const activePushedFocusSignal = useMemo(() => {
    if (
      !isFocusSignalVisibleToPupil({
        signal: pushedFocusSignal,
        className: liveStudent.className,
        isHomeMode,
        inSchoolHours: schoolHoursStatus.inSchoolHours,
        nowDate: liveNow,
      })
    ) {
      return null;
    }
    return pushedFocusSignal;
  }, [pushedFocusSignal, liveStudent.className, isHomeMode, schoolHoursStatus.inSchoolHours, liveNow]);

  const eSafetyPledgeKey = `mycomputing_home_esafety_${liveStudent.code}_${new Date().toISOString().slice(0, 10)}`;
  const [homePledgeConfirmed, setHomePledgeConfirmed] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(eSafetyPledgeKey) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    dataService.logPupilActivity({
      student: liveStudent,
      mode: isHomeMode ? 'home' : 'school',
      activityType: 'login',
      detail: isHomeMode
        ? `Started Home Practice session (${schoolHoursStatus.reason})`
        : 'Signed into School Computing Lab session',
      eSafetyConfirmed: isHomeMode ? homePledgeConfirmed : true,
      qatarTimeLabel: schoolHoursStatus.qatarTimeLabel,
    });
    // Log once per pupil sign-in / mode switch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveStudent.code, isHomeMode]);

  const controls = useMemo(
    () => {
      const base = dataService.getEffectiveControlsForClass(liveStudent.className);
      if (isExamLocked) {
        return {
          ...base,
          allowGames: false,
          allowBirdTrading: false,
          allowMarketShop: false,
        };
      }
      if (isHomeMode && homeModeSettings.pauseSocialTradingAtHome) {
        return {
          ...base,
          allowBirdTrading: false,
        };
      }
      return base;
    },
    [
      db.settings.schedule.teacherControls,
      liveStudent.className,
      isExamLocked,
      isHomeMode,
      homeModeSettings.pauseSocialTradingAtHome,
    ]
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

  const {
    activeReward: activeQueuedPerk,
    pendingCount: pendingPerkCount,
    enqueueReward: enqueueProfilePerk,
    dismissReward: dismissQueuedPerk,
  } = useRewardQueue<ProfilePerkDefinition>(1400);

  useEffect(() => {
    if (unseenProfilePerks.length > 0) {
      enqueueProfilePerk(unseenProfilePerks);
    }
  }, [unseenProfilePerks, enqueueProfilePerk]);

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

  // Resolve the teacher's live class lesson from MTP (Curriculum) / STP (Teacher Planning)
  const liveClassState = useMemo(
    () => db.classStates.find((c) => c.className === liveStudent.className) ?? null,
    [db.classStates, liveStudent.className]
  );

  const classActiveLesson = useMemo(() => {
    if (!liveClassState?.activeLessonId) return null;
    const found = db.lessons.find((l) => l.id === liveClassState.activeLessonId) ?? null;
    if (!found) return null;
    const foundUnit = db.units.find((u) => u.id === found.unitId);
    if (!foundUnit || foundUnit.isArchived || foundUnit.yearGroup !== liveStudent.yearGroup) {
      return null;
    }
    return found;
  }, [liveClassState?.activeLessonId, db.lessons, db.units, liveStudent.yearGroup]);

  const classActiveUnit = useMemo(() => {
    if (!classActiveLesson) return null;
    return db.units.find((u) => u.id === classActiveLesson.unitId) ?? null;
  }, [classActiveLesson, db.units]);

  const classActiveTermEligible = useMemo(() => {
    if (!classActiveUnit) return false;
    const t = classActiveUnit.term as TermId;
    return (
      t === termContext.currentTerm ||
      termContext.pastTerms.includes(t) ||
      db.settings.schedule.unlockMode === 'manual'
    );
  }, [classActiveUnit, termContext.currentTerm, termContext.pastTerms, db.settings.schedule.unlockMode]);

  const classActiveTerm: TermId | null = classActiveTermEligible
    ? ((classActiveUnit?.term as TermId) ?? null)
    : null;

  // Keep selectedTerm restricted to current/live-class term when in strict independent home study or when Past Learning is disabled
  useEffect(() => {
    const baseAllowed: TermId[] =
      !restrictToCurrentLesson && controls.allowPastLearning
        ? [termContext.currentTerm, ...termContext.pastTerms]
        : [termContext.currentTerm];
    if (classActiveTerm && !baseAllowed.includes(classActiveTerm)) {
      baseAllowed.push(classActiveTerm);
    }
    if (fallbackTermOverride && !baseAllowed.includes(fallbackTermOverride)) {
      baseAllowed.push(fallbackTermOverride);
    }
    if (!baseAllowed.includes(selectedTerm)) {
      setSelectedTerm(classActiveTerm ?? termContext.currentTerm);
      setShowPastLearning(false);
    }
  }, [
    termContext.currentTerm,
    termContext.pastTerms,
    classActiveTerm,
    fallbackTermOverride,
    selectedTerm,
    controls.allowPastLearning,
    restrictToCurrentLesson,
  ]);

  const isViewingPastTerm = selectedTerm !== (classActiveTerm ?? termContext.currentTerm);
  const availableTerms: TermId[] = useMemo(() => {
    const base: TermId[] =
      !restrictToCurrentLesson && controls.allowPastLearning
        ? [termContext.currentTerm, ...termContext.pastTerms]
        : [termContext.currentTerm];
    if (classActiveTerm && !base.includes(classActiveTerm)) {
      base.push(classActiveTerm);
    }
    if (fallbackTermOverride && !base.includes(fallbackTermOverride)) {
      base.push(fallbackTermOverride);
    }
    return base;
  }, [
    termContext.currentTerm,
    termContext.pastTerms,
    classActiveTerm,
    fallbackTermOverride,
    controls.allowPastLearning,
    restrictToCurrentLesson,
  ]);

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
  const [journeyUnitId, setJourneyUnitId] = useState<string>('');
  const [wordWallUnitId, setWordWallUnitId] = useState<string>('');

  // Only expose units for the current term and earlier Past Learning terms (sorted by teacher displayOrder)
  const yearGroupUnits = useMemo(
    () =>
      sortAllUnitsForYear(db.units, liveStudent.yearGroup).filter((u) =>
        availableTerms.includes(u.term as TermId)
      ),
    [db.units, liveStudent.yearGroup, availableTerms]
  );

  const termScopedUnits = useMemo(
    () => sortUnitsForTerm(db.units, liveStudent.yearGroup, selectedTerm),
    [db.units, liveStudent.yearGroup, selectedTerm]
  );

  const pupilYearToolCount = useMemo(
    () => KS2_TOOL_GUIDES.filter((t) => t.yearGroups.includes(liveStudent.yearGroup)).length,
    [liveStudent.yearGroup]
  );

  // Resolve weekly schedule using live date/time + academic calendar + teacher's custom unit & lesson order
  const termUnitIds = useMemo(() => termScopedUnits.map((u) => u.id), [termScopedUnits]);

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

  // If the teacher has explicitly set a live lesson for this class in MTP / STP, honour that slot as current
  const classActiveSlot = useMemo(() => {
    if (!classActiveLesson || !classActiveUnit || classActiveUnit.term !== selectedTerm) return null;
    return resolvedSlots.find((s) => s.lesson?.id === classActiveLesson.id) ?? null;
  }, [resolvedSlots, classActiveLesson, classActiveUnit, selectedTerm]);

  const currentSlot = useMemo(() => {
    if (
      classActiveSlot &&
      (classActiveSlot.status === 'current' ||
        classActiveSlot.status === 'unlocked' ||
        db.settings.schedule.unlockMode === 'manual')
    ) {
      return classActiveSlot;
    }
    return (
      resolvedSlots.find((s) => s.status === 'current' && s.lesson) ??
      unlockedSlots[unlockedSlots.length - 1] ??
      null
    );
  }, [classActiveSlot, db.settings.schedule.unlockMode, resolvedSlots, unlockedSlots]);

  // If the teacher switches this class's live lesson in MTP / STP while the pupil portal is open, sync immediately
  const prevClassLessonIdRef = useRef<string | null>(classActiveLesson?.id ?? null);
  useEffect(() => {
    const nextId = classActiveLesson?.id ?? null;
    if (nextId && nextId !== prevClassLessonIdRef.current) {
      prevClassLessonIdRef.current = nextId;
      if (classActiveTerm && classActiveTerm !== selectedTerm) {
        setSelectedTerm(classActiveTerm);
      }
      if (classActiveSlot) {
        setSelectedWeekId(classActiveSlot.week.id);
      }
    }
  }, [classActiveLesson?.id, classActiveTerm, selectedTerm, classActiveSlot]);

  // Keep selectedWeekId synced to an unlocked week (or class live week) whenever term switches or on initial load
  useEffect(() => {
    const validCurrent = resolvedSlots.find(
      (s) =>
        s.week.id === selectedWeekId &&
        ((s.status === 'current' || s.status === 'unlocked') ||
          (classActiveSlot && s.week.id === classActiveSlot.week.id)) &&
        s.lesson
    );
    if (!validCurrent) {
      if (currentSlot) {
        setSelectedWeekId(currentSlot.week.id);
      } else {
        setSelectedWeekId('');
      }
    }
  }, [resolvedSlots, selectedWeekId, currentSlot, classActiveSlot]);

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

  const activeSlot = useMemo(() => {
    if (restrictToCurrentLesson) {
      return currentSlot;
    }
    return (
      resolvedSlots.find(
        (s) =>
          s.week.id === selectedWeekId &&
          ((s.status === 'current' || s.status === 'unlocked') ||
            (classActiveSlot && s.week.id === classActiveSlot.week.id))
      ) ?? currentSlot
    );
  }, [resolvedSlots, selectedWeekId, currentSlot, restrictToCurrentLesson, classActiveSlot]);

  const activeLesson =
    forcedLessonObj ??
    activeSlot?.lesson ??
    (classActiveTerm === selectedTerm ? classActiveLesson : null) ??
    null;
  const activeUnit = useMemo(() => {
    if (activeLesson) {
      const found = db.units.find((u) => u.id === activeLesson.unitId);
      if (found) return found;
    }
    return termScopedUnits[0] ?? yearGroupUnits[0] ?? db.units[0];
  }, [activeLesson, db.units, termScopedUnits, yearGroupUnits]);

  // Only auto-scroll to top when switching top-level portal tabs; lesson material buttons scroll directly to their resource stage.
  useScrollToTop([activeTab]);

  const lessonStageRef = useRef<HTMLDivElement | null>(null);
  const ragGoalsRef = useRef<HTMLElement | null>(null);
  const checkinQuizRef = useRef<HTMLElement | null>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const [requestedPackCategory, setRequestedPackCategory] = useState<{
    category: PackCategory;
    nonce: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!activeLesson) return;
    const isSlides = activeTab === 'pack' && lessonSubTab === 'presentation';
    dataService.logPupilActivity({
      student: liveStudent,
      mode: isHomeMode ? 'home' : 'school',
      activityType: isSlides ? 'slides-view' : 'lesson-view',
      detail: isSlides
        ? `Viewed Lesson ${activeLesson.lessonNumber} slides & study helper (${activeLesson.title})`
        : `Opened ${activeTab === 'pack' ? `Lesson ${activeLesson.lessonNumber}: ${activeLesson.title}` : activeTab}`,
      unitId: activeUnit?.id,
      lessonId: activeLesson.id,
      eSafetyConfirmed: isHomeMode ? homePledgeConfirmed : true,
      qatarTimeLabel: schoolHoursStatus.qatarTimeLabel,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, lessonSubTab, activeLesson?.id]);

  const lessonExtraLinks = useMemo(() => {
    const allLinks = db.settings.schedule.schoolExtraResourceLinks ?? [];
    const matching = allLinks.filter(
      (link) =>
        link.visibleToPupils &&
        (link.yearGroup === 'All KS2' || link.yearGroup === liveStudent.yearGroup) &&
        (!link.unitId || link.unitId === activeUnit?.id)
    );
    if (typeof controls.maxPupilResources === 'number') {
      return matching.slice(0, Math.max(0, controls.maxPupilResources));
    }
    return matching;
  }, [
    db.settings.schedule.schoolExtraResourceLinks,
    liveStudent.yearGroup,
    activeUnit?.id,
    controls.maxPupilResources,
  ]);

  // Always re-align Journey & Word Wall units when the pupil's active unit changes so stale topics never linger
  useEffect(() => {
    if (activeUnit?.id) {
      setJourneyUnitId(activeUnit.id);
      setWordWallUnitId(activeUnit.id);
    }
  }, [activeUnit?.id]);

  const displayedJourneyUnit = useMemo(() => {
    if (restrictToCurrentLesson) return activeUnit;
    return yearGroupUnits.find((u) => u.id === journeyUnitId) ?? activeUnit;
  }, [yearGroupUnits, journeyUnitId, activeUnit, restrictToCurrentLesson]);

  const displayedWordWallUnit = useMemo(() => {
    if (restrictToCurrentLesson) return activeUnit;
    return yearGroupUnits.find((u) => u.id === wordWallUnitId) ?? activeUnit;
  }, [yearGroupUnits, wordWallUnitId, activeUnit, restrictToCurrentLesson]);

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

  const openLessonMaterial = (opts: {
    subTab: LessonSubTab;
    scrollTarget?: 'stage' | 'goals' | 'quiz';
    packCategory?: PackCategory;
  }) => {
    navigatePupilRoute('pack', opts.subTab);
    if (opts.subTab === 'presentation' && activeLesson) {
      dataService.markLessonStepCompleted(liveStudent.code, activeLesson.id, 'slidesViewed');
    }
    if (opts.packCategory) {
      setRequestedPackCategory((prev) => ({
        category: opts.packCategory!,
        nonce: (prev?.nonce ?? 0) + 1,
      }));
    }
    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
    }
    scrollTimerRef.current = window.setTimeout(() => {
      const targetEl =
        opts.scrollTarget === 'goals'
          ? ragGoalsRef.current ?? lessonStageRef.current
          : opts.scrollTarget === 'quiz'
            ? checkinQuizRef.current ?? lessonStageRef.current
            : lessonStageRef.current;
      targetEl?.scrollIntoView({
        behavior: accessibilityPrefs.reducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
      scrollTimerRef.current = null;
    }, 80);
  };

  const handleOpenAssignedAid = (assigned: AssignedAid) => {
    if (assigned.aidId.endsWith('-presentation-aid')) {
      dataService.markAssignedAidOpened(assigned.id, liveStudent.code);
      openLessonMaterial({ subTab: 'presentation', scrollTarget: 'stage' });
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
    if (step === 'guide') {
      openLessonMaterial({ subTab: 'learn', scrollTarget: 'stage', packCategory: 'steps' });
    } else if (step === 'goals') {
      openLessonMaterial({ subTab: 'checkin', scrollTarget: 'goals' });
    } else {
      openLessonMaterial({ subTab: 'checkin', scrollTarget: 'quiz' });
    }
  };

  const wordWallUnitLessons = useMemo(() => {
    if (!displayedWordWallUnit) return [];
    return db.lessons
      .filter((l) => l.unitId === displayedWordWallUnit.id)
      .sort((a, b) => a.lessonNumber - b.lessonNumber);
  }, [db.lessons, displayedWordWallUnit]);

  const [missionDrawer, setMissionDrawer] = useState<'starter' | 'bugs' | 'weeks' | null>(null);

  const lessonAudio = useLessonAudio({
    lesson: activeLesson,
    unit: activeUnit,
    includeArabicGlossary: Boolean(accessibilityPrefs.arabicGlossary),
  });

  useEscapeKey(
    Boolean(showAccessibilityMenu || openHelpModal || missionDrawer),
    () => {
      if (showAccessibilityMenu) setShowAccessibilityMenu(false);
      if (openHelpModal) setOpenHelpModal(null);
      if (missionDrawer) setMissionDrawer(null);
    }
  );

  const handleFinishAndLock = () => {
    lessonAudio.stop();
    onLockLogout('Session locked safely. Well done for working on your Computing pack today!');
  };

  const isLearnHub =
    activeTab === 'pack' ||
    activeTab === 'journey' ||
    activeTab === 'wordwall' ||
    activeTab === 'scratch';
  const isRewardsHub =
    activeTab === 'aviary' ||
    activeTab === 'gallery' ||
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
  const openBugCount = useOpenBugCount(liveStudent.code);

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
      label: !controls.allowGames ? 'Paused' : 'Games',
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
        setActiveTab('gallery');
        setShowAccessibilityMenu(false);
      },
    },
  ] as const;

  const activeAccessibilityCount =
    (accessibilityPrefs.readingFriendly ? 1 : 0) +
    (accessibilityPrefs.highContrast ? 1 : 0) +
    (accessibilityPrefs.reducedMotion ? 1 : 0) +
    (accessibilityPrefs.arabicGlossary ? 1 : 0) +
    (accessibilityPrefs.calmFocusMode ? 1 : 0) +
    (accessibilityPrefs.readingRuler ? 1 : 0) +
    (accessibilityPrefs.extraTimeNoPressure ? 1 : 0) +
    (accessibilityPrefs.readingOverlay && accessibilityPrefs.readingOverlay !== 'none' ? 1 : 0);

  return (
    <div
      data-year-theme={yearTheme.dataAttr}
      data-reading-friendly={accessibilityPrefs.readingFriendly ? 'true' : undefined}
      data-high-contrast={accessibilityPrefs.highContrast ? 'true' : undefined}
      data-reduced-motion={accessibilityPrefs.reducedMotion ? 'true' : undefined}
      data-arabic-glossary={accessibilityPrefs.arabicGlossary ? 'true' : undefined}
      data-reading-overlay={
        accessibilityPrefs.readingOverlay && accessibilityPrefs.readingOverlay !== 'none'
          ? accessibilityPrefs.readingOverlay
          : undefined
      }
      data-extra-time={accessibilityPrefs.extraTimeNoPressure ? 'true' : undefined}
      data-home-mode={isHomeMode ? 'true' : undefined}
      className={`min-h-screen flex flex-col text-[#111827] overflow-x-hidden ${
        isHomeMode
          ? 'bg-gradient-to-b from-[#F5F1E8] via-[#FAF7F0] to-[#F1F6F3]'
          : 'atelier-canvas'
      }`}
    >
      {/* Interactive SEND Reading Ruler Overlay */}
      {accessibilityPrefs.readingRuler && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 z-40 h-14 border-y-2 border-[#2554D4]/40 bg-[#FEF08A]/20 transition-transform duration-75 no-print"
          style={{ top: Math.max(0, rulerY - 28) }}
        />
      )}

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
            {/* Global Sound Effects Mute / Silent Lab Indicator */}
            <button
              type="button"
              disabled={Boolean(db.settings.schedule.mutePupilAudio)}
              onClick={() => magicSoundFx.toggleMuted()}
              aria-label={audioMuted ? 'Unmute sound effects' : 'Mute sound effects'}
              title={
                db.settings.schedule.mutePupilAudio
                  ? 'Silent Lab Mode is ON (teacher muted room audio)'
                  : audioMuted
                    ? 'Sound effects muted — click to unmute'
                    : 'Mute sound effects'
              }
              className={`inline-flex min-h-[44px] lg:min-h-[38px] items-center justify-center rounded-xl border-2 px-2 text-xs font-extrabold transition-colors shrink-0 ${
                audioMuted
                  ? 'border-amber-400 bg-amber-50 text-amber-900'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-[#2554D4]'
              }`}
            >
              {audioMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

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
                  className="absolute right-0 top-12 z-50 w-[min(18rem,calc(100vw-1.5rem))] max-h-[80dvh] overflow-y-auto rounded-2xl border-2 border-[#2554D4] bg-white p-3.5 shadow-xl space-y-2"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Reading and special needs support"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-extrabold text-[#111827]">
                      Reading &amp; SEND Support (Aa)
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

                  {/* Dyslexia / Visual Stress Coloured Overlay Selector */}
                  <div className="rounded-xl border border-slate-200 bg-[#F7F6F2] p-2.5 space-y-1.5">
                    <div className="text-[11px] font-extrabold text-slate-800">
                      Reading Colour Tint (Visual Stress)
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          { id: 'none', label: 'Off', swatch: 'bg-white' },
                          { id: 'cream', label: 'Cream', swatch: 'bg-[#FFFBEB]' },
                          { id: 'soft-blue', label: 'Blue', swatch: 'bg-[#EFF6FF]' },
                          { id: 'soft-mint', label: 'Mint', swatch: 'bg-[#ECFDF5]' },
                        ] as const
                      ).map((tint) => {
                        const active = (accessibilityPrefs.readingOverlay ?? 'none') === tint.id;
                        return (
                          <button
                            key={tint.id}
                            type="button"
                            onClick={() => updateAccessibilityPrefs({ readingOverlay: tint.id })}
                            className={`rounded-lg border px-1.5 py-1 text-[10px] font-extrabold transition-all ${tint.swatch} ${
                              active
                                ? 'border-[#2554D4] ring-2 ring-[#2554D4]/30 text-[#1E3A8A]'
                                : 'border-slate-300 text-slate-700'
                            }`}
                          >
                            {tint.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {(
                    [
                      {
                        key: 'readingFriendly' as const,
                        label: 'Easy Reading Spacing',
                        desc: 'Wider letters & lines for dyslexia support',
                      },
                      {
                        key: 'readingRuler' as const,
                        label: 'Reading Focus Ruler',
                        desc: 'Highlight bar follows your pointer line by line',
                      },
                      {
                        key: 'extraTimeNoPressure' as const,
                        label: 'Extra Time (No Pressure)',
                        desc: 'Hides countdown pressure timers',
                      },
                      {
                        key: 'highContrast' as const,
                        label: 'High-Contrast Mode',
                        desc: 'Strong dark text & clear borders',
                      },
                      {
                        key: 'reducedMotion' as const,
                        label: 'Calm Motion',
                        desc: 'Turns off fast movement',
                      },
                      {
                        key: 'arabicGlossary' as const,
                        label: 'Arabic Word Help (العربية)',
                        desc: 'Shows Arabic computing words & hints',
                      },
                      {
                        key: 'calmFocusMode' as const,
                        label: 'Simple Single-Card View',
                        desc: 'Hides extra bars to stay calm & focused',
                      },
                    ] as const
                  ).map((opt) => {
                    const enabled = accessibilityPrefs[opt.key];
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => toggleAccessibilityPref(opt.key)}
                        className={`flex w-full min-h-[42px] items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-left transition-colors ${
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
                  lessonAudio.stop();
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
              <span className="hidden sm:inline">Sign Out</span>
              <span className="sm:hidden">Exit</span>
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

      {/* Passive teacher classroomFocusLight is intentionally never pushed to pupils or home sessions */}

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
          const nextSub: LessonSubTab =
            activity.kind === 'slides'
              ? 'presentation'
              : activity.kind === 'checkin'
                ? 'checkin'
                : 'learn';
          navigatePupilRoute('pack', nextSub);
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
              {isHomeMode || accessibilityPrefs.extraTimeNoPressure ? (
                <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#0F8B6D]/35 bg-[#ECFBF6] px-2.5 text-[11px] font-extrabold text-[#0B6650] whitespace-nowrap">
                  {accessibilityPrefs.extraTimeNoPressure
                    ? 'Extra Time · Calm Mode'
                    : 'Home Mode · Calm Study'}
                </span>
              ) : (
                <AutoLockCountdown
                  onExpire={() =>
                    onLockLogout(
                      'Your session locked automatically after 10 minutes of inactivity to protect your work.'
                    )
                  }
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <main id="pupil-main-content" className="mx-auto w-full max-w-5xl flex-1 px-3 sm:px-6 pt-3 pb-6">
        {/* Automatic After-School Home Mode Panel (Respects Global + Per-Class Out-of-Hours Overrides) */}
        {isHomeMode && (
          <HomeModePanel
            student={liveStudent}
            activeUnit={activeUnit}
            activeLesson={activeLesson}
            settings={homeModeSettings}
            schoolWindowLabel={schoolHoursStatus.schoolWindowLabel}
            reason={schoolHoursStatus.reason}
            pledgeConfirmed={homePledgeConfirmed}
            effectiveMode={outOfHoursAccess.effectiveMode}
            restrictToCurrentLesson={restrictToCurrentLesson}
            onConfirmESafetyPledge={() => {
              setHomePledgeConfirmed(true);
              try {
                window.sessionStorage.setItem(eSafetyPledgeKey, '1');
              } catch {
                // Ignore storage quota errors
              }
              dataService.logPupilActivity({
                student: liveStudent,
                mode: 'home',
                activityType: 'esafety-pledge',
                detail: 'Confirmed all 3 NIS West Bay Home E-Safety rules',
                unitId: activeUnit?.id,
                lessonId: activeLesson?.id,
                eSafetyConfirmed: true,
                qatarTimeLabel: schoolHoursStatus.qatarTimeLabel,
              });
            }}
            onLaunchIndependentTask={(task, label) => {
              dataService.logPupilActivity({
                student: liveStudent,
                mode: 'home',
                activityType: task === 'simulator' ? 'simulator-use' : 'independent-task',
                detail: `Opened independent home task: ${label}`,
                unitId: activeUnit?.id,
                lessonId: activeLesson?.id,
                eSafetyConfirmed: homePledgeConfirmed,
                qatarTimeLabel: schoolHoursStatus.qatarTimeLabel,
              });
              if (task === 'wordwall') {
                openSecondaryTab('wordwall');
              } else if (task === 'checkin') {
                openLessonMaterial({ subTab: 'checkin', scrollTarget: 'goals' });
              } else if (task === 'simulator') {
                openLessonMaterial({ subTab: 'learn', scrollTarget: 'stage', packCategory: 'studio' });
              } else {
                openLessonMaterial({ subTab: 'learn', scrollTarget: 'stage', packCategory: 'practice' });
              }
            }}
          />
        )}

        {/* Contextual Sub-Navigation Pill Strip inside Learn or Rewards (Zero Hidden Menus!) */}
        {isLearnHub && !accessibilityPrefs.calmFocusMode && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-2.5 py-1.5 shadow-2xs no-print">
            <div role="tablist" aria-label="Learn sections" className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'pack' as const, label: 'My Lesson', icon: BookOpen },
                  ...(!restrictToCurrentLesson
                    ? [{ id: 'journey' as const, label: 'Unit Map', icon: Compass }]
                    : []),
                  { id: 'wordwall' as const, label: 'Words', icon: Sparkles },
                  { id: 'scratch' as const, label: 'Tools', icon: Layers },
                ] as const
              ).map((sub) => {
                const Icon = sub.icon;
                const active = activeTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => openSecondaryTab(sub.id)}
                    className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition-colors ${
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

        {isRewardsHub && !accessibilityPrefs.calmFocusMode && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-2.5 py-1.5 shadow-2xs no-print">
            <div role="tablist" aria-label="Rewards sections" className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'gallery' as const, label: 'Achievement Gallery', icon: Trophy },
                  { id: 'aviary' as const, label: 'Birds & Shop', icon: Award },
                  { id: 'trophies' as const, label: 'Trophies', icon: Sparkles },
                  { id: 'profile' as const, label: 'My Profile', icon: Star },
                ] as const
              ).map((sub) => {
                const Icon = sub.icon;
                const active = activeTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => openSecondaryTab(sub.id)}
                    className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition-colors ${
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

        {/* Calm Blue Exam Focus / Assessment Lockdown Banner */}
        {isExamLocked && (
          <section
            role="status"
            aria-live="polite"
            className="mb-4 rounded-2xl border-2 border-[#2554D4] bg-[#EEF3FF] px-4 py-3.5 shadow-xs no-print"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2554D4] text-white">
                  <ShieldAlert className="h-4.5 w-4.5" />
                </div>
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#2554D4]">
                    Assessment Focus Mode · {liveStudent.className}
                  </p>
                  <h2 className="font-display text-sm sm:text-base font-extrabold text-[#111827]">
                    {examLockdown?.examTitle || 'Computing Assessment in Progress'}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-[#1E3A8A]">
                    Games, Aviary trading, and the Study Helper are paused during your assessment. Follow {teacherName}’s instructions carefully.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-lg border border-[#2554D4]/30 bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#1E3A8A]">
                <Lock className="h-3 w-3" />
                Focus Mode Active
              </span>
            </div>
          </section>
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
            <TopicPlaceholderScene
              unit={activeUnit}
              lesson={activeLesson}
              yearGroup={liveStudent.yearGroup}
              variant="placeholder"
              title="Loading Your Computing Studio…"
              subtitle="Setting up your interactive lesson guide, simulator, and vocabulary cards."
              reducedMotion={accessibilityPrefs.reducedMotion}
            />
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

            {/* Empty state if a scheduled term hasn't unlocked yet */}
            {!activeLesson || !activeUnit ? (
              <TopicPlaceholderScene
                unit={termScopedUnits[0] ?? yearGroupUnits[0] ?? null}
                yearGroup={liveStudent.yearGroup}
                variant="placeholder"
                badge={`${selectedTerm} · Scheduled Unlock`}
                title={`${selectedTerm} Lessons Unlock Automatically on Schedule`}
                subtitle={
                  selectedTerm === 'Term 3'
                    ? 'Term 3 (Units 5 & 6) begins on Sunday 4 April 2027. Switch to Term 1 or Term 2 to revise your unlocked lessons!'
                    : selectedTerm === 'Term 2'
                      ? 'Term 2 (Units 3 & 4) begins on Monday 4 January 2027. Switch to Term 1 to revise your unlocked lessons!'
                      : 'Your teacher has not unlocked a lesson for this term yet.'
                }
                reducedMotion={accessibilityPrefs.reducedMotion}
              >
                {selectedTerm === 'Term 3' && (
                  <button
                    type="button"
                    onClick={() => {
                      setFallbackTermOverride('Term 2');
                      setSelectedTerm('Term 2');
                    }}
                    className="studio-btn-primary text-xs min-h-[44px]"
                  >
                    Return to Term 2 Lessons
                  </button>
                )}
                {selectedTerm === 'Term 2' && (
                  <button
                    type="button"
                    onClick={() => {
                      setFallbackTermOverride('Term 1');
                      setSelectedTerm('Term 1');
                    }}
                    className="studio-btn-primary text-xs min-h-[44px]"
                  >
                    Open Term 1 Lessons
                  </button>
                )}
              </TopicPlaceholderScene>
            ) : (
              <>
                {/* Modern Mission Control View (Reversible back to Classic view via 1-click Teacher toggle) */}
                {isMissionControlLayout && !accessibilityPrefs.calmFocusMode && (
                  <PupilMissionControlView
                    student={liveStudent}
                    activeUnit={activeUnit}
                    activeLesson={activeLesson}
                    weekLabel={activeSlot?.week.label}
                    isOutOfHours={isHomeMode}
                    restrictToCurrentLesson={restrictToCurrentLesson}
                    outOfHoursLabel={outOfHoursAccess.label}
                    homeModeSettings={homeModeSettings}
                    eSafetyConfirmed={homePledgeConfirmed}
                    guideStudied={activeLessonUnlock.guideStudied}
                    objectivesRated={activeLessonUnlock.objectivesRated}
                    checkInDone={activeLessonUnlock.checkInDone}
                    coins={pupilGamification.coins}
                    gems={pupilGamification.gems}
                    classPoints={db.settings.schedule.classPointsByClass?.[liveStudent.className] ?? 0}
                    verifiedGreens={pupilBadges.verifiedGreens}
                    allowGames={controls.allowGames}
                    gamesUnlocked={!controls.requireLessonBeforeGames || activeLessonUnlock.unlocked}
                    reducedMotion={accessibilityPrefs.reducedMotion}
                    onGoToLessonStep={handleGoToLessonStep}
                    onOpenSlides={() =>
                      openLessonMaterial({ subTab: 'presentation', scrollTarget: 'stage' })
                    }
                    onOpenWordWall={() => openSecondaryTab('wordwall')}
                    onOpenTools={() => openSecondaryTab('scratch')}
                    onOpenRewards={() => openSecondaryTab('aviary')}
                    onOpenHelp={() => openSecondaryTab('help')}
                  />
                )}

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
                        {restrictToCurrentLesson ? (
                          <span className="no-print inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#2554D4]/25 bg-blue-50 px-2.5 py-0.5 text-[11px] font-extrabold text-[#1E3A8A]">
                            <Lock className="h-3 w-3" />
                            <span>Current Lesson Only</span>
                          </span>
                        ) : (
                          !forcedLesson?.lockedToLesson && (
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
                          )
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
                          onClick={lessonAudio.toggle}
                          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                            lessonAudio.playing
                              ? 'border-[#2554D4] bg-[#2554D4] text-white'
                              : 'border-slate-300 bg-slate-50 text-slate-800 hover:border-[#2554D4] hover:bg-[#EEF3FF]'
                          }`}
                          aria-label={
                            lessonAudio.playing
                              ? 'Stop reading lesson aloud'
                              : 'Listen to lesson aloud'
                          }
                        >
                          {lessonAudio.playing ? (
                            <VolumeX className="h-3.5 w-3.5" />
                          ) : (
                            <Volume2 className="h-3.5 w-3.5 text-[#2554D4]" />
                          )}
                          <span>{lessonAudio.playing ? 'Stop' : 'Listen'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={lessonAudio.toggleRate}
                          title="Switch narration speed (normal or slower)"
                          className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-[11px] font-extrabold text-slate-700 hover:bg-slate-50"
                        >
                          {lessonAudio.rate === 1 ? '1.0×' : '0.85×'}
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
                        onClick={() => openLessonMaterial({ subTab: 'learn', scrollTarget: 'stage' })}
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
                        onClick={() => openLessonMaterial({ subTab: 'presentation', scrollTarget: 'stage' })}
                        className={`min-h-[44px] sm:min-h-[40px] w-full justify-center px-3 text-xs sm:text-sm ${
                          lessonSubTab === 'presentation'
                            ? 'studio-tab-active'
                            : 'studio-tab-inactive'
                        }`}
                      >
                        <Presentation className="h-4 w-4 shrink-0" />
                        <span className="truncate">2. Slides &amp; Study Helper</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openLessonMaterial({ subTab: 'checkin', scrollTarget: 'stage' })}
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
                    key={`starter-bugs-${activeLesson.id}`}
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
                  key={`adaptive-${activeLesson.id}`}
                  student={liveStudent}
                  activeLesson={activeLesson}
                  onJumpToAction={(action) => {
                    if (action === 'simulator') {
                      openLessonMaterial({ subTab: 'learn', scrollTarget: 'stage', packCategory: 'studio' });
                    } else if (action === 'wordwall') {
                      openSecondaryTab('wordwall');
                    } else {
                      openSecondaryTab('studio');
                    }
                  }}
                />

                {/* Active Lesson Resource Stage Anchor — scrolled into view smoothly on resource clicks */}
                <div ref={lessonStageRef} className="scroll-mt-24 space-y-5">
                {/* SUB-TAB 1: BEGINNER HOME LEARNING PACK */}
                {lessonSubTab === 'learn' && (
                  <div className="space-y-5">
                    <HomeLearningPackView
                      key={`pack-${activeUnit.id}-${activeLesson.id}`}
                      lesson={activeLesson}
                      unit={activeUnit}
                      student={liveStudent}
                      studentCode={liveStudent.code}
                      weekLabel={activeSlot?.week.label}
                      dateRangeLabel={activeSlot?.week.dateRangeLabel}
                      requestedCategory={requestedPackCategory}
                      reducedMotion={accessibilityPrefs.reducedMotion}
                      maxResources={controls.maxPupilResources}
                      onStartCheckIn={() => {
                        dataService.markLessonStepCompleted(liveStudent.code, activeLesson.id, 'guideStudied');
                        openLessonMaterial({ subTab: 'checkin', scrollTarget: 'goals' });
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

                    {/* Teacher-Curated Extra Resource Links for this Year / Unit */}
                    {lessonExtraLinks.length > 0 && (
                      <section className="studio-card lesson-frame-emerald p-5 space-y-3 no-print">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F8B6D]">
                              Extra Learning Links · Added by Your Teacher
                            </p>
                            <h3 className="font-display text-base font-extrabold text-[#111827]">
                              Helpful Tools &amp; Practice Websites
                            </h3>
                          </div>
                          <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-900">
                            {lessonExtraLinks.length} {lessonExtraLinks.length === 1 ? 'link' : 'links'}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {lessonExtraLinks.map((link) => (
                            <a
                              key={link.id}
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="group flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 hover:border-[#0F8B6D] hover:bg-emerald-50/40 transition-colors"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-extrabold text-[#111827] group-hover:text-[#0F8B6D] truncate">
                                  {link.title}
                                </p>
                                {link.note && (
                                  <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                                    {link.note}
                                  </p>
                                )}
                                <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                                  {link.category}
                                </span>
                              </div>
                              <ExternalLink className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#0F8B6D] mt-0.5" />
                            </a>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Clear Step-by-Step Pathway Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2554D4]/25 bg-[#EEF3FF]/70 px-5 py-3.5 no-print">
                      <div>
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#2554D4]">
                          Step 1 of 3 Complete?
                        </p>
                        <p className="text-sm font-bold text-[#111827]">
                          Continue to Step 2 to view the lesson slides and practise key concepts.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          dataService.markLessonStepCompleted(liveStudent.code, activeLesson.id, 'guideStudied');
                          openLessonMaterial({ subTab: 'presentation', scrollTarget: 'stage' });
                        }}
                        className="studio-btn-primary min-h-[44px] px-4 text-xs sm:text-sm"
                      >
                        <span>Next: Step 2 — Slides &amp; Study Helper</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}

                {/* SUB-TAB 2: INTERACTIVE LESSON PRESENTATION TEACHING AID + STUDY HELPER */}
                {lessonSubTab === 'presentation' && (
                  <div className="space-y-6">
                    <LessonPresentationDeck
                      key={`deck-${activeUnit.id}-${activeLesson.id}`}
                      lesson={activeLesson}
                      unit={activeUnit}
                      weekLabel={activeSlot?.week.label}
                    />
                    {isExamLocked ? (
                      <section className="studio-card border-2 border-[#2554D4]/30 bg-[#EEF3FF]/60 p-5 text-center space-y-1.5">
                        <p className="text-xs font-extrabold uppercase tracking-wider text-[#2554D4]">
                          Assessment Focus Mode
                        </p>
                        <p className="text-sm font-bold text-[#111827]">
                          The Lesson Study Helper is paused while your class completes an assessment.
                        </p>
                      </section>
                    ) : (
                      <AiStudyCoach
                        key={`coach-${activeUnit.id}-${activeLesson.id}`}
                        lesson={activeLesson}
                        unit={activeUnit}
                        student={student}
                      />
                    )}

                    {/* Clear Step-by-Step Pathway Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0F8B6D]/25 bg-[#ECFBF6]/80 px-5 py-3.5 no-print">
                      <button
                        type="button"
                        onClick={() =>
                          openLessonMaterial({ subTab: 'learn', scrollTarget: 'stage', packCategory: 'steps' })
                        }
                        className="studio-btn-secondary min-h-[44px] px-3.5 text-xs"
                      >
                        <ArrowLeft className="h-4 w-4" />
                        <span>Back to Step 1</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openLessonMaterial({ subTab: 'checkin', scrollTarget: 'goals' })}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0F8B6D] px-4 py-2 text-xs sm:text-sm font-extrabold text-white shadow-xs hover:bg-[#0B6650] transition-colors"
                      >
                        <span>Next: Step 3 — Check-In &amp; Game</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}

                {/* SUB-TAB 3: AFL CHECK-IN, MINI-GAME & EXIT REFLECTION */}
                {lessonSubTab === 'checkin' && (
                  <div className="space-y-8">
                    {/* Step 1: RAG Self-Assessment */}
                    <section ref={ragGoalsRef} className="scroll-mt-24 studio-card lesson-frame-cobalt p-6 sm:p-7">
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
                    <section ref={checkinQuizRef} className="scroll-mt-24">
                      {miniGameUnlocked ? (
                        <MiniGameEngine
                          key={`minigame-${activeUnit.id}-${activeLesson.id}`}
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
                        key={`spaced-${activeUnit.id}-${activeLesson.id}`}
                        student={liveStudent}
                        activeUnit={activeUnit}
                        activeLesson={activeLesson}
                        restrictToCurrentLesson={restrictToCurrentLesson}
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
                </div>
              </>
            )}
          </div>
        )}

        {/* ======================== TAB B: MULTI-TERM UNIT JOURNEY ======================== */}
        {activeTab === 'journey' && displayedJourneyUnit && (
          <PupilUnitJourneyView
            student={liveStudent}
            displayedUnit={displayedJourneyUnit}
            yearGroupUnits={yearGroupUnits}
            termScopedUnits={termScopedUnits}
            journeyLessons={journeyLessons}
            resolvedSlots={resolvedSlots}
            unlockedSlots={unlockedSlots}
            selectedWeekId={selectedWeekId}
            activeLessonId={activeLesson?.id ?? null}
            selectedTerm={selectedTerm}
            currentTerm={termContext.currentTerm}
            pastTerms={termContext.pastTerms}
            allowPastLearning={controls.allowPastLearning}
            assessments={db.assessments}
            gameScores={db.gameScores}
            savedRagPulse={savedRagPulse}
            onSelectTerm={(term, firstUnitId) => {
              setSelectedTerm(term);
              if (firstUnitId) setJourneyUnitId(firstUnitId);
            }}
            onSelectUnit={setJourneyUnitId}
            onOpenWeekMaterial={(weekId, subTab) => {
              setSelectedWeekId(weekId);
              openLessonMaterial({ subTab, scrollTarget: 'stage' });
            }}
            onLevelUpObjective={handleLevelUpObjective}
          />
        )}

        {/* ======================== TAB C: MAGICAL WORD REALM + UNIT WORD WALL ======================== */}
        {activeTab === 'wordwall' && displayedWordWallUnit && (
          <PupilWordWallView
            key={`wordwall-${displayedWordWallUnit.id}`}
            student={liveStudent}
            displayedUnit={displayedWordWallUnit}
            yearGroupUnits={yearGroupUnits}
            termScopedUnits={termScopedUnits}
            unitLessons={wordWallUnitLessons}
            selectedTerm={selectedTerm}
            currentTerm={termContext.currentTerm}
            pastTerms={termContext.pastTerms}
            allowPastLearning={controls.allowPastLearning}
            allowWordWallAndTools={controls.allowWordWallAndTools}
            showArabicGlossary={Boolean(accessibilityPrefs.arabicGlossary)}
            restrictToCurrentLesson={restrictToCurrentLesson}
            onSelectTerm={(term, firstUnitId) => {
              setSelectedTerm(term);
              if (firstUnitId) setWordWallUnitId(firstUnitId);
            }}
            onSelectUnit={setWordWallUnitId}
            onBackToLesson={() => setActiveTab('pack')}
          />
        )}

        {/* ======================== TAB D1: STUDENT ACHIEVEMENT GALLERY ======================== */}
        {activeTab === 'gallery' && <AchievementGalleryView student={liveStudent} />}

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
        {activeTab === 'scratch' && (
          <PupilToolsHubView
            yearGroup={liveStudent.yearGroup}
            activeLesson={activeLesson}
            activeUnit={activeUnit}
            toolsSubTab={toolsSubTab}
            pupilYearToolCount={
              typeof controls.maxPupilResources === 'number'
                ? Math.min(pupilYearToolCount, Math.max(0, controls.maxPupilResources))
                : pupilYearToolCount
            }
            maxResources={controls.maxPupilResources}
            allowWordWallAndTools={controls.allowWordWallAndTools}
            onChangeSubTab={setToolsSubTab}
            onBackToLesson={() => setActiveTab('pack')}
          />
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
            onLaunchGame={(gameId) => {
              requestSafeFullscreen(document.documentElement);
              setActiveGameWindow(gameId);
            }}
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
            activeUnit={activeUnit}
            activeLesson={activeLesson}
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
      <PupilAssignedHelpModal
        modal={openHelpModal}
        teacherName={teacherName}
        student={liveStudent}
        onClose={() => setOpenHelpModal(null)}
      />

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
                ? 'Sky Dash'
                : activeGameWindow === 'vault'
                  ? 'Vault Heist'
                  : activeGameWindow === 'maze-runner'
                    ? 'Algorithm Maze Runner'
                    : activeGameWindow === 'phish-guard'
                      ? 'Phish or Safe?'
                      : activeGameWindow === 'binary-blitz'
                        ? 'Binary Blitz'
                        : 'Treasure Hunt Island'
          }
          subtitle="Full-screen game mode · Use Minimise to check your lesson without losing your score"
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
          onOpenTrophyRoom={() => setActiveTab('gallery')}
        />
      )}

      {/* Staggered Professional Reward Modal — displays one reward at a time with calm spacing */}
      {!activeGameWindow && activeTab !== 'aviary' && activeQueuedPerk && (
        <CinematicRewardModal
          payload={{
            kind: 'feature',
            perk: activeQueuedPerk,
            pupilDisplayName: greetingName,
            moreCount: pendingPerkCount,
          }}
          onEquipFeature={(perk) => {
            handleEquipUnlockedFeature(perk);
            dismissQueuedPerk();
          }}
          onClose={() => {
            handleMarkFeatureSeen(activeQueuedPerk.id);
            dismissQueuedPerk();
          }}
        />
      )}

      <footer className="mt-auto border-t border-slate-200/80 bg-white/80 py-3 pb-24 lg:pb-3 text-center text-[11px] font-semibold text-slate-500 no-print">
        {IP_COPYRIGHT.shortNotice}
      </footer>
    </div>
  );
}
