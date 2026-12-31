import {
  CheckCircle2,
  FileText,
  HardDrive,
  Printer,
  Save,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { GovernorBriefingRecord, TermId } from '../../types/afl';
import {
  buildGovernorsBriefingHtml,
  computeGovernorsBriefingMetrics,
} from '../../utils/finalEightFeaturesEngine';
import { printHtmlDocument } from '../../utils/printHelper';
import { PrismSelect } from '../shared/PrismSelect';

interface GovernorsExecutiveBriefingPanelProps {
  teacherName: string;
}

const TERMS: TermId[] = ['Term 1', 'Term 2', 'Term 3'];

export function GovernorsExecutiveBriefingPanel({
  teacherName,
}: GovernorsExecutiveBriefingPanelProps) {
  const db = useAfLDatabase();
  const academicYear = db.settings.schedule.longTermPlan?.academicYearLabel || '2026–2027';
  const [selectedTerm, setSelectedTerm] = useState<TermId>(db.settings.schedule.activeTerm);

  const savedBriefings = db.settings.schedule.governorBriefings ?? [];
  const matchingSaved = useMemo(
    () =>
      savedBriefings.find(
        (b) => b.academicYear === academicYear && b.term === selectedTerm
      ) ?? null,
    [savedBriefings, academicYear, selectedTerm]
  );

  const [subjectLeaderCommentary, setSubjectLeaderCommentary] = useState(
    matchingSaved?.subjectLeaderCommentary ?? ''
  );
  const [principalCommentary, setPrincipalCommentary] = useState(
    matchingSaved?.principalCommentary ?? ''
  );
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setSubjectLeaderCommentary(matchingSaved?.subjectLeaderCommentary ?? '');
    setPrincipalCommentary(matchingSaved?.principalCommentary ?? '');
  }, [matchingSaved?.id, selectedTerm, academicYear]);

  const metrics = useMemo(
    () => computeGovernorsBriefingMetrics(db, selectedTerm),
    [db, selectedTerm]
  );

  const handleSaveDraft = () => {
    const record: GovernorBriefingRecord = {
      id: matchingSaved?.id ?? `gov_${academicYear}_${selectedTerm.replace(/\s+/g, '')}`,
      academicYear,
      term: selectedTerm,
      preparedBy: teacherName,
      updatedAt: new Date().toISOString(),
      subjectLeaderCommentary: subjectLeaderCommentary.trim(),
      principalCommentary: principalCommentary.trim(),
    };
    dataService.saveGovernorBriefing(record);
    setNotice(`Saved ${selectedTerm} (${academicYear}) Governors Briefing commentary.`);
    window.setTimeout(() => setNotice(null), 3500);
  };

  const handlePrintPdf = () => {
    const bodyHtml = buildGovernorsBriefingHtml(db, {
      academicYear,
      term: selectedTerm,
      preparedBy: teacherName,
      subjectLeaderCommentary: subjectLeaderCommentary.trim(),
      principalCommentary: principalCommentary.trim(),
    });
    printHtmlDocument({
      title: `Governors Executive Computing Briefing — ${selectedTerm} (${academicYear})`,
      subtitle: `${db.settings.teacherProfile?.schoolName || 'Newton International School West Bay'} · Prepared by ${teacherName}`,
      documentType: 'Governors & Principal Briefing',
      bodyHtml,
      landscape: false,
    });
  };

  return (
    <section className="studio-card p-5 space-y-5 dark:bg-slate-900 dark:border-slate-700">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems dark:text-blue-400">
            Executive Governance · 1-Click 2-Page A4 PDF · {selectedTerm}
          </span>
          <h3 className="mt-0.5 font-display text-lg font-extrabold text-ink-primary dark:text-slate-100 flex items-center gap-2">
            <FileText className="h-5 w-5 text-strand-systems dark:text-blue-400" />
            Governors &amp; Principal Termly Computing Briefing
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            Live {selectedTerm} whole-KS2 attainment (official M / WD / P / C / D scale), statutory DfE coverage, E-Safety compliance, and computing lab readiness compiled into a board-ready 2-page report.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PrismSelect
            value={selectedTerm}
            onChange={(e) => setSelectedTerm(e.target.value as TermId)}
            aria-label="Select term for Governors briefing"
            className="text-xs"
          >
            {TERMS.map((t) => (
              <option key={t} value={t}>
                {academicYear} · {t}
              </option>
            ))}
          </PrismSelect>
          <button
            type="button"
            onClick={handleSaveDraft}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            <Save className="h-3.5 w-3.5" />
            Save Commentary
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="studio-btn-primary text-xs px-4 py-2 inline-flex items-center gap-1.5"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save 2-Page PDF
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-3.5 py-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* 4 Live Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-800/80 p-3.5">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <span>Expected+ Attainment</span>
            <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
            {metrics.expectedPlusPct}%
          </div>
          <p className="mt-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            Greater Depth: <span className="font-mono">{metrics.greaterDepthPct}%</span> ·{' '}
            {metrics.assessedPupils}/{metrics.totalActivePupils} assessed
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-800/80 p-3.5">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <span>DfE KS2 Coverage</span>
            <CheckCircle2 className="h-4 w-4 text-strand-systems dark:text-blue-400" />
          </div>
          <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-strand-systems dark:text-blue-400">
            {metrics.dfeCoveragePct}%
          </div>
          <p className="mt-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            {metrics.dfeCoveredStatements}/{metrics.dfeTotalStatements} statutory areas ·{' '}
            {metrics.qaCount} QA logs
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-800/80 p-3.5">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <span>E-Safety Compliance</span>
            <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-ink-primary dark:text-slate-100">
            {metrics.esafetyCompliancePct}%
          </div>
          <p className="mt-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            Signed Digital Lab Licences
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-800/80 p-3.5">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <span>Lab Readiness</span>
            <HardDrive className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-ink-primary dark:text-slate-100">
            {metrics.hardwareReadinessPct}%
          </div>
          <p className="mt-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            {metrics.openItTickets} open IT{' '}
            {metrics.openItTickets === 1 ? 'ticket' : 'tickets'} · {metrics.attendanceGapCount}{' '}
            attendance gaps
          </p>
        </div>
      </div>

      {/* Official M/WD/P/C/D Term Distribution Strip */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-800/60 px-3.5 py-2 text-xs">
        <span className="font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
          {selectedTerm} Achievement Distribution:
        </span>
        {(['M', 'WD', 'P', 'C', 'D'] as const).map((code) => (
          <span
            key={code}
            className="rounded-md border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-0.5 font-mono font-bold text-slate-800 dark:text-slate-100"
          >
            {code}: {metrics.gradeCounts[code]}
          </span>
        ))}
      </div>

      {/* Year 3 - Year 6 Summary Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-800 text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            <tr>
              <th className="px-3.5 py-2.5">Year Group</th>
              <th className="px-3.5 py-2.5 text-right">Assessed / Active</th>
              <th className="px-3.5 py-2.5 text-right">Expected+ (C–M)</th>
              <th className="px-3.5 py-2.5 text-right">Greater Depth (WD–M)</th>
              <th className="px-3.5 py-2.5 text-right">E-Safety Licence</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {metrics.yearBreakdown.map((row) => (
              <tr key={row.yearGroup} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/60">
                <td className="px-3.5 py-2.5 font-bold text-ink-primary dark:text-slate-100">{row.yearGroup}</td>
                <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {row.assessedCount} / {row.pupilCount}
                </td>
                <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                  {row.assessedCount > 0 ? `${row.expectedPlusPct}%` : '—'}
                </td>
                <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-bold text-strand-systems dark:text-blue-400">
                  {row.assessedCount > 0 ? `${row.greaterDepthPct}%` : '—'}
                </td>
                <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {row.esafetyPct}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Editable Leadership Commentary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <label className="block space-y-1.5">
          <span className="text-xs font-extrabold text-ink-primary dark:text-slate-100">
            Subject Leader Commentary (Curriculum, Attainment &amp; Next-Term Priorities)
          </span>
          <textarea
            rows={4}
            value={subjectLeaderCommentary}
            onChange={(e) => setSubjectLeaderCommentary(e.target.value)}
            placeholder="Summarise key strengths across Years 3–6, intervention impact, and curriculum priorities for next term..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-strand-systems focus:outline-none"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-extrabold text-ink-primary dark:text-slate-100">
            Principal / Governing Board Note (Sign-Off, Safeguarding &amp; Resources)
          </span>
          <textarea
            rows={4}
            value={principalCommentary}
            onChange={(e) => setPrincipalCommentary(e.target.value)}
            placeholder="Record Principal endorsement, IT investment priorities, or Governors follow-up questions..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-strand-systems focus:outline-none"
          />
        </label>
      </div>

      {matchingSaved && (
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Last saved {new Date(matchingSaved.updatedAt).toLocaleString()} by{' '}
          {matchingSaved.preparedBy}.
        </p>
      )}
    </section>
  );
}
