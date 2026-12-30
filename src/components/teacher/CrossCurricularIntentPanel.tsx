import { CheckCircle2, Compass, Printer, Save } from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { CrossCurricularSubjectId, YearGroup } from '../../types/afl';
import {
  ALL_KS2_YEARS,
  buildCrossCurricularIntentMapHtml,
  CROSS_CURRICULAR_SUBJECTS,
  resolveUnitCrossCurricularMap,
} from '../../utils/ks2ExcellenceEngine';
import { printHtmlDocument } from '../../utils/printHelper';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';

interface CrossCurricularIntentPanelProps {
  teacherName?: string;
}

export function CrossCurricularIntentPanel({
  teacherName = 'Computing Lead',
}: CrossCurricularIntentPanelProps) {
  const db = useAfLDatabase();
  const overrides = db.settings.schedule.crossCurricularMaps ?? {};
  const activeUnits = useMemo(() => db.units.filter((u) => !u.isArchived), [db.units]);

  const [yearFilter, setYearFilter] = useState<'ALL' | YearGroup>('ALL');
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [draftSubjects, setDraftSubjects] = useState<CrossCurricularSubjectId[]>([]);
  const [draftSummary, setDraftSummary] = useState<string>('');
  const [savedUnitId, setSavedUnitId] = useState<string | null>(null);

  const visibleUnits = useMemo(
    () =>
      yearFilter === 'ALL'
        ? activeUnits
        : activeUnits.filter((u) => u.yearGroup === yearFilter),
    [activeUnits, yearFilter]
  );

  const subjectCounts = useMemo(() => {
    const counts: Record<CrossCurricularSubjectId, number> = {
      maths: 0,
      science: 0,
      english: 0,
      rshe: 0,
      'art-dt': 0,
      humanities: 0,
    };
    for (const unit of activeUnits) {
      const mapped = resolveUnitCrossCurricularMap(unit, overrides);
      for (const sid of mapped.subjects) {
        counts[sid] = (counts[sid] ?? 0) + 1;
      }
    }
    return counts;
  }, [activeUnits, overrides]);

  const startEdit = (unitId: string) => {
    const unit = activeUnits.find((u) => u.id === unitId);
    if (!unit) return;
    const current = resolveUnitCrossCurricularMap(unit, overrides);
    setEditingUnitId(unitId);
    setDraftSubjects([...current.subjects]);
    setDraftSummary(current.linkSummary);
    setSavedUnitId(null);
  };

  const toggleDraftSubject = (sid: CrossCurricularSubjectId) => {
    setDraftSubjects((prev) =>
      prev.includes(sid) ? prev.filter((s) => s !== sid) : [...prev, sid]
    );
  };

  const handleSaveUnit = (unitId: string) => {
    if (draftSubjects.length === 0) return;
    dataService.saveUnitCrossCurricularMap({
      unitId,
      subjects: draftSubjects,
      linkSummary: draftSummary.trim().slice(0, 220) || 'Cross-curricular computing link.',
      updatedBy: teacherName,
      updatedAt: new Date().toISOString(),
    });
    setEditingUnitId(null);
    setSavedUnitId(unitId);
  };

  const handlePrintIntentMap = () => {
    printHtmlDocument({
      title: 'KS2 Cross-Curricular Computing Curriculum Intent Map',
      subtitle: `${SCHOOL_INFO.schoolName} · Whole-School Subject Integration (Years 3–6)`,
      documentType: 'Curriculum Intent Map',
      bodyHtml: buildCrossCurricularIntentMapHtml(activeUnits, overrides),
      landscape: false,
    });
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 border border-sky-200">
            <Compass className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-display text-base font-extrabold text-slate-900">
              Cross-Curricular Computing Mapping &amp; Whole-School Intent Map
            </h3>
            <p className="text-xs text-slate-600">
              Map every KS2 unit to Maths, Science, English, RSHE, Art/DT, and Humanities for Ofsted / BSO Curriculum Intent evidence.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handlePrintIntentMap}
          className="studio-btn-secondary min-h-[40px] px-3.5 text-xs"
        >
          <Printer className="h-3.5 w-3.5" />
          Print 1-Page Intent Map
        </button>
      </div>

      {/* Subject Balance KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {CROSS_CURRICULAR_SUBJECTS.map((subj) => (
          <div
            key={subj.id}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-center"
          >
            <p className="text-xs font-extrabold text-slate-600">{subj.shortLabel}</p>
            <p className="font-display text-lg font-extrabold text-slate-900 tabular-nums">
              {subjectCounts[subj.id]}{' '}
              <span className="text-xs font-semibold text-slate-400">units</span>
            </p>
          </div>
        ))}
      </div>

      {/* Year Group Filter */}
      <div className="flex flex-wrap gap-1.5">
        {(['ALL', ...ALL_KS2_YEARS] as const).map((yr) => (
          <button
            key={yr}
            type="button"
            onClick={() => setYearFilter(yr)}
            className={`min-h-[34px] rounded-xl px-3 text-xs font-extrabold transition ${
              yearFilter === yr
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {yr === 'ALL' ? `All Years (${activeUnits.length})` : yr}
          </button>
        ))}
      </div>

      {/* Units List */}
      <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
        {visibleUnits.map((unit) => {
          const mapped = resolveUnitCrossCurricularMap(unit, overrides);
          const isEditing = editingUnitId === unit.id;
          return (
            <div
              key={unit.id}
              className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-slate-900">
                    {unit.yearGroup} · {unit.term} — {unit.title}
                  </p>
                  {!isEditing && (
                    <p className="text-xs text-slate-600 mt-0.5">{mapped.linkSummary}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {savedUnitId === unit.id && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Saved
                    </span>
                  )}
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => startEdit(unit.id)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-extrabold text-slate-700 hover:bg-slate-100"
                    >
                      Edit Links
                    </button>
                  )}
                </div>
              </div>

              {!isEditing ? (
                <div className="flex flex-wrap gap-1.5">
                  {mapped.subjects.map((sid) => {
                    const meta = CROSS_CURRICULAR_SUBJECTS.find((s) => s.id === sid);
                    return (
                      <span
                        key={sid}
                        style={{
                          backgroundColor: meta?.badgeBg,
                          color: meta?.badgeText,
                        }}
                        className="rounded-md px-2 py-0.5 text-xs font-extrabold"
                      >
                        {meta?.label ?? sid}
                      </span>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {CROSS_CURRICULAR_SUBJECTS.map((subj) => {
                      const active = draftSubjects.includes(subj.id);
                      return (
                        <button
                          key={subj.id}
                          type="button"
                          onClick={() => toggleDraftSubject(subj.id)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-extrabold transition ${
                            active
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          {subj.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input aria-label="Describe the cross-curricular objective connection"
                      type="text"
                      value={draftSummary}
                      onChange={(e) => setDraftSummary(e.target.value)}
                      placeholder="Describe the cross-curricular objective connection..."
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    />
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingUnitId(null)}
                        className="studio-btn-secondary px-3 py-1.5 text-xs"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={draftSubjects.length === 0}
                        onClick={() => handleSaveUnit(unit.id)}
                        className="studio-btn-primary px-3 py-1.5 text-xs disabled:opacity-50"
                      >
                        <Save className="h-3.5 w-3.5" />
                        Save
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
