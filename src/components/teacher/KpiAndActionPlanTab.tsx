import {
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  Plus,
  Printer,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { ActionPlanEvaluation, ActionPlanItem, TermId, YearGroup } from '../../types/afl';
import {
  buildAnnualProgressCertificatePayload,
  buildPrintableActionPlanHtml,
  buildPrintableKpiReportHtml,
  buildWholeYearPupilCertificateHtml,
  computeLongitudinalKpiReport,
} from '../../utils/longitudinalAnalyticsEngine';
import { printHtmlDocument } from '../../utils/printHelper';
import { computeUnitLearningGainDelta } from '../../utils/pedagogyUpgradesEngine';
import { SaveToDriveButton } from '../shared/SaveToDriveButton';
import { PrismSelect } from '../shared/PrismSelect';
import { LongitudinalProgressionPanel } from './LongitudinalProgressionPanel';
import { DfeCoverageMatrixPanel } from './DfeCoverageMatrixPanel';
import { CrossCurricularIntentPanel } from './CrossCurricularIntentPanel';
import { StaffCpdAndEdTechGovernancePanel } from './StaffCpdAndEdTechGovernancePanel';
import { SubjectLeaderQaHubPanel } from './SubjectLeaderQaHubPanel';
import { GovernorsExecutiveBriefingPanel } from './GovernorsExecutiveBriefingPanel';
import { AttendanceCorrelationPanel } from './AttendanceCorrelationPanel';
import { OfficialGradingSummaryStrip } from './OfficialGradingSummaryStrip';

export type KpiPanelView = 'kpis' | 'action-plan' | 'qa-dfe' | 'governors-attendance';

interface KpiAndActionPlanTabProps {
  teacherName: string;
  isAdmin: boolean;
  assignedClasses?: string[];
  initialView?: KpiPanelView;
}

const YEAR_OPTIONS: Array<YearGroup | 'All KS2'> = ['All KS2', 'Year 3', 'Year 4', 'Year 5', 'Year 6'];
const TERMS: TermId[] = ['Term 1', 'Term 2', 'Term 3'];

export function KpiAndActionPlanTab({
  teacherName,
  isAdmin,
  assignedClasses = [],
  initialView = 'kpis',
}: KpiAndActionPlanTabProps) {
  const db = useAfLDatabase();
  const actionPlans = db.settings.schedule.actionPlans ?? [];

  const [view, setView] = useState<KpiPanelView>(initialView);
  const [qaSubView, setQaSubView] = useState<'curriculum' | 'cpd-qa'>('curriculum');
  const [scope, setScope] = useState<'unit' | 'term' | 'year'>('year');
  const [yearFilter, setYearFilter] = useState<YearGroup | 'All KS2'>('All KS2');
  const [termFilter, setTermFilter] = useState<TermId>(db.settings.schedule.activeTerm);

  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  const scopeUnits = useMemo(
    () =>
      db.units.filter(
        (u) => !u.isArchived && (yearFilter === 'All KS2' || u.yearGroup === yearFilter)
      ),
    [db.units, yearFilter]
  );
  const [unitId, setUnitId] = useState<string>(scopeUnits[0]?.id ?? '');
  const effectiveUnitId = scopeUnits.some((u) => u.id === unitId) ? unitId : scopeUnits[0]?.id ?? '';

  const report = useMemo(
    () =>
      computeLongitudinalKpiReport({
        db,
        scope,
        yearFilter,
        termFilter,
        unitId: effectiveUnitId,
        allowedClasses: isAdmin ? undefined : assignedClasses,
      }),
    [db, scope, yearFilter, termFilter, effectiveUnitId, isAdmin, assignedClasses]
  );

  // Action Plan Creation State (UK Ofsted / BSO Subject Leader Standard)
  const [planTitle, setPlanTitle] = useState('');
  const [planSdpPriority, setPlanSdpPriority] = useState('SDP 1: Curriculum Depth & Digital Literacy');
  const [planOfstedArea, setPlanOfstedArea] = useState<NonNullable<ActionPlanItem['ofstedArea']>>(
    'Quality of Education (Implementation)'
  );
  const [planStartingEvidence, setPlanStartingEvidence] = useState('');
  const [planCpdBudget, setPlanCpdBudget] = useState('1h dept CPD + existing lab software (QAR 0)');
  const [planMonitoringMethods, setPlanMonitoringMethods] = useState<
    NonNullable<ActionPlanItem['monitoringMethods']>
  >(['AfL Data Review', 'Work Scrutiny', 'Pupil Voice']);
  const [planSltSignOff, setPlanSltSignOff] = useState('');
  const [planKpiKey, setPlanKpiKey] = useState('expected_plus');
  const [planTargetVal, setPlanTargetVal] = useState(90);
  const [planOwner, setPlanOwner] = useState(teacherName);
  const [planCriteria, setPlanCriteria] = useState('');
  const [planResources, setPlanResources] = useState('');
  const [planTargetDate, setPlanTargetDate] = useState('2027-06-15');
  const [milestoneDrafts, setMilestoneDrafts] = useState<string[]>([
    'Audit baseline class data & identify target intervention group',
    'Deliver differentiated lab scaffolds & check-ins for 3 weeks',
    'Review mid-cycle progress and evaluate final KPI gain',
  ]);
  const [evidenceInput, setEvidenceInput] = useState<Record<string, string>>({});
  const [evalTargetId, setEvalTargetId] = useState<string | null>(null);
  const [evalForm, setEvalForm] = useState<{
    finalKpiValue: number;
    impactRating: ActionPlanEvaluation['impactRating'];
    reflection: string;
    nextSteps: string;
  }>({
    finalKpiValue: 88,
    impactRating: 'Good',
    reflection: '',
    nextSteps: '',
  });
  const [notice, setNotice] = useState<string | null>(null);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((prev) => (prev === msg ? null : prev)), 3600);
  };

  const handleSeedFromKpiGaps = () => {
    const focusKpis = report.kpis.filter((k) => k.status === 'focus');
    const chosen = focusKpis.length > 0 ? focusKpis.slice(0, 2) : report.kpis.slice(0, 1);
    const now = new Date().toISOString();
    chosen.forEach((k) => {
      const item: ActionPlanItem = {
        id: `ap_${Date.now()}_${k.key}`,
        title: `Raise ${k.label} (${yearFilter}) from ${k.value}${k.unitSuffix} to ${k.benchmark}${k.unitSuffix}`,
        scope,
        yearGroup: yearFilter,
        linkedKpiKey: k.key,
        linkedKpiLabel: k.label,
        baselineKpiValue: k.value,
        targetKpiValue: k.benchmark,
        unitSuffix: k.unitSuffix,
        ownerName: teacherName,
        sdpPriority: 'SDP 1: Raising Attainment & Closing EAL/SEND Gaps',
        ofstedArea: 'Quality of Education (Impact)',
        startingPointEvidence: `Live MyComputing audit shows ${k.label} at ${k.value}${k.unitSuffix} vs BSO/Ofsted benchmark ${k.benchmark}${k.unitSuffix} (${k.detail}).`,
        monitoringMethods: ['AfL Data Review', 'Work Scrutiny', 'Lesson Observation', 'Pupil Voice'],
        cpdAndBudget: 'Targeted department moderation + existing interactive simulators (QAR 0)',
        successCriteria: `Achieve at least ${k.benchmark}${k.unitSuffix} across ${yearFilter} with verified practical and check-in evidence.`,
        resourcesRequired: 'Differentiated lesson scaffolds, interactive hardware/software labs, and weekly RAG triage.',
        startDate: now.slice(0, 10),
        targetDate: '2027-06-15',
        status: 'in-progress',
        milestones: [
          {
            id: `ms_1_${Date.now()}`,
            title: 'Identify Red/Amber pupils and assign targeted support cards',
            dueDate: '2027-02-15',
            done: false,
          },
          {
            id: `ms_2_${Date.now()}`,
            title: 'Run mid-unit formative review & Green-Pen feedback cycle',
            dueDate: '2027-04-01',
            done: false,
          },
          {
            id: `ms_3_${Date.now()}`,
            title: 'Moderate final practical marks & evaluate KPI impact',
            dueDate: '2027-06-10',
            done: false,
          },
        ],
        evidenceLog: [],
        createdAt: now,
        updatedAt: now,
      };
      dataService.upsertActionPlan(item);
    });
    flashNotice(`Generated ${chosen.length} Ofsted/BSO KPI-linked Action Plan item(s) ready to execute!`);
  };

  const handleCreateActionPlan = (e: FormEvent) => {
    e.preventDefault();
    if (!planTitle.trim()) return;
    const matchedKpi = report.kpis.find((k) => k.key === planKpiKey) ?? report.kpis[0];
    const now = new Date().toISOString();
    const item: ActionPlanItem = {
      id: `ap_${Date.now()}`,
      title: planTitle.trim(),
      scope,
      yearGroup: yearFilter,
      linkedKpiKey: matchedKpi.key,
      linkedKpiLabel: matchedKpi.label,
      baselineKpiValue: matchedKpi.value,
      targetKpiValue: planTargetVal,
      unitSuffix: matchedKpi.unitSuffix,
      ownerName: planOwner.trim() || teacherName,
      sdpPriority: planSdpPriority.trim() || undefined,
      ofstedArea: planOfstedArea,
      startingPointEvidence:
        planStartingEvidence.trim() ||
        `Baseline data audit (${matchedKpi.label}: ${matchedKpi.value}${matchedKpi.unitSuffix}).`,
      monitoringMethods: planMonitoringMethods,
      cpdAndBudget: planCpdBudget.trim() || undefined,
      sltSignOff: planSltSignOff.trim() || undefined,
      successCriteria:
        planCriteria.trim() || `Reach ${planTargetVal}${matchedKpi.unitSuffix} on ${matchedKpi.label}.`,
      resourcesRequired:
        planResources.trim() || 'Interactive Computing labs, differentiated lesson guides, and formative AfL checks.',
      startDate: now.slice(0, 10),
      targetDate: planTargetDate,
      status: 'planned',
      milestones: milestoneDrafts
        .filter((m) => m.trim())
        .map((title, idx) => ({
          id: `ms_${Date.now()}_${idx}`,
          title: title.trim(),
          dueDate: planTargetDate,
          done: false,
        })),
      evidenceLog: [],
      createdAt: now,
      updatedAt: now,
    };
    dataService.upsertActionPlan(item);
    setPlanTitle('');
    setPlanStartingEvidence('');
    setPlanCriteria('');
    setPlanResources('');
    flashNotice(`Created Action Plan "${item.title}".`);
  };

  return (
    <div className="space-y-5">
      {/* Header & Switcher */}
      <section className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-strand-programming-deep">
              <TrendingUp className="h-3.5 w-3.5" />
              Longitudinal Analytics · Real-Data KPIs · Action Plan
            </p>
            <h2 className="mt-1 font-display text-xl font-extrabold text-ink-primary">
              Unit, Term &amp; Whole-Year Progress, Printable KPIs &amp; Department Action Plan
            </h2>
            <p className="text-xs text-slate-600">
              Track student progress across every unit, term, and the full academic year, print live KPI scorecards, and develop, execute, and evaluate improvement action plans.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setView('kpis')}
              className={
                view === 'kpis'
                  ? 'studio-tab-active text-xs px-3.5 py-2'
                  : 'studio-tab-inactive text-xs px-3.5 py-2'
              }
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Progress &amp; Printable KPIs
            </button>
            <button
              type="button"
              onClick={() => setView('action-plan')}
              className={
                view === 'action-plan'
                  ? 'studio-tab-active text-xs px-3.5 py-2'
                  : 'studio-tab-inactive text-xs px-3.5 py-2'
              }
            >
              <Target className="h-3.5 w-3.5" />
              Action Plan ({actionPlans.length})
            </button>
            <button
              type="button"
              onClick={() => setView('qa-dfe')}
              className={
                view === 'qa-dfe'
                  ? 'studio-tab-active text-xs px-3.5 py-2'
                  : 'studio-tab-inactive text-xs px-3.5 py-2'
              }
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              DfE Audit &amp; QA Hub ({(db.settings.schedule.qaRecords ?? []).length})
            </button>
            <button
              type="button"
              onClick={() => setView('governors-attendance')}
              className={
                view === 'governors-attendance'
                  ? 'studio-tab-active text-xs px-3.5 py-2'
                  : 'studio-tab-inactive text-xs px-3.5 py-2'
              }
            >
              <FileText className="h-3.5 w-3.5" />
              Governors PDF &amp; Attendance
            </button>
          </div>
        </div>

        {/* Shared Scope Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-canvas p-1 border border-slate-200">
              {(
                [
                  { id: 'unit' as const, label: 'Single Unit' },
                  { id: 'term' as const, label: 'Term' },
                  { id: 'year' as const, label: 'Whole Year' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setScope(s.id)}
                  className={`rounded-lg px-3 py-1 text-xs font-extrabold transition-colors ${
                    scope === s.id
                      ? 'bg-strand-systems text-white'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <PrismSelect
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value as YearGroup | 'All KS2')}
              className="studio-input py-1.5 px-3 text-xs font-bold"
            >
              {YEAR_OPTIONS.map((yg) => (
                <option key={yg} value={yg}>
                  {yg}
                </option>
              ))}
            </PrismSelect>

            {scope === 'term' && (
              <PrismSelect
                value={termFilter}
                onChange={(e) => setTermFilter(e.target.value as TermId)}
                className="studio-input py-1.5 px-3 text-xs font-bold"
              >
                {TERMS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </PrismSelect>
            )}

            {scope === 'unit' && (
              <PrismSelect
                value={effectiveUnitId}
                onChange={(e) => setUnitId(e.target.value)}
                className="studio-input py-1.5 px-3 text-xs font-bold max-w-[260px]"
              >
                {scopeUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.yearGroup} · {u.title}
                  </option>
                ))}
              </PrismSelect>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {view === 'kpis' ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    printHtmlDocument({
                      title: `KPI Report — ${report.scopeLabel} (${yearFilter})`,
                      subtitle: `Prepared by ${teacherName} · Cohort: ${report.pupilCount} pupils · DfE KS2 & BSO Standards`,
                      bodyHtml: buildPrintableKpiReportHtml(report, teacherName),
                    })
                  }
                  className="studio-btn-primary text-xs px-3.5 py-2"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print KPI Report (A4)
                </button>
                <SaveToDriveButton
                  fileName={`MyComputing_KPI_${scope}_${yearFilter.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.html`}
                  getContent={() => buildPrintableKpiReportHtml(report, teacherName)}
                  category="kpi"
                  savedBy={teacherName}
                  compact
                  label="Save KPIs to Drive"
                />
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() =>
                    printHtmlDocument({
                      title: `Action Plan — ${new Date().toISOString().slice(0, 10)}`,
                      bodyHtml: buildPrintableActionPlanHtml(actionPlans, teacherName),
                    })
                  }
                  className="studio-btn-primary text-xs px-3.5 py-2"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Action Plan (A4)
                </button>
                <SaveToDriveButton
                  fileName={`MyComputing_Action_Plan_${new Date().toISOString().slice(0, 10)}.html`}
                  getContent={() => buildPrintableActionPlanHtml(actionPlans, teacherName)}
                  category="action-plan"
                  savedBy={teacherName}
                  compact
                  label="Save Plan to Drive"
                />
              </>
            )}
          </div>
        </div>

        {notice && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 inline-flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-700" />
            {notice}
          </div>
        )}
      </section>

      {/* VIEW 1: REAL-DATA KPIs & LONGITUDINAL TRAJECTORIES */}
      {view === 'kpis' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {report.kpis.map((k) => (
              <div
                key={k.key}
                className={`studio-card p-4 space-y-1.5 border-t-[3px] ${
                  k.status === 'exceeding'
                    ? 'border-t-[#0F8B6D]'
                    : k.status === 'on-track'
                      ? 'border-t-[#2554D4]'
                      : 'border-t-[#E04E32]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-700">{k.label}</span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                      k.status === 'exceeding'
                        ? 'bg-emerald-50 text-emerald-900'
                        : k.status === 'on-track'
                          ? 'bg-blue-50 text-strand-systems-deep'
                          : 'bg-strand-media-tint text-strand-media-deep'
                    }`}
                  >
                    {k.status === 'exceeding'
                      ? 'Target Met'
                      : k.status === 'on-track'
                        ? 'On Track'
                        : 'Action Needed'}
                  </span>
                </div>
                <div className="font-display text-2xl font-black text-ink-primary tabular-nums">
                  {k.value}
                  <span className="text-sm font-bold text-slate-500">{k.unitSuffix}</span>
                </div>
                <div className="text-xs text-slate-600">
                  Target: <strong>{k.benchmark}{k.unitSuffix}</strong> · {k.detail}
                </div>
              </div>
            ))}
          </div>

          <OfficialGradingSummaryStrip
            db={db}
            yearFilter={yearFilter}
            termFilter={scope === 'year' ? 'All Terms' : termFilter}
            allowedClasses={isAdmin ? undefined : assignedClasses}
          />

          {(() => {
            const baselineRecords = Object.values(db.settings.schedule.unitBaselines ?? {});
            if (baselineRecords.length === 0) {
              return (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong className="text-ink-primary">Value-Added Learning Gain (Pre → Post):</strong>{' '}
                    Pre-unit diagnostic baseline tracking is active. Scores appear automatically once pupils complete Lesson 1’s optional Start-of-Unit Check.
                  </span>
                  <span className="rounded-full bg-strand-systems-tint px-2.5 py-0.5 font-mono text-xs font-extrabold text-strand-systems-deep">
                    Baseline Active
                  </span>
                </div>
              );
            }
            const avgPre = Math.round(
              baselineRecords.reduce((acc, r) => acc + r.preScorePct, 0) / baselineRecords.length
            );
            const matchedScores = baselineRecords
              .map((r) => {
                const pupilScores = db.gameScores.filter((g) => g.studentCode === r.studentCode);
                if (pupilScores.length === 0) return null;
                return Math.round(
                  pupilScores.reduce((acc, s) => acc + s.bestScorePct, 0) / pupilScores.length
                );
              })
              .filter((v): v is number => v !== null);
            const avgPost =
              matchedScores.length > 0
                ? Math.round(matchedScores.reduce((acc, v) => acc + v, 0) / matchedScores.length)
                : avgPre;
            const gain = computeUnitLearningGainDelta(avgPre, avgPost);
            return (
              <div className="rounded-xl border border-strand-programming/30 bg-strand-programming-tint px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
                <div className="text-strand-programming-deep">
                  <strong className="text-ink-primary">Value-Added Learning Gain (Pre → Post):</strong>{' '}
                  {baselineRecords.length} baseline check{baselineRecords.length === 1 ? '' : 's'} recorded · Average{' '}
                  <strong>{gain.prePct}%</strong> pre → <strong>{gain.postPct}%</strong> post
                </div>
                <span className="rounded-full bg-strand-programming px-3 py-0.5 font-mono text-xs font-extrabold text-white">
                  {gain.label}
                </span>
              </div>
            );
          })()}

          {/* 4-Strand Mastery Progress Bars */}
          <section className="studio-card p-5 space-y-3">
            <h3 className="font-display text-base font-extrabold text-ink-primary">
              Computing Strand Mastery — {report.scopeLabel}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {report.strands.map((st) => (
                <div key={st.strand} className="rounded-xl border border-slate-200 bg-canvas p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between font-extrabold text-ink-primary">
                    <span>{st.strand}</span>
                    <span className="text-strand-programming-deep">
                      {st.greenPct}% Green · {st.quizAvgPct}% Quiz Avg
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-strand-systems transition-all"
                      style={{ width: `${Math.max(4, st.greenPct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* UK DfE 3-Pillar NC Balance + BSO Disaggregated Cohort Equity Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="studio-card p-5 space-y-3">
              <div>
                <h3 className="font-display text-sm font-extrabold text-ink-primary">
                  DfE National Curriculum 3-Pillar Coverage (Ofsted Research Review)
                </h3>
                <p className="text-xs text-slate-600">
                  Monitors balance across Computer Science, Information Technology, and Digital Literacy &amp; E-Safety.
                </p>
              </div>
              <div className="space-y-2 text-xs">
                {report.ncPillars.map((p) => (
                  <div
                    key={p.pillar}
                    className="rounded-xl border border-slate-200 bg-canvas p-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-extrabold text-ink-primary">{p.pillar}</div>
                      <div className="text-xs text-slate-600">{p.unitsMapped} units mapped</div>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-xs font-bold">
                      <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-900">
                        {p.greenPct}% Green
                      </span>
                      <span className="rounded bg-blue-100 px-2 py-0.5 text-strand-systems-deep">
                        {p.quizAvgPct}% Quiz
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="studio-card p-5 space-y-3 overflow-x-auto">
              <div>
                <h3 className="font-display text-sm font-extrabold text-ink-primary">
                  BSO / Ofsted Cohort Equity Breakdown (Inclusion &amp; Gap Tracking)
                </h3>
                <p className="text-xs text-slate-600">
                  Compares All Pupils against EAL, SEND, and Greater Depth cohorts for inspection readiness.
                </p>
              </div>
              <table className="w-full min-w-[420px] border-collapse text-xs">
                <thead>
                  <tr className="bg-canvas text-left">
                    <th className="border border-slate-200 px-2.5 py-1.5 font-extrabold">Cohort Group</th>
                    <th className="border border-slate-200 px-2 py-1.5 text-center font-extrabold">N</th>
                    <th className="border border-slate-200 px-2 py-1.5 text-center font-extrabold">Exp+</th>
                    <th className="border border-slate-200 px-2 py-1.5 text-center font-extrabold">GD</th>
                    <th className="border border-slate-200 px-2 py-1.5 text-center font-extrabold">Quiz</th>
                  </tr>
                </thead>
                <tbody>
                  {report.cohortEquity.map((c) => (
                    <tr key={c.groupLabel} className="bg-white">
                      <td className="border border-slate-200 px-2.5 py-1.5 font-bold text-ink-primary">
                        {c.groupLabel}
                      </td>
                      <td className="border border-slate-200 px-2 py-1.5 text-center font-mono">
                        {c.pupilCount}
                      </td>
                      <td className="border border-slate-200 px-2 py-1.5 text-center font-mono font-extrabold text-strand-systems-deep">
                        {c.expectedPlusPct}%
                      </td>
                      <td className="border border-slate-200 px-2 py-1.5 text-center font-mono text-emerald-800">
                        {c.greaterDepthPct}%
                      </td>
                      <td className="border border-slate-200 px-2 py-1.5 text-center font-mono">
                        {c.quizAvgPct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

          {/* Student Longitudinal Progress Table (Unit / Term 1 -> Term 2 -> Term 3 -> Whole Year) */}
          <section className="studio-card p-5 space-y-3 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-extrabold text-ink-primary">
                  Student Longitudinal Progress Tracker ({report.trajectories.length} Pupils)
                </h3>
                <p className="text-xs text-slate-500">
                  Tracks Term 1 → Term 2 → Term 3 marks (/25), progress delta &amp; formal A4 landscape Annual Certificates
                </p>
              </div>
              <button
                type="button"
                disabled={report.trajectories.length === 0}
                onClick={() => {
                  const sortedRows = [...report.trajectories].sort(
                    (a, b) =>
                      a.student.yearGroup.localeCompare(b.student.yearGroup, undefined, {
                        numeric: true,
                      }) ||
                      a.student.className.localeCompare(b.student.className, undefined, {
                        numeric: true,
                      }) ||
                      a.student.displayName.localeCompare(b.student.displayName)
                  );
                  const payloads = sortedRows.map((row) =>
                    buildAnnualProgressCertificatePayload(row, teacherName)
                  );
                  void import('../../utils/houseStyleCertificatePdf').then(
                    ({ exportHouseStyleCertificatesPdf }) =>
                      exportHouseStyleCertificatesPdf(
                        payloads,
                        `NIS-West-Bay-Annual-Certificates-${yearFilter.replace(/\s+/g, '-')}`
                      )
                  );
                }}
                className="studio-btn-accent text-xs px-3.5 py-2 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  Bulk Annual Certificates ({yearFilter} · {report.trajectories.length})
                </span>
              </button>
            </div>
            <table className="w-full min-w-[760px] border-collapse text-xs">
              <thead>
                <tr className="bg-canvas text-left">
                  <th className="border border-slate-200 px-3 py-2 font-extrabold">Pupil &amp; Class</th>
                  <th className="border border-slate-200 px-2.5 py-2 text-center font-extrabold">T1 (/25)</th>
                  <th className="border border-slate-200 px-2.5 py-2 text-center font-extrabold">T2 (/25)</th>
                  <th className="border border-slate-200 px-2.5 py-2 text-center font-extrabold">T3 (/25)</th>
                  <th className="border border-slate-200 px-2.5 py-2 text-center font-extrabold">Overall</th>
                  <th className="border border-slate-200 px-2.5 py-2 text-center font-extrabold">Delta</th>
                  <th className="border border-slate-200 px-2.5 py-2 text-center font-extrabold">Quiz Avg</th>
                  <th className="border border-slate-200 px-2.5 py-2 text-center font-extrabold">Trajectory</th>
                  <th className="border border-slate-200 px-2.5 py-2 text-center font-extrabold">Annual Cert</th>
                </tr>
              </thead>
              <tbody>
                {report.trajectories.slice(0, 60).map((row) => (
                  <tr key={row.student.code} className="bg-white hover:bg-blue-50/30">
                    <td className="border border-slate-200 px-3 py-2">
                      <div className="font-extrabold text-ink-primary">{row.student.displayName}</div>
                      <div className="text-xs text-slate-500">
                        {row.student.className} · {row.student.yearGroup} · {row.student.code}
                      </div>
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2 text-center font-mono">
                      {row.term1Mark !== null ? row.term1Mark : '—'}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2 text-center font-mono">
                      {row.term2Mark !== null ? row.term2Mark : '—'}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2 text-center font-mono">
                      {row.term3Mark !== null ? row.term3Mark : '—'}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2 text-center font-mono font-extrabold text-strand-systems-deep">
                      {row.overallMark !== null ? `${row.overallMark}/25` : '—'}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2 text-center font-mono font-bold">
                      {row.progressDelta !== null
                        ? `${row.progressDelta > 0 ? '+' : ''}${row.progressDelta}`
                        : '—'}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2 text-center font-mono">
                      {row.quizAvgPct !== null ? `${row.quizAvgPct}%` : '—'}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2 text-center">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-extrabold uppercase ${
                          row.trajectory === 'improving'
                            ? 'bg-emerald-100 text-emerald-900'
                            : row.trajectory === 'needs-support'
                              ? 'bg-strand-media-tint text-strand-media-deep'
                              : 'bg-blue-50 text-strand-systems-deep'
                        }`}
                      >
                        {row.trajectory}
                      </span>
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          printHtmlDocument({
                            title: `Annual Certificate — ${row.student.displayName}`,
                            bodyHtml: buildWholeYearPupilCertificateHtml(row, teacherName),
                            landscape: true,
                            showWatermark: false,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-400 bg-strand-data-tint px-2.5 py-1 text-xs font-bold text-strand-data-deep hover:bg-amber-100"
                      >
                        <Award className="h-3 w-3" />
                        Certificate
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Multi-Year Longitudinal Tracking (Year 3 -> Year 6 Cohort Progression & Archives) */}
          <LongitudinalProgressionPanel teacherName={teacherName} />
        </>
      )}

      {/* VIEW 2: ACTION PLAN (UK OFSTED / BSO INTENT -> IMPLEMENTATION -> IMPACT) */}
      {view === 'action-plan' && (
        <div className="space-y-5">
          {/* Develop New Action Plan */}
          <section className="studio-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h3 className="font-display text-base font-extrabold text-ink-primary inline-flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-strand-systems" />
                  Step 1 — Develop Subject Leader Action Plan (Ofsted / BSO Standard)
                </h3>
                <p className="text-xs text-slate-600">
                  Structured around Intent, Implementation &amp; Impact with SDP links, baseline audit evidence, CPD/budget, monitoring methods, and SLT sign-off.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSeedFromKpiGaps}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-950 hover:bg-emerald-100"
              >
                <Target className="h-3.5 w-3.5 text-strand-programming" />
                Auto-Seed From Live KPI Gaps
              </button>
            </div>

            <form onSubmit={handleCreateActionPlan} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div className="lg:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Action Plan Priority / Goal</label>
                  <input aria-label="Strengthen Year 5 Programming Debugging & PRIMM Mastery"
                    type="text"
                    value={planTitle}
                    onChange={(e) => setPlanTitle(e.target.value)}
                    placeholder="e.g. Strengthen Year 5 Programming Debugging & PRIMM Mastery"
                    className="studio-input w-full py-1.5 px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Ofsted / BSO Inspection Area</label>
                  <PrismSelect
                    value={planOfstedArea}
                    onChange={(e) =>
                      setPlanOfstedArea(e.target.value as NonNullable<ActionPlanItem['ofstedArea']>)
                    }
                    className="studio-input w-full py-1.5 px-2.5 text-xs font-bold"
                  >
                    <option value="Quality of Education (Intent)">Quality of Education (Intent)</option>
                    <option value="Quality of Education (Implementation)">Quality of Education (Implementation)</option>
                    <option value="Quality of Education (Impact)">Quality of Education (Impact)</option>
                    <option value="Behaviour & Attitudes">Behaviour &amp; Attitudes</option>
                    <option value="Personal Development & E-Safety">Personal Development &amp; E-Safety</option>
                    <option value="Leadership & Management">Leadership &amp; Management</option>
                  </PrismSelect>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">School Development Plan (SDP) Link</label>
                  <input aria-label="SDP 1: Digital Literacy"
                    type="text"
                    value={planSdpPriority}
                    onChange={(e) => setPlanSdpPriority(e.target.value)}
                    placeholder="e.g. SDP 1: Digital Literacy"
                    className="studio-input w-full py-1.5 px-3 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Linked Live KPI</label>
                  <PrismSelect
                    value={planKpiKey}
                    onChange={(e) => setPlanKpiKey(e.target.value)}
                    className="studio-input w-full py-1.5 px-2.5 text-xs font-bold"
                  >
                    {report.kpis.map((k) => (
                      <option key={k.key} value={k.key}>
                        {k.label} (Now {k.value}{k.unitSuffix})
                      </option>
                    ))}
                  </PrismSelect>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target KPI &amp; Review Date</label>
                  <div className="flex gap-1.5">
                    <input aria-label="number input"
                      type="number"
                      value={planTargetVal}
                      onChange={(e) => setPlanTargetVal(Number(e.target.value) || 85)}
                      className="studio-input w-20 py-1.5 px-2 text-xs font-mono text-center"
                    />
                    <input aria-label="date input"
                      type="date"
                      value={planTargetDate}
                      onChange={(e) => setPlanTargetDate(e.target.value)}
                      className="studio-input flex-1 py-1.5 px-2 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Subject Lead / Owner</label>
                  <input aria-label="Subject Lead / Owner"
                    type="text"
                    value={planOwner}
                    onChange={(e) => setPlanOwner(e.target.value)}
                    className="studio-input w-full py-1.5 px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">SLT / Governor Sign-Off</label>
                  <input aria-label="Head of Primary / SLT"
                    type="text"
                    value={planSltSignOff}
                    onChange={(e) => setPlanSltSignOff(e.target.value)}
                    placeholder="e.g. Head of Primary / SLT"
                    className="studio-input w-full py-1.5 px-3 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Starting Point &amp; Audit Evidence</label>
                  <input aria-label="What current data / work scrutiny shows"
                    type="text"
                    value={planStartingEvidence}
                    onChange={(e) => setPlanStartingEvidence(e.target.value)}
                    placeholder="What current data / work scrutiny shows..."
                    className="studio-input w-full py-1.5 px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">SMART Success Criteria (Pupil Impact)</label>
                  <input aria-label="Measurable evidence of pupil progress"
                    type="text"
                    value={planCriteria}
                    onChange={(e) => setPlanCriteria(e.target.value)}
                    placeholder="Measurable evidence of pupil progress"
                    className="studio-input w-full py-1.5 px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">CPD, Time &amp; Budget Resources</label>
                  <input aria-label="CPD sessions, hardware, QAR cost"
                    type="text"
                    value={planCpdBudget}
                    onChange={(e) => setPlanCpdBudget(e.target.value)}
                    placeholder="CPD sessions, hardware, QAR cost..."
                    className="studio-input w-full py-1.5 px-3 text-xs"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-canvas p-3 space-y-2">
                <span className="block font-bold text-slate-700">
                  Monitoring &amp; Quality Assurance Methods (Ofsted Deep-Dive Evidence):
                </span>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      'Lesson Observation',
                      'Work Scrutiny',
                      'Pupil Voice',
                      'AfL Data Review',
                      'Book/Portfolio Look',
                      'Parent Feedback',
                    ] as const
                  ).map((method) => {
                    const active = planMonitoringMethods.includes(method);
                    return (
                      <button
                        key={method}
                        type="button"
                        onClick={() =>
                          setPlanMonitoringMethods((prev) =>
                            prev.includes(method)
                              ? prev.filter((m) => m !== method)
                              : [...prev, method]
                          )
                        }
                        className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${
                          active
                            ? 'border-strand-systems bg-strand-systems text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-blue-50'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {method}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end">
                <button type="submit" className="studio-btn-primary text-xs px-4 py-2">
                  <Plus className="h-3.5 w-3.5" />
                  Add Action Plan
                </button>
              </div>
            </form>
          </section>

          {/* Execute, Run & Evaluate Action Plans */}
          <div className="space-y-4">
            {actionPlans.length === 0 ? (
              <section className="studio-card p-6 text-center text-xs text-slate-500">
                No action plans yet. Click “Auto-Seed From Live KPI Gaps” or create a custom goal above to begin executing and evaluating.
              </section>
            ) : (
              actionPlans.map((plan) => {
                const doneCount = plan.milestones.filter((m) => m.done).length;
                const progressPct =
                  plan.milestones.length > 0
                    ? Math.round((doneCount / plan.milestones.length) * 100)
                    : 0;
                const isEvaluating = evalTargetId === plan.id;

                return (
                  <section key={plan.id} className="studio-card p-5 space-y-4 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-display text-base font-extrabold text-ink-primary">
                            {plan.title}
                          </h4>
                          <span className="rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-xs font-extrabold uppercase text-strand-systems-deep">
                            {plan.scope} · {plan.yearGroup}
                          </span>
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-extrabold uppercase text-strand-programming-deep">
                            {plan.status} ({progressPct}%)
                          </span>
                        </div>
                        <div className="text-slate-600">
                          <strong>KPI:</strong> {plan.linkedKpiLabel} · Baseline{' '}
                          <strong>{plan.baselineKpiValue}{plan.unitSuffix}</strong> → Target{' '}
                          <strong>{plan.targetKpiValue}{plan.unitSuffix}</strong> · Owner:{' '}
                          <strong>{plan.ownerName}</strong> · Due {plan.targetDate}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <PrismSelect
                          value={plan.status}
                          onChange={(e) =>
                            dataService.upsertActionPlan({
                              ...plan,
                              status: e.target.value as ActionPlanItem['status'],
                            })
                          }
                          className="studio-input py-1 px-2 text-xs font-bold"
                        >
                          <option value="planned">Planned</option>
                          <option value="in-progress">In Progress</option>
                          <option value="on-track">On Track</option>
                          <option value="at-risk">At Risk</option>
                          <option value="completed">Completed</option>
                        </PrismSelect>
                        <button
                          type="button"
                          onClick={() => {
                            setEvalTargetId(isEvaluating ? null : plan.id);
                            setEvalForm({
                              finalKpiValue: plan.evaluation?.finalKpiValue ?? plan.targetKpiValue,
                              impactRating: plan.evaluation?.impactRating ?? 'Good',
                              reflection: plan.evaluation?.reflection ?? '',
                              nextSteps: plan.evaluation?.nextSteps ?? '',
                            });
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-950 hover:bg-emerald-100"
                        >
                          <ClipboardCheck className="h-3.5 w-3.5" />
                          Evaluate
                        </button>
                        <button
                          type="button"
                          onClick={() => dataService.deleteActionPlan(plan.id)}
                          aria-label="Delete action plan"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-strand-media-tint hover:text-strand-media"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Execution Progress Bar + Milestones */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between font-bold text-slate-700">
                          <span>Step 2 — Execute Milestones ({doneCount}/{plan.milestones.length})</span>
                          <span>{progressPct}%</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-strand-programming transition-all"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        <div className="space-y-1.5 pt-1">
                          {plan.milestones.map((m) => (
                            <label
                              key={m.id}
                              className="flex items-start gap-2 rounded-lg border border-slate-200 bg-canvas px-3 py-2 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={m.done}
                                onChange={() => dataService.toggleActionPlanMilestone(plan.id, m.id)}
                                className="mt-0.5 accent-strand-programming"
                              />
                              <span className={m.done ? 'line-through text-slate-500' : 'font-semibold text-slate-800'}>
                                {m.title}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>

                      {/* Evidence Log */}
                      <div className="space-y-2">
                        <div className="font-bold text-slate-700">Running Evidence Log</div>
                        <div className="flex gap-2">
                          <input aria-label="Log observation, moderation check, or lesson impact"
                            type="text"
                            value={evidenceInput[plan.id] ?? ''}
                            onChange={(e) =>
                              setEvidenceInput((prev) => ({ ...prev, [plan.id]: e.target.value }))
                            }
                            placeholder="Log observation, moderation check, or lesson impact…"
                            className="studio-input flex-1 py-1.5 px-3 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const note = (evidenceInput[plan.id] ?? '').trim();
                              if (!note) return;
                              dataService.addActionPlanEvidence(plan.id, teacherName, note);
                              setEvidenceInput((prev) => ({ ...prev, [plan.id]: '' }));
                            }}
                            className="studio-btn-secondary text-xs px-3 py-1.5"
                          >
                            Log Evidence
                          </button>
                        </div>
                        <div className="space-y-1.5 max-h-36 overflow-y-auto">
                          {plan.evidenceLog.map((ev) => (
                            <div key={ev.id} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5">
                              <span className="font-mono text-xs font-bold text-slate-500">
                                {ev.date} · {ev.author}:{' '}
                              </span>
                              <span className="text-slate-800">{ev.note}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Step 3 — Evaluation Card / Form */}
                    {plan.evaluation && !isEvaluating && (
                      <div className="rounded-xl border-2 border-emerald-300 bg-emerald-50/70 p-3.5 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-extrabold text-emerald-950">
                          <span className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="h-4 w-4 text-strand-programming" />
                            Step 3 — Final Evaluation: {plan.evaluation.impactRating}
                          </span>
                          <span>
                            Final KPI: {plan.evaluation.finalKpiValue}{plan.unitSuffix} (Change:{' '}
                            {(plan.evaluation.finalKpiValue - plan.baselineKpiValue) >= 0 ? '+' : ''}
                            {(plan.evaluation.finalKpiValue - plan.baselineKpiValue).toFixed(1)}
                            {plan.unitSuffix})
                          </span>
                        </div>
                        <p className="text-emerald-950">
                          <strong>Impact Reflection:</strong> {plan.evaluation.reflection}
                        </p>
                        <p className="text-emerald-900">
                          <strong>Next Cycle Steps:</strong> {plan.evaluation.nextSteps}
                        </p>
                      </div>
                    )}

                    {isEvaluating && (
                      <div className="rounded-xl border-2 border-strand-systems bg-blue-50/40 p-4 space-y-3">
                        <div className="font-display text-sm font-extrabold text-strand-systems-deep">
                          Evaluate Action Plan Impact
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">
                              Final Achieved KPI ({plan.unitSuffix})
                            </label>
                            <input aria-label="number input"
                              type="number"
                              value={evalForm.finalKpiValue}
                              onChange={(e) =>
                                setEvalForm((f) => ({
                                  ...f,
                                  finalKpiValue: Number(e.target.value) || 0,
                                }))
                              }
                              className="studio-input w-full py-1.5 px-3 text-xs bg-white"
                            />
                          </div>
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">
                              BSO Impact Rating
                            </label>
                            <PrismSelect
                              value={evalForm.impactRating}
                              onChange={(e) =>
                                setEvalForm((f) => ({
                                  ...f,
                                  impactRating: e.target.value as ActionPlanEvaluation['impactRating'],
                                }))
                              }
                              className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
                            >
                              <option value="Outstanding">Outstanding</option>
                              <option value="Good">Good</option>
                              <option value="Developing">Developing</option>
                              <option value="Needs Focus">Needs Focus</option>
                            </PrismSelect>
                          </div>
                        </div>
                        <textarea
                          rows={2}
                          value={evalForm.reflection}
                          onChange={(e) => setEvalForm((f) => ({ ...f, reflection: e.target.value }))}
                          placeholder="What worked well and what evidence proves the pupil impact?"
                          className="studio-input w-full p-2.5 text-xs bg-white"
                        />
                        <textarea
                          rows={2}
                          value={evalForm.nextSteps}
                          onChange={(e) => setEvalForm((f) => ({ ...f, nextSteps: e.target.value }))}
                          placeholder="Recommended next steps for the next unit or term…"
                          className="studio-input w-full p-2.5 text-xs bg-white"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEvalTargetId(null)}
                            className="studio-btn-secondary text-xs px-3 py-1.5"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              dataService.evaluateActionPlan(plan.id, {
                                ...evalForm,
                                evaluatedBy: teacherName,
                                evaluatedAt: new Date().toISOString(),
                              });
                              setEvalTargetId(null);
                              flashNotice(`Saved final evaluation for "${plan.title}".`);
                            }}
                            className="studio-btn-primary text-xs px-4 py-1.5"
                          >
                            Save Final Evaluation
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                );
              })
            )}
          </div>
        </div>
      )}

      {view === 'qa-dfe' && (
        <div className="space-y-5">
          <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setQaSubView('curriculum')}
              className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                qaSubView === 'curriculum'
                  ? 'bg-strand-systems text-white'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              DfE Coverage &amp; Cross-Curricular Intent
            </button>
            <button
              type="button"
              onClick={() => setQaSubView('cpd-qa')}
              className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                qaSubView === 'cpd-qa'
                  ? 'bg-strand-systems text-white'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              Staff CPD, EdTech Governance &amp; QA Hub
            </button>
          </div>

          {qaSubView === 'curriculum' ? (
            <div className="space-y-6">
              <DfeCoverageMatrixPanel />
              <CrossCurricularIntentPanel teacherName={teacherName} />
            </div>
          ) : (
            <div className="space-y-6">
              <StaffCpdAndEdTechGovernancePanel teacherName={teacherName} />
              <SubjectLeaderQaHubPanel
                teacherName={teacherName}
                onJumpToActionPlan={() => setView('action-plan')}
              />
            </div>
          )}
        </div>
      )}

      {view === 'governors-attendance' && (
        <div className="space-y-6">
          <GovernorsExecutiveBriefingPanel teacherName={teacherName} />
          <AttendanceCorrelationPanel />
        </div>
      )}
    </div>
  );
}
