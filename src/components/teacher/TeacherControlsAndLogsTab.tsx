import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import {
  Activity,
  AlertTriangle,
  BookOpenCheck,
  CalendarClock,
  Check,
  CloudUpload,
  Download,
  ExternalLink,
  FileCheck2,
  FolderOpen,
  Lock,
  Palette,
  Pin,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  Settings,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  Trophy,
  Unlock,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  apiClient,
  type ServerSecurityAuditEventRecord,
} from '../../services/apiClient';
import {
  dataService,
  useAfLDatabase,
  type GovernanceAuditLogEntry,
} from '../../services/dataService';
import {
  backupWholeWebsiteToGoogleDrive,
  DEDICATED_GOOGLE_DRIVE_ROOT_URL,
} from '../../services/googleDriveService';
import type {
  AbilityTier,
  PlatformActivityCategory,
  TeacherPlatformControls,
  TermId,
  YearGroup,
} from '../../types/afl';
import { buildUtf8Csv } from '../../utils/csvExportHelper';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import {
  getEffectiveBellSchedule,
  getEffectiveWeatherBreakMode,
  getQatarClockParts,
} from '../../utils/schoolTimetableEngine';
import { DslSafeguardingPanel } from './DslSafeguardingPanel';
import { PupilActivityLogsPanel } from './PupilActivityLogsPanel';
import { StaffAndGovernancePanel } from './StaffAndGovernancePanel';
import { RecycleBinPanel } from './RecycleBinPanel';
import { ESafetyCompliancePanel } from './ESafetyCompliancePanel';
import { UkcisConnectedWorldPanel } from './UkcisConnectedWorldPanel';
import { AcademicRolloverWizardPanel } from './AcademicRolloverWizardPanel';
import { SchoolBackupRestorePanel } from './SchoolBackupRestorePanel';
import { PrismSelect } from '../shared/PrismSelect';

const YEAR_GROUPS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];

const CONTROL_TOGGLES: Array<{
  key: Exclude<
    keyof TeacherPlatformControls,
    'lockedAbilityTier' | 'classOverrides' | 'guidedStepPacing' | 'maxPupilResources'
  >;
  label: string;
  description: string;
}> = [
  {
    key: 'requireStepOrder',
    label: 'Sequenced Step-by-Step Pathway',
    description: 'Students finish each learning screen in order before moving to the next step.',
  },
  {
    key: 'requirePredictBeforeRun',
    label: 'PRIMM Predict-Before-Run Gate',
    description: 'Require pupils to predict code output before Run unlocks in coding sandboxes.',
  },
  {
    key: 'quietModeEnabled',
    label: 'Lab Quiet Mode (Mute Sounds)',
    description: 'Automatically mutes student game and celebration sound effects during focused work.',
  },
  {
    key: 'showArabicSupportDefault',
    label: 'EAL Arabic Vocabulary Default',
    description: 'Turns on Arabic keyword translations by default to support EAL learners.',
  },
  {
    key: 'allowGames',
    label: 'Computing Games Access (6 Games)',
    description: 'Allow students to open and play all 6 Computing-focused games.',
  },
  {
    key: 'requireLessonBeforeGames',
    label: 'Lesson Before Games Gate',
    description: 'Students must finish their lesson steps before games unlock.',
  },
  {
    key: 'progressiveGameUnlock',
    label: 'One-by-One Game Unlock (6 Games)',
    description: 'Keep all 6 arcade games visible; start with 2 active and unlock games 3–6 as pupils practice.',
  },
  {
    key: 'preventCodeSharing',
    label: 'Prevent Student Code Sharing',
    description: 'Block 2+ student codes on one device (45 min Normal / 30 min Ramadan auto-scaling) & concurrent logins.',
  },
  {
    key: 'allowStudentMessages',
    label: 'Student Messages to Teacher',
    description: 'Allow students to send private Computing questions to your inbox.',
  },
  {
    key: 'allowPrintingCertificates',
    label: 'Certificate Printing & PDF',
    description: 'Allow students to print or download their earned certificates and badges.',
  },
  {
    key: 'allowPastLearning',
    label: 'Past Learning Archive',
    description: 'Allow students to open earlier terms to revise previous units.',
  },
  {
    key: 'allowWordWallAndTools',
    label: 'Word Wall & Software Tools',
    description: 'Allow students to open the Key Words bank and Scratch / software guides.',
  },
  {
    key: 'allowAbilityTierSwitch',
    label: 'Student Level Switcher',
    description: 'Allow students to switch between Support, Core, and Stretch levels.',
  },
];

const CATEGORY_META: Record<
  PlatformActivityCategory,
  { label: string; pillClass: string }
> = {
  lesson: { label: 'Lesson', pillClass: 'bg-strand-systems-tint text-strand-systems-deep border-strand-systems/30' },
  game: { label: 'Game', pillClass: 'bg-strand-programming-tint text-strand-programming-deep border-strand-programming/30' },
  birds: { label: 'Rewards', pillClass: 'bg-strand-data-tint text-strand-data-deep border-strand-data/30' },
  market: { label: 'Awards', pillClass: 'bg-strand-data-tint text-strand-data-deep border-strand-data/30' },
  certificate: { label: 'Certificate', pillClass: 'bg-strand-data-tint text-strand-data-deep border-strand-data/30' },
  teacher: { label: 'Teacher', pillClass: 'bg-strand-media-tint text-strand-media-deep border-strand-media/30' },
  auth: { label: 'Sign-In', pillClass: 'bg-slate-100 text-slate-800 border-slate-200' },
};

function formatLogTime(iso: string): string {
  try {
    const d = new Date(iso);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm} ${hh}:${min}`;
  } catch {
    return iso.slice(0, 16);
  }
}

export type ControlPanelSection = 'controls' | 'safety' | 'staff-logs' | 'rollover';

interface TeacherControlsAndLogsTabProps {
  actorName?: string;
  isAdmin?: boolean;
  initialSection?: ControlPanelSection;
  onNavigateTab?: (tabId: string) => void;
  onOpenBrandStudio?: () => void;
  onOpenSettings?: () => void;
  onOpenPupilCodes?: () => void;
}

export function TeacherControlsAndLogsTab({
  actorName = 'Admin',
  isAdmin = true,
  initialSection = 'controls',
  onNavigateTab,
  onOpenBrandStudio,
  onOpenSettings,
  onOpenPupilCodes,
}: TeacherControlsAndLogsTabProps = {}) {
  const db = useAfLDatabase();
  const [activeSection, setActiveSection] = useState<ControlPanelSection>(initialSection);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  const openSafeguardingCount = useMemo(
    () => (db.settings.schedule.safeguardingAlerts ?? []).filter((l) => !l.reviewedByDslAt).length,
    [db.settings.schedule.safeguardingAlerts]
  );

  const teacherProfile = useMemo(
    () => sanitiseTeacherProfile(db.settings.teacherProfile),
    [db.settings.teacherProfile]
  );

  // Universal Control Panel Quick Customiser state
  const [draftTeacherName, setDraftTeacherName] = useState(teacherProfile.displayName);
  const [draftRoleTitle, setDraftRoleTitle] = useState(teacherProfile.roleTitle);
  const [customiserNotice, setCustomiserNotice] = useState<string | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

  useEffect(() => {
    setDraftTeacherName(teacherProfile.displayName);
    setDraftRoleTitle(teacherProfile.roleTitle);
  }, [teacherProfile.displayName, teacherProfile.roleTitle]);

  const flashCustomiserNotice = (msg: string) => {
    setCustomiserNotice(msg);
    window.setTimeout(() => setCustomiserNotice(null), 4200);
  };

  const handleSaveProfileQuick = () => {
    if (!draftTeacherName.trim()) return;
    dataService.updateTeacherProfile({
      displayName: draftTeacherName.trim(),
      roleTitle: draftRoleTitle.trim() || teacherProfile.roleTitle,
    });
    flashCustomiserNotice('Saved school teacher display name & role title across the website.');
  };

  const handleBackupWholeSite = async () => {
    setBackupBusy(true);
    try {
      const res = await backupWholeWebsiteToGoogleDrive(actorName, 'school');
      flashCustomiserNotice(res.message);
    } finally {
      setBackupBusy(false);
    }
  };

  const allClasses = useMemo(() => {
    const set = new Set<string>();
    for (const s of getVisibleSchoolStudents(db.students)) {
      if (s.className) set.add(s.className);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [db.students]);

  // 1. Force Lesson state
  const [forceScope, setForceScope] = useState<'class' | 'year'>('class');
  const [forceClass, setForceClass] = useState<string>(allClasses[0] ?? '');
  const [forceYear, setForceYear] = useState<YearGroup>('Year 3');

  useEffect(() => {
    if (allClasses.length > 0 && !allClasses.includes(forceClass)) {
      setForceClass(allClasses[0]);
    }
  }, [allClasses, forceClass]);

  const derivedForceYear = useMemo<YearGroup>(() => {
    if (forceScope === 'year') return forceYear;
    const match = db.students.find((s) => s.active && s.className === forceClass);
    return match?.yearGroup ?? 'Year 3';
  }, [forceScope, forceYear, forceClass, db.students]);

  const forceYearUnits = useMemo(
    () =>
      db.units
        .filter((u) => u.yearGroup === derivedForceYear && !u.isArchived)
        .sort((a, b) => (a.unitNumber ?? 0) - (b.unitNumber ?? 0)),
    [db.units, derivedForceYear]
  );

  const [selectedForceUnitId, setSelectedForceUnitId] = useState<string>('');
  const effectiveForceUnitId = forceYearUnits.some((u) => u.id === selectedForceUnitId)
    ? selectedForceUnitId
    : forceYearUnits[0]?.id ?? '';

  const forceUnitLessons = useMemo(
    () =>
      db.lessons
        .filter((l) => l.unitId === effectiveForceUnitId)
        .sort((a, b) => a.lessonNumber - b.lessonNumber),
    [db.lessons, effectiveForceUnitId]
  );

  const [selectedForceLessonId, setSelectedForceLessonId] = useState<string>('');
  const effectiveForceLessonId = forceUnitLessons.some((l) => l.id === selectedForceLessonId)
    ? selectedForceLessonId
    : forceUnitLessons[0]?.id ?? '';

  const [lockToLesson, setLockToLesson] = useState(true);
  const [forceNote, setForceNote] = useState('');
  const [forceFeedback, setForceFeedback] = useState<string | null>(null);

  // 2. Controls scope state
  const [controlScope, setControlScope] = useState<string>('GLOBAL');
  const [settingsSearch, setSettingsSearch] = useState<string>('');
  const uiLayout = db.settings.schedule.uiLayoutSettings;
  const activeDesignTheme = uiLayout?.designTheme ?? 'modern';
  const studentDesignOverride = uiLayout?.studentDesignTheme ?? 'inherit';
  const teacherDesignOverride = uiLayout?.teacherDesignTheme ?? 'inherit';
  const isModernDesign = dataService.getEffectiveDesignTheme('teacher') === 'modern';
  useEffect(() => {
    if (controlScope !== 'GLOBAL' && allClasses.length > 0 && !allClasses.includes(controlScope)) {
      setControlScope('GLOBAL');
    }
  }, [allClasses, controlScope]);

  const effectiveControls = useMemo(
    () =>
      dataService.getEffectiveControlsForClass(
        controlScope === 'GLOBAL' ? undefined : controlScope
      ),
    [db.settings.schedule.teacherControls, controlScope]
  );
  const hasClassOverride = Boolean(
    controlScope !== 'GLOBAL' &&
      db.settings.schedule.teacherControls?.classOverrides?.[controlScope]
  );

  // 3. Platform Activity Log & Admin Audit Viewer state
  const [auditSubTab, setAuditSubTab] = useState<'activity' | 'governance' | 'security'>('activity');
  const [logCategory, setLogCategory] = useState<PlatformActivityCategory | 'all'>('all');
  const [logClassFilter, setLogClassFilter] = useState<string>('ALL');
  useEffect(() => {
    if (logClassFilter !== 'ALL' && allClasses.length > 0 && !allClasses.includes(logClassFilter)) {
      setLogClassFilter('ALL');
    }
  }, [allClasses, logClassFilter]);
  const [logSearch, setLogSearch] = useState('');
  const [confirmClearLog, setConfirmClearLog] = useState(false);

  // Admin-only Immutable Governance Ledger state
  const [governanceLogs, setGovernanceLogs] = useState<GovernanceAuditLogEntry[]>([]);
  const [governanceLoading, setGovernanceLoading] = useState(false);
  const [governanceError, setGovernanceError] = useState<string | null>(null);
  const [governanceCategory, setGovernanceCategory] = useState<string>('all');
  const [governanceSearch, setGovernanceSearch] = useState('');

  // Admin-only Server Security & Client Error Feed state
  const [securityEvents, setSecurityEvents] = useState<ServerSecurityAuditEventRecord[]>([]);
  const [securityLoading, setSecurityLoading] = useState(false);
  const [securityError, setSecurityError] = useState<string | null>(null);
  const [securityEventFilter, setSecurityEventFilter] = useState<string>('all');
  const [securitySearch, setSecuritySearch] = useState('');

  const loadGovernanceLogs = useCallback(async () => {
    if (!isAdmin) return;
    setGovernanceLoading(true);
    setGovernanceError(null);
    try {
      const items = await dataService.fetchGovernanceAuditLogs(100);
      setGovernanceLogs(items);
    } catch {
      setGovernanceError(
        'Could not load the cloud governance ledger. Please ensure you are signed in with a verified Admin school account.'
      );
    } finally {
      setGovernanceLoading(false);
    }
  }, [isAdmin]);

  const loadSecurityAuditLog = useCallback(async () => {
    if (!isAdmin) return;
    setSecurityLoading(true);
    setSecurityError(null);
    try {
      const resp = await apiClient.fetchAdminSecurityAuditLog();
      if (!resp.ok || !resp.data) {
        setSecurityError(
          resp.error ||
            'Could not load server security events. Please refresh your Admin session and try again.'
        );
      } else {
        setSecurityEvents(Array.isArray(resp.data.events) ? resp.data.events : []);
      }
    } catch {
      setSecurityError('Could not reach the server security audit endpoint.');
    } finally {
      setSecurityLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin || activeSection !== 'staff-logs') return;
    if (auditSubTab === 'governance' && governanceLogs.length === 0 && !governanceLoading) {
      void loadGovernanceLogs();
    } else if (auditSubTab === 'security' && securityEvents.length === 0 && !securityLoading) {
      void loadSecurityAuditLog();
    }
  }, [
    isAdmin,
    activeSection,
    auditSubTab,
    governanceLogs.length,
    governanceLoading,
    loadGovernanceLogs,
    securityEvents.length,
    securityLoading,
    loadSecurityAuditLog,
  ]);

  const governanceCategories = useMemo(() => {
    const set = new Set<string>();
    governanceLogs.forEach((g) => {
      if (g.category) set.add(g.category);
    });
    return Array.from(set).sort();
  }, [governanceLogs]);

  const filteredGovernanceLogs = useMemo(() => {
    const q = governanceSearch.trim().toLowerCase();
    return governanceLogs.filter((entry) => {
      if (governanceCategory !== 'all' && entry.category !== governanceCategory) return false;
      if (!q) return true;
      return (
        entry.actorName.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        (entry.detail ?? '').toLowerCase().includes(q) ||
        (entry.targetId ?? '').toLowerCase().includes(q) ||
        (entry.beforeSummary ?? '').toLowerCase().includes(q) ||
        (entry.afterSummary ?? '').toLowerCase().includes(q)
      );
    });
  }, [governanceLogs, governanceCategory, governanceSearch]);

  const securityEventTypes = useMemo(() => {
    const set = new Set<string>();
    securityEvents.forEach((e) => {
      if (e.eventType) set.add(e.eventType);
    });
    return Array.from(set).sort();
  }, [securityEvents]);

  const filteredSecurityEvents = useMemo(() => {
    const q = securitySearch.trim().toLowerCase();
    return securityEvents.filter((entry) => {
      if (securityEventFilter !== 'all' && entry.eventType !== securityEventFilter) return false;
      if (!q) return true;
      return (
        entry.eventType.toLowerCase().includes(q) ||
        entry.detail.toLowerCase().includes(q) ||
        entry.outcome.toLowerCase().includes(q) ||
        (entry.actorRole ?? '').toLowerCase().includes(q) ||
        (entry.actorLabel ?? '').toLowerCase().includes(q) ||
        (entry.route ?? '').toLowerCase().includes(q)
      );
    });
  }, [securityEvents, securityEventFilter, securitySearch]);

  const activityLogs = db.settings.schedule.platformActivityLog ?? [];
  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return activityLogs.filter((entry) => {
      if (logCategory !== 'all' && entry.category !== logCategory) return false;
      if (logClassFilter !== 'ALL' && entry.className !== logClassFilter) return false;
      if (!q) return true;
      return (
        entry.actorName.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        (entry.detail ?? '').toLowerCase().includes(q) ||
        (entry.className ?? '').toLowerCase().includes(q)
      );
    });
  }, [activityLogs, logCategory, logClassFilter, logSearch]);

  const activeForcedClassEntries = Object.entries(
    db.settings.schedule.forcedLessonsByClass ?? {}
  );
  const activeForcedYearEntries = Object.entries(
    db.settings.schedule.forcedLessonsByYear ?? {}
  );

  const handleApplyForceLesson = () => {
    if (!effectiveForceLessonId) return;
    const targetId = forceScope === 'class' ? forceClass : forceYear;
    const lessonObj = db.lessons.find((l) => l.id === effectiveForceLessonId);
    dataService.setForcedLesson(forceScope, targetId, {
      lessonId: effectiveForceLessonId,
      unitId: effectiveForceUnitId,
      lockedToLesson: lockToLesson,
      teacherNote: forceNote.trim() || undefined,
    });
    setForceNote('');
    setForceFeedback(
      `Forced Lesson ${lessonObj?.lessonNumber ?? ''}: "${lessonObj?.title ?? ''}" to ${targetId}.`
    );
    window.setTimeout(() => setForceFeedback(null), 3500);
  };

  const downloadAuditCsv = (filenamePrefix: string, header: string[], rows: string[][]) => {
    const qatarDate = getQatarClockParts().isoDate;
    const csv = buildUtf8Csv(header, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filenamePrefix}_${qatarDate}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportLogCsv = () => {
    const header = [
      'Timestamp',
      'Category',
      'Actor',
      'Role',
      'Class',
      'Action',
      'Detail',
      'Export Date (Qatar UTC+3)',
    ];
    const qatarDate = getQatarClockParts().isoDate;
    const rows = filteredLogs.map((e) => [
      e.timestamp,
      e.category,
      e.actorName,
      e.actorRole,
      e.className ?? '',
      e.action,
      e.detail ?? '',
      qatarDate,
    ]);
    downloadAuditCsv('MyComputing_Activity_Log', header, rows);
  };

  const handleExportGovernanceCsv = () => {
    const qatarDate = getQatarClockParts().isoDate;
    const header = [
      'Timestamp',
      'Category',
      'Actor',
      'Role',
      'Action',
      'Target',
      'Before',
      'After',
      'Detail',
      'Export Date (Qatar UTC+3)',
    ];
    const rows = filteredGovernanceLogs.map((e) => [
      e.timestamp || e.clientTimestamp || '',
      e.category,
      e.actorName,
      e.actorRole,
      e.action,
      e.targetId ?? '',
      e.beforeSummary ?? '',
      e.afterSummary ?? '',
      e.detail ?? '',
      qatarDate,
    ]);
    downloadAuditCsv('MyComputing_Governance_Audit_Ledger', header, rows);
  };

  const handleExportSecurityCsv = () => {
    const qatarDate = getQatarClockParts().isoDate;
    const header = [
      'Timestamp',
      'Qatar Date (UTC+3)',
      'Event Type',
      'Outcome',
      'Actor Role',
      'Actor Label',
      'Route',
      'Detail',
      'Anonymised IP Ref',
      'Export Date (Qatar UTC+3)',
    ];
    const rows = filteredSecurityEvents.map((e) => [
      e.timestamp,
      e.qatarDate,
      e.eventType,
      e.outcome,
      e.actorRole,
      e.actorLabel,
      e.route ?? '',
      e.detail,
      e.ipHash ?? '',
      qatarDate,
    ]);
    downloadAuditCsv('MyComputing_Security_Audit_Feed', header, rows);
  };

  return (
    <div className="space-y-6 min-w-0">
      {/* Header Banner */}
      <section className="house-card-blue bg-white p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-strand-systems text-white">
              <Shield className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-2xl font-extrabold text-ink-primary">
                Control Panel — Full Website Management
              </h1>
              <p className="text-xs sm:text-sm text-ink-secondary">
                Edit school settings, timings, terms, staff permissions, student controls, and Google Drive backups from one place.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
            <button
              type="button"
              disabled={backupBusy}
              onClick={handleBackupWholeSite}
              className="inline-flex items-center gap-1.5 rounded-xl bg-strand-systems px-3 py-2 text-xs font-extrabold text-white hover:bg-strand-systems-deep disabled:opacity-60"
            >
              <CloudUpload className="h-3.5 w-3.5" />
              <span>{backupBusy ? 'Backing Up…' : 'Backup to Google Drive'}</span>
            </button>
            <a
              href={DEDICATED_GOOGLE_DRIVE_ROOT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Drive Archive</span>
            </a>
          </div>
        </div>

        {customiserNotice && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-900"
          >
            {customiserNotice}
          </div>
        )}

        {/* 4-Way Segmented Control Panel Navigation (Eliminates Long-Scroll Fatigue) */}
        <nav
          aria-label="Control Panel sections"
          className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 w-full rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/70 p-1"
        >
          {(
            [
              {
                id: 'controls' as const,
                label: 'Classroom Controls',
                count: activeForcedClassEntries.length + activeForcedYearEntries.length,
                badgeCls: 'bg-strand-systems text-white',
              },
              {
                id: 'safety' as const,
                label: 'Safety & UKCIS',
                count: openSafeguardingCount,
                badgeCls: 'bg-strand-media text-white',
              },
              {
                id: 'staff-logs' as const,
                label: 'Staff & Logs',
                count: activityLogs.length,
                badgeCls: 'bg-slate-200 text-slate-800',
              },
              {
                id: 'rollover' as const,
                label: 'Rollover & Backup',
                count: 0,
                badgeCls: 'bg-slate-200 text-slate-800',
              },
            ] as const
          ).map((sec) => {
            const active = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-extrabold whitespace-nowrap transition-colors ${
                  active
                    ? 'border-strand-systems bg-strand-systems text-white shadow-xs'
                    : 'border-transparent bg-transparent text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                <span className="truncate">{sec.label}</span>
                {sec.count > 0 && (
                  <span
                    className={`inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-md px-1.5 font-mono text-xs font-extrabold ${
                      active ? 'bg-white/20 text-white' : sec.badgeCls
                    }`}
                  >
                    {sec.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Universal Edit-Everything Platform Customiser (Classroom Controls view) */}
        {activeSection === 'controls' && isAdmin && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-strand-systems" />
                <h2 className="font-display text-sm font-extrabold text-slate-900">
                  Edit Website Settings &amp; Jump to Any Editor
                </h2>
              </div>
              <span className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-bold text-strand-systems-deep">
                {activeForcedClassEntries.length + activeForcedYearEntries.length} Focus Lessons ·{' '}
                {activityLogs.length} Events
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  Lead Teacher Name
                </span>
                <input aria-label="Teacher name"
                  type="text"
                  value={draftTeacherName}
                  onChange={(e) => setDraftTeacherName(e.target.value)}
                  placeholder="Teacher name"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-strand-systems focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  Teacher Role Title
                </span>
                <div className="flex gap-1.5">
                  <input aria-label="Role title"
                    type="text"
                    value={draftRoleTitle}
                    onChange={(e) => setDraftRoleTitle(e.target.value)}
                    placeholder="Role title"
                    className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-strand-systems focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveProfileQuick}
                    className="shrink-0 rounded-xl bg-strand-programming px-3 py-2 text-xs font-extrabold text-white hover:bg-emerald-800"
                  >
                    Save
                  </button>
                </div>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  Active Term &amp; Unlock Mode
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <PrismSelect
                    value={db.settings.schedule.activeTerm}
                    onChange={(e) => {
                      dataService.updateScheduleSettings({ activeTerm: e.target.value as TermId });
                      flashCustomiserNotice(`Active Term updated to ${e.target.value}.`);
                    }}
                    aria-label="Active school term"
                    className="rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-slate-900 focus:border-strand-systems focus:outline-none"
                  >
                    <option value="Term 1">Term 1</option>
                    <option value="Term 2">Term 2</option>
                    <option value="Term 3">Term 3</option>
                  </PrismSelect>
                  <PrismSelect
                    value={db.settings.schedule.unlockMode}
                    onChange={(e) => {
                      dataService.updateScheduleSettings({
                        unlockMode: e.target.value as 'calendar-auto' | 'manual',
                      });
                      flashCustomiserNotice(
                        `Lesson unlock mode switched to ${e.target.value === 'manual' ? 'Manual Control' : 'Weekly Calendar'}.`
                      );
                    }}
                    aria-label="Lesson unlock mode"
                    className="rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-slate-900 focus:border-strand-systems focus:outline-none"
                  >
                    <option value="calendar-auto">Calendar</option>
                    <option value="manual">Manual</option>
                  </PrismSelect>
                </div>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  Auto-Lock &amp; Ramadan Mode
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <PrismSelect
                    value={db.settings.schedule.teacherAutoLockMinutes ?? 10}
                    onChange={(e) => {
                      const mins = Number(e.target.value) as 5 | 10 | 15;
                      dataService.updateScheduleSettings({ teacherAutoLockMinutes: mins });
                      flashCustomiserNotice(`Teacher Auto-Lock set to ${mins} minutes.`);
                    }}
                    aria-label="Teacher auto lock timeout"
                    className="rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-slate-900 focus:border-strand-systems focus:outline-none"
                  >
                    <option value={5}>Lock: 5m</option>
                    <option value={10}>Lock: 10m</option>
                    <option value={15}>Lock: 15m</option>
                  </PrismSelect>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !db.settings.schedule.schoolBellSchedule?.forceRamadanMode;
                      dataService.setForceRamadanMode(next, actorName);
                      flashCustomiserNotice(
                        next
                          ? 'Ramadan timetable forced ON for all classes.'
                          : 'Returned to Normal school timetable.'
                      );
                    }}
                    className={`rounded-xl border px-2 py-2 text-xs font-extrabold transition-colors ${
                      db.settings.schedule.schoolBellSchedule?.forceRamadanMode
                        ? 'border-amber-400 bg-amber-100 text-amber-950'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {db.settings.schedule.schoolBellSchedule?.forceRamadanMode
                      ? 'Ramadan: ON'
                      : 'Ramadan: OFF'}
                  </button>
                </div>
              </label>

              <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2">
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-amber-950 dark:text-amber-200">
                    Today’s Break Weather Mode
                  </p>
                  <p className="text-xs text-amber-900/80 dark:text-amber-300/80">
                    Quickly switch whether today’s breaks are indoors or outdoors across all teacher duty cards.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'both-inside' as const, label: '2 Breaks Inside' },
                      { id: 'first-outside-second-inside' as const, label: '1st Out · 2nd In' },
                      { id: 'both-outside' as const, label: 'Both Outside' },
                    ] as const
                  ).map((opt) => {
                    const effectiveBell = getEffectiveBellSchedule(
                      db.settings.schedule.schoolBellSchedule
                    );
                    const currentWeather = getEffectiveWeatherBreakMode(effectiveBell).mode;
                    const active = currentWeather === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          const qatar = getQatarClockParts();
                          dataService.saveBellSchedule({
                            ...effectiveBell,
                            todayWeatherOverride: {
                              dateIso: qatar.isoDate,
                              mode: opt.id,
                            },
                            updatedBy: actorName,
                          });
                          flashCustomiserNotice(`Today's break weather mode set to "${opt.label}".`);
                        }}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
                          active
                            ? 'border-amber-500 bg-strand-data text-slate-950 shadow-2xs'
                            : 'border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-amber-950 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 1-Click Jump to Edit Any Area of the Platform */}
            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-200/80">
              {onNavigateTab && (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('timetable')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:border-strand-systems hover:text-strand-systems"
                  >
                    <CalendarClock className="h-3.5 w-3.5" />
                    <span>Edit Bell Timings</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('curriculum')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:border-strand-systems hover:text-strand-systems"
                  >
                    <BookOpenCheck className="h-3.5 w-3.5" />
                    <span>Edit Curriculum &amp; Units</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('resources')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:border-strand-systems hover:text-strand-systems"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    <span>Edit Links &amp; Answer Keys</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('exams')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:border-strand-systems hover:text-strand-systems"
                  >
                    <FileCheck2 className="h-3.5 w-3.5" />
                    <span>Edit Exam Templates</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('students')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:border-strand-systems hover:text-strand-systems"
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>Manage Students</span>
                  </button>
                </>
              )}
              {onOpenBrandStudio && (
                <button
                  type="button"
                  onClick={onOpenBrandStudio}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:border-strand-programming hover:text-strand-programming"
                >
                  <Palette className="h-3.5 w-3.5" />
                  <span>Edit House Style</span>
                </button>
              )}
              {onOpenPupilCodes && (
                <button
                  type="button"
                  onClick={onOpenPupilCodes}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:border-strand-systems hover:text-strand-systems"
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>Print Student QR Cards</span>
                </button>
              )}
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:border-strand-systems hover:text-strand-systems"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>Calendar, PINs &amp; JSON Backup</span>
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* SECTION GROUP 1: CLASSROOM CONTROLS */}
      {activeSection === 'controls' && (
        <div className="space-y-6">
          {/* PLATFORM DESIGN & LAYOUT SWITCHER (Reversible New 2026 Bento Glass ↔ Classic Daylight) */}
          <section
            className={`p-5 space-y-4 ${
              isModernDesign
                ? 'modern-bento-tile'
                : 'rounded-2xl border-2 border-strand-systems/25 bg-white shadow-xs'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-strand-systems-tint text-strand-systems border border-strand-systems/20">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-display text-base font-extrabold text-ink-primary">
                    Platform Design &amp; Layout
                  </h2>
                  <p className="text-xs text-ink-secondary">
                    Switch instantly between the calm 2026 Bento Glass layout and the Classic Daylight design with zero data loss.
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-strand-systems/25 bg-strand-systems-tint px-3 py-1 font-mono text-xs font-extrabold text-strand-systems-deep">
                Active: {activeDesignTheme === 'modern' ? '2026 Bento Glass' : 'Classic Daylight'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() =>
                  dataService.saveUiLayoutSettings({ designTheme: 'modern' })
                }
                className={`rounded-2xl border-2 p-4 text-left transition-all ${
                  activeDesignTheme === 'modern'
                    ? 'border-strand-systems bg-strand-systems-tint/70 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-strand-systems/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-black text-ink-primary">
                    New 2026 Bento Glass
                  </span>
                  <span className="rounded-full bg-strand-programming px-2 py-0.5 text-xs font-extrabold text-white">
                    {activeDesignTheme === 'modern' ? 'Active' : 'Recommended'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink-secondary">
                  Calm frosted surfaces, floating mobile dock, EAL step labels, flat Students Hub &amp; 2-tile Teacher Bento Hero.
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  dataService.saveUiLayoutSettings({ designTheme: 'classic' })
                }
                className={`rounded-2xl border-2 p-4 text-left transition-all ${
                  activeDesignTheme === 'classic'
                    ? 'border-strand-data bg-strand-data-tint shadow-sm'
                    : 'border-slate-200 bg-white hover:border-strand-data/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-black text-ink-primary">
                    Classic Daylight
                  </span>
                  <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-extrabold text-slate-800">
                    {activeDesignTheme === 'classic' ? 'Active' : 'Original'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink-secondary">
                  Original Swiss-Bauhaus hairline cards, drafting grid, Reasoning Bridge &amp; 2-row grouped tabs.
                </p>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-200/70 pt-3">
              <label className="flex flex-col gap-1 text-xs font-bold text-ink-primary">
                <span>Student Portal Override</span>
                <PrismSelect
                  aria-label="Student portal design override"
                  value={studentDesignOverride}
                  onChange={(e) =>
                    dataService.saveUiLayoutSettings({
                      studentDesignTheme: e.target.value as 'inherit' | 'modern' | 'classic',
                    })
                  }
                  className="studio-input py-2 px-3 text-xs font-bold"
                >
                  <option value="inherit">Follow Default ({activeDesignTheme === 'modern' ? '2026 Glass' : 'Classic'})</option>
                  <option value="modern">Always New 2026 Bento Glass</option>
                  <option value="classic">Always Classic Daylight</option>
                </PrismSelect>
              </label>

              <label className="flex flex-col gap-1 text-xs font-bold text-ink-primary">
                <span>Teacher Portal Override</span>
                <PrismSelect
                  aria-label="Teacher portal design override"
                  value={teacherDesignOverride}
                  onChange={(e) =>
                    dataService.saveUiLayoutSettings({
                      teacherDesignTheme: e.target.value as 'inherit' | 'modern' | 'classic',
                    })
                  }
                  className="studio-input py-2 px-3 text-xs font-bold"
                >
                  <option value="inherit">Follow Default ({activeDesignTheme === 'modern' ? '2026 Glass' : 'Classic'})</option>
                  <option value="modern">Always New 2026 Bento Glass</option>
                  <option value="classic">Always Classic Daylight</option>
                </PrismSelect>
              </label>
            </div>
          </section>

          {/* WAVE A & D: SILENT LAB AUDIO CONTROL + WEEKLY BOSS QUEST */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border-2 border-slate-200 bg-white p-4 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  db.settings.schedule.mutePupilAudio
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-blue-100 text-strand-systems'
                }`}
              >
                {db.settings.schedule.mutePupilAudio ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </span>
              <div>
                <h2 className="font-display text-sm font-extrabold text-slate-900">
                  25-PC Lab Silent Mode (Global Audio Lock)
                </h2>
                <p className="text-xs text-slate-500">
                  Instantly mute arcade &amp; sound-effect audio across all pupil PCs when headphones are not in use.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                dataService.setTeacherSilentLab(!db.settings.schedule.mutePupilAudio)
              }
              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors ${
                db.settings.schedule.mutePupilAudio
                  ? 'bg-amber-600 text-white hover:bg-amber-700'
                  : 'border border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100'
              }`}
            >
              {db.settings.schedule.mutePupilAudio ? 'Silent Lab: ON' : 'Silent Lab: OFF'}
            </button>
          </div>
        </section>

        <section className="rounded-2xl border-2 border-amber-200 bg-amber-50/40 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-700" />
              <h2 className="font-display text-sm font-extrabold text-slate-900">
                Weekly Arcade Boss Quest (4-House Cup)
              </h2>
            </div>
            {db.settings.schedule.weeklyBossQuest?.active && (
              <button
                type="button"
                onClick={() => dataService.setWeeklyBossQuest(null)}
                className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-bold text-strand-media-deep hover:bg-strand-media-tint"
              >
                Clear Quest
              </button>
            )}
          </div>
          {db.settings.schedule.weeklyBossQuest?.active ? (
            <p className="text-xs font-semibold text-amber-950">
              Active: <strong>{db.settings.schedule.weeklyBossQuest.title}</strong> · Target{' '}
              {db.settings.schedule.weeklyBossQuest.targetScore} pts (+
              {db.settings.schedule.weeklyBossQuest.houseBonusPoints} House Cup pts)
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {[
                {
                  gameId: 'binary-blitz',
                  gameLabel: 'Binary Blitz',
                  title: 'Score 250+ in Binary Blitz for Your House!',
                  targetScore: 250,
                  houseBonusPoints: 15,
                },
                {
                  gameId: 'phish-guard',
                  gameLabel: 'Phish or Safe?',
                  title: 'Clear Phish or Safe? Cyber Blitz (200+ pts)',
                  targetScore: 200,
                  houseBonusPoints: 15,
                },
                {
                  gameId: 'packet-post',
                  gameLabel: 'Packet Post Office',
                  title: 'Route 6 Clean Packets in Packet Post Office!',
                  targetScore: 180,
                  houseBonusPoints: 15,
                },
              ].map((preset) => (
                <button
                  key={preset.gameId}
                  type="button"
                  onClick={() =>
                    dataService.setWeeklyBossQuest({
                      id: `quest_${Date.now()}`,
                      ...preset,
                      yearGroup: 'All',
                      active: true,
                      createdAt: new Date().toISOString(),
                    })
                  }
                  className="rounded-xl border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-extrabold text-amber-950 hover:bg-amber-100"
                >
                  + Pin {preset.gameLabel} Quest
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* SECTION 1: FORCE LESSON TO STUDENTS */}
      <section className="house-card-blue bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <Pin className="h-5 w-5 text-strand-systems" />
            <div>
              <h2 className="font-display text-lg font-extrabold text-ink-primary">
                1. Force Lesson to Show on Pupil Screens
              </h2>
              <p className="text-xs text-ink-secondary">
                Immediately displays your chosen lesson to a single class or whole year group, overriding the weekly calendar.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
              Target Scope
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setForceScope('class')}
                className={`rounded-xl border-2 px-3 py-2 text-xs font-extrabold transition-colors ${
                  forceScope === 'class'
                    ? 'border-strand-systems bg-strand-systems text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
                }`}
              >
                Single Class
              </button>
              <button
                type="button"
                onClick={() => setForceScope('year')}
                className={`rounded-xl border-2 px-3 py-2 text-xs font-extrabold transition-colors ${
                  forceScope === 'year'
                    ? 'border-strand-systems bg-strand-systems text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
                }`}
              >
                Whole Year
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
              {forceScope === 'class' ? 'Choose Class' : 'Choose Year Group'}
            </label>
            {forceScope === 'class' ? (
              <PrismSelect
                value={forceClass}
                onChange={(e) => setForceClass(e.target.value)}
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-strand-systems focus:outline-none"
              >
                {allClasses.map((c) => (
                  <option key={c} value={c}>
                    Class {c}
                  </option>
                ))}
              </PrismSelect>
            ) : (
              <PrismSelect
                value={forceYear}
                onChange={(e) => setForceYear(e.target.value as YearGroup)}
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-strand-systems focus:outline-none"
              >
                {YEAR_GROUPS.map((yg) => (
                  <option key={yg} value={yg}>
                    {yg}
                  </option>
                ))}
              </PrismSelect>
            )}
          </div>

          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
              Unit ({derivedForceYear})
            </label>
            <PrismSelect
              value={effectiveForceUnitId}
              onChange={(e) => setSelectedForceUnitId(e.target.value)}
              className="w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-strand-systems focus:outline-none"
            >
              {forceYearUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  Unit {u.unitNumber}: {u.title}
                </option>
              ))}
            </PrismSelect>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
              Lesson to Show
            </label>
            <PrismSelect
              value={effectiveForceLessonId}
              onChange={(e) => setSelectedForceLessonId(e.target.value)}
              className="w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-strand-systems focus:outline-none"
            >
              {forceUnitLessons.map((l) => (
                <option key={l.id} value={l.id}>
                  Lesson {l.lessonNumber}: {l.title}
                </option>
              ))}
            </PrismSelect>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto] items-end">
          <div className="space-y-2.5">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={lockToLesson}
                onChange={(e) => setLockToLesson(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-strand-systems focus:ring-strand-systems"
              />
              <span>Lock pupils to this lesson only (hides week switcher and past terms)</span>
            </label>
            <input aria-label="Optional short note for pupils (e.g. Read the slides first, then complet"
              type="text"
              value={forceNote}
              onChange={(e) => setForceNote(e.target.value)}
              placeholder="Optional short note for pupils (e.g. Read the slides first, then complete your Check-In)"
              maxLength={140}
              className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-900 focus:border-strand-systems focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleApplyForceLesson}
            className="studio-btn-primary h-10 px-5 text-xs font-extrabold whitespace-nowrap"
          >
            <Pin className="h-4 w-4" />
            Force Lesson Now
          </button>
        </div>

        {forceFeedback && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900">
            {forceFeedback}
          </div>
        )}

        {/* Active Forced Lessons List */}
        {(activeForcedClassEntries.length > 0 || activeForcedYearEntries.length > 0) && (
          <div className="space-y-2 pt-2 border-t border-slate-200">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Currently Forced Focus Lessons
            </p>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {activeForcedClassEntries.map(([cls, assign]) => {
                const lesson = db.lessons.find((l) => l.id === assign.lessonId);
                return (
                  <div
                    key={`cls-${cls}`}
                    className="flex items-center justify-between gap-3 rounded-xl border-2 border-strand-systems/30 bg-blue-50/60 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-strand-systems px-2 py-0.5 text-xs font-extrabold text-white">
                          Class {cls}
                        </span>
                        {assign.lockedToLesson && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-900">
                            <Lock className="h-3 w-3" /> Locked
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-extrabold text-slate-900 truncate">
                        Lesson {lesson?.lessonNumber ?? '?'}: {lesson?.title ?? assign.lessonId}
                      </p>
                      {assign.teacherNote && (
                        <p className="text-xs text-slate-600 truncate">“{assign.teacherNote}”</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => dataService.setForcedLesson('class', cls, null)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-300 bg-white px-2.5 py-1.5 text-xs font-extrabold text-strand-media-deep hover:bg-strand-media-tint"
                    >
                      <X className="h-3.5 w-3.5" />
                      Release
                    </button>
                  </div>
                );
              })}
              {activeForcedYearEntries.map(([yg, assign]) => {
                const lesson = db.lessons.find((l) => l.id === assign.lessonId);
                return (
                  <div
                    key={`yr-${yg}`}
                    className="flex items-center justify-between gap-3 rounded-xl border-2 border-strand-programming/30 bg-emerald-50/60 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-strand-programming px-2 py-0.5 text-xs font-extrabold text-white">
                          {yg} (All Classes)
                        </span>
                        {assign.lockedToLesson && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-900">
                            <Lock className="h-3 w-3" /> Locked
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-extrabold text-slate-900 truncate">
                        Lesson {lesson?.lessonNumber ?? '?'}: {lesson?.title ?? assign.lessonId}
                      </p>
                      {assign.teacherNote && (
                        <p className="text-xs text-slate-600 truncate">“{assign.teacherNote}”</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => dataService.setForcedLesson('year', yg, null)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-300 bg-white px-2.5 py-1.5 text-xs font-extrabold text-strand-media-deep hover:bg-strand-media-tint"
                    >
                      <X className="h-3.5 w-3.5" />
                      Release
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* SECTION 2: FULL STUDENT FEATURE CONTROLS */}
      <section className="house-card-green bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <Sliders className="h-5 w-5 text-strand-programming" />
            <div>
              <h2 className="font-display text-lg font-extrabold text-ink-primary">
                2. Full Pupil Feature Controls
              </h2>
              <p className="text-xs text-ink-secondary">
                Control everything pupils can open or use globally across the school, or override settings for a single class.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PrismSelect
              value={controlScope}
              onChange={(e) => setControlScope(e.target.value)}
              className="rounded-xl border-2 border-slate-300 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-900 focus:border-strand-programming focus:outline-none"
            >
              <option value="GLOBAL">Global Default (All Classes)</option>
              {allClasses.map((c) => {
                const hasOv = Boolean(db.settings.schedule.teacherControls?.classOverrides?.[c]);
                return (
                  <option key={c} value={c}>
                    Class {c} {hasOv ? '· Custom Override' : ''}
                  </option>
                );
              })}
            </PrismSelect>
            {hasClassOverride && (
              <button
                type="button"
                onClick={() => dataService.clearClassControlOverride(controlScope)}
                className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-900 hover:bg-amber-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset to Global
              </button>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div>
            <p className="text-xs font-extrabold text-strand-systems-deep">
              Live Lesson Step Pacing (School Mode)
            </p>
            <p className="text-xs text-slate-600">
              Keep the class together on one step during lessons, or allow Self-Paced progression. Home Mode is always self-paced.
            </p>
          </div>
          <PrismSelect
            aria-label="Live lesson step pacing"
            value={effectiveControls.guidedStepPacing ?? 'self-paced'}
            onChange={(e) =>
              dataService.updateTeacherControls(
                {
                  guidedStepPacing: e.target.value as NonNullable<
                    TeacherPlatformControls['guidedStepPacing']
                  >,
                },
                controlScope === 'GLOBAL' ? undefined : controlScope
              )
            }
            className="studio-input bg-white px-3 py-2 text-xs font-extrabold text-ink-primary min-w-[180px]"
          >
            <option value="self-paced">Self-Paced (All 6 Steps Open)</option>
            <option value="step-1">Hold at Step 1 — Goals</option>
            <option value="step-2">Hold at Step 2 — Learn</option>
            <option value="step-3">Hold at Step 3 — Practice Lab</option>
            <option value="step-4">Hold at Step 4 — Self-Check</option>
            <option value="step-5">Hold at Step 5 — Quiz &amp; Reflect</option>
          </PrismSelect>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={settingsSearch}
            onChange={(e) => setSettingsSearch(e.target.value)}
            placeholder="Search settings (e.g. games, Arabic, PRIMM, code sharing)…"
            aria-label="Search pupil feature controls"
            className="studio-input w-full pl-9 pr-3 py-2 text-xs font-semibold"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {CONTROL_TOGGLES.filter((item) => {
            const q = settingsSearch.trim().toLowerCase();
            if (!q) return true;
            return (
              item.label.toLowerCase().includes(q) ||
              item.description.toLowerCase().includes(q)
            );
          }).map((item) => {
            const enabled =
              item.key === 'progressiveGameUnlock' || item.key === 'preventCodeSharing'
                ? effectiveControls[item.key] !== false
                : Boolean(effectiveControls[item.key]);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  dataService.updateTeacherControls(
                    { [item.key]: !enabled },
                    controlScope === 'GLOBAL' ? undefined : controlScope
                  )
                }
                className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-3.5 text-left transition-all ${
                  enabled
                    ? 'border-emerald-300 bg-emerald-50/45 hover:bg-emerald-50'
                    : 'border-red-200 bg-strand-media-tint/40 hover:bg-strand-media-tint'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-extrabold text-ink-primary">{item.label}</p>
                  <p className="mt-0.5 text-xs text-ink-secondary">{item.description}</p>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-extrabold ${
                    enabled
                      ? 'bg-strand-programming text-white'
                      : 'bg-strand-media text-white'
                  }`}
                >
                  {enabled ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                  {enabled ? 'ON' : 'OFF'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Anti-Code-Sharing Device Lock Window (Auto: 45 min Normal / 30 min Ramadan) */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-strand-systems/25 bg-blue-50/40 px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-ink-primary">
              Same-Device Lock Window (Anti-Code-Sharing)
            </p>
            <p className="text-xs text-ink-secondary">
              In <strong>Auto</strong> mode: <strong>45 min</strong> under Normal Timetable and automatically <strong>30 min</strong> when Ramadan Timetable is active.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PrismSelect
              value={effectiveControls.deviceLockMode ?? 'auto'}
              aria-label="Device lock duration"
              onChange={(e) =>
                dataService.updateTeacherControls(
                  {
                    deviceLockMode: e.target.value as
                      | 'auto'
                      | '30'
                      | '45'
                      | '60'
                      | 'until_unlock'
                      | 'off',
                  },
                  controlScope === 'GLOBAL' ? undefined : controlScope
                )
              }
              className="studio-input rounded-xl border border-strand-systems/30 px-3 py-2 text-xs font-extrabold text-ink-primary"
            >
              <option value="auto">Auto (45m Normal / 30m Ramadan)</option>
              <option value="30">30 minutes</option>
              <option value="45">45 minutes</option>
              <option value="60">60 minutes</option>
              <option value="until_unlock">Until Teacher Unlocks</option>
              <option value="off">Off</option>
            </PrismSelect>
            <button
              type="button"
              onClick={() => {
                void import('../../utils/pupilSessionGuard').then(({ clearDeviceLockByTeacher }) =>
                  clearDeviceLockByTeacher()
                );
                void import('../../services/apiClient').then(({ apiClient }) =>
                  apiClient.resetStaffSessions({ all: true }).catch(() => null)
                );
                setCustomiserNotice('All shared lab device locks cleared for the next lesson.');
                window.setTimeout(() => setCustomiserNotice(null), 3200);
              }}
              className="studio-btn-secondary min-h-[38px] px-3 py-1.5 text-xs font-extrabold whitespace-nowrap"
            >
              <Unlock className="h-3.5 w-3.5 text-strand-systems" />
              Reset All Lab Devices
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <p className="text-xs font-extrabold text-slate-900">
              Lock Game Question Level ({controlScope === 'GLOBAL' ? 'All Classes' : `Class ${controlScope}`})
            </p>
            <p className="text-xs text-slate-600">
              Force every pupil in this scope to practise at one level, or leave on Pupil Choice.
            </p>
          </div>
          <PrismSelect
            value={effectiveControls.lockedAbilityTier ?? 'auto'}
            onChange={(e) => {
              const v = e.target.value;
              dataService.updateTeacherControls(
                { lockedAbilityTier: v === 'auto' ? 'auto' : (v as AbilityTier) },
                controlScope === 'GLOBAL' ? undefined : controlScope
              );
            }}
            className="rounded-xl border-2 border-slate-300 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-900"
          >
            <option value="auto">Pupil Choice / Auto</option>
            <option value="foundation">Locked: Starter</option>
            <option value="core">Locked: Standard</option>
            <option value="stretch">Locked: Challenge</option>
          </PrismSelect>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-slate-900">
              Resources Shown to Pupils ({controlScope === 'GLOBAL' ? 'All Classes' : `Class ${controlScope}`})
            </p>
            <p className="text-xs text-slate-600">
              Choose how many extra links, lesson resources, and software guides pupils can see at once.
            </p>
          </div>
          <PrismSelect
            aria-label="Resources shown to pupils"
            value={
              typeof effectiveControls.maxPupilResources === 'number'
                ? String(effectiveControls.maxPupilResources)
                : 'all'
            }
            onChange={(e) => {
              const raw = e.target.value;
              const nextVal = raw === 'all' ? null : Number(raw);
              dataService.updateTeacherControls(
                { maxPupilResources: nextVal },
                controlScope === 'GLOBAL' ? undefined : controlScope
              );
            }}
            className="rounded-xl border-2 border-slate-300 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-900"
          >
            <option value="all">Show all resources</option>
            <option value="0">Hide extra resources (0)</option>
            <option value="1">Up to 1 resource</option>
            <option value="2">Up to 2 resources</option>
            <option value="3">Up to 3 resources</option>
            <option value="4">Up to 4 resources</option>
            <option value="5">Up to 5 resources</option>
            <option value="6">Up to 6 resources</option>
            <option value="8">Up to 8 resources</option>
            <option value="10">Up to 10 resources</option>
          </PrismSelect>
        </div>
      </section>

        </div>
      )}

      {/* SECTION GROUP 2: SAFETY & UKCIS */}
      {activeSection === 'safety' && (
        <div className="space-y-6">
          {isAdmin ? (
            <DslSafeguardingPanel />
          ) : (
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
              <h2 className="font-display font-extrabold">DSL Safeguarding Vault (Restricted)</h2>
              <p className="mt-1 text-xs">
                Under KCSIE need-to-know guidance, safeguarding concern records are visible only to the Designated Safeguarding Lead (DSL) and Computing Admin. If you have an urgent concern, speak directly with the DSL immediately.
              </p>
            </section>
          )}
          <ESafetyCompliancePanel />
          <UkcisConnectedWorldPanel
            teacherName={db.settings.teacherProfile?.displayName || 'Computing Lead'}
          />
        </div>
      )}

      {/* SECTION GROUP 3: STAFF & ACTIVITY LOGS */}
      {activeSection === 'staff-logs' && (
        <div className="space-y-6">
          <StaffAndGovernancePanel actorName={actorName} isAdmin={isAdmin} />
          <PupilActivityLogsPanel actorName={actorName} isAdmin={isAdmin} />

          {/* SECTION 4: PLATFORM ACTIVITY, GOVERNANCE LEDGER & SECURITY AUDIT LOGS */}
          <section className="house-card-red bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-700 pb-3">
              <div className="flex items-center gap-2.5">
                <Activity className="h-5 w-5 text-strand-media" />
                <div>
                  <h2 className="font-display text-lg font-extrabold text-ink-primary">
                    4. Platform Activity &amp; Audit Logs
                  </h2>
                  <p className="text-xs text-ink-secondary">
                    Classroom activity stream, append-only governance ledger, and server security &amp; runtime error events (Qatar UTC+3 exports).
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {auditSubTab === 'activity' && (
                  <>
                    <button
                      type="button"
                      onClick={handleExportLogCsv}
                      disabled={filteredLogs.length === 0}
                      className="studio-btn-secondary min-h-[44px] text-xs px-3.5 py-2 disabled:opacity-40"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export CSV
                    </button>
                    {isAdmin &&
                      (!confirmClearLog ? (
                        <button
                          type="button"
                          onClick={() => setConfirmClearLog(true)}
                          disabled={activityLogs.length === 0}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-red-300 bg-strand-media-tint px-3.5 py-2 text-xs font-extrabold text-strand-media-deep hover:bg-strand-media-tint disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Clear Log
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              dataService.clearPlatformActivityLog(actorName);
                              setConfirmClearLog(false);
                            }}
                            className="inline-flex min-h-[44px] items-center rounded-xl bg-strand-media px-3.5 py-2 text-xs font-extrabold text-white"
                          >
                            Confirm Clear
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmClearLog(false)}
                            className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-300 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200"
                          >
                            Cancel
                          </button>
                        </div>
                      ))}
                  </>
                )}

                {isAdmin && auditSubTab === 'governance' && (
                  <>
                    <button
                      type="button"
                      onClick={() => void loadGovernanceLogs()}
                      disabled={governanceLoading}
                      className="studio-btn-secondary min-h-[44px] text-xs px-3.5 py-2 disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${governanceLoading ? 'animate-spin' : ''}`}
                      />
                      Refresh Ledger
                    </button>
                    <button
                      type="button"
                      onClick={handleExportGovernanceCsv}
                      disabled={filteredGovernanceLogs.length === 0}
                      className="studio-btn-secondary min-h-[44px] text-xs px-3.5 py-2 disabled:opacity-40"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export CSV
                    </button>
                  </>
                )}

                {isAdmin && auditSubTab === 'security' && (
                  <>
                    <button
                      type="button"
                      onClick={() => void loadSecurityAuditLog()}
                      disabled={securityLoading}
                      className="studio-btn-secondary min-h-[44px] text-xs px-3.5 py-2 disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${securityLoading ? 'animate-spin' : ''}`}
                      />
                      Refresh Feed
                    </button>
                    <button
                      type="button"
                      onClick={handleExportSecurityCsv}
                      disabled={filteredSecurityEvents.length === 0}
                      className="studio-btn-secondary min-h-[44px] text-xs px-3.5 py-2 disabled:opacity-40"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export CSV
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Admin-Only 3-Tab Audit Switcher */}
            {isAdmin && (
              <div
                role="tablist"
                aria-label="Audit log views"
                className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={auditSubTab === 'activity'}
                  onClick={() => setAuditSubTab('activity')}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold transition-colors ${
                    auditSubTab === 'activity'
                      ? 'bg-white dark:bg-slate-900 text-ink-primary shadow-sm border border-slate-200 dark:border-slate-700'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  <Activity className="h-4 w-4 text-strand-media" />
                  <span>Live Activity ({activityLogs.length})</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={auditSubTab === 'governance'}
                  onClick={() => setAuditSubTab('governance')}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold transition-colors ${
                    auditSubTab === 'governance'
                      ? 'bg-white dark:bg-slate-900 text-ink-primary shadow-sm border border-slate-200 dark:border-slate-700'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  <Lock className="h-4 w-4 text-strand-systems" />
                  <span>Governance Ledger ({governanceLogs.length})</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={auditSubTab === 'security'}
                  onClick={() => setAuditSubTab('security')}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold transition-colors ${
                    auditSubTab === 'security'
                      ? 'bg-white dark:bg-slate-900 text-ink-primary shadow-sm border border-slate-200 dark:border-slate-700'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  <Server className="h-4 w-4 text-strand-programming" />
                  <span>Security &amp; Errors ({securityEvents.length})</span>
                </button>
              </div>
            )}

            {/* TAB 1: LIVE CLASSROOM ACTIVITY LOG */}
            {auditSubTab === 'activity' && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      aria-label="Search pupil name, action or detail"
                      type="text"
                      value={logSearch}
                      onChange={(e) => setLogSearch(e.target.value)}
                      placeholder="Search pupil name, action or detail..."
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 py-2 pl-8 pr-3 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-strand-systems focus:outline-none"
                    />
                  </div>

                  <PrismSelect
                    value={logClassFilter}
                    onChange={(e) => setLogClassFilter(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-100"
                  >
                    <option value="ALL">All Classes</option>
                    {allClasses.map((c) => (
                      <option key={c} value={c}>
                        Class {c}
                      </option>
                    ))}
                  </PrismSelect>

                  <PrismSelect
                    value={logCategory}
                    onChange={(e) =>
                      setLogCategory(e.target.value as PlatformActivityCategory | 'all')
                    }
                    className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-100"
                  >
                    <option value="all">All Categories</option>
                    {(Object.keys(CATEGORY_META) as PlatformActivityCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_META[cat].label}
                      </option>
                    ))}
                  </PrismSelect>
                </div>

                {filteredLogs.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 py-10 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                    No activity recorded yet for this filter. Pupil actions and teacher control changes appear here automatically.
                  </div>
                ) : (
                  <div className="max-h-96 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        <tr>
                          <th className="px-3 py-2.5">Time</th>
                          <th className="px-3 py-2.5">Who</th>
                          <th className="px-3 py-2.5">Type</th>
                          <th className="px-3 py-2.5">Action</th>
                          <th className="px-3 py-2.5">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                        {filteredLogs.map((entry) => {
                          const meta = CATEGORY_META[entry.category] ?? CATEGORY_META.lesson;
                          return (
                            <tr
                              key={entry.id}
                              className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                            >
                              <td className="px-3 py-2 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                {formatLogTime(entry.timestamp)}
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap">
                                <span className="font-bold text-slate-900 dark:text-slate-100">
                                  {entry.actorName}
                                </span>
                                {entry.className && (
                                  <span className="ml-1.5 rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-xs font-bold text-slate-600 dark:text-slate-300">
                                    {entry.className}
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap">
                                <span
                                  className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-extrabold ${meta.pillClass}`}
                                >
                                  {meta.label}
                                </span>
                              </td>
                              <td className="px-3 py-2 font-bold text-slate-800 dark:text-slate-200">
                                {entry.action}
                              </td>
                              <td className="px-3 py-2 text-slate-600 dark:text-slate-400">
                                {entry.detail ?? '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            {/* TAB 2: IMMUTABLE GOVERNANCE AUDIT LEDGER (ADMIN ONLY) */}
            {isAdmin && auditSubTab === 'governance' && (
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5 text-xs text-ink-secondary flex items-center gap-2">
                  <Lock className="h-4 w-4 shrink-0 text-strand-systems" />
                  <span>
                    Append-only school governance ledger stored in Firestore. Records cannot be edited or deleted by any client session.
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      aria-label="Search governance ledger by actor, action or target"
                      type="text"
                      value={governanceSearch}
                      onChange={(e) => setGovernanceSearch(e.target.value)}
                      placeholder="Search actor, action, before/after summary..."
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 py-2 pl-8 pr-3 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-strand-systems focus:outline-none"
                    />
                  </div>
                  <PrismSelect
                    value={governanceCategory}
                    onChange={(e) => setGovernanceCategory(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-100"
                  >
                    <option value="all">All Governance Categories</option>
                    {governanceCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </PrismSelect>
                </div>

                {governanceError && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>{governanceError}</span>
                  </div>
                )}

                {governanceLoading ? (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 py-10 text-center text-xs font-semibold text-ink-secondary">
                    Loading immutable governance records…
                  </div>
                ) : filteredGovernanceLogs.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 py-10 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                    No immutable governance records match this filter yet. Grade overrides, duty swaps, PIN rotations, and staff changes appear here automatically.
                  </div>
                ) : (
                  <div className="max-h-96 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        <tr>
                          <th className="px-3 py-2.5">Time</th>
                          <th className="px-3 py-2.5">Actor</th>
                          <th className="px-3 py-2.5">Category</th>
                          <th className="px-3 py-2.5">Action</th>
                          <th className="px-3 py-2.5">Details / Diff</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                        {filteredGovernanceLogs.map((entry) => (
                          <tr
                            key={entry.id}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                          >
                            <td className="px-3 py-2 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {formatLogTime(entry.timestamp || entry.clientTimestamp || '')}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <span className="font-bold text-slate-900 dark:text-slate-100">
                                {entry.actorName}
                              </span>
                              <span className="ml-1.5 rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-xs font-bold text-slate-600 dark:text-slate-300">
                                {entry.actorRole}
                              </span>
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <span className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 font-mono text-xs font-bold text-ink-primary">
                                {entry.category}
                              </span>
                            </td>
                            <td className="px-3 py-2 font-bold text-slate-800 dark:text-slate-200">
                              {entry.action}
                            </td>
                            <td className="px-3 py-2 text-slate-600 dark:text-slate-400 space-y-1">
                              {entry.detail && <div>{entry.detail}</div>}
                              {(entry.beforeSummary || entry.afterSummary) && (
                                <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                                  {entry.beforeSummary ? `Before: ${entry.beforeSummary}` : ''}
                                  {entry.beforeSummary && entry.afterSummary ? ' → ' : ''}
                                  {entry.afterSummary ? `After: ${entry.afterSummary}` : ''}
                                </div>
                              )}
                              {!entry.detail && !entry.beforeSummary && !entry.afterSummary && '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: SERVER SECURITY & CLIENT ERROR AUDIT FEED (ADMIN ONLY) */}
            {isAdmin && auditSubTab === 'security' && (
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5 text-xs text-ink-secondary flex items-center gap-2">
                  <Server className="h-4 w-4 shrink-0 text-strand-programming" />
                  <span>
                    Server-recorded security events (PIN/parent lockouts, session revocations, pupil erasures, safeguarding reviews) and sanitised client runtime error telemetry.
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      aria-label="Search security audit feed by event type, route or summary"
                      type="text"
                      value={securitySearch}
                      onChange={(e) => setSecuritySearch(e.target.value)}
                      placeholder="Search event type, route or summary..."
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 py-2 pl-8 pr-3 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-strand-systems focus:outline-none"
                    />
                  </div>
                  <PrismSelect
                    value={securityEventFilter}
                    onChange={(e) => setSecurityEventFilter(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-100"
                  >
                    <option value="all">All Event Types</option>
                    {securityEventTypes.map((evt) => (
                      <option key={evt} value={evt}>
                        {evt}
                      </option>
                    ))}
                  </PrismSelect>
                </div>

                {securityError && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>{securityError}</span>
                  </div>
                )}

                {securityLoading ? (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 py-10 text-center text-xs font-semibold text-ink-secondary">
                    Loading server security &amp; runtime error feed…
                  </div>
                ) : filteredSecurityEvents.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 py-10 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                    No server security events or runtime errors recorded for this filter. Everything is operating cleanly.
                  </div>
                ) : (
                  <div className="max-h-96 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        <tr>
                          <th className="px-3 py-2.5">Time (Qatar)</th>
                          <th className="px-3 py-2.5">Event</th>
                          <th className="px-3 py-2.5">Outcome</th>
                          <th className="px-3 py-2.5">Actor / IP Ref</th>
                          <th className="px-3 py-2.5">Detail &amp; Route</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                        {filteredSecurityEvents.map((entry) => {
                          const isAlertEvent =
                            entry.eventType === 'pin-lockout' ||
                            entry.eventType === 'parent-lockout' ||
                            entry.eventType === 'client-error';
                          const outcomeBadge = isAlertEvent
                            ? 'border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                            : 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200';
                          return (
                            <tr
                              key={entry.id}
                              className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                            >
                              <td className="px-3 py-2 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                <div>{formatLogTime(entry.timestamp)}</div>
                                <div className="text-xs opacity-80">{entry.qatarDate}</div>
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap">
                                <span className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 font-mono text-xs font-bold text-ink-primary">
                                  {entry.eventType}
                                </span>
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap">
                                <span
                                  className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-extrabold uppercase ${outcomeBadge}`}
                                >
                                  {entry.outcome}
                                </span>
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap font-mono text-xs text-slate-600 dark:text-slate-300">
                                <div>
                                  {entry.actorLabel} ({entry.actorRole})
                                </div>
                                {entry.ipHash && (
                                  <div className="text-xs text-slate-400">
                                    ip:{entry.ipHash}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-2 text-slate-700 dark:text-slate-300 space-y-0.5">
                                <div>{entry.detail}</div>
                                {entry.route && (
                                  <div className="font-mono text-xs text-slate-400">
                                    route: {entry.route}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SECTION GROUP 4: ROLLOVER, BACKUP & RECOVERY */}
      {activeSection === 'rollover' && (
        <div className="space-y-6">
          <AcademicRolloverWizardPanel
            actorName={db.settings.teacherProfile?.displayName || 'Computing Lead'}
          />
          <SchoolBackupRestorePanel />
          <RecycleBinPanel />
        </div>
      )}
    </div>
  );
}
