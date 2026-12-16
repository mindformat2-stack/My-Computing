import {
  Award,
  BarChart3,
  Bell,
  BookOpenCheck,
  CalendarDays,
  Cloud,
  CloudOff,
  Download,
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
  X,
} from 'lucide-react';
import { type ChangeEvent, type FormEvent, useMemo, useRef, useState } from 'react';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { dataService, useAfLDatabase, useCloudSyncStatus } from '../../services/dataService';
import type { Student } from '../../types/afl';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { BrandStudioModal } from '../shared/BrandStudioModal';
import { StageReveal } from '../shared/MotionPrimitives';
import { ProfileAvatar } from '../shared/ProfileAvatar';
import {
  EducatorAttribution,
  SCHOOL_INFO,
  SchoolBrandMark,
} from '../shared/SchoolBrandMark';
import { AnalyticsRosterTab } from './AnalyticsRosterTab';
import { AwardsCertificatesTab } from './AwardsCertificatesTab';
import { ClassroomLabMagicTab } from './ClassroomLabMagicTab';
import { CurriculumTab } from './CurriculumTab';
import { HeatmapTab } from './HeatmapTab';
import {
  LUXURY_TIMER_PRESETS,
  LuxuryClassroomTimerPanel,
  LuxuryTimerFullscreenModal,
  useClassroomTimer,
} from './LuxuryClassroomTimer';
import { PupilCodesDirectoryModal } from './PupilCodesDirectoryModal';
import {
  type ResourcesLibraryFilterPreset,
  ResourcesLibraryTab,
} from './ResourcesLibraryTab';
import { SltReportsTab } from './SltReportsTab';
import { TeacherAdminHubTab } from './TeacherAdminHubTab';
import { TeacherControlsAndLogsTab } from './TeacherControlsAndLogsTab';
import {
  TeacherMessagesModal,
  TeacherNotificationsModal,
} from './TeacherInboxAndNotifications';
import {
  type PlanningJumpTarget,
  TeacherPlanningTab,
} from './TeacherPlanningTab';
import { TeacherProfileTab } from './TeacherProfileTab';

type TeacherTab =
  | 'planning'
  | 'resources'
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
  onExit: () => void;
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

export function TeacherCommandCentre({ onExit, onPreviewPupil }: TeacherCommandCentreProps) {
  const db = useAfLDatabase();
  const cloudSync = useCloudSyncStatus();
  const [activeTab, setActiveTab] = useState<TeacherTab>('planning');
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

  const classroomTimer = useClassroomTimer(5);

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

  useLockBodyScroll(showSettings || showPupilAccessModal || showTimerModal || mobileNavOpen);

  // Settings modal states
  const [pinDraft, setPinDraft] = useState(db.settings.teacherPin);
  const [pinSavedMsg, setPinSavedMsg] = useState<string | null>(null);
  const [cloudMsg, setCloudMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDoneMsg, setResetDoneMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleToggleProjector = () => {
    setProjectorMode((prev) => {
      const next = !prev;
      if (next) {
        setActiveTab('heatmap');
        setMobileNavOpen(false);
      }
      return next;
    });
  };

  const handleSavePin = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = pinDraft.trim();
    if (!/^\d{4,6}$/.test(cleaned)) {
      setPinSavedMsg('PIN must be 4 to 6 digits.');
      return;
    }
    dataService.updateTeacherPin(cleaned);
    setPinSavedMsg(`Teacher PIN updated to ${cleaned}.`);
    window.setTimeout(() => setPinSavedMsg(null), 2600);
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
    dataService.resetDemoData();
    setPinDraft('1234');
    setConfirmReset(false);
    setResetDoneMsg(
      'Restored all 24 Term 1, Term 2 & Term 3 units (144 lessons), the 4 sample year-group accounts, the full school roster, live 2026–2027 academic schedule, cleared all badges/AfL records, and reset PIN (1234).'
    );
    window.setTimeout(() => setResetDoneMsg(null), 3600);
  };

  const openSettingsModal = () => {
    setPinDraft(db.settings.teacherPin);
    setPinSavedMsg(null);
    setCloudMsg(null);
    setBackupMsg(null);
    setConfirmReset(false);
    setResetDoneMsg(null);
    setMobileNavOpen(false);
    setShowSettings(true);
  };

  const totalSilentHands = db.assessments.filter((a) => a.needsHelp && !a.absent).length;
  const activePupilCount = db.students.filter((s) => s.active).length;
  const activeUnitCount = db.units.filter((u) => !u.isArchived).length;
  const teacherProfile = useMemo(
    () => sanitiseTeacherProfile(db.settings.teacherProfile),
    [db.settings.teacherProfile]
  );

  const navGroups = useMemo(
    () => [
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
    ],
    [totalSilentHands, activeForcedLessonsCount]
  );

  const currentTabMeta = TAB_META[activeTab];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-white">
      {/* Brand Header */}
      <div className="shrink-0 flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3.5">
        <SchoolBrandMark compact showTagline={false} subtitle={SCHOOL_INFO.shortSchoolName} />
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Educator Identity Card */}
      <div className="shrink-0 border-b border-slate-100 bg-[#F7F6F2]/70 px-4 py-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab('profile');
            setMobileNavOpen(false);
          }}
          className={`flex w-full items-center gap-2.5 rounded-xl border p-2 text-left transition-all min-w-0 ${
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
        <div className="mt-2 flex items-center justify-between px-1 font-mono text-[10px] font-bold text-slate-500">
          <span>{activePupilCount} pupils</span>
          <span>·</span>
          <span>{activeUnitCount} units</span>
          <span>·</span>
          <span>{db.lessons.length} lessons</span>
        </div>
      </div>

      {/* Grouped Navigation Sections */}
      <nav aria-label="Teacher Command Centre navigation" className="min-h-0 flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {navGroups.map((group) => (
          <div key={group.heading} className="space-y-1">
            <div className={`px-2.5 text-[10px] font-black uppercase tracking-[0.12em] ${group.accent}`}>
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
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold transition-all min-w-0 ${
                    active
                      ? 'bg-[#2554D4] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-[#111827]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-slate-500'}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge > 0 && (
                    <span
                      className={`inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full px-1.5 font-mono text-[10px] font-extrabold ${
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
      <div className="shrink-0 border-t border-slate-200 bg-[#F7F6F2]/70 p-3 space-y-1.5">
        <button
          type="button"
          onClick={() => {
            setMobileNavOpen(false);
            setShowPupilAccessModal(true);
          }}
          className="flex w-full items-center gap-2.5 rounded-xl border-2 border-[#2554D4]/30 bg-blue-50 px-3 py-2 text-xs font-extrabold text-[#1E3A8A] hover:bg-blue-100 transition-colors"
        >
          <Users className="h-4 w-4 shrink-0 text-[#2554D4]" />
          <span className="truncate">Pupil Codes &amp; Print</span>
        </button>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              setShowBrandStudio(true);
            }}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-2 text-[10px] font-bold text-slate-700 hover:bg-slate-50"
            title="Brand Studio"
          >
            <Palette className="h-3.5 w-3.5 text-[#0F8B6D]" />
            <span className="truncate">Brand</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('profile');
              setMobileNavOpen(false);
            }}
            className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[10px] font-bold ${
              activeTab === 'profile'
                ? 'border-[#2554D4] bg-[#2554D4] text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
            title="My Profile"
          >
            <UserCircle2 className="h-3.5 w-3.5" />
            <span className="truncate">Profile</span>
          </button>
          <button
            type="button"
            onClick={openSettingsModal}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-2 text-[10px] font-bold text-slate-700 hover:bg-slate-50"
            title="Settings, Cloud Sync & Backup"
          >
            <Settings className="h-3.5 w-3.5 text-slate-600" />
            <span className="truncate">Settings</span>
          </button>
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
                  <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#2554D4]">
                    <span>{currentTabMeta.group}</span>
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
                      onClick={() => setShowTimerModal(true)}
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
                    onClick={() => setShowTimerModal(true)}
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
                    onClick={() => setShowNotificationsModal(true)}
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
                onClick={onExit}
                className="studio-btn-secondary h-9 px-2.5 text-xs whitespace-nowrap"
                title="Log Out"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Log Out</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace — All Existing Tab Components Preserved Exactly As Is */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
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
            {activeTab === 'heatmap' && (
              <HeatmapTab
                projectorMode={projectorMode}
                onToggleProjector={handleToggleProjector}
                sharedTimer={classroomTimer}
                onOpenFullscreenTimer={() => setShowTimerFullscreen(true)}
              />
            )}
            {activeTab === 'lab' && (
              <ClassroomLabMagicTab
                sharedTimer={classroomTimer}
                onOpenFullscreenTimer={() => setShowTimerFullscreen(true)}
              />
            )}
            {activeTab === 'admin' && <TeacherAdminHubTab />}
            {activeTab === 'controls' && <TeacherControlsAndLogsTab />}
            {activeTab === 'awards' && <AwardsCertificatesTab />}
            {activeTab === 'curriculum' && <CurriculumTab />}
            {activeTab === 'analytics' && <AnalyticsRosterTab />}
            {activeTab === 'slt' && <SltReportsTab />}
            {activeTab === 'profile' && <TeacherProfileTab />}
          </StageReveal>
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

              {/* 2. Full JSON Backup Export & Restore */}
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

              {/* 3. Editable Teacher PIN */}
              <form onSubmit={handleSavePin} className="border-t border-slate-200 pt-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <ShieldCheck className="h-4 w-4 text-indigo-800" />
                  <span>Teacher Access PIN</span>
                </div>
                <p className="text-xs text-slate-500">
                  Default PIN is <span className="font-mono font-semibold">1234</span>. Enter 4–6 digits to update it.
                </p>
                <div className="flex items-center gap-3">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pinDraft}
                    onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, ''))}
                    className="studio-input w-40 font-mono text-base font-bold tracking-[0.2em]"
                  />
                  <button type="submit" className="studio-btn-primary text-xs px-4 py-2.5">
                    Update PIN
                  </button>
                </div>
                {pinSavedMsg && (
                  <p className="text-xs font-semibold text-indigo-800">{pinSavedMsg}</p>
                )}
              </form>

              {/* 4. Reset Demo Data */}
              <div className="border-t border-slate-200 pt-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <RotateCcw className="h-4 w-4 text-rose-700" />
                  <span>Reset Demo Data</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-500">
                  Restores the full Years 3–6 Term 1, Term 2 &amp; Term 3 curriculum (24 units, 144 lessons), the 4 sample year-group students and school roster, the 2026–2027 academic calendar schedule, clears all badges and AfL choices, and resets the Teacher PIN to <span className="font-mono font-semibold">1234</span>.
                </p>

                {resetDoneMsg && (
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                    {resetDoneMsg}
                  </div>
                )}

                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Clean Slate
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-300 bg-rose-50 p-3.5">
                    <span className="text-xs font-semibold text-rose-900">
                      Clear all badges &amp; AfL choices and restore defaults?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleResetDemo}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                      >
                        Yes, Restore Clean Slate
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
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
      <PupilCodesDirectoryModal
        open={showPupilAccessModal}
        onClose={() => setShowPupilAccessModal(false)}
        students={db.students}
        onPreviewPupil={onPreviewPupil}
      />

      {/* Vibrant Luxurious Classroom Timer Modal */}
      {showTimerModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-2 sm:p-4 backdrop-blur-xs no-print"
          onClick={() => setShowTimerModal(false)}
        >
          <div
            className="max-h-[92dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <LuxuryClassroomTimerPanel
              timer={classroomTimer}
              onClose={() => setShowTimerModal(false)}
              onExpandFullscreen={() => {
                setShowTimerModal(false);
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
      />

      {/* Teacher Notifications Center & Pupil Notice Broadcaster */}
      <TeacherNotificationsModal
        open={showNotificationsModal}
        onClose={() => setShowNotificationsModal(false)}
        onOpenStudentThread={(studentCode) => {
          setMessagesInitialStudentCode(studentCode);
          setShowMessagesModal(true);
        }}
        onOpenHeatmap={() => setActiveTab('heatmap')}
      />

      {/* Master Brand Studio House Style & Deep-Link Directory Modal */}
      <BrandStudioModal open={showBrandStudio} onClose={() => setShowBrandStudio(false)} />
    </div>
  );
}
