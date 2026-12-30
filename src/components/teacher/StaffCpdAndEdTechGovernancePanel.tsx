import {
  BookOpenCheck,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  EdTechApprovalStatus,
  EdTechGovernanceEntry,
  StaffConfidenceArea,
} from '../../types/afl';
import {
  buildGovernancePackHtml,
  DEFAULT_EDTECH_REGISTER,
  STAFF_CONFIDENCE_AREAS,
} from '../../utils/ks2ExcellenceEngine';
import { printHtmlDocument } from '../../utils/printHelper';
import { PrismSelect } from '../shared/PrismSelect';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';

interface StaffCpdAndEdTechGovernancePanelProps {
  teacherName?: string;
}

export function StaffCpdAndEdTechGovernancePanel({
  teacherName = 'Computing Lead',
}: StaffCpdAndEdTechGovernancePanelProps) {
  const db = useAfLDatabase();
  const cpdLogs = db.settings.schedule.staffCpdLogs ?? [];
  const savedEdTech = db.settings.schedule.edtechGovernanceRegister ?? [];
  const edtechList = savedEdTech.length > 0 ? savedEdTech : DEFAULT_EDTECH_REGISTER;

  const [subTab, setSubTab] = useState<'confidence' | 'cpd' | 'edtech'>('confidence');

  // Confidence Audit form
  const [auditStaffName, setAuditStaffName] = useState(teacherName);
  const [auditRole, setAuditRole] = useState('KS2 Teacher');
  const [ratings, setRatings] = useState<Record<StaffConfidenceArea, 1 | 2 | 3 | 4 | 5>>({
    programming: 4,
    'physical-computing': 3,
    'online-safety': 5,
    'data-handling': 4,
    'ai-literacy': 3,
  });
  const [supportRequest, setSupportRequest] = useState('');

  // CPD Log form
  const [cpdStaff, setCpdStaff] = useState(teacherName);
  const [cpdCourse, setCpdCourse] = useState('');
  const [cpdProvider, setCpdProvider] = useState('NCCE / Barefoot / Internal');
  const [cpdDate, setCpdDate] = useState(new Date().toISOString().slice(0, 10));
  const [cpdHours, setCpdHours] = useState('1.5');
  const [cpdCategory, setCpdCategory] = useState<StaffConfidenceArea | 'leadership-inspection'>(
    'programming'
  );
  const [cpdImpact, setCpdImpact] = useState('');

  // EdTech Register form
  const [toolName, setToolName] = useState('');
  const [vendor, setVendor] = useState('');
  const [toolCategory, setToolCategory] = useState<EdTechGovernanceEntry['category']>('ai-tool');
  const [toolStatus, setToolStatus] = useState<EdTechApprovalStatus>('approved');
  const [ageRating, setAgeRating] = useState('KS2 (Ages 7–11)');
  const [dataNote, setDataNote] = useState('');
  const [dpiaDone, setDpiaDone] = useState(true);
  const [aiUsesData, setAiUsesData] = useState(false);
  const [reviewDate, setReviewDate] = useState('2026-09-01');

  const confidenceEntries = useMemo(
    () => cpdLogs.filter((r) => r.kind === 'confidence'),
    [cpdLogs]
  );
  const cpdEntries = useMemo(() => cpdLogs.filter((r) => r.kind === 'cpd'), [cpdLogs]);
  const totalCpdHours = useMemo(
    () => cpdEntries.reduce((sum, e) => sum + (Number(e.hours) || 0), 0),
    [cpdEntries]
  );

  const handleSaveConfidence = () => {
    if (!auditStaffName.trim()) return;
    dataService.saveStaffCpdRecord({
      id: `conf_${auditStaffName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      kind: 'confidence',
      staffName: auditStaffName.trim().slice(0, 60),
      roleLabel: auditRole.trim().slice(0, 40),
      ratings: { ...ratings },
      supportRequest: supportRequest.trim().slice(0, 200) || undefined,
      updatedAt: new Date().toISOString(),
    });
    setSupportRequest('');
  };

  const handleAddCpd = () => {
    if (!cpdCourse.trim() || !cpdStaff.trim()) return;
    dataService.saveStaffCpdRecord({
      id: `cpd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'cpd',
      staffName: cpdStaff.trim().slice(0, 60),
      courseTitle: cpdCourse.trim().slice(0, 120),
      provider: cpdProvider.trim().slice(0, 80),
      completedDate: cpdDate,
      hours: Math.max(0.25, Math.min(40, Number(cpdHours) || 1)),
      category: cpdCategory,
      impactNote: cpdImpact.trim().slice(0, 240) || undefined,
      updatedAt: new Date().toISOString(),
    });
    setCpdCourse('');
    setCpdImpact('');
  };

  const handleAddEdTech = () => {
    if (!toolName.trim()) return;
    // Seed defaults into persistence if this is the first custom edit
    if (savedEdTech.length === 0) {
      for (const def of DEFAULT_EDTECH_REGISTER) {
        dataService.saveEdTechGovernanceEntry(def);
      }
    }
    dataService.saveEdTechGovernanceEntry({
      id: `edtech_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      toolName: toolName.trim().slice(0, 90),
      vendor: vendor.trim().slice(0, 80) || 'Verified Provider',
      category: toolCategory,
      status: toolStatus,
      ageRating: ageRating.trim().slice(0, 40) || 'KS2',
      dataProcessingNote:
        dataNote.trim().slice(0, 240) || 'No pupil PII collected; teacher-supervised classroom use.',
      gdprDpiaCompleted: dpiaDone,
      aiUsesPupilData: aiUsesData,
      nextReviewDate: reviewDate,
      approvedBy: teacherName,
      updatedAt: new Date().toISOString(),
    });
    setToolName('');
    setVendor('');
    setDataNote('');
  };

  const handlePrintGovernancePack = () => {
    printHtmlDocument({
      title: 'Computing Staff CPD, Confidence Audit & Approved EdTech/AI Register',
      subtitle: `${SCHOOL_INFO.schoolName} · COBIS / BSO / Ofsted Leadership & Governance Pack · ${new Date().toLocaleDateString('en-GB')}`,
      documentType: 'Department Governance Pack',
      bodyHtml: buildGovernancePackHtml(cpdLogs, edtechList),
      landscape: false,
    });
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-800 border border-slate-200">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-display text-base font-extrabold text-slate-900">
              Staff Computing CPD, Confidence Audit &amp; EdTech / AI Governance Register
            </h3>
            <p className="text-xs text-slate-600">
              Track staff subject-knowledge confidence, NCCE/internal CPD hours, and GDPR-approved EdTech &amp; AI tools for BSO / COBIS leadership reviews.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handlePrintGovernancePack}
          className="studio-btn-secondary min-h-[40px] px-3.5 text-xs"
        >
          <Printer className="h-3.5 w-3.5" />
          Print Governance Pack
        </button>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setSubTab('confidence')}
          className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition ${
            subTab === 'confidence'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <ClipboardCheck className="h-3.5 w-3.5" />
          Staff Confidence Audit ({confidenceEntries.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('cpd')}
          className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition ${
            subTab === 'cpd'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <BookOpenCheck className="h-3.5 w-3.5" />
          CPD Training Log ({totalCpdHours.toFixed(1)}h)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('edtech')}
          className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition ${
            subTab === 'edtech'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          Approved EdTech &amp; AI Register ({edtechList.length})
        </button>
      </div>

      {/* TAB 1: CONFIDENCE AUDIT */}
      {subTab === 'confidence' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {STAFF_CONFIDENCE_AREAS.map((area) => {
              const vals = confidenceEntries
                .map((c) => c.ratings?.[area.id])
                .filter((v): v is 1 | 2 | 3 | 4 | 5 => typeof v === 'number');
              const avg =
                vals.length > 0
                  ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1)
                  : '—';
              return (
                <div
                  key={area.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center"
                >
                  <p className="text-xs font-bold text-slate-600">{area.shortLabel}</p>
                  <p className="font-display text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                    {avg} <span className="text-xs font-semibold text-slate-400">/ 5</span>
                  </p>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
            <p className="text-xs font-extrabold text-slate-900">
              Record / Update Staff Confidence Self-Audit (1 = Need CPD, 5 = Can Coach Others)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input aria-label="Staff Member Name"
                type="text"
                value={auditStaffName}
                onChange={(e) => setAuditStaffName(e.target.value)}
                placeholder="Staff Member Name"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              />
              <input aria-label="Role (e.g. Year 4 Teacher, TA, Computing Lead)"
                type="text"
                value={auditRole}
                onChange={(e) => setAuditRole(e.target.value)}
                placeholder="Role (e.g. Year 4 Teacher, TA, Computing Lead)"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
              {STAFF_CONFIDENCE_AREAS.map((area) => (
                <div
                  key={area.id}
                  className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-1.5"
                >
                  <p className="text-xs font-bold text-slate-700">{area.shortLabel}</p>
                  <div className="flex gap-1">
                    {([1, 2, 3, 4, 5] as const).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRatings((prev) => ({ ...prev, [area.id]: n }))}
                        className={`flex-1 rounded-lg py-1 text-xs font-extrabold tabular-nums transition ${
                          ratings[area.id] === n
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input aria-label="Optional coaching / CPD request (e.g. micro:bit radio blocks refresher)"
                type="text"
                value={supportRequest}
                onChange={(e) => setSupportRequest(e.target.value)}
                placeholder="Optional coaching / CPD request (e.g. micro:bit radio blocks refresher)"
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={handleSaveConfidence}
                className="studio-btn-primary min-h-[38px] px-4 text-xs"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Save Confidence Audit
              </button>
            </div>
          </div>

          {confidenceEntries.length > 0 && (
            <div className="space-y-2">
              {confidenceEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-extrabold text-slate-900">{entry.staffName}</span>
                    {entry.roleLabel && (
                      <span className="ml-2 text-slate-500">({entry.roleLabel})</span>
                    )}
                    {entry.supportRequest && (
                      <p className="text-xs text-amber-800 mt-0.5">
                        CPD Request: {entry.supportRequest}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {STAFF_CONFIDENCE_AREAS.map((area) => (
                      <span
                        key={area.id}
                        className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700 tabular-nums"
                      >
                        {area.shortLabel}: {entry.ratings?.[area.id] ?? '—'}/5
                      </span>
                    ))}
                    <button
                      type="button"
                      onClick={() => dataService.deleteStaffCpdRecord(entry.id)}
                      aria-label={`Delete confidence audit for ${entry.staffName}`}
                      className="text-slate-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CPD TRAINING LOG */}
      {subTab === 'cpd' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
            <p className="text-xs font-extrabold text-slate-900">Log Computing CPD Session</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input aria-label="Staff Name"
                type="text"
                value={cpdStaff}
                onChange={(e) => setCpdStaff(e.target.value)}
                placeholder="Staff Name"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              />
              <input aria-label="Course / Workshop Title (e.g. NCCE Primary AI)"
                type="text"
                value={cpdCourse}
                onChange={(e) => setCpdCourse(e.target.value)}
                placeholder="Course / Workshop Title (e.g. NCCE Primary AI)"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              />
              <input aria-label="Provider (NCCE, CAS, COBIS, Internal)"
                type="text"
                value={cpdProvider}
                onChange={(e) => setCpdProvider(e.target.value)}
                placeholder="Provider (NCCE, CAS, COBIS, Internal)"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              />
              <input aria-label="date input"
                type="date"
                value={cpdDate}
                onChange={(e) => setCpdDate(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              />
              <input aria-label="number input"
                type="number"
                step="0.5"
                min="0.5"
                max="40"
                value={cpdHours}
                onChange={(e) => setCpdHours(e.target.value)}
                placeholder="Hours"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold tabular-nums"
              />
              <PrismSelect
                value={cpdCategory}
                onChange={(e) =>
                  setCpdCategory(
                    e.target.value as StaffConfidenceArea | 'leadership-inspection'
                  )
                }
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              >
                {STAFF_CONFIDENCE_AREAS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
                <option value="leadership-inspection">Subject Leadership / Inspection</option>
              </PrismSelect>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input aria-label="Classroom impact note (e.g. Rolled out PRIMM debugging checklists across"
                type="text"
                value={cpdImpact}
                onChange={(e) => setCpdImpact(e.target.value)}
                placeholder="Classroom impact note (e.g. Rolled out PRIMM debugging checklists across Year 5)"
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={handleAddCpd}
                className="studio-btn-primary min-h-[38px] px-4 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Add CPD Entry
              </button>
            </div>
          </div>

          {cpdEntries.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
              No CPD entries logged yet. Record NCCE, Barefoot, COBIS, or in-school computing workshops above.
            </p>
          ) : (
            <div className="space-y-2">
              {cpdEntries.map((e) => (
                <div
                  key={e.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs"
                >
                  <div>
                    <p className="font-extrabold text-slate-900">
                      {e.courseTitle}{' '}
                      <span className="font-semibold text-indigo-700 tabular-nums">
                        ({e.hours}h)
                      </span>
                    </p>
                    <p className="text-xs text-slate-600">
                      {e.staffName} · {e.provider} · {e.completedDate}
                    </p>
                    {e.impactNote && (
                      <p className="text-xs text-emerald-800 mt-1">Impact: {e.impactNote}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => dataService.deleteStaffCpdRecord(e.id)}
                    aria-label={`Remove CPD entry ${e.courseTitle}`}
                    className="text-slate-400 hover:text-red-600 p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: APPROVED EDTECH & AI GOVERNANCE REGISTER */}
      {subTab === 'edtech' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
            <p className="text-xs font-extrabold text-slate-900">
              Add Tool to School EdTech &amp; AI Governance Register
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input aria-label="Platform / Tool Name (e.g. ScratchJr, Micro:bit)"
                type="text"
                value={toolName}
                onChange={(e) => setToolName(e.target.value)}
                placeholder="Platform / Tool Name (e.g. ScratchJr, Micro:bit)"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              />
              <input aria-label="Vendor / Organisation"
                type="text"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="Vendor / Organisation"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              />
              <PrismSelect
                value={toolStatus}
                onChange={(e) => setToolStatus(e.target.value as EdTechApprovalStatus)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="approved">Approved for KS2</option>
                <option value="trial">Supervised Trial</option>
                <option value="review-due">Review Due</option>
                <option value="restricted">Restricted / Staff Only</option>
              </PrismSelect>
              <PrismSelect
                value={toolCategory}
                onChange={(e) =>
                  setToolCategory(e.target.value as EdTechGovernanceEntry['category'])
                }
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="coding">Coding / Programming</option>
                <option value="ai-tool">AI / Machine Learning Tool</option>
                <option value="hardware">Physical Computing Hardware</option>
                <option value="productivity">Productivity / Media</option>
                <option value="assessment">Assessment</option>
                <option value="safeguarding">Safeguarding / Filtering</option>
              </PrismSelect>
              <input aria-label="Age Suitability (e.g. KS2 7–11)"
                type="text"
                value={ageRating}
                onChange={(e) => setAgeRating(e.target.value)}
                placeholder="Age Suitability (e.g. KS2 7–11)"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              />
              <input aria-label="date input"
                type="date"
                value={reviewDate}
                onChange={(e) => setReviewDate(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-700">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={dpiaDone}
                  onChange={(e) => setDpiaDone(e.target.checked)}
                />
                GDPR / DPIA Check Completed
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiUsesData}
                  onChange={(e) => setAiUsesData(e.target.checked)}
                />
                Warning: Processes Pupil Data / AI Training
              </label>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input aria-label="Data residency & safeguarding control note"
                type="text"
                value={dataNote}
                onChange={(e) => setDataNote(e.target.value)}
                placeholder="Data residency & safeguarding control note..."
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={handleAddEdTech}
                className="studio-btn-primary min-h-[38px] px-4 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Register Tool
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[620px] border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="px-3 py-2 font-extrabold">Tool &amp; Vendor</th>
                  <th className="px-3 py-2 font-extrabold">Status</th>
                  <th className="px-3 py-2 font-extrabold">GDPR / Pupil Data</th>
                  <th className="px-3 py-2 font-extrabold">Review Date</th>
                  <th className="px-2 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {edtechList.map((t) => (
                  <tr key={t.id} className="bg-white">
                    <td className="px-3 py-2.5">
                      <p className="font-extrabold text-slate-900">{t.toolName}</p>
                      <p className="text-xs text-slate-500">
                        {t.vendor} · {t.ageRating}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">{t.dataProcessingNote}</p>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-xs font-extrabold uppercase ${
                          t.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : t.status === 'restricted'
                            ? 'bg-red-50 text-red-800 border border-red-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-xs">
                      <div className="font-bold text-slate-800">
                        {t.gdprDpiaCompleted ? 'DPIA Checked' : 'DPIA Pending'}
                      </div>
                      <div className={t.aiUsesPupilData ? 'text-red-700 font-bold' : 'text-emerald-700'}>
                        {t.aiUsesPupilData ? 'Uses Pupil Data (Review)' : 'Zero Pupil PII'}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs text-slate-700">
                      {t.nextReviewDate}
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      {savedEdTech.some((s) => s.id === t.id) && (
                        <button
                          type="button"
                          onClick={() => dataService.deleteEdTechGovernanceEntry(t.id)}
                          aria-label={`Remove ${t.toolName}`}
                          className="text-slate-400 hover:text-red-600 p-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
