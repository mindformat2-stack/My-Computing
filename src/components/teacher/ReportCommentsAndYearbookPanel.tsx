import {
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  FileSpreadsheet,
  KeyRound,
  Printer,
  QrCode,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  SchoolAchievementCode,
  SchoolEffortCode,
  TermId,
  YearGroup,
} from '../../types/afl';
import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import {
  printBilingualFamilyInviteLetters,
  printBulkClassYearbooks,
  printParentsEveningPrepSheet,
} from '../../utils/parentSuitePrintEngine';
import {
  SCHOOL_ACHIEVEMENT_SCALE,
  SCHOOL_EFFORT_SCALE,
} from '../../utils/schoolGradingSystem';
import {
  buildParentFamilyCode,
  buildSimsReportCommentsCsv,
  generateTermReportCommentForPupil,
  type ReportCommentTone,
} from '../../utils/schoolIntelligenceEngine';
import { printPupilComputingYearbook } from '../../utils/yearbookPdfEngine';
import { PrismSelect } from '../shared/PrismSelect';
import {
  AchievementGradeBadge,
  EffortGradeBadge,
} from '../shared/SchoolGradingKeyTable';
import { ParentNoticeboardPanel } from './ParentNoticeboardPanel';

const TERMS: TermId[] = ['Term 1', 'Term 2', 'Term 3'];
const YEARS: Array<'ALL' | YearGroup> = ['ALL', 'Year 3', 'Year 4', 'Year 5', 'Year 6'];

export function ReportCommentsAndYearbookPanel() {
  const db = useAfLDatabase();
  const [selectedYear, setSelectedYear] = useState<'ALL' | YearGroup>('ALL');
  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [selectedTerm, setSelectedTerm] = useState<TermId>('Term 1');
  const [tone, setTone] = useState<ReportCommentTone>('formal-british');
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [csvNotice, setCsvNotice] = useState<string | null>(null);

  const allStudents = useMemo(
    () =>
      getVisibleSchoolStudents(db.students).sort(
        (a, b) =>
          a.className.localeCompare(b.className, undefined, { numeric: true }) ||
          a.displayName.localeCompare(b.displayName)
      ),
    [db.students]
  );

  const classOptions = useMemo(() => {
    const set = new Set(
      allStudents
        .filter((s) => selectedYear === 'ALL' || s.yearGroup === selectedYear)
        .map((s) => s.className)
    );
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [allStudents, selectedYear]);

  const filteredStudents = useMemo(
    () =>
      allStudents.filter(
        (s) =>
          (selectedYear === 'ALL' || s.yearGroup === selectedYear) &&
          (selectedClass === 'ALL' || s.className === selectedClass)
      ),
    [allStudents, selectedYear, selectedClass]
  );

  const generatedRows = useMemo(
    () =>
      filteredStudents.map((student) => {
        const base = generateTermReportCommentForPupil(db, student, selectedTerm, tone);
        const key = `${student.code}::${selectedTerm}::${tone}`;
        return {
          student,
          row: {
            ...base,
            comment: overrides[key] ?? base.comment,
          },
          overrideKey: key,
        };
      }),
    [filteredStudents, db, selectedTerm, tone, overrides]
  );

  const receiptsByCode = useMemo(() => {
    const map = new Map<string, { guardianName: string; signedAt: string }>();
    for (const r of db.settings.schedule.parentReceipts ?? []) {
      if (r.term === selectedTerm && !map.has(r.studentCode)) {
        map.set(r.studentCode, {
          guardianName: r.parentName || 'Parent / Guardian',
          signedAt: r.acknowledgedAt,
        });
      }
    }
    return map;
  }, [db.settings.schedule.parentReceipts, selectedTerm]);

  const handleExportSimsCsv = () => {
    const csv = buildSimsReportCommentsCsv(generatedRows.map((g) => g.row));
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const scopeLabel = selectedClass !== 'ALL' ? selectedClass : selectedYear;
    a.download = `SIMS-Report-Comments-${scopeLabel}-${selectedTerm.replace(/\s+/g, '')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setCsvNotice(`Exported ${generatedRows.length} report comments to SIMS-ready CSV.`);
    window.setTimeout(() => setCsvNotice(null), 3500);
  };

  const handleCopy = async (code: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const scopeLabel = selectedClass !== 'ALL' ? `Class ${selectedClass}` : selectedYear === 'ALL' ? 'All KS2' : selectedYear;

  const handleBulkQrLetters = async () => {
    if (filteredStudents.length === 0) return;
    setCsvNotice(`Preparing ${filteredStudents.length} bilingual QR family invitation letters…`);
    await printBilingualFamilyInviteLetters(db, filteredStudents, scopeLabel);
    setCsvNotice(`Opened ${filteredStudents.length} bilingual QR family invite letters for printing.`);
    window.setTimeout(() => setCsvNotice(null), 3500);
  };

  const handleBulkYearbooks = () => {
    if (filteredStudents.length === 0) return;
    printBulkClassYearbooks(db, filteredStudents, scopeLabel);
    setCsvNotice(`Opened bulk Computing Yearbooks for ${filteredStudents.length} pupils (${scopeLabel}).`);
    window.setTimeout(() => setCsvNotice(null), 3500);
  };

  return (
    <div className="space-y-5">
    <section className="studio-card p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems">
            SIMS Report Suite · Computing Yearbooks · Family QR Letters · Parents’ Evening
          </p>
          <h3 className="font-display text-lg font-extrabold text-ink-primary flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-strand-systems" />
            Bulk Termly Report Comments, Yearbooks &amp; Family Suite
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Export English National Curriculum KS2 Computing comments (M / WD / P / C / D + Effort 1–5) to SIMS CSV, print bulk Annual Computing Yearbooks or Bilingual English/Arabic Family QR Invite Letters, and prepare 1-page Parents’ Evening talking sheets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleBulkQrLetters()}
            disabled={filteredStudents.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-strand-systems/30 bg-strand-systems-tint px-3 py-2 text-xs font-extrabold text-strand-systems-deep hover:bg-blue-100 disabled:opacity-50"
          >
            <QrCode className="h-3.5 w-3.5" />
            Bilingual QR Letters ({filteredStudents.length})
          </button>
          <button
            type="button"
            onClick={handleBulkYearbooks}
            disabled={filteredStudents.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Bulk Yearbooks PDF ({filteredStudents.length})
          </button>
          <button
            type="button"
            onClick={handleExportSimsCsv}
            disabled={generatedRows.length === 0}
            className="studio-btn-primary text-xs px-4 py-2"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export SIMS CSV ({generatedRows.length})
          </button>
        </div>
      </div>

      {csvNotice && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          {csvNotice}
        </div>
      )}

      {/* Filter & Tone Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl border border-slate-200 bg-canvas p-3.5">
        <div>
          <label className="block text-xs font-extrabold text-slate-700 mb-1">Year Group</label>
          <PrismSelect
            value={selectedYear}
            onChange={(e) => {
              setSelectedYear(e.target.value as 'ALL' | YearGroup);
              setSelectedClass('ALL');
            }}
            className="studio-input w-full py-1.5 text-xs font-semibold"
          >
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y === 'ALL' ? 'All KS2 (Years 3–6)' : y}
              </option>
            ))}
          </PrismSelect>
        </div>

        <div>
          <label className="block text-xs font-extrabold text-slate-700 mb-1">Class</label>
          <PrismSelect
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="studio-input w-full py-1.5 text-xs font-semibold"
          >
            <option value="ALL">All Classes ({filteredStudents.length})</option>
            {classOptions.map((c) => (
              <option key={c} value={c}>
                Class {c}
              </option>
            ))}
          </PrismSelect>
        </div>

        <div>
          <label className="block text-xs font-extrabold text-slate-700 mb-1">Academic Term</label>
          <PrismSelect
            value={selectedTerm}
            onChange={(e) => setSelectedTerm(e.target.value as TermId)}
            className="studio-input w-full py-1.5 text-xs font-semibold"
          >
            {TERMS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </PrismSelect>
        </div>

        <div>
          <label className="block text-xs font-extrabold text-slate-700 mb-1">Comment Tone</label>
          <PrismSelect
            value={tone}
            onChange={(e) => setTone(e.target.value as ReportCommentTone)}
            className="studio-input w-full py-1.5 text-xs font-semibold"
          >
            <option value="formal-british">Formal British Curriculum</option>
            <option value="warm-encouraging">Warm &amp; Encouraging</option>
            <option value="concise-sims">Concise SIMS (Short)</option>
          </PrismSelect>
        </div>
      </div>

      {/* Pupil Cards */}
      <div className="space-y-3">
        {generatedRows.slice(0, 45).map(({ student, row, overrideKey }) => {
          const receipt = receiptsByCode.get(student.code);
          const famCode = buildParentFamilyCode(student.code);
          return (
            <div
              key={student.code}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 space-y-2.5 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-sm font-extrabold text-ink-primary">
                    {student.displayName}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                    {student.className}
                  </span>
                  <AchievementGradeBadge code={row.achievementCode} />
                  <EffortGradeBadge code={row.effortCode} />
                  <PrismSelect
                    aria-label={`Achievement grade for ${student.displayName}`}
                    value={row.achievementCode === 'Unassessed' ? '' : row.achievementCode}
                    onChange={(e) => {
                      const val = e.target.value;
                      dataService.savePupilTermAchievement(
                        student.code,
                        selectedTerm,
                        val ? (val as SchoolAchievementCode) : null
                      );
                    }}
                    className="studio-input py-0.5 px-1.5 text-xs font-bold"
                  >
                    <option value="">Auto Grade</option>
                    {SCHOOL_ACHIEVEMENT_SCALE.map((g) => (
                      <option key={g.code} value={g.code}>
                        {g.code} ({g.shortLabel})
                      </option>
                    ))}
                  </PrismSelect>
                  <PrismSelect
                    aria-label={`Effort grade for ${student.displayName}`}
                    value={String(row.effortCode)}
                    onChange={(e) =>
                      dataService.savePupilTermEffort(
                        student.code,
                        selectedTerm,
                        Number(e.target.value) as SchoolEffortCode
                      )
                    }
                    className="studio-input py-0.5 px-1.5 text-xs font-bold"
                  >
                    {SCHOOL_EFFORT_SCALE.map((ef) => (
                      <option key={ef.code} value={String(ef.code)}>
                        Effort {ef.code}: {ef.label}
                      </option>
                    ))}
                  </PrismSelect>
                  <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-strand-systems-tint px-2 py-0.5 font-mono text-xs font-bold text-strand-systems-deep">
                    <KeyRound className="h-3 w-3" />
                    {famCode}
                  </span>
                  {receipt && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-extrabold text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" />
                      Parent Signed ({receipt.guardianName})
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCopy(student.code, row.comment)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    {copiedCode === student.code ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-700" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => printParentsEveningPrepSheet(db, student)}
                    className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-strand-systems-tint px-2.5 py-1 text-xs font-bold text-strand-systems-deep hover:bg-blue-100"
                  >
                    <ClipboardList className="h-3 w-3" />
                    Parents’ Evening
                  </button>
                  <button
                    type="button"
                    onClick={() => printPupilComputingYearbook(db, student)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                  >
                    <BookOpen className="h-3 w-3" />
                    Yearbook PDF
                  </button>
                </div>
              </div>

              <textarea
                rows={3}
                aria-label={`Term report comment for ${student.displayName}`}
                value={row.comment}
                onChange={(e) =>
                  setOverrides((prev) => ({ ...prev, [overrideKey]: e.target.value }))
                }
                className="studio-input w-full text-xs leading-relaxed"
              />
            </div>
          );
        })}

        {generatedRows.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs font-semibold text-slate-500">
            No pupils matched the current Year Group / Class filter.
          </div>
        )}

        {generatedRows.length > 45 && (
          <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <Download className="h-3.5 w-3.5" />
            Showing first 45 of {generatedRows.length} pupils below. Click “Export SIMS CSV” to download all {generatedRows.length} comments, or narrow by class.
          </p>
        )}
      </div>
    </section>

    <ParentNoticeboardPanel />
    </div>
  );
}
