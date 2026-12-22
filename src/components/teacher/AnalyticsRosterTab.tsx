import {
  Check,
  Copy,
  Diamond,
  Download,
  FileText,
  Minus,
  Monitor,
  Printer,
  TrendingDown,
  TrendingUp,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { PracticalRubricLevel, Student, TermId, TrendDirection, YearGroup } from '../../types/afl';
import {
  computePupilTermAverage,
  computePupilTermMarkOutOf25,
  computePupilUnitMetrics,
  escapeCsvCell,
  formatPracticalRubricLabel,
  formatTermMark25,
  generateBritishReportComment,
  parseRosterCsv,
} from '../../utils/aflHelpers';
import { printDomElement } from '../../utils/printHelper';
import { LabSeatingPlanPanel } from './LabSeatingPlanPanel';
import { StrandRagBreakdownChart } from './StrandRagBreakdownChart';
import { YearGroupRagChart } from './YearGroupRagChart';

const YEAR_OPTIONS: Array<'All Years' | YearGroup> = [
  'All Years',
  'Year 3',
  'Year 4',
  'Year 5',
  'Year 6',
];

interface AnalyticsRosterTabProps {
  onOpenStudentProfile?: (studentCode: string) => void;
}

export function AnalyticsRosterTab({ onOpenStudentProfile }: AnalyticsRosterTabProps = {}) {
  const db = useAfLDatabase();
  const [rosterView, setRosterView] = useState<'markbook' | 'seating'>('markbook');
  const [selectedYear, setSelectedYear] = useState<'All Years' | YearGroup>('Year 3');
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [selectedTerm, setSelectedTerm] = useState<string>('Term 2');
  const [selectedUnitId, setSelectedUnitId] = useState<string>('');

  // Automated Report Comment Draft modal
  const [commentModal, setCommentModal] = useState<{
    student: Student;
    draft: string;
  } | null>(null);
  const [copiedComment, setCopiedComment] = useState(false);

  // Roster Bulk CSV import
  const [csvText, setCsvText] = useState('');
  const [csvStatus, setCsvStatus] = useState<{
    addedStudents: Student[];
    errors: string[];
  } | null>(null);

  // Print Class Code Cards modal
  const [showPrintCards, setShowPrintCards] = useState(false);
  const printCardsRef = useRef<HTMLDivElement | null>(null);

  useLockBodyScroll(Boolean(commentModal) || showPrintCards);

  const availableTerms = useMemo(() => {
    const terms = new Set(db.units.map((u) => u.term));
    return ['All Terms', ...Array.from(terms).sort()];
  }, [db.units]);

  const availableClasses = useMemo(() => {
    const map = new Map<string, YearGroup>();
    db.students.forEach((s) => map.set(s.className, s.yearGroup));
    db.classStates.forEach((c) => map.set(c.className, c.yearGroup));
    return Array.from(map.entries())
      .filter(([, yr]) => selectedYear === 'All Years' || yr === selectedYear)
      .map(([className, yearGroup]) => ({ className, yearGroup }))
      .sort((a, b) => a.className.localeCompare(b.className, undefined, { numeric: true }));
  }, [db.students, db.classStates, selectedYear]);

  useEffect(() => {
    if (availableClasses.length === 0) {
      setSelectedClass('');
      return;
    }
    if (!availableClasses.some((c) => c.className === selectedClass)) {
      setSelectedClass(availableClasses[0].className);
    }
  }, [availableClasses, selectedClass]);

  const classPupils = useMemo(
    () =>
      db.students
        .filter((s) => s.className === selectedClass)
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [db.students, selectedClass]
  );

  const activeClassPupils = useMemo(() => classPupils.filter((p) => p.active), [classPupils]);

  const classSeats = useMemo(() => {
    const raw = db.settings.schedule.labSeatingPlans?.[selectedClass] ?? [];
    return Array.from({ length: 25 }, (_, i) => (raw[i] ?? '').trim());
  }, [db.settings.schedule.labSeatingPlans, selectedClass]);

  const pcByStudentCode = useMemo(() => {
    const map = new Map<string, number>();
    classSeats.forEach((code, idx) => {
      if (code) map.set(code, idx + 1);
    });
    return map;
  }, [classSeats]);

  const selectedClassYear = useMemo(
    () => availableClasses.find((c) => c.className === selectedClass)?.yearGroup,
    [availableClasses, selectedClass]
  );

  // Strictly scope units to the selected class's year group and selected term
  const availableUnitsForClass = useMemo(() => {
    return db.units.filter(
      (u) =>
        !u.isArchived &&
        (!selectedClassYear || u.yearGroup === selectedClassYear) &&
        (selectedTerm === 'All Terms' || u.term === selectedTerm)
    );
  }, [db.units, selectedClassYear, selectedTerm]);

  useEffect(() => {
    if (availableUnitsForClass.length === 0) {
      setSelectedUnitId('');
      return;
    }
    if (!availableUnitsForClass.some((u) => u.id === selectedUnitId)) {
      const cs = db.classStates.find((c) => c.className === selectedClass);
      const classActiveMatch = availableUnitsForClass.find((u) => u.id === cs?.activeUnitId);
      setSelectedUnitId(classActiveMatch?.id ?? availableUnitsForClass[0].id);
    }
  }, [availableUnitsForClass, selectedUnitId, db.classStates, selectedClass]);

  const activeUnit = useMemo(() => {
    const picked = availableUnitsForClass.find((u) => u.id === selectedUnitId);
    if (picked) return picked;
    const cs = db.classStates.find((c) => c.className === selectedClass);
    if (cs) {
      const u = db.units.find((unit) => unit.id === cs.activeUnitId);
      if (u) return u;
    }
    return db.units.find((u) => !u.isArchived && u.yearGroup === selectedClassYear) ?? db.units[0];
  }, [availableUnitsForClass, selectedUnitId, db.classStates, db.units, selectedClass, selectedClassYear]);

  const unitLessons = useMemo(() => {
    if (!activeUnit) return [];
    return db.lessons
      .filter((l) => l.unitId === activeUnit.id)
      .sort((a, b) => a.lessonNumber - b.lessonNumber);
  }, [db.lessons, activeUnit]);

  const pupilRows = useMemo(() => {
    if (!activeUnit) return [];
    return activeClassPupils.map((student) => {
      const unitMetrics = computePupilUnitMetrics(
        student.code,
        activeUnit.id,
        db.lessons,
        db.assessments,
        db.gameScores
      );
      const termAvgPct = computePupilTermAverage(
        student.code,
        selectedTerm,
        db.units,
        db.assessments,
        db.gameScores
      );
      const teacherNote = db.teacherNotes.find(
        (n) => n.studentCode === student.code && n.unitId === activeUnit.id
      );
      const termMarkInfo = computePupilTermMarkOutOf25({
        studentCode: student.code,
        term: selectedTerm,
        units: db.units,
        assessments: db.assessments,
        gameScores: db.gameScores,
        teacherNotes: db.teacherNotes,
        termMarkOverrides: db.settings.schedule.termMarkOverrides,
      });
      return { student, unitMetrics, termAvgPct, teacherNote, termMarkInfo };
    });
  }, [activeClassPupils, activeUnit, db, selectedTerm]);

  const handleOpenDraftComment = (row: (typeof pupilRows)[number]) => {
    if (!activeUnit) return;
    const draft = generateBritishReportComment({
      student: row.student,
      unit: activeUnit,
      unitAvgPct: row.unitMetrics.unitAvgPct,
      termAvgPct: row.termAvgPct,
      ragCounts: row.unitMetrics.ragCounts,
      verifiedGreenCount: row.unitMetrics.verifiedGreenCount,
      levelledUpCount: row.unitMetrics.levelledUpCount,
      exceedingCount: row.unitMetrics.exceedingCount,
      teacherNote: row.teacherNote,
    });
    setCopiedComment(false);
    setCommentModal({ student: row.student, draft });
  };

  const handleCopyComment = async () => {
    if (!commentModal) return;
    try {
      await navigator.clipboard.writeText(commentModal.draft);
      setCopiedComment(true);
      window.setTimeout(() => setCopiedComment(false), 2000);
    } catch {
      // Fallback selection copy
      const ta = document.createElement('textarea');
      ta.value = commentModal.draft;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedComment(true);
      window.setTimeout(() => setCopiedComment(false), 2000);
    }
  };

  // ===================== ONE-CLICK MARKBOOK CSV EXPORT =====================
  const handleExportMarkbookCsv = () => {
    if (!activeUnit) return;
    const headers = [
      'Pupil Name',
      'Pupil Code',
      'Class',
      'Year Group',
      'Unit',
      'Initial RAG (G/A/R)',
      'Current RAG (G/A/R)',
      ...unitLessons.map((l) => `L${l.lessonNumber} Score (First/Best)`),
      'Unit Average (%)',
      `${selectedTerm} Mark (/25 · Practical)`,
      'Exceeding Diamonds',
      'Practical Work Moderation',
      'Teacher Notes',
    ];

    const lines = [headers.map(escapeCsvCell).join(',')];

    for (const row of pupilRows) {
      const unitAssessments = db.assessments.filter(
        (a) => a.studentCode === row.student.code && a.unitId === activeUnit.id && !a.absent
      );
      const initG = unitAssessments.filter((a) => a.initialRating === 'green').length;
      const initA = unitAssessments.filter((a) => a.initialRating === 'amber').length;
      const initR = unitAssessments.filter((a) => a.initialRating === 'red').length;

      const curG = row.unitMetrics.ragCounts.green;
      const curA = row.unitMetrics.ragCounts.amber;
      const curR = row.unitMetrics.ragCounts.red;

      const lessonCells = unitLessons.map((l) => {
        const entry = row.unitMetrics.lessonScoreMap[l.id];
        if (!entry) return '—';
        if (entry.absent) return 'Absent';
        if (!entry.score) return '—';
        return `${entry.score.firstScorePct}% / ${entry.score.bestScorePct}%`;
      });

      const csvRow = [
        row.student.displayName,
        row.student.code,
        row.student.className,
        row.student.yearGroup,
        activeUnit.title,
        `${initG}G / ${initA}A / ${initR}R`,
        `${curG}G / ${curA}A / ${curR}R`,
        ...lessonCells,
        row.unitMetrics.unitAvgPct !== null ? `${row.unitMetrics.unitAvgPct}%` : '—',
        formatTermMark25(row.termMarkInfo.mark),
        row.unitMetrics.exceedingCount,
        formatPracticalRubricLabel(row.teacherNote?.practicalLevel),
        row.teacherNote?.note ?? '',
      ];
      lines.push(csvRow.map(escapeCsvCell).join(','));
    }

    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `MyComputing_Markbook_${selectedClass.replace(/\s+/g, '_')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // ===================== CSV ROSTER TEMPLATE, EXPORT & IMPORT =====================
  const handleDownloadPupilTemplate = () => {
    const templateRows = [
      ['FirstName', 'LastName', 'Class', 'YearGroup', 'Code'],
      ['Hannah', 'Wilson', '3B', 'Year 3', ''],
      ['Kieran', 'Davies', '4C', 'Year 4', ''],
      ['Layla', 'Ahmed', '5G', 'Year 5', ''],
      ['Youssef', 'Kamil', '6S', 'Year 6', 'W09999'],
    ];
    // Prepend UTF-8 BOM so Excel opens columns cleanly without encoding issues
    const csvContent = '\uFEFF' + templateRows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'NIS_West_Bay_Pupil_Upload_Template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportRosterCodesCsv = () => {
    const headers = ['Pupil Name', 'Pupil Code', 'Class', 'Year Group', 'Status'];
    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...classPupils.map((p) =>
        [p.displayName, p.code, p.className, p.yearGroup, p.active ? 'Active' : 'Inactive']
          .map(escapeCsvCell)
          .join(',')
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `MyComputing_Pupil_Codes_${selectedClass.replace(/\s+/g, '_')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCsvFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
        setCsvStatus(null);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImportRoster = () => {
    const { rows, errors } = parseRosterCsv(csvText);
    const addedStudents = rows.length > 0 ? dataService.bulkAddStudents(rows) : [];
    if (addedStudents.length > 0) {
      setCsvText('');
    }
    setCsvStatus({ addedStudents, errors });
  };

  return (
    <div className="space-y-6">
      {/* Symmetrical Top View Switcher: Markbook & Roster vs 25-PC Seating Plans */}
      <div className="studio-card p-2 no-print">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setRosterView('markbook')}
            className={`${rosterView === 'markbook' ? 'studio-tab-active' : 'studio-tab-inactive'} h-10 w-full justify-center text-xs sm:text-sm`}
          >
            <FileText className="h-4 w-4 shrink-0" />
            <span className="truncate">Markbook &amp; Class List</span>
          </button>
          <button
            type="button"
            onClick={() => setRosterView('seating')}
            className={`${rosterView === 'seating' ? 'studio-tab-active' : 'studio-tab-inactive'} h-10 w-full justify-center text-xs sm:text-sm`}
          >
            <Monitor className="h-4 w-4 shrink-0" />
            <span className="truncate">25-PC Seating Plans (All Classes)</span>
          </button>
        </div>
      </div>

      {rosterView === 'seating' ? (
        <LabSeatingPlanPanel initialClassName={selectedClass} />
      ) : (
        <div className="space-y-8">
      {/* ======================== VISUAL CHART: RAG DISTRIBUTION BY YEAR GROUP ======================== */}
      <YearGroupRagChart
        termFilter={selectedTerm}
        highlightedYear={selectedYear}
        onSelectYearGroup={(yg) => setSelectedYear(yg)}
      />

      {/* ======================== VISUAL CHART: RAG BREAKDOWN BY COMPUTING STRAND ======================== */}
      <StrandRagBreakdownChart
        termFilter={selectedTerm}
        yearFilter={selectedYear}
        classFilter={selectedClass}
      />

      {/* ======================== SECTION 1: UNIT & TERM ANALYTICS ======================== */}
      <section className="studio-card overflow-hidden no-print">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="perf-year" className="text-xs font-bold text-slate-700">
                Year
              </label>
              <select
                id="perf-year"
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value as 'All Years' | YearGroup)}
                className="studio-input py-1.5 px-3 text-sm font-semibold"
              >
                {YEAR_OPTIONS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="perf-class" className="text-xs font-bold text-slate-700">
                Class
              </label>
              <select
                id="perf-class"
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="studio-input py-1.5 px-3 text-sm font-semibold"
              >
                {availableClasses.map((c) => (
                  <option key={c.className} value={c.className}>
                    {c.className} ({c.yearGroup})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="perf-term" className="text-xs font-bold text-slate-700">
                Term
              </label>
              <select
                id="perf-term"
                value={selectedTerm}
                onChange={(e) => setSelectedTerm(e.target.value)}
                className="studio-input py-1.5 px-3 text-sm font-semibold"
              >
                {availableTerms.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            {availableUnitsForClass.length > 0 && (
              <div className="flex items-center gap-2">
                <label htmlFor="perf-unit" className="text-xs font-bold text-slate-700">
                  Unit
                </label>
                <select
                  id="perf-unit"
                  value={activeUnit?.id ?? ''}
                  onChange={(e) => setSelectedUnitId(e.target.value)}
                  className="studio-input py-1.5 px-3 text-sm font-semibold max-w-[260px]"
                >
                  {availableUnitsForClass.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowPrintCards(true)}
              className="studio-btn-secondary text-xs px-3.5 py-2 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Class Code Cards
            </button>
            <button
              type="button"
              onClick={handleExportMarkbookCsv}
              className="studio-btn-primary text-xs px-4 py-2 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Export Markbook CSV
            </button>
          </div>
        </div>

        <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-2.5 text-xs text-slate-600 space-y-1">
          <div>
            Showing <strong className="text-slate-900">{activeUnit?.title}</strong> ·{' '}
            <strong className="text-indigo-900">Whole Term Mark: 25 Marks</strong> (100% Continuous Practical Assessment · No Written Assessments).
          </div>
          <div className="text-[11px] text-slate-500">
            <strong className="text-slate-700">Practical Rubric &amp; /25 Term Mark:</strong>{' '}
            Auto-calculated from ongoing practical work (15 marks) + interactive checks (10 marks), or enter your moderated mark directly (0–25) per term.{' '}
            <strong className="text-amber-800">Emerging</strong> ·{' '}
            <strong className="text-emerald-800">Secure</strong> ·{' '}
            <strong className="text-indigo-900">Mastery</strong>.
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3 min-w-[150px]">Pupil</th>
                <th className="px-3 py-3 text-center whitespace-nowrap">RAG (G / A / R)</th>
                {unitLessons.map((l) => (
                  <th key={l.id} className="px-3 py-3 text-center whitespace-nowrap" title={l.title}>
                    L{l.lessonNumber}
                  </th>
                ))}
                <th className="px-3 py-3 text-right whitespace-nowrap">Unit Avg</th>
                <th className="px-3 py-3 text-center whitespace-nowrap">Term Mark (/25)</th>
                <th className="px-3 py-3 text-center whitespace-nowrap">Exceeding</th>
                <th className="px-3 py-3 text-center whitespace-nowrap">Practical Work</th>
                <th className="px-3 py-3 text-center whitespace-nowrap">Trend</th>
                <th className="px-5 py-3 text-right whitespace-nowrap">Report</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {pupilRows.map((row) => (
                <tr key={row.student.code} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-5 py-3">
                    {onOpenStudentProfile ? (
                      <button
                        type="button"
                        onClick={() => onOpenStudentProfile(row.student.code)}
                        className="text-left group"
                        title="Open complete Teacher Pupil Profile"
                      >
                        <div className="font-semibold text-slate-900 group-hover:text-[#2554D4] group-hover:underline">
                          {row.student.displayName}
                        </div>
                        <div className="font-mono text-[11px] text-slate-400">{row.student.code}</div>
                      </button>
                    ) : (
                      <>
                        <div className="font-semibold text-slate-900">{row.student.displayName}</div>
                        <div className="font-mono text-[11px] text-slate-400">{row.student.code}</div>
                      </>
                    )}
                  </td>

                  <td className="px-3 py-3 text-center text-xs font-mono font-semibold">
                    <span className="text-emerald-700">{row.unitMetrics.ragCounts.green}G</span>
                    <span className="mx-1 text-slate-300">/</span>
                    <span className="text-amber-700">{row.unitMetrics.ragCounts.amber}A</span>
                    <span className="mx-1 text-slate-300">/</span>
                    <span className="text-rose-700">{row.unitMetrics.ragCounts.red}R</span>
                  </td>

                  {unitLessons.map((l) => {
                    const cell = row.unitMetrics.lessonScoreMap[l.id];
                    return (
                      <td key={l.id} className="px-3 py-3 text-center font-mono text-xs">
                        {cell?.absent ? (
                          <span className="rounded bg-amber-50 px-1.5 py-0.5 font-sans text-[11px] font-medium text-amber-800">
                            Absent
                          </span>
                        ) : cell?.score ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                            {cell.score.bestScorePct}%
                            {cell.score.exceedingComplete && (
                              <Diamond className="h-3 w-3 text-sky-600" />
                            )}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                    );
                  })}

                  <td className="px-3 py-3 text-right font-mono text-sm font-bold text-slate-900">
                    {row.unitMetrics.unitAvgPct !== null ? `${row.unitMetrics.unitAvgPct}%` : '—'}
                  </td>

                  <td className="px-3 py-3 text-center font-mono text-sm font-semibold text-indigo-900">
                    {selectedTerm !== 'All Terms' ? (
                      <div className="inline-flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          max={25}
                          step={0.5}
                          aria-label={`${selectedTerm} mark out of 25 for ${row.student.displayName}`}
                          placeholder="—"
                          value={row.termMarkInfo.mark !== null ? row.termMarkInfo.mark : ''}
                          onChange={(e) => {
                            const raw = e.target.value.trim();
                            if (raw === '') {
                              dataService.savePupilTermMark(
                                row.student.code,
                                selectedTerm as TermId,
                                null
                              );
                              return;
                            }
                            const num = Number(raw);
                            if (!Number.isNaN(num)) {
                              dataService.savePupilTermMark(
                                row.student.code,
                                selectedTerm as TermId,
                                num
                              );
                            }
                          }}
                          className={`w-16 rounded-lg border px-2 py-1 text-center font-mono text-xs font-bold tabular-nums focus:border-indigo-700 focus:outline-none ${
                            row.termMarkInfo.isOverride
                              ? 'border-indigo-500 bg-indigo-50 text-indigo-950'
                              : 'border-slate-300 bg-white text-slate-900'
                          }`}
                        />
                        <span className="text-[11px] font-bold text-slate-500">/25</span>
                        {row.termMarkInfo.isOverride && (
                          <button
                            type="button"
                            onClick={() =>
                              dataService.savePupilTermMark(
                                row.student.code,
                                selectedTerm as TermId,
                                null
                              )
                            }
                            title="Reset to auto-calculated practical mark"
                            className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <span>{formatTermMark25(row.termMarkInfo.mark)}</span>
                    )}
                  </td>

                  <td className="px-3 py-3 text-center font-mono text-xs font-semibold text-sky-700">
                    {row.unitMetrics.exceedingCount > 0 ? (
                      <span className="inline-flex items-center gap-1">
                        <Diamond className="h-3.5 w-3.5" />
                        {row.unitMetrics.exceedingCount}
                      </span>
                    ) : (
                      <span className="text-slate-300">0</span>
                    )}
                  </td>

                  <td className="px-3 py-3 text-center">
                    <div
                      role="group"
                      aria-label={`Practical work moderation for ${row.student.displayName}`}
                      className="inline-flex items-center rounded-lg border border-slate-300 bg-slate-100 p-0.5 gap-0.5"
                    >
                      {(
                        [
                          { id: 'emerging', label: 'Emerging', activeCls: 'bg-amber-600 text-white' },
                          { id: 'secure', label: 'Secure', activeCls: 'bg-emerald-700 text-white' },
                          { id: 'mastery', label: 'Mastery', activeCls: 'bg-indigo-800 text-white' },
                        ] as Array<{ id: PracticalRubricLevel; label: string; activeCls: string }>
                      ).map((lvl) => {
                        const isSelected = row.teacherNote?.practicalLevel === lvl.id;
                        return (
                          <button
                            key={lvl.id}
                            type="button"
                            onClick={() => {
                              if (!activeUnit) return;
                              dataService.savePracticalModeration(
                                row.student.code,
                                activeUnit.id,
                                isSelected ? null : lvl.id
                              );
                            }}
                            aria-pressed={isSelected}
                            className={`rounded-md px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                              isSelected
                                ? lvl.activeCls
                                : 'text-slate-600 hover:bg-white hover:text-slate-900'
                            }`}
                          >
                            {lvl.label}
                          </button>
                        );
                      })}
                    </div>
                  </td>

                  <td className="px-3 py-3 text-center">
                    <TrendBadge trend={row.unitMetrics.trend} />
                  </td>

                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleOpenDraftComment(row)}
                      className="studio-btn-secondary px-3 py-1.5 text-xs"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Draft Comment
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ======================== SECTION 2: ROSTER & CODE MANAGEMENT ======================== */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start no-print">
        {/* Bulk CSV Roster Paste / Upload */}
        <div className="lg:col-span-5 studio-card p-6 space-y-4 lg:sticky lg:top-24">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Bulk Add Pupils (CSV)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Columns: <code className="font-mono text-slate-700">FirstName, LastName, Class, YearGroup, Code (optional)</code>.
              </p>
            </div>
            <UserPlus className="h-5 w-5 text-indigo-900 shrink-0" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPupilTemplate}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                Download CSV Template
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors">
                <Upload className="h-3.5 w-3.5" />
                Upload CSV File
                <input type="file" accept=".csv,text/csv" onChange={handleCsvFileUpload} className="hidden" />
              </label>
            </div>
            <button
              type="button"
              onClick={() =>
                setCsvText(
                  'FirstName,LastName,Class,YearGroup,Code\nHannah,Wilson,3B,Year 3,\nKieran,Davies,4C,Year 4,\nLayla,Ahmed,5G,Year 5,\nYoussef,Kamil,6S,Year 6,W09999'
                )
              }
              className="text-xs font-semibold text-indigo-900 hover:underline"
            >
              Load Sample Rows
            </button>
          </div>

          <div className="studio-panel px-3.5 py-2.5 text-[11px] text-slate-600 leading-relaxed">
            <strong className="text-slate-800">Pupil codes handled automatically:</strong> Leave <span className="font-mono">Code</span> blank to auto-generate typo-proof codes, or paste your school <span className="font-mono">W0xxxx</span> code in column 5. Full names appear in Teacher views; pupils see their first name only.
          </div>

          <textarea
            rows={5}
            placeholder={'FirstName,LastName,Class,YearGroup,Code\nAmelia,Jones,3B,Year 3,W04100\nLeo,Patel,4C,Year 4,'}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-indigo-900 focus:bg-white focus:outline-none"
          />

          {/* SIMS 7 Smart Roster Diff Preview */}
          {csvText.trim().length > 0 && (() => {
            const lines = csvText
              .split(/\r?\n/)
              .map((l) => l.trim())
              .filter(Boolean);
            const dataLines = lines.filter((line, idx) => {
              if (idx === 0 && /^(first|forename|name)/i.test(line)) return false;
              return true;
            });
            let newJoiners = 0;
            let preservedExisting = 0;
            const transfers: string[] = [];

            const byCode = new Map(db.students.map((s) => [s.code.toUpperCase(), s]));
            const byName = new Map(db.students.map((s) => [s.displayName.toLowerCase(), s]));

            dataLines.forEach((line) => {
              const parts = line.split(',').map((p) => p.trim());
              if (parts.length < 3) return;
              const fullName = `${parts[0]} ${parts[1]}`.trim();
              const cls = parts[2];
              const code = (parts[4] ?? '').toUpperCase();
              const match = (code && byCode.get(code)) || byName.get(fullName.toLowerCase());
              if (!match) {
                newJoiners += 1;
              } else {
                preservedExisting += 1;
                if (cls && match.className !== cls) {
                  transfers.push(`${match.displayName}: ${match.className} → ${cls}`);
                }
              }
            });

            if (dataLines.length === 0) return null;
            return (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs space-y-1.5">
                <div className="font-extrabold text-indigo-950">
                  SIMS 7 Smart Roster Diff Preview ({dataLines.length} CSV row{dataLines.length === 1 ? '' : 's'})
                </div>
                <div className="flex flex-wrap gap-2 font-mono text-[11px] font-bold">
                  <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-emerald-900">
                    +{newJoiners} New Joiner{newJoiners === 1 ? '' : 's'}
                  </span>
                  <span className="rounded-md bg-blue-100 px-2 py-0.5 text-blue-900">
                    {preservedExisting} Existing Preserved (Aviary &amp; AfL safe)
                  </span>
                  {transfers.length > 0 && (
                    <span className="rounded-md bg-amber-100 px-2 py-0.5 text-amber-950">
                      {transfers.length} Class Transfer{transfers.length === 1 ? '' : 's'}
                    </span>
                  )}
                </div>
                {transfers.length > 0 && (
                  <p className="text-[11px] text-amber-900">
                    Transfers detected: {transfers.slice(0, 4).join(' · ')}
                  </p>
                )}
              </div>
            );
          })()}

          {csvStatus && (
            <div
              className={`rounded-lg border px-3.5 py-2.5 text-xs space-y-2 ${
                csvStatus.errors.length > 0
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900'
              }`}
            >
              {csvStatus.addedStudents.length > 0 && (
                <div>
                  <p className="font-semibold">
                    Added {csvStatus.addedStudents.length} pupil
                    {csvStatus.addedStudents.length === 1 ? '' : 's'} with login codes:
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {csvStatus.addedStudents.slice(0, 8).map((st) => (
                      <span
                        key={st.code}
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-white px-2 py-0.5 text-[11px] text-slate-800"
                      >
                        <span>{st.displayName}</span>
                        <strong className="font-mono text-indigo-800">{st.code}</strong>
                      </span>
                    ))}
                    {csvStatus.addedStudents.length > 8 && (
                      <span className="text-[11px] text-emerald-800 self-center">
                        +{csvStatus.addedStudents.length - 8} more in Class Roster
                      </span>
                    )}
                  </div>
                </div>
              )}
              {csvStatus.errors.map((err, i) => (
                <p key={i}>{err}</p>
              ))}
            </div>
          )}

          <button
            type="button"
            disabled={!csvText.trim()}
            onClick={handleImportRoster}
            className="studio-btn-primary w-full py-2.5 text-xs"
          >
            Generate Typo-Proof Codes &amp; Add to Roster
          </button>
        </div>

        {/* Class Roster List */}
        <div className="lg:col-span-7 studio-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Class Roster — {selectedClass} ({classPupils.length})
              </h3>
              <p className="text-xs text-slate-500">
                Manage pupil login codes and active status.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleExportRosterCodesCsv}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-indigo-900 hover:underline"
              >
                <Download className="h-3.5 w-3.5" />
                Export Codes CSV
              </button>
              <button
                type="button"
                onClick={() => setShowPrintCards(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-900 hover:underline"
              >
                <Printer className="h-3.5 w-3.5" />
                A4 Cut-Out Cards
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
            {classPupils.map((pupil) => {
              const assignedPc = pcByStudentCode.get(pupil.code) ?? 0;
              return (
                <div
                  key={pupil.code}
                  className="flex items-center justify-between gap-2 sm:gap-3 px-4 sm:px-5 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-xs sm:text-sm font-bold text-indigo-900 tabular-nums shrink-0">
                      {pupil.code}
                    </span>
                    <span
                      className={`truncate ${
                        pupil.active ? 'font-medium text-slate-900' : 'text-slate-400 line-through'
                      }`}
                    >
                      {pupil.displayName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {pupil.active && selectedClass && (
                      <select
                        aria-label={`Assign PC number to ${pupil.displayName}`}
                        value={assignedPc ? String(assignedPc) : ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) {
                            dataService.clearStudentPcAssignment(selectedClass, pupil.code);
                          } else {
                            dataService.assignStudentToPc(selectedClass, Number(val), pupil.code);
                          }
                        }}
                        className={`h-8 w-24 rounded-lg border px-2 font-mono text-xs font-bold focus:border-[#2554D4] focus:outline-none ${
                          assignedPc
                            ? 'border-[#2554D4]/45 bg-[#2554D4]/8 text-[#1B3FA8]'
                            : 'border-slate-200 bg-slate-50 text-slate-600'
                        }`}
                      >
                        <option value="">No PC</option>
                        {Array.from({ length: 25 }, (_, i) => i + 1).map((pcNum) => (
                          <option key={pcNum} value={String(pcNum)}>
                            PC {String(pcNum).padStart(2, '0')}
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => dataService.toggleStudentActive(pupil.code, !pupil.active)}
                      className={`h-8 rounded-md border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        pupil.active
                          ? 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      }`}
                    >
                      {pupil.active ? 'Deactivate' : 'Reactivate'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
        </div>
      )}

      {/* ======================== AUTOMATED REPORT COMMENT MODAL ======================== */}
      {commentModal && activeUnit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-2 sm:p-4 backdrop-blur-xs no-print"
          onClick={() => setCommentModal(null)}
        >
          <div
            className="studio-card max-h-[92dvh] w-full max-w-xl overflow-y-auto overscroll-contain p-4 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                  Report Comment — {commentModal.student.displayName}
                </h3>
                <p className="text-xs text-slate-500 truncate">{activeUnit.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setCommentModal(null)}
                aria-label="Close report comment modal"
                className="studio-btn-secondary p-1.5 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <textarea
              rows={5}
              value={commentModal.draft}
              onChange={(e) => setCommentModal({ ...commentModal, draft: e.target.value })}
              className="studio-input mt-4 w-full leading-relaxed"
            />

            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setCommentModal(null)}
                className="studio-btn-secondary"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleCopyComment}
                className="studio-btn-primary"
              >
                {copiedComment ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedComment ? 'Copied to Clipboard!' : 'Copy Comment'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================== PRINT CLASS CODE CARDS (MINIMAL-INK A4 CUT-OUT GRID) ======================== */}
      {showPrintCards && (
        <div
          className="print-sheet-wrapper fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2 sm:p-4 backdrop-blur-xs"
          onClick={() => setShowPrintCards(false)}
        >
          <div
            className="print-sheet-wrapper studio-card flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between gap-2 border-b border-slate-200 px-4 sm:px-6 py-3 no-print">
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                  Class Code Cards — {selectedClass}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    printDomElement(printCardsRef.current, {
                      title: `Class ${selectedClass} — Computing Login Code Cards`,
                    })
                  }
                  className="studio-btn-primary text-xs px-3.5 py-2"
                >
                  <Printer className="h-4 w-4" />
                  Print A4
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintCards(false)}
                  aria-label="Close print preview"
                  className="studio-btn-secondary p-1.5"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div ref={printCardsRef} className="print-sheet-wrapper min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
              <div className="print-code-grid grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                {activeClassPupils.map((pupil) => (
                  <div
                    key={pupil.code}
                    className="print-code-card flex flex-col justify-between rounded-xl border-2 border-dashed border-slate-400 bg-white p-5 text-center"
                  >
                    <div className="flex items-center justify-center gap-2">
                      <img
                        src="/assets/house-style/01-logos-and-lockups/mycomputing-emblem-transparent-2048px.png"
                        alt="MyComputing — Newton International School West Bay"
                        className="print-logo h-9 w-9 shrink-0 object-contain"
                      />
                      <div className="text-left">
                        <div className="font-display text-[10px] font-extrabold tracking-tight text-slate-900 leading-tight whitespace-nowrap">
                          Newton International School West Bay
                        </div>
                        <div className="text-[9px] font-semibold text-slate-500 leading-tight">
                          MyComputing · Mr. Mohammed Omar
                        </div>
                      </div>
                    </div>
                    <div className="my-3.5">
                      <div className="font-display text-base font-extrabold text-slate-900">
                        {pupil.displayName}
                      </div>
                      <div className="text-xs text-slate-600">
                        {pupil.className} · {pupil.yearGroup}
                      </div>
                    </div>
                    <div className="print-code-box rounded-lg border border-slate-300 bg-slate-50 py-2 font-mono text-2xl font-bold tracking-[0.2em] text-indigo-800">
                      {pupil.code}
                    </div>
                    <div className="mt-2 text-[9px] text-slate-400">
                      ✂ Cut along dashed line · Keep in Computing book
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TrendBadge({ trend }: { trend: TrendDirection }) {
  if (trend === 'rising') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
        <TrendingUp className="h-3.5 w-3.5" />
        Rising
      </span>
    );
  }
  if (trend === 'dipping') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
        <TrendingDown className="h-3.5 w-3.5" />
        Dipping
      </span>
    );
  }
  if (trend === 'steady') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
        <Minus className="h-3.5 w-3.5" />
        Steady
      </span>
    );
  }
  return <span className="text-xs text-slate-400">—</span>;
}
