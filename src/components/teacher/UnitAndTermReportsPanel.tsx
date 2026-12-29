import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import {
  BookOpen,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileText,
  Mail,
  Printer,
  Sparkles,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getEffectiveTermContext } from '../../data/academicCalendar';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  SchoolAchievementCode,
  SchoolEffortCode,
  TermId,
  YearGroup,
} from '../../types/afl';
import { buildUtf8Csv } from '../../utils/csvExportHelper';
import { buildBilingualParentFridgeCardHtml } from '../../utils/phase4ClassroomEngine';
import { printDomElement, printHtmlDocument } from '../../utils/printHelper';
import {
  SCHOOL_ACHIEVEMENT_SCALE,
  SCHOOL_EFFORT_SCALE,
} from '../../utils/schoolGradingSystem';
import {
  BEHAVIOUR_LEVEL_META,
  buildEndOfTermReportData,
  buildUnitSummaryReportData,
} from '../../utils/smartAutomationEngine';
import { FourStrandBar, SCHOOL_INFO } from '../shared/SchoolBrandMark';
import {
  AchievementGradeBadge,
  EffortGradeBadge,
  SchoolGradingKeyTable,
} from '../shared/SchoolGradingKeyTable';
import { PrismSelect } from '../shared/PrismSelect';

const YEAR_GROUPS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];
const TERMS: TermId[] = ['Term 1', 'Term 2', 'Term 3'];

export function UnitAndTermReportsPanel() {
  const db = useAfLDatabase();
  const [reportKind, setReportKind] = useState<'unit' | 'term'>('unit');
  const [selectedYear, setSelectedYear] = useState<YearGroup>('Year 3');
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [selectedStudentCode, setSelectedStudentCode] = useState<string>('');
  const [selectedUnitId, setSelectedUnitId] = useState<string>('');
  const [selectedTerm, setSelectedTerm] = useState<TermId>(
    () => getEffectiveTermContext(db.settings.schedule).currentTerm
  );
  const [customUnitComment, setCustomUnitComment] = useState<string>('');
  const [customTermComment, setCustomTermComment] = useState<string>('');
  const [notice, setNotice] = useState<string | null>(null);
  const printRef = useRef<HTMLDivElement | null>(null);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3500);
  };

  const activeStudents = useMemo(
    () =>
      getVisibleSchoolStudents(db.students)
        .sort(
          (a, b) =>
            a.className.localeCompare(b.className, undefined, { numeric: true }) ||
            a.displayName.localeCompare(b.displayName)
        ),
    [db.students]
  );

  const classesInYear = useMemo(() => {
    const set = new Set(
      activeStudents.filter((s) => s.yearGroup === selectedYear).map((s) => s.className)
    );
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [activeStudents, selectedYear]);

  useEffect(() => {
    if (classesInYear.length === 0) {
      if (selectedClass) setSelectedClass('');
      return;
    }
    if (!classesInYear.includes(selectedClass)) {
      setSelectedClass(classesInYear[0]);
    }
  }, [classesInYear, selectedClass]);

  const studentsInClass = useMemo(
    () => activeStudents.filter((s) => s.className === selectedClass),
    [activeStudents, selectedClass]
  );

  useEffect(() => {
    if (studentsInClass.length === 0) {
      if (selectedStudentCode) setSelectedStudentCode('');
      return;
    }
    if (!studentsInClass.some((s) => s.code === selectedStudentCode)) {
      setSelectedStudentCode(studentsInClass[0].code);
    }
  }, [studentsInClass, selectedStudentCode]);

  const unitsInYear = useMemo(
    () =>
      db.units
        .filter((u) => !u.isArchived && u.yearGroup === selectedYear)
        .sort((a, b) => (a.unitNumber ?? 0) - (b.unitNumber ?? 0)),
    [db.units, selectedYear]
  );

  useEffect(() => {
    if (unitsInYear.length === 0) {
      if (selectedUnitId) setSelectedUnitId('');
      return;
    }
    if (!unitsInYear.some((u) => u.id === selectedUnitId)) {
      setSelectedUnitId(unitsInYear[0].id);
    }
  }, [unitsInYear, selectedUnitId]);

  const unitReport = useMemo(() => {
    if (!selectedStudentCode || !selectedUnitId) return null;
    return buildUnitSummaryReportData(db, selectedStudentCode, selectedUnitId);
  }, [db, selectedStudentCode, selectedUnitId]);

  const termReport = useMemo(() => {
    if (!selectedStudentCode) return null;
    return buildEndOfTermReportData(db, selectedStudentCode, selectedTerm);
  }, [db, selectedStudentCode, selectedTerm]);

  useEffect(() => {
    if (unitReport) setCustomUnitComment(unitReport.narrativeComment);
  }, [unitReport?.student.code, unitReport?.unit.id, unitReport?.narrativeComment]);

  useEffect(() => {
    if (termReport) setCustomTermComment(termReport.reportComment);
  }, [termReport?.student.code, termReport?.term, termReport?.reportComment]);

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flashNotice(`Copied ${label} for ClassDojo / parent message.`);
    } catch {
      flashNotice('Clipboard unavailable — use Email Parent (Microsoft Outlook) or Print A4 PDF.');
    }
  };

  const handlePrint = () => {
    if (!printRef.current) return;
    const title =
      reportKind === 'unit' && unitReport
        ? `Unit Summary Report — ${unitReport.student.displayName} — ${unitReport.unit.title}`
        : termReport
          ? `End-of-${termReport.term} Report — ${termReport.student.displayName}`
          : 'MyComputing Report';
    printDomElement(printRef.current, { title });
  };

  const handlePrintBilingualFridgeCard = async () => {
    if (!selectedStudentCode) return;
    let qrDataUrl: string | undefined;
    try {
      const origin =
        typeof window !== 'undefined' && window.location?.origin
          ? window.location.origin
          : 'https://mycomputing.ai.studio';
      qrDataUrl = await QRCode.toDataURL(
        `${origin}/?code=${encodeURIComponent(selectedStudentCode)}`,
        { width: 160, margin: 1 }
      );
    } catch {
      qrDataUrl = undefined;
    }
    const card = buildBilingualParentFridgeCardHtml(db, selectedStudentCode, qrDataUrl);
    if (!card) return;
    printHtmlDocument({
      title: card.title,
      bodyHtml: `<style>${card.styles}</style>${card.html}`,
    });
    flashNotice('Opened Bilingual Parent Fridge Card (EN + عربي) ready to print or save as PDF!');
  };

  const handleExportWholeClassTermCsv = () => {
    if (studentsInClass.length === 0) return;
    const header = [
      'Pupil Code',
      'Admission No (AdNo)',
      'UPN',
      'Full Name',
      'Class',
      'Year Group',
      'Term',
      'Achievement Grade',
      'Achievement Descriptor',
      'Effort Grade',
      'Effort Descriptor',
      'Practical Mark (/25)',
      'Attainment Band',
      'Quiz Avg (%)',
      'Verified Greens',
      'Absences',
      'Behaviour Level',
      'Official Comment',
    ];
    const dataRows: string[][] = [];
    for (const s of studentsInClass) {
      const r = buildEndOfTermReportData(db, s.code, selectedTerm);
      if (!r) continue;
      dataRows.push([
        s.code,
        s.admissionNumber ?? '',
        s.upn ?? '',
        s.displayName,
        s.className,
        s.yearGroup,
        selectedTerm,
        r.achievementCode === 'Unassessed' ? '' : r.achievementCode,
        r.achievementDescriptor,
        String(r.effortCode),
        r.effortLabel,
        String(r.practicalMarkOutOf25),
        r.attainmentBand,
        r.quizAvgPct !== null ? String(r.quizAvgPct) : '',
        String(r.verifiedGreens),
        String(r.absencesCount),
        BEHAVIOUR_LEVEL_META[r.behaviourLevel].shortLabel,
        r.reportComment,
      ]);
    }
    const csvBody = buildUtf8Csv(header, dataRows);
    const blob = new Blob([csvBody], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NIS_WestBay_${selectedClass}_${selectedTerm.replace(/\s+/g, '')}_Computing_Reports.csv`;
    a.click();
    URL.revokeObjectURL(url);
    flashNotice(`Downloaded ${selectedClass} ${selectedTerm} Term Reports CSV (SIMS 7 / Excel ready).`);
  };

  const buildCustomUnitMailto = () => {
    if (!unitReport) return '#';
    const subject = `Computing Unit Summary Report — ${unitReport.student.displayName} (${unitReport.student.className}) · ${unitReport.unit.title}`;
    const body = `Dear Parent/Carer,\n\nMyComputing Unit Summary — ${unitReport.student.displayName} (${unitReport.student.className}, ${unitReport.student.yearGroup})\nUnit: ${unitReport.unit.title} (${unitReport.unit.term})\n\n${customUnitComment}\n\nWarm regards,\n${SCHOOL_INFO.teacherName}\nKS2 Computing Specialist — ${SCHOOL_INFO.schoolName}`;
    return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const buildCustomTermMailto = () => {
    if (!termReport) return '#';
    const subject = `End-of-${termReport.term} Computing Report — ${termReport.student.displayName} (${termReport.student.className})`;
    const body = `Dear Parent/Carer,\n\n${SCHOOL_INFO.schoolName} — End-of-${termReport.term} Computing Report\nPupil: ${termReport.student.displayName} (${termReport.student.className} · ${termReport.student.yearGroup})\nAttainment: ${termReport.attainmentBand} · Practical Mark: ${termReport.practicalMarkOutOf25}/25 · Behaviour: ${BEHAVIOUR_LEVEL_META[termReport.behaviourLevel].shortLabel}\n\n${customTermComment}\n\nWarm regards,\n${SCHOOL_INFO.teacherName}\nKS2 Computing Specialist — ${SCHOOL_INFO.schoolName}`;
    return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <div className="space-y-4">
      {/* Controls & Switcher */}
      <div className="house-card-blue rounded-2xl bg-white dark:bg-slate-900 p-4 shadow-xs space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-strand-systems">
              Parent-Ready Computing Reporting Suite
            </p>
            <h2 className="font-display text-lg font-extrabold text-ink-primary">
              Unit Summary Reports &amp; End-of-Term Official Reports
            </h2>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-canvas p-1">
            <button
              type="button"
              onClick={() => setReportKind('unit')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                reportKind === 'unit'
                  ? 'bg-strand-systems text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Unit Summary Report
            </button>
            <button
              type="button"
              onClick={() => setReportKind('term')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                reportKind === 'term'
                  ? 'bg-strand-programming text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              End-of-Term Report
            </button>
          </div>
        </div>

        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="inline-flex items-center gap-1.5 rounded-xl border border-strand-programming/35 bg-strand-programming-tint dark:bg-emerald-950/40 px-3 py-1.5 text-xs font-bold text-strand-programming-deep dark:text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4" />
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          <div className="lg:col-span-2">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Year Group
            </label>
            <PrismSelect
              aria-label="Filter report year group"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value as YearGroup)}
              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-surface dark:bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-100"
            >
              {YEAR_GROUPS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </PrismSelect>
          </div>

          <div className="lg:col-span-2">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Class
            </label>
            <PrismSelect
              aria-label="Filter report class"
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-surface dark:bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-100"
            >
              {classesInYear.map((c) => (
                <option key={c} value={c}>
                  Class {c}
                </option>
              ))}
            </PrismSelect>
          </div>

          <div className="lg:col-span-4">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Pupil
            </label>
            <PrismSelect
              aria-label="Select pupil for report"
              value={selectedStudentCode}
              onChange={(e) => setSelectedStudentCode(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-surface dark:bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-100"
            >
              {studentsInClass.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.displayName} ({s.code})
                </option>
              ))}
            </PrismSelect>
          </div>

          {reportKind === 'unit' ? (
            <div className="lg:col-span-4">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Computing Unit
              </label>
              <PrismSelect
                aria-label="Select computing unit"
                value={selectedUnitId}
                onChange={(e) => setSelectedUnitId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-surface dark:bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-100"
              >
                {unitsInYear.map((u) => (
                  <option key={u.id} value={u.id}>
                    {/^unit\s+\d+/i.test(u.title) ? u.title : `Unit ${u.unitNumber ?? 1} · ${u.title}`}
                  </option>
                ))}
              </PrismSelect>
            </div>
          ) : (
            <div className="lg:col-span-4">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Academic Term
              </label>
              <PrismSelect
                aria-label="Select academic term"
                value={selectedTerm}
                onChange={(e) => setSelectedTerm(e.target.value as TermId)}
                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-surface dark:bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-100"
              >
                {TERMS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </PrismSelect>
            </div>
          )}
        </div>

        {/* Action Dispatch Strip */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-xl bg-ink-primary px-3.5 py-2 text-xs font-extrabold text-white hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Official A4 PDF
          </button>

          <button
            type="button"
            onClick={() => void handlePrintBilingualFridgeCard()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-strand-data px-3.5 py-2 text-xs font-extrabold text-white hover:bg-strand-data-deep"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Print Bilingual Fridge Card (EN + عربي)
          </button>

          <a
            href={reportKind === 'unit' ? buildCustomUnitMailto() : buildCustomTermMailto()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-strand-systems px-3.5 py-2 text-xs font-extrabold text-white hover:bg-strand-systems-deep"
          >
            <Mail className="h-3.5 w-3.5" />
            Email Parent (Microsoft Outlook)
          </a>

          <button
            type="button"
            onClick={() => {
              if (reportKind === 'unit' && unitReport) {
                void handleCopyText(
                  `${unitReport.classDojoText}\n\nTeacher Note: ${customUnitComment}`,
                  'Unit Summary Report'
                );
              } else if (termReport) {
                void handleCopyText(
                  `${termReport.classDojoText}\n\nComment: ${customTermComment}`,
                  'End-of-Term Report'
                );
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-extrabold text-slate-800 hover:bg-slate-50"
          >
            <ClipboardCopy className="h-3.5 w-3.5" />
            Copy for ClassDojo
          </button>

          {reportKind === 'term' && (
            <button
              type="button"
              onClick={handleExportWholeClassTermCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-strand-programming/40 bg-strand-programming-tint px-3.5 py-2 text-xs font-extrabold text-strand-programming-deep hover:bg-emerald-100"
            >
              <Download className="h-3.5 w-3.5" />
              Export Whole-Class Term CSV
            </button>
          )}
        </div>
      </div>

      {/* PRINTABLE REPORT SHEET */}
      <div
        ref={printRef}
        className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 print:border-slate-200 print:bg-white p-6 shadow-xs space-y-5"
      >
        {/* Official School Masthead */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-strand-systems">
              {SCHOOL_INFO.schoolName} · KS2 Computing
            </p>
            <h3 className="font-display text-2xl font-extrabold text-ink-primary">
              {reportKind === 'unit'
                ? 'Computing Unit Summary Report'
                : `End-of-${selectedTerm} Official Computing Report`}
            </h3>
            <p className="text-xs text-slate-600">
              Prepared by {SCHOOL_INFO.teacherName} · {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          </div>
          <FourStrandBar className="w-36" />
        </div>

        {/* UNIT SUMMARY REPORT BODY */}
        {reportKind === 'unit' && unitReport && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-slate-200 bg-canvas p-3">
                <p className="text-xs font-bold text-slate-500">Pupil</p>
                <p className="text-sm font-extrabold text-ink-primary">{unitReport.student.displayName}</p>
                <p className="text-xs text-slate-600">
                  Class {unitReport.student.className} · {unitReport.student.yearGroup}
                </p>
              </div>
              <div className="rounded-xl border border-strand-systems/25 bg-strand-systems-tint p-3">
                <p className="text-xs font-bold text-strand-systems-deep">Quiz Average</p>
                <p className="font-display text-xl font-extrabold text-ink-primary">
                  {unitReport.avgQuizPct !== null ? `${unitReport.avgQuizPct}%` : 'In Progress'}
                </p>
                <p className="text-xs text-slate-600">
                  {unitReport.verifiedCount} Verified Green{unitReport.verifiedCount === 1 ? '' : 's'}
                </p>
              </div>
              <div className="rounded-xl border border-strand-programming/25 bg-strand-programming-tint p-3">
                <p className="text-xs font-bold text-strand-programming-deep">Behaviour Level</p>
                <p className="text-sm font-extrabold text-ink-primary mt-1">
                  {unitReport.latestBehaviour
                    ? BEHAVIOUR_LEVEL_META[unitReport.latestBehaviour.level].shortLabel
                    : 'L2 Good'}
                </p>
                <p className="text-xs text-slate-600">Lab Citizenship</p>
              </div>
              <div className="rounded-xl border border-strand-data/25 bg-strand-data-tint p-3">
                <p className="text-xs font-bold text-strand-data-deep">Evidence Portfolio</p>
                <p className="font-display text-xl font-extrabold text-ink-primary">
                  {unitReport.portfolioCount}
                </p>
                <p className="text-xs text-slate-600">Saved Creations</p>
              </div>
            </div>

            {/* Unit Details & L1-L6 Table */}
            <div>
              <p className="text-xs font-extrabold text-ink-primary mb-2">
                {/^unit\s+\d+/i.test(unitReport.unit.title)
                  ? unitReport.unit.title
                  : `Unit ${unitReport.unit.unitNumber ?? 1}: ${unitReport.unit.title}`}{' '}
                ({unitReport.unit.term} · {unitReport.unit.softwareTool ?? 'KS2 Computing'})
              </p>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-canvas text-xs uppercase tracking-wider text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Lesson</th>
                      <th className="px-3 py-2">RAG Check-In</th>
                      <th className="px-3 py-2">Quiz Best</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {unitReport.lessons.map((l) => (
                      <tr key={l.lessonNumber}>
                        <td className="px-3 py-2 font-bold text-slate-800">
                          L{l.lessonNumber}: {l.title}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-xs font-extrabold uppercase ${
                              l.rag === 'green'
                                ? 'bg-strand-programming-tint text-strand-programming-deep'
                                : l.rag === 'amber'
                                  ? 'bg-strand-data-tint text-strand-data-deep'
                                  : l.rag === 'red'
                                    ? 'bg-strand-media-tint text-strand-media-deep'
                                    : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {l.absent ? 'Absent' : l.rag}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-mono font-bold text-slate-700">
                          {l.bestQuizPct !== null ? `${l.bestQuizPct}%` : '—'}
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {l.verifiedGreen ? 'Verified Green' : l.absent ? 'Catch-Up Ready' : 'Developing'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30 p-3 flex flex-wrap items-center justify-between gap-3 text-xs hs-keep-together">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-strand-systems-deep dark:text-blue-200">
                  Official School Grades ({unitReport.unit.term}):
                </span>
                <AchievementGradeBadge code={unitReport.achievementCode} />
                <EffortGradeBadge code={unitReport.effortCode} />
              </div>
              <span className="text-slate-600 dark:text-slate-300 font-medium">
                {unitReport.achievementDescriptor} · {unitReport.effortLabel}
              </span>
            </div>

            {unitReport.feedbackEntries.length > 0 && (
              <div className="rounded-xl border border-strand-programming/25 bg-strand-programming-tint p-3.5 space-y-1 text-xs">
                <p className="font-extrabold text-strand-programming-deep">Latest Structured Teacher Feedback</p>
                <p className="text-slate-800">
                  <strong>WWW:</strong> {unitReport.feedbackEntries[0].www}
                </p>
                <p className="text-slate-800">
                  <strong>EBI:</strong> {unitReport.feedbackEntries[0].ebi}
                </p>
              </div>
            )}

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Unit Summary Narrative (Editable before Printing or Emailing Parent)
              </label>
              <textarea
                rows={3}
                value={customUnitComment}
                onChange={(e) => setCustomUnitComment(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-canvas dark:bg-slate-800 p-3 text-xs text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:border-strand-systems focus:outline-none"
              />
            </div>

            <div className="hs-keep-together pt-1">
              <SchoolGradingKeyTable compact />
            </div>
          </div>
        )}

        {/* END-OF-TERM OFFICIAL REPORT BODY */}
        {reportKind === 'term' && termReport && (
          <div className="space-y-5">
            {/* Teacher Quick Override Strip (hidden when printing) */}
            <div className="print:hidden rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="font-extrabold text-strand-systems-deep dark:text-blue-200">
                Official School Report Grades ({termReport.term}):
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 font-bold text-ink-primary">
                  <span>Achievement:</span>
                  <PrismSelect
                    aria-label="Override official achievement grade"
                    value={termReport.achievementCode}
                    onChange={(e) =>
                      dataService.savePupilTermAchievement(
                        termReport.student.code,
                        termReport.term,
                        e.target.value as SchoolAchievementCode
                      )
                    }
                    className="studio-input py-1 px-2 text-xs font-extrabold"
                  >
                    {SCHOOL_ACHIEVEMENT_SCALE.map((g) => (
                      <option key={g.code} value={g.code}>
                        {g.code} — {g.shortLabel}
                      </option>
                    ))}
                  </PrismSelect>
                </label>
                <label className="inline-flex items-center gap-1.5 font-bold text-ink-primary">
                  <span>Effort:</span>
                  <PrismSelect
                    aria-label="Override official effort grade"
                    value={String(termReport.effortCode)}
                    onChange={(e) =>
                      dataService.savePupilTermEffort(
                        termReport.student.code,
                        termReport.term,
                        Number(e.target.value) as SchoolEffortCode
                      )
                    }
                    className="studio-input py-1 px-2 text-xs font-extrabold"
                  >
                    {SCHOOL_EFFORT_SCALE.map((e) => (
                      <option key={e.code} value={String(e.code)}>
                        {e.code} — {e.label}
                      </option>
                    ))}
                  </PrismSelect>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-slate-200 bg-canvas p-3">
                <p className="text-xs font-bold text-slate-500">Pupil</p>
                <p className="text-sm font-extrabold text-ink-primary">{termReport.student.displayName}</p>
                <p className="text-xs text-slate-600">
                  Class {termReport.student.className} · {termReport.student.yearGroup}
                </p>
              </div>
              <div className="rounded-xl border border-strand-programming/30 bg-strand-programming-tint p-3 space-y-1">
                <p className="text-xs font-bold text-strand-programming-deep">Academic Achievement</p>
                <div>
                  <AchievementGradeBadge code={termReport.achievementCode} />
                </div>
                <p className="text-xs text-slate-700">{termReport.achievementDescriptor}</p>
              </div>
              <div className="rounded-xl border border-strand-systems/25 bg-strand-systems-tint p-3 space-y-1">
                <p className="text-xs font-bold text-strand-systems-deep">Effort &amp; Practical Mark</p>
                <div>
                  <EffortGradeBadge code={termReport.effortCode} />
                </div>
                <p className="text-xs font-bold text-ink-primary">
                  Practical: {termReport.practicalMarkOutOf25} / 25
                  {termReport.quizAvgPct !== null ? ` · Checks ${termReport.quizAvgPct}%` : ''}
                </p>
              </div>
              <div className="rounded-xl border border-strand-data/25 bg-strand-data-tint p-3">
                <p className="text-xs font-bold text-strand-data-deep">Behaviour &amp; Attendance</p>
                <p className="text-sm font-extrabold text-ink-primary mt-1">
                  {BEHAVIOUR_LEVEL_META[termReport.behaviourLevel].shortLabel}
                </p>
                <p className="text-xs text-slate-600">
                  {termReport.verifiedGreens} Verified Greens · {termReport.absencesCount} Absence{termReport.absencesCount === 1 ? '' : 's'}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-canvas p-3.5 text-xs">
              <p className="font-extrabold text-ink-primary">
                Curriculum Units Covered in {termReport.term} ({termReport.student.yearGroup})
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {termReport.units.map((u) => (
                  <span
                    key={u.id}
                    className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-bold text-slate-800"
                  >
                    {/^unit\s+\d+/i.test(u.title) ? u.title : `Unit ${u.unitNumber ?? 1}: ${u.title}`} ({u.softwareTool ?? 'KS2 Computing'})
                  </span>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Official End-of-{termReport.term} Computing Report Comment (Editable)
              </label>
              <textarea
                rows={4}
                value={customTermComment}
                onChange={(e) => setCustomTermComment(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-canvas p-3 text-xs text-slate-800 focus:bg-white focus:border-strand-programming focus:outline-none"
              />
            </div>

            {/* Official School Academic Achievement & Effort Key Table */}
            <SchoolGradingKeyTable compact />

            <div className="grid grid-cols-2 gap-6 border-t border-slate-200 pt-4 text-xs text-slate-600">
              <div>
                <p className="font-bold text-slate-800">Computing Specialist Signature</p>
                <p className="mt-1 italic">{SCHOOL_INFO.teacherName}</p>
              </div>
              <div>
                <p className="font-bold text-slate-800">Parent / Carer Acknowledgement</p>
                <p className="mt-1 text-slate-400">Optional copy emailed via Microsoft Outlook / ClassDojo</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
