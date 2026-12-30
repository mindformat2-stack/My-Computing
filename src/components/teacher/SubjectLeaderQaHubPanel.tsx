import {
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileSearch,
  MessageCircle,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  ActionPlanItem,
  SubjectLeaderQaRecord,
  SubjectLeaderQaType,
  YearGroup,
} from '../../types/afl';
import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import { escapePrintHtml, printHtmlDocument } from '../../utils/printHelper';
import { PrismSelect } from '../shared/PrismSelect';

interface SubjectLeaderQaHubPanelProps {
  teacherName: string;
  onJumpToActionPlan?: () => void;
}

const QA_TYPE_META: Record<
  SubjectLeaderQaType,
  { label: string; badgeClass: string; icon: typeof Eye }
> = {
  'learning-walk': {
    label: 'Learning Walk',
    badgeClass: 'bg-blue-100 text-strand-systems-deep border-blue-200',
    icon: Eye,
  },
  'work-scrutiny': {
    label: 'Work Scrutiny',
    badgeClass: 'bg-purple-100 text-purple-900 border-purple-200',
    icon: FileSearch,
  },
  'pupil-voice': {
    label: 'Pupil Voice',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-200',
    icon: MessageCircle,
  },
};

export function SubjectLeaderQaHubPanel({
  teacherName,
  onJumpToActionPlan,
}: SubjectLeaderQaHubPanelProps) {
  const db = useAfLDatabase();
  const [qaType, setQaType] = useState<SubjectLeaderQaType>('learning-walk');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [yearGroup, setYearGroup] = useState<YearGroup>('Year 4');
  const [className, setClassName] = useState('');
  const [strand, setStrand] = useState<SubjectLeaderQaRecord['strand']>('CS');
  const [rating, setRating] = useState<SubjectLeaderQaRecord['rating']>('Strong');
  const [focusTitle, setFocusTitle] = useState('');
  const [strengths, setStrengths] = useState('');
  const [developmentArea, setDevelopmentArea] = useState('');
  const [pupilQuote, setPupilQuote] = useState('');
  const [filterType, setFilterType] = useState<'ALL' | SubjectLeaderQaType>('ALL');
  const [notice, setNotice] = useState<string | null>(null);

  const classOptions = useMemo(() => {
    const set = new Set(
      getVisibleSchoolStudents(db.students)
        .filter((s) => s.yearGroup === yearGroup)
        .map((s) => s.className)
    );
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [db.students, yearGroup]);

  const effectiveClass = className && classOptions.includes(className) ? className : classOptions[0] || `${yearGroup}`;
  const records = db.settings.schedule.qaRecords ?? [];
  const filteredRecords = useMemo(
    () => records.filter((r) => filterType === 'ALL' || r.qaType === filterType),
    [records, filterType]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!focusTitle.trim() || !strengths.trim() || !developmentArea.trim()) return;
    dataService.addSubjectLeaderQaRecord({
      qaType,
      date,
      yearGroup,
      className: effectiveClass,
      strand,
      observerName: teacherName,
      focusTitle,
      strengths,
      developmentArea,
      pupilQuote,
      rating,
    });
    setFocusTitle('');
    setStrengths('');
    setDevelopmentArea('');
    setPupilQuote('');
    setNotice('QA record logged to the Subject Leader Evidence Register.');
    window.setTimeout(() => setNotice(null), 3000);
  };

  const handlePromoteToActionPlan = (rec: SubjectLeaderQaRecord) => {
    const nowIso = new Date().toISOString();
    const planId = `ap_qa_${Date.now()}`;
    const targetDate = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const monitoring: NonNullable<ActionPlanItem['monitoringMethods']> =
      rec.qaType === 'learning-walk'
        ? ['Lesson Observation', 'AfL Data Review']
        : rec.qaType === 'work-scrutiny'
          ? ['Work Scrutiny', 'Book/Portfolio Look']
          : ['Pupil Voice', 'AfL Data Review'];

    const plan: ActionPlanItem = {
      id: planId,
      title: `QA Follow-Up (${rec.className}): ${rec.focusTitle}`,
      scope: 'term',
      yearGroup: rec.yearGroup,
      linkedKpiKey: 'expected_plus',
      linkedKpiLabel: `${rec.strand} Quality Assurance Target`,
      baselineKpiValue: 75,
      targetKpiValue: 90,
      unitSuffix: '%',
      ownerName: teacherName,
      sdpPriority: 'SDP 1: Computing Teaching & Learning Consistency',
      ofstedArea: 'Quality of Education (Implementation)',
      startingPointEvidence: `${QA_TYPE_META[rec.qaType].label} (${rec.date}, ${rec.className}): ${rec.developmentArea}`,
      monitoringMethods: monitoring,
      successCriteria: `Address "${rec.developmentArea}" with measurable improvement verified at follow-up QA review.`,
      resourcesRequired: 'Department modelling scaffolds & 15-minute team moderation check.',
      startDate: rec.date,
      targetDate,
      status: 'in-progress',
      milestones: [
        {
          id: `m1_${Date.now()}`,
          title: `Share QA feedback & model approach for ${rec.className}`,
          dueDate: targetDate,
          done: false,
        },
        {
          id: `m2_${Date.now()}`,
          title: 'Re-visit class / portfolio sample after 3 weeks to verify impact',
          dueDate: targetDate,
          done: false,
        },
      ],
      evidenceLog: [
        {
          id: `ev_${Date.now()}`,
          date: nowIso,
          author: teacherName,
          note: `Promoted from ${QA_TYPE_META[rec.qaType].label}: Strengths — ${rec.strengths}`,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    dataService.upsertActionPlan(plan);
    dataService.updateSubjectLeaderQaStatus(rec.id, 'in-action-plan', planId);
    setNotice(`Created linked Department Action Plan for "${rec.focusTitle}".`);
    window.setTimeout(() => setNotice(null), 3500);
  };

  const handlePrintQaPack = () => {
    const rowsHtml = filteredRecords
      .map(
        (r) => `<tr>
        <td><strong>${escapePrintHtml(r.date)}</strong><br />${escapePrintHtml(QA_TYPE_META[r.qaType].label)}</td>
        <td>${escapePrintHtml(r.yearGroup)} · ${escapePrintHtml(r.className)}<br />Strand: ${escapePrintHtml(r.strand)}</td>
        <td><strong>${escapePrintHtml(r.focusTitle)}</strong><br /><em>${escapePrintHtml(r.rating)}</em></td>
        <td>${escapePrintHtml(r.strengths)}${r.pupilQuote ? `<div style="margin-top:4px;color:#1E3A8A;"><em>“${escapePrintHtml(r.pupilQuote)}”</em></div>` : ''}</td>
        <td>${escapePrintHtml(r.developmentArea)}</td>
        <td>${escapePrintHtml(r.followUpStatus)}</td>
      </tr>`
      )
      .join('');

    printHtmlDocument({
      title: 'Subject Leader Quality Assurance Evidence Pack',
      subtitle: `${filteredRecords.length} Learning Walks, Work Scrutinies & Pupil Voice Records`,
      documentType: 'Computing Subject Leader QA Register',
      bodyHtml: `<style>
        .qa-t { width: 100%; border-collapse: collapse; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 10.5px; }
        .qa-t th, .qa-t td { border: 1px solid #CBD5E1; padding: 7px 8px; vertical-align: top; text-align: left; }
        .qa-t th { background: #1E3A8A; color: #FFFFFF; font-weight: 800; }
      </style>
      <table class="qa-t">
        <thead>
          <tr>
            <th style="width:12%">Date / Type</th>
            <th style="width:13%">Class / Strand</th>
            <th style="width:17%">Focus &amp; Rating</th>
            <th style="width:24%">Strengths &amp; Pupil Voice</th>
            <th style="width:24%">Development Priority</th>
            <th style="width:10%">Follow-Up</th>
          </tr>
        </thead>
        <tbody>${rowsHtml || '<tr><td colspan="6">No QA records logged yet.</td></tr>'}</tbody>
      </table>`,
      landscape: true,
      showWatermark: false,
    });
  };

  return (
    <section className="studio-card p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems">
            Computing Subject Leadership · Deep-Dive Evidence
          </p>
          <h3 className="font-display text-lg font-extrabold text-ink-primary flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-strand-systems" />
            Subject Leader Quality Assurance (QA) Hub
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Log Learning Walks, Work Scrutinies, and Pupil Voice surveys, and promote any development point straight into your Department Action Plan in one click.
          </p>
        </div>

        <button
          type="button"
          onClick={handlePrintQaPack}
          disabled={filteredRecords.length === 0}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
        >
          <Printer className="h-3.5 w-3.5" />
          Print QA Pack ({filteredRecords.length})
        </button>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
            {notice}
          </span>
          {onJumpToActionPlan && (
            <button
              type="button"
              onClick={onJumpToActionPlan}
              className="underline font-extrabold text-strand-systems-deep"
            >
              View Action Plan →
            </button>
          )}
        </div>
      )}

      {/* New QA Record Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-canvas p-4 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-1">QA Activity</label>
            <PrismSelect
              value={qaType}
              onChange={(e) => setQaType(e.target.value as SubjectLeaderQaType)}
              className="studio-input w-full py-1.5 text-xs font-bold"
            >
              <option value="learning-walk">Learning Walk</option>
              <option value="work-scrutiny">Work Scrutiny</option>
              <option value="pupil-voice">Pupil Voice</option>
            </PrismSelect>
          </div>
          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-1">Date</label>
            <input aria-label="date input"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="studio-input w-full py-1.5 text-xs font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-1">Year Group</label>
            <PrismSelect
              value={yearGroup}
              onChange={(e) => setYearGroup(e.target.value as YearGroup)}
              className="studio-input w-full py-1.5 text-xs font-bold"
            >
              {(['Year 3', 'Year 4', 'Year 5', 'Year 6'] as YearGroup[]).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </PrismSelect>
          </div>
          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-1">Class</label>
            <PrismSelect
              value={effectiveClass}
              onChange={(e) => setClassName(e.target.value)}
              className="studio-input w-full py-1.5 text-xs font-bold"
            >
              {classOptions.length === 0 ? (
                <option value={yearGroup}>{yearGroup}</option>
              ) : (
                classOptions.map((c) => (
                  <option key={c} value={c}>
                    Class {c}
                  </option>
                ))
              )}
            </PrismSelect>
          </div>
          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-1">Strand &amp; Rating</label>
            <div className="grid grid-cols-2 gap-1.5">
              <PrismSelect
                value={strand}
                onChange={(e) => setStrand(e.target.value as SubjectLeaderQaRecord['strand'])}
                className="studio-input py-1.5 text-xs font-bold"
              >
                <option value="CS">CS</option>
                <option value="IT">IT</option>
                <option value="DL">DL</option>
                <option value="All">All</option>
              </PrismSelect>
              <PrismSelect
                value={rating}
                onChange={(e) => setRating(e.target.value as SubjectLeaderQaRecord['rating'])}
                className="studio-input py-1.5 text-xs font-bold"
              >
                <option value="Exemplary">Exemplary</option>
                <option value="Strong">Strong</option>
                <option value="Developing">Developing</option>
                <option value="Priority Support">Priority</option>
              </PrismSelect>
            </div>
          </div>
        </div>

        <input aria-label="Focus title (e.g. Vocabulary retrieval & debugging independence in Year"
          type="text"
          required
          value={focusTitle}
          onChange={(e) => setFocusTitle(e.target.value)}
          placeholder="Focus title (e.g. Vocabulary retrieval & debugging independence in Year 5 Scratch)"
          className="studio-input w-full text-xs"
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <textarea
            rows={2}
            required
            value={strengths}
            onChange={(e) => setStrengths(e.target.value)}
            placeholder="Observed strengths & positive impact…"
            className="studio-input w-full text-xs"
          />
          <textarea
            rows={2}
            required
            value={developmentArea}
            onChange={(e) => setDevelopmentArea(e.target.value)}
            placeholder="Key next step / development area…"
            className="studio-input w-full text-xs"
          />
          <textarea
            rows={2}
            value={pupilQuote}
            onChange={(e) => setPupilQuote(e.target.value)}
            placeholder="Optional Pupil Voice quote (e.g. “I fixed my loop by checking the angle!”)"
            className="studio-input w-full text-xs"
          />
        </div>

        <div className="flex justify-end">
          <button type="submit" className="studio-btn-primary text-xs px-4 py-2">
            <Plus className="h-3.5 w-3.5" />
            Log QA Record
          </button>
        </div>
      </form>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(['ALL', 'learning-walk', 'work-scrutiny', 'pupil-voice'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilterType(f)}
            className={`rounded-lg border px-3 py-1 text-xs font-extrabold ${
              filterType === f
                ? 'border-strand-systems-deep bg-strand-systems text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {f === 'ALL' ? `All (${records.length})` : QA_TYPE_META[f].label}
          </button>
        ))}
      </div>

      {/* QA Records List */}
      {filteredRecords.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs font-semibold text-slate-500">
          No QA monitoring records yet. Log your first Learning Walk, Work Scrutiny, or Pupil Voice check above.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRecords.map((rec) => {
            const meta = QA_TYPE_META[rec.qaType];
            const Icon = meta.icon;
            return (
              <div
                key={rec.id}
                className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-extrabold ${meta.badgeClass}`}
                    >
                      <Icon className="h-3 w-3" />
                      {meta.label}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                      {rec.yearGroup} · {rec.className} · {rec.strand}
                    </span>
                    <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-extrabold text-emerald-900">
                      {rec.rating}
                    </span>
                    <span className="font-mono text-xs text-slate-400">{rec.date}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {rec.followUpStatus !== 'in-action-plan' && (
                      <button
                        type="button"
                        onClick={() => handlePromoteToActionPlan(rec)}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-strand-systems-tint px-2.5 py-1 text-xs font-extrabold text-strand-systems-deep hover:bg-blue-100"
                      >
                        <ArrowUpRight className="h-3 w-3" />
                        Promote to Action Plan
                      </button>
                    )}
                    {rec.followUpStatus === 'in-action-plan' && (
                      <span className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-extrabold text-strand-systems-deep">
                        Linked to Action Plan
                      </span>
                    )}
                    {rec.followUpStatus !== 'resolved' && (
                      <button
                        type="button"
                        onClick={() => dataService.updateSubjectLeaderQaStatus(rec.id, 'resolved')}
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                      >
                        Mark Resolved
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => dataService.deleteSubjectLeaderQaRecord(rec.id)}
                      aria-label="Delete QA record"
                      className="rounded-lg border border-rose-200 bg-rose-50 p-1 text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <h4 className="font-display text-sm font-extrabold text-ink-primary">
                  {rec.focusTitle}
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-emerald-50/60 border border-emerald-100 px-3 py-2">
                    <strong className="text-emerald-900">Strengths:</strong>{' '}
                    <span className="text-slate-700">{rec.strengths}</span>
                  </div>
                  <div className="rounded-lg bg-amber-50/60 border border-amber-100 px-3 py-2">
                    <strong className="text-amber-900">Next Step:</strong>{' '}
                    <span className="text-slate-700">{rec.developmentArea}</span>
                  </div>
                </div>

                {rec.pupilQuote && (
                  <p className="text-xs italic text-strand-systems-deep bg-strand-systems-tint/60 rounded-lg px-3 py-1.5">
                    Pupil Voice: “{rec.pupilQuote}”
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
