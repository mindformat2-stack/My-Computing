import {
  BookOpen,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  MessageSquareHeart,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getEffectiveTermContext } from '../../data/academicCalendar';
import type { AfLDatabase, Student, YearGroup } from '../../types/afl';
import {
  computePupilTermAverage,
  computePupilUnitMetrics,
  escapeCsvCell,
  formatPracticalRubricLabel,
  generateBritishReportComment,
  getAttainmentBand,
} from '../../utils/aflHelpers';
import {
  computeHomeEngagementByClass,
  computePupilAwardsProfile,
  computePupilStrandProfile,
  computePupilTermProgression,
  computeWholeSchoolStrandMatrix,
  computeWholeSchoolTermComparison,
  generateParentSummaryText,
} from '../../utils/awardsAndLabHelpers';
import { PrismSelect } from '../shared/PrismSelect';

// ============================================================================
// 1. WHOLE-SCHOOL INSPECTION ANALYTICS (STRANDS + TERM-ON-TERM + HOME ENGAGEMENT)
// ============================================================================
export function WholeSchoolInspectionSection({
  db,
  selectedYear,
}: {
  db: AfLDatabase;
  selectedYear: 'All KS2' | YearGroup;
}) {
  const strandMatrix = useMemo(() => computeWholeSchoolStrandMatrix(db), [db]);
  const termComparison = useMemo(
    () => computeWholeSchoolTermComparison(db, selectedYear),
    [db, selectedYear]
  );
  const engagementRows = useMemo(
    () => computeHomeEngagementByClass(db, selectedYear),
    [db, selectedYear]
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 4-Strand Mastery Across KS2 */}
        <section className="studio-card p-5 space-y-3">
          <div>
            <p className="text-xs font-bold text-strand-systems-deep">Quality Assurance &amp; Attainment Evidence</p>
            <h3 className="font-display text-base font-extrabold text-slate-900">
              Curriculum Strand Green Mastery (%) Across Years 3–6
            </h3>
            <p className="text-xs text-slate-600">
              Compare Computing Systems, Creating Media, Programming, and Data &amp; Information by year group.
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={strandMatrix} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="yearGroup" tick={{ fontSize: 12, fill: '#334155', fontWeight: 600 }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip formatter={(val) => `${val ?? 0}%`} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Systems" fill="#2554D4" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Media" fill="#E04E32" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Coding" fill="#0F8B6D" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Data" fill="#D98A16" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Term-on-Term Progress Comparison */}
        <section className="studio-card p-5 space-y-3">
          <div>
            <p className="text-xs font-bold text-emerald-800">Longitudinal Progress</p>
            <h3 className="font-display text-base font-extrabold text-slate-900">
              Term-on-Term Attainment Shift ({selectedYear})
            </h3>
            <p className="text-xs text-slate-600">
              Tracks Green mastery % and average lesson mini-game accuracy from Term 1 through Term 3.
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={termComparison} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="term" tick={{ fontSize: 12, fill: '#334155', fontWeight: 600 }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip formatter={(val) => `${val ?? 0}%`} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="greenPct" name="Green Mastery %" fill="#16a34a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="amberPct" name="Amber %" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="avgQuizPct" name="Avg Mini-Game %" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Home Learning & Teaching Aid Engagement Tracker */}
      <section className="studio-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-strand-systems-deep" />
            <div>
              <h3 className="font-display text-base font-extrabold text-slate-900">
                Home Learning, Teaching Aids &amp; Sprint Engagement ({selectedYear})
              </h3>
              <p className="text-xs text-slate-600">
                Monitor which classes actively open assigned Presentations / Help Packs and complete Magic Word Sprints.
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
              <tr>
                <th className="px-4 py-3">Class</th>
                <th className="px-4 py-3 text-center">Active Pupils</th>
                <th className="px-4 py-3 text-center">Aids Opened</th>
                <th className="px-4 py-3 text-center">Open Rate</th>
                <th className="px-4 py-3 text-center">Sprint Players</th>
                <th className="px-4 py-3 text-center">Teacher Stars</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 tabular-nums">
              {engagementRows.map((row) => (
                <tr key={row.className} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-bold text-slate-900">
                    {row.className}{' '}
                    <span className="font-normal text-slate-500">· {row.yearGroup}</span>
                  </td>
                  <td className="px-4 py-2.5 text-center font-mono font-semibold text-slate-800">
                    {row.activePupilsCount}/{row.pupilCount}
                  </td>
                  <td className="px-4 py-2.5 text-center font-mono text-slate-700">
                    {row.openedAidsTotal}/{row.assignedAidsTotal}
                  </td>
                  <td className="px-4 py-2.5 text-center font-mono font-bold text-strand-systems-deep">
                    {row.assignedAidsTotal > 0 ? `${row.aidOpenRatePct}%` : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-center font-mono text-slate-800">
                    {row.sprintPlayersCount}
                  </td>
                  <td className="px-4 py-2.5 text-center font-mono font-bold text-amber-800">
                    {row.awardsCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// 2. INDIVIDUAL PUPIL DEEP-DIVE (STRAND RADAR + TERM PROGRESS + PARENT SNAPSHOT)
// ============================================================================
export function IndividualPupilDeepDivePanel({
  db,
  student,
}: {
  db: AfLDatabase;
  student: Student;
}) {
  const [copiedParent, setCopiedParent] = useState(false);

  const strandProfile = useMemo(() => computePupilStrandProfile(db, student), [db, student]);
  const termProgress = useMemo(() => computePupilTermProgression(db, student), [db, student]);
  const awardsProfile = useMemo(() => computePupilAwardsProfile(db, student), [db, student]);
  const parentSummary = useMemo(() => generateParentSummaryText(db, student), [db, student]);

  const handleCopyParent = async () => {
    try {
      await navigator.clipboard.writeText(parentSummary);
      setCopiedParent(true);
      window.setTimeout(() => setCopiedParent(false), 2400);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* 4-Strand Mastery Radar */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="font-display text-sm font-extrabold text-slate-900">
                4-Strand Computing Mastery Radar
              </h4>
              <p className="text-xs text-slate-600">
                Systems, Creating Media, Programming &amp; Data ({student.yearGroup})
              </p>
            </div>
            <span className="font-mono text-xs font-bold text-strand-systems-deep">
              Lv {awardsProfile.rank.level} · {awardsProfile.rank.title}
            </span>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="72%" data={strandProfile}>
                <PolarGrid stroke="#cbd5e1" />
                <PolarAngleAxis dataKey="shortLabel" tick={{ fontSize: 12, fill: '#1e293b', fontWeight: 700 }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} />
                <Radar
                  name={student.displayName}
                  dataKey="masteryPct"
                  stroke="#3730a3"
                  fill="#4f46e5"
                  fillOpacity={0.35}
                />
                <Tooltip formatter={(val) => `${val ?? 0}% mastery`} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Term 1 -> Term 2 -> Term 3 Growth Chart */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="font-display text-sm font-extrabold text-slate-900">
                Term-on-Term Progress Timeline
              </h4>
              <p className="text-xs text-slate-600">
                Green RAG % &amp; Mini-Game accuracy across Terms 1–3
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800">
              <TrendingUp className="h-3.5 w-3.5" />
              {awardsProfile.stats.levelledUpCount} Level-Ups
            </span>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={termProgress} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="term" tick={{ fontSize: 12, fill: '#334155', fontWeight: 600 }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip formatter={(val) => `${val ?? 0}%`} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="greenPct" name="Green RAG %" fill="#16a34a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="quizAvgPct" name="Mini-Game %" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Parent-Evening One-Click Summary Card */}
      <section className="rounded-xl border-2 border-blue-200 bg-strand-systems-tint/50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquareHeart className="h-4 w-4 text-strand-systems-deep" />
            <div>
              <h4 className="font-display text-sm font-extrabold text-strand-systems-deep">
                Parent-Evening Snapshot &amp; Quick Message
              </h4>
              <p className="text-xs text-slate-600">
                Ready to paste into school email, Seesaw, ClassDojo, or share at Parents’ Evening.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyParent}
            className="studio-btn-accent py-1.5 text-xs no-print"
          >
            {copiedParent ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedParent ? 'Copied for Parents!' : 'Copy Parent Summary'}</span>
          </button>
        </div>
        <pre className="whitespace-pre-wrap rounded-xl border border-blue-200/80 bg-white p-3.5 font-sans text-xs leading-relaxed text-slate-800">
          {parentSummary}
        </pre>
      </section>
    </div>
  );
}

// ============================================================================
// 3. BULK CLASS REPORT COMMENT GENERATOR & MIS CSV EXPORTER
// ============================================================================
export function BulkClassReportCommentsPanel({ db }: { db: AfLDatabase }) {
  const [yearFilter, setYearFilter] = useState<YearGroup>('Year 3');
  const [termFilter, setTermFilter] = useState<'All Terms' | 'Term 1' | 'Term 2' | 'Term 3'>(
    () => getEffectiveTermContext(db.settings.schedule).currentTerm
  );

  const classesInYear = useMemo(() => {
    const set = new Set<string>();
    db.students
      .filter((s) => s.active && s.yearGroup === yearFilter)
      .forEach((s) => set.add(s.className));
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [db.students, yearFilter]);

  const [classFilter, setClassFilter] = useState<string>('');
  const activeClass = classesInYear.includes(classFilter) ? classFilter : classesInYear[0] ?? '';

  const rows = useMemo(() => {
    const pupils = db.students
      .filter((s) => s.active && s.className === activeClass)
      .sort((a, b) => a.displayName.localeCompare(b.displayName));

    const scopeUnits = db.units.filter(
      (u) =>
        !u.isArchived &&
        u.yearGroup === yearFilter &&
        (termFilter === 'All Terms' || u.term === termFilter)
    );

    return pupils.map((student) => {
      const unitSummaries = scopeUnits.map((u) => {
        const m = computePupilUnitMetrics(
          student.code,
          u.id,
          db.lessons,
          db.assessments,
          db.gameScores
        );
        return { unit: u, metrics: m };
      });

      const bestEntry = [...unitSummaries].sort(
        (a, b) => (b.metrics.unitAvgPct ?? -1) - (a.metrics.unitAvgPct ?? -1)
      )[0];

      const termAvg = computePupilTermAverage(
        student.code,
        termFilter,
        db.units,
        db.assessments,
        db.gameScores
      );

      const exceedingCount = unitSummaries.reduce((acc, u) => acc + u.metrics.exceedingCount, 0);
      const levelledUpCount = unitSummaries.reduce((acc, u) => acc + u.metrics.levelledUpCount, 0);
      const verifiedGreenCount = unitSummaries.reduce(
        (acc, u) => acc + u.metrics.verifiedGreenCount,
        0
      );
      const ragCounts = unitSummaries.reduce(
        (acc, u) => ({
          red: acc.red + u.metrics.ragCounts.red,
          amber: acc.amber + u.metrics.ragCounts.amber,
          green: acc.green + u.metrics.ragCounts.green,
          unrated: acc.unrated + u.metrics.ragCounts.unrated,
        }),
        { red: 0, amber: 0, green: 0, unrated: 0 }
      );
      const band = getAttainmentBand(termAvg, exceedingCount);
      const awards = computePupilAwardsProfile(db, student);
      const primaryUnit = bestEntry?.unit ?? scopeUnits[0];
      const teacherNote = primaryUnit
        ? db.teacherNotes.find(
            (n) => n.studentCode === student.code && n.unitId === primaryUnit.id
          )
        : undefined;

      const comment = primaryUnit
        ? generateBritishReportComment({
            student,
            unit: primaryUnit,
            unitAvgPct: bestEntry?.metrics.unitAvgPct ?? termAvg,
            termAvgPct: termAvg,
            ragCounts,
            verifiedGreenCount,
            levelledUpCount,
            exceedingCount,
            teacherNote,
          })
        : `${student.displayName.split(' ')[0]} is ready to begin upcoming ${yearFilter} Computing units.`;

      return {
        student,
        band,
        termAvg,
        rankLabel: `Lv ${awards.rank.level} ${awards.rank.title}`,
        badgesCount: awards.unlockedBadgeCount,
        practicalLabel: formatPracticalRubricLabel(teacherNote?.practicalLevel),
        comment,
      };
    });
  }, [db, activeClass, yearFilter, termFilter]);

  const handleExportCsv = () => {
    const header = [
      'Pupil Code',
      'Pupil Name',
      'Class',
      'Year Group',
      'Term',
      'Attainment Band',
      'Practical Work Moderation',
      'Average Score %',
      'Computing Rank',
      'Badges Unlocked',
      'End-of-Term Computing Report Comment',
    ];
    const body = rows.map((r) => [
      r.student.code,
      r.student.displayName,
      r.student.className,
      r.student.yearGroup,
      termFilter,
      r.band,
      r.practicalLabel,
      r.termAvg !== null ? `${r.termAvg}%` : 'Unassessed',
      r.rankLabel,
      String(r.badgesCount),
      r.comment,
    ]);
    const csv =
      '\uFEFF' + [header, ...body].map((line) => line.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `NIS_Computing_Report_Comments_${activeClass}_${termFilter.replace(/\s+/g, '')}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="studio-card p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-strand-systems-deep">
            <FileSpreadsheet className="h-4 w-4" />
            <span>iSAMS / SIMS / Engage Ready Bulk Exporter</span>
          </div>
          <h2 className="mt-1 font-display text-xl font-extrabold text-slate-900">
            Bulk Class End-of-Term Report Comments
          </h2>
          <p className="text-sm text-slate-600">
            Automatically builds personalised Computing report comments for every pupil in Class {activeClass} using live RAG, quiz, and level-up evidence.
          </p>
        </div>

        <button type="button" onClick={handleExportCsv} className="studio-btn-primary">
          <Download className="h-4 w-4" />
          <span>Export Class {activeClass} Comments CSV</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5 border-y border-slate-200 py-3">
        <div className="flex items-center gap-1 rounded-xl border-2 border-slate-300 bg-slate-100 p-1">
          {(['Year 3', 'Year 4', 'Year 5', 'Year 6'] as YearGroup[]).map((yg) => (
            <button
              key={yg}
              type="button"
              onClick={() => setYearFilter(yg)}
              className={`rounded-lg border px-3 py-1 text-xs font-bold whitespace-nowrap ${
                yearFilter === yg
                  ? 'border-strand-systems-deep bg-strand-systems text-white'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-strand-systems-tint'
              }`}
            >
              {yg}
            </button>
          ))}
        </div>

        <PrismSelect
          aria-label="Select class"
          value={activeClass}
          onChange={(e) => setClassFilter(e.target.value)}
          className="studio-input py-1.5 text-xs font-bold"
        >
          {classesInYear.map((c) => (
            <option key={c} value={c}>
              Class {c}
            </option>
          ))}
        </PrismSelect>

        <PrismSelect
          aria-label="Select term"
          value={termFilter}
          onChange={(e) =>
            setTermFilter(e.target.value as 'All Terms' | 'Term 1' | 'Term 2' | 'Term 3')
          }
          className="studio-input py-1.5 text-xs font-bold"
        >
          <option value="All Terms">All Terms (Full Year)</option>
          <option value="Term 1">Term 1</option>
          <option value="Term 2">Term 2</option>
          <option value="Term 3">Term 3</option>
        </PrismSelect>

        <span className="ml-auto text-xs font-bold text-slate-600 tabular-nums">
          {rows.length} pupils ready
        </span>
      </div>

      {/* Preview Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
            <tr>
              <th className="px-3 py-3 w-44">Pupil</th>
              <th className="px-3 py-3 w-36">Attainment &amp; Rank</th>
              <th className="px-3 py-3">Generated End-of-Term Report Comment</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.map((r) => (
              <tr key={r.student.code} className="align-top hover:bg-slate-50/70">
                <td className="px-3 py-3">
                  <p className="font-bold text-slate-900">{r.student.displayName}</p>
                  <p className="font-mono text-xs text-slate-500">{r.student.code}</p>
                </td>
                <td className="px-3 py-3 tabular-nums">
                  <p className="font-bold text-strand-systems-deep">{r.band}</p>
                  <p className="text-xs text-slate-600">
                    {r.termAvg !== null ? `${r.termAvg}% avg` : 'Unassessed'} · {r.rankLabel}
                  </p>
                  {r.practicalLabel !== 'Not Moderated' && (
                    <p className="text-xs font-semibold text-emerald-800">
                      Practical: {r.practicalLabel}
                    </p>
                  )}
                </td>
                <td className="px-3 py-3 text-xs leading-relaxed text-slate-700">{r.comment}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
