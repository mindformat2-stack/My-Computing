import {
  Activity,
  ArrowRightLeft,
  Award,
  BookOpen,
  KeyRound,
  LayoutGrid,
  MessageSquareHeart,
  Printer,
  RefreshCw,
  Search,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { lazy, Suspense, useMemo, useState } from 'react';
import { SAMPLE_STUDENT_CODES } from '../../data/seedData';
import { useScrollToTop } from '../../hooks/useScrollToTop';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Student } from '../../types/afl';
import { HouseStyleLoader } from '../shared/HouseStyleLoader';
import { PrismSegmentedTabs } from '../shared/PrismSegmentedTabs';
import { PrismSelect } from '../shared/PrismSelect';

const AnalyticsRosterTab = lazy(() =>
  import('./AnalyticsRosterTab').then((m) => ({ default: m.AnalyticsRosterTab }))
);
const StudentOperationsPanel = lazy(() =>
  import('./StudentOperationsPanel').then((m) => ({ default: m.StudentOperationsPanel }))
);
const BehaviourAndFeedbackHub = lazy(() =>
  import('./BehaviourAndFeedbackHub').then((m) => ({ default: m.BehaviourAndFeedbackHub }))
);
const LabSeatingPlanPanel = lazy(() =>
  import('./LabSeatingPlanPanel').then((m) => ({ default: m.LabSeatingPlanPanel }))
);
const PupilActivityLogsPanel = lazy(() =>
  import('./PupilActivityLogsPanel').then((m) => ({ default: m.PupilActivityLogsPanel }))
);
const TeacherAdminHubTab = lazy(() =>
  import('./TeacherAdminHubTab').then((m) => ({ default: m.TeacherAdminHubTab }))
);
const HomeworkTrackerPanel = lazy(() =>
  import('./HomeworkTrackerPanel').then((m) => ({ default: m.HomeworkTrackerPanel }))
);
const InterventionGroupBuilderPanel = lazy(() =>
  import('./InterventionGroupBuilderPanel').then((m) => ({
    default: m.InterventionGroupBuilderPanel,
  }))
);

const SendPassportManagerPanel = lazy(() =>
  import('./SendPassportManagerPanel').then((m) => ({
    default: m.SendPassportManagerPanel,
  }))
);
const CoverTeacherPackPanel = lazy(() =>
  import('./CoverTeacherPackPanel').then((m) => ({
    default: m.CoverTeacherPackPanel,
  }))
);
const Ks2TransitionPassportPanel = lazy(() =>
  import('./Ks2TransitionPassportPanel').then((m) => ({
    default: m.Ks2TransitionPassportPanel,
  }))
);

export type StudentsHubSubTab =
  | 'roster'
  | 'manage'
  | 'send'
  | 'transition'
  | 'homework'
  | 'codes'
  | 'seating'
  | 'behaviour'
  | 'stars'
  | 'logs';

type StudentsMainGroup = 'class-list' | 'homework' | 'codes-seating' | 'behaviour-stars' | 'logs';

function mapSubTabToGroup(tab: StudentsHubSubTab): StudentsMainGroup {
  if (tab === 'roster' || tab === 'manage' || tab === 'send' || tab === 'transition') return 'class-list';
  if (tab === 'homework') return 'homework';
  if (tab === 'codes' || tab === 'seating') return 'codes-seating';
  if (tab === 'behaviour' || tab === 'stars') return 'behaviour-stars';
  return 'logs';
}

interface UnifiedStudentsHubTabProps {
  actorName: string;
  isAdmin: boolean;
  assignedClasses?: string[];
  initialSubTab?: StudentsHubSubTab;
  onOpenStudentProfile: (studentCode: string, focusLessonId?: string) => void;
  onOpenPupilCodesModal: () => void;
  onPreviewPupil?: (student: Student) => void;
}

const MAIN_GROUPS: Array<{
  id: StudentsMainGroup;
  defaultSub: StudentsHubSubTab;
  label: string;
  icon: typeof Users;
}> = [
  { id: 'class-list', defaultSub: 'roster', label: 'Class List', icon: Users },
  { id: 'homework', defaultSub: 'homework', label: 'Homework', icon: BookOpen },
  { id: 'codes-seating', defaultSub: 'codes', label: 'Codes & Seating', icon: KeyRound },
  { id: 'behaviour-stars', defaultSub: 'behaviour', label: 'Behaviour & Stars', icon: MessageSquareHeart },
  { id: 'logs', defaultSub: 'logs', label: 'Activity Logs', icon: Activity },
];

export function UnifiedStudentsHubTab({
  actorName,
  isAdmin,
  assignedClasses = [],
  initialSubTab = 'roster',
  onOpenStudentProfile,
  onOpenPupilCodesModal,
  onPreviewPupil,
}: UnifiedStudentsHubTabProps) {
  const db = useAfLDatabase();
  void db.settings.schedule.uiLayoutSettings;
  const isModern = dataService.getEffectiveDesignTheme('teacher') === 'modern';
  const [subTab, setSubTab] = useState<StudentsHubSubTab>(initialSubTab);
  const [codeSearch, setCodeSearch] = useState('');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [showDemoAccounts, setShowDemoAccounts] = useState(false);
  const [reloadingRoster, setReloadingRoster] = useState(false);
  const [rosterNotice, setRosterNotice] = useState<string | null>(null);

  const activeGroup = mapSubTabToGroup(subTab);

  useScrollToTop([subTab]);

  const hasRealStudents = useMemo(
    () => db.students.some((s) => s.active && !SAMPLE_STUDENT_CODES.has(s.code)),
    [db.students]
  );

  const isScopedTeacher = !isAdmin && assignedClasses.length > 0;
  const assignedSet = useMemo(() => new Set(assignedClasses), [assignedClasses]);

  const activeStudents = useMemo(
    () =>
      db.students
        .filter(
          (s) =>
            s.active &&
            (showDemoAccounts || !hasRealStudents || !SAMPLE_STUDENT_CODES.has(s.code)) &&
            (!isScopedTeacher || assignedSet.has(s.className))
        )
        .sort(
          (a, b) =>
            a.className.localeCompare(b.className, undefined, { numeric: true }) ||
            a.displayName.localeCompare(b.displayName)
        ),
    [db.students, showDemoAccounts, hasRealStudents, isScopedTeacher, assignedSet]
  );

  const handleReloadRoster = async () => {
    setReloadingRoster(true);
    setRosterNotice(null);
    try {
      const res = await dataService.hydrateServerRosterForStaff();
      if (res.ok) {
        setRosterNotice(
          res.loadedCount > 0
            ? `Loaded ${res.loadedCount} students (${res.totalCount} total in school list).`
            : `School list is up to date (${res.totalCount} total).`
        );
      } else {
        setRosterNotice('Could not reach the server roster right now. Please make sure you are signed in.');
      }
      window.setTimeout(() => setRosterNotice(null), 4000);
    } finally {
      setReloadingRoster(false);
    }
  };

  const classList = useMemo(() => {
    const set = new Set<string>();
    for (const s of activeStudents) {
      if (s.className) set.add(s.className);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [activeStudents]);

  const filteredCodeStudents = useMemo(() => {
    const q = codeSearch.trim().toLowerCase();
    return activeStudents.filter((s) => {
      if (classFilter !== 'ALL' && s.className !== classFilter) return false;
      if (!q) return true;
      return (
        s.displayName.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q)
      );
    });
  }, [activeStudents, classFilter, codeSearch]);

  const totalHomeLogs = (db.settings.schedule.pupilActivityLogs ?? []).filter(
    (l) => l.mode === 'home'
  ).length;
  const totalBehaviourLogs = (db.settings.schedule.behaviourRecords ?? []).length;

  return (
    <div className="space-y-4 min-w-0">
      {/* Clean Students Hub Header — 4 Simple Tabs */}
      <section className="house-card-blue bg-white p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-strand-systems text-white">
              <Users className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-black text-ink-primary leading-tight">
                Students
              </h2>
              <p className="text-xs text-ink-secondary">
                {activeStudents.length} students · {classList.length} classes · {totalBehaviourLogs} notes · {totalHomeLogs} home logs
              </p>
            </div>
          </div>

          <div
            className={`grid gap-3 w-full md:flex md:w-auto md:items-center shrink-0 ${
              hasRealStudents ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {hasRealStudents && (
              <button
                type="button"
                onClick={() => setShowDemoAccounts((v) => !v)}
                className={`inline-flex min-h-[42px] w-full md:w-auto md:min-w-[196px] items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                  showDemoAccounts
                    ? 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="truncate">
                  {showDemoAccounts ? 'Showing Demo Accounts' : 'Hide 4 Demo Accounts'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleReloadRoster()}
              disabled={reloadingRoster}
              className="inline-flex min-h-[42px] w-full md:w-auto md:min-w-[196px] items-center justify-center gap-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-4 py-2 text-xs font-extrabold text-strand-systems-deep dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/50 whitespace-nowrap disabled:opacity-60 transition-colors"
            >
              <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${reloadingRoster ? 'animate-spin' : ''}`} />
              <span className="truncate">{reloadingRoster ? 'Loading…' : 'Reload School Roster'}</span>
            </button>
          </div>
        </div>

        {rosterNotice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
            {rosterNotice}
          </div>
        )}

        {/* Modern: 1 clean flat segmented bar of 6 equal views | Classic: symmetrical equal-column tabs */}
        {isModern ? (
          <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
            <PrismSegmentedTabs
              items={[
                { id: 'roster', label: 'Class List', icon: Users },
                { id: 'homework', label: 'Homework', icon: BookOpen },
                { id: 'codes', label: 'Login Codes', icon: KeyRound },
                { id: 'seating', label: 'Seating Plan', icon: LayoutGrid },
                { id: 'behaviour', label: 'Behaviour & Stars', icon: MessageSquareHeart },
                { id: 'logs', label: 'Activity Logs', icon: Activity },
              ]}
              activeId={
                (subTab === 'manage' || subTab === 'send' || subTab === 'transition'
                  ? 'roster'
                  : subTab === 'stars'
                    ? 'behaviour'
                    : subTab) as 'roster' | 'homework' | 'codes' | 'seating' | 'behaviour' | 'logs'
              }
              onChange={(id) => setSubTab(id)}
              layoutId="students-hub-modern-tabs"
              ariaLabel="Students hub sections"
              accent="cobalt"
              fullWidth
            />
          </div>
        ) : (
          <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
            <div
              role="tablist"
              aria-label="Students hub sections"
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5 w-full rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/70 p-1"
            >
              {MAIN_GROUPS.map((group, idx) => {
                const Icon = group.icon;
                const active = activeGroup === group.id;
                return (
                  <button
                    key={group.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSubTab(group.defaultSub)}
                    className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-extrabold whitespace-nowrap transition-all ${
                      idx === MAIN_GROUPS.length - 1 ? 'col-span-2 sm:col-span-1' : ''
                    } ${
                      active
                        ? 'border-strand-systems bg-strand-systems text-white shadow-xs'
                        : 'border-transparent bg-transparent text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{group.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Symmetrical Secondary Action Pills when a group holds multiple views */}
        {activeGroup === 'class-list' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 w-full">
            <button
              type="button"
              onClick={() => setSubTab('roster')}
              className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                subTab === 'roster'
                  ? 'border-strand-systems-deep bg-blue-50 dark:bg-blue-950/50 text-strand-systems-deep dark:text-blue-200 shadow-2xs'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-strand-systems/40'
              }`}
            >
              <Users className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Class Profiles</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('manage')}
              className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                subTab === 'manage'
                  ? 'border-strand-systems-deep bg-blue-50 dark:bg-blue-950/50 text-strand-systems-deep dark:text-blue-200 shadow-2xs'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-strand-systems/40'
              }`}
            >
              <ArrowRightLeft className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Add, Move &amp; Promote</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('send')}
              className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                subTab === 'send'
                  ? 'border-strand-systems-deep bg-blue-50 dark:bg-blue-950/50 text-strand-systems-deep dark:text-blue-200 shadow-2xs'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-strand-systems/40'
              }`}
            >
              <UserCheck className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">SEND / EAL Passports ({Object.keys(db.settings.schedule.sendPassports ?? {}).length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('transition')}
              className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                subTab === 'transition'
                  ? 'border-strand-systems-deep bg-blue-50 dark:bg-blue-950/50 text-strand-systems-deep dark:text-blue-200 shadow-2xs'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-strand-systems/40'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Year 6 → 7 Passports</span>
            </button>
          </div>
        )}

        {!isModern && activeGroup === 'codes-seating' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
            <button
              type="button"
              onClick={() => setSubTab('codes')}
              className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                subTab === 'codes'
                  ? 'border-strand-systems-deep bg-blue-50 dark:bg-blue-950/50 text-strand-systems-deep dark:text-blue-200 shadow-2xs'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-strand-systems/40'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Login Codes &amp; QR</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('seating')}
              className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                subTab === 'seating'
                  ? 'border-strand-systems-deep bg-blue-50 dark:bg-blue-950/50 text-strand-systems-deep dark:text-blue-200 shadow-2xs'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-strand-systems/40'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Lab Seating Plan</span>
            </button>
          </div>
        )}

        {activeGroup === 'behaviour-stars' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
            <button
              type="button"
              onClick={() => setSubTab('behaviour')}
              className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                subTab === 'behaviour'
                  ? 'border-strand-systems-deep bg-blue-50 dark:bg-blue-950/50 text-strand-systems-deep dark:text-blue-200 shadow-2xs'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-strand-systems/40'
              }`}
            >
              <MessageSquareHeart className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Behaviour &amp; Praise</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('stars')}
              className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                subTab === 'stars'
                  ? 'border-strand-systems-deep bg-blue-50 dark:bg-blue-950/50 text-strand-systems-deep dark:text-blue-200 shadow-2xs'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-strand-systems/40'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Stars &amp; House Points</span>
            </button>
          </div>
        )}
      </section>

      {/* Active Sub-Tab Workspace */}
      <Suspense
        fallback={
          <HouseStyleLoader
            variant="compact"
            badge="Students"
            title="Loading Student Workspace…"
            subtitle="Preparing your classes, profiles, and login codes."
          />
        }
      >
        {subTab === 'roster' && (
          <AnalyticsRosterTab
            onOpenStudentProfile={onOpenStudentProfile}
            assignedClasses={assignedClasses}
            isAdmin={isAdmin}
          />
        )}

        {subTab === 'manage' && (
          <StudentOperationsPanel
            onOpenStudentProfile={onOpenStudentProfile}
            isAdmin={isAdmin}
            assignedClasses={assignedClasses}
          />
        )}

        {subTab === 'codes' && (
          <section className="studio-card p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h3 className="font-display text-base sm:text-lg font-extrabold text-ink-primary">
                  Student Login Codes &amp; Printable QR Cards
                </h3>
                <p className="text-xs text-ink-secondary">
                  Print class login cards with QR quick-sign-in codes, open any student profile, or preview their portal.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenPupilCodesModal}
                className="studio-btn-primary h-10 px-4 text-xs"
              >
                <Printer className="h-4 w-4 shrink-0" />
                <span>Print Login &amp; QR Cards</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <label className="relative block sm:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input aria-label="Search name or code"
                  type="text"
                  value={codeSearch}
                  onChange={(e) => setCodeSearch(e.target.value)}
                  placeholder="Search name or code..."
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-strand-systems focus:outline-none"
                />
              </label>
              <PrismSelect
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                aria-label="Filter students by class"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-strand-systems focus:outline-none"
              >
                <option value="ALL">All Classes ({activeStudents.length})</option>
                {classList.map((cls) => (
                  <option key={cls} value={cls}>
                    Class {cls}
                  </option>
                ))}
              </PrismSelect>
            </div>

            {/* Mobile Card List (zero horizontal scroll at 375px) */}
            <div className="sm:hidden space-y-2">
              {filteredCodeStudents.slice(0, 60).map((student) => (
                <div
                  key={`m-${student.code}`}
                  className="rounded-xl border border-slate-200 bg-white p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-slate-900 truncate">
                        {student.displayName}
                      </p>
                      <p className="text-xs font-semibold text-slate-500">
                        Class {student.className} · {student.yearGroup}
                      </p>
                    </div>
                    <span className="shrink-0 inline-flex rounded-lg border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-xs font-extrabold text-strand-systems-deep">
                      {student.code}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenStudentProfile(student.code)}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>Profile</span>
                    </button>
                    {onPreviewPupil && (
                      <button
                        type="button"
                        onClick={() => onPreviewPupil(student)}
                        className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                      >
                        <Award className="h-3.5 w-3.5" />
                        <span>Preview</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {filteredCodeStudents.length === 0 && (
                <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-8 text-center text-xs font-semibold text-slate-500">
                  No students matched your search.
                </p>
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden sm:block overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead className="bg-slate-50 text-xs font-extrabold uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Student</th>
                    <th className="px-3 py-2.5">Class</th>
                    <th className="px-3 py-2.5">Login Code</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredCodeStudents.slice(0, 60).map((student) => (
                    <tr key={student.code} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2 font-bold text-slate-900">
                        {student.displayName}
                      </td>
                      <td className="px-3 py-2 font-semibold text-slate-600">
                        {student.className} · {student.yearGroup}
                      </td>
                      <td className="px-3 py-2">
                        <span className="inline-flex rounded-lg border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono font-extrabold text-strand-systems-deep">
                          {student.code}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenStudentProfile(student.code)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
                          >
                            <UserCheck className="h-3 w-3" />
                            <span>Profile</span>
                          </button>
                          {onPreviewPupil && (
                            <button
                              type="button"
                              onClick={() => onPreviewPupil(student)}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                            >
                              <Award className="h-3 w-3" />
                              <span>Preview</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredCodeStudents.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-500 font-semibold">
                        No students matched your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {filteredCodeStudents.length > 60 && (
              <p className="text-xs font-semibold text-slate-500">
                Showing first 60 of {filteredCodeStudents.length} students. Use Print Login &amp; QR Cards to view or print full class lists.
              </p>
            )}
          </section>
        )}

        {subTab === 'send' && (
          <SendPassportManagerPanel
            actorName={actorName}
            isAdmin={isAdmin}
            assignedClasses={assignedClasses}
          />
        )}
        {subTab === 'transition' && <Ks2TransitionPassportPanel actorName={actorName} />}
        {subTab === 'homework' && <HomeworkTrackerPanel teacherName={actorName} />}
        {subTab === 'seating' && (
          <div className="space-y-5">
            <CoverTeacherPackPanel />
            <InterventionGroupBuilderPanel onOpenStudentProfile={onOpenStudentProfile} />
            <LabSeatingPlanPanel />
          </div>
        )}
        {subTab === 'behaviour' && (
          <BehaviourAndFeedbackHub
            isAdmin={isAdmin}
            assignedClasses={assignedClasses}
          />
        )}
        {subTab === 'stars' && <TeacherAdminHubTab />}
        {subTab === 'logs' && (
          <PupilActivityLogsPanel actorName={actorName} isAdmin={isAdmin} />
        )}
      </Suspense>
    </div>
  );
}
