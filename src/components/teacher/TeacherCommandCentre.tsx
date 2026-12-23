import {
  Award,
  BarChart3,
  Bell,
  BookOpenCheck,
  Bot,
  CalendarClock,
  CalendarDays,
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
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Target,
  Timer,
  Unlock,
  UserCircle2,
  Users,
  Video,
  X,
} from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { useScrollToTop } from '../../hooks/useScrollToTop';
import { dataService, useAfLDatabase, useCloudSyncStatus } from '../../services/dataService';
import {
  useUnreadTeacherInboxCount,
  useUnreadTeacherNoticesCount,
} from '../../services/domain';
import { isAdminRole, type StaffAccount, type Student, type TeacherRole } from '../../types/afl';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { ErrorBoundary } from '../shared/ErrorBoundary';
import { StageReveal } from '../shared/MotionPrimitives';
import { ProfileAvatar } from '../shared/ProfileAvatar';
import {
  EducatorAttribution,
  SCHOOL_INFO,
  SchoolBrandMark,
} from '../shared/SchoolBrandMark';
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
const AnalyticsRosterTab = lazy(() =>
  import('./AnalyticsRosterTab').then((m) => ({ default: m.AnalyticsRosterTab }))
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
const TeacherAdminHubTab = lazy(() =>
  import('./TeacherAdminHubTab').then((m) => ({ default: m.TeacherAdminHubTab }))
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
  | 'resources'
  | 'exams'
  | 'virtual'
  | 'heatmap'
  | 'lab'
  | 'admin'
  | 'controls'
  | 'awards'
  | 'curriculum'
  | 'analytics'
  | 'kpis-action'
  | 'slt'
  | 'profile';

interface TeacherCommandCentreProps {
  role?: TeacherRole;
  staffAccount?: StaffAccount;
  onExit: (reason?: string) => void;
  onPreviewPupil?: (student: Student) => void;
}

const TAB_META: Record<TeacherTab, { group: string; title: string; subtitle: string }> = {
  planning: {
    group: 'Teach & Plan',
    title: 'Short Term Planning',
    subtitle: 'Manage terms, weeks, and differentiated lesson pacing',
  },
  timetable: {
    group: 'Teach & Plan',
    title: 'Timetable & Live Bell',
    subtitle: 'Weekly Sun–Thu schedule, Normal & Ramadan timings, and live countdown timer',
  },
  resources: {
    group: 'Teach & Plan',
    title: 'Resources Library',
    subtitle: 'Slides, Staff Answer Keys, extra links, worksheets, and classroom packs',
  },
  exams: {
    group: 'Teach & Plan',
    title: 'Practical & Theoretical Exams',
    subtitle: 'Generate standalone exams, mark schemes, rubrics, and save to Google Drive',
  },
  curriculum: {
    group: 'Teach & Plan',
    title: 'Curriculum & Units',
    subtitle: 'Years 3–6 units, objectives, progression spine, and Computing vocabulary',
  },
  virtual: {
    group: 'Live Classroom',
    title: 'Virtual Classroom (Online Hub)',
    subtitle: 'Teach online, broadcast live instructions, and push simulators or assessments',
  },
  heatmap: {
    group: 'Live Classroom',
    title: 'Live AfL Heatmap',
    subtitle: 'Monitor confidence ratings, Silent Hands, and checks in real time',
  },
  lab: {
    group: 'Live Classroom',
    title: '25-PC Computing Lab',
    subtitle: 'Lab seating overview, timers, and quick room tools',
  },
  controls: {
    group: 'Live Classroom',
    title: 'Staff, Governance & Controls',
    subtitle: 'Manage teachers, Co-Admins, Ramadan mode, calendar, Drive sync & safeguarding',
  },
  admin: {
    group: 'Pupils & Awards',
    title: 'Admin & Star Awards',
    subtitle: 'Award class stars, manage points, and oversee pupil progress',
  },
  awards: {
    group: 'Pupils & Awards',
    title: 'Awards & Certificates',
    subtitle: 'Create and print House-Style commendations and certificates',
  },
  analytics: {
    group: 'Pupils & Awards',
    title: 'Class Roster & Analytics',
    subtitle: 'Manage classes, pupil accounts, and progression analytics',
  },
  'kpis-action': {
    group: 'Pupils & Awards',
    title: 'KPIs & Action Plan',
    subtitle: 'Unit/Term/Year progress analytics, printable KPIs & Develop-Execute-Evaluate plans',
  },
  slt: {
    group: 'Pupils & Awards',
    title: 'SLT Leadership Reports',
    subtitle: 'Whole-school attainment summaries and printable term reports',
  },
  profile: {
    group: 'Account',
    title: 'Teacher & Pupil Profiles',
    subtitle: 'Update your educator profile and preview pupil profiles',
  },
};

export function TeacherCommandCentre({
  role = 'super_admin',
  staffAccount,
  onExit,
  onPreviewPupil,
}: TeacherCommandCentreProps) {
  const db = useAfLDatabase();
  const cloudSync = useCloudSyncStatus();
  const isAdmin = isAdminRole(role);
  const [activeTab, setActiveTab] = useState<TeacherTab>(() =>
    role === 'slt' ? 'slt' : role === 'cover' ? 'virtual' : 'planning'
  );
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

  const closeAllModals = useCallback(() => {
    setMobileNavOpen(false);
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

  const allowedTabsForRole = useMemo<Set<TeacherTab>>(() => {
    if (role === 'cover') {
      return new Set<TeacherTab>(['virtual', 'timetable', 'heatmap', 'lab', 'resources', 'planning']);
    }
    if (role === 'slt') {
      return new Set<TeacherTab>(['slt', 'kpis-action', 'analytics', 'curriculum', 'resources']);
    }
    return new Set<TeacherTab>([
      'planning',
      'timetable',
      'resources',
      'exams',
      'curriculum',
      'virtual',
      'heatmap',
      'lab',
      'controls',
      'admin',
      'awards',
      'analytics',
      'kpis-action',
      'slt',
      'profile',
    ]);
  }, [role]);

  const navGroups = useMemo(
    () =>
      [
        {
          heading: 'Teach & Plan',
          accent: 'text-[#2554D4]',
          items: [
            { id: 'planning' as const, label: 'Planning', icon: CalendarDays, badge: 0, badgeTone: '' },
            { id: 'timetable' as const, label: 'Timetable & Bell', icon: CalendarClock, badge: 0, badgeTone: '' },
            { id: 'resources' as const, label: 'Resources', icon: FolderOpen, badge: 0, badgeTone: '' },
            { id: 'exams' as const, label: 'Exam Builder', icon: FileCheck2, badge: 0, badgeTone: '' },
            { id: 'curriculum' as const, label: 'Curriculum', icon: BookOpenCheck, badge: 0, badgeTone: '' },
          ],
        },
        {
          heading: 'Live Classroom',
          accent: 'text-[#0F8B6D]',
          items: [
            {
              id: 'virtual' as const,
              label: 'Virtual Classroom',
              icon: Video,
              badge: virtualClassroomLive ? 1 : 0,
              badgeTone: 'bg-emerald-600 text-white',
            },
            {
              id: 'heatmap' as const,
              label: 'Live Heatmap',
              icon: LayoutGrid,
              badge: totalSilentHands,
              badgeTone: 'bg-[#E04E32] text-white',
            },
            { id: 'lab' as const, label: '25-PC Lab', icon: Laptop, badge: 0, badgeTone: '' },
            {
              id: 'controls' as const,
              label: 'Controls & Log',
              icon: SlidersHorizontal,
              badge: activeForcedLessonsCount,
              badgeTone: 'bg-[#2554D4] text-white',
            },
          ],
        },
        {
          heading: 'Pupils & Awards',
          accent: 'text-[#D98A16]',
          items: [
            { id: 'admin' as const, label: 'Admin & Stars', icon: Sparkles, badge: 0, badgeTone: '' },
            { id: 'awards' as const, label: 'Awards & Certs', icon: Award, badge: 0, badgeTone: '' },
            { id: 'analytics' as const, label: 'Class Roster', icon: Users, badge: 0, badgeTone: '' },
            { id: 'kpis-action' as const, label: 'KPIs & Action Plan', icon: Target, badge: 0, badgeTone: '' },
            { id: 'slt' as const, label: 'SLT Reports', icon: BarChart3, badge: 0, badgeTone: '' },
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

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-white">
      <div className="grid grid-cols-4 h-[3px] w-full shrink-0" aria-hidden="true">
        <span className="bg-[#2554D4]" />
        <span className="bg-[#E04E32]" />
        <span className="bg-[#0F8B6D]" />
        <span className="bg-[#D98A16]" />
      </div>
      {/* Brand Header (Single clean school label, no clipped duplicate text) */}
      <div className="shrink-0 border-b border-slate-200 px-3 py-1.5">
        <div className="flex items-center justify-between gap-2">
          <SchoolBrandMark compact showTagline={false} subtitle="" />
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden rounded-lg p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-0.5 text-[10px] font-semibold tracking-tight text-[#475467] whitespace-nowrap truncate">
          {SCHOOL_INFO.schoolName}
        </p>
      </div>

      {/* Educator Identity Card */}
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

      {/* Grouped Navigation Sections (Compacted so SLT Reports fits cleanly above 712px fold with zero scrollbar) */}
      <nav aria-label="Teacher Command Centre navigation" className="min-h-0 flex-1 overflow-y-auto px-2.5 py-1.5 space-y-1.5">
        {navGroups.map((group) => (
          <div key={group.heading} className="space-y-0.5">
            <div className={`px-2 text-[9px] font-black uppercase tracking-[0.12em] ${group.accent}`}>
              {group.heading}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-xs font-bold transition-all min-w-0 ${
                    active
                      ? 'bg-[#2554D4] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-[#111827]'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-white' : 'text-slate-500'}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge > 0 && (
                    <span
                      className={`inline-flex h-4 min-w-[18px] shrink-0 items-center justify-center rounded-full px-1 font-mono text-[10px] font-extrabold ${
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
      <div className="shrink-0 border-t border-slate-200 bg-[#F7F6F2]/70 p-2 space-y-1">
        <button
          type="button"
          onClick={() => {
            closeAllModals();
            setShowPupilAccessModal(true);
          }}
          className="flex w-full items-center gap-2 rounded-xl border-2 border-[#2554D4]/30 bg-blue-50 px-2.5 py-1.5 text-xs font-extrabold text-[#1E3A8A] hover:bg-blue-100 transition-colors"
        >
          <Users className="h-3.5 w-3.5 shrink-0 text-[#2554D4]" />
          <span className="truncate">Pupil Codes &amp; Print</span>
        </button>

        <div className={`grid gap-1 ${isAdmin ? 'grid-cols-3' : 'grid-cols-2'}`}>
          <button
            type="button"
            onClick={() => {
              closeAllModals();
              setShowBrandStudio(true);
            }}
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-50"
            title="Brand Studio"
          >
            <Palette className="h-3.5 w-3.5 text-[#0F8B6D]" />
            <span className="truncate">Brand</span>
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
              title="Settings, Cloud Sync & Backup"
            >
              <Settings className="h-3.5 w-3.5 text-slate-600" />
              <span className="truncate">Settings</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen atelier-canvas flex text-[#111827]">
      {/* Desktop Organised Grouped Sidebar (Hidden in Projector Mode & Print) */}
      {!projectorMode && (
        <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200/90 bg-white sticky top-0 h-screen no-print">
          {renderSidebarContent()}
        </aside>
      )}

      {/* Mobile/Tablet Slide-Over Sidebar Drawer */}
      {!projectorMode && mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-slate-900/50 backdrop-blur-xs no-print"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="h-full w-72 max-w-[85vw] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Right Main Column: Clean Top Utility Bar + Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md no-print">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-6 py-2.5">
            {/* Left: Mobile Menu + Current Workspace Breadcrumb */}
            <div className="flex items-center gap-2.5 min-w-0">
              {!projectorMode && (
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  className="lg:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                  aria-label="Open teacher navigation"
                >
                  <Menu className="h-4 w-4" />
                </button>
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
        </header>

        {/* Main Workspace + Projector Wrapped in Recoverable ErrorBoundary */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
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
                <div className="studio-card p-8 text-center text-sm font-semibold text-slate-500">
                  Loading workspace module…
                </div>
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
              {activeTab === 'admin' && <TeacherAdminHubTab />}
              {activeTab === 'controls' && (
                <TeacherControlsAndLogsTab actorName={activeTeacherName} isAdmin={isAdmin} />
              )}
              {activeTab === 'awards' && <AwardsCertificatesTab />}
              {activeTab === 'curriculum' && <CurriculumTab />}
              {activeTab === 'analytics' && (
                <AnalyticsRosterTab onOpenStudentProfile={openStudentProfile} />
              )}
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
        </main>
      </div>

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
