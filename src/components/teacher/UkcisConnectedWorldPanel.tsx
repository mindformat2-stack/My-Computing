import { CheckCircle2, Globe2, Printer, Save } from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { UkcisCoverageStatus, UkcisStrandId, YearGroup } from '../../types/afl';
import {
  ALL_KS2_YEARS,
  buildUkcisInspectionHtml,
  computeUkcisSummary,
  UKCIS_STRANDS,
} from '../../utils/ks2ExcellenceEngine';
import { printHtmlDocument } from '../../utils/printHelper';
import { PrismSelect } from '../shared/PrismSelect';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';

interface UkcisConnectedWorldPanelProps {
  teacherName?: string;
}

const STATUS_META: Record<
  UkcisCoverageStatus,
  { label: string; cellCls: string; dotCls: string }
> = {
  'not-started': {
    label: 'Not Started',
    cellCls: 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100',
    dotCls: 'bg-slate-300',
  },
  planned: {
    label: 'Planned',
    cellCls: 'border-sky-200 bg-sky-50/70 text-sky-900 hover:bg-sky-100/70',
    dotCls: 'bg-sky-500',
  },
  taught: {
    label: 'Taught',
    cellCls: 'border-indigo-200 bg-indigo-50/80 text-indigo-900 hover:bg-indigo-100/80',
    dotCls: 'bg-indigo-600',
  },
  evidenced: {
    label: 'Evidenced',
    cellCls: 'border-emerald-200 bg-emerald-50/80 text-emerald-900 hover:bg-emerald-100/80',
    dotCls: 'bg-emerald-600',
  },
};

export function UkcisConnectedWorldPanel({
  teacherName = 'Computing Lead',
}: UkcisConnectedWorldPanelProps) {
  const db = useAfLDatabase();
  const records = db.settings.schedule.ukcisRecords ?? [];
  const summary = useMemo(() => computeUkcisSummary(records), [records]);

  const [selectedYear, setSelectedYear] = useState<YearGroup>('Year 3');
  const [selectedStrand, setSelectedStrand] = useState<UkcisStrandId>('self-image');

  const activeKey = `${selectedYear}::${selectedStrand}`;
  const activeRecord = summary.byKey.get(activeKey);
  const activeStrandDef =
    UKCIS_STRANDS.find((s) => s.id === selectedStrand) ?? UKCIS_STRANDS[0];

  const [statusDraft, setStatusDraft] = useState<UkcisCoverageStatus>(
    activeRecord?.status ?? 'not-started'
  );
  const [baselineDraft, setBaselineDraft] = useState<string>(
    typeof activeRecord?.baselineConfidencePct === 'number'
      ? String(activeRecord.baselineConfidencePct)
      : ''
  );
  const [endpointDraft, setEndpointDraft] = useState<string>(
    typeof activeRecord?.endpointConfidencePct === 'number'
      ? String(activeRecord.endpointConfidencePct)
      : ''
  );
  const [unitDraft, setUnitDraft] = useState<string>(activeRecord?.linkedUnitTitle ?? '');
  const [noteDraft, setNoteDraft] = useState<string>(activeRecord?.evidenceNote ?? '');
  const [savedFlash, setSavedFlash] = useState(false);

  const selectCell = (yr: YearGroup, strandId: UkcisStrandId) => {
    setSelectedYear(yr);
    setSelectedStrand(strandId);
    const rec = summary.byKey.get(`${yr}::${strandId}`);
    setStatusDraft(rec?.status ?? 'not-started');
    setBaselineDraft(
      typeof rec?.baselineConfidencePct === 'number' ? String(rec.baselineConfidencePct) : ''
    );
    setEndpointDraft(
      typeof rec?.endpointConfidencePct === 'number' ? String(rec.endpointConfidencePct) : ''
    );
    setUnitDraft(rec?.linkedUnitTitle ?? '');
    setNoteDraft(rec?.evidenceNote ?? '');
    setSavedFlash(false);
  };

  const handleSave = () => {
    const parsePct = (raw: string): number | undefined => {
      if (raw.trim() === '') return undefined;
      const n = Number(raw);
      if (!Number.isFinite(n)) return undefined;
      return Math.max(0, Math.min(100, Math.round(n)));
    };
    dataService.saveUkcisStrandRecord({
      id: `${selectedYear}::${selectedStrand}`,
      yearGroup: selectedYear,
      strandId: selectedStrand,
      status: statusDraft,
      baselineConfidencePct: parsePct(baselineDraft),
      endpointConfidencePct: parsePct(endpointDraft),
      linkedUnitTitle: unitDraft.trim().slice(0, 120) || undefined,
      evidenceNote: noteDraft.trim().slice(0, 280) || undefined,
      updatedBy: teacherName,
      updatedAt: new Date().toISOString(),
    });
    setSavedFlash(true);
  };

  const handlePrint = () => {
    printHtmlDocument({
      title: 'UKCIS Education for a Connected World — KS2 Coverage & Check-In Matrix',
      subtitle: `${SCHOOL_INFO.schoolName} · Online Safety & KCSIE Statutory Evidence · ${new Date().toLocaleDateString('en-GB')}`,
      documentType: 'UKCIS Online Safety Audit',
      bodyHtml: buildUkcisInspectionHtml(records),
      landscape: true,
    });
  };

  const yearUnits = db.units.filter((u) => u.yearGroup === selectedYear);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200">
            <Globe2 className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-display text-base font-extrabold text-slate-900">
              UKCIS Education for a Connected World (8-Strand Tracker)
            </h3>
            <p className="text-xs text-slate-600">
              Track all 8 statutory online safety strands across Years 3–6 with baseline &amp; endpoint pupil confidence check-ins.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handlePrint}
          className="studio-btn-secondary min-h-[40px] px-3.5 text-xs"
        >
          <Printer className="h-3.5 w-3.5" />
          Print UKCIS Inspection Sheet
        </button>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
          <p className="text-xs font-bold text-slate-500">Taught / Evidenced</p>
          <p className="font-display text-xl font-extrabold text-slate-900 tabular-nums">
            {summary.taughtOrEvidenced} / {summary.totalCells}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
          <p className="text-xs font-bold text-slate-500">Overall Coverage</p>
          <p className="font-display text-xl font-extrabold text-indigo-700 tabular-nums">
            {summary.coveragePct}%
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
          <p className="text-xs font-bold text-slate-500">Fully Evidenced</p>
          <p className="font-display text-xl font-extrabold text-emerald-700 tabular-nums">
            {summary.evidenced}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
          <p className="text-xs font-bold text-slate-500">Avg Check-In Gain</p>
          <p className="font-display text-xl font-extrabold text-slate-900 tabular-nums">
            {summary.avgConfidenceGain !== null
              ? `${summary.avgConfidenceGain >= 0 ? '+' : ''}${summary.avgConfidenceGain}%`
              : '—'}
          </p>
        </div>
      </div>

      {/* Interactive 8x4 Matrix */}
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[600px] border-collapse text-left text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-3 py-2.5 font-extrabold text-slate-700">UKCIS Strand</th>
              {ALL_KS2_YEARS.map((yr) => (
                <th key={yr} className="px-2.5 py-2.5 font-extrabold text-slate-700 text-center">
                  {yr}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {UKCIS_STRANDS.map((strand) => (
              <tr key={strand.id}>
                <td className="px-3 py-2 font-bold text-slate-900 bg-white">
                  <div>{strand.title}</div>
                  <div className="text-xs font-normal text-slate-500 line-clamp-1">
                    {strand.description}
                  </div>
                </td>
                {ALL_KS2_YEARS.map((yr) => {
                  const rec = summary.byKey.get(`${yr}::${strand.id}`);
                  const st = rec?.status ?? 'not-started';
                  const meta = STATUS_META[st];
                  const isSelected = selectedYear === yr && selectedStrand === strand.id;
                  const hasDelta =
                    typeof rec?.baselineConfidencePct === 'number' &&
                    typeof rec?.endpointConfidencePct === 'number';
                  return (
                    <td key={yr} className="p-1.5 text-center">
                      <button
                        type="button"
                        onClick={() => selectCell(yr, strand.id)}
                        className={`w-full rounded-lg border px-2 py-2 text-xs font-bold transition ${meta.cellCls} ${
                          isSelected ? 'ring-2 ring-indigo-500 ring-offset-1' : ''
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span className={`h-2 w-2 rounded-full ${meta.dotCls}`} />
                          {meta.label}
                        </span>
                        {hasDelta && (
                          <div className="text-xs font-semibold opacity-80 tabular-nums mt-0.5">
                            {rec.baselineConfidencePct}% → {rec.endpointConfidencePct}%
                          </div>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Selected Cell Editor */}
      <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
              Editing {selectedYear} · {activeStrandDef.title}
            </p>
            <p className="text-xs font-semibold text-slate-800 mt-0.5">
              Statutory outcome: {activeStrandDef.byYear[selectedYear]}
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              Pupil Check-In Prompt: &ldquo;{activeStrandDef.checkInPrompt}&rdquo;
            </p>
          </div>
          {savedFlash && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> Saved
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Coverage Status
            </label>
            <PrismSelect
              value={statusDraft}
              onChange={(e) => setStatusDraft(e.target.value as UkcisCoverageStatus)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
            >
              <option value="not-started">Not Started</option>
              <option value="planned">Planned</option>
              <option value="taught">Taught</option>
              <option value="evidenced">Evidenced (Inspection Ready)</option>
            </PrismSelect>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Baseline Check-In (%)
            </label>
            <input aria-label="number input"
              type="number"
              min={0}
              max={100}
              value={baselineDraft}
              onChange={(e) => setBaselineDraft(e.target.value)}
              placeholder="e.g. 58"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Endpoint Check-In (%)
            </label>
            <input aria-label="number input"
              type="number"
              min={0}
              max={100}
              value={endpointDraft}
              onChange={(e) => setEndpointDraft(e.target.value)}
              placeholder="e.g. 92"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Linked Computing Unit
            </label>
            <PrismSelect
              value={unitDraft}
              onChange={(e) => setUnitDraft(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
            >
              <option value="">Select unit or assembly...</option>
              <option value="Safer Internet Day Assembly">Safer Internet Day Assembly</option>
              <option value="Weekly Form / PSHE Check-In">Weekly Form / PSHE Check-In</option>
              {yearUnits.map((u) => (
                <option key={u.id} value={u.title}>
                  {u.term}: {u.title}
                </option>
              ))}
            </PrismSelect>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
          <div className="flex-1">
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Evidence / Impact Note
            </label>
            <input aria-label="3B & 3C completed password strength activity; pupil voice verified."
              type="text"
              maxLength={280}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="e.g. 3B & 3C completed password strength activity; pupil voice verified."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
          </div>
          <button
            type="button"
            onClick={handleSave}
            className="studio-btn-primary min-h-[40px] px-4 text-xs shrink-0"
          >
            <Save className="h-3.5 w-3.5" />
            Save Strand Record
          </button>
        </div>
      </div>
    </section>
  );
}
