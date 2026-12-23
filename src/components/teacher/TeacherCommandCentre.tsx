import {
  Award,
  BarChart3,
  Bell,
  BookOpenCheck,
  CalendarDays,
  Clock,
  Cloud,
  CloudOff,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  Laptop,
  LayoutGrid,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Monitor,
  Palette,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Unlock,
  Upload,
  UserCircle2,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  type ChangeEvent,
  type FormEvent,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { dataService, useAfLDatabase, useCloudSyncStatus } from '../../services/dataService';
import type { Student, TeacherRole } from '../../types/afl';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { ErrorBoundary } from '../shared/ErrorBoundary';
import { StageReveal } from '../shared/MotionPrimitives';
import { ProfileAvatar } from '../shared/ProfileAvatar';
import {
  EducatorAttribution,
  SCHOOL_INFO,
  SchoolBrandMark,
} from '../shared/SchoolBrandMark';
import {
  LUXURY_TIMER_PRESETS,
  LuxuryClassroomTimerPanel,
  LuxuryTimerFullscreenModal,
  useClassroomTimer,
} from './LuxuryClassroomTimer';
import type { ResourcesLibraryFilterPreset } from './ResourcesLibraryTab';
import {
  TeacherMessagesModal,
  TeacherNotificationsModal,
} from './TeacherInboxAndNotifications';
import type { PlanningJumpTarget } from './TeacherPlanningTab';

const BrandStudioModal = lazy(() =>
  import('../shared/BrandStudioModal').then((m) => ({ default: m.BrandStudioModal }))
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
const HeatmapTab = lazy(() =>
  import('./HeatmapTab').then((m) => ({ default: m.HeatmapTab }))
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
const VirtualClassroomTab = lazy(() =>
  import('./VirtualClassroomTab').then((m) => ({ default: m.VirtualClassroomTab }))
);

type TeacherTab =
  | 'planning'
  | 'resources'
  | 'virtual'
  | 'heatmap'
  | 'lab'
  | 'admin'
  | 'controls'
  | 'awards'
  | 'curriculum'
  | 'analytics'
  | 'slt'
  | 'profile';

interface TeacherCommandCentreProps {
  role?: TeacherRole;
  onExit: (reason?: string) => void;
  onPreviewPupil?: (student: Student) => void;
}

const TAB_META: Record<TeacherTab, { group: string; title: string; subtitle: string }> = {
  planning: {
    group: 'Teach & Plan',
    title: 'Short Term Planning',
    subtitle: 'Manage terms, weeks, and live pupil lesson release',
  },
  resources: {
    group: 'Teach & Plan',
    title: 'Resources Library',
    subtitle: 'Slides, teaching guides, worksheets, and classroom packs',
  },
  curriculum: {
    group: 'Teach & Plan',
    title: 'Curriculum & Units',
    subtitle: 'Years 3–6 units, objectives, and Computing vocabulary',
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
    title: 'Controls & Activity Log',
    subtitle: 'Control pupil permissions, force focus lessons, and audit activity',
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

function TeacherAutoLockCountdown({
  minutes,
  onExpire,
}: {
  minutes: 5 | 10 | 15;
  onExpire: () => void;
}) {
  const limitSeconds = minutes * 60;
  const [secondsLeft, setSecondsLeft] = useState(limitSeconds);
  const lastActivityRef = useRef<number>(Date.now());
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    lastActivityRef.current = Date.now();
    setSecondsLeft(limitSeconds);

    const resetTimer = () => {
      lastActivityRef.current = Date.now();
      setSecondsLeft(limitSeconds);
    };

    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'scroll',
      'touchstart',
    ];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));

    const interval = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      const remaining = Math.max(0, limitSeconds - elapsed);
      setSecondsLeft(remaining);
      if (remaining === 0) {
        onExpireRef.current();
      }
    }, 1000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
      window.clearInterval(interval);
    };
  }, [limitSeconds]);

  const formatted = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(
    secondsLeft % 60
  ).padStart(2, '0')}`;

  return (
    <span
      className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 font-mono text-[11px] font-bold tabular-nums whitespace-nowrap ${
        secondsLeft <= 60
          ? 'border-rose-300 bg-rose-50 text-rose-700'
          : 'border-slate-200 bg-[#F7F6F2] text-slate-600'
      }`}
      title={`Teacher session auto-locks after ${minutes} minutes of inactivity (configurable in Settings)`}
    >
      <Clock className="h-3.5 w-3.5 shrink-0" />
      <span className="hidden xl:inline">Lock</span>
      <span>{formatted}</span>
    </span>
  );
}

export function TeacherCommandCentre({
  role = 'admin',
  onExit,
  onPreviewPupil,
}: TeacherCommandCentreProps) {
  const db = useAfLDatabase();
  const cloudSync = useCloudSyncStatus();
  const [activeTab, setActiveTab] = useState<TeacherTab>(() =>
    role === 'slt' ? 'slt' : role === 'cover' ? 'virtual' : 'planning'
  );
  const [rolloverMsg, setRolloverMsg] = useState<string | null>(null);
  const [coverPinDraft, setCoverPinDraft] = useState(db.settings.schedule.coverPin || '2468');
  const [sltPinDraft, setSltPinDraft] = useState(db.settings.schedule.sltPin || '7890');
  const [rbacPinSaved, setRbacPinSaved] = useState(false);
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

  const closeAllModals = useCallback(() => {
    setMobileNavOpen(false);
    setShowSettings(false);
    setShowPupilAccessModal(false);
    setShowTimerModal(false);
    setShowTimerFullscreen(false);
    setShowMessagesModal(false);
    setShowNotificationsModal(false);
    setShowBrandStudio(false);
    setPupilProfileTarget(null);
  }, []);

  const openStudentProfile = useCallback((studentCode: string, focusLessonId?: string) => {
    closeAllModals();
    setPupilProfileTarget({ studentCode, focusLessonId });
  }, [closeAllModals]);

  const anyModalOpen =
    mobileNavOpen ||
    showSettings ||
    showPupilAccessModal ||
    showTimerModal ||
    showTimerFullscreen ||
    showMessagesModal ||
    showNotificationsModal ||
    showBrandStudio ||
    Boolean(pupilProfileTarget);

  useEffect(() => {
    if (!anyModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeAllModals();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [anyModalOpen, closeAllModals]);

  const unreadStudentMessagesCount = useMemo(
    () =>
      (db.settings.schedule.directMessages ?? []).filter(
        (m) => m.sender === 'student' && !m.readByTeacher
      ).length,
    [db.settings.schedule.directMessages]
  );

  const unreadTeacherNotifsCount = useMemo(
    () =>
      (db.settings.schedule.notifications ?? []).filter(
        (n) => n.audience === 'teacher' && !n.readByIds.includes('teacher')
      ).length,
    [db.settings.schedule.notifications]
  );

  const allowBirdTrading = dataService.getEffectiveControlsForClass().allowBirdTrading;
  const activeForcedLessonsCount =
    Object.keys(db.settings.schedule.forcedLessonsByClass ?? {}).length +
    Object.keys(db.settings.schedule.forcedLessonsByYear ?? {}).length;

  useLockBodyScroll(anyModalOpen || mobileNavOpen);

  // Settings modal states
  const [currentPinDraft, setCurrentPinDraft] = useState('');
  const [newPinDraft, setNewPinDraft] = useState('');
  const [showCurrentPin, setShowCurrentPin] = useState(false);
  const [showNewPin, setShowNewPin] = useState(false);
  const [pinSavedMsg, setPinSavedMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [rbacPinError, setRbacPinError] = useState<string | null>(null);
  const [confirmRollover, setConfirmRollover] = useState(false);
  const [rolloverConfirmText, setRolloverConfirmText] = useState('');
  const [cloudMsg, setCloudMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [resetDoneMsg, setResetDoneMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  const handleSavePin = (e: FormEvent) => {
    e.preventDefault();
    if (!dataService.authenticateTeacher(currentPinDraft)) {
      setPinSavedMsg({ ok: false, text: 'Current PIN does not match. Please try again.' });
      return;
    }
    const cleaned = newPinDraft.trim();
    if (!/^\d{4,6}$/.test(cleaned)) {
      setPinSavedMsg({ ok: false, text: 'New PIN must be 4 to 6 digits.' });
      return;
    }
    dataService.updateTeacherPin(cleaned);
    setCurrentPinDraft('');
    setNewPinDraft('');
    setShowCurrentPin(false);
    setShowNewPin(false);
    setPinSavedMsg({ ok: true, text: 'Teacher PIN updated securely.' });
    window.setTimeout(() => setPinSavedMsg(null), 3000);
  };

  const handleConnectCloud = async () => {
    setCloudBusy(true);
    setCloudMsg(null);
    const res = await dataService.connectGoogleCloudSync();
    setCloudBusy(false);
    setCloudMsg({ ok: res.ok, text: res.message });
  };

  const handleSyncToCloud = async () => {
    setCloudBusy(true);
    setCloudMsg(null);
    const res = await dataService.syncLocalSnapshotToCloud();
    setCloudBusy(false);
    setCloudMsg({ ok: res.ok, text: res.message });
  };

  const handleDisconnectCloud = async () => {
    setCloudBusy(true);
    await dataService.disconnectGoogleCloudSync();
    setCloudBusy(false);
    setCloudMsg({ ok: true, text: 'Signed out of Firebase Cloud Sync. Local-first cache remains active.' });
  };

  const handleExportBackup = () => {
    const json = dataService.exportFullBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `MyComputing_NIS_Backup_${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setBackupMsg({ ok: true, text: 'Full JSON school backup downloaded successfully.' });
  };

  const handleImportBackupFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const result = dataService.importFullBackupJson(content);
      setBackupMsg({ ok: result.ok, text: result.message });
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  const handleResetDemo = () => {
    if (resetConfirmText.trim().toUpperCase() !== 'RESET') return;
    handleExportBackup();
    dataService.resetDemoData();
    setCurrentPinDraft('');
    setNewPinDraft('');
    setConfirmReset(false);
    setResetConfirmText('');
    setResetDoneMsg(
      'Automatic JSON backup downloaded first. Restored all 24 Term 1, Term 2 & Term 3 units (144 lessons), the 4 preview year-group accounts, live 2026–2027 academic schedule, and cleared AfL records.'
    );
    window.setTimeout(() => setResetDoneMsg(null), 4500);
  };

  const openSettingsModal = () => {
    if (role !== 'admin') return;
    closeAllModals();
    setCurrentPinDraft('');
    setNewPinDraft('');
    setShowCurrentPin(false);
    setShowNewPin(false);
    setPinSavedMsg(null);
    setCoverPinDraft(db.settings.schedule.coverPin ?? '2468');
    setSltPinDraft(db.settings.schedule.sltPin ?? '7890');
    setRbacPinSaved(false);
    setRolloverMsg(null);
    setCloudMsg(null);
    setBackupMsg(null);
    setConfirmReset(false);
    setResetConfirmText('');
    setResetDoneMsg(null);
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

  const allowedTabsForRole = useMemo<Set<TeacherTab>>(() => {
    if (role === 'cover') {
      return new Set<TeacherTab>(['virtual', 'heatmap', 'lab', 'resources', 'planning']);
    }
    if (role === 'slt') {
      return new Set<TeacherTab>(['slt', 'analytics', 'curriculum', 'resources']);
    }
    return new Set<TeacherTab>([
      'planning',
      'resources',
      'curriculum',
      'virtual',
      'heatmap',
      'lab',
      'controls',
      'admin',
      'awards',
      'analytics',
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
            { id: 'resources' as const, label: 'Resources', icon: FolderOpen, badge: 0, badgeTone: '' },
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
            name={teacherProfile.displayName}
            avatarDataUrl={teacherProfile.avatarDataUrl}
            avatarPresetId={teacherProfile.avatarPresetId}
            size="sm"
          />
          <div className="min-w-0 flex-1">
            <EducatorAttribution
              compact
              teacherName={teacherProfile.displayName}
              roleTitle={SCHOOL_INFO.teacherRole}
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

        <div className={`grid gap-1 ${role === 'admin' ? 'grid-cols-3' : 'grid-cols-2'}`}>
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
          {role === 'admin' && (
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
                    {role !== 'admin' && (
                      <span className="rounded bg-amber-100 border border-amber-300 px-1.5 py-0.2 text-amber-900">
                        {role === 'cover' ? 'Cover Teacher Mode' : 'SLT Observer (Read-Only)'}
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
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
              {!projectorMode && (
                <>
                  {/* Compact Quick Classroom Timer */}
                  <div className="hidden xl:inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-[#F7F6F2] p-1">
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

                  {/* Mobile/Tablet Single Timer Button */}
                  <button
                    type="button"
                    onClick={() => {
                      closeAllModals();
                      setShowTimerModal(true);
                    }}
                    className="xl:hidden studio-btn-secondary h-9 px-2.5 text-xs whitespace-nowrap"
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
                  >
                    {allowBirdTrading ? (
                      <Unlock className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-rose-700" />
                    )}
                    <span className="hidden md:inline">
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
                  >
                    <Bell className="h-3.5 w-3.5 shrink-0 text-[#2554D4]" />
                    <span className="hidden md:inline">Notices</span>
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
                  >
                    <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[#2554D4]" />
                    <span className="hidden md:inline">Messages</span>
                    {unreadStudentMessagesCount > 0 && (
                      <span className="inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-[#2554D4] px-1 font-mono text-[10px] font-extrabold text-white">
                        {unreadStudentMessagesCount}
                      </span>
                    )}
                  </button>
                </>
              )}

              {/* Visible Teacher Inactivity Auto-Lock Countdown */}
              <TeacherAutoLockCountdown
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
              {activeTab === 'resources' && (
                <ResourcesLibraryTab
                  initialFilter={resourcesFilterPreset}
                  onJumpToPlanning={(params) => {
                    setPlanningJump({ ...params, nonce: Date.now() });
                    setActiveTab('planning');
                  }}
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
              {activeTab === 'controls' && <TeacherControlsAndLogsTab />}
              {activeTab === 'awards' && <AwardsCertificatesTab />}
              {activeTab === 'curriculum' && <CurriculumTab />}
              {activeTab === 'analytics' && (
                <AnalyticsRosterTab onOpenStudentProfile={openStudentProfile} />
              )}
              {activeTab === 'slt' && <SltReportsTab />}
              {activeTab === 'profile' && <TeacherProfileTab />}
            </StageReveal>
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>

      {/* Teacher Settings, Cloud Sync & Backup Modal */}
      {showSettings && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-2 sm:p-4 backdrop-blur-xs no-print"
          onClick={() => setShowSettings(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Teacher Settings"
        >
          <div
            className="studio-card flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 px-4 sm:px-6 py-3.5">
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                  Settings, Cloud Sync &amp; Backup
                </h2>
                <p className="text-[11px] text-slate-500 truncate">
                  {SCHOOL_INFO.teacherName} · {SCHOOL_INFO.shortSchoolName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                aria-label="Close settings"
                className="studio-btn-secondary p-1.5 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 space-y-5">
              {/* 1. Firebase Cloud Sync */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    {cloudSync.connected ? (
                      <Cloud className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <CloudOff className="h-4 w-4 text-slate-500" />
                    )}
                    <span>Firebase Cross-Device Cloud Sync</span>
                  </div>
                  <span
                    className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                      cloudSync.connected
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border border-slate-200'
                    }`}
                  >
                    {cloudSync.connected ? 'Connected' : 'Local-First Mode'}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-slate-500">
                  Your classroom data saves instantly to this browser for zero-latency lab lessons. Connect your verified Google account to sync all classes, assessments, and SLT reports live across devices via Firebase Firestore.
                </p>

                {cloudSync.connected ? (
                  <div className="studio-panel p-4 space-y-3">
                    <div className="text-xs text-slate-700">
                      Signed in as <strong className="text-slate-900">{cloudSync.userEmail}</strong>
                      {cloudSync.lastSyncedAt && (
                        <span className="ml-2 text-slate-500">
                          · Last synced{' '}
                          {new Date(cloudSync.lastSyncedAt).toLocaleTimeString('en-GB', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={cloudBusy}
                        onClick={handleSyncToCloud}
                        className="studio-btn-primary text-xs px-3.5 py-2"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${cloudBusy ? 'animate-spin' : ''}`} />
                        Sync Local Snapshot to Cloud
                      </button>
                      <button
                        type="button"
                        disabled={cloudBusy}
                        onClick={handleDisconnectCloud}
                        className="studio-btn-secondary text-xs px-3.5 py-2"
                      >
                        Sign Out of Cloud
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={handleConnectCloud}
                    className="studio-btn-primary text-xs px-4 py-2.5"
                  >
                    <Cloud className="h-3.5 w-3.5" />
                    {cloudBusy ? 'Connecting…' : 'Sign In with Google to Enable Cloud Sync'}
                  </button>
                )}

                {cloudMsg && (
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                      cloudMsg.ok
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-rose-300 bg-rose-50 text-rose-700'
                    }`}
                  >
                    {cloudMsg.text}
                  </div>
                )}
              </div>

              {/* 2. Teacher Inactivity Auto-Lock */}
              <div className="border-t border-slate-200 pt-5 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Clock className="h-4 w-4 text-[#2554D4]" />
                  <span>Teacher Inactivity Auto-Lock</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-500">
                  Automatically locks the Teacher Command Centre if the lab PC is left unattended.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {([5, 10, 15] as const).map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() =>
                        dataService.updateScheduleSettings({ teacherAutoLockMinutes: mins })
                      }
                      className={`rounded-xl border-2 px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                        autoLockMinutes === mins
                          ? 'border-[#2554D4] bg-[#2554D4] text-white'
                          : 'border-slate-200 bg-[#F7F6F2] text-slate-700 hover:border-[#2554D4]/50'
                      }`}
                    >
                      {mins} minutes
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Full JSON Backup Export & Restore */}
              <div className="border-t border-slate-200 pt-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Download className="h-4 w-4 text-indigo-800" />
                  <span>Full School JSON Backup &amp; Restore</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-500">
                  Download a complete portable snapshot of all units, lessons, pupil records, assessments, and teacher notes, or restore a previous backup file.
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="studio-btn-secondary text-xs px-3.5 py-2"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export Full Backup (.json)
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="studio-btn-secondary text-xs px-3.5 py-2"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Restore Backup (.json)
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportBackupFile}
                    className="hidden"
                  />
                </div>
                {backupMsg && (
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                      backupMsg.ok
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-rose-300 bg-rose-50 text-rose-700'
                    }`}
                  >
                    {backupMsg.text}
                  </div>
                )}
              </div>

              {/* 4. Masked Teacher Access PIN Update */}
              <form onSubmit={handleSavePin} className="border-t border-slate-200 pt-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <ShieldCheck className="h-4 w-4 text-indigo-800" />
                  <span>Teacher Access PIN</span>
                </div>
                <p className="text-xs text-slate-500">
                  Enter your current PIN and choose a new 4–6 digit PIN to update teacher access.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="settings-current-pin"
                      className="block text-[11px] font-bold text-slate-600 mb-1"
                    >
                      Current PIN
                    </label>
                    <div className="relative">
                      <input
                        id="settings-current-pin"
                        type={showCurrentPin ? 'text' : 'password'}
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="••••"
                        value={currentPinDraft}
                        onChange={(e) => {
                          setCurrentPinDraft(e.target.value.replace(/\D/g, ''));
                          if (pinSavedMsg) setPinSavedMsg(null);
                        }}
                        className="studio-input w-full pr-10 font-mono text-base font-bold tracking-[0.2em]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPin((prev) => !prev)}
                        aria-label={showCurrentPin ? 'Hide current PIN' : 'Show current PIN'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      >
                        {showCurrentPin ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="settings-new-pin"
                      className="block text-[11px] font-bold text-slate-600 mb-1"
                    >
                      New PIN (4–6 digits)
                    </label>
                    <div className="relative">
                      <input
                        id="settings-new-pin"
                        type={showNewPin ? 'text' : 'password'}
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="••••"
                        value={newPinDraft}
                        onChange={(e) => {
                          setNewPinDraft(e.target.value.replace(/\D/g, ''));
                          if (pinSavedMsg) setPinSavedMsg(null);
                        }}
                        className="studio-input w-full pr-10 font-mono text-base font-bold tracking-[0.2em]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPin((prev) => !prev)}
                        aria-label={showNewPin ? 'Hide new PIN' : 'Show new PIN'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      >
                        {showNewPin ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button type="submit" className="studio-btn-primary text-xs px-4 py-2">
                    Update PIN
                  </button>
                  {pinSavedMsg && (
                    <p
                      className={`text-xs font-semibold ${
                        pinSavedMsg.ok ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {pinSavedMsg.text}
                    </p>
                  )}
                </div>
              </form>

              {/* 4b. RBAC Staff Role PINs (Cover Teacher & SLT Observer) */}
              <div className="border-t border-slate-200 pt-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <ShieldCheck className="h-4 w-4 text-[#0F8B6D]" />
                  <span>Staff Role Access PINs (Cover Teacher &amp; SLT Observer)</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-500">
                  Cover Teachers get live teaching, Virtual Classroom, Heatmap &amp; Seating only. SLT Observers get read-only Reports, Analytics &amp; Coverage Matrix.
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="settings-cover-pin" className="block text-[11px] font-bold text-slate-600 mb-1">
                      Cover Teacher PIN (4–6 digits)
                    </label>
                    <input
                      id="settings-cover-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={coverPinDraft}
                      onChange={(e) => {
                        setCoverPinDraft(e.target.value.replace(/\D/g, ''));
                        setRbacPinSaved(false);
                      }}
                      className="studio-input w-full font-mono text-sm font-bold tracking-[0.2em]"
                    />
                  </div>
                  <div>
                    <label htmlFor="settings-slt-pin" className="block text-[11px] font-bold text-slate-600 mb-1">
                      SLT Observer PIN (4–6 digits)
                    </label>
                    <input
                      id="settings-slt-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={sltPinDraft}
                      onChange={(e) => {
                        setSltPinDraft(e.target.value.replace(/\D/g, ''));
                        setRbacPinSaved(false);
                      }}
                      className="studio-input w-full font-mono text-sm font-bold tracking-[0.2em]"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setRbacPinError(null);
                      setRbacPinSaved(false);
                      if (coverPinDraft.length < 4 || sltPinDraft.length < 4) {
                        setRbacPinError('Both Cover Teacher and SLT Observer PINs must be 4–6 digits.');
                        return;
                      }
                      if (
                        coverPinDraft === sltPinDraft ||
                        coverPinDraft === db.settings.teacherPin ||
                        sltPinDraft === db.settings.teacherPin
                      ) {
                        setRbacPinError('Admin, Cover, and SLT PINs must all be different.');
                        return;
                      }
                      dataService.updateScheduleSettings({
                        coverPin: coverPinDraft,
                        sltPin: sltPinDraft,
                      });
                      setRbacPinSaved(true);
                    }}
                    className="studio-btn-secondary text-xs px-3.5 py-1.5"
                  >
                    Save Role PINs
                  </button>
                  {rbacPinSaved && (
                    <span className="text-xs font-bold text-emerald-700">Role PINs updated!</span>
                  )}
                  {rbacPinError && (
                    <span className="text-xs font-bold text-rose-700" role="alert">
                      {rbacPinError}
                    </span>
                  )}
                </div>
              </div>

              {/* 4c. End-of-Year Rollover & Archival Wizard (Guarded with Typed PROMOTE + Auto JSON Backup) */}
              <div className="border-t border-slate-200 pt-5 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <RefreshCw className="h-4 w-4 text-[#2554D4]" />
                  <span>End-of-Year Academic Rollover Wizard</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-500">
                  Downloads a full JSON archive automatically, promotes active Year 3→4, Year 4→5, and Year 5→6 rosters (preserving badges &amp; birds), clears old seating plans, and archives graduating Year 6 pupils.
                </p>
                {rolloverMsg && (
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900">
                    {rolloverMsg}
                  </div>
                )}
                {!confirmRollover ? (
                  <button
                    type="button"
                    onClick={() => {
                      setRolloverConfirmText('');
                      setConfirmRollover(true);
                    }}
                    className="studio-btn-secondary text-xs px-4 py-2"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Backup &amp; Promote Cohorts (Y3 → Y6)
                  </button>
                ) : (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 space-y-2.5">
                    <p className="text-xs font-bold text-indigo-950">
                      Type <code className="rounded bg-white px-1.5 py-0.5 font-mono text-indigo-800">PROMOTE</code> to download a full JSON backup and advance all active cohorts to the next Year Group:
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={rolloverConfirmText}
                        onChange={(e) => setRolloverConfirmText(e.target.value)}
                        placeholder="Type PROMOTE"
                        aria-label="Type PROMOTE to confirm cohort rollover"
                        className="studio-input w-40 bg-white py-1.5 px-3 font-mono text-xs font-bold uppercase"
                      />
                      <button
                        type="button"
                        disabled={rolloverConfirmText.trim().toUpperCase() !== 'PROMOTE'}
                        onClick={() => {
                          handleExportBackup();
                          const res = dataService.runEndOfYearRollover();
                          setRolloverMsg(
                            `Backup saved! Promoted ${res.promoted} pupils to next Year Group and archived ${res.archivedY6} Year 6 leavers.`
                          );
                          setConfirmRollover(false);
                          setRolloverConfirmText('');
                        }}
                        className="studio-btn-primary text-xs px-3.5 py-1.5 disabled:opacity-45"
                      >
                        Confirm Rollover
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmRollover(false);
                          setRolloverConfirmText('');
                        }}
                        className="studio-btn-secondary text-xs px-3 py-1.5"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 5. Guarded Reset Clean Slate with Typed RESET & Automatic JSON Backup */}
              <div className="border-t border-slate-200 pt-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <RotateCcw className="h-4 w-4 text-rose-700" />
                  <span>Reset Clean Slate</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-500">
                  Automatically downloads a safety JSON backup first, then restores all 24 Term 1–3 units (144 lessons), the 4 preview accounts, and the 2026–2027 schedule while clearing local AfL records.
                </p>

                {resetDoneMsg && (
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                    {resetDoneMsg}
                  </div>
                )}

                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => {
                      setResetConfirmText('');
                      setConfirmReset(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Clean Slate
                  </button>
                ) : (
                  <div className="space-y-3 rounded-xl border border-rose-300 bg-rose-50 p-3.5">
                    <p className="text-xs font-semibold text-rose-900">
                      Type <span className="font-mono font-black">RESET</span> below to download an automatic JSON backup and restore a clean slate:
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={resetConfirmText}
                        onChange={(e) => setResetConfirmText(e.target.value)}
                        placeholder="Type RESET"
                        aria-label="Type RESET to confirm clean slate"
                        className="studio-input w-36 py-1.5 font-mono text-xs font-bold uppercase tracking-wider"
                      />
                      <button
                        type="button"
                        disabled={resetConfirmText.trim().toUpperCase() !== 'RESET'}
                        onClick={handleResetDemo}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        Backup &amp; Restore Clean Slate
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmReset(false);
                          setResetConfirmText('');
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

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
    </div>
  );
}
