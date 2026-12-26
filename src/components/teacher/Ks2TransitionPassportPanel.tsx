import { GraduationCap, Printer, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAfLDatabase } from '../../services/dataService';
import {
  buildTransitionPassportHtml,
  computeTransitionPassportSummary,
  getVisibleYear6Students,
} from '../../utils/ks2ExcellenceEngine';
import { printHtmlDocument } from '../../utils/printHelper';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';

interface Ks2TransitionPassportPanelProps {
  actorName?: string;
}

/**
 * Year 6 -> Year 7 (KS2 to KS3) Computing Transition Passport Hub.
 * Generates individual or full-cohort Year 6 secondary handover PDFs/printouts.
 */
export function Ks2TransitionPassportPanel({
  actorName = 'Computing Subject Leader',
}: Ks2TransitionPassportPanelProps) {
  const db = useAfLDatabase();
  const year6Students = useMemo(() => getVisibleYear6Students(db), [db]);

  const [selectedCode, setSelectedCode] = useState<string>(year6Students[0]?.code ?? '');
  const [notesByCode, setNotesByCode] = useState<Record<string, string>>({});

  const activeStudent =
    year6Students.find((s) => s.code === selectedCode) ?? year6Students[0] ?? null;

  const summary = useMemo(
    () => (activeStudent ? computeTransitionPassportSummary(db, activeStudent) : null),
    [db, activeStudent]
  );

  const handlePrintSingle = () => {
    if (!activeStudent) return;
    printHtmlDocument({
      title: `KS2 to KS3 Computing Transition Passport — ${activeStudent.displayName}`,
      subtitle: `${SCHOOL_INFO.schoolName} · Year 6 Leaver Secondary Handover`,
      documentType: 'KS2 → KS3 Transition Passport',
      bodyHtml: buildTransitionPassportHtml(db, [activeStudent], notesByCode, actorName),
      landscape: false,
    });
  };

  const handlePrintBatch = () => {
    if (year6Students.length === 0) return;
    printHtmlDocument({
      title: `Year 6 Cohort KS2 to KS3 Computing Transition Passports (${year6Students.length} Pupils)`,
      subtitle: `${SCHOOL_INFO.schoolName} · Batch Secondary Computing Handover Pack`,
      documentType: 'Batch KS2 → KS3 Transition Passports',
      bodyHtml: buildTransitionPassportHtml(db, year6Students, notesByCode, actorName),
      landscape: false,
    });
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-extrabold text-slate-900">
              Year 6 → Year 7 (KS2 to KS3) Computing Transition Passports
            </h2>
            <p className="text-xs text-slate-600">
              Generate official 1-page secondary handover passports summarising DfE KS2 strand attainment, typing speed, Bebras CT mastery, and Digital Leadership for Year 7 teachers.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!activeStudent}
            onClick={handlePrintSingle}
            className="studio-btn-secondary min-h-[40px] px-3.5 text-xs disabled:opacity-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Selected Pupil
          </button>
          <button
            type="button"
            disabled={year6Students.length === 0}
            onClick={handlePrintBatch}
            className="studio-btn-primary min-h-[40px] px-4 text-xs disabled:opacity-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Batch Print All Year 6 ({year6Students.length})
          </button>
        </div>
      </div>

      {year6Students.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
          No active Year 6 students found in the current roster.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Year 6 Pupil List */}
          <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1.5 max-h-[420px] overflow-y-auto">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 px-1 pb-1">
              Year 6 Leavers ({year6Students.length})
            </p>
            {year6Students.map((st) => {
              const isSelected = activeStudent?.code === st.code;
              return (
                <button
                  key={st.code}
                  type="button"
                  onClick={() => setSelectedCode(st.code)}
                  className={`w-full text-left rounded-xl border px-3 py-2 text-xs transition flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-950 font-extrabold'
                      : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 font-semibold'
                  }`}
                >
                  <span className="truncate">{st.displayName}</span>
                  <span className="font-mono text-[11px] text-slate-500 shrink-0">
                    {st.className}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Live Passport Preview */}
          {summary && activeStudent && (
            <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-700">
                    KS2 → KS3 Secondary Handover Preview
                  </p>
                  <h3 className="font-display text-xl font-extrabold text-slate-900">
                    {activeStudent.displayName}
                  </h3>
                  <p className="text-xs text-slate-600">
                    Class {activeStudent.className} · Code {activeStudent.code}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-extrabold text-indigo-900">
                  <Sparkles className="h-3.5 w-3.5" />
                  {summary.ks3ReadinessBand}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                  <p className="text-[11px] font-bold text-slate-500">KS2 Mastery</p>
                  <p className="font-display text-xl font-extrabold text-emerald-700 tabular-nums">
                    {summary.masteryPct}%
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                  <p className="text-[11px] font-bold text-slate-500">Typing Speed</p>
                  <p className="font-display text-xl font-extrabold text-slate-900 tabular-nums">
                    {summary.typingBestWpm} WPM
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                  <p className="text-[11px] font-bold text-slate-500">Bebras CT</p>
                  <p className="font-display text-xl font-extrabold text-indigo-700 tabular-nums">
                    {summary.bebrasSolved}/12
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                  <p className="text-[11px] font-bold text-slate-500">Citizenship</p>
                  <p className="text-xs font-extrabold text-slate-900 mt-1.5">
                    {summary.isDigitalLeader
                      ? 'Digital Leader'
                      : summary.esafetyLicensed
                      ? 'E-Safety Licensed'
                      : 'KS2 Learner'}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-extrabold text-slate-800">
                  DfE National Curriculum Strand Attainment
                </p>
                {summary.strandScores.map((st) => (
                  <div key={st.strand} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-700">{st.strand}</span>
                      <span className="font-extrabold text-slate-900 tabular-nums">{st.pct}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{ width: `${st.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-extrabold text-slate-800">
                  Custom Secondary Handover Note for Year 7 Computing Lead
                </label>
                <textarea
                  rows={3}
                  value={notesByCode[activeStudent.code] ?? ''}
                  onChange={(e) =>
                    setNotesByCode((prev) => ({
                      ...prev,
                      [activeStudent.code]: e.target.value,
                    }))
                  }
                  placeholder={`Optional personalised note about ${activeStudent.firstName || activeStudent.displayName} (e.g. strengths in Scratch variables, ready for Python extension, sensory preferences)...`}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
