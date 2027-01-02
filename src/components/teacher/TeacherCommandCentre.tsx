import {
  BarChart3,
  Bot,
  CalendarDays,
  EyeOff,
  Home,
  Inbox,
  LayoutGrid,
  LogOut,
  Menu,
  Monitor,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  Timer,
  Users,
  X,
} from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useTeacherClassroomLiveAlerts } from '../../hooks/useLiveClassroomStream';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { useScrollToTop } from '../../hooks/useScrollToTop';
import { apiClient } from '../../services/apiClient';
import { dataService, useAfLDatabase, useStaffPreferences } from '../../services/dataService';
import {
  useUnreadTeacherInboxCount,
  useUnreadTeacherNoticesCount,
} from '../../services/domain';
import {
  isAdminRole,
  type RecentMarkingContext,
  type SafeguardingAlert,
  type StaffAccount,
  type Student,
  type TeacherQuickToolId,
  type TeacherRole,
} from '../../types/afl';
import {
  canStaffAccessClass,
  togglePinnedQuickLink,
} from '../../utils/teacherQuickLinks';
import { SAMPLE_STUDENT_CODES } from '../../data/seedData';
import { IP_COPYRIGHT } from '../../utils/ipProtection';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { resolveLiveRoomTimetableState } from '../../utils/timetableLessonResolver';
import { setGlobalAmbientUnit } from '../../utils/ambientUnitContext';
import { AudioControlPill } from '../shared/AudioControlPill';
import { ColorModeToggle } from '../shared/ColorModeToggle';
import { ErrorBoundary } from '../shared/ErrorBoundary';
import { StageReveal } from '../shared/MotionPrimitives';
import { PrismSegmentedTabs } from '../shared/PrismSegmentedTabs';
import { ProfileAvatar } from '../shared/ProfileAvatar';
import { announceToScreenReader } from '../shared/ScreenReaderAnnouncer';
import {
  EducatorAttribution,
  SCHOOL_INFO,
  SchoolBrandMark,
} from '../shared/SchoolBrandMark';
import { HouseStyleLoader } from '../shared/HouseStyleLoader';
import { PWAInstallButton } from '../shared/PWAInstallButton';
import type { KpiPanelView } from './KpiAndActionPlanTab';
import { LiveLessonControlStrip } from './LiveLessonControlStrip';
import { LiveLessonCountdownBar } from './LiveLessonCountdownBar';
import {
  LuxuryClassroomTimerPanel,
  LuxuryTimerFullscreenModal,
  useClassroomTimer,
} from './LuxuryClassroomTimer';
import type { ResourcesLibraryFilterPreset } from './ResourcesLibraryTab';
import { TeacherAutoLockBadge } from './TeacherAutoLockBadge';
import { TeacherCommandPalette } from './TeacherCommandPalette';
import type { ControlPanelSection } from './TeacherControlsAndLogsTab';
import {
  TeacherMessagesModal,
  TeacherNotificationsModal,
} from './TeacherInboxAndNotifications';
import type { PlanningJumpTarget } from './TeacherPlanningTab';
import { TeacherQuickAccessBar } from './TeacherQuickAccessBar';
import { TeacherSettingsModal } from './TeacherSettingsModal';
import { TeacherShortcutsModal } from './TeacherShortcutsModal';
import { TeacherTodayDashboard } from './TeacherTodayDashboard';

const BrandStudioModal = lazy(() =>
  import('../shared/BrandStudioModal').then((m) => ({ default: m.BrandStudioModal }))
);
const TeacherAgentDrawer = lazy(() =>
  import('./TeacherAgentDrawer').then((m) => ({ default: m.TeacherAgentDrawer }))
);
const TeacherSuperAgentDrawer = lazy(() =>
  import('../TeacherSuperAgentDrawer').then((m) => ({
    default: m.default ?? m.TeacherSuperAgentDrawer,
  }))
);
const PupilCodesDirectoryModal = lazy(() =>
  import('./PupilCodesDirectoryModal').then((m) => ({ default: m.PupilCodesDirectoryModal }))
);
const TeacherPupilProfileModal = lazy(() =>
  import('./TeacherPupilProfileModal').then((m) => ({ default: m.TeacherPupilProfileModal }))
);
const UnifiedStudentsHubTab = lazy(() =>
  import('./UnifiedStudentsHubTab').then((m) => ({ default: m.UnifiedStudentsHubTab }))
);
const AwardsCertificatesTab = lazy(() =>
  import('./AwardsCertificatesTab').then((m) => ({ default: m.AwardsCertificatesTab }))
);
const ClassroomLabMagicTab = lazy(() =>
  import('./ClassroomLabMagicTab').then((m) => ({ default: m.ClassroomLabMagicTab }))
);
const CurriculumTab = lazy(() =>
  import('./CurriculumTab').then((m) => ({ default: m.CurriculumTab }))
);
const ExamGeneratorTab = lazy(() =>
  import('./ExamGeneratorTab').then((m) => ({ default: m.ExamGeneratorTab }))
);
const HeatmapTab = lazy(() =>
  import('./HeatmapTab').then((m) => ({ default: m.HeatmapTab }))
);
const KpiAndActionPlanTab = lazy(() =>
  import('./KpiAndActionPlanTab').then((m) => ({ default: m.KpiAndActionPlanTab }))
);
const ResourcesLibraryTab = lazy(() =>
  import('./ResourcesLibraryTab').then((m) => ({ default: m.ResourcesLibraryTab }))
);
const SltReportsTab = lazy(() =>
  import('./SltReportsTab').then((m) => ({ default: m.SltReportsTab }))
);
const StaffAndGovernancePanel = lazy(() =>
  import('./StaffAndGovernancePanel').then((m) => ({ default: m.StaffAndGovernancePanel }))
);
const TeacherControlsAndLogsTab = lazy(() =>
  import('./TeacherControlsAndLogsTab').then((m) => ({ default: m.TeacherControlsAndLogsTab }))
);
const TeacherPlanningTab = lazy(() =>
  import('./TeacherPlanningTab').then((m) => ({ default: m.TeacherPlanningTab }))
);
const TeacherProfileTab = lazy(() =>
  import('./TeacherProfileTab').then((m) => ({ default: m.TeacherProfileTab }))
);
const TeacherTimetableTab = lazy(() =>
  import('./TeacherTimetableTab').then((m) => ({ default: m.TeacherTimetableTab }))
);
const VirtualClassroomTab = lazy(() =>
  import('./VirtualClassroomTab').then((m) => ({ default: m.VirtualClassroomTab }))
);

type TeacherTab =
  | 'today'
  | 'planning'
  | 'timetable'
  | 'curriculum'
  | 'resources'
  | 'exams'
  | 'virtual'
  | 'heatmap'
  | 'lab'
  | 'students'
  | 'awards'
  | 'kpis-action'
  | 'slt'
  | 'staff'
  | 'controls'
  | 'profile';

const ALL_TEACHER_TABS: readonly TeacherTab[] = [
  'today',
  'planning',
  'timetable',
  'curriculum',
  'resources',
  'exams',
  'virtual',
  'heatmap',
  'lab',
  'students',
  'awards',
  'kpis-action',
  'slt',
  'staff',
  'controls',
  'profile',
];

function parseTeacherTabFromHash(): TeacherTab | null {
  try {
    const parts = window.location.hash.replace(/^#\/?/, '').split('/');
    if (parts[0] === 'teacher' && parts[2]) {
      const candidate = parts[2] as TeacherTab;
      if (ALL_TEACHER_TABS.includes(candidate)) return candidate;
    }
  } catch {
    // Ignore hash parse issues
  }
  return null;
}

interface TeacherCommandCentreProps {
  role?: TeacherRole;
  staffAccount?: StaffAccount;
  onExit: (reason?: string) => void;
  onPreviewPupil?: (student: Student) => void;
  onOpenSuperAgent?: () => void;
}

const TAB_META: Record<TeacherTab, { group: string; title: string; subtitle: string }> = {
  today: {
    group: 'Teach Live',
    title: 'Today',
    subtitle: 'Today’s lesson, class controls, help hands, and live status',
  },
  timetable: {
    group: 'Timetable & Duties',
    title: 'Timetable & Cover',
    subtitle: 'Weekly Sun–Thu schedule with Normal and Ramadan bell times',
  },
  heatmap: {
    group: 'Assess & Markbook',
    title: 'Heatmap & Markbook',
    subtitle: 'Class confidence, help hands, and student work ready to mark',
  },
  virtual: {
    group: 'Teach Live',
    title: 'Live Classroom',
    subtitle: 'Teach live online and send activities or 3D labs to students',
  },
  lab: {
    group: 'Timetable & Duties',
    title: 'Duties & Computer Lab',
    subtitle: '25-PC room plan, computer faults, duties, and quick classroom tools',
  },
  planning: {
    group: 'Teach Live',
    title: 'Lesson Plans',
    subtitle: 'Manage terms, weeks, and Year 3–6 Computing lesson plans',
  },
  curriculum: {
    group: 'Teach Live',
    title: 'Curriculum',
    subtitle: 'Year 3–6 topics, learning goals, progression, and key words',
  },
  resources: {
    group: 'Teach Live',
    title: 'Resources & Files',
    subtitle: 'Lesson slides, answer keys, useful links, and uploaded files',
  },
  exams: {
    group: 'Assess & Markbook',
    title: 'Evidence & Marking',
    subtitle: 'Practical marking grids and optional practice quizzes',
  },
  students: {
    group: 'Assess & Markbook',
    title: 'Students & Behaviour',
    subtitle: 'Class lists, login QR cards, seating plans, behaviour, and stars',
  },
  awards: {
    group: 'Assess & Markbook',
    title: 'Awards & Certificates',
    subtitle: 'Create and print official school certificates',
  },
  'kpis-action': {
    group: 'Reports & Admin',
    title: 'Targets & Action Plan',
    subtitle: 'School targets, inspection evidence, and Subject Leader action plan',
  },
  slt: {
    group: 'Reports & Admin',
    title: 'SLT Reports',
    subtitle: 'Whole-school grades, progress summaries, and leadership reports',
  },
  staff: {
    group: 'Reports & Admin',
    title: 'Admin Hub & Staff',
    subtitle: 'Add teacher logins, assign classes, manage Lab PINs, and term dates',
  },
  controls: {
    group: 'Reports & Admin',
    title: 'Logs & Settings',
    subtitle: 'Class settings, backups, activity logs, and safety controls',
  },
  profile: {
    group: 'Account',
    title: 'My Profile',
    subtitle: 'Update your teacher name and profile details',
  },
};

function getDefaultTabForRole(role: TeacherRole): TeacherTab {
  if (role === 'slt') return 'slt';
  if (role === 'cover') return 'today';
  return 'today';
}

function getAllowedTabsForRole(role: TeacherRole): Set<TeacherTab> {
  if (role === 'cover') {
    return new Set<TeacherTab>(['today', 'virtual', 'timetable', 'heatmap', 'lab', 'resources', 'planning']);
  }
  if (role === 'slt') {
    return new Set<TeacherTab>(['today', 'slt', 'kpis-action', 'students', 'curriculum', 'resources']);
  }
  const tabs: TeacherTab[] = [
    'today',
    'planning',
    'timetable',
    'curriculum',
    'resources',
    'exams',
    'virtual',
    'heatmap',
    'lab',
    'students',
    'awards',
    'kpis-action',
    'slt',
    'controls',
    'profile',
  ];
  if (isAdminRole(role)) {
    tabs.push('staff');
  }
  return new Set<TeacherTab>(tabs);
}

export function TeacherCommandCentre({
  role = 'super_admin',
  staffAccount,
  onExit,
  onPreviewPupil,
  onOpenSuperAgent,
}: TeacherCommandCentreProps) {
  const db = useAfLDatabase();
  const isAdmin = isAdminRole(role);
  void db.settings.schedule.uiLayoutSettings;
  const isModern = dataService.getEffectiveDesignTheme('teacher') === 'modern';
  const toggleDesignTheme = useCallback(() => {
    const next = isModern ? 'classic' : 'modern';
    dataService.saveUiLayoutSettings({
      designTheme: next,
      studentDesignTheme: 'inherit',
      teacherDesignTheme: 'inherit',
    });
  }, [isModern]);
  const allowedTabsForRole = useMemo<Set<TeacherTab>>(() => getAllowedTabsForRole(role), [role]);
  const [activeTab, setActiveTabState] = useState<TeacherTab>(() => {
    const allowed = getAllowedTabsForRole(role);
    const fromHash = parseTeacherTabFromHash();
    if (fromHash && allowed.has(fromHash)) return fromHash;
    return getDefaultTabForRole(role);
  });
  const [controlsSection, setControlsSection] = useState<ControlPanelSection>('controls');
  const [kpiView, setKpiView] = useState<KpiPanelView>('kpis');
  const isPoppingHistoryRef = useRef(false);
  const [quickActionToast, setQuickActionToast] = useState<string | null>(null);
  const [showQuickBar, setShowQuickBar] = useState(false);
  const [quickSyncBusy, setQuickSyncBusy] = useState(false);
  const [quickBackupBusy, setQuickBackupBusy] = useState(false);
  const [heatmapJumpClass, setHeatmapJumpClass] = useState<{
    className?: string;
    unitId?: string;
    viewMode?: 'grid' | 'plenary' | 'speed-mark' | 'cockpit' | 'marking';
    nonce: number;
  } | null>(null);
  const [timetableJump, setTimetableJump] = useState<{
    tab: 'weekly' | 'duty-rota' | 'timings' | 'handover';
    nonce: number;
  } | null>(null);
  const [sltFocusSection, setSltFocusSection] = useState<{
    section: 'sims-export' | 'slt';
    nonce: number;
  } | null>(null);
  const [spotlightFocusNonce, setSpotlightFocusNonce] = useState<number>(0);
  const [heatmapStepFilter, setHeatmapStepFilter] = useState<
    import('./LiveLessonControlStrip').LessonStageFilter | null
  >(null);

  useEffect(() => {
    const hint =
      activeTab === 'planning' || activeTab === 'resources' || activeTab === 'virtual'
        ? 'media'
        : activeTab === 'kpis-action' || activeTab === 'heatmap' || activeTab === 'slt'
          ? 'data'
          : activeTab === 'controls' || activeTab === 'staff'
            ? 'safety'
            : activeTab === 'lab' || activeTab === 'awards'
              ? 'coding'
              : 'systems';
    setGlobalAmbientUnit(hint, hint, `teacher:${activeTab}`);
    return () => {
      setGlobalAmbientUnit(null, null, 'teacher:exit');
    };
  }, [activeTab]);

  // Enable admin/enterprise Firestore subcollection listeners lazily once staff dashboard mounts,
  // hydrate the shared school workspace ID for colleagues, and keep server PIN hashes warm.
  useEffect(() => {
    dataService.enableAdminCloudListeners();
    void apiClient
      .fetchStaffWorkspace()
      .then((res) => {
        if (res.ok && res.data?.schoolWorkspaceId) {
          dataService.setSchoolWorkspaceUid(res.data.schoolWorkspaceId);
        }
      })
      .catch(() => null);
    if (isAdmin) {
      dataService.syncPinsToServer();
    }
  }, [isAdmin]);

  // Automatically hydrate the authenticated private school roster (483 KS2 pupils) on mount
  useEffect(() => {
    let active = true;
    void dataService.hydrateServerRosterForStaff().then((res) => {
      if (!active) return;
      if (res.ok && res.loadedCount > 0) {
        setQuickActionToast(`Loaded ${res.loadedCount} school students (${res.totalCount} total).`);
        window.setTimeout(() => setQuickActionToast(null), 4000);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const flashQuickToast = useCallback((msg: string, urgent = false) => {
    setQuickActionToast(msg);
    announceToScreenReader(msg, urgent ? 'assertive' : 'polite');
    window.setTimeout(() => setQuickActionToast(null), 3800);
  }, []);

  const handleLiveSilentHand = useCallback(
    (alert: { studentName: string; className: string }) => {
      flashQuickToast(
        `Silent Hand Raised: ${alert.studentName}${alert.className ? ` (${alert.className})` : ''} needs help!`,
        true
      );
    },
    [flashQuickToast]
  );

  const handleLivePupilConcern = useCallback(
    (concern: SafeguardingAlert) => {
      dataService.ingestServerSafeguardingAlerts([concern]);
      flashQuickToast(
        `Student Concern received from ${concern.studentName} (${concern.className}) — open DSL Log to review.`,
        true
      );
    },
    [flashQuickToast]
  );

  const handleLivePupilMessage = useCallback(
    (msg: import('../../services/apiClient').ServerDirectMessageRecord) => {
      dataService.ingestServerDirectMessages([msg], { raiseTeacherNotif: true });
      if (msg.sender === 'student') {
        flashQuickToast(
          `New message from ${msg.studentName} (${msg.className}) — open Messages to reply.`
        );
      }
    },
    [flashQuickToast]
  );

  const handleLivePupilProgress = useCallback(
    (progress: import('../../services/apiClient').ServerPupilProgressRecord) => {
      dataService.ingestServerPupilProgress([progress]);
    },
    []
  );

  // Hydrate server-stored student concerns, 1-to-1 messages, and live lesson progress
  // on mount, on tab focus, and periodically so cross-device updates always arrive.
  useEffect(() => {
    let active = true;
    const syncCrossDevicePupilFeeds = () => {
      void apiClient
        .getTeacherConcerns()
        .then((res) => {
          if (!active || !res.ok || !res.data?.concerns?.length) return;
          dataService.ingestServerSafeguardingAlerts(res.data.concerns);
        })
        .catch(() => {});

      void apiClient
        .getTeacherMessagesFromServer()
        .then((res) => {
          if (!active || !res.ok || !res.data?.messages?.length) return;
          dataService.ingestServerDirectMessages(res.data.messages, { raiseTeacherNotif: true });
        })
        .catch(() => {});

      void apiClient
        .getTeacherPupilProgress()
        .then((res) => {
          if (!active || !res.ok || !res.data?.records?.length) return;
          dataService.ingestServerPupilProgress(res.data.records);
        })
        .catch(() => {});
    };
    syncCrossDevicePupilFeeds();
    const intervalId = window.setInterval(syncCrossDevicePupilFeeds, 45_000);
    window.addEventListener('focus', syncCrossDevicePupilFeeds);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncCrossDevicePupilFeeds);
    };
  }, []);

  useTeacherClassroomLiveAlerts(true, {
    onSilentHand: handleLiveSilentHand,
    onPupilConcern: handleLivePupilConcern,
    onPupilMessage: handleLivePupilMessage,
    onPupilProgress: handleLivePupilProgress,
  });

  const setActiveTab = useCallback(
    (next: TeacherTab) => {
      const safeTab = allowedTabsForRole.has(next) ? next : getDefaultTabForRole(role);
      setActiveTabState(safeTab);
      try {
        const nextHash = `#/teacher/${role}/${safeTab}`;
        if (!isPoppingHistoryRef.current && window.location.hash !== nextHash) {
          const base = `${window.location.pathname}${window.location.search}`;
          window.history.pushState({ teacherTab: safeTab }, '', `${base}${nextHash}`);
        }
      } catch {
        // Ignore restricted history API frames
      }
    },
    [allowedTabsForRole, role]
  );

  // Guard against role changes or forbidden tabs ever remaining mounted
  useEffect(() => {
    if (!allowedTabsForRole.has(activeTab)) {
      const fallback = getDefaultTabForRole(role);
      setActiveTabState(fallback);
      try {
        const base = `${window.location.pathname}${window.location.search}`;
        window.history.replaceState({ teacherTab: fallback }, '', `${base}#/teacher/${role}/${fallback}`);
      } catch {
        // Ignore restricted history API frames
      }
    }
  }, [activeTab, allowedTabsForRole, role]);

  useEffect(() => {
    try {
      const safeTab = allowedTabsForRole.has(activeTab) ? activeTab : getDefaultTabForRole(role);
      const targetHash = `#/teacher/${role}/${safeTab}`;
      if (!window.location.hash.startsWith(`#/teacher/${role}/`)) {
        const base = `${window.location.pathname}${window.location.search}`;
        window.history.replaceState({ teacherTab: safeTab }, '', `${base}${targetHash}`);
      }
    } catch {
      // Ignore restricted history API frames
    }
    const handlePop = () => {
      const parsed = parseTeacherTabFromHash();
      if (parsed) {
        const safeTab = allowedTabsForRole.has(parsed) ? parsed : getDefaultTabForRole(role);
        isPoppingHistoryRef.current = true;
        setActiveTabState(safeTab);
        if (safeTab !== parsed) {
          try {
            const base = `${window.location.pathname}${window.location.search}`;
            window.history.replaceState({ teacherTab: safeTab }, '', `${base}#/teacher/${role}/${safeTab}`);
          } catch {
            // Ignore restricted history API frames
          }
        }
        window.setTimeout(() => {
          isPoppingHistoryRef.current = false;
        }, 0);
      }
    };
    window.addEventListener('popstate', handlePop);
    window.addEventListener('hashchange', handlePop);
    return () => {
      window.removeEventListener('popstate', handlePop);
      window.removeEventListener('hashchange', handlePop);
    };
  }, [allowedTabsForRole, role]);

  useScrollToTop([activeTab]);

  const [planningJump, setPlanningJump] = useState<PlanningJumpTarget | null>(null);
  const [resourcesFilterPreset, setResourcesFilterPreset] =
    useState<ResourcesLibraryFilterPreset | null>(null);
  const [projectorMode, setProjectorMode] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showPupilAccessModal, setShowPupilAccessModal] = useState(false);
  const [showTimerModal, setShowTimerModal] = useState(false);
  const [showTimerFullscreen, setShowTimerFullscreen] = useState(false);
  const [showMessagesModal, setShowMessagesModal] = useState(false);
  const [messagesInitialStudentCode, setMessagesInitialStudentCode] = useState<string | null>(null);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [showBrandStudio, setShowBrandStudio] = useState(false);
  const [pupilProfileTarget, setPupilProfileTarget] = useState<{
    studentCode: string;
    focusLessonId?: string;
  } | null>(null);

  const classroomTimer = useClassroomTimer(5);
  const autoLockMinutes: 5 | 10 | 15 =
    db.settings.schedule.teacherAutoLockMinutes === 5 ||
    db.settings.schedule.teacherAutoLockMinutes === 10
      ? db.settings.schedule.teacherAutoLockMinutes
      : 15;

  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showAgentDrawer, setShowAgentDrawer] = useState(false);
  const [showSuperAgentDrawer, setShowSuperAgentDrawer] = useState(false);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);

  const uiLayout = useMemo(
    () => dataService.getUiLayoutSettings(),
    [db.settings.schedule.uiLayoutSettings]
  );
  const isClassicLayout = uiLayout.teacherLayout === 'classic';
  const sidebarCollapsed = Boolean(uiLayout.sidebarCollapsed);
  const quickRailOpen = uiLayout.quickRailOpen !== false;

  const toggleSidebarCollapsed = () => {
    dataService.saveUiLayoutSettings({ sidebarCollapsed: !sidebarCollapsed });
  };

  const toggleQuickRailDesktop = () => {
    dataService.saveUiLayoutSettings({ quickRailOpen: !quickRailOpen });
  };

  const toggleTeacherLayoutMode = () => {
    const next = isClassicLayout ? 'studio-sidebar' : 'classic';
    dataService.saveUiLayoutSettings({ teacherLayout: next });
    flashQuickToast(
      next === 'classic'
        ? 'Switched to Classic Teacher layout. Click "Studio View" anytime to restore.'
        : 'Switched to Modern Studio Sidebar layout.'
    );
  };

  const closeAllModals = useCallback(() => {
    setMobileNavOpen(false);
    setMobileRailOpen(false);
    setShowSettings(false);
    setShowPupilAccessModal(false);
    setShowTimerModal(false);
    setShowTimerFullscreen(false);
    setShowMessagesModal(false);
    setShowNotificationsModal(false);
    setShowBrandStudio(false);
    setShowCommandPalette(false);
    setShowShortcutsModal(false);
    setShowAgentDrawer(false);
    setShowSuperAgentDrawer(false);
    setPupilProfileTarget(null);
  }, []);

  const openStudentProfile = useCallback(
    (studentCode: string, focusLessonId?: string) => {
      closeAllModals();
      setPupilProfileTarget({ studentCode, focusLessonId });
    },
    [closeAllModals]
  );

  const handleGoHome = useCallback(() => {
    closeAllModals();
    setMobileNavOpen(false);
    if (projectorMode) setProjectorMode(false);
    setActiveTab(getDefaultTabForRole(role));
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [closeAllModals, projectorMode, role, setActiveTab]);

  const anyModalOpen =
    mobileNavOpen ||
    mobileRailOpen ||
    showSettings ||
    showPupilAccessModal ||
    showTimerModal ||
    showTimerFullscreen ||
    showMessagesModal ||
    showNotificationsModal ||
    showBrandStudio ||
    showCommandPalette ||
    showShortcutsModal ||
    showAgentDrawer ||
    showSuperAgentDrawer ||
    Boolean(pupilProfileTarget);

  useEscapeKey(anyModalOpen, closeAllModals);

  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((prev) => !prev);
        return;
      }
      if (!e.metaKey && !e.ctrlKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase() ?? '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
          return;
        }
        if (e.key === '/') {
          e.preventDefault();
          setShowCommandPalette(true);
          return;
        }
        if (e.key === '?') {
          e.preventDefault();
          setShowShortcutsModal((prev) => !prev);
        }
      }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, []);

  const unreadStudentMessagesCount = useUnreadTeacherInboxCount();
  const unreadTeacherNotifsCount = useUnreadTeacherNoticesCount();

  const activeForcedLessonsCount =
    Object.keys(db.settings.schedule.forcedLessonsByClass ?? {}).length +
    Object.keys(db.settings.schedule.forcedLessonsByYear ?? {}).length;

  useLockBodyScroll(anyModalOpen || mobileNavOpen);

  const handleToggleProjector = () => {
    setProjectorMode((prev) => {
      const next = !prev;
      if (next) {
        setActiveTab('heatmap');
        closeAllModals();
      }
      return next;
    });
  };

  const openSettingsModal = () => {
    if (!isAdmin) return;
    closeAllModals();
    setShowSettings(true);
  };

  const totalSilentHands = db.assessments.filter((a) => a.needsHelp && !a.absent).length;
  const virtualClassroomLive = Boolean(db.settings.schedule.virtualClassroom?.active);
  const activePupilCount = db.students.filter((s) => s.active).length;
  const activeUnitCount = db.units.filter((u) => !u.isArchived).length;
  const teacherProfile = useMemo(
    () => sanitiseTeacherProfile(db.settings.teacherProfile),
    [db.settings.teacherProfile]
  );
  const activeTeacherId = staffAccount?.id ?? 'super_admin_primary';
  const activeTeacherName = staffAccount?.displayName ?? teacherProfile.displayName;
  const assignedClasses = staffAccount?.assignedClasses ?? [];

  const [liveClockNow, setLiveClockNow] = useState<Date>(() => new Date());
  const [manualLiveClass, setManualLiveClass] = useState<string | null>(null);
  const [followTimetableLiveClass, setFollowTimetableLiveClass] = useState<boolean>(true);

  useEffect(() => {
    const id = window.setInterval(() => setLiveClockNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const hasRealStudentsInDb = useMemo(
    () => db.students.some((s) => s.active && !SAMPLE_STUDENT_CODES.has(s.code)),
    [db.students]
  );

  const visibleRosterClassNames = useMemo(() => {
    const set = new Set<string>();
    for (const s of db.students) {
      if (!s.active) continue;
      if (hasRealStudentsInDb && SAMPLE_STUDENT_CODES.has(s.code)) continue;
      if (!isAdmin && assignedClasses.length > 0 && !assignedClasses.includes(s.className)) continue;
      if (s.className) set.add(s.className);
    }
    const list = Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    if (list.length === 0 && !isAdmin && assignedClasses.length > 0) {
      return [...assignedClasses].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    }
    return list;
  }, [db.students, hasRealStudentsInDb, isAdmin, assignedClasses]);

  const liveTimetableState = useMemo(
    () =>
      resolveLiveRoomTimetableState({
        db,
        teacherId: activeTeacherId,
        isAdmin,
        assignedClasses,
        selectedClass: manualLiveClass ?? '',
        now: liveClockNow,
      }),
    [db, activeTeacherId, isAdmin, assignedClasses, manualLiveClass, liveClockNow]
  );

  const activeLiveClass = useMemo(() => {
    const suggested = liveTimetableState.timetableSuggestedClass;
    if (
      followTimetableLiveClass &&
      suggested &&
      visibleRosterClassNames.includes(suggested)
    ) {
      return suggested;
    }
    if (manualLiveClass && visibleRosterClassNames.includes(manualLiveClass)) {
      return manualLiveClass;
    }
    if (suggested && visibleRosterClassNames.includes(suggested)) {
      return suggested;
    }
    return visibleRosterClassNames[0] ?? '';
  }, [
    followTimetableLiveClass,
    liveTimetableState.timetableSuggestedClass,
    visibleRosterClassNames,
    manualLiveClass,
  ]);

  const handleSelectLiveClass = useCallback(
    (className: string, isFollowingTimetable: boolean) => {
      if (!className) return;
      setManualLiveClass(className);
      setFollowTimetableLiveClass(isFollowingTimetable);
    },
    []
  );

  const staffPreferencesKey = staffAccount?.uid || activeTeacherId;
  const {
    preferences: staffPrefs,
    saveState: staffPrefsSaveState,
    cloudSync: staffPrefsCloudSync,
    savePinnedQuickLinks,
    resetPinnedQuickLinks,
    recordRecentMarkingContext,
  } = useStaffPreferences(staffPreferencesKey, isAdmin);

  const handleTogglePinTool = useCallback(
    (toolId: TeacherQuickToolId) => {
      const result = togglePinnedQuickLink(staffPrefs.pinnedQuickLinks, toolId, isAdmin);
      if (result.status === 'pinned' || result.status === 'unpinned') {
        savePinnedQuickLinks(result.next);
      }
      return result.status;
    },
    [staffPrefs.pinnedQuickLinks, isAdmin, savePinnedQuickLinks]
  );

  const handleResumeMarking = useCallback(
    (ctx: RecentMarkingContext) => {
      if (!canStaffAccessClass(ctx.className, { isAdmin, assignedClasses })) {
        flashQuickToast('That class is outside your assigned timetable scope.');
        return;
      }
      closeAllModals();
      if (projectorMode) setProjectorMode(false);
      handleSelectLiveClass(
        ctx.className,
        ctx.className === liveTimetableState.timetableSuggestedClass
      );
      setHeatmapJumpClass({
        className: ctx.className,
        unitId: ctx.unitId,
        viewMode: ctx.tabTarget === 'heatmap' ? 'grid' : ctx.tabTarget,
        nonce: Date.now(),
      });
      setActiveTab('heatmap');
      announceToScreenReader(`Resuming marking for ${ctx.className}, ${ctx.unitTitle}`);
    },
    [
      isAdmin,
      assignedClasses,
      closeAllModals,
      projectorMode,
      handleSelectLiveClass,
      liveTimetableState.timetableSuggestedClass,
      setActiveTab,
    ]
  );

  const handleStartMarkingFirstClass = useCallback(
    (className: string) => {
      if (!canStaffAccessClass(className, { isAdmin, assignedClasses })) return;
      closeAllModals();
      if (projectorMode) setProjectorMode(false);
      handleSelectLiveClass(
        className,
        className === liveTimetableState.timetableSuggestedClass
      );
      setHeatmapJumpClass({
        className,
        viewMode: 'speed-mark',
        nonce: Date.now(),
      });
      setActiveTab('heatmap');
    },
    [
      isAdmin,
      assignedClasses,
      closeAllModals,
      projectorMode,
      handleSelectLiveClass,
      liveTimetableState.timetableSuggestedClass,
      setActiveTab,
    ]
  );

  const handleRunQuickTool = useCallback(
    (toolId: TeacherQuickToolId) => {
      closeAllModals();
      const targetClass = activeLiveClass || visibleRosterClassNames[0] || undefined;

      switch (toolId) {
        case 'spotlight-lock':
          if (projectorMode) setProjectorMode(false);
          if (allowedTabsForRole.has('heatmap')) setActiveTab('heatmap');
          setSpotlightFocusNonce(Date.now());
          flashQuickToast('Spotlight Lock controls focused in your Live Lesson Strip.');
          return;
        case 'class-stretch': {
          const classForStretch = targetClass || 'All Classes';
          const expiresAt = new Date(Date.now() + 30 * 1000).toISOString();
          dataService.pushFocusSignal({
            mode: 'stretch-break',
            className: classForStretch,
            expiresAt,
            allowAtHome: false,
          });
          flashQuickToast(
            `20-20-20 Class Stretch launched for ${classForStretch}! Pupils earn +5 XP when complete.`
          );
          return;
        }
        case 'live-heatmap':
          if (projectorMode) setProjectorMode(false);
          setHeatmapJumpClass({
            className: targetClass,
            viewMode: 'grid',
            nonce: Date.now(),
          });
          if (allowedTabsForRole.has('heatmap')) setActiveTab('heatmap');
          return;
        case 'projector-board':
          handleToggleProjector();
          return;
        case 'lab-magic':
          if (projectorMode) setProjectorMode(false);
          if (allowedTabsForRole.has('lab')) setActiveTab('lab');
          return;
        case 'speed-mark':
          if (projectorMode) setProjectorMode(false);
          setHeatmapJumpClass({
            className: targetClass,
            viewMode: 'speed-mark',
            nonce: Date.now(),
          });
          if (allowedTabsForRole.has('heatmap')) setActiveTab('heatmap');
          return;
        case 'marking-gallery':
          if (projectorMode) setProjectorMode(false);
          setHeatmapJumpClass({
            className: targetClass,
            viewMode: 'marking',
            nonce: Date.now(),
          });
          if (allowedTabsForRole.has('heatmap')) setActiveTab('heatmap');
          return;
        case 'pupil-profiles':
          if (projectorMode) setProjectorMode(false);
          if (allowedTabsForRole.has('students')) setActiveTab('students');
          return;
        case 'exam-bank':
          if (projectorMode) setProjectorMode(false);
          if (allowedTabsForRole.has('exams')) setActiveTab('exams');
          return;
        case 'todays-duties':
          if (projectorMode) setProjectorMode(false);
          setTimetableJump({ tab: 'weekly', nonce: Date.now() });
          if (allowedTabsForRole.has('timetable')) setActiveTab('timetable');
          return;
        case 'my-timetable':
          if (projectorMode) setProjectorMode(false);
          setTimetableJump({ tab: 'weekly', nonce: Date.now() });
          if (allowedTabsForRole.has('timetable')) setActiveTab('timetable');
          return;
        case 'master-duty-rota':
          if (!isAdmin) return;
          if (projectorMode) setProjectorMode(false);
          setTimetableJump({ tab: 'duty-rota', nonce: Date.now() });
          if (allowedTabsForRole.has('timetable')) setActiveTab('timetable');
          return;
        case 'sims-csv-export':
          if (!isAdmin) return;
          if (projectorMode) setProjectorMode(false);
          setSltFocusSection({ section: 'sims-export', nonce: Date.now() });
          if (allowedTabsForRole.has('slt')) setActiveTab('slt');
          return;
        case 'slt-reports':
          if (!isAdmin) return;
          if (projectorMode) setProjectorMode(false);
          setSltFocusSection({ section: 'slt', nonce: Date.now() });
          if (allowedTabsForRole.has('slt')) setActiveTab('slt');
          return;
        case 'safeguarding-controls':
          if (!isAdmin) return;
          if (projectorMode) setProjectorMode(false);
          setControlsSection('safety');
          if (allowedTabsForRole.has('controls')) setActiveTab('controls');
          return;
        case 'staff-pins':
          if (!isAdmin) return;
          openSettingsModal();
          return;
      }
    },
    [
      activeLiveClass,
      visibleRosterClassNames,
      closeAllModals,
      projectorMode,
      allowedTabsForRole,
      setActiveTab,
      isAdmin,
    ]
  );

  const combinedUnreadInbox = unreadStudentMessagesCount + unreadTeacherNotifsCount;
  const unreviewedSafeguardingConcerns = useMemo(
    () =>
      isAdmin
        ? (db.settings.schedule.safeguardingAlerts ?? []).filter((a) => !a.reviewedByDslAt)
        : [],
    [db.settings.schedule.safeguardingAlerts, isAdmin]
  );
  const openSafeguardingQueue = useCallback(() => {
    closeAllModals();
    if (allowedTabsForRole.has('controls')) {
      setControlsSection('safety');
      setActiveTab('controls');
    } else {
      setShowNotificationsModal(true);
    }
  }, [allowedTabsForRole, closeAllModals, setActiveTab]);

  const workspaces = useMemo(
    () =>
      [
        {
          id: 'ws-teach-today',
          label: 'Teach Live',
          icon: Home,
          tabs: [
            { id: 'today' as const, label: 'Today' },
            { id: 'virtual' as const, label: 'Live Classroom' },
            { id: 'planning' as const, label: 'Lesson Plans' },
            { id: 'curriculum' as const, label: 'Curriculum' },
            { id: 'resources' as const, label: 'Resources & Files' },
          ],
          badge: virtualClassroomLive ? 1 : 0,
          badgeTone: 'bg-emerald-600 text-white',
        },
        {
          id: 'ws-assessment-evidence',
          label: 'Assess & Markbook',
          icon: Users,
          tabs: [
            { id: 'heatmap' as const, label: 'Heatmap & Markbook' },
            { id: 'exams' as const, label: 'Evidence & Marking' },
            { id: 'students' as const, label: 'Students & Behaviour' },
            { id: 'awards' as const, label: 'Awards & Certs' },
          ],
          badge: totalSilentHands,
          badgeTone: 'bg-strand-media text-white',
        },
        {
          id: 'ws-curriculum-planning',
          label: 'Timetable & Duties',
          icon: CalendarDays,
          tabs: [
            { id: 'timetable' as const, label: 'Timetable & Cover' },
            { id: 'lab' as const, label: 'Duties & Lab' },
          ],
          badge: 0,
          badgeTone: '',
        },
        {
          id: 'ws-leadership-admin',
          label: 'Reports & Admin',
          icon: BarChart3,
          tabs: [
            { id: 'slt' as const, label: 'SLT Reports' },
            { id: 'kpis-action' as const, label: 'KPIs & Action Plan' },
            { id: 'staff' as const, label: 'Admin Hub' },
            { id: 'controls' as const, label: 'Logs & Settings' },
          ],
          badge: activeForcedLessonsCount,
          badgeTone: 'bg-strand-systems text-white',
        },
      ]
        .map((ws) => ({
          ...ws,
          tabs: ws.tabs.filter((t) => allowedTabsForRole.has(t.id)),
        }))
        .filter((ws) => ws.tabs.length > 0),
    [totalSilentHands, activeForcedLessonsCount, virtualClassroomLive, allowedTabsForRole]
  );

  const navGroups = useMemo(
    () =>
      workspaces.map((ws) => ({
        heading: ws.label,
        items: ws.tabs.map((t) => ({ id: t.id, label: t.label })),
      })),
    [workspaces]
  );

  const activeWorkspace = useMemo(
    () => workspaces.find((ws) => ws.tabs.some((t) => t.id === activeTab)) ?? null,
    [workspaces, activeTab]
  );

  const currentTabMeta = TAB_META[activeTab];

  const renderSidebarContent = (compact = false) => (
    <div className="liquid-glass-card rounded-none border-0 flex h-full flex-col bg-white/90 dark:bg-slate-950/95">
      <div className="grid grid-cols-4 h-[3px] w-full shrink-0" aria-hidden="true">
        <span className="bg-strand-systems" />
        <span className="bg-strand-media" />
        <span className="bg-strand-programming" />
        <span className="bg-strand-data" />
      </div>
      {/* Brand Header */}
      <div className={`shrink-0 border-b border-slate-200/80 dark:border-slate-800 ${compact ? 'px-2 py-2' : 'px-3.5 py-2'}`}>
        <div className={`flex items-center gap-2 ${compact ? 'justify-center' : 'justify-between'}`}>
          {!compact && (
            <SchoolBrandMark
              compact
              showTagline={false}
              subtitle=""
              href="#/teacher"
              onClick={handleGoHome}
              ariaLabel="MyComputing — Go to Teacher Home"
            />
          )}
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            className="hidden lg:inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-ink-primary"
            title={compact ? 'Expand menu' : 'Collapse menu'}
            aria-label={compact ? 'Expand menu' : 'Collapse menu'}
          >
            {compact ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
          {!compact && (
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {!compact && (
          <p className="mt-1 text-xs font-semibold text-ink-secondary truncate">
            {SCHOOL_INFO.schoolName} · <span className="font-mono">{activePupilCount}</span> pupils
          </p>
        )}
      </div>

      {/* 4 Clean Teacher Workspaces (Teach Live, Assess & Markbook, Timetable & Duties, Reports & Admin) */}
      <nav
        aria-label="Teacher Hub navigation"
        className={`min-h-0 flex-1 overflow-y-auto ${compact ? 'px-1.5 py-2.5 space-y-2' : 'px-3 py-2.5 space-y-1.5'}`}
      >
        {(isModern
          ? [
              {
                heading: 'Classroom',
                ids: ['ws-teach-today', 'ws-assessment-evidence'],
              },
              {
                heading: 'Operations & Leadership',
                ids: ['ws-curriculum-planning', 'ws-leadership-admin'],
              },
            ]
          : [{ heading: '', ids: workspaces.map((w) => w.id) }]
        ).map((group) => {
          const items = group.ids
            .map((id) => workspaces.find((w) => w.id === id))
            .filter((w): w is (typeof workspaces)[number] => Boolean(w));
          if (items.length === 0) return null;
          return (
            <div key={group.heading || 'all'} className="space-y-1">
              {isModern && !compact && group.heading && (
                <p className="px-3 pt-2 pb-1 text-xs font-extrabold tracking-tight text-slate-500 dark:text-slate-400">
                  {group.heading}
                </p>
              )}
              {items.map((ws) => {
                const Icon = ws.icon;
                const active = ws.tabs.some((t) => t.id === activeTab);
                return (
                  <button
                    key={ws.id}
                    type="button"
                    title={ws.label}
                    aria-label={ws.label}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      setActiveTab(ws.tabs[0].id);
                      setMobileNavOpen(false);
                    }}
                    className={`tactile-pill relative flex w-full min-h-[48px] items-center rounded-xl text-start text-sm font-extrabold tracking-tight transition-all duration-150 min-w-0 ${
                      compact ? 'justify-center px-1.5' : 'justify-between gap-2 px-3'
                    } ${
                      active
                        ? 'border-strand-systems-deep border-b-blue-950 bg-strand-systems text-white shadow-sm'
                        : 'border-transparent border-b-transparent text-slate-700 dark:text-slate-200 hover:bg-slate-100/90 dark:hover:bg-slate-800/90 hover:border-slate-200 dark:hover:border-slate-700 hover:text-ink-primary'
                    }`}
                  >
                    <span className={`flex items-center min-w-0 ${compact ? '' : 'gap-2.5'}`}>
                      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`} />
                      {!compact && <span className="truncate">{ws.label}</span>}
                    </span>
                    {ws.badge > 0 && (
                      <span
                        className={`inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full px-1.5 font-mono text-xs font-extrabold ${
                          compact ? 'absolute -top-0.5 -right-0.5 scale-90' : ''
                        } ${
                          active ? 'bg-white text-strand-systems' : ws.badgeTone
                        }`}
                      >
                        {ws.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Clean Footer: Design Switcher + Profile + Log Out */}
      <div className="shrink-0 border-t border-slate-200/80 dark:border-slate-800 bg-canvas/70 dark:bg-slate-900/90 p-2.5 space-y-1.5">
        {isAdmin && (
          <button
            type="button"
            onClick={toggleDesignTheme}
            title={isModern ? 'Switch to Classic Daylight design' : 'Switch to New 2026 Bento Glass design'}
            className={`flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl border px-2.5 text-xs font-extrabold transition-colors ${
              isModern
                ? 'border-strand-systems/25 bg-strand-systems-tint/90 dark:bg-blue-950/60 text-strand-systems-deep dark:text-blue-200 hover:bg-strand-systems-tint dark:hover:bg-blue-900/70'
                : 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/60'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            {!compact && <span>{isModern ? '2026 Glass · Switch' : 'Classic · Switch'}</span>}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (allowedTabsForRole.has('profile')) setActiveTab('profile');
            setMobileNavOpen(false);
          }}
          className={`flex w-full min-h-[48px] items-center gap-2 rounded-xl border p-1.5 text-left transition-colors min-w-0 ${
            activeTab === 'profile'
              ? 'border-strand-systems bg-blue-50 dark:bg-blue-950/50'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-strand-systems/40'
          } ${compact ? 'justify-center' : ''}`}
          title={activeTeacherName}
        >
          <ProfileAvatar
            name={activeTeacherName}
            avatarDataUrl={teacherProfile.avatarDataUrl}
            avatarPresetId={teacherProfile.avatarPresetId}
            size="sm"
          />
          {!compact && (
            <div className="min-w-0 flex-1">
              <EducatorAttribution
                compact
                teacherName={activeTeacherName}
                roleTitle={
                  role === 'super_admin'
                    ? 'Super Admin'
                    : role === 'admin'
                      ? 'Co-Admin'
                      : role === 'slt'
                        ? 'SLT Observer'
                        : role === 'cover'
                          ? 'Cover Teacher'
                          : 'Teacher'
                }
              />
            </div>
          )}
        </button>

        <div className="lg:hidden grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              closeAllModals();
              setShowTimerModal(true);
            }}
            className="tactile-btn-secondary w-full px-2.5 text-xs font-extrabold"
          >
            <Timer className="h-3.5 w-3.5 shrink-0 text-strand-systems" />
            <span className="truncate">
              {classroomTimer.isRunning ? classroomTimer.formattedClock : 'Timer'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              handleToggleProjector();
            }}
            className="tactile-btn-primary w-full px-2.5 text-xs font-extrabold"
          >
            {projectorMode ? (
              <EyeOff className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Monitor className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="truncate">{projectorMode ? 'Exit Board' : 'Projector'}</span>
          </button>
        </div>

        <PWAInstallButton compact={compact} className="w-full" />

        <button
          type="button"
          onClick={() => onExit()}
          className="tactile-btn-secondary w-full px-2.5 text-xs font-extrabold hover:border-strand-media hover:text-strand-media-deep"
          title="Log Out"
        >
          <LogOut className="h-3.5 w-3.5 shrink-0" />
          {!compact && <span>Log Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen atelier-canvas flex text-ink-primary overflow-x-hidden">
      <a href="#teacher-main-content" className="skip-to-content">
        Skip to main content
      </a>
      {/* Desktop Collapsible Left Sidebar */}
      {!projectorMode && (
        <aside
          className={`hidden lg:block shrink-0 border-r border-slate-200/60 dark:border-slate-800/70 bg-white/76 dark:bg-slate-950/76 backdrop-blur-xl sticky top-0 h-screen transition-[width] duration-200 no-print ${
            sidebarCollapsed ? 'w-[72px]' : 'w-64'
          }`}
        >
          {renderSidebarContent(sidebarCollapsed)}
        </aside>
      )}

      {/* Mobile/Tablet Slide-Over Sidebar Drawer */}
      {!projectorMode && mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-slate-900/50 backdrop-blur-xs no-print"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="h-full w-64 max-w-[85vw] shadow-2xl"
            role="presentation" onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main Column: Clean Header + Compact Chrome + Full-Width Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="studio-header min-h-14 sticky top-0 z-30 no-print">
          <div className="flex min-h-14 items-center justify-between gap-2 px-3 py-1 sm:px-5">
            {/* Left: Clickable Brand Home Link (mobile) + Clean Current Workspace Title */}
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
              {projectorMode ? (
                <div className="flex items-center gap-2.5 min-w-0">
                  <SchoolBrandMark
                    compact
                    showTagline={false}
                    subtitle={SCHOOL_INFO.shortSchoolName}
                    hideSubtitleBelowSm
                    href="#/teacher"
                    onClick={handleGoHome}
                    ariaLabel="MyComputing — Return to Teacher Home"
                  />
                  <span className="hidden sm:inline rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-2.5 py-1 text-xs font-extrabold text-strand-systems dark:text-blue-200 whitespace-nowrap">
                    Projector Mode
                  </span>
                </div>
              ) : (
                <>
                  <div className="lg:hidden shrink-0">
                    <SchoolBrandMark
                      compact
                      showTagline={false}
                      subtitle=""
                      emblemOnlyBelowSm
                      href="#/teacher"
                      onClick={handleGoHome}
                      ariaLabel="MyComputing — Go to Teacher Home"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="hidden sm:block text-xs font-bold text-strand-systems dark:text-blue-300 leading-tight truncate">
                      {currentTabMeta.group}
                    </p>
                    <h1 className="font-display text-base sm:text-lg font-extrabold tracking-tight text-ink-primary truncate leading-tight">
                      {currentTabMeta.title}
                    </h1>
                  </div>
                </>
              )}
            </div>

            {/* Right: Symmetric min-h-[48px] Header Controls */}
            <div className="flex shrink-0 items-center gap-1 2xl:gap-1.5">
              {!projectorMode && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      closeAllModals();
                      setShowCommandPalette(true);
                    }}
                    className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-300/80 dark:border-slate-700 bg-white/85 dark:bg-slate-900 px-2 2xl:px-3 text-xs font-extrabold text-ink-primary dark:text-slate-100 hover:border-strand-systems hover:bg-white dark:hover:bg-slate-800 shadow-xs whitespace-nowrap shrink-0"
                    title="Quick Search (⌘K)"
                    aria-label="Search students, lessons, and settings"
                  >
                    <Search className="h-4 w-4 shrink-0 text-strand-systems dark:text-blue-300" />
                    <span className="hidden 2xl:inline">Search</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      closeAllModals();
                      if (unreadStudentMessagesCount > 0) {
                        setMessagesInitialStudentCode(null);
                        setShowMessagesModal(true);
                      } else {
                        setShowNotificationsModal(true);
                      }
                    }}
                    className="relative inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-300/80 dark:border-slate-700 bg-white/85 dark:bg-slate-900 px-2 2xl:px-3 text-xs font-extrabold text-ink-primary dark:text-slate-100 hover:border-strand-systems hover:bg-white dark:hover:bg-slate-800 shadow-xs whitespace-nowrap shrink-0"
                    title="Messages & Notices"
                    aria-label="Open Inbox"
                  >
                    <Inbox className="h-4 w-4 shrink-0 text-strand-systems dark:text-blue-300" />
                    <span className="hidden 2xl:inline">Inbox</span>
                    {combinedUnreadInbox > 0 && (
                      <span className="absolute -top-1 -right-1 2xl:static inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full 2xl:rounded-md bg-strand-media px-1 font-mono text-xs font-extrabold text-white shadow-xs">
                        {combinedUnreadInbox}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      closeAllModals();
                      if (onOpenSuperAgent) {
                        onOpenSuperAgent();
                      } else {
                        setShowSuperAgentDrawer(true);
                      }
                    }}
                    className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border border-strand-systems/40 bg-blue-50/90 dark:bg-blue-950/60 px-2 2xl:px-3 text-xs font-extrabold text-strand-systems-deep dark:text-blue-200 hover:border-strand-systems hover:bg-blue-100 dark:hover:bg-blue-900/70 shadow-xs whitespace-nowrap shrink-0"
                    title="Teacher Helper & Quick Tools"
                    aria-label="Open Teacher Helper"
                  >
                    <Sparkles className="h-4 w-4 shrink-0 text-strand-systems dark:text-blue-300" />
                    <span className="hidden 2xl:inline">Helper</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowQuickBar((prev) => !prev)}
                    aria-expanded={showQuickBar}
                    className={`hidden lg:inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border px-2 2xl:px-3 text-xs font-extrabold shadow-xs whitespace-nowrap shrink-0 transition-colors ${
                      showQuickBar
                        ? 'border-strand-systems bg-strand-systems text-white'
                        : 'border-slate-300/80 dark:border-slate-700 bg-white/85 dark:bg-slate-900 text-ink-primary dark:text-slate-100 hover:border-strand-systems hover:bg-white dark:hover:bg-slate-800'
                    }`}
                    title={showQuickBar ? 'Hide Quick Access Bar' : 'Show Quick Access Bar'}
                    aria-label={showQuickBar ? 'Hide Quick Access Bar' : 'Show Quick Access Bar'}
                  >
                    <LayoutGrid className="h-4 w-4 shrink-0" />
                    <span className="hidden 2xl:inline">Quick Bar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      closeAllModals();
                      setShowTimerModal(true);
                    }}
                    className="hidden sm:inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-300/80 dark:border-slate-700 bg-white/85 dark:bg-slate-900 px-2 2xl:px-3 text-xs font-extrabold text-ink-primary dark:text-slate-100 hover:border-strand-systems hover:bg-white dark:hover:bg-slate-800 shadow-xs whitespace-nowrap shrink-0"
                    title="Classroom Timer"
                    aria-label="Open Classroom Timer"
                  >
                    <Timer className="h-4 w-4 shrink-0 text-ink-primary dark:text-slate-100" />
                    <span className={classroomTimer.isRunning ? 'hidden md:inline font-mono tabular-nums' : 'hidden 2xl:inline font-mono tabular-nums'}>
                      {classroomTimer.isRunning ? classroomTimer.formattedClock : 'Timer'}
                    </span>
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={openSettingsModal}
                      className="hidden sm:inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-300/80 dark:border-slate-700 bg-white/85 dark:bg-slate-900 px-2 2xl:px-3 text-xs font-extrabold text-ink-primary dark:text-slate-100 hover:border-strand-systems hover:bg-white dark:hover:bg-slate-800 shadow-xs whitespace-nowrap shrink-0"
                      title="School Settings, Staff & PINs"
                      aria-label="Open School Settings"
                    >
                      <Settings className="h-4 w-4 shrink-0 text-strand-systems dark:text-blue-300" />
                      <span className="hidden 2xl:inline">Settings</span>
                    </button>
                  )}

                  <div className="hidden 2xl:block">
                    <LiveLessonCountdownBar
                      teacherId={activeTeacherId}
                      isAdmin={isAdmin}
                      assignedClasses={assignedClasses}
                      compact
                      onJumpToClass={(cls) => {
                        if (cls) {
                          handleSelectLiveClass(
                            cls,
                            cls === liveTimetableState.timetableSuggestedClass
                          );
                          setHeatmapJumpClass({ className: cls, nonce: Date.now() });
                        }
                        setActiveTab('heatmap');
                      }}
                    />
                  </div>
                </>
              )}

              <ColorModeToggle compact iconOnlyBelow2xl />
              <AudioControlPill compact />

              <button
                type="button"
                onClick={handleToggleProjector}
                className={`${
                  projectorMode
                    ? 'inline-flex min-h-[48px] min-w-[48px] px-3'
                    : 'hidden sm:inline-flex min-h-[48px] min-w-[48px] px-2 2xl:px-3'
                } items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 transition-all ${
                  projectorMode
                    ? 'bg-strand-systems text-white shadow-xs hover:bg-strand-systems-deep'
                    : 'border border-slate-300/80 dark:border-slate-700 bg-white/85 dark:bg-slate-900 text-ink-primary dark:text-slate-100 hover:border-strand-systems hover:bg-white dark:hover:bg-slate-800 shadow-xs'
                }`}
                title={projectorMode ? 'Exit Projector Mode' : 'Open Projector Mode'}
                aria-label={projectorMode ? 'Exit Projector Mode' : 'Open Projector Mode'}
              >
                {projectorMode ? (
                  <EyeOff className="h-4 w-4 shrink-0" />
                ) : (
                  <Monitor className="h-4 w-4 shrink-0" />
                )}
                <span className={projectorMode ? 'inline' : 'hidden 2xl:inline'}>
                  {projectorMode ? 'Exit Board' : 'Projector'}
                </span>
              </button>
            </div>
          </div>
        </header>

        {!projectorMode && (
          <div className="liquid-glass-card rounded-none border-x-0 border-t-0 relative z-20 shrink-0 border-b border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-950/90 backdrop-blur-xl no-print">
            {/* Collapsible Slim Quick-Access Bar: expands on demand to keep 1280×720 lab PCs uncluttered */}
            {showQuickBar && (
              <TeacherQuickAccessBar
                isAdmin={isAdmin}
                assignedClasses={assignedClasses}
                allRosterClassNames={visibleRosterClassNames}
                pinnedQuickLinks={staffPrefs.pinnedQuickLinks}
                recentMarkingHistory={staffPrefs.recentMarkingHistory}
                saveState={staffPrefsSaveState}
                cloudSync={staffPrefsCloudSync}
                onOpenSearch={() => {
                  closeAllModals();
                  setShowCommandPalette(true);
                }}
                onResumeMarking={handleResumeMarking}
                onStartMarkingFirstClass={handleStartMarkingFirstClass}
                onRunQuickTool={handleRunQuickTool}
                onChangePinnedQuickLinks={savePinnedQuickLinks}
                onResetPinnedQuickLinks={resetPinnedQuickLinks}
              />
            )}

            {/* Compact Sub-Navigation Tabs inside the Active Workspace */}
            {activeWorkspace && (activeWorkspace.tabs.length > 1 || activeWorkspace.id === 'ws-leadership-admin') && (
              <div className={`border-t px-3 sm:px-5 lg:px-6 py-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
                isModern ? 'border-slate-200/70 dark:border-slate-800 bg-white/70 dark:bg-slate-950/80' : 'border-slate-100 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90'
              }`}>
                <div className="mx-auto max-w-[1600px] flex flex-col md:flex-row md:items-center md:justify-between gap-2 w-full">
                {activeWorkspace.tabs.length > 1 && (
                  isModern ? (
                    <PrismSegmentedTabs
                      items={activeWorkspace.tabs.map((tab) => ({ id: tab.id, label: tab.label }))}
                      activeId={activeTab}
                      onChange={(id) => setActiveTab(id)}
                      layoutId={`teacher-ws-tabs-${activeWorkspace.id}`}
                      ariaLabel={`${activeWorkspace.label} sections`}
                      accent="cobalt"
                      fullWidth
                    />
                  ) : (
                    <div
                      role="tablist"
                      aria-label={`${activeWorkspace.label} sections`}
                      className={`grid gap-1.5 w-full rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/70 p-1 ${
                        activeWorkspace.tabs.length === 2
                          ? 'grid-cols-2'
                          : activeWorkspace.tabs.length === 3
                            ? 'grid-cols-1 sm:grid-cols-3'
                            : 'grid-cols-2 sm:grid-cols-4'
                      }`}
                    >
                      {activeWorkspace.tabs.map((tab, tabIdx) => {
                        const active = activeTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            tabIndex={active ? 0 : -1}
                            onKeyDown={(e) => {
                              const total = activeWorkspace.tabs.length;
                              let nextIdx = -1;
                              if (e.key === 'ArrowRight') nextIdx = (tabIdx + 1) % total;
                              else if (e.key === 'ArrowLeft') nextIdx = (tabIdx - 1 + total) % total;
                              else if (e.key === 'Home') nextIdx = 0;
                              else if (e.key === 'End') nextIdx = total - 1;
                              if (nextIdx >= 0) {
                                e.preventDefault();
                                setActiveTab(activeWorkspace.tabs[nextIdx].id);
                                const siblings =
                                  e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                                    '[role="tab"]'
                                  );
                                siblings?.[nextIdx]?.focus();
                              }
                            }}
                            onClick={() => setActiveTab(tab.id)}
                            className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems/40 ${
                              active
                                ? 'bg-strand-systems text-white shadow-2xs'
                                : 'bg-transparent text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 hover:text-ink-primary'
                            }`}
                          >
                            <span className="truncate">{tab.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )
                )}
                {activeWorkspace.id === 'ws-leadership-admin' && isAdmin && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:flex md:w-auto items-center gap-2 w-full shrink-0">
                    <button
                      type="button"
                      onClick={openSettingsModal}
                      className="inline-flex min-h-[48px] w-full md:w-auto md:min-w-[144px] items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-extrabold text-slate-700 dark:text-slate-200 hover:border-strand-systems whitespace-nowrap transition-colors"
                    >
                      <Settings className="h-3.5 w-3.5 shrink-0 text-strand-systems dark:text-blue-300" />
                      <span className="truncate">Staff &amp; PINs</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        closeAllModals();
                        setShowAgentDrawer(true);
                      }}
                      className="inline-flex min-h-[48px] w-full md:w-auto md:min-w-[144px] items-center justify-center gap-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-4 py-2 text-xs font-extrabold text-strand-systems-deep dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/50 whitespace-nowrap transition-colors"
                    >
                      <Bot className="h-3.5 w-3.5 shrink-0 text-strand-systems dark:text-blue-300" />
                      <span className="truncate">Assistant</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

            {/* Docked Live Lesson Control Strip (1-Click Step Hold, Wrap-Up Lock, KCSIE Class Scope & Live Step Progress) */}
            {role !== 'slt' && (
              <LiveLessonControlStrip
                teacherId={activeTeacherId}
                isAdmin={isAdmin}
                assignedClasses={assignedClasses}
                selectedClass={activeLiveClass}
                spotlightFocusNonce={spotlightFocusNonce}
                stepFilter={heatmapStepFilter}
                onSelectClass={handleSelectLiveClass}
                onSelectStepFilter={(filter) => {
                  setHeatmapStepFilter(filter);
                  setActiveTab('heatmap');
                }}
                onJumpToHeatmap={(className, filter) => {
                  handleSelectLiveClass(
                    className,
                    className === liveTimetableState.timetableSuggestedClass
                  );
                  setHeatmapJumpClass({ className, nonce: Date.now() });
                  setHeatmapStepFilter(filter ?? null);
                  setActiveTab('heatmap');
                }}
                onFlashToast={(msg) => flashQuickToast(msg)}
              />
            )}
          </div>
        )}

        {/* Full-Width Main Workspace */}
        <main id="teacher-main-content" className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-3 pb-36 sm:px-6 lg:px-7 lg:py-3.5 lg:pb-24 min-w-0">
          {!projectorMode && unreviewedSafeguardingConcerns.length > 0 && (
            <div
              role="alert"
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-strand-media/40 bg-strand-media-tint px-4 py-3 text-xs text-strand-media-deep shadow-xs no-print"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <ShieldAlert className="h-4 w-4 shrink-0 text-strand-media mt-0.5" />
                <div className="min-w-0">
                  <p className="font-extrabold text-slate-900">
                    {unreviewedSafeguardingConcerns.length === 1
                      ? `Student Concern Received — ${unreviewedSafeguardingConcerns[0].studentName} (${unreviewedSafeguardingConcerns[0].className})`
                      : `${unreviewedSafeguardingConcerns.length} Unreviewed Student Concerns Waiting for DSL Review`}
                  </p>
                  <p className="text-slate-700 truncate">
                    {unreviewedSafeguardingConcerns[0].redactedExcerpt}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={openSafeguardingQueue}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-strand-media px-3.5 py-1.5 text-xs font-extrabold text-white shadow-xs transition hover:opacity-95"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Review in DSL Log
              </button>
            </div>
          )}
          {quickActionToast && (
            <div
              role="status"
              className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-extrabold text-emerald-950 no-print"
            >
              <span>{quickActionToast}</span>
              <button
                type="button"
                onClick={() => setQuickActionToast(null)}
                className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
                aria-label="Dismiss notice"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <ErrorBoundary
            inline
            sectionLabel={projectorMode ? 'Projector Mode' : currentTabMeta.title}
            resetKey={`${activeTab}-${projectorMode}`}
            onReset={() => {
              setProjectorMode(false);
              setActiveTab('today');
            }}
          >
            <Suspense
              fallback={
                <HouseStyleLoader
                  variant="section"
                  badge="Teacher Hub"
                  title="Opening Teacher Workspace…"
                  subtitle="Preparing your live classes, plans, and school analytics."
                />
              }
            >
            <StageReveal stageKey={activeTab}>
              {activeTab === 'today' && (
                <TeacherTodayDashboard
                  teacherId={activeTeacherId}
                  teacherName={activeTeacherName}
                  isAdmin={isAdmin}
                  assignedClasses={assignedClasses}
                  syncedClass={activeLiveClass}
                  onSelectClass={handleSelectLiveClass}
                  onNavigateTab={(tabId) => {
                    if (ALL_TEACHER_TABS.includes(tabId as TeacherTab)) {
                      setActiveTab(tabId as TeacherTab);
                    }
                  }}
                  onOpenStudentProfile={openStudentProfile}
                  onOpenInbox={(initial) => {
                    closeAllModals();
                    if (initial === 'messages') {
                      setMessagesInitialStudentCode(null);
                      setShowMessagesModal(true);
                    } else {
                      setShowNotificationsModal(true);
                    }
                  }}
                  onOpenAssistant={() => {
                    closeAllModals();
                    setShowAgentDrawer(true);
                  }}
                  onFlashToast={flashQuickToast}
                />
              )}
              {activeTab === 'planning' && (
                <TeacherPlanningTab
                  jumpTarget={planningJump}
                  onOpenResourcesLibrary={(filter) => {
                    setResourcesFilterPreset({ ...filter, nonce: Date.now() });
                    setActiveTab('resources');
                  }}
                />
              )}
              {activeTab === 'timetable' && (
                <TeacherTimetableTab
                  teacherId={activeTeacherId}
                  teacherName={activeTeacherName}
                  isAdmin={isAdmin}
                  assignedClasses={assignedClasses}
                  initialSubTab={timetableJump}
                  onJumpToClass={(className) => {
                    if (className) {
                      handleSelectLiveClass(
                        className,
                        className === liveTimetableState.timetableSuggestedClass
                      );
                      setHeatmapJumpClass({ className, nonce: Date.now() });
                    }
                    setActiveTab('heatmap');
                  }}
                />
              )}
              {activeTab === 'resources' && (
                <ResourcesLibraryTab
                  initialFilter={resourcesFilterPreset}
                  onJumpToPlanning={(params) => {
                    setPlanningJump({ ...params, nonce: Date.now() });
                    setActiveTab('planning');
                  }}
                />
              )}
              {activeTab === 'exams' && (
                <ExamGeneratorTab
                  teacherName={activeTeacherName}
                  assignedClasses={assignedClasses}
                  isAdmin={isAdmin}
                />
              )}
              {activeTab === 'virtual' && (
                <VirtualClassroomTab
                  assignedClasses={assignedClasses}
                  isAdmin={isAdmin}
                />
              )}
              {activeTab === 'heatmap' && (
                <HeatmapTab
                  projectorMode={projectorMode}
                  onToggleProjector={handleToggleProjector}
                  sharedTimer={classroomTimer}
                  onOpenFullscreenTimer={() => {
                    closeAllModals();
                    setShowTimerFullscreen(true);
                  }}
                  onOpenStudentProfile={openStudentProfile}
                  teacherId={activeTeacherId}
                  isAdmin={isAdmin}
                  assignedClasses={assignedClasses}
                  onOpenTimetable={() => setActiveTab('timetable')}
                  jumpToClass={heatmapJumpClass}
                  syncedClass={activeLiveClass}
                  onSelectClass={handleSelectLiveClass}
                  stepFilter={heatmapStepFilter}
                  onStepFilterChange={setHeatmapStepFilter}
                  onRecordMarkingContext={recordRecentMarkingContext}
                />
              )}
              {activeTab === 'lab' && (
                <ClassroomLabMagicTab
                  sharedTimer={classroomTimer}
                  onOpenFullscreenTimer={() => {
                    closeAllModals();
                    setShowTimerFullscreen(true);
                  }}
                />
              )}
              {activeTab === 'students' && (
                <UnifiedStudentsHubTab
                  actorName={activeTeacherName}
                  isAdmin={isAdmin}
                  assignedClasses={assignedClasses}
                  onOpenStudentProfile={openStudentProfile}
                  onOpenPupilCodesModal={() => {
                    closeAllModals();
                    setShowPupilAccessModal(true);
                  }}
                  onPreviewPupil={onPreviewPupil}
                />
              )}
              {activeTab === 'staff' && (
                <StaffAndGovernancePanel actorName={activeTeacherName} isAdmin={isAdmin} />
              )}
              {activeTab === 'controls' && (
                <TeacherControlsAndLogsTab
                  actorName={activeTeacherName}
                  isAdmin={isAdmin}
                  initialSection={controlsSection}
                  onNavigateTab={(tabId) => {
                    if (ALL_TEACHER_TABS.includes(tabId as TeacherTab)) {
                      setActiveTab(tabId as TeacherTab);
                    }
                  }}
                  onOpenBrandStudio={() => {
                    closeAllModals();
                    setShowBrandStudio(true);
                  }}
                  onOpenSettings={isAdmin ? openSettingsModal : undefined}
                  onOpenPupilCodes={() => {
                    closeAllModals();
                    setShowPupilAccessModal(true);
                  }}
                />
              )}
              {activeTab === 'awards' && <AwardsCertificatesTab />}
              {activeTab === 'curriculum' && <CurriculumTab />}
              {activeTab === 'kpis-action' && (
                <KpiAndActionPlanTab
                  teacherName={activeTeacherName}
                  isAdmin={isAdmin}
                  assignedClasses={assignedClasses}
                  initialView={kpiView}
                />
              )}
              {activeTab === 'slt' && <SltReportsTab focusSection={sltFocusSection} />}
              {activeTab === 'profile' && <TeacherProfileTab />}
            </StageReveal>
            </Suspense>
          </ErrorBoundary>

          <footer className="mt-8 border-t border-slate-200/80 dark:border-slate-800 pt-3 pr-28 sm:pr-32 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 no-print">
            <span>{IP_COPYRIGHT.printFooter}</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowShortcutsModal(true)}
                className="liquid-glass-card inline-flex min-h-[48px] items-center justify-center rounded-xl border border-slate-300/80 dark:border-slate-700 bg-white/85 dark:bg-slate-900 px-3.5 py-2 font-mono text-xs font-extrabold text-slate-700 dark:text-slate-200 hover:border-strand-systems hover:text-strand-systems-deep dark:hover:text-blue-200"
                aria-label="Open Teacher Keyboard Shortcuts"
              >
                Shortcuts (?)
              </button>
              <TeacherAutoLockBadge
                minutes={autoLockMinutes}
                onExpire={() =>
                  onExit(
                    `Teacher Hub auto-locked after ${autoLockMinutes} minutes of inactivity to protect pupil data.`
                  )
                }
              />
            </div>
          </footer>
        </main>
      </div>

      {/* Teacher Settings, Cloud Sync & Backup Modal */}
      <TeacherSettingsModal open={showSettings} onClose={() => setShowSettings(false)} />

      {/* Teacher Keyboard Shortcuts Guide (? key) */}
      <TeacherShortcutsModal
        open={showShortcutsModal}
        onClose={() => setShowShortcutsModal(false)}
      />

      {/* Upgraded Students & Pupil Codes Directory with Year & Class Filtering + Full Print Controls */}
      {showPupilAccessModal && (
        <Suspense fallback={null}>
          <PupilCodesDirectoryModal
            open={showPupilAccessModal}
            onClose={() => setShowPupilAccessModal(false)}
            students={db.students}
            onPreviewPupil={onPreviewPupil}
          />
        </Suspense>
      )}

      {/* Vibrant Luxurious Classroom Timer Modal */}
      {showTimerModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-2 sm:p-4 backdrop-blur-xs no-print"
          onClick={() => setShowTimerModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Classroom Focus Timer"
        >
          <div
            className="max-h-[92dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl"
            role="presentation" onClick={(e) => e.stopPropagation()}
          >
            <LuxuryClassroomTimerPanel
              timer={classroomTimer}
              onClose={() => setShowTimerModal(false)}
              onExpandFullscreen={() => {
                closeAllModals();
                setShowTimerFullscreen(true);
              }}
            />
          </div>
        </div>
      )}

      {/* Fullscreen Whiteboard Projector Timer */}
      <LuxuryTimerFullscreenModal
        timer={classroomTimer}
        open={showTimerFullscreen}
        onClose={() => setShowTimerFullscreen(false)}
      />

      {/* Teacher 1-to-1 Student Messages Inbox Modal */}
      <TeacherMessagesModal
        open={showMessagesModal}
        onClose={() => setShowMessagesModal(false)}
        initialStudentCode={messagesInitialStudentCode}
        onOpenStudentProfile={(studentCode) => openStudentProfile(studentCode)}
        onOpenNotifications={() => {
          closeAllModals();
          setShowNotificationsModal(true);
        }}
        unreadNotificationsCount={unreadTeacherNotifsCount}
      />

      {/* Teacher Notifications Center & Pupil Notice Broadcaster */}
      <TeacherNotificationsModal
        open={showNotificationsModal}
        onClose={() => setShowNotificationsModal(false)}
        onOpenStudentThread={(studentCode) => {
          closeAllModals();
          setMessagesInitialStudentCode(studentCode);
          setShowMessagesModal(true);
        }}
        onOpenStudentProfile={openStudentProfile}
        onOpenHeatmap={() => setActiveTab('heatmap')}
        onOpenMessages={() => {
          closeAllModals();
          setMessagesInitialStudentCode(null);
          setShowMessagesModal(true);
        }}
        unreadMessagesCount={unreadStudentMessagesCount}
        onOpenSafeguarding={openSafeguardingQueue}
      />

      {/* Comprehensive Teacher View of Student Profile (Tracking, Silent Hand Support, Messaging & Reports) */}
      {Boolean(pupilProfileTarget) && (
        <Suspense fallback={null}>
          <TeacherPupilProfileModal
            open={Boolean(pupilProfileTarget)}
            studentCode={pupilProfileTarget?.studentCode ?? null}
            focusLessonId={pupilProfileTarget?.focusLessonId ?? null}
            isAdmin={isAdmin}
            assignedClasses={assignedClasses}
            onClose={() => setPupilProfileTarget(null)}
          />
        </Suspense>
      )}

      {/* Master Brand Studio House Style & Deep-Link Directory Modal */}
      {showBrandStudio && (
        <Suspense fallback={null}>
          <BrandStudioModal open={showBrandStudio} onClose={() => setShowBrandStudio(false)} />
        </Suspense>
      )}

      {/* ⌘K / Ctrl+K Teacher Command Palette */}
      <TeacherCommandPalette
        open={showCommandPalette}
        onClose={() => setShowCommandPalette(false)}
        tabs={navGroups.flatMap((g) =>
          g.items.map((item) => ({ id: item.id, label: item.label, group: g.heading }))
        )}
        onSelectTab={(tabId) => setActiveTab(tabId as TeacherTab)}
        onOpenPupilProfile={(code) => openStudentProfile(code)}
        onStartFiveMinTimer={() => {
          classroomTimer.selectPreset(5, true);
          closeAllModals();
          setShowTimerModal(true);
        }}
        onToggleProjector={handleToggleProjector}
        onOpenSettings={isAdmin ? openSettingsModal : undefined}
        onOpenControlsSection={
          allowedTabsForRole.has('controls')
            ? (section) => {
                setControlsSection(section);
                setActiveTab('controls');
              }
            : undefined
        }
        onOpenKpiView={
          allowedTabsForRole.has('kpis-action')
            ? (view) => {
                setKpiView(view);
                setActiveTab('kpis-action');
              }
            : undefined
        }
        onJumpToUnit={
          allowedTabsForRole.has('planning')
            ? (params) => {
                setPlanningJump({ ...params, nonce: Date.now() });
                setActiveTab('planning');
              }
            : undefined
        }
        isAdmin={isAdmin}
        pinnedQuickLinks={staffPrefs.pinnedQuickLinks}
        onTogglePinTool={handleTogglePinTool}
        onRunQuickTool={handleRunQuickTool}
      />

      {/* Staff Assistant Chat & Autonomous Maintenance Agents Drawer */}
      {showAgentDrawer && (
        <Suspense fallback={null}>
          <TeacherAgentDrawer
            open={showAgentDrawer}
            onClose={() => setShowAgentDrawer(false)}
            teacherName={activeTeacherName}
            isAdmin={isAdmin}
          />
        </Suspense>
      )}

      {/* My Computing Super Agent Drawer (Command Console, Watchdog Alerts & 8-Team Launcher) */}
      {!onOpenSuperAgent && showSuperAgentDrawer && (
        <Suspense fallback={null}>
          <TeacherSuperAgentDrawer
            open={showSuperAgentDrawer}
            onClose={() => setShowSuperAgentDrawer(false)}
            teacherName={activeTeacherName}
            isAdmin={isAdmin}
          />
        </Suspense>
      )}

      {/* Sticky 5-Tab Mobile Bottom Navigation Bar (hidden on desktop lg+ & projector mode) */}
      {!projectorMode && (
        <nav
          aria-label="Mobile teacher navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/60 dark:border-slate-700/70 bg-white/78 dark:bg-slate-950/80 backdrop-blur-xl pb-safe shadow-[0_-8px_28px_rgba(15,23,42,0.1)] no-print"
        >
          <div className="flex items-stretch justify-around">
            {(
              [
                {
                  id: 'today' as TeacherTab,
                  label: 'Teach Live',
                  icon: Home,
                  match:
                    activeTab === 'today' ||
                    activeTab === 'virtual' ||
                    activeTab === 'planning' ||
                    activeTab === 'curriculum' ||
                    activeTab === 'resources',
                },
                {
                  id: 'heatmap' as TeacherTab,
                  label: 'Markbook',
                  icon: Users,
                  match:
                    activeTab === 'heatmap' ||
                    activeTab === 'exams' ||
                    activeTab === 'students' ||
                    activeTab === 'awards',
                  badge: totalSilentHands,
                },
                {
                  id: 'timetable' as TeacherTab,
                  label: 'Timetable',
                  icon: CalendarDays,
                  match: activeTab === 'timetable' || activeTab === 'lab',
                },
                {
                  id: 'slt' as TeacherTab,
                  label: 'Reports',
                  icon: BarChart3,
                  match:
                    activeTab === 'slt' ||
                    activeTab === 'kpis-action' ||
                    activeTab === 'staff' ||
                    activeTab === 'controls',
                },
              ] as const
            )
              .filter((item) => allowedTabsForRole.has(item.id))
              .map((item) => {
                const Icon = item.icon;
                return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 text-xs font-extrabold tracking-tight transition-colors ${
                        item.match ? 'text-strand-systems' : 'text-slate-600 hover:text-ink-primary'
                      }`}
                    >
                      <span
                        className={`relative inline-flex h-7 w-11 items-center justify-center rounded-xl transition-colors ${
                          item.match ? 'bg-strand-systems-tint' : ''
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {'badge' in item && item.badge > 0 && (
                          <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-strand-media px-1 font-mono text-xs font-extrabold text-white">
                            {item.badge}
                          </span>
                        )}
                      </span>
                      <span className="leading-none truncate max-w-full">{item.label}</span>
                    </button>
                  );
                })}

            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 text-xs font-extrabold tracking-tight text-slate-600 hover:text-ink-primary"
              aria-label="Open full teacher menu"
            >
              <span className="inline-flex h-7 w-11 items-center justify-center rounded-xl">
                <Menu className="h-4 w-4" />
              </span>
              <span className="leading-none truncate max-w-full">More</span>
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
