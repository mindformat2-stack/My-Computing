import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  ExternalLink,
  Gamepad2,
  Gift,
  Globe,
  Hand,
  HelpCircle,
  History,
  Layers,
  Lock,
  MessageSquare,
  Palette,
  Pin,
  Search,
  ShieldAlert,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PrismCollapseBody, PrismExpandable, PrismExpandOrb } from '../shared/PrismExpandable';
import {
  formatShortQatarDate,
  getEffectiveTermContext,
  resolveTermSchedule,
} from '../../data/academicCalendar';
import { KS2_TOOL_GUIDES } from '../../data/ks2ToolsLibrary';
import { isScratchUnit } from '../../data/scratchVisualLibrary';
import { SAMPLE_STUDENT_CODES } from '../../data/seedData';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useLessonAudio } from '../../hooks/useLessonAudio';
import { useLiveClassroomStream } from '../../hooks/useLiveClassroomStream';
import { apiClient } from '../../services/apiClient';
import { setGlobalAmbientUnit } from '../../utils/ambientUnitContext';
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
import { getPupilFirstName, setGlobalSpeechRate } from '../../utils/aflHelpers';
import { computePupilAwardsProfile } from '../../utils/awardsAndLabHelpers';
import { dispatchCompanionCheer } from '../../utils/companionPrefs';
import { computeCollaborativeClassGoal } from '../../utils/collaborativeClassGoalsEngine';
import {
  isFocusSignalVisibleToPupil,
  resolveEffectiveOutOfHoursAccess,
  sortAllUnitsForYear,
  sortUnitsForTerm,
} from '../../utils/classroomGovernance';
import {
  resolveVisiblePupilNudge,
  resolveVisibleStarAwardNotification,
} from '../../utils/liveClassroomControls';
import { requestSafeFullscreen } from '../../utils/gameTopicFilter';
import { IP_COPYRIGHT } from '../../utils/ipProtection';
import { buildCurriculumQuestionsForLesson } from '../../utils/curriculumQuizHelpers';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { getIntegratedResourcesForContext } from '../../utils/planningEngine';
import { getSchoolHouseMeta, sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { recordPupilAutoSaveEvent } from '../../utils/pupilAutoSaveState';
import {
  getUnseenProfileUnlocks,
  resolveEquippedProfileEffects,
  type ProfilePerkDefinition,
} from '../../utils/profileUnlocks';
import {
  getOrCreateDeviceId,
  getStoredPupilSessionToken,
  refreshActiveTabHeartbeat,
  releaseActiveTab,
  setStoredPupilSessionToken,
  subscribeToMultiTabSessionGuard,
} from '../../utils/pupilSessionGuard';
import { isSchoolInSessionNow } from '../../utils/schoolTimetableEngine';
import { toSafeResourceHref } from '../../utils/urlSafety';
import { getYearTheme } from '../../utils/yearTheme';
import { AudioControlPill } from '../shared/AudioControlPill';
import { ColorModeToggle } from '../shared/ColorModeToggle';
import { ErrorBoundary } from '../shared/ErrorBoundary';
import { HouseStyleLoader } from '../shared/HouseStyleLoader';
import { CelebrationBurst, StageReveal } from '../shared/MotionPrimitives';
import { PrismSegmentedTabs } from '../shared/PrismSegmentedTabs';
import { ProfileAvatar } from '../shared/ProfileAvatar';
import { HouseStyleIcon, SchoolBrandMark } from '../shared/SchoolBrandMark';
import { SpeechButton } from '../shared/SpeechButton';
import { TopicPlaceholderScene } from '../shared/TopicPlaceholderScene';
import { ErgonomicsWellnessModal } from './ErgonomicsWellnessModal';
import {
  PHYSICAL_SAFETY_TIPS,
  WELLNESS_BONUS_XP,
  WELLNESS_SESSION_INTERVAL_MS,
  WELLNESS_SNOOZE_MS,
  getSafetyTipByIndex,
  recordWellnessBreakComplete,
  type PhysicalSafetyTip,
} from '../../utils/physicalSafety';
import { AiStudyCoach } from './AiStudyCoach';
import { CinematicRewardModal } from './CinematicRewardModal';
import type { ActiveGameId } from './GameHubView';
import { GameChildWindow } from './games/GameChildWindow';
import { HomeModePanel } from './HomeModePanel';
import { HomeLearningPackView, type PackCategory } from './HomeLearningPackView';
import { MiniGameEngine } from './MiniGameEngine';
import { PupilOnlineExamRunner } from './PupilOnlineExamRunner';
import { PupilHomeworkCard } from './PupilHomeworkCard';
import { PupilCatchUpBanner } from './PupilCatchUpBanner';
import { PupilStarShowcaseWall } from './PupilStarShowcaseWall';
import { PupilSkillPassportCard } from './PupilSkillPassportCard';
import { PupilLiveQuizArenaBanner } from './PupilLiveQuizArenaBanner';
import { PupilESafetyPledgeModal } from './PupilESafetyPledgeModal';
import { PupilReportWorryModal } from './PupilReportWorryModal';
import { PupilDigitalLeaderBanner } from '../teacher/DigitalLeadersHubPanel';
import { VoiceNoteRecorder } from '../shared/VoiceNoteRecorder';
import { PupilAdaptiveFeedbackPanel } from './PupilAdaptiveFeedbackPanel';
import { PupilAssignedHelpModal } from './PupilAssignedHelpModal';
import { PupilLabStarterAndBugJournal } from './PupilLabStarterAndBugJournal';
import { PupilQuickSearchModal } from './PupilQuickSearchModal';
import { SequencedLessonJourney } from './SequencedLessonJourney';
import {
  getStudentScopedNotifications,
  PupilNotificationsModal,
  PupilTeacherMessageModal,
} from './PupilMessagesAndNotifications';
import { PupilVirtualClassroomBar } from './PupilVirtualClassroomBar';
import { AutoLockCountdown, RagChoiceButton, SharedLabSafetyBanner } from './RagControls';
import { SpacedRetrievalAndParsonsCard } from './SpacedRetrievalAndParsonsCard';
import { StudentSafetyCheckGate } from './StudentSafetyCheckGate';
import { lazyWithRetry } from '../../utils/lazyWithRetry';

const GameHubView = lazyWithRetry(() =>
  import('./GameHubView').then((m) => ({ default: m.GameHubView }))
);
const PupilUnitJourneyView = lazyWithRetry(() =>
  import('./PupilUnitJourneyView').then((m) => ({ default: m.PupilUnitJourneyView }))
);
const PupilWordWallView = lazyWithRetry(() =>
  import('./PupilWordWallView').then((m) => ({ default: m.PupilWordWallView }))
);
const PupilToolsHubView = lazyWithRetry(() =>
  import('./PupilToolsHubView').then((m) => ({ default: m.PupilToolsHubView }))
);
const BlockCodingSandbox = lazyWithRetry(() =>
  import('./BlockCodingSandbox').then((m) => ({ default: m.BlockCodingSandbox }))
);
const PupilHelpHubView = lazyWithRetry(() =>
  import('./PupilHelpHubView').then((m) => ({ default: m.PupilHelpHubView }))
);

const AchievementGalleryView = lazyWithRetry(() =>
  import('./AchievementGalleryView').then((m) => ({ default: m.AchievementGalleryView }))
);
const CreativeStudioHub = lazyWithRetry(() =>
  import('./CreativeStudioHub').then((m) => ({ default: m.CreativeStudioHub }))
);
const PupilProfileView = lazyWithRetry(() =>
  import('./PupilProfileView').then((m) => ({ default: m.PupilProfileView }))
);
const BugBusterDefenseGame = lazyWithRetry(() =>
  import('./games/BugBusterDefenseGame').then((m) => ({ default: m.BugBusterDefenseGame }))
);
const AlgorithmMazeRunnerGame = lazyWithRetry(() =>
  import('./games/ExtraComputingGames').then((m) => ({ default: m.AlgorithmMazeRunnerGame }))
);
const PhishOrSafeGame = lazyWithRetry(() =>
  import('./games/ExtraComputingGames').then((m) => ({ default: m.PhishOrSafeGame }))
);
const BinaryBlitzGame = lazyWithRetry(() =>
  import('./games/ExtraComputingGames').then((m) => ({ default: m.BinaryBlitzGame }))
);
const PacketDashGame = lazyWithRetry(() =>
  import('./games/PacketDashGame').then((m) => ({ default: m.PacketDashGame }))
);
const PixelForgeRacerGame = lazyWithRetry(() =>
  import('./games/PixelForgeRacerGame').then((m) => ({ default: m.PixelForgeRacerGame }))
);
const LessonPresentationDeck = lazyWithRetry(() =>
  import('../shared/LessonPresentationDeck').then((m) => ({ default: m.LessonPresentationDeck }))
);
const PupilHintDrawer = lazyWithRetry(() =>
  import('../PupilHintDrawer').then((m) => ({ default: m.default ?? m.PupilHintDrawer }))
);

type PupilTab =
  | 'pack'
  | 'games'
  | 'gallery'
  | 'journey'
  | 'wordwall'
  | 'trophies'
  | 'scratch'
  | 'studio'
  | 'profile'
  | 'help';
type LessonSubTab = 'learn' | 'presentation' | 'checkin';
type ToolsSubTab =
  | 'scratch'
  | 'ks2-tools'
  | 'typing'
  | 'ai-trainer'
  | 'bebras'
  | 'data-lab';

const VALID_PUPIL_TABS: readonly PupilTab[] = [
  'pack',
  'games',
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
      const rawTab =
        parts[2] === 'aviary' || parts[2] === 'trophies' ? 'gallery' : parts[2];
      const tab = VALID_PUPIL_TABS.includes(rawTab as PupilTab) ? (rawTab as PupilTab) : null;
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
  onOpenHintDrawer?: (ctx: {
    yearGroup: string;
    unitTitle: string;
    unitStrand: string;
    objective: string;
    arabicSupport: boolean;
  }) => void;
}

export function PupilPortal({
  student,
  onLockLogout,
  isTeacherPreview = false,
  onReturnToTeacher,
  onOpenHintDrawer,
}: PupilPortalProps) {
  const db = useAfLDatabase();
  void db.settings.schedule.uiLayoutSettings;
  const isModern = dataService.getEffectiveDesignTheme('student') === 'modern';
  const liveStudent = useMemo(
    () => db.students.find((s) => s.code === student.code) ?? student,
    [db.students, student]
  );
  const firstName = getPupilFirstName(liveStudent);
  const greetingName = liveStudent.profile?.preferredName?.trim() || firstName;

  // Live date & time clock (updates every 15s so live classroom nudges/awards expire cleanly)
  const [liveNow, setLiveNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setLiveNow(new Date()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  // Cross-device sync: pull teacher replies for this pupil on mount, focus, and every 45s
  useEffect(() => {
    let active = true;
    const pullMyMessages = () => {
      void apiClient
        .getPupilMessagesFromServer(student.code)
        .then((res) => {
          if (!active || !res.ok || !res.data?.messages?.length) return;
          dataService.ingestServerDirectMessages(res.data.messages);
        })
        .catch(() => {
          // Non-fatal offline fallback
        });
    };
    pullMyMessages();
    const intervalId = window.setInterval(pullMyMessages, 45_000);
    window.addEventListener('focus', pullMyMessages);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', pullMyMessages);
    };
  }, [student.code]);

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
  const [showHintDrawer, setShowHintDrawer] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const isPoppingHistoryRef = useRef(false);

  useEffect(() => {
    const handleGlobalSearchKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchOpen((v) => !v);
      } else if (!isTyping && e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setQuickSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleGlobalSearchKey);
    return () => window.removeEventListener('keydown', handleGlobalSearchKey);
  }, []);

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
  const [showMoreAa, setShowMoreAa] = useState(false);
  const aaTriggerRef = useRef<HTMLButtonElement | null>(null);
  const aaPopoverRef = useRef<HTMLDivElement | null>(null);
  const [aaCoords, setAaCoords] = useState({ left: 12, top: 68, width: 288 });

  const updateAaCoords = useCallback(() => {
    const trigger = aaTriggerRef.current;
    if (!trigger || typeof window === 'undefined') return;
    const rect = trigger.getBoundingClientRect();
    const margin = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(292, Math.max(230, vw - margin * 2));
    const left = Math.max(margin, Math.min(rect.right - width, vw - width - margin));
    const top = Math.max(margin, Math.min(rect.bottom + 8, vh - margin - 180));
    setAaCoords({ left, top, width });
  }, []);

  useLayoutEffect(() => {
    if (!showAccessibilityMenu) return;
    updateAaCoords();
    const raf = window.requestAnimationFrame(updateAaCoords);
    window.addEventListener('resize', updateAaCoords);
    window.addEventListener('scroll', updateAaCoords, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', updateAaCoords);
      window.removeEventListener('scroll', updateAaCoords, true);
    };
  }, [showAccessibilityMenu, showMoreAa, updateAaCoords]);

  useEffect(() => {
    if (!showAccessibilityMenu) return;
    const handleOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (aaTriggerRef.current?.contains(target) || aaPopoverRef.current?.contains(target)) {
        return;
      }
      setShowAccessibilityMenu(false);
    };
    window.addEventListener('pointerdown', handleOutside, true);
    return () => window.removeEventListener('pointerdown', handleOutside, true);
  }, [showAccessibilityMenu]);

  const [activeGameWindow, setActiveGameWindow] = useState<ActiveGameId>(null);
  const [showTodayExtras, setShowTodayExtras] = useState(false);
  const [rulerY, setRulerY] = useState<number>(220);

  const todayExtrasCount = useMemo(() => {
    let count = 0;
    const isDigitalLeader = (db.settings.schedule.digitalLeaders ?? []).some(
      (l) => l.studentCode === liveStudent.code && l.active
    );
    if (isDigitalLeader) count += 1;
    const openHw = (db.settings.schedule.homeworkAssignments ?? []).filter(
      (h) =>
        (h.className === liveStudent.className || h.yearGroup === liveStudent.yearGroup) &&
        !h.submissions?.[liveStudent.code]
    ).length;
    count += openHw;
    const hasRecentAbsence = db.assessments.some(
      (a) => a.studentCode === liveStudent.code && a.absent
    );
    if (hasRecentAbsence) count += 1;
    return count;
  }, [
    db.settings.schedule.digitalLeaders,
    db.settings.schedule.homeworkAssignments,
    db.assessments,
    liveStudent.code,
    liveStudent.className,
    liveStudent.yearGroup,
  ]);

  const [audioMuted, setAudioMuted] = useState(() => magicSoundFx.isMuted());

  useEffect(() => {
    const quietLab = Boolean(
      db.settings.schedule.mutePupilAudio || db.settings.schedule.teacherControls?.quietModeEnabled
    );
    magicSoundFx.setTeacherSilentLab(quietLab);
    setAudioMuted(magicSoundFx.isMuted());
  }, [db.settings.schedule.mutePupilAudio, db.settings.schedule.teacherControls?.quietModeEnabled]);

  useEffect(() => {
    return magicSoundFx.subscribe(() => setAudioMuted(magicSoundFx.isMuted()));
  }, []);

  const pupilSendPassport = db.settings.schedule.sendPassports?.[liveStudent.code];

  const accessibilityPrefs: PupilAccessibilityPrefs = useMemo(() => {
    const saved = liveStudent.profile?.accessibility;
    const strategies = pupilSendPassport?.strategies ?? [];
    const passportReadingFriendly =
      strategies.includes('dyslexia-overlay') || strategies.includes('larger-font');
    const passportOverlay =
      pupilSendPassport?.readingOverlay && pupilSendPassport.readingOverlay !== 'none'
        ? pupilSendPassport.readingOverlay
        : 'none';
    const passportExtraTime = strategies.includes('extra-time');
    const passportCalmFocus = strategies.includes('quiet-headphones');

    return {
      readingFriendly: saved?.readingFriendly ?? passportReadingFriendly,
      highContrast: Boolean(saved?.highContrast),
      reducedMotion: Boolean(saved?.reducedMotion),
      arabicGlossary: Boolean(saved?.arabicGlossary),
      calmFocusMode: saved?.calmFocusMode ?? passportCalmFocus,
      readingOverlay: saved?.readingOverlay ?? passportOverlay,
      readingRuler: Boolean(saved?.readingRuler),
      extraTimeNoPressure: saved?.extraTimeNoPressure ?? passportExtraTime,
      speechRate: saved?.speechRate ?? 1,
    };
  }, [
    liveStudent.profile?.accessibility,
    pupilSendPassport,
    db.settings.schedule.teacherControls?.showArabicSupportDefault,
  ]);

  useEffect(() => {
    setGlobalSpeechRate(accessibilityPrefs.speechRate ?? 0.96);
  }, [accessibilityPrefs.speechRate]);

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
    key: Exclude<keyof PupilAccessibilityPrefs, 'readingOverlay' | 'speechRate'>
  ) => {
    updateAccessibilityPrefs({ [key]: !accessibilityPrefs[key] });
  };

  const classGoalSummary = useMemo(
    () => computeCollaborativeClassGoal(db, liveStudent.className),
    [db, liveStudent.className]
  );

  const storeFocusSignal = db.settings.schedule.pushedFocusSignal ?? null;
  const sseLiveFocusSignal = useLiveClassroomStream(!isTeacherPreview);
  const pushedFocusSignal =
    sseLiveFocusSignal !== undefined ? sseLiveFocusSignal : storeFocusSignal;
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

  const [dismissedNudgeId, setDismissedNudgeId] = useState<string | null>(null);
  const [dismissedStarAwardId, setDismissedStarAwardId] = useState<string | null>(null);
  const [starConfettiKey, setStarConfettiKey] = useState(0);
  const playedLiveNotificationIdsRef = useRef<Set<string>>(new Set());

  const activeLiveNudge = useMemo(
    () =>
      resolveVisiblePupilNudge(
        db.settings.schedule.livePupilNudges?.[liveStudent.code],
        liveStudent.code,
        liveNow.getTime()
      ),
    [db.settings.schedule.livePupilNudges, liveStudent.code, liveNow]
  );

  const activeLiveStarAward = useMemo(
    () =>
      resolveVisibleStarAwardNotification(
        db.settings.schedule.liveStarAwards?.[liveStudent.code],
        liveStudent.code,
        liveNow.getTime()
      ),
    [db.settings.schedule.liveStarAwards, liveStudent.code, liveNow]
  );

  const visibleLiveNudge =
    activeLiveNudge && activeLiveNudge.id !== dismissedNudgeId ? activeLiveNudge : null;
  const visibleLiveStarAward =
    activeLiveStarAward && activeLiveStarAward.id !== dismissedStarAwardId
      ? activeLiveStarAward
      : null;

  // Exact expiry timers + one-shot chime / confetti for fresh live nudges & Star Awards
  useEffect(() => {
    if (!activeLiveNudge) return;
    if (!playedLiveNotificationIdsRef.current.has(activeLiveNudge.id)) {
      playedLiveNotificationIdsRef.current.add(activeLiveNudge.id);
      if (!db.settings.schedule.mutePupilAudio) {
        magicSoundFx.playHintShimmer();
      }
    }
    const remaining = activeLiveNudge.expiresAtMs - Date.now();
    if (remaining <= 0) return;
    const t = window.setTimeout(() => setLiveNow(new Date()), remaining + 60);
    return () => window.clearTimeout(t);
  }, [activeLiveNudge, db.settings.schedule.mutePupilAudio]);

  useEffect(() => {
    if (!activeLiveStarAward) return;
    if (!playedLiveNotificationIdsRef.current.has(activeLiveStarAward.id)) {
      playedLiveNotificationIdsRef.current.add(activeLiveStarAward.id);
      setStarConfettiKey((k) => k + 1);
      if (!db.settings.schedule.mutePupilAudio) {
        magicSoundFx.playSpellMatch(2);
      }
      dispatchCompanionCheer({
        message: `+${activeLiveStarAward.xpDelta} XP Star Award! Brilliant effort!`,
        kind: 'xp',
      });
    }
    const remaining = activeLiveStarAward.expiresAtMs - Date.now();
    if (remaining <= 0) return;
    const t = window.setTimeout(() => setLiveNow(new Date()), remaining + 60);
    return () => window.clearTimeout(t);
  }, [activeLiveStarAward, db.settings.schedule.mutePupilAudio]);

  const eSafetyPledgeKey = `mycomputing_home_esafety_${liveStudent.code}_${new Date().toISOString().slice(0, 10)}`;
  const [homePledgeConfirmed, setHomePledgeConfirmed] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(eSafetyPledgeKey) === '1';
    } catch {
      return false;
    }
  });

  const safetyCheckStorageKey = `mycomputing_safety_check_v1_${liveStudent.code}`;
  const [safetyCheckPassed, setSafetyCheckPassed] = useState<boolean>(() => {
    if (isTeacherPreview) return true;
    try {
      return window.sessionStorage.getItem(`mycomputing_safety_check_v1_${liveStudent.code}`) === '1';
    } catch {
      return false;
    }
  });

  const handleCompleteSafetyCheck = useCallback(() => {
    setSafetyCheckPassed(true);
    try {
      window.sessionStorage.setItem(safetyCheckStorageKey, '1');
      if (isHomeMode) {
        window.sessionStorage.setItem(eSafetyPledgeKey, '1');
      }
    } catch {
      // Ignore storage quota errors
    }
    if (isHomeMode) {
      setHomePledgeConfirmed(true);
    }
    dataService.logPupilActivity({
      student: liveStudent,
      mode: isHomeMode ? 'home' : 'school',
      activityType: 'esafety-pledge',
      detail: 'Completed KS2 Online Safety Check & Acceptable Use confirmation',
      eSafetyConfirmed: true,
      qatarTimeLabel: schoolHoursStatus.qatarTimeLabel,
    });
  }, [
    safetyCheckStorageKey,
    eSafetyPledgeKey,
    isHomeMode,
    liveStudent,
    schoolHoursStatus.qatarTimeLabel,
  ]);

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

  // Anti-code-sharing 45s heartbeat & cross-tab guard (skipped in Teacher Preview and demo codes S301-S601)
  useEffect(() => {
    const isDemoAccount = SAMPLE_STUDENT_CODES.has(liveStudent.code.trim().toUpperCase());
    if (isTeacherPreview || isDemoAccount) return;
    let active = true;
    const deviceId = getOrCreateDeviceId();
    const sendBeat = () => {
      refreshActiveTabHeartbeat(liveStudent.code);
      const token = getStoredPupilSessionToken() ?? undefined;
      void import('../../services/apiClient').then(async ({ apiClient }) => {
        const res = await apiClient
          .pupilSessionHeartbeat({ code: liveStudent.code, deviceId, sessionToken: token })
          .catch(() => null);
        if (!active) return;
        if (token && res?.ok && res.data?.valid === false) {
          setStoredPupilSessionToken(null);
          onLockLogout(
            'Your session was reset by your teacher or signed in on another device. Please enter your code to continue.'
          );
        }
      });
    };
    sendBeat();
    const interval = window.setInterval(sendBeat, 45_000);
    const unsub = subscribeToMultiTabSessionGuard(liveStudent.code, () => {
      onLockLogout('This device was opened with your session in another tab.');
    });
    return () => {
      active = false;
      window.clearInterval(interval);
      unsub();
      releaseActiveTab(liveStudent.code);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveStudent.code, isTeacherPreview]);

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

  const [perkToastBatch, setPerkToastBatch] = useState<ProfilePerkDefinition[] | null>(null);
  const notifiedPerkIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (unseenProfilePerks.length === 0) return;
    const fresh = unseenProfilePerks.filter((perk) => !notifiedPerkIdsRef.current.has(perk.id));
    if (fresh.length === 0) return;
    for (const perk of fresh) {
      notifiedPerkIdsRef.current.add(perk.id);
    }
    setPerkToastBatch((prev) => {
      if (!prev || prev.length === 0) return fresh;
      const existingIds = new Set(prev.map((p) => p.id));
      return [...prev, ...fresh.filter((p) => !existingIds.has(p.id))];
    });
  }, [unseenProfilePerks]);

  const handleMarkFeaturesSeen = (perkIds: string[]) => {
    if (perkIds.length === 0) return;
    const existing = liveStudent.profile ?? {};
    const seen = Array.from(new Set([...(existing.seenUnlockIds ?? []), ...perkIds]));
    dataService.updateStudentProfile(liveStudent.code, {
      ...existing,
      seenUnlockIds: seen,
    });
  };

  const handleEquipUnlockedFeature = (perk: ProfilePerkDefinition, allBatchIds?: string[]) => {
    const existing = liveStudent.profile ?? {};
    const seen = Array.from(
      new Set([...(existing.seenUnlockIds ?? []), perk.id, ...(allBatchIds ?? [])])
    );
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
        setExplicitWeekId(null);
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

  const [explicitWeekId, setExplicitWeekId] = useState<string | null>(null);

  const forcedLesson = useMemo(
    () => dataService.getForcedLessonForStudent(liveStudent),
    [
      db.settings.schedule.forcedLessonsByClass,
      db.settings.schedule.forcedLessonsByYear,
      liveStudent,
    ]
  );

  const forcedLessonObj = useMemo(() => {
    if (!forcedLesson) return null;
    const found = db.lessons.find((l) => l.id === forcedLesson.lessonId) ?? null;
    if (!found) return null;
    const foundUnit = db.units.find((u) => u.id === found.unitId);
    // Strictly guard against cross-year forced lessons so pupils always see their own year group.
    if (!foundUnit || foundUnit.isArchived || foundUnit.yearGroup !== liveStudent.yearGroup) {
      return null;
    }
    return found;
  }, [forcedLesson, db.lessons, db.units, liveStudent.yearGroup]);

  const activeSlot = useMemo(() => {
    if (restrictToCurrentLesson) {
      return currentSlot;
    }
    const targetId = explicitWeekId ?? selectedWeekId;
    return (
      resolvedSlots.find(
        (s) =>
          s.week.id === targetId &&
          ((s.status === 'current' || s.status === 'unlocked') ||
            (classActiveSlot && s.week.id === classActiveSlot.week.id))
      ) ?? currentSlot
    );
  }, [resolvedSlots, explicitWeekId, selectedWeekId, currentSlot, restrictToCurrentLesson, classActiveSlot]);

  const activeLesson =
    (!restrictToCurrentLesson && explicitWeekId && activeSlot?.lesson
      ? activeSlot.lesson
      : null) ??
    forcedLessonObj ??
    activeSlot?.lesson ??
    (classActiveTerm === selectedTerm ? classActiveLesson : null) ??
    null;
  const activeUnit = useMemo(() => {
    if (activeLesson) {
      const found = db.units.find(
        (u) => u.id === activeLesson.unitId && u.yearGroup === liveStudent.yearGroup
      );
      if (found) return found;
    }
    return (
      termScopedUnits[0] ??
      yearGroupUnits[0] ??
      db.units.find((u) => !u.isArchived && u.yearGroup === liveStudent.yearGroup) ??
      db.units[0]
    );
  }, [activeLesson, db.units, liveStudent.yearGroup, termScopedUnits, yearGroupUnits]);

  useEffect(() => {
    const contextHint =
      activeTab === 'games'
        ? 'games'
        : activeTab === 'help'
          ? 'revision'
          : null;
    const pageKey = `${activeTab}:${activeLesson?.id ?? 'none'}:${activeUnit?.id ?? 'none'}`;
    setGlobalAmbientUnit(activeUnit ?? null, contextHint, pageKey);
  }, [activeUnit, activeLesson?.id, activeTab]);

  useEffect(() => {
    return () => {
      setGlobalAmbientUnit(null, null, 'exit');
    };
  }, []);

  // Clicking a section button (Today's Lesson, Word Wall, Games, Studio, Rewards) smoothly reveals the active section instead of scrolling up.
  const activeSectionRef = useRef<HTMLDivElement | null>(null);
  const sectionScrollRafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (sectionScrollRafRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(sectionScrollRafRef.current);
        sectionScrollRafRef.current = null;
      }
    };
  }, []);

  const scrollToActiveSection = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (sectionScrollRafRef.current !== null) {
      window.cancelAnimationFrame(sectionScrollRafRef.current);
    }
    sectionScrollRafRef.current = window.requestAnimationFrame(() => {
      sectionScrollRafRef.current = null;
      const el = activeSectionRef.current;
      if (!el || typeof el.scrollIntoView !== 'function') return;
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, []);

  const lessonStageRef = useRef<HTMLDivElement | null>(null);
  const ragGoalsRef = useRef<HTMLElement | null>(null);
  const checkinQuizRef = useRef<HTMLElement | null>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const [requestedJourneyStep, setRequestedJourneyStep] = useState<{
    step: number;
    nonce: number;
  } | null>(null);
  const lastWrapUpSignalRef = useRef<string | null>(null);
  useEffect(() => {
    if (activePushedFocusSignal?.mode !== 'wrap-up') return;
    const sigKey = `${activePushedFocusSignal.pushedAt}`;
    if (lastWrapUpSignalRef.current === sigKey) return;
    lastWrapUpSignalRef.current = sigKey;
    setActiveTabState('pack');
    setRequestedJourneyStep({ step: 4, nonce: Date.now() });
  }, [activePushedFocusSignal?.mode, activePushedFocusSignal?.pushedAt]);

  // Physical Safety & Healthy Screen Habits (20-min timer + teacher Class Stretch sync)
  const [wellnessOpen, setWellnessOpen] = useState(false);
  const [wellnessTipIdx, setWellnessTipIdx] = useState(0);
  const [wellnessTeacherTriggered, setWellnessTeacherTriggered] = useState(false);
  const wellnessTimerRef = useRef<number | null>(null);
  const lastStretchSignalRef = useRef<string | null>(null);

  const scheduleWellnessTimer = useCallback((delayMs: number) => {
    if (wellnessTimerRef.current !== null) {
      window.clearTimeout(wellnessTimerRef.current);
      wellnessTimerRef.current = null;
    }
    wellnessTimerRef.current = window.setTimeout(() => {
      wellnessTimerRef.current = null;
      setWellnessTeacherTriggered(false);
      setWellnessTipIdx((prev) => (prev + 1) % PHYSICAL_SAFETY_TIPS.length);
      setWellnessOpen(true);
    }, delayMs);
  }, []);

  useEffect(() => {
    scheduleWellnessTimer(WELLNESS_SESSION_INTERVAL_MS);
    return () => {
      if (wellnessTimerRef.current !== null) {
        window.clearTimeout(wellnessTimerRef.current);
        wellnessTimerRef.current = null;
      }
    };
  }, [scheduleWellnessTimer]);

  useEffect(() => {
    if (activePushedFocusSignal?.mode !== 'stretch-break') return;
    const sigKey = `${activePushedFocusSignal.pushedAt}`;
    if (lastStretchSignalRef.current === sigKey) return;
    lastStretchSignalRef.current = sigKey;
    setWellnessTeacherTriggered(true);
    setWellnessTipIdx(0); // ByteFox 20-20-20 Eye Rule for whole-class stretch
    setWellnessOpen(true);
  }, [activePushedFocusSignal?.mode, activePushedFocusSignal?.pushedAt]);

  const handleOpenWellnessBreak = useCallback((tipId?: string) => {
    setWellnessTeacherTriggered(false);
    if (tipId) {
      const idx = PHYSICAL_SAFETY_TIPS.findIndex((t) => t.id === tipId);
      if (idx >= 0) setWellnessTipIdx(idx);
    }
    setWellnessOpen(true);
  }, []);

  const handleCompleteWellnessBreak = useCallback(
    (_tip: PhysicalSafetyTip, xpEligible = true) => {
      recordWellnessBreakComplete(liveStudent.code);
      if (xpEligible) {
        dataService.recordGamifiedCorrectAnswer(liveStudent.code, {
          bonusCoins: WELLNESS_BONUS_XP,
          label: 'Healthy Coder Bonus',
        });
        dispatchCompanionCheer({
          kind: 'xp',
          message: `Healthy Coder Bonus! +${WELLNESS_BONUS_XP} XP for taking a screen break!`,
        });
      } else {
        dispatchCompanionCheer({
          kind: 'green',
          message: 'Brilliant posture & eye break! Keep those healthy habits going.',
        });
      }
      if (activeLesson?.id) {
        recordPupilAutoSaveEvent({
          studentCode: liveStudent.code,
          lessonId: activeLesson.id,
          action: 'stretch-complete',
          stage: 5,
        });
      }
      setWellnessTeacherTriggered(false);
      scheduleWellnessTimer(WELLNESS_SESSION_INTERVAL_MS);
    },
    [activeLesson?.id, liveStudent.code, scheduleWellnessTimer]
  );

  const handleSnoozeWellnessBreak = useCallback(() => {
    setWellnessOpen(false);
    setWellnessTeacherTriggered(false);
    scheduleWellnessTimer(WELLNESS_SNOOZE_MS);
  }, [scheduleWellnessTimer]);

  const handleDismissWellnessBreak = useCallback(() => {
    setWellnessOpen(false);
    setWellnessTeacherTriggered(false);
    scheduleWellnessTimer(WELLNESS_SESSION_INTERVAL_MS);
  }, [scheduleWellnessTimer]);

  const activeWellnessTip = useMemo(() => getSafetyTipByIndex(wellnessTipIdx), [wellnessTipIdx]);
  const [requestedPackCategory, setRequestedPackCategory] = useState<{
    category: PackCategory;
    nonce: number;
  } | null>(null);
  const [step2View, setStep2View] = useState<'slides' | 'guide'>('slides');
  const [showStudyHelper, setShowStudyHelper] = useState(false);
  const [showBonusChallenge, setShowBonusChallenge] = useState(false);
  const [showExtraTeacherLinks, setShowExtraTeacherLinks] = useState(false);

  useEffect(() => {
    setStep2View('slides');
    setShowStudyHelper(false);
    setShowBonusChallenge(false);
  }, [activeLesson?.id]);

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

  const lessonExtraLinks = useMemo(
    () =>
      getIntegratedResourcesForContext(db, {
        yearGroup: liveStudent.yearGroup,
        term: activeUnit?.term as TermId | undefined,
        unitId: activeUnit?.id,
        lessonId: activeLesson?.id,
        pupilOnly: true,
        maxItems: controls.maxPupilResources,
      }),
    [
      db,
      liveStudent.yearGroup,
      activeUnit?.term,
      activeUnit?.id,
      activeLesson?.id,
      controls.maxPupilResources,
    ]
  );

  const hasUploadedExtraFile = useMemo(
    () => lessonExtraLinks.some((l) => Boolean(l.uploadedFileName)),
    [lessonExtraLinks]
  );

  useEffect(() => {
    setShowExtraTeacherLinks(hasUploadedExtraFile);
  }, [activeLesson?.id, hasUploadedExtraFile]);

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
    recordPupilAutoSaveEvent({
      studentCode: liveStudent.code,
      lessonId: activeLesson.id,
      action: 'rag-rating',
      stage: 4,
    });
    triggerSavedRagCelebration(objectiveId, rating);
    if (rating === 'green') {
      dispatchCompanionCheer({
        message: 'Green Light! Fantastic Computing work!',
        kind: 'green',
      });
    }
  };

  const handleToggleSilentHand = (objectiveId: string, currentlyRaised: boolean) => {
    dataService.toggleSilentHand(
      liveStudent.code,
      objectiveId,
      !currentlyRaised,
      activeUnit && activeLesson
        ? {
            className: liveStudent.className,
            unitId: activeUnit.id,
            lessonId: activeLesson.id,
          }
        : undefined
    );
  };

  const hasToolbarSilentHand = Boolean(
    activeLesson &&
      db.assessments.some(
        (a) =>
          a.studentCode === liveStudent.code &&
          a.lessonId === activeLesson.id &&
          a.needsHelp &&
          !a.absent
      )
  );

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
    recordPupilAutoSaveEvent({
      studentCode: liveStudent.code,
      lessonId: activeLesson.id,
      action: 'quiz-answer',
      stage: 5,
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
    weekId?: string;
  }) => {
    const resolvedTargetLesson = opts.weekId
      ? resolvedSlots.find((s) => s.week.id === opts.weekId)?.lesson ?? activeLesson
      : activeLesson;
    if (opts.weekId && !restrictToCurrentLesson) {
      setExplicitWeekId(opts.weekId);
      setSelectedWeekId(opts.weekId);
    }
    navigatePupilRoute('pack', opts.subTab);
    if (opts.subTab === 'presentation' && resolvedTargetLesson) {
      dataService.markLessonStepCompleted(liveStudent.code, resolvedTargetLesson.id, 'slidesViewed');
    }
    if (opts.packCategory) {
      setRequestedPackCategory((prev) => ({
        category: opts.packCategory!,
        nonce: (prev?.nonce ?? 0) + 1,
      }));
    }
    const targetStep =
      opts.subTab === 'checkin' && opts.scrollTarget === 'quiz'
        ? 5
        : opts.subTab === 'checkin'
          ? 4
          : opts.subTab === 'learn' &&
              (opts.packCategory === 'studio' || opts.packCategory === 'practice')
            ? 3
            : 2;
    setRequestedJourneyStep({ step: targetStep, nonce: Date.now() });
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
    pupilGamification.gameHighScores.bugBuster +
    (pupilGamification.gameHighScores.packetPost ?? 0) +
    (pupilGamification.gameHighScores.mazeRunner ?? 0) +
    (pupilGamification.gameHighScores.phishGuard ?? 0) +
    (pupilGamification.gameHighScores.binaryBlitz ?? 0) +
    (pupilGamification.gameHighScores.packetDash ?? 0) +
    (pupilGamification.gameHighScores.pixelRacer ?? 0);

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
    try {
      window.sessionStorage.removeItem(safetyCheckStorageKey);
    } catch {
      // Ignore storage restrictions
    }
    onLockLogout('Session locked safely. Well done for working on your Computing pack today!');
  };

  const isLearnHub =
    activeTab === 'pack' ||
    activeTab === 'wordwall' ||
    activeTab === 'scratch';
  const isPlayHub =
    activeTab === 'games' ||
    activeTab === 'studio' ||
    activeTab === 'journey';
  const isRewardsHub =
    activeTab === 'gallery' ||
    activeTab === 'trophies' ||
    activeTab === 'profile';

  const openSecondaryTab = (tabId: PupilTab) => {
    if (tabId === 'scratch' && activeUnit) {
      setToolsSubTab(isScratchUnit(activeUnit) ? 'scratch' : 'ks2-tools');
    }
    setActiveTab(tabId);
    setShowAccessibilityMenu(false);
    scrollToActiveSection();
  };

  const gamesLocked =
    controls.allowGames &&
    controls.requireLessonBeforeGames &&
    !activeLessonUnlock.unlocked;

  const combinedHelpBadge =
    unreadNotificationCount + (controls.allowStudentMessages ? unreadTeacherRepliesCount : 0);

  const isLowerKs2 =
    liveStudent.yearGroup === 'Year 3' || liveStudent.yearGroup === 'Year 4';
  const focusStorageKey = `mycomputing_ks2_focus_v1_${student.code}`;
  const [lowerKs2FocusMode, setLowerKs2FocusMode] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(focusStorageKey);
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch {
      // Ignore storage restrictions
    }
    return isLowerKs2;
  });
  const [showMoreToolsDrawer, setShowMoreToolsDrawer] = useState(false);

  const toggleLowerKs2FocusMode = () => {
    setLowerKs2FocusMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(focusStorageKey, next ? '1' : '0');
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
    setShowMoreToolsDrawer(false);
  };

  const primaryHubs = lowerKs2FocusMode
    ? [
        {
          id: 'learn' as const,
          label: 'Lesson',
          icon: BookOpen,
          active: activeTab === 'pack',
          activeClass: 'border-strand-systems-deep border-b-blue-950 bg-strand-systems text-white shadow-md',
          idleClass:
            'border-strand-systems/25 border-b-slate-300 dark:border-slate-700 dark:border-b-slate-950 bg-white dark:bg-slate-900 text-ink-primary hover:bg-blue-50 dark:hover:bg-slate-800',
          onClick: () => {
            magicSoundFx.playTabSwitch();
            setActiveTab('pack');
            setShowAccessibilityMenu(false);
            setShowMoreToolsDrawer(false);
            scrollToActiveSection();
          },
        },
        {
          id: 'play' as const,
          label: 'Games',
          icon: Gamepad2,
          active: activeTab === 'games',
          activeClass: 'border-strand-programming-deep border-b-emerald-950 bg-strand-programming text-white shadow-md',
          idleClass:
            'border-strand-programming/30 border-b-slate-300 dark:border-slate-700 dark:border-b-slate-950 bg-white dark:bg-slate-900 text-ink-primary hover:bg-emerald-50 dark:hover:bg-slate-800',
          onClick: () => {
            magicSoundFx.playTabSwitch();
            setActiveTab('games');
            setShowAccessibilityMenu(false);
            setShowMoreToolsDrawer(false);
            scrollToActiveSection();
          },
        },
        {
          id: 'wordwall' as const,
          label: 'Word Wall',
          icon: Sparkles,
          active: activeTab === 'wordwall',
          activeClass: 'border-strand-data-deep border-b-amber-800 bg-strand-data text-slate-950 shadow-md',
          idleClass:
            'border-strand-data/35 border-b-slate-300 dark:border-slate-700 dark:border-b-slate-950 bg-white dark:bg-slate-900 text-ink-primary hover:bg-amber-50 dark:hover:bg-slate-800',
          onClick: () => {
            magicSoundFx.playTabSwitch();
            setActiveTab('wordwall');
            setShowAccessibilityMenu(false);
            setShowMoreToolsDrawer(false);
            scrollToActiveSection();
          },
        },
        {
          id: 'more' as const,
          label: 'More',
          icon: Layers,
          active:
            showMoreToolsDrawer ||
            activeTab === 'scratch' ||
            activeTab === 'studio' ||
            activeTab === 'journey' ||
            activeTab === 'gallery' ||
            activeTab === 'trophies' ||
            activeTab === 'profile',
          activeClass: 'border-ink-primary border-b-slate-950 bg-ink-primary text-white shadow-md',
          idleClass:
            'border-slate-300 border-b-slate-400 dark:border-slate-700 dark:border-b-slate-950 bg-white dark:bg-slate-900 text-ink-primary hover:bg-slate-50 dark:hover:bg-slate-800',
          onClick: () => {
            magicSoundFx.playTabSwitch();
            setShowMoreToolsDrawer((prev) => !prev);
            setShowAccessibilityMenu(false);
          },
        },
      ]
    : [
        {
          id: 'learn' as const,
          label: "Today's Lesson",
          shortLabel: 'Lesson',
          icon: BookOpen,
          active: isLearnHub,
          activeClass: 'border-strand-systems-deep border-b-blue-950 bg-strand-systems text-white shadow-md',
          idleClass:
            'border-strand-systems/25 border-b-slate-300 dark:border-slate-700 dark:border-b-slate-950 bg-white dark:bg-slate-900 text-ink-primary hover:bg-blue-50 dark:hover:bg-slate-800',
          onClick: () => {
            magicSoundFx.playTabSwitch();
            setActiveTab('pack');
            setShowAccessibilityMenu(false);
            scrollToActiveSection();
          },
        },
        {
          id: 'play' as const,
          label: 'Practice & Arcade',
          shortLabel: 'Arcade',
          icon: Gamepad2,
          active: isPlayHub,
          activeClass: 'border-strand-programming-deep border-b-emerald-950 bg-strand-programming text-white shadow-md',
          idleClass:
            'border-strand-programming/30 border-b-slate-300 dark:border-slate-700 dark:border-b-slate-950 bg-white dark:bg-slate-900 text-ink-primary hover:bg-emerald-50 dark:hover:bg-slate-800',
          onClick: () => {
            magicSoundFx.playTabSwitch();
            setActiveTab('games');
            setShowAccessibilityMenu(false);
            scrollToActiveSection();
          },
        },
        {
          id: 'rewards' as const,
          label: 'My Passport',
          shortLabel: 'Passport',
          title: 'My Passport & Portfolio',
          icon: Trophy,
          active: isRewardsHub,
          activeClass: 'border-strand-data-deep border-b-amber-800 bg-strand-data text-slate-950 shadow-md',
          idleClass:
            'border-strand-data/35 border-b-slate-300 dark:border-slate-700 dark:border-b-slate-950 bg-white dark:bg-slate-900 text-ink-primary hover:bg-amber-50 dark:hover:bg-slate-800',
          onClick: () => {
            magicSoundFx.playTabSwitch();
            setActiveTab('gallery');
            setShowAccessibilityMenu(false);
            scrollToActiveSection();
          },
        },
      ];

  const activeAccessibilityCount =
    (accessibilityPrefs.readingFriendly ? 1 : 0) +
    (accessibilityPrefs.highContrast ? 1 : 0) +
    (accessibilityPrefs.reducedMotion ? 1 : 0) +
    (accessibilityPrefs.arabicGlossary ? 1 : 0) +
    (accessibilityPrefs.calmFocusMode ? 1 : 0) +
    (accessibilityPrefs.readingRuler ? 1 : 0) +
    (accessibilityPrefs.extraTimeNoPressure ? 1 : 0) +
    (accessibilityPrefs.readingOverlay && accessibilityPrefs.readingOverlay !== 'none' ? 1 : 0);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const sync = (attr: string, value: string | undefined) => {
      if (value) root.setAttribute(attr, value);
      else root.removeAttribute(attr);
    };
    sync('data-high-contrast', accessibilityPrefs.highContrast ? 'true' : undefined);
    sync('data-reading-friendly', accessibilityPrefs.readingFriendly ? 'true' : undefined);
    sync('data-reduced-motion', accessibilityPrefs.reducedMotion ? 'true' : undefined);
    sync(
      'data-reading-overlay',
      accessibilityPrefs.readingOverlay && accessibilityPrefs.readingOverlay !== 'none'
        ? accessibilityPrefs.readingOverlay
        : undefined
    );
    return () => {
      root.removeAttribute('data-high-contrast');
      root.removeAttribute('data-reading-friendly');
      root.removeAttribute('data-reduced-motion');
      root.removeAttribute('data-reading-overlay');
    };
  }, [
    accessibilityPrefs.highContrast,
    accessibilityPrefs.readingFriendly,
    accessibilityPrefs.reducedMotion,
    accessibilityPrefs.readingOverlay,
  ]);

  const handleGoHome = () => {
    setActiveTab('pack');
    setShowAccessibilityMenu(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (!isTeacherPreview && !safetyCheckPassed) {
    return (
      <div
        data-year-theme={yearTheme.dataAttr}
        data-reading-friendly={accessibilityPrefs.readingFriendly ? 'true' : undefined}
        data-high-contrast={accessibilityPrefs.highContrast ? 'true' : undefined}
        data-reduced-motion={accessibilityPrefs.reducedMotion ? 'true' : undefined}
        data-arabic-glossary={accessibilityPrefs.arabicGlossary ? 'true' : undefined}
        className="min-h-screen flex flex-col text-ink-primary overflow-x-hidden atelier-canvas"
      >
        <a href="#pupil-main-content" className="skip-to-content">
          Skip to safety check
        </a>
        <header className="studio-header min-h-14 no-print">
          <div className="mx-auto flex h-full w-full max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2 shrink-0">
              <SchoolBrandMark
                compact
                showTagline={false}
                subtitle=""
                emblemOnlyBelowSm
                href="#/pupil"
                ariaLabel="MyComputing Safety Check"
              />
              <div className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-left">
                <ProfileAvatar
                  name={greetingName}
                  avatarDataUrl={liveStudent.profile?.avatarDataUrl}
                  avatarPresetId={liveStudent.profile?.avatarPresetId}
                  size="xs"
                />
                <span className="font-display text-xs font-extrabold text-ink-primary truncate max-w-[110px]">
                  {greetingName}
                </span>
                <span className="rounded bg-white dark:bg-slate-900 px-1.5 py-0.5 font-mono text-xs font-bold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                  {liveStudent.className}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <ColorModeToggle compact />
              <button
                type="button"
                onClick={() => toggleAccessibilityPref('arabicGlossary')}
                aria-pressed={Boolean(accessibilityPrefs.arabicGlossary)}
                aria-label={
                  accessibilityPrefs.arabicGlossary
                    ? 'Language: Arabic translations enabled — switch to English only'
                    : 'Language: English — switch to show Arabic translations'
                }
                className={`studio-icon-btn studio-btn-sm border ${
                  accessibilityPrefs.arabicGlossary
                    ? 'border-strand-programming bg-strand-programming text-white'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-strand-systems dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                }`}
              >
                <Globe className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">
                  {accessibilityPrefs.arabicGlossary ? 'العربية' : 'EN'}
                </span>
              </button>
              <button
                type="button"
                data-custom-sfx="true"
                onClick={() => {
                  const nextMuted = magicSoundFx.toggleMuted();
                  if (!nextMuted) magicSoundFx.playVolumePreview();
                }}
                aria-pressed={audioMuted}
                aria-label={audioMuted ? 'Unmute all sound' : 'Mute all sound'}
                className={`studio-icon-btn studio-btn-sm border ${
                  audioMuted
                    ? 'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-200'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-strand-systems dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                }`}
              >
                {audioMuted ? (
                  <VolumeX className="h-4 w-4 shrink-0" />
                ) : (
                  <Volume2 className="h-4 w-4 shrink-0" />
                )}
              </button>
              <AudioControlPill compact />
              <button
                type="button"
                onClick={handleFinishAndLock}
                aria-label="Exit and lock pupil session"
                className="studio-btn-primary studio-icon-btn studio-btn-sm !px-0 sm:!px-3"
              >
                <Lock className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" />
                <span className="hidden sm:inline">Exit</span>
              </button>
            </div>
          </div>
        </header>

        <main
          id="pupil-main-content"
          className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 lg:px-8 py-4 sm:py-6 flex items-start justify-center"
        >
          <StudentSafetyCheckGate
            student={liveStudent}
            showArabicGlossary={Boolean(accessibilityPrefs.arabicGlossary)}
            onComplete={handleCompleteSafetyCheck}
            onSignOut={handleFinishAndLock}
          />
        </main>

        <footer className="mt-auto border-t border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/90 px-4 py-2.5 no-print">
          <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-2 px-1 sm:px-2 lg:px-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>{IP_COPYRIGHT.shortNotice}</span>
          </div>
        </footer>
      </div>
    );
  }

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
      className={`min-h-screen flex flex-col text-ink-primary overflow-x-hidden atelier-canvas ${
        isHomeMode ? 'bg-amber-50/20 dark:bg-emerald-950/15' : ''
      }`}
    >
      {/* Interactive SEND Reading Ruler Overlay */}
      {accessibilityPrefs.readingRuler && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 z-40 h-14 border-y-2 border-strand-systems/40 bg-amber-200/20 transition-transform duration-75 no-print"
          style={{ top: Math.max(0, rulerY - 28) }}
        />
      )}

      <a href="#pupil-main-content" className="skip-to-content">
        Skip to my lesson
      </a>
      {/* Clean Single Top Bar: Brand + Student Name | 3 Big Tabs | Help, Theme, Sound, Aa, Exit */}
      <header className="studio-header min-h-14 no-print">
        <div className="mx-auto flex h-full w-full max-w-[1600px] items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-4 2xl:px-8">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="shrink-0">
              <SchoolBrandMark
                compact
                showTagline={false}
                subtitle=""
                emblemOnlyBelowSm
                href="#/pupil"
                onClick={handleGoHome}
                ariaLabel="MyComputing Pupil Home"
              />
            </div>
            <button
              type="button"
              onClick={() => openSecondaryTab('profile')}
              className="hidden sm:inline-flex studio-btn-sm items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 px-2.5 text-left transition-colors hover:border-strand-systems shrink-0 whitespace-nowrap"
              title="Open My Profile"
            >
              <ProfileAvatar
                name={greetingName}
                avatarDataUrl={liveStudent.profile?.avatarDataUrl}
                avatarPresetId={liveStudent.profile?.avatarPresetId}
                size="xs"
              />
              <span className="hidden 2xl:inline font-display text-xs font-bold text-ink-primary whitespace-nowrap">
                {greetingName}
                <span className="mx-1 text-slate-400" aria-hidden="true">·</span>
                <span className="font-mono text-ink-secondary font-semibold">{liveStudent.className}</span>
              </span>
              <span className="2xl:hidden font-mono text-xs font-bold text-ink-primary whitespace-nowrap">
                {liveStudent.className}
              </span>
            </button>
          </div>

          <nav
            aria-label="Primary pupil navigation"
            className="hidden lg:flex items-center justify-center shrink-0"
          >
            <div
              role="tablist"
              aria-label="Pupil hubs"
              className="inline-flex items-center gap-1 2xl:gap-1.5"
            >
              {primaryHubs.map((hub, hubIdx) => {
                const Icon = hub.icon;
                return (
                  <button
                    key={hub.id}
                    type="button"
                    role="tab"
                    aria-selected={hub.active}
                    tabIndex={hub.active ? 0 : -1}
                    onKeyDown={(e) => {
                      const total = primaryHubs.length;
                      let nextIdx = -1;
                      if (e.key === 'ArrowRight') nextIdx = (hubIdx + 1) % total;
                      else if (e.key === 'ArrowLeft') nextIdx = (hubIdx - 1 + total) % total;
                      else if (e.key === 'Home') nextIdx = 0;
                      else if (e.key === 'End') nextIdx = total - 1;
                      if (nextIdx >= 0) {
                        e.preventDefault();
                        primaryHubs[nextIdx]?.onClick();
                        const siblings =
                          e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                            '[role="tab"]'
                          );
                        siblings?.[nextIdx]?.focus();
                      }
                    }}
                    onClick={hub.onClick}
                    data-custom-sfx="true"
                    className={`tactile-pill inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-2.5 2xl:px-4 text-xs font-bold whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems/50 ${
                      hub.active ? hub.activeClass : hub.idleClass
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="xl:hidden whitespace-nowrap">
                      {'shortLabel' in hub && hub.shortLabel ? hub.shortLabel : hub.label}
                    </span>
                    <span className="hidden xl:inline whitespace-nowrap">{hub.label}</span>
                    {hub.id === 'play' && gamesLocked && (
                      <Lock className="h-3 w-3 opacity-70 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </nav>

          <div className="flex items-center gap-1 2xl:gap-1.5 shrink-0">
            {/* Pupil Global Quick-Search trigger (Ctrl+K or /) */}
            <button
              type="button"
              onClick={() => {
                magicSoundFx.playTap();
                setQuickSearchOpen(true);
              }}
              title="Quick search lessons, vocabulary, mini-games, and badges (Ctrl+K or /)"
              aria-label="Quick search lessons, vocabulary, mini-games, and badges"
              className="hidden sm:inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-300/80 dark:border-slate-700 bg-white/90 dark:bg-slate-800/90 px-2 2xl:px-3 text-xs font-bold text-blue-950 dark:text-slate-100 hover:border-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="h-4 w-4 shrink-0 text-blue-900 dark:text-amber-300" />
              <span className="hidden 2xl:inline">Search</span>
            </button>

            {/* Silent Need Help hand toggle directly on the pupil toolbar */}
            {activeLesson && activeLesson.objectives[0] && (
              <button
                type="button"
                aria-pressed={hasToolbarSilentHand}
                onClick={() => {
                  const firstObjId = activeLesson.objectives[0].id;
                  if (hasToolbarSilentHand) {
                    dataService.clearAllPupilSilentHandsForStudent(liveStudent.code);
                    magicSoundFx.playToggle(false);
                  } else {
                    handleToggleSilentHand(firstObjId, false);
                    magicSoundFx.playHintShimmer();
                  }
                }}
                title={
                  hasToolbarSilentHand
                    ? 'Silent hand raised — tap to lower your hand'
                    : 'Quietly ask your teacher for help'
                }
                aria-label={hasToolbarSilentHand ? 'Lower silent help hand' : 'Need Help — raise silent hand'}
                className={`inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border px-2 2xl:px-3 text-xs font-bold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-media/50 ${
                  hasToolbarSilentHand
                    ? 'border-strand-media-deep bg-strand-media text-white'
                    : 'border-strand-media/40 bg-strand-media-tint text-strand-media-deep hover:bg-red-100 dark:border-red-700/80 dark:bg-red-950/65 dark:text-red-100 dark:hover:bg-red-900/70'
                }`}
              >
                <Hand className="h-4 w-4 shrink-0" />
                <span className="hidden 2xl:inline">
                  {hasToolbarSilentHand ? 'Hand Raised' : 'Need Help'}
                </span>
              </button>
            )}

            {/* Unified Help, Notices & Teacher Message button */}
            <button
              type="button"
              onClick={() => openSecondaryTab('help')}
              className={`relative hidden md:inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border px-2 2xl:px-3 text-xs font-bold transition-colors whitespace-nowrap ${
                activeTab === 'help'
                  ? 'border-strand-programming bg-strand-programming text-white'
                  : 'border-slate-300 bg-white text-slate-800 hover:border-strand-programming dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
              }`}
              title="Help, Notices & Message Teacher"
              aria-label="Help, Notices and Message Teacher"
            >
              <HelpCircle className="h-4 w-4 shrink-0" />
              <span className="hidden 2xl:inline">Help</span>
              {combinedHelpBadge > 0 && (
                <span className="absolute -top-1 -right-1 sm:static inline-flex h-5 min-w-[20px] items-center justify-center rounded-full sm:rounded-md bg-strand-media px-1 font-mono text-xs font-extrabold text-white shadow-xs">
                  {combinedHelpBadge > 9 ? '9+' : combinedHelpBadge}
                </span>
              )}
            </button>

            <ColorModeToggle compact iconOnlyBelow2xl />

            {/* Language Selector Icon (English default; Arabic translations shown only when selected) */}
            <button
              type="button"
              onClick={() => toggleAccessibilityPref('arabicGlossary')}
              aria-pressed={Boolean(accessibilityPrefs.arabicGlossary)}
              aria-label={
                accessibilityPrefs.arabicGlossary
                  ? 'Language: Arabic translations enabled — switch to English only'
                  : 'Language: English — switch to show Arabic translations'
              }
              title={
                accessibilityPrefs.arabicGlossary
                  ? 'Arabic translations ON — click for English only'
                  : 'Language: English — click to show Arabic translations'
              }
              className={`hidden sm:inline-flex studio-icon-btn studio-btn-sm border ${
                accessibilityPrefs.arabicGlossary
                  ? 'border-strand-programming bg-strand-programming text-white'
                  : 'border-slate-300 bg-white text-slate-800 hover:border-strand-systems dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
              }`}
            >
              <Globe className="h-4 w-4 shrink-0" />
              <span className="hidden 2xl:inline">
                {accessibilityPrefs.arabicGlossary ? 'العربية' : 'EN'}
              </span>
            </button>

            {/* 1-Tap Global Audio Mute Toggle */}
            <button
              type="button"
              data-custom-sfx="true"
              onClick={() => {
                const nextMuted = magicSoundFx.toggleMuted();
                if (!nextMuted) magicSoundFx.playVolumePreview();
              }}
              aria-pressed={audioMuted}
              aria-label={audioMuted ? 'Unmute all sound' : 'Mute all sound'}
              title={audioMuted ? 'Muted — tap to turn sound on' : 'Sound on — tap to mute'}
              className={`studio-icon-btn studio-btn-sm border ${
                audioMuted
                  ? 'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-200'
                  : 'border-slate-300 bg-white text-slate-800 hover:border-strand-systems dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
              }`}
            >
              {audioMuted ? (
                <VolumeX className="h-4 w-4 shrink-0" />
              ) : (
                <Volume2 className="h-4 w-4 shrink-0" />
              )}
            </button>

            {/* Sound & Volume Controls (Enable/Disable, Mute, Volume +/- & Slider) */}
            <div className="hidden sm:block">
              <AudioControlPill compact />
            </div>

            {/* Simplified Aa Reading & SEND Support Menu (3 quick buttons + More) */}
            <div className="relative">
              <button
                ref={aaTriggerRef}
                type="button"
                data-custom-sfx="true"
                onClick={() =>
                  setShowAccessibilityMenu((prev) => {
                    const next = !prev;
                    if (next) magicSoundFx.playHoloExpand();
                    else magicSoundFx.playHoloCollapse();
                    return next;
                  })
                }
                aria-expanded={showAccessibilityMenu}
                aria-label="Reading and Accessibility Settings"
                title="Reading & Support (Aa)"
                className={`relative studio-icon-btn studio-btn-sm border ${
                  activeAccessibilityCount > 0 || showAccessibilityMenu
                    ? 'border-strand-systems bg-blue-50 text-strand-systems-deep dark:border-blue-400 dark:bg-blue-950/90 dark:text-blue-200'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-strand-systems dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                }`}
              >
                <span>Aa</span>
                {activeAccessibilityCount > 0 && (
                  <span className="absolute -top-1 -right-1 sm:static inline-flex h-5 min-w-[20px] items-center justify-center rounded-full sm:rounded-md bg-strand-systems px-1 font-mono text-xs font-extrabold text-white shadow-xs">
                    {activeAccessibilityCount}
                  </span>
                )}
              </button>

              {typeof document !== 'undefined' &&
                createPortal(
                  <AnimatePresence>
                    {showAccessibilityMenu && (
                      <div
                        ref={aaPopoverRef}
                        role="dialog"
                        aria-modal="true"
                        aria-label="Reading and special needs support"
                        data-custom-sfx="true"
                        style={{
                          position: 'fixed',
                          left: aaCoords.left,
                          top: aaCoords.top,
                          width: aaCoords.width,
                          zIndex: 9999,
                          maxHeight: 'calc(100dvh - 24px)',
                        }}
                      >
                        <motion.div
                          initial={{ opacity: 0, scale: 0.96, y: -8 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.97, y: -6 }}
                          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                          className="liquid-glass-pro max-h-[calc(100dvh-24px)] overflow-y-auto rounded-2xl border-2 border-strand-systems/35 bg-white/95 dark:bg-slate-900/95 dark:border-blue-500/40 p-3.5 shadow-[0_24px_60px_rgba(15,23,42,0.28)] space-y-2"
                        >
                          <div className="relative z-10 flex items-center justify-between">
                            <span className="font-display text-xs font-extrabold text-ink-primary">
                              Reading Help (Aa)
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                magicSoundFx.playHoloCollapse();
                                setShowAccessibilityMenu(false);
                              }}
                              className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/75 dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-white"
                              aria-label="Close accessibility menu"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>

                          {/* 3 One-Tap Quick Options */}
                          <div className="relative z-10 space-y-1.5">
                            {(
                              [
                                {
                                  key: 'readingFriendly' as const,
                                  label: 'Easy Reading',
                                  desc: 'Wider letters and spacing',
                                },
                                {
                                  key: 'arabicGlossary' as const,
                                  label: 'Arabic Help',
                                  desc: 'Show Arabic word translations',
                                },
                                {
                                  key: 'calmFocusMode' as const,
                                  label: 'Calm Mode',
                                  desc: 'Hide extra bars to focus',
                                },
                              ] as const
                            ).map((opt) => {
                              const enabled = accessibilityPrefs[opt.key];
                              return (
                                <button
                                  key={opt.key}
                                  type="button"
                                  onClick={() => toggleAccessibilityPref(opt.key)}
                                  className={`flex w-full min-h-[48px] items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-left transition-colors ${
                                    enabled
                                      ? 'border-strand-programming bg-emerald-50/90 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/75 dark:text-emerald-100'
                                      : 'border-slate-200/80 bg-white/70 text-slate-800 hover:bg-white/95 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-extrabold leading-tight">{opt.label}</div>
                                    <div className="text-xs text-slate-500 dark:text-slate-300">{opt.desc}</div>
                                  </div>
                                  <span
                                    className={`rounded-md px-1.5 py-0.5 font-mono text-xs font-extrabold shrink-0 ${
                                      enabled ? 'bg-strand-programming text-white' : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                                    }`}
                                  >
                                    {enabled ? 'ON' : 'OFF'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              setShowMoreAa((v) => {
                                const next = !v;
                                if (next) magicSoundFx.playHoloExpand();
                                else magicSoundFx.playHoloCollapse();
                                return next;
                              })
                            }
                            aria-expanded={showMoreAa}
                            className="relative z-10 flex min-h-[48px] w-full items-center justify-between rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/75 dark:bg-slate-800/85 px-3 py-2 text-xs font-extrabold text-strand-systems dark:text-blue-300 hover:bg-white dark:hover:bg-slate-800"
                          >
                            <span>More reading options</span>
                            <PrismExpandOrb open={showMoreAa} accent="cobalt" size="sm" />
                          </button>

                          <PrismCollapseBody open={showMoreAa} className="relative z-10 space-y-2 pt-1">
                            <div className="rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/70 dark:bg-slate-800/75 p-2.5 space-y-1.5">
                              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                                Page Colour Tint
                              </div>
                              <div className="grid grid-cols-2 gap-1.5">
                                {(
                                  [
                                    { id: 'none', label: 'Off', swatch: 'bg-white' },
                                    { id: 'cream', label: 'Cream', swatch: 'bg-strand-data-tint' },
                                    { id: 'soft-blue', label: 'Blue', swatch: 'bg-blue-50' },
                                    { id: 'soft-mint', label: 'Mint', swatch: 'bg-strand-programming-tint' },
                                  ] as const
                                ).map((tint) => {
                                  const active = (accessibilityPrefs.readingOverlay ?? 'none') === tint.id;
                                  return (
                                    <button
                                      key={tint.id}
                                      type="button"
                                      onClick={() => updateAccessibilityPrefs({ readingOverlay: tint.id })}
                                      className={`min-h-[48px] whitespace-nowrap rounded-lg border px-2 py-1 text-xs font-extrabold transition-all ${tint.swatch} ${
                                        active
                                          ? 'border-strand-systems ring-2 ring-strand-systems/30 text-strand-systems-deep'
                                          : 'border-slate-300 text-slate-700'
                                      }`}
                                    >
                                      {tint.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/70 dark:bg-slate-800/75 p-2.5 space-y-1.5">
                              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                                Voice Reading Speed (TTS)
                              </div>
                              <div className="grid grid-cols-3 gap-1.5">
                                {(
                                  [
                                    { rate: 0.8 as const, label: '0.8× Slow' },
                                    { rate: 1 as const, label: '1.0× Normal' },
                                    { rate: 1.15 as const, label: '1.15× Fast' },
                                  ] as const
                                ).map((opt) => {
                                  const active = (accessibilityPrefs.speechRate ?? 1) === opt.rate;
                                  return (
                                    <button
                                      key={opt.rate}
                                      type="button"
                                      onClick={() => updateAccessibilityPrefs({ speechRate: opt.rate })}
                                      className={`min-h-[48px] whitespace-nowrap rounded-lg border px-1.5 py-1 text-xs font-extrabold transition-all ${
                                        active
                                          ? 'border-strand-systems bg-strand-systems-tint text-strand-systems-deep dark:border-blue-400 dark:bg-blue-950/80 dark:text-blue-200 ring-2 ring-strand-systems/25'
                                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {(
                              [
                                {
                                  key: 'readingRuler' as const,
                                  label: 'Reading Focus Ruler',
                                  desc: 'Line highlight follows pointer',
                                },
                                {
                                  key: 'extraTimeNoPressure' as const,
                                  label: 'Extra Time (No Timers)',
                                  desc: 'Hides countdown timers',
                                },
                                {
                                  key: 'highContrast' as const,
                                  label: 'High Contrast',
                                  desc: 'Strong dark text & borders',
                                },
                                {
                                  key: 'reducedMotion' as const,
                                  label: 'Less Movement',
                                  desc: 'Turns off animations',
                                },
                              ] as const
                            ).map((opt) => {
                              const enabled = accessibilityPrefs[opt.key];
                              return (
                                <button
                                  key={opt.key}
                                  type="button"
                                  onClick={() => toggleAccessibilityPref(opt.key)}
                                  className={`flex w-full min-h-[48px] items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-left transition-colors ${
                                    enabled
                                      ? 'border-strand-programming bg-emerald-50/90 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/75 dark:text-emerald-100'
                                      : 'border-slate-200/80 bg-white/70 text-slate-800 hover:bg-white/95 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-extrabold leading-tight">{opt.label}</div>
                                    <div className="text-xs text-slate-500 dark:text-slate-300">{opt.desc}</div>
                                  </div>
                                  <span
                                    className={`rounded-md px-1.5 py-0.5 font-mono text-xs font-extrabold shrink-0 ${
                                      enabled ? 'bg-strand-programming text-white' : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                                    }`}
                                  >
                                    {enabled ? 'ON' : 'OFF'}
                                  </span>
                                </button>
                              );
                            })}
                          </PrismCollapseBody>
                        </motion.div>
                      </div>
                    )}
                  </AnimatePresence>,
                  (document.fullscreenElement as HTMLElement | null) ?? document.body
                )}
            </div>

            <div className="ml-0.5 pl-1.5 border-l border-slate-200 dark:border-slate-700 flex items-center gap-1.5 shrink-0">
              {isTeacherPreview && onReturnToTeacher && (
                <button
                  type="button"
                  onClick={() => {
                    lessonAudio.stop();
                    onReturnToTeacher();
                  }}
                  className="studio-btn-secondary studio-icon-btn studio-btn-sm !px-0 sm:!px-3"
                  title="Return to Teacher Portal"
                  aria-label="Return to Teacher Portal"
                >
                  <ArrowLeft className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Teacher</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleFinishAndLock}
                aria-label="Exit and lock pupil session"
                title="Exit"
                className="studio-btn-primary studio-icon-btn studio-btn-sm !px-0 sm:!px-3"
              >
                <Lock className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" />
                <span className="hidden sm:inline">Exit</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Teacher-Pushed Classroom Focus Signal */}
      {activePushedFocusSignal?.mode === 'eyes-front' && (
        <div
          role="status"
          aria-live="assertive"
          className="no-print border-b-2 border-strand-systems-deep bg-arcade-surface px-4 py-3 text-center text-white shadow-sm"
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
            Quiet Coding — Work calmly and use Help if you are stuck
          </p>
        </div>
      )}
      {activePushedFocusSignal?.mode === 'save-logoff' && (
        <div
          role="status"
          aria-live="assertive"
          className="no-print border-b-2 border-strand-media-deep bg-strand-media-deep px-4 py-3 text-center text-white shadow-sm"
        >
          <p className="mx-auto flex max-w-6xl items-center justify-center gap-2 font-display text-sm sm:text-base font-extrabold tracking-wide">
            Save &amp; Log Off — Save your work, close apps, and tuck your chair neatly
          </p>
        </div>
      )}
      {visibleLiveNudge && (
        <div
          role="status"
          aria-live="polite"
          className="no-print px-3 sm:px-6 pt-2"
        >
          <div className="liquid-glass-card mx-auto flex max-w-4xl items-center justify-between gap-3 rounded-2xl border border-amber-500/55 dark:border-amber-400/50 bg-amber-50/90 dark:bg-slate-900/90 px-4 py-2.5 text-slate-900 dark:text-amber-50 shadow-md">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950 shadow-xs">
                <Bell className="h-4 w-4" />
              </span>
              <p className="font-display text-xs sm:text-sm font-extrabold leading-snug">
                <span className="text-amber-900 dark:text-amber-300">{teacherName}:</span>{' '}
                {visibleLiveNudge.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDismissedNudgeId(visibleLiveNudge.id)}
              aria-label="Dismiss teacher reminder"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-amber-400/70 dark:border-amber-500/50 bg-white/80 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 hover:bg-amber-100 dark:hover:bg-slate-700 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
      {visibleLiveStarAward && (
        <div
          role="status"
          aria-live="polite"
          className="no-print relative px-3 sm:px-6 pt-2"
        >
          <div className="liquid-glass-card relative mx-auto flex max-w-4xl items-center justify-between gap-3 overflow-hidden rounded-2xl border border-emerald-500/55 dark:border-emerald-400/50 bg-emerald-50/90 dark:bg-slate-900/90 px-4 py-2.5 text-slate-900 dark:text-emerald-50 shadow-md">
            <CelebrationBurst triggerKey={starConfettiKey} particleCount={18} />
            <div className="relative z-10 flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
                <Star className="h-4 w-4" />
              </span>
              <p className="font-display text-xs sm:text-sm font-extrabold leading-snug">
                <span className="text-emerald-900 dark:text-emerald-300">
                  +{visibleLiveStarAward.xpDelta} XP Star Award
                </span>{' '}
                ({visibleLiveStarAward.newTotalXp} XP total) — {visibleLiveStarAward.reason}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDismissedStarAwardId(visibleLiveStarAward.id)}
              aria-label="Dismiss star award notification"
              className="relative z-10 inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-emerald-400/70 dark:border-emerald-500/50 bg-white/80 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 hover:bg-emerald-100 dark:hover:bg-slate-700 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
      {activePushedFocusSignal?.mode === 'wrap-up' && (
        <div
          role="status"
          aria-live="assertive"
          className="no-print border-b-2 border-amber-700 bg-amber-500 px-4 py-2.5 text-center text-slate-950 shadow-sm"
        >
          <p className="mx-auto flex max-w-6xl items-center justify-center gap-2 font-display text-sm font-extrabold tracking-wide">
            Final 3 Minutes — Wrap-Up! Finish your Quick Check &amp; Traffic Light before signing out
          </p>
        </div>
      )}
      {activePushedFocusSignal?.mode === 'stretch-break' && (
        <div
          role="status"
          aria-live="polite"
          className="no-print border-b-2 border-emerald-800 bg-emerald-600 px-4 py-2.5 text-center text-white shadow-sm"
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3">
            <p className="font-display text-sm font-extrabold tracking-wide">
              <span aria-hidden="true">🧘</span> 20-20-20 Class Stretch — Rest your eyes &amp; stretch for 20 seconds!
            </p>
            {!wellnessOpen && (
              <button
                type="button"
                onClick={() => handleOpenWellnessBreak(PHYSICAL_SAFETY_TIPS[0].id)}
                className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-white/60 bg-white px-3 text-xs font-extrabold text-emerald-900 hover:bg-emerald-50"
              >
                Open Break Card
              </button>
            )}
          </div>
        </div>
      )}

      {/* Synced Live Virtual Classroom Bar (appears ONLY when teacher goes live) */}
      <PupilVirtualClassroomBar
        student={liveStudent}
        activeUnit={activeUnit}
        activeLesson={activeLesson}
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

      {/* Main Content Container (Mobile 3-Hub Navigation sits in thumb-friendly bottom dock) */}
      <main
        id="pupil-main-content"
        className={`mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 lg:px-8 pt-3 ${
          isModern ? 'pb-32 lg:pb-16' : 'pb-12'
        }`}
      >
        {/* Shared ICT Lab Safety Banner + 15-Minute Auto-Signout (clock hidden during Extra Time) */}
        {!isHomeMode && (
          <SharedLabSafetyBanner
            hideCountdown={Boolean(accessibilityPrefs.extraTimeNoPressure)}
            onExpire={() =>
              onLockLogout(
                'Your session locked automatically after 15 minutes of inactivity to protect your work.'
              )
            }
            onSignOutNow={handleFinishAndLock}
          />
        )}

        {/* Compact After-School Home Mode Banner & Blocking E-Safety Pledge */}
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
            isModern={isModern}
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
              if (homeModeSettings.requireESafetyPledge !== false && !homePledgeConfirmed) return;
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

        {isHomeMode && homeModeSettings.requireESafetyPledge !== false && !homePledgeConfirmed ? (
          <div className="my-6 rounded-2xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 p-6 text-center space-y-2">
            <h2 className="font-display text-lg font-extrabold text-amber-950 dark:text-amber-100">
              Confirm your Home E-Safety Pledge first
            </h2>
            <p className="text-sm text-amber-900 dark:text-amber-200 max-w-md mx-auto">
              Please tick and accept the 3 safety rules above to unlock your lesson, slides, and practice activities at home.
            </p>
          </div>
        ) : (
        <>

        {/* Lower KS2 Focus Layout: Calm More Tools Drawer & Mode Switch */}
        {lowerKs2FocusMode && showMoreToolsDrawer && (
          <section
            aria-label="More Computing Tools"
            className="mb-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-3 no-print"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-extrabold text-ink-primary">
                  More Computing Tools &amp; Rewards
                </h2>
                <p className="text-xs text-ink-secondary">
                  Calm Focus Layout is on for {liveStudent.yearGroup}. Open any extra tool below or switch to All Tools anytime.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleLowerKs2FocusMode}
                  className="studio-btn-secondary min-h-[44px] text-xs px-3.5 py-2 whitespace-nowrap"
                >
                  Switch to All Tools
                </button>
                <button
                  type="button"
                  onClick={() => setShowMoreToolsDrawer(false)}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-200 hover:bg-slate-100"
                  aria-label="Close More Tools"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
              {[
                { id: 'scratch' as const, label: 'Coding & Tools', icon: Layers },
                { id: 'studio' as const, label: 'Creative Studio', icon: Palette },
                { id: 'gallery' as const, label: 'My Rewards', icon: Trophy },
                { id: 'journey' as const, label: 'Unit Journey', icon: Compass },
                { id: 'profile' as const, label: 'My Profile', icon: Award },
              ].map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      openSecondaryTab(item.id);
                      setShowMoreToolsDrawer(false);
                    }}
                    className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-extrabold transition-colors whitespace-nowrap ${
                      active
                        ? 'border-strand-systems bg-strand-systems text-white'
                        : 'border-slate-200 bg-canvas text-ink-primary hover:border-strand-systems hover:bg-strand-systems-tint'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Interactive Quick Section Launcher Buttons (shown in secondary hubs so Today's Lesson stays zero-clutter) */}
        {!accessibilityPrefs.calmFocusMode && activeTab !== 'pack' && (
          <nav
            aria-label="Quick student sections"
            className="mb-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 w-full no-print"
          >
            {(
              [
                {
                  id: 'pack' as const,
                  label: "Today's Lesson",
                  hint: activeLesson ? `Lesson ${activeLesson.lessonNumber}` : 'Steps',
                  icon: BookOpen,
                  active: false,
                  activeCls: 'border-strand-systems bg-strand-systems text-white dark:border-blue-500 dark:bg-blue-600 dark:text-white shadow-sm',
                  iconBg: 'bg-strand-systems-tint text-strand-systems',
                },
                {
                  id: 'games' as const,
                  label: 'Games Arcade',
                  hint: gamesLocked ? 'Finish lesson' : '6 Games',
                  icon: Gamepad2,
                  active: activeTab === 'games',
                  activeCls: 'border-strand-programming bg-strand-programming text-white dark:border-emerald-500 dark:bg-emerald-700 dark:text-white shadow-sm',
                  iconBg: 'bg-strand-programming-tint text-strand-programming',
                },
                {
                  id: 'wordwall' as const,
                  label: 'Word Wall',
                  hint: liveStudent.yearGroup,
                  icon: Sparkles,
                  active: activeTab === 'wordwall',
                  activeCls: 'border-strand-data bg-strand-data text-slate-950 shadow-sm',
                  iconBg: 'bg-strand-data-tint text-strand-data-deep',
                },
                {
                  id: 'studio' as const,
                  label: 'Create Studio',
                  hint: 'Code & Build',
                  icon: Palette,
                  active: activeTab === 'studio' || activeTab === 'scratch',
                  activeCls: 'border-strand-systems-deep bg-strand-systems-deep text-white dark:border-blue-500 dark:bg-blue-700 dark:text-white shadow-sm',
                  iconBg: 'bg-blue-50 text-strand-systems-deep dark:bg-blue-950/80 dark:text-blue-300',
                },
                {
                  id: 'journey' as const,
                  label: 'Unit Map',
                  hint: liveStudent.yearGroup,
                  icon: Compass,
                  active: activeTab === 'journey',
                  activeCls: 'border-strand-media bg-strand-media text-white shadow-sm',
                  iconBg: 'bg-strand-media-tint text-strand-media-deep dark:bg-red-950/80 dark:text-red-200',
                },
                {
                  id: 'gallery' as const,
                  label: 'My Rewards',
                  hint: `${pupilBadges.verifiedGreens} Greens`,
                  icon: Trophy,
                  active: isRewardsHub,
                  activeCls: 'border-strand-data bg-strand-data text-slate-950 shadow-sm',
                  iconBg: 'bg-amber-50 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300',
                },
              ] as const
            ).map((sec) => {
              const Icon = sec.icon;
              return (
                <button
                  key={sec.id}
                  type="button"
                  data-custom-sfx="true"
                  onClick={() => {
                    magicSoundFx.playTabSwitch();
                    openSecondaryTab(sec.id);
                  }}
                  aria-pressed={sec.active}
                  className={`tactile-pill flex min-h-[58px] w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-start transition-all duration-150 ${
                    sec.active
                      ? sec.activeCls
                      : 'surface-elevated border-slate-200 border-b-slate-300 dark:border-slate-700 dark:border-b-slate-950 text-ink-primary hover:border-strand-systems/50'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      sec.active ? 'bg-white/20 text-current' : sec.iconBg
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-xs font-extrabold leading-tight truncate">
                      {sec.label}
                    </span>
                    <span
                      className={`block text-xs leading-tight mt-0.5 truncate ${
                        sec.active ? 'opacity-90' : 'text-ink-secondary'
                      }`}
                    >
                      {sec.hint}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>
        )}

        {/* Contextual Sub-Navigation (Streamlined in Lower KS2 Focus Layout, full segmented tabs otherwise) */}
        {lowerKs2FocusMode && !accessibilityPrefs.calmFocusMode && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary no-print">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-ink-primary">Focus Layout ({liveStudent.yearGroup})</span>
              <span aria-hidden="true">·</span>
              <span>{pupilBadges.verifiedGreens} Verified Green{pupilBadges.verifiedGreens === 1 ? '' : 's'}</span>
            </div>
            <button
              type="button"
              onClick={toggleLowerKs2FocusMode}
              className="font-semibold text-strand-systems hover:underline whitespace-nowrap"
            >
              Show All Tabs
            </button>
          </div>
        )}

        {!lowerKs2FocusMode && isLearnHub && !accessibilityPrefs.calmFocusMode && (
          isModern ? (
            <div className="mb-3 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 no-print">
              <PrismSegmentedTabs
                items={[
                  { id: 'pack', label: "Lesson", icon: BookOpen },
                  { id: 'wordwall', label: 'Words', icon: Sparkles },
                  { id: 'scratch', label: 'Tools', icon: Layers },
                ]}
                activeId={activeTab as 'pack' | 'wordwall' | 'scratch'}
                onChange={(id) => openSecondaryTab(id)}
                layoutId="pupil-learn-hub-tabs"
                ariaLabel="My Lesson sections"
                accent="cobalt"
                inlineFromSm
              />
              <div className="flex flex-wrap items-center gap-3 text-xs text-ink-secondary shrink-0">
                <span className="hidden md:inline-flex items-center gap-1.5 font-mono font-bold text-strand-programming-deep">
                  <HouseStyleIcon id="verified-green" className="h-3.5 w-3.5" />
                  {pupilBadges.verifiedGreens} Verified Green{pupilBadges.verifiedGreens === 1 ? '' : 's'}
                </span>
                <button
                  type="button"
                  onClick={toggleLowerKs2FocusMode}
                  className="font-semibold text-strand-systems hover:underline whitespace-nowrap"
                >
                  Simple Focus View
                </button>
              </div>
            </div>
          ) : (
            <div className="liquid-glass-card mb-3 rounded-2xl p-1.5 no-print">
              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div
                role="tablist"
                aria-label="My Lesson sections"
                className="grid grid-cols-3 gap-1.5 w-full sm:max-w-md"
              >
                {(
                  [
                    { id: 'pack' as const, label: "Lesson", fullLabel: "Today's Lesson", icon: BookOpen },
                    { id: 'wordwall' as const, label: 'Words', fullLabel: 'Words', icon: Sparkles },
                    { id: 'scratch' as const, label: 'Tools', fullLabel: 'Tools', icon: Layers },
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
                      className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-strand-systems text-white shadow-2xs'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-strand-systems-tint hover:text-strand-systems-deep'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="sm:hidden truncate">{sub.label}</span>
                      <span className="hidden sm:inline truncate">{sub.fullLabel}</span>
                    </button>
                  );
                })}
              </div>
              <span className="hidden md:inline-flex items-center gap-1.5 px-2 font-mono text-xs font-bold text-slate-500 dark:text-slate-300">
                <HouseStyleIcon id="verified-green" className="h-3.5 w-3.5" />
                {pupilBadges.verifiedGreens} Verified Green{pupilBadges.verifiedGreens === 1 ? '' : 's'}
              </span>
              </div>
            </div>
          )
        )}

        {isPlayHub && !accessibilityPrefs.calmFocusMode && (
          isModern ? (
            <div className="mb-3 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 no-print">
              <PrismSegmentedTabs
                items={[
                  { id: 'games', label: 'Arcade', icon: Gamepad2 },
                  { id: 'studio', label: 'Studio', icon: Palette },
                  ...(!restrictToCurrentLesson
                    ? [{ id: 'journey' as const, label: 'Unit Map', icon: Compass }]
                    : []),
                ]}
                activeId={activeTab as 'games' | 'studio' | 'journey'}
                onChange={(id) => openSecondaryTab(id)}
                layoutId="pupil-play-hub-tabs"
                ariaLabel="Play and Create sections"
                accent="emerald"
                inlineFromSm
              />
              <span className="hidden md:inline-flex items-center gap-1.5 px-2 font-mono text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                Games Best: {totalGameHighScores}
              </span>
            </div>
          ) : (
            <div className="mb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-2xs no-print">
              <div
                role="tablist"
                aria-label="Play and Create sections"
                className={`grid gap-1.5 w-full sm:max-w-lg ${
                  restrictToCurrentLesson ? 'grid-cols-2' : 'grid-cols-3'
                }`}
              >
                {(
                  [
                    { id: 'games' as const, label: 'Arcade', fullLabel: 'Computing Arcade (6)', icon: Gamepad2 },
                    { id: 'studio' as const, label: 'Studio', fullLabel: 'Creative Studio', icon: Palette },
                    ...(!restrictToCurrentLesson
                      ? [{ id: 'journey' as const, label: 'Unit Map', fullLabel: 'Unit Map', icon: Compass }]
                      : []),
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
                      className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-strand-programming text-white shadow-2xs'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-emerald-50 hover:text-strand-programming-deep'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="sm:hidden truncate">{sub.label}</span>
                      <span className="hidden sm:inline truncate">{sub.fullLabel}</span>
                    </button>
                  );
                })}
              </div>
              <span className="hidden md:inline-flex items-center gap-1.5 px-2 font-mono text-xs font-bold text-slate-500">
                Games Best: {totalGameHighScores}
              </span>
            </div>
          )
        )}

        {isRewardsHub && !accessibilityPrefs.calmFocusMode && (
          isModern ? (
            <div className="mb-3 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 no-print">
              <PrismSegmentedTabs
                items={[
                  { id: 'gallery', label: 'Achievements', icon: Trophy },
                  { id: 'profile', label: 'My Profile', icon: Star },
                ]}
                activeId={(activeTab === 'profile' ? 'profile' : 'gallery') as 'gallery' | 'profile'}
                onChange={(id) => openSecondaryTab(id)}
                layoutId="pupil-rewards-hub-tabs"
                ariaLabel="My Rewards sections"
                accent="marigold"
                inlineFromSm
              />
              <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-2 gap-y-0.5 px-2 font-mono text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                <span className="text-strand-systems-deep dark:text-blue-300">
                  {awardsProfile.xp} Score
                </span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="text-strand-data-deep dark:text-amber-300">
                  Lv {awardsProfile.rank.level} · {awardsProfile.unlockedBadgeCount}★
                </span>
              </div>
            </div>
          ) : (
            <div className="mb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-2xs no-print">
              <div
                role="tablist"
                aria-label="My Rewards sections"
                className="grid grid-cols-2 gap-1.5 w-full sm:max-w-sm"
              >
                {(
                  [
                    { id: 'gallery' as const, label: 'Achievements', icon: Trophy },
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
                      className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-strand-data text-slate-950 shadow-2xs'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-strand-data-tint hover:text-strand-data-deep'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{sub.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-center sm:justify-end gap-1.5 px-1 font-mono text-xs font-extrabold text-slate-700">
                <span className="rounded-lg bg-strand-systems-tint px-2 py-0.5 text-strand-systems-deep">
                  {awardsProfile.xp} Score
                </span>
                <span className="rounded-lg bg-strand-data-tint px-2 py-0.5 text-strand-data-deep">
                  Lv {awardsProfile.rank.level} · {awardsProfile.unlockedBadgeCount}★
                </span>
              </div>
            </div>
          )
        )}

        {/* Quick Notices & Message shortcuts when Help is open */}
        {activeTab === 'help' && (
          <div className="mb-4 grid grid-cols-2 sm:flex sm:flex-wrap gap-2 no-print">
            <button
              type="button"
              onClick={() => setShowNotificationsModal(true)}
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 sm:px-4 text-xs font-extrabold text-slate-800 dark:text-slate-100 hover:border-strand-systems hover:bg-blue-50 dark:hover:bg-slate-700"
            >
              <Bell className="h-4 w-4 text-strand-systems shrink-0" />
              <span className="truncate">Teacher Notices</span>
              {unreadNotificationCount > 0 && (
                <span className="rounded-full bg-strand-media px-1.5 py-0.5 font-mono text-xs text-white shrink-0">
                  {unreadNotificationCount}
                </span>
              )}
            </button>
            <button
              type="button"
              disabled={!controls.allowStudentMessages}
              onClick={() => setShowTeacherMessageModal(true)}
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-strand-programming/40 bg-strand-programming-tint px-3 sm:px-4 text-xs font-extrabold text-strand-programming-deep hover:bg-strand-programming-tint disabled:opacity-50"
            >
              <MessageSquare className="h-4 w-4 text-strand-programming shrink-0" />
              <span className="truncate">
                {controls.allowStudentMessages ? 'Message Teacher' : 'Messages Paused'}
              </span>
              {controls.allowStudentMessages && unreadTeacherRepliesCount > 0 && (
                <span className="rounded-full bg-strand-programming px-1.5 py-0.5 font-mono text-xs text-white shrink-0">
                  {unreadTeacherRepliesCount}
                </span>
              )}
            </button>
          </div>
        )}

        {/* Calm Blue Exam Focus / Assessment Lockdown Banner */}
        {isExamLocked && (
          <section
            role="status"
            aria-live="polite"
            className="mb-4 rounded-2xl border-2 border-strand-systems bg-strand-systems-tint px-4 py-3.5 shadow-xs no-print"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-strand-systems text-white">
                  <ShieldAlert className="h-4.5 w-4.5" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-strand-systems">
                    Assessment focus mode · {liveStudent.className}
                  </p>
                  <h2 className="font-display text-sm sm:text-base font-extrabold text-ink-primary">
                    {examLockdown?.examTitle || 'Computing Assessment in Progress'}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-strand-systems-deep">
                    Games and the Study Helper are paused during your assessment. Follow {teacherName}’s instructions carefully.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-lg border border-strand-systems/30 bg-white px-2.5 py-1 text-xs font-extrabold text-strand-systems-deep">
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
            <section className="mb-4 rounded-2xl border-2 border-strand-systems-deep bg-strand-systems-tint/70 p-4 shadow-xs no-print space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-strand-systems-deep">
                    Quick class exit ticket · Anonymous
                  </p>
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-ink-primary">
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
                          ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:border-blue-500 hover:bg-strand-systems-tint dark:hover:bg-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

        {/* Synced Whole-Class Live Quiz Arena (appears instantly whenever teacher hosts an arena) */}
        <PupilLiveQuizArenaBanner student={liveStudent} enabled={!isTeacherPreview} />

        <div ref={activeSectionRef} className="scroll-mt-20">
        <ErrorBoundary resetKey={activeTab} inline sectionLabel="Pupil Computing Portal">
        <Suspense
          fallback={
            <HouseStyleLoader
              variant="section"
              badge={activeUnit ? `${liveStudent.yearGroup} · ${activeUnit.title}` : liveStudent.yearGroup}
              title="Opening Your Computing Studio…"
              subtitle="Preparing your lesson, interactive simulator, and 3D learning pathway."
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
              <section className="house-card-blue bg-blue-50/80 dark:bg-blue-950/60 px-4 py-3.5 sm:px-5 no-print">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-strand-systems text-white">
                      <Pin className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-strand-systems dark:text-blue-300">
                        Teacher’s focus lesson · Open now
                      </p>
                      <h2 className="font-display text-sm sm:text-base font-extrabold text-ink-primary">
                        Lesson {forcedLessonObj.lessonNumber}: {forcedLessonObj.title}
                      </h2>
                      {forcedLesson.teacherNote && (
                        <p className="mt-0.5 text-xs font-semibold text-strand-systems-deep dark:text-blue-200">
                          Note from your teacher: “{forcedLesson.teacherNote}”
                        </p>
                      )}
                    </div>
                  </div>
                  {forcedLesson.lockedToLesson && (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-strand-systems/30 bg-white dark:bg-slate-800 dark:border-blue-700 px-2.5 py-1 text-xs font-extrabold text-strand-systems-deep dark:text-blue-200">
                      <Lock className="h-3 w-3" />
                      Focused on this lesson
                    </span>
                  )}
                </div>
              </section>
            )}

            {/* Priority Classroom Gates (E-Safety Pledge & Live Online Exams remain immediately accessible) */}
            <PupilESafetyPledgeModal student={liveStudent} />
            <PupilOnlineExamRunner
              student={liveStudent}
              noTimers={Boolean(accessibilityPrefs.extraTimeNoPressure)}
            />

            {/* Calm Today's Focus Strip: keeps Lesson Step 1 immediately above the fold while offering 1-tap Homework/Extras & Worry support */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 sm:px-3 sm:py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 no-print">
              <button
                type="button"
                onClick={() => setShowTodayExtras((prev) => !prev)}
                aria-expanded={showTodayExtras}
                className={`min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center sm:justify-start gap-2 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors ${
                  showTodayExtras
                    ? 'border-strand-systems bg-strand-systems-tint text-strand-systems-deep dark:border-blue-400 dark:bg-blue-950/80 dark:text-blue-200'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <Sparkles className="h-4 w-4 text-strand-systems dark:text-blue-300 shrink-0" />
                <span className="truncate">
                  {showTodayExtras ? 'Hide My Extras' : 'Homework, Catch-Up & Extras'}
                </span>
                {todayExtrasCount > 0 && (
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md bg-strand-systems px-1.5 font-mono text-xs font-extrabold text-white shrink-0">
                    {todayExtrasCount}
                  </span>
                )}
              </button>

              <div className="w-full sm:w-auto [&>button]:w-full sm:[&>button]:w-auto [&>button]:min-h-[44px] [&>button]:justify-center">
                <PupilReportWorryModal student={liveStudent} compact />
              </div>
            </div>

            {showTodayExtras && (
              <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/90 p-3 sm:p-4 no-print">
                <PupilDigitalLeaderBanner student={liveStudent} />
                <PupilCatchUpBanner student={liveStudent} />
                <PupilHomeworkCard student={liveStudent} />
              </div>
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
                <SequencedLessonJourney
                  student={liveStudent}
                  unit={activeUnit}
                  lesson={activeLesson}
                  weekLabel={activeSlot?.week.label}
                  dateRangeLabel={activeSlot?.week.dateRangeLabel}
                  teacherName={teacherName}
                  isHomeMode={isHomeMode}
                  isModern={isModern}
                  guidedStepPacing={controls.guidedStepPacing}
                  requireStepOrder={controls.requireStepOrder === true}
                  quizBestPct={activeLessonScore?.bestScorePct}
                  ratedObjectivesCount={ratedObjectivesCount}
                  totalObjectivesCount={totalObjectivesCount}
                  miniGameUnlocked={miniGameUnlocked}
                  lessonAudioPlaying={lessonAudio.playing}
                  lessonAudioRate={lessonAudio.rate}
                  onToggleAudio={lessonAudio.toggle}
                  onToggleAudioRate={lessonAudio.toggleRate}
                  onStartWellnessBreak={handleOpenWellnessBreak}
                  onOpenWeekSwitcher={
                    !restrictToCurrentLesson && !forcedLesson?.lockedToLesson
                      ? () => setMissionDrawer((prev) => (prev === "weeks" ? null : "weeks"))
                      : undefined
                  }
                  onOpenGames={controls.allowGames ? () => setActiveTab("games") : undefined}
                  onOpenWords={
                    controls.allowWordWallAndTools ? () => openSecondaryTab("wordwall") : undefined
                  }
                  onOpenGallery={() => setActiveTab("gallery")}
                  onNeedHint={() => {
                    if (activeLesson?.id) {
                      recordPupilAutoSaveEvent({
                        studentCode: liveStudent.code,
                        lessonId: activeLesson.id,
                        action: 'hint-reveal',
                        stage: 3,
                      });
                    }
                    if (onOpenHintDrawer && activeLesson && activeUnit) {
                      onOpenHintDrawer({
                        yearGroup: liveStudent.yearGroup,
                        unitTitle: activeUnit.title,
                        unitStrand: activeUnit.strand ?? '',
                        objective: activeLesson.learningObjective,
                        arabicSupport: Boolean(accessibilityPrefs.arabicGlossary),
                      });
                    } else {
                      setShowHintDrawer(true);
                    }
                  }}
                  reducedMotion={accessibilityPrefs.reducedMotion}
                  showArabicGlossary={Boolean(accessibilityPrefs.arabicGlossary)}
                  onFinishAndSignOut={handleFinishAndLock}
                  earlyFinisherChallengeSlot={
                    activeUnit && activeLesson ? (
                      <SpacedRetrievalAndParsonsCard
                        key={`early-${activeUnit.id}-${activeLesson.id}`}
                        student={liveStudent}
                        activeUnit={activeUnit}
                        activeLesson={activeLesson}
                        restrictToCurrentLesson={restrictToCurrentLesson}
                      />
                    ) : undefined
                  }
                  requestedStep={requestedJourneyStep}
                  nudgePulseActive={Boolean(visibleLiveNudge)}
                  headerNoticeSlot={
                    <>
                {/* On-Demand Collapsible Week 1–12 & Past Learning Picker */}
                {missionDrawer === 'weeks' && !forcedLesson?.lockedToLesson && (
                  <section className="house-card-blue p-4 no-print space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-strand-systems-deep">
                        <Calendar className="h-3.5 w-3.5" />
                        <span>
                          {selectedTerm} Lessons · {liveStudent.yearGroup}
                        </span>
                        <span className="rounded-md border border-blue-200 bg-strand-systems-tint px-2 py-0.5 font-mono text-xs font-bold">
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
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-slate-100"
                          aria-label="Close week switcher"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {controls.allowPastLearning &&
                      termContext.pastTerms.length > 0 &&
                      (showPastLearning || isViewingPastTerm) && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/55 px-3 py-2">
                          <span className="text-xs font-bold text-amber-950 dark:text-amber-100">Revise an earlier term:</span>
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
                                      : 'border-amber-300 dark:border-amber-600 bg-white dark:bg-slate-800 text-amber-950 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-amber-900/60'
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
                              className="flex w-[164px] h-[82px] shrink-0 flex-col justify-between overflow-hidden rounded-xl border border-dashed border-amber-300 dark:border-amber-700 bg-amber-50/60 dark:bg-amber-950/50 px-3 py-2 text-left"
                            >
                              <span className="font-mono text-xs font-bold text-amber-800 dark:text-amber-300 truncate">
                                {slot.week.label}
                              </span>
                              <span className="text-xs font-semibold text-amber-950 dark:text-amber-100 truncate">
                                Holiday Break
                              </span>
                              <span className="font-mono text-xs text-amber-800/80 dark:text-amber-200/80 truncate">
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
                              className="flex w-[164px] h-[82px] shrink-0 flex-col justify-between overflow-hidden rounded-xl border border-ink-primary/12 bg-canvas px-3 py-2 text-left opacity-75"
                            >
                              <div className="flex items-center justify-between gap-2 w-full">
                                <span className="font-mono text-xs font-bold text-ink-secondary truncate">
                                  {slot.week.label}
                                </span>
                                <Lock className="h-3 w-3 text-ink-secondary shrink-0" />
                              </div>
                              <p className="text-xs font-semibold text-ink-secondary truncate">
                                {slot.lesson?.title ?? 'Upcoming Lesson'}
                              </p>
                              <span className="font-mono text-xs text-ink-secondary truncate">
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
                                ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                                : isCurrent
                                  ? 'border-strand-systems bg-strand-systems/8 text-ink-primary hover:bg-strand-systems/14'
                                  : 'border-ink-primary/15 bg-white text-ink-primary hover:border-strand-systems'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5 w-full min-w-0">
                              <span
                                className={`font-mono text-xs font-bold truncate ${
                                  isSelected ? 'text-white/90' : 'text-strand-systems'
                                }`}
                              >
                                {slot.week.label}
                                {isCurrent ? ' · Now' : ''}
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                {hasAid && (
                                  <Gift
                                    className={`h-3.5 w-3.5 ${
                                      isSelected ? 'text-amber-300' : 'text-strand-data-deep'
                                    }`}
                                  />
                                )}
                                {slotScore && slotScore.bestScorePct >= 80 && (
                                  <CheckCircle2
                                    className={`h-3.5 w-3.5 ${
                                      isSelected ? 'text-emerald-300' : 'text-strand-programming'
                                    }`}
                                  />
                                )}
                              </div>
                            </div>
                            <p
                              className={`w-full text-xs font-semibold truncate ${
                                isSelected ? 'text-white' : 'text-ink-primary'
                              }`}
                              title={slot.lesson?.title}
                            >
                              {slot.lesson?.title}
                            </p>
                            <span
                              className={`w-full font-mono text-xs truncate ${
                                isSelected ? 'text-white/80' : 'text-ink-secondary'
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
                  <section className="studio-card lesson-frame-marigold bg-strand-data/8 px-4 py-3 no-print">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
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
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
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
                    </>
                  }
                  step1StarterSlot={
                    <PupilLabStarterAndBugJournal
                      key={`starter-step1-${activeLesson.id}`}
                      student={liveStudent}
                      activeLesson={activeLesson}
                      starterOnly
                    />
                  }
                  step2SlidesAndGuideSlot={
                    <div className="space-y-4">
                      <div className="surface-elevated flex flex-wrap items-center justify-between gap-2 rounded-2xl p-2 no-print">
                        <div className="grid grid-cols-2 gap-2 w-full sm:w-auto">
                          <button
                            type="button"
                            onClick={() => setStep2View('slides')}
                            className={`inline-flex min-h-[48px] items-center justify-center rounded-xl border border-b-4 px-4 text-xs sm:text-sm font-extrabold transition-all duration-150 active:border-b-0 active:translate-y-[3px] ${
                              step2View === 'slides'
                                ? 'border-strand-systems-deep bg-strand-systems text-white shadow-sm'
                                : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-100 hover:bg-blue-50 dark:hover:bg-slate-700'
                            }`}
                          >
                            Lesson Slides
                          </button>
                          <button
                            type="button"
                            onClick={() => setStep2View('guide')}
                            className={`inline-flex min-h-[48px] items-center justify-center rounded-xl border border-b-4 px-4 text-xs sm:text-sm font-extrabold transition-all duration-150 active:border-b-0 active:translate-y-[3px] ${
                              step2View === 'guide'
                                ? 'border-strand-programming-deep bg-strand-programming text-white shadow-sm'
                                : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-100 hover:bg-emerald-50 dark:hover:bg-slate-700'
                            }`}
                          >
                            Step-by-Step Checklist
                          </button>
                        </div>
                      </div>

                      {step2View === 'slides' ? (
                        <Suspense
                          fallback={
                            <HouseStyleLoader
                              variant="compact"
                              title="Loading lesson slides…"
                              reducedMotion={accessibilityPrefs.reducedMotion}
                            />
                          }
                        >
                          <LessonPresentationDeck
                            key={`deck-${activeUnit.id}-${activeLesson.id}`}
                            lesson={activeLesson}
                            unit={activeUnit}
                            weekLabel={activeSlot?.week.label}
                            finishLabel="Finish & Continue"
                            onFinish={() => {
                              dataService.markLessonStepCompleted(
                                liveStudent.code,
                                activeLesson.id,
                                'slidesViewed'
                              );
                              dataService.savePupilJourneyStep(
                                liveStudent.code,
                                activeLesson.id,
                                3,
                                2
                              );
                              setRequestedJourneyStep({ step: 3, nonce: Date.now() });
                            }}
                          />
                        </Suspense>
                      ) : (
                        <HomeLearningPackView
                          key={`pack-steps-${activeUnit.id}-${activeLesson.id}`}
                          lesson={activeLesson}
                          unit={activeUnit}
                          student={liveStudent}
                          studentCode={liveStudent.code}
                          weekLabel={activeSlot?.week.label}
                          dateRangeLabel={activeSlot?.week.dateRangeLabel}
                          requestedCategory={requestedPackCategory}
                          reducedMotion={accessibilityPrefs.reducedMotion}
                          showArabicGlossary={Boolean(accessibilityPrefs.arabicGlossary)}
                          maxResources={controls.maxPupilResources}
                          sequencedMode="learn-steps"
                          onStartCheckIn={() => {
                            dataService.markLessonStepCompleted(liveStudent.code, activeLesson.id, 'guideStudied');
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

                      {isExamLocked ? (
                        <section className="studio-card border-2 border-strand-systems/30 bg-strand-systems-tint/60 p-4 text-center space-y-1">
                          <p className="text-xs font-semibold text-strand-systems">
                            Assessment focus mode
                          </p>
                          <p className="text-sm font-bold text-ink-primary">
                            The Lesson Study Helper is paused while your class completes an assessment.
                          </p>
                        </section>
                      ) : (
                        <div className="no-print">
                          <PrismExpandable
                            title={
                              showStudyHelper
                                ? 'Hide Study Helper'
                                : 'Need an easier explanation? Open Study Helper'
                            }
                            icon={<Sparkles className="h-4 w-4 text-strand-systems" />}
                            accent="cobalt"
                            open={showStudyHelper}
                            onOpenChange={setShowStudyHelper}
                            bodyClassName="pt-3"
                          >
                            <AiStudyCoach
                              key={`coach-${activeUnit.id}-${activeLesson.id}`}
                              lesson={activeLesson}
                              unit={activeUnit}
                              student={student}
                            />
                          </PrismExpandable>
                        </div>
                      )}
                    </div>
                  }
                  step3PracticalLabSlot={
                    <div className="space-y-4">
                      <HomeLearningPackView
                        key={`pack-lab-${activeUnit.id}-${activeLesson.id}`}
                        lesson={activeLesson}
                        unit={activeUnit}
                        student={liveStudent}
                        studentCode={liveStudent.code}
                        weekLabel={activeSlot?.week.label}
                        dateRangeLabel={activeSlot?.week.dateRangeLabel}
                        requestedCategory={requestedPackCategory}
                        reducedMotion={accessibilityPrefs.reducedMotion}
                        showArabicGlossary={Boolean(accessibilityPrefs.arabicGlossary)}
                        maxResources={controls.maxPupilResources}
                        sequencedMode="practical-lab"
                        onStartCheckIn={() => {
                          dataService.markLessonStepCompleted(liveStudent.code, activeLesson.id, 'guideStudied');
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
                    {/* Teacher-Curated Extra Resource Links (auto-opens on uploaded files, always collapsible) */}
                    {lessonExtraLinks.length > 0 && (() => {
                      const safeExtraLinks = lessonExtraLinks
                        .map((link) => ({ link, safeHref: toSafeResourceHref(link.url) }))
                        .filter((entry): entry is { link: (typeof lessonExtraLinks)[number]; safeHref: string } =>
                          Boolean(entry.safeHref)
                        );
                      if (safeExtraLinks.length === 0) return null;
                      return (
                        <section className="no-print">
                          <PrismExpandable
                            title={`Teacher Files & Extra Links (${safeExtraLinks.length})`}
                            icon={<ExternalLink className="h-4 w-4 text-strand-programming" />}
                            accent="emerald"
                            open={showExtraTeacherLinks}
                            onOpenChange={(next) => setShowExtraTeacherLinks(next)}
                            bodyClassName="p-4"
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {safeExtraLinks.map(({ link, safeHref }) => (
                                <a
                                  key={link.id}
                                  href={safeHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="group flex items-start justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-900/90 p-3 hover:border-strand-programming hover:bg-emerald-50/40 dark:hover:bg-emerald-950/40 transition-colors"
                                >
                                  <div className="min-w-0">
                                    <p className="text-sm font-extrabold text-ink-primary group-hover:text-strand-programming truncate">
                                      {link.title}
                                    </p>
                                    {link.note && (
                                      <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                                        {link.note}
                                      </p>
                                    )}
                                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                      <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-xs font-bold text-slate-600">
                                        {link.category}
                                      </span>
                                      {link.uploadedFileName && (
                                        <span className="inline-flex items-center gap-1 rounded bg-blue-50 border border-blue-200 px-1.5 py-0.5 text-xs font-bold text-strand-systems-deep max-w-full truncate">
                                          File: {link.uploadedFileName}
                                          {link.uploadedSizeBytes
                                            ? ` (${(link.uploadedSizeBytes / 1024).toFixed(0)} KB)`
                                            : ''}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <ExternalLink className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-strand-programming mt-0.5" />
                                </a>
                              ))}
                            </div>
                          </PrismExpandable>
                        </section>
                      );
                    })()}
                    </div>
                  }
                  step4ConfidenceSlot={
                    <div className="space-y-5">
                    {/* Step 4: RAG Self-Assessment */}
                    <section ref={ragGoalsRef} className="scroll-mt-24 surface-elevated lesson-frame-cobalt p-6 sm:p-7">
                      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 dark:border-slate-700 pb-4">
                        <div>
                          <h2 className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                            Step 4 — How confident do you feel?
                          </h2>
                          <p className="mt-0.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                            Rate all {totalObjectivesCount} “I can…” statements honestly to unlock Step 5’s Knowledge Check.
                          </p>
                        </div>
                        <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-300 tabular-nums">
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
                                  <span className="mt-1 font-mono text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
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
                                                  : 'border-red-300 bg-strand-media-tint text-strand-media-deep'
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
                                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300 bg-strand-media-tint px-4 py-3">
                                  <div className="flex items-center gap-2.5 text-sm text-strand-media-deep">
                                    <span
                                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                                        needsHelp
                                          ? 'bg-strand-media text-white animate-pulse'
                                          : 'bg-strand-media-tint text-strand-media-deep'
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
                                    className={`inline-flex min-h-[48px] items-center justify-center rounded-xl border border-b-4 px-4 py-2 text-xs font-extrabold transition-all duration-150 active:border-b-0 active:translate-y-[3px] whitespace-nowrap shrink-0 ${
                                      needsHelp
                                        ? 'border-red-300 bg-white dark:bg-slate-800 text-strand-media-deep dark:text-red-200 hover:bg-strand-media-tint'
                                        : 'border-strand-media-deep bg-strand-media text-white shadow-sm'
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
                    {/* Teacher WWW/EBI Feedback & Support Pack (renders null when empty) */}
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
                    <VoiceNoteRecorder
                      studentCode={liveStudent.code}
                      className={liveStudent.className}
                      lessonId={activeLesson.id}
                      authorRole="pupil"
                      authorName={liveStudent.displayName}
                      heading="Teacher Voice Praise & My 15-Second Audio Reflection"
                      allowRecord={!isTeacherPreview}
                    />
                    </div>
                  }
                  step5QuizAndReflectSlot={
                    <div className="space-y-5">
                    {/* Step 5: Main Knowledge Check */}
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
                        <div className="surface-elevated lesson-frame-emerald p-8 text-center">
                          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            <Lock className="h-5 w-5" />
                          </div>
                          <h3 className="mt-4 font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                            Step 5 — Lesson Knowledge Check
                          </h3>
                          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                            Rate all {totalObjectivesCount} “I can…” statements in Step 4 to unlock this lesson’s quiz check ({ratedObjectivesCount} of {totalObjectivesCount} complete).
                          </p>
                          <div className="mx-auto mt-4 h-2.5 w-60 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className="h-full rounded-full bg-strand-systems transition-all duration-200"
                              style={{
                                width: `${totalObjectivesCount ? Math.round((ratedObjectivesCount / totalObjectivesCount) * 100) : 0}%`,
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </section>

                    {/* Optional Bonus Stretch Challenge (Collapsed by default so EAL/core pupils finish cleanly) */}
                    {activeUnit && activeLesson && (
                      <div className="no-print">
                        <PrismExpandable
                          title={
                            showBonusChallenge
                              ? 'Hide Bonus Stretch Challenge'
                              : 'Finished early? Try the Bonus Stretch Challenge (Parsons & Code Trace)'
                          }
                          icon={<Sparkles className="h-4 w-4 text-strand-programming" />}
                          accent="emerald"
                          open={showBonusChallenge}
                          onOpenChange={setShowBonusChallenge}
                          bodyClassName="pt-3"
                        >
                          <SpacedRetrievalAndParsonsCard
                            key={`spaced-${activeUnit.id}-${activeLesson.id}`}
                            student={liveStudent}
                            activeUnit={activeUnit}
                            activeLesson={activeLesson}
                            restrictToCurrentLesson={restrictToCurrentLesson}
                          />
                        </PrismExpandable>
                      </div>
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
                                    ? 'border-strand-programming bg-strand-programming text-white shadow-xs'
                                    : 'border-amber-300 dark:border-amber-600 bg-amber-50/70 dark:bg-amber-950/60 text-amber-950 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-amber-900/70'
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
                  }
                />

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
              openLessonMaterial({ weekId, subTab, scrollTarget: 'stage' });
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

        {/* ======================== TAB D1: STUDENT ACHIEVEMENT GALLERY & STAR SHOWCASE ======================== */}
        {(activeTab === 'gallery' || activeTab === 'trophies') && (
          <div className="space-y-6">
            <PupilSkillPassportCard
              student={liveStudent}
              onStartWellnessBreak={() => handleOpenWellnessBreak()}
            />

            {/* Pro-Social Collaborative Class Computing Goal (Zero Individual Leaderboard) */}
            <section
              aria-label={`Class ${classGoalSummary.className} Collaborative Computing Goal`}
              className="studio-card surface-elevated lesson-frame-emerald p-5 sm:p-6 space-y-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-strand-programming-deep dark:text-emerald-300">
                    Teamwork milestone · No Individual Leaderboard
                  </p>
                  <h3 className="font-display text-lg font-extrabold text-ink-primary">
                    Class {classGoalSummary.className} Collective Computing Goal
                  </h3>
                </div>
                <span className="rounded-xl border border-strand-programming/30 bg-strand-programming-tint dark:bg-emerald-950/60 px-3 py-1 font-mono text-xs font-extrabold text-strand-programming-deep dark:text-emerald-200 tabular-nums">
                  {classGoalSummary.tierLabel} · {classGoalSummary.collectiveTotal} / {classGoalSummary.nextMilestone}
                </span>
              </div>

              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700/80">
                <div
                  className="h-full rounded-full bg-strand-programming transition-all duration-500"
                  style={{ width: `${classGoalSummary.progressPct}%` }}
                />
              </div>

              <p className="text-xs sm:text-sm font-semibold text-ink-primary">
                {classGoalSummary.encouragement}
              </p>

              <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums">
                <div className="rounded-2xl border border-slate-200/75 dark:border-white/10 bg-slate-50/80 dark:bg-slate-800/55 p-3">
                  <div className="font-display text-lg font-black text-strand-programming-deep dark:text-emerald-300">
                    {classGoalSummary.bugsDebugged}
                  </div>
                  <div className="text-xs font-bold text-ink-secondary">Bugs Debugged</div>
                </div>
                <div className="rounded-2xl border border-slate-200/75 dark:border-white/10 bg-slate-50/80 dark:bg-slate-800/55 p-3">
                  <div className="font-display text-lg font-black text-strand-systems-deep dark:text-blue-300">
                    {classGoalSummary.masteryChecksCompleted}
                  </div>
                  <div className="text-xs font-bold text-ink-secondary">Mastery Checks</div>
                </div>
                <div className="rounded-2xl border border-slate-200/75 dark:border-white/10 bg-slate-50/80 dark:bg-slate-800/55 p-3">
                  <div className="font-display text-lg font-black text-strand-data-deep dark:text-amber-300">
                    {classGoalSummary.projectsShared}
                  </div>
                  <div className="text-xs font-bold text-ink-secondary">Projects Shared</div>
                </div>
              </div>
            </section>

            <AchievementGalleryView student={liveStudent} />
            <PupilStarShowcaseWall student={liveStudent} />
          </div>
        )}

        {/* ======================== TAB E: MY COMPUTING PROFILE ======================== */}
        {activeTab === 'profile' && (
          <PupilProfileView
            student={liveStudent}
            onOpenTrophies={() => setActiveTab('gallery')}
          />
        )}

        {/* ======================== TAB F: MY YEAR GROUP TOOLS & SCRATCH ======================== */}
        {activeTab === 'scratch' && (
          <PupilToolsHubView
            yearGroup={liveStudent.yearGroup}
            student={liveStudent}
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

        {/* ======================== TAB H2: CREATIVE STUDIO & RUNNABLE BLOCK-CODING SANDBOX ======================== */}
        {activeTab === 'studio' && (
          <div className="space-y-6">
            <CreativeStudioHub
              student={liveStudent}
              activeUnit={activeUnit}
              activeLesson={activeLesson}
              onOpenProfile={() => setActiveTab('profile')}
            />
            <BlockCodingSandbox
              student={liveStudent}
              unitId={activeUnit?.id ?? 'studio-sandbox'}
              lessonId={activeLesson?.id ?? 'studio-sandbox'}
            />
          </div>
        )}

        {/* ======================== TAB I: STUDENT HELP CENTRE ======================== */}
        {activeTab === 'help' && (
          <PupilHelpHubView
            student={liveStudent}
            teacherName={teacherName}
            allowStudentMessages={controls.allowStudentMessages}
            onGoToLesson={() => setActiveTab('pack')}
            onGoToGames={() => setActiveTab('games')}
            onGoToRewards={() => setActiveTab('gallery')}
            onGoToTrophies={() => setActiveTab('gallery')}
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
        </div>
        </>
        )}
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
        onOpenTrophies={() => setActiveTab('gallery')}
        onOpenWeeklyPack={() => setActiveTab('pack')}
      />

      {/* Private 1-to-1 Student -> Teacher Message Modal (zero peer-to-peer messaging) */}
      <PupilTeacherMessageModal
        open={showTeacherMessageModal}
        onClose={() => setShowTeacherMessageModal(false)}
        student={liveStudent}
        activeLesson={activeLesson}
      />

      {/* Persistent Scrollable Child Game Window (6 Interactive Computing Games) */}
      {activeGameWindow && (
        <GameChildWindow
          title={
            activeGameWindow === 'bugbuster'
              ? 'Bug Buster Defence'
              : activeGameWindow === 'maze-runner'
                ? 'Algorithm Maze Runner'
                : activeGameWindow === 'phish-guard'
                  ? 'Phish or Safe?'
                  : activeGameWindow === 'packet-dash'
                    ? 'Packet Dash · Router Switchboard'
                    : activeGameWindow === 'pixel-racer'
                      ? 'Pixel Forge Racer'
                      : 'Binary Blitz'
          }
          subtitle="Full-screen interactive mode · Use Minimise to check your lesson without losing your score"
          accent={
            activeGameWindow === 'bugbuster'
              ? 'green'
              : activeGameWindow === 'maze-runner' || activeGameWindow === 'packet-dash'
                ? 'blue'
                : activeGameWindow === 'phish-guard'
                  ? 'red'
                  : 'yellow'
          }
          gameBestScore={
            activeGameWindow === 'bugbuster'
              ? pupilGamification.gameHighScores.bugBuster
              : activeGameWindow === 'maze-runner'
                ? pupilGamification.gameHighScores.mazeRunner ?? 0
                : activeGameWindow === 'phish-guard'
                  ? pupilGamification.gameHighScores.phishGuard ?? 0
                  : activeGameWindow === 'packet-dash'
                    ? pupilGamification.gameHighScores.packetDash ?? 0
                    : activeGameWindow === 'pixel-racer'
                      ? pupilGamification.gameHighScores.pixelRacer ?? 0
                      : pupilGamification.gameHighScores.binaryBlitz ?? 0
          }
          mainTotalScore={awardsProfile.xp}
          rankLevel={awardsProfile.rank.level}
          onClose={() => setActiveGameWindow(null)}
        >
          <ErrorBoundary resetKey={activeGameWindow} inline sectionLabel="Computing Game">
            <Suspense
              fallback={
                <div className="p-4 sm:p-6">
                  <HouseStyleLoader
                    variant="compact"
                    strand="emerald"
                    badge="Computing Arcade"
                    title="Launching Computing Game…"
                    subtitle="Setting up your arena and score tracker."
                    reducedMotion={accessibilityPrefs.reducedMotion}
                  />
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
              {activeGameWindow === 'packet-dash' && (
                <PacketDashGame
                  student={liveStudent}
                  bestScore={pupilGamification.gameHighScores.packetDash ?? 0}
                  mainTotalScore={awardsProfile.xp}
                  onBack={() => setActiveGameWindow(null)}
                />
              )}
              {activeGameWindow === 'pixel-racer' && (
                <PixelForgeRacerGame
                  student={liveStudent}
                  bestScore={pupilGamification.gameHighScores.pixelRacer ?? 0}
                  mainTotalScore={awardsProfile.xp}
                  onBack={() => setActiveGameWindow(null)}
                />
              )}
            </Suspense>
          </ErrorBoundary>
        </GameChildWindow>
      )}

      {/* Quiet non-blocking reward toast — batches newly unlocked styles into one auto-dismissing notification */}
      {!activeGameWindow && perkToastBatch && perkToastBatch.length > 0 && (
        <CinematicRewardModal
          payload={{
            kind: 'feature',
            perk: perkToastBatch[0],
            pupilDisplayName: greetingName,
            moreCount: perkToastBatch.length - 1,
          }}
          onEquipFeature={(perk) => {
            handleEquipUnlockedFeature(
              perk,
              perkToastBatch.map((p) => p.id)
            );
            setPerkToastBatch(null);
          }}
          onOpenProfile={() => {
            handleMarkFeaturesSeen(perkToastBatch.map((p) => p.id));
            setPerkToastBatch(null);
            openSecondaryTab('profile');
          }}
          onClose={() => {
            handleMarkFeaturesSeen(perkToastBatch.map((p) => p.id));
            setPerkToastBatch(null);
          }}
        />
      )}

      {/* 3-Step Progressive Hint Modal styled with unit house-style colour */}
      {!onOpenHintDrawer && showHintDrawer && activeLesson && activeUnit && (
        <Suspense fallback={null}>
          <PupilHintDrawer
            open={showHintDrawer}
            onClose={() => setShowHintDrawer(false)}
            yearGroup={liveStudent.yearGroup}
            unitTitle={activeUnit.title}
            unitStrand={activeUnit.strand}
            objective={activeLesson.learningObjective}
            arabicSupport={Boolean(accessibilityPrefs.arabicGlossary)}
          />
        </Suspense>
      )}

      <footer className="mt-auto border-t border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/90 px-4 py-3 pb-24 lg:pb-4 no-print">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-2 px-1 sm:px-2 lg:px-4 text-xs font-semibold text-slate-500 dark:text-slate-300">
          <span>{IP_COPYRIGHT.shortNotice}</span>
          {!isHomeMode && !accessibilityPrefs.extraTimeNoPressure && (
            <AutoLockCountdown
              onExpire={() =>
                onLockLogout(
                  'Your session locked automatically after 15 minutes of inactivity to protect your work.'
                )
              }
            />
          )}
        </div>
      </footer>

      {/* Thumb-Friendly Mobile & Tablet Fixed Bottom Dock (3 or 4 Focus Hubs) */}
      {isModern ? (
        <nav
          aria-label="Pupil portal sections"
          className="lg:hidden fixed bottom-3 inset-x-3 z-40 pb-safe no-print"
        >
          <div
            role="tablist"
            aria-label="Pupil mobile sections"
            className={`liquid-glass-dock mx-auto grid max-w-md gap-1.5 rounded-2xl p-1.5 ${
              primaryHubs.length === 4 ? 'grid-cols-4' : 'grid-cols-3'
            }`}
          >
            {primaryHubs.map((hub, hubIdx) => {
              const Icon = hub.icon;
              return (
                <button
                  key={hub.id}
                  type="button"
                  role="tab"
                  aria-selected={hub.active}
                  tabIndex={hub.active ? 0 : -1}
                  onKeyDown={(e) => {
                    const total = primaryHubs.length;
                    let nextIdx = -1;
                    if (e.key === 'ArrowRight') nextIdx = (hubIdx + 1) % total;
                    else if (e.key === 'ArrowLeft') nextIdx = (hubIdx - 1 + total) % total;
                    else if (e.key === 'Home') nextIdx = 0;
                    else if (e.key === 'End') nextIdx = total - 1;
                    if (nextIdx >= 0) {
                      e.preventDefault();
                      primaryHubs[nextIdx]?.onClick();
                      const siblings =
                        e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                          '[role="tab"]'
                        );
                      siblings?.[nextIdx]?.focus();
                    }
                  }}
                  onClick={hub.onClick}
                  data-custom-sfx="true"
                  className={`tactile-pill flex min-h-[50px] w-full flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 rounded-xl px-1.5 sm:px-2 text-xs font-extrabold transition-all duration-150 whitespace-nowrap ${
                    hub.active
                      ? 'border-strand-systems-deep border-b-blue-950 bg-strand-systems text-white shadow-sm'
                      : 'border-transparent border-b-slate-300/80 dark:border-b-slate-800 text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="sm:hidden leading-none truncate max-w-full">
                    {'shortLabel' in hub ? hub.shortLabel : hub.label}
                  </span>
                  <span className="hidden sm:inline leading-none truncate max-w-full">
                    {hub.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      ) : (
        <nav
          aria-label="Pupil portal sections"
          className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/60 dark:border-slate-700/70 bg-white/78 dark:bg-slate-900/80 backdrop-blur-xl px-2.5 py-2 pb-safe shadow-[0_-8px_28px_rgba(15,23,42,0.1)] no-print"
        >
          <div
            role="tablist"
            aria-label="Pupil mobile sections"
            className={`mx-auto grid max-w-xl gap-2 ${
              primaryHubs.length === 4 ? 'grid-cols-4' : 'grid-cols-3'
            }`}
          >
            {primaryHubs.map((hub, hubIdx) => {
              const Icon = hub.icon;
              return (
                <button
                  key={hub.id}
                  type="button"
                  role="tab"
                  aria-selected={hub.active}
                  tabIndex={hub.active ? 0 : -1}
                  onKeyDown={(e) => {
                    const total = primaryHubs.length;
                    let nextIdx = -1;
                    if (e.key === 'ArrowRight') nextIdx = (hubIdx + 1) % total;
                    else if (e.key === 'ArrowLeft') nextIdx = (hubIdx - 1 + total) % total;
                    else if (e.key === 'Home') nextIdx = 0;
                    else if (e.key === 'End') nextIdx = total - 1;
                    if (nextIdx >= 0) {
                      e.preventDefault();
                      primaryHubs[nextIdx]?.onClick();
                      const siblings =
                        e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                          '[role="tab"]'
                        );
                      siblings?.[nextIdx]?.focus();
                    }
                  }}
                  onClick={hub.onClick}
                  data-custom-sfx="true"
                  className={`tactile-pill flex min-h-[50px] w-full flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 rounded-xl px-1.5 sm:px-2 text-xs font-extrabold transition-all duration-150 whitespace-nowrap ${
                    hub.active ? hub.activeClass : hub.idleClass
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="sm:hidden leading-none truncate max-w-full">
                    {'shortLabel' in hub ? hub.shortLabel : hub.label}
                  </span>
                  <span className="hidden sm:inline leading-none truncate max-w-full">
                    {hub.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <PupilQuickSearchModal
        open={quickSearchOpen}
        onClose={() => setQuickSearchOpen(false)}
        yearGroup={liveStudent.yearGroup}
        units={yearGroupUnits}
        lessons={db.lessons}
        onSelectItem={(item) => {
          if (item.category === 'lesson') {
            if (item.lessonId && !restrictToCurrentLesson) {
              const matchedSlot = resolvedSlots.find(
                (s) =>
                  s.lesson?.id === item.lessonId &&
                  (s.status === 'current' || s.status === 'unlocked')
              );
              if (matchedSlot) {
                setExplicitWeekId(matchedSlot.week.id);
              }
            }
            setActiveTab('pack');
          } else if (item.category === 'vocabulary') {
            setActiveTab('wordwall');
          } else if (item.category === 'game') {
            setActiveTab(controls.allowGames ? 'games' : 'pack');
          } else {
            setActiveTab('gallery');
          }
        }}
      />

      <ErgonomicsWellnessModal
        open={wellnessOpen}
        tip={activeWellnessTip}
        studentCode={liveStudent.code}
        teacherTriggered={wellnessTeacherTriggered}
        reducedMotion={Boolean(accessibilityPrefs.reducedMotion)}
        onComplete={handleCompleteWellnessBreak}
        onSnooze={handleSnoozeWellnessBreak}
        onDismiss={handleDismissWellnessBreak}
      />
    </div>
  );
}
