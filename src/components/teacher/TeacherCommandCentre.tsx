import {
  Award,
  BarChart3,
  Bell,
  BookOpenCheck,
  Bot,
  CalendarClock,
  CalendarDays,
  CloudUpload,
  EyeOff,
  FileCheck2,
  FolderOpen,
  Laptop,
  LayoutGrid,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Monitor,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  SlidersHorizontal,
  Target,
  Timer,
  Unlock,
  UserCircle2,
  Users,
  Video,
  X,
} from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { useScrollToTop } from '../../hooks/useScrollToTop';
import { dataService, useAfLDatabase, useCloudSyncStatus } from '../../services/dataService';
import {
  useUnreadTeacherInboxCount,
  useUnreadTeacherNoticesCount,
} from '../../services/domain';
import { backupWholeWebsiteToGoogleDrive } from '../../services/googleDriveService';
import { isAdminRole, type StaffAccount, type Student, type TeacherRole } from '../../types/afl';
import { IP_COPYRIGHT } from '../../utils/ipProtection';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { ErrorBoundary } from '../shared/ErrorBoundary';
import { StageReveal } from '../shared/MotionPrimitives';
import { ProfileAvatar } from '../shared/ProfileAvatar';
import {
  EducatorAttribution,
  SCHOOL_INFO,
  SchoolBrandMark,
} from '../shared/SchoolBrandMark';
import { TopicPlaceholderScene } from '../shared/TopicPlaceholderScene';
import { LiveLessonCountdownBar } from './LiveLessonCountdownBar';
import {
  LUXURY_TIMER_PRESETS,
  LuxuryClassroomTimerPanel,
  LuxuryTimerFullscreenModal,
  useClassroomTimer,
} from './LuxuryClassroomTimer';
import type { ResourcesLibraryFilterPreset } from './ResourcesLibraryTab';
import { TeacherAutoLockBadge } from './TeacherAutoLockBadge';
import { TeacherCommandPalette } from './TeacherCommandPalette';
import {
  TeacherMessagesModal,
  TeacherNotificationsModal,
} from './TeacherInboxAndNotifications';
import type { PlanningJumpTarget } from './TeacherPlanningTab';
import { TeacherQuickActionsRail } from './TeacherQuickActionsRail';
import { TeacherSettingsModal } from './TeacherSettingsModal';

const BrandStudioModal = lazy(() =>
  import('../shared/BrandStudioModal').then((m) => ({ default: m.BrandStudioModal }))
);
const TeacherAgentDrawer = lazy(() =>
  import('./TeacherAgentDrawer').then((m) => ({ default: m.TeacherAgentDrawer }))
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
  | 'controls'
  | 'profile';

const ALL_TEACHER_TABS: readonly TeacherTab[] = [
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
}

const TAB_META: Record<TeacherTab, { group: string; title: string; subtitle: string }> = {
  planning: {
    group: 'Teaching',
    title: 'Lesson Plans',
    subtitle: 'Manage terms, weeks, and differentiated KS2 Computing lesson plans',
  },
  timetable: {
    group: 'Teaching',
    title: 'Timetable',
    subtitle: 'Weekly Sun–Thu schedule, Normal & Ramadan bell timings, and live lesson countdown',
  },
  curriculum: {
    group: 'Teaching',
    title: 'Curriculum',
    subtitle: 'Years 3–6 units, national curriculum objectives, progression, and vocabulary',
  },
  resources: {
    group: 'Teaching',
    title: 'Resources',
    subtitle: 'Lesson slides, teacher answer keys, extra links, worksheets, and packs',
  },
  exams: {
    group: 'Teaching',
    title: 'Exams',
    subtitle: 'Create practical and written exam papers with mark schemes saved to Google Drive',
  },
  virtual: {
    group: 'Classroom',
    title: 'Online Class',
    subtitle: 'Teach live online, share instructions, and send simulators or tasks to students',
  },
  heatmap: {
    group: 'Classroom',
    title: 'Live Progress',
    subtitle: 'Track student confidence, help requests, and lesson checks in real time',
  },
  lab: {
    group: 'Classroom',
    title: 'Computer Lab',
    subtitle: '25-PC lab layout, hardware fault log, and quick classroom tools',
  },
  students: {
    group: 'Students',
    title: 'Students',
    subtitle: 'Class lists, profiles, login QR cards, lab seating, behaviour, stars, and activity logs',
  },
  awards: {
    group: 'Students',
    title: 'Awards & Certificates',
    subtitle: 'Create and print official House Style commendations and certificates',
  },
  'kpis-action': {
    group: 'Admin',
    title: 'KPIs & Action Plan',
    subtitle: 'Ofsted & BSO aligned KPIs, cohort equity, and Subject Leader Action Plan',
  },
  slt: {
    group: 'Admin',
    title: 'School Reports',
    subtitle: 'Whole-school attainment summaries, SIMS exports, and leadership reports',
  },
  controls: {
    group: 'Admin',
    title: 'Control Panel',
    subtitle: 'Edit website settings, staff accounts, Google Drive backups, sync, and safety controls',
  },
  profile: {
    group: 'Account',
    title: 'My Profile',
    subtitle: 'Update your educator profile and display details',
  },
};

function getDefaultTabForRole(role: TeacherRole): TeacherTab {
  if (role === 'slt') return 'slt';
  if (role === 'cover') return 'virtual';
  return 'planning';
}

function getAllowedTabsForRole(role: TeacherRole): Set<TeacherTab> {
  if (role === 'cover') {
    return new Set<TeacherTab>(['virtual', 'timetable', 'heatmap', 'lab', 'resources', 'planning']);
  }
  if (role === 'slt') {
    return new Set<TeacherTab>(['slt', 'kpis-action', 'students', 'curriculum', 'resources']);
  }
  return new Set<TeacherTab>([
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
  ]);
}

export function TeacherCommandCentre({
  role = 'super_admin',
  staffAccount,
  onExit,
  onPreviewPupil,
}: TeacherCommandCentreProps) {
  const db = useAfLDatabase();
  const cloudSync = useCloudSyncStatus();
  const isAdmin = isAdminRole(role);
  const allowedTabsForRole = useMemo<Set<TeacherTab>>(() => getAllowedTabsForRole(role), [role]);
  const [activeTab, setActiveTabState] = useState<TeacherTab>(() => {
    const allowed = getAllowedTabsForRole(role);
    const fromHash = parseTeacherTabFromHash();
    if (fromHash && allowed.has(fromHash)) return fromHash;
    return getDefaultTabForRole(role);
  });
  const isPoppingHistoryRef = useRef(false);
  const [quickActionToast, setQuickActionToast] = useState<string | null>(null);
  const [quickSyncBusy, setQuickSyncBusy] = useState(false);
  const [quickBackupBusy, setQuickBackupBusy] = useState(false);

  // Keep server-side PIN & staff directory warm across restarts when an Admin opens the dashboard
  useEffect(() => {
    if (!isAdmin) return;
    dataService.syncPinsToServer();
  }, [isAdmin]);

  const flashQuickToast = useCallback((msg: string) => {
    setQuickActionToast(msg);
    window.setTimeout(() => setQuickActionToast(null), 3800);
  }, []);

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
    db.settings.schedule.teacherAutoLockMinutes === 15
      ? db.settings.schedule.teacherAutoLockMinutes
      : 10;

  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showAgentDrawer, setShowAgentDrawer] = useState(false);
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
    setShowAgentDrawer(false);
    setPupilProfileTarget(null);
  }, []);

  const openStudentProfile = useCallback(
    (studentCode: string, focusLessonId?: string) => {
      closeAllModals();
      setPupilProfileTarget({ studentCode, focusLessonId });
    },
    [closeAllModals]
  );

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
    showAgentDrawer ||
    Boolean(pupilProfileTarget);

  useEscapeKey(anyModalOpen, closeAllModals);

  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, []);

  const unreadStudentMessagesCount = useUnreadTeacherInboxCount();
  const unreadTeacherNotifsCount = useUnreadTeacherNoticesCount();

  const allowBirdTrading = dataService.getEffectiveControlsForClass().allowBirdTrading;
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

  const navGroups = useMemo(
    () =>
      [
        {
          heading: 'Teaching',
          accent: 'text-[#2554D4]',
          items: [
            { id: 'planning' as const, label: 'Lesson Plans', icon: CalendarDays, badge: 0, badgeTone: '' },
            { id: 'timetable' as const, label: 'Timetable', icon: CalendarClock, badge: 0, badgeTone: '' },
            { id: 'curriculum' as const, label: 'Curriculum', icon: BookOpenCheck, badge: 0, badgeTone: '' },
            { id: 'resources' as const, label: 'Resources', icon: FolderOpen, badge: 0, badgeTone: '' },
            { id: 'exams' as const, label: 'Exams', icon: FileCheck2, badge: 0, badgeTone: '' },
          ],
        },
        {
          heading: 'Classroom',
          accent: 'text-[#0F8B6D]',
          items: [
            {
              id: 'virtual' as const,
              label: 'Online Class',
              icon: Video,
              badge: virtualClassroomLive ? 1 : 0,
              badgeTone: 'bg-emerald-600 text-white',
            },
            {
              id: 'heatmap' as const,
              label: 'Live Progress',
              icon: LayoutGrid,
              badge: totalSilentHands,
              badgeTone: 'bg-[#E04E32] text-white',
            },
            { id: 'lab' as const, label: 'Computer Lab', icon: Laptop, badge: 0, badgeTone: '' },
          ],
        },
        {
          heading: 'Students',
          accent: 'text-[#D98A16]',
          items: [
            { id: 'students' as const, label: 'Students', icon: Users, badge: 0, badgeTone: '' },
            { id: 'awards' as const, label: 'Awards & Certs', icon: Award, badge: 0, badgeTone: '' },
          ],
        },
        {
          heading: 'Admin',
          accent: 'text-[#1E3A8A]',
          items: [
            { id: 'kpis-action' as const, label: 'KPIs & Action Plan', icon: Target, badge: 0, badgeTone: '' },
            { id: 'slt' as const, label: 'School Reports', icon: BarChart3, badge: 0, badgeTone: '' },
            {
              id: 'controls' as const,
              label: 'Control Panel',
              icon: SlidersHorizontal,
              badge: activeForcedLessonsCount,
              badgeTone: 'bg-[#2554D4] text-white',
            },
          ],
        },
      ]
        .map((group) => ({
          ...group,
          items: group.items.filter((item) => allowedTabsForRole.has(item.id)),
        }))
        .filter((group) => group.items.length > 0),
    [totalSilentHands, activeForcedLessonsCount, virtualClassroomLive, allowedTabsForRole]
  );

  const currentTabMeta = TAB_META[activeTab];

  const renderSidebarContent = (compact = false) => (
    <div className="flex h-full flex-col bg-white">
      <div className="grid grid-cols-4 h-[3px] w-full shrink-0" aria-hidden="true">
        <span className="bg-[#2554D4]" />
        <span className="bg-[#E04E32]" />
        <span className="bg-[#0F8B6D]" />
        <span className="bg-[#D98A16]" />
      </div>
      {/* Brand Header */}
      <div className={`shrink-0 border-b border-slate-200 ${compact ? 'px-2 py-2' : 'px-3 py-1.5'}`}>
        <div className={`flex items-center gap-2 ${compact ? 'justify-center' : 'justify-between'}`}>
          {!compact && <SchoolBrandMark compact showTagline={false} subtitle="" />}
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            className="hidden lg:inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-[#F8FAFC] text-slate-600 hover:bg-slate-100 hover:text-[#111827]"
            title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {compact ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
          {!compact && (
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {!compact && (
          <p className="mt-0.5 text-[10px] font-semibold tracking-tight text-[#475467] whitespace-nowrap truncate">
            {SCHOOL_INFO.schoolName}
          </p>
        )}
      </div>

      {/* Educator Identity Card */}
      {!compact ? (
        <div className="shrink-0 border-b border-slate-100 bg-[#F7F6F2]/70 px-3 py-1.5">
          <button
            type="button"
            onClick={() => {
              setActiveTab('profile');
              setMobileNavOpen(false);
            }}
            className={`flex w-full items-center gap-2 rounded-xl border p-1 text-left transition-all min-w-0 ${
              activeTab === 'profile'
                ? 'border-[#2554D4] bg-blue-50/70'
                : 'border-slate-200/80 bg-white hover:border-[#2554D4]/40'
            }`}
            title="Open Teacher Profile"
          >
            <ProfileAvatar
              name={activeTeacherName}
              avatarDataUrl={teacherProfile.avatarDataUrl}
              avatarPresetId={teacherProfile.avatarPresetId}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <EducatorAttribution
                compact
                teacherName={activeTeacherName}
                roleTitle={
                  role === 'super_admin'
                    ? 'Super Admin · KS2 Computing'
                    : role === 'admin'
                      ? 'Co-Admin · KS2 Computing'
                      : role === 'teacher'
                        ? 'KS2 Computing Teacher'
                        : SCHOOL_INFO.teacherRole
                }
              />
            </div>
          </button>
          <div className="mt-1 flex items-center justify-between px-1 font-mono text-[10px] font-bold text-slate-500">
            <span>{activePupilCount} pupils</span>
            <span>·</span>
            <span>{activeUnitCount} units</span>
            <span>·</span>
            <span>{db.lessons.length} lessons</span>
          </div>
        </div>
      ) : (
        <div className="shrink-0 border-b border-slate-100 bg-[#F7F6F2]/70 py-2 flex justify-center">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            title={activeTeacherName}
            className="rounded-xl p-0.5 hover:bg-blue-50"
          >
            <ProfileAvatar
              name={activeTeacherName}
              avatarDataUrl={teacherProfile.avatarDataUrl}
              avatarPresetId={teacherProfile.avatarPresetId}
              size="sm"
            />
          </button>
        </div>
      )}

      {/* Grouped Navigation Sections */}
      <nav
        aria-label="Teacher Command Centre navigation"
        className={`min-h-0 flex-1 overflow-y-auto ${compact ? 'px-1.5 py-2 space-y-2' : 'px-2.5 py-1.5 space-y-1.5'}`}
      >
        {navGroups.map((group) => (
          <div key={group.heading} className="space-y-0.5">
            {!compact && (
              <div className={`px-2 text-[9px] font-black uppercase tracking-[0.12em] ${group.accent}`}>
                {group.heading}
              </div>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  aria-label={item.label}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`relative flex w-full items-center rounded-lg text-left text-xs font-bold transition-all min-w-0 ${
                    compact ? 'justify-center px-1.5 py-2' : 'justify-between gap-2 px-2 py-1'
                  } ${
                    active
                      ? 'bg-[#2554D4] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-[#111827]'
                  }`}
                >
                  <span className={`flex items-center min-w-0 ${compact ? '' : 'gap-2'}`}>
                    <Icon className={`${compact ? 'h-4 w-4' : 'h-3.5 w-3.5'} shrink-0 ${active ? 'text-white' : 'text-slate-500'}`} />
                    {!compact && <span className="truncate">{item.label}</span>}
                  </span>
                  {item.badge > 0 && (
                    <span
                      className={`inline-flex h-4 min-w-[18px] shrink-0 items-center justify-center rounded-full px-1 font-mono text-[10px] font-extrabold ${
                        compact ? 'absolute -top-0.5 -right-0.5 scale-90' : ''
                      } ${
                        active ? 'bg-white text-[#2554D4]' : item.badgeTone
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Quick Tools Footer */}
      {!compact ? (
        <div className="shrink-0 border-t border-slate-200 bg-[#F7F6F2]/70 p-2 space-y-1">
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              disabled={quickSyncBusy}
              onClick={async () => {
                setQuickSyncBusy(true);
                try {
                  const res = await dataService.synchroniseWebsiteNow(activeTeacherName);
                  flashQuickToast(res.message);
                } finally {
                  setQuickSyncBusy(false);
                }
              }}
              className="flex items-center justify-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-2 py-1 text-[10.5px] font-extrabold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60"
              title="Synchronise Website Now"
            >
              <RefreshCw className={`h-3 w-3 shrink-0 ${quickSyncBusy ? 'animate-spin' : ''}`} />
              <span className="truncate">{quickSyncBusy ? 'Syncing…' : 'Sync'}</span>
            </button>
            <button
              type="button"
              disabled={quickBackupBusy}
              onClick={async () => {
                setQuickBackupBusy(true);
                try {
                  const res = await backupWholeWebsiteToGoogleDrive(activeTeacherName, 'school');
                  flashQuickToast(res.message);
                } finally {
                  setQuickBackupBusy(false);
                }
              }}
              className="flex items-center justify-center gap-1 rounded-xl border border-[#2554D4]/30 bg-blue-50 px-2 py-1 text-[10.5px] font-extrabold text-[#1E3A8A] hover:bg-blue-100 disabled:opacity-60"
              title="Backup Whole Website to Google Drive"
            >
              <CloudUpload className="h-3 w-3 shrink-0 text-[#2554D4]" />
              <span className="truncate">{quickBackupBusy ? 'Saving…' : 'Backup'}</span>
            </button>
          </div>

          <div className={`grid gap-1 ${isAdmin ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <button
              type="button"
              onClick={() => {
                closeAllModals();
                setShowBrandStudio(true);
              }}
              className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-50"
              title="House Style & Brand"
            >
              <Palette className="h-3.5 w-3.5 text-[#0F8B6D]" />
              <span className="truncate">Style</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (allowedTabsForRole.has('profile')) {
                  setActiveTab('profile');
                }
                closeAllModals();
              }}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border px-2 py-1 text-[10px] font-bold ${
                activeTab === 'profile'
                  ? 'border-[#2554D4] bg-[#2554D4] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
              title="My Profile"
            >
              <UserCircle2 className="h-3.5 w-3.5" />
              <span className="truncate">Profile</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={openSettingsModal}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-50"
                title="Settings, Calendar & PINs"
              >
                <Settings className="h-3.5 w-3.5 text-slate-600" />
                <span className="truncate">Settings</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="shrink-0 border-t border-slate-200 bg-[#F7F6F2]/70 p-1.5 flex flex-col items-center gap-1.5">
          {isAdmin && (
            <button
              type="button"
              onClick={openSettingsModal}
              title="Settings, Calendar & PINs"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen atelier-canvas flex text-[#111827] overflow-x-hidden">
      {/* Desktop Collapsible Left Sidebar (Studio Mode Only, Hidden in Projector Mode & Print) */}
      {!projectorMode && !isClassicLayout && (
        <aside
          className={`hidden lg:block shrink-0 border-r border-slate-200/90 bg-white sticky top-0 h-screen transition-[width] duration-200 no-print ${
            sidebarCollapsed ? 'w-[68px]' : 'w-64'
          }`}
        >
          {renderSidebarContent(sidebarCollapsed)}
        </aside>
      )}

      {/* Mobile/Tablet Slide-Over Sidebar Drawer */}
      {!projectorMode && !isClassicLayout && mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-slate-900/50 backdrop-blur-xs no-print"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="h-full w-72 max-w-[85vw] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Right Main Column: Clean Top Utility Bar + Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md no-print">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-6 py-2.5">
            {/* Left: Mobile Menu + Current Workspace Breadcrumb */}
            <div className="flex items-center gap-2.5 min-w-0">
              {!projectorMode && !isClassicLayout && (
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  className="lg:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                  aria-label="Open teacher navigation"
                >
                  <Menu className="h-4 w-4" />
                </button>
              )}
              {!projectorMode && isClassicLayout && (
                <div className="hidden sm:block shrink-0">
                  <SchoolBrandMark compact showTagline={false} subtitle="" />
                </div>
              )}

              {projectorMode ? (
                <div className="flex items-center gap-2.5 min-w-0">
                  <SchoolBrandMark compact showTagline={false} subtitle={SCHOOL_INFO.shortSchoolName} />
                  <span className="hidden sm:inline rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1 text-xs font-extrabold text-[#2554D4]">
                    Projector Mode
                  </span>
                </div>
              ) : (
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#2554D4]">
                    <span>{currentTabMeta.group}</span>
                    {!isAdmin && (
                      <span className="rounded bg-amber-100 border border-amber-300 px-1.5 py-0.2 text-amber-900">
                        {role === 'cover'
                          ? 'Cover Teacher Mode'
                          : role === 'slt'
                            ? 'SLT Observer (Read-Only)'
                            : 'Class Teacher'}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.2 font-mono text-[9.5px] ${
                        cloudSync.connected
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      {cloudSync.connected ? '● Cloud Synced' : '● Local Offline Safe'}
                    </span>
                  </div>
                  <h1 className="font-display text-sm sm:text-base font-black text-[#111827] truncate leading-tight">
                    {currentTabMeta.title}
                  </h1>
                </div>
              )}
            </div>

            {/* Right: Streamlined Classroom Utility Strip */}
            <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5">
              {!projectorMode && (
                <>
                  {/* ⌘K Spotlight Command Palette Trigger */}
                  <button
                    type="button"
                    onClick={() => {
                      closeAllModals();
                      setShowCommandPalette(true);
                    }}
                    className="studio-btn-secondary h-9 px-2.5 text-xs whitespace-nowrap"
                    title="Open Command Palette (⌘K / Ctrl+K)"
                    aria-label="Open Teacher Command Palette"
                  >
                    <Search className="h-3.5 w-3.5 shrink-0 text-[#2554D4]" />
                    <span className="hidden 2xl:inline">Quick Jump</span>
                    <kbd className="hidden 2xl:inline rounded bg-slate-100 border border-slate-200 px-1 py-0.5 font-mono text-[10px] text-slate-500">
                      ⌘K
                    </kbd>
                  </button>

                  {/* Staff Assistant & Autonomous Maintenance Agents Drawer Trigger */}
                  <button
                    type="button"
                    onClick={() => {
                      closeAllModals();
                      setShowAgentDrawer(true);
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#2554D4]/30 bg-blue-50 px-2.5 text-xs font-extrabold text-[#1E3A8A] hover:bg-blue-100 transition-colors whitespace-nowrap"
                    title="Open Staff Assistant & Maintenance Agents"
                    aria-label="Open Staff Assistant and Maintenance Agents"
                  >
                    <Bot className="h-3.5 w-3.5 shrink-0 text-[#2554D4]" />
                    <span className="hidden 2xl:inline">Assistant</span>
                  </button>

                  {/* Compact Quick Classroom Timer (Expanded presets on ultra-wide 2xl screens) */}
                  <div className="hidden 2xl:inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-[#F7F6F2] p-1">
                    <button
                      type="button"
                      onClick={() => {
                        closeAllModals();
                        setShowTimerModal(true);
                      }}
                      className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-[#111827] px-2.5 text-[11px] font-bold text-white hover:bg-[#2554D4] transition-colors whitespace-nowrap"
                      title="Open Classroom Focus Timer"
                    >
                      <Timer className="h-3.5 w-3.5" />
                      <span className="font-mono tabular-nums">
                        {classroomTimer.isRunning || classroomTimer.secondsLeft !== classroomTimer.totalSeconds
                          ? classroomTimer.formattedClock
                          : 'Timer'}
                      </span>
                    </button>
                    {LUXURY_TIMER_PRESETS.slice(0, 4).map((preset) => {
                      const isActive =
                        classroomTimer.activePreset.minutes === preset.minutes &&
                        classroomTimer.isRunning;
                      return (
                        <button
                          key={preset.minutes}
                          type="button"
                          onClick={() => {
                            classroomTimer.selectPreset(preset.minutes, true);
                            closeAllModals();
                            setShowTimerModal(true);
                          }}
                          title={`Start ${preset.title}`}
                          className={`h-7 rounded-lg px-2 font-mono text-[11px] font-semibold tabular-nums transition-colors whitespace-nowrap ${
                            isActive
                              ? 'bg-[#2554D4] text-white'
                              : 'text-[#475467] hover:bg-white hover:text-[#111827]'
                          }`}
                        >
                          {preset.minutes}m
                        </button>
                      );
                    })}
                  </div>

                  {/* Single Compact Timer Button (below 2xl) */}
                  <button
                    type="button"
                    onClick={() => {
                      closeAllModals();
                      setShowTimerModal(true);
                    }}
                    className="2xl:hidden studio-btn-secondary h-9 px-2.5 text-xs whitespace-nowrap"
                    title="Open Classroom Timer"
                  >
                    <Timer className="h-3.5 w-3.5 shrink-0 text-[#111827]" />
                    <span className="hidden sm:inline font-mono tabular-nums">
                      {classroomTimer.isRunning ? classroomTimer.formattedClock : 'Timer'}
                    </span>
                  </button>

                  {/* Quick Bird Trade Toggle */}
                  <button
                    type="button"
                    onClick={() =>
                      dataService.updateTeacherControls({ allowBirdTrading: !allowBirdTrading })
                    }
                    className={`inline-flex h-9 items-center gap-1.5 rounded-xl border-2 px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                      allowBirdTrading
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-950 hover:bg-emerald-100'
                        : 'border-rose-400 bg-rose-50 text-rose-950 hover:bg-rose-100'
                    }`}
                    title={
                      allowBirdTrading
                        ? 'Class Bird Trading is OPEN. Click to pause trading.'
                        : 'Class Bird Trading is PAUSED. Click to allow classmate trades.'
                    }
                    aria-label={allowBirdTrading ? 'Trades: Open' : 'Trades: Locked'}
                  >
                    {allowBirdTrading ? (
                      <Unlock className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-rose-700" />
                    )}
                    <span className="hidden 2xl:inline">
                      {allowBirdTrading ? 'Trades: Open' : 'Trades: Locked'}
                    </span>
                  </button>

                  {/* Notifications */}
                  <button
                    type="button"
                    onClick={() => {
                      closeAllModals();
                      setShowNotificationsModal(true);
                    }}
                    className="relative studio-btn-secondary h-9 px-2.5 text-xs whitespace-nowrap"
                    title="Notifications & Pupil Notices"
                    aria-label="Notifications & Pupil Notices"
                  >
                    <Bell className="h-3.5 w-3.5 shrink-0 text-[#2554D4]" />
                    <span className="hidden 2xl:inline">Notices</span>
                    {unreadTeacherNotifsCount > 0 && (
                      <span className="inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-[#E04E32] px-1 font-mono text-[10px] font-extrabold text-white">
                        {unreadTeacherNotifsCount}
                      </span>
                    )}
                  </button>

                  {/* Messages */}
                  <button
                    type="button"
                    onClick={() => {
                      closeAllModals();
                      setMessagesInitialStudentCode(null);
                      setShowMessagesModal(true);
                    }}
                    className="relative studio-btn-secondary h-9 px-2.5 text-xs whitespace-nowrap"
                    title="Private 1-to-1 Student Messages"
                    aria-label="Private 1-to-1 Student Messages"
                  >
                    <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[#2554D4]" />
                    <span className="hidden 2xl:inline">Messages</span>
                    {unreadStudentMessagesCount > 0 && (
                      <span className="inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-[#2554D4] px-1 font-mono text-[10px] font-extrabold text-white">
                        {unreadStudentMessagesCount}
                      </span>
                    )}
                  </button>
                </>
              )}

              {/* Live Timetable Countdown Timer (Hideable) */}
              <LiveLessonCountdownBar
                teacherId={activeTeacherId}
                compact
                onJumpToClass={() => setActiveTab('heatmap')}
              />

              {/* Visible Teacher Inactivity Auto-Lock Countdown */}
              <TeacherAutoLockBadge
                minutes={autoLockMinutes}
                onExpire={() =>
                  onExit(
                    `Teacher Command Centre auto-locked after ${autoLockMinutes} minutes of inactivity to protect pupil data.`
                  )
                }
              />

              {/* Projector Mode */}
              <button
                type="button"
                onClick={handleToggleProjector}
                className={`h-9 px-2.5 text-xs whitespace-nowrap ${
                  projectorMode ? 'studio-btn-primary' : 'studio-btn-secondary'
                }`}
                title={projectorMode ? 'Exit Projector Mode' : 'Open Projector Mode'}
              >
                {projectorMode ? (
                  <EyeOff className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <Monitor className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="hidden sm:inline">
                  {projectorMode ? 'Exit Projector' : 'Projector'}
                </span>
              </button>

              {/* 1-Click Teacher Layout Undo Toggle */}
              {!projectorMode && (
                <button
                  type="button"
                  onClick={toggleTeacherLayoutMode}
                  className="studio-btn-secondary h-9 px-2.5 text-xs whitespace-nowrap"
                  title={
                    isClassicLayout
                      ? 'Switch back to Modern Studio Sidebar layout'
                      : 'Undo to Classic tabbed Teacher layout'
                  }
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0 text-[#2554D4]" />
                  <span className="hidden xl:inline">
                    {isClassicLayout ? 'Studio View' : 'Classic View'}
                  </span>
                </button>
              )}

              {/* Quick-Actions Rail Toggle (Desktop toggle in Studio mode, Drawer on smaller screens or Classic mode) */}
              {!projectorMode && (
                <>
                  {!isClassicLayout && (
                    <button
                      type="button"
                      onClick={toggleQuickRailDesktop}
                      className={`hidden xl:inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                        quickRailOpen
                          ? 'border-[#2554D4]/40 bg-blue-50 text-[#1E3A8A]'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                      title={quickRailOpen ? 'Hide Quick-Actions Rail' : 'Show Quick-Actions Rail'}
                      aria-label={quickRailOpen ? 'Hide Quick-Actions Rail' : 'Show Quick-Actions Rail'}
                    >
                      {quickRailOpen ? (
                        <PanelRightClose className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <PanelRightOpen className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>Rail</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      closeAllModals();
                      setMobileRailOpen(true);
                    }}
                    className={`${isClassicLayout ? 'inline-flex' : 'inline-flex xl:hidden'} h-9 items-center gap-1.5 rounded-xl border border-[#2554D4]/30 bg-blue-50 px-2.5 text-xs font-extrabold text-[#1E3A8A] hover:bg-blue-100 whitespace-nowrap`}
                    title="Open Live Classroom & Home Controls"
                  >
                    <PanelRightOpen className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden sm:inline">Live Rail</span>
                  </button>
                </>
              )}

              {/* Log Out */}
              <button
                type="button"
                onClick={() => onExit()}
                className="studio-btn-secondary h-9 px-2.5 text-xs whitespace-nowrap"
                title="Log Out"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Log Out</span>
              </button>
            </div>
          </div>

          {/* Classic Mode Horizontal Tab Bar (1-click reversible fallback) */}
          {!projectorMode && isClassicLayout && (
            <nav
              aria-label="Classic teacher navigation"
              className="border-t border-slate-200 bg-[#F8FAFC] px-3 sm:px-6 py-1.5 overflow-x-auto"
            >
              <div className="flex items-center gap-1 min-w-max">
                {navGroups.flatMap((g) => g.items).map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#2554D4] text-white'
                          : 'text-slate-700 hover:bg-white hover:text-[#111827]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{item.label}</span>
                      {item.badge > 0 && (
                        <span
                          className={`inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono text-[10px] font-extrabold ${
                            active ? 'bg-white text-[#2554D4]' : item.badgeTone
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={openSettingsModal}
                    className="ml-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    Settings
                  </button>
                )}
              </div>
            </nav>
          )}
        </header>

        {/* Main Workspace + Projector Wrapped in Recoverable ErrorBoundary */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-5 sm:px-6 min-w-0">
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
              setActiveTab('planning');
            }}
          >
            <Suspense
              fallback={
                <TopicPlaceholderScene
                  yearGroup="Year 6"
                  variant="placeholder"
                  badge="Teacher Command Centre"
                  title="Loading Workspace Module…"
                  subtitle="Preparing your class analytics, curriculum planner, and teaching resources."
                />
              }
            >
            <StageReveal stageKey={activeTab}>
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
                  onJumpToClass={() => setActiveTab('heatmap')}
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
              {activeTab === 'virtual' && <VirtualClassroomTab />}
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
                  onOpenStudentProfile={openStudentProfile}
                  onOpenPupilCodesModal={() => {
                    closeAllModals();
                    setShowPupilAccessModal(true);
                  }}
                  onPreviewPupil={onPreviewPupil}
                />
              )}
              {activeTab === 'controls' && (
                <TeacherControlsAndLogsTab
                  actorName={activeTeacherName}
                  isAdmin={isAdmin}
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
                />
              )}
              {activeTab === 'slt' && <SltReportsTab />}
              {activeTab === 'profile' && <TeacherProfileTab />}
            </StageReveal>
            </Suspense>
          </ErrorBoundary>

          <footer className="mt-8 border-t border-slate-200/80 pt-3 text-center text-[11px] font-semibold text-slate-500 no-print">
            {IP_COPYRIGHT.printFooter}
          </footer>
        </main>
      </div>

      {/* Desktop Right Quick-Actions Utility Rail (Studio Mode Only, Collapsible) */}
      {!projectorMode && !isClassicLayout && quickRailOpen && (
        <aside className="hidden xl:block w-72 shrink-0 border-l border-slate-200/90 bg-white sticky top-0 h-screen no-print">
          <TeacherQuickActionsRail
            onOpenStudentProfile={openStudentProfile}
            onFlashToast={flashQuickToast}
          />
        </aside>
      )}

      {/* Slide-Over Quick-Actions Rail Drawer (Smaller Viewports or Classic Mode) */}
      {!projectorMode && mobileRailOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs no-print"
          onClick={() => setMobileRailOpen(false)}
        >
          <aside
            className="h-full w-80 max-w-[90vw] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <TeacherQuickActionsRail
              isDrawer
              onCloseMobile={() => setMobileRailOpen(false)}
              onOpenStudentProfile={(code, lessonId) => {
                setMobileRailOpen(false);
                openStudentProfile(code, lessonId);
              }}
              onFlashToast={flashQuickToast}
            />
          </aside>
        </div>
      )}

      {/* Teacher Settings, Cloud Sync & Backup Modal */}
      <TeacherSettingsModal open={showSettings} onClose={() => setShowSettings(false)} />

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
            onClick={(e) => e.stopPropagation()}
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
      />

      {/* Comprehensive Teacher View of Student Profile (Tracking, Silent Hand Support, Messaging & Reports) */}
      {Boolean(pupilProfileTarget) && (
        <Suspense fallback={null}>
          <TeacherPupilProfileModal
            open={Boolean(pupilProfileTarget)}
            studentCode={pupilProfileTarget?.studentCode ?? null}
            focusLessonId={pupilProfileTarget?.focusLessonId ?? null}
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
    </div>
  );
}
