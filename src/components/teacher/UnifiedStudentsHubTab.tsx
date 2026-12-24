import {
  Activity,
  ArrowRightLeft,
  Award,
  KeyRound,
  LayoutGrid,
  MessageSquareHeart,
  Printer,
  Search,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { lazy, Suspense, useMemo, useState } from 'react';
import { useScrollToTop } from '../../hooks/useScrollToTop';
import { useAfLDatabase } from '../../services/dataService';
import type { Student } from '../../types/afl';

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

export type StudentsHubSubTab =
  | 'roster'
  | 'manage'
  | 'codes'
  | 'seating'
  | 'behaviour'
  | 'stars'
  | 'logs';

interface UnifiedStudentsHubTabProps {
  actorName: string;
  isAdmin: boolean;
  initialSubTab?: StudentsHubSubTab;
  onOpenStudentProfile: (studentCode: string, focusLessonId?: string) => void;
  onOpenPupilCodesModal: () => void;
  onPreviewPupil?: (student: Student) => void;
}

const SUB_TABS: Array<{
  id: StudentsHubSubTab;
  label: string;
  shortLabel: string;
  icon: typeof Users;
}> = [
  { id: 'roster', label: 'Class List & Profiles', shortLabel: 'Class List', icon: Users },
  { id: 'manage', label: 'Manage, Transfer & Promote', shortLabel: 'Manage', icon: ArrowRightLeft },
  { id: 'codes', label: 'Login Codes & QR', shortLabel: 'Codes & QR', icon: KeyRound },
  { id: 'seating', label: 'Lab Seating', shortLabel: 'Seating', icon: LayoutGrid },
  { id: 'behaviour', label: 'Behaviour & Praise', shortLabel: 'Behaviour', icon: MessageSquareHeart },
  { id: 'stars', label: 'Stars & House Points', shortLabel: 'Stars', icon: Sparkles },
  { id: 'logs', label: 'Home Mode & Logs', shortLabel: 'Activity Logs', icon: Activity },
];

export function UnifiedStudentsHubTab({
  actorName,
  isAdmin,
  initialSubTab = 'roster',
  onOpenStudentProfile,
  onOpenPupilCodesModal,
  onPreviewPupil,
}: UnifiedStudentsHubTabProps) {
  const db = useAfLDatabase();
  const [subTab, setSubTab] = useState<StudentsHubSubTab>(initialSubTab);
  const [codeSearch, setCodeSearch] = useState('');
  const [classFilter, setClassFilter] = useState<string>('ALL');

  useScrollToTop([subTab]);

  const activeStudents = useMemo(
    () =>
      db.students
        .filter((s) => s.active)
        .sort(
          (a, b) =>
            a.className.localeCompare(b.className, undefined, { numeric: true }) ||
            a.displayName.localeCompare(b.displayName)
        ),
    [db.students]
  );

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
    <div className="space-y-5 min-w-0">
      {/* Unified Students Hub Header */}
      <section className="house-card-blue bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#2554D4] text-white">
              <Users className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-black text-[#111827] leading-tight">
                Students — All Pupil Settings &amp; Management
              </h2>
              <p className="text-xs sm:text-sm text-[#475467]">
                Class lists, student profiles, printable QR login cards, lab seating, behaviour, stars, and home activity logs in one place.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
            <span className="rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1 text-[#1E3A8A]">
              {activeStudents.length} Active Students
            </span>
            <span className="rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-emerald-900">
              {classList.length} Classes
            </span>
            <span className="rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-amber-900">
              {totalBehaviourLogs} Behaviour Notes
            </span>
            <span className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-700">
              {totalHomeLogs} Home Logs
            </span>
          </div>
        </div>

        {/* Clean Responsive Sub-Tab Bar */}
        <div
          role="tablist"
          aria-label="Students hub sections"
          className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-3"
        >
          {SUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition-all ${
                  active
                    ? 'border-[#2554D4] bg-[#2554D4] text-white shadow-xs'
                    : 'border-slate-200 bg-slate-50/80 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="sm:hidden">{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Sub-Tab Workspace */}
      <Suspense
        fallback={
          <div className="studio-card p-8 text-center text-sm font-semibold text-slate-500">
            Loading student workspace…
          </div>
        }
      >
        {subTab === 'roster' && (
          <AnalyticsRosterTab onOpenStudentProfile={onOpenStudentProfile} />
        )}

        {subTab === 'manage' && (
          <StudentOperationsPanel onOpenStudentProfile={onOpenStudentProfile} />
        )}

        {subTab === 'codes' && (
          <section className="studio-card p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h3 className="font-display text-base sm:text-lg font-extrabold text-[#111827]">
                  Student Login Codes &amp; Printable QR Cards
                </h3>
                <p className="text-xs text-[#475467]">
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
                <input
                  type="text"
                  value={codeSearch}
                  onChange={(e) => setCodeSearch(e.target.value)}
                  placeholder="Search name or code..."
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-[#2554D4] focus:outline-none"
                />
              </label>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                aria-label="Filter students by class"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-[#2554D4] focus:outline-none"
              >
                <option value="ALL">All Classes ({activeStudents.length})</option>
                {classList.map((cls) => (
                  <option key={cls} value={cls}>
                    Class {cls}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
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
                        <span className="inline-flex rounded-lg border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono font-extrabold text-[#1E3A8A]">
                          {student.code}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenStudentProfile(student.code)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                          >
                            <UserCheck className="h-3 w-3" />
                            <span>Profile</span>
                          </button>
                          {onPreviewPupil && (
                            <button
                              type="button"
                              onClick={() => onPreviewPupil(student)}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100"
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

        {subTab === 'seating' && <LabSeatingPlanPanel />}
        {subTab === 'behaviour' && <BehaviourAndFeedbackHub />}
        {subTab === 'stars' && <TeacherAdminHubTab />}
        {subTab === 'logs' && (
          <PupilActivityLogsPanel actorName={actorName} isAdmin={isAdmin} />
        )}
      </Suspense>
    </div>
  );
}
