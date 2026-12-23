import {
  Check,
  Download,
  FileCheck2,
  FileText,
  Lock,
  Printer,
  RefreshCw,
  Save,
  ShieldAlert,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import { downloadLocalFile } from '../../services/googleDriveService';
import type { SavedExamPaper, TermId, YearGroup } from '../../types/afl';
import {
  buildExamMarkSchemeHtml,
  buildExamPupilHtml,
  generateExamPaper,
  wrapAsWordDoc,
} from '../../utils/examGeneratorEngine';
import { printHtmlDocument } from '../../utils/printHelper';
import { SaveToDriveButton } from '../shared/SaveToDriveButton';

interface ExamGeneratorTabProps {
  teacherName: string;
  assignedClasses?: string[];
  isAdmin: boolean;
}

const YEAR_GROUPS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];
const TERMS: TermId[] = ['Term 1', 'Term 2', 'Term 3'];

export function ExamGeneratorTab({
  teacherName,
  assignedClasses = [],
  isAdmin,
}: ExamGeneratorTabProps) {
  const db = useAfLDatabase();
  const savedExams = db.settings.schedule.savedExams ?? [];
  const lockdownMap = db.settings.schedule.examLockdownClasses ?? {};

  const [yearGroup, setYearGroup] = useState<YearGroup>('Year 4');
  const [scope, setScope] = useState<'unit' | 'term' | 'year'>('unit');
  const [term, setTerm] = useState<TermId>(db.settings.schedule.activeTerm);
  const yearUnits = useMemo(
    () => db.units.filter((u) => !u.isArchived && u.yearGroup === yearGroup),
    [db.units, yearGroup]
  );
  const [unitId, setUnitId] = useState<string>(yearUnits[0]?.id ?? '');
  const effectiveUnitId = yearUnits.some((u) => u.id === unitId) ? unitId : yearUnits[0]?.id ?? '';

  const [examType, setExamType] = useState<'theoretical' | 'practical' | 'combined'>('combined');
  const [tier, setTier] = useState<'foundation' | 'core' | 'stretch' | 'mixed'>('core');
  const [durationMinutes, setDurationMinutes] = useState<number>(45);
  const [activeExam, setActiveExam] = useState<SavedExamPaper | null>(() => savedExams[0] ?? null);
  const [previewMode, setPreviewMode] = useState<'pupil' | 'mark-scheme'>('pupil');
  const [notice, setNotice] = useState<string | null>(null);

  const visibleClasses = useMemo(() => {
    const all = db.classStates.map((c) => c.className).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    if (!isAdmin && assignedClasses.length > 0) {
      return all.filter((c) => assignedClasses.includes(c));
    }
    return all;
  }, [db.classStates, isAdmin, assignedClasses]);
  const [lockdownClass, setLockdownClass] = useState<string>(visibleClasses[0] ?? '');
  const activeLockdownClass = visibleClasses.includes(lockdownClass)
    ? lockdownClass
    : visibleClasses[0] ?? '';

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((prev) => (prev === msg ? null : prev)), 3600);
  };

  const handleGenerate = () => {
    const paper = generateExamPaper({
      db,
      yearGroup,
      scope,
      term,
      unitId: effectiveUnitId,
      examType,
      tier,
      durationMinutes,
      createdBy: teacherName,
    });
    setActiveExam(paper);
    setPreviewMode('pupil');
    flashNotice(`Generated fresh ${paper.title} (${paper.totalMarks} marks, freshly shuffled answers).`);
  };

  const handleSaveToBank = () => {
    if (!activeExam) return;
    dataService.saveExamPaper(activeExam);
    flashNotice(`Saved "${activeExam.title}" to the Department Exam Bank.`);
  };

  const handleDownloadWord = (which: 'pupil' | 'mark-scheme') => {
    if (!activeExam) return;
    const html =
      which === 'pupil'
        ? buildExamPupilHtml(activeExam)
        : buildExamMarkSchemeHtml(activeExam);
    const slug = activeExam.title.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 60);
    const suffix = which === 'pupil' ? 'Pupil_Paper' : 'Mark_Scheme';
    downloadLocalFile(
      `${slug}_${suffix}.doc`,
      wrapAsWordDoc(activeExam.title, html),
      'application/msword'
    );
    flashNotice(`Downloaded editable Word file (${suffix.replace('_', ' ')}).`);
  };

  const isSelectedClassLocked = Boolean(lockdownMap[activeLockdownClass]?.active);

  return (
    <div className="space-y-5">
      {/* Header & Generator Controls */}
      <section className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#1E3A8A]">
              <FileCheck2 className="h-3.5 w-3.5" />
              Standalone Practical &amp; Theoretical Exam Builder
            </span>
            <h2 className="mt-1 font-display text-xl font-extrabold text-[#111827]">
              Generate Practical &amp; Theoretical KS2 Computing Exams
            </h2>
            <p className="text-xs text-slate-600">
              Build curriculum-aligned theoretical papers, timed practical lab exams, and confidential mark schemes — saved to Google Drive &amp; downloadable as PDF or Word. (Term Markbook remains 100% practical /25.)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Year Group</label>
            <select
              value={yearGroup}
              onChange={(e) => setYearGroup(e.target.value as YearGroup)}
              className="studio-input w-full py-1.5 px-2.5 text-xs font-bold"
            >
              {YEAR_GROUPS.map((yg) => (
                <option key={yg} value={yg}>
                  {yg}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Coverage Scope</label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as 'unit' | 'term' | 'year')}
              className="studio-input w-full py-1.5 px-2.5 text-xs font-bold"
            >
              <option value="unit">Single Unit</option>
              <option value="term">Full Term (2 Units)</option>
              <option value="year">Whole Year (6 Units)</option>
            </select>
          </div>

          {scope === 'unit' && (
            <div className="lg:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Curriculum Unit</label>
              <select
                value={effectiveUnitId}
                onChange={(e) => setUnitId(e.target.value)}
                className="studio-input w-full py-1.5 px-2.5 text-xs font-bold"
              >
                {yearUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.term} · {u.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {scope === 'term' && (
            <div className="lg:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Academic Term</label>
              <select
                value={term}
                onChange={(e) => setTerm(e.target.value as TermId)}
                className="studio-input w-full py-1.5 px-2.5 text-xs font-bold"
              >
                {TERMS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          )}

          {scope === 'year' && (
            <div className="lg:col-span-2 flex items-end">
              <div className="w-full rounded-xl border border-blue-200 bg-blue-50/50 px-3 py-2 text-[11px] font-bold text-[#1E3A8A]">
                Samples across all 6 {yearGroup} Computing units
              </div>
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-700 mb-1">Exam Type</label>
            <select
              value={examType}
              onChange={(e) =>
                setExamType(e.target.value as 'theoretical' | 'practical' | 'combined')
              }
              className="studio-input w-full py-1.5 px-2.5 text-xs font-bold"
            >
              <option value="combined">Combined (Theory + Practical)</option>
              <option value="theoretical">Theoretical Only</option>
              <option value="practical">Practical Lab Only</option>
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Tier &amp; Mins</label>
            <div className="flex gap-1.5">
              <select
                value={tier}
                onChange={(e) =>
                  setTier(e.target.value as 'foundation' | 'core' | 'stretch' | 'mixed')
                }
                className="studio-input flex-1 py-1.5 px-1.5 text-xs font-bold"
              >
                <option value="foundation">Support</option>
                <option value="core">Core</option>
                <option value="stretch">Greater Depth</option>
                <option value="mixed">Mixed</option>
              </select>
              <input
                type="number"
                min={15}
                max={90}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Math.max(15, Number(e.target.value) || 35))}
                className="studio-input w-16 py-1.5 px-1.5 text-xs font-mono text-center"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={handleGenerate}
            className="studio-btn-primary text-xs px-4 py-2"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Generate Fresh Exam Paper
          </button>

          {/* Extra #2: Exam Focus / Lockdown Mode */}
          {activeLockdownClass && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-300 bg-amber-50/70 px-3 py-1.5 text-xs">
              <ShieldAlert className="h-4 w-4 text-amber-800 shrink-0" />
              <span className="font-bold text-amber-950">Lab Exam Focus Mode:</span>
              <select
                value={activeLockdownClass}
                onChange={(e) => setLockdownClass(e.target.value)}
                className="rounded-lg border border-amber-300 bg-white px-2 py-1 text-xs font-bold"
              >
                {visibleClasses.map((c) => (
                  <option key={c} value={c}>
                    Class {c}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  if (isSelectedClassLocked) {
                    dataService.setClassExamLockdown(activeLockdownClass, null);
                    flashNotice(`Ended Exam Focus Mode for Class ${activeLockdownClass}.`);
                  } else {
                    dataService.setClassExamLockdown(activeLockdownClass, {
                      active: true,
                      examTitle: activeExam?.title ?? `${yearGroup} Computing Assessment`,
                    });
                    flashNotice(
                      `Exam Focus Mode ACTIVE for Class ${activeLockdownClass} (Games & Study Helper paused).`
                    );
                  }
                }}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
                  isSelectedClassLocked
                    ? 'bg-rose-600 text-white'
                    : 'bg-amber-700 text-white hover:bg-amber-800'
                }`}
              >
                {isSelectedClassLocked ? (
                  <>
                    <Unlock className="h-3 w-3" /> End Exam Mode
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3" /> Lock Class for Exam
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {notice && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 inline-flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-700" />
            {notice}
          </div>
        )}
      </section>

      {/* Active Exam Preview & Export Toolbar */}
      {activeExam && (
        <section className="studio-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h3 className="font-display text-lg font-extrabold text-[#111827]">
                {activeExam.title}
              </h3>
              <p className="text-xs text-slate-600">
                {activeExam.durationMinutes} Minutes · {activeExam.totalMarks} Total Marks ·{' '}
                {activeExam.theoreticalQuestions.length} Theoretical Questions
                {activeExam.practicalBrief ? ` + Practical Lab Task (${activeExam.practicalBrief.totalPracticalMarks}m)` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveToBank}
                className="studio-btn-secondary text-xs px-3 py-1.5"
              >
                <Save className="h-3.5 w-3.5" />
                Save to Bank
              </button>
              <button
                type="button"
                onClick={() =>
                  printHtmlDocument({
                    title: `${activeExam.title} (${previewMode === 'pupil' ? 'Pupil Paper' : 'Mark Scheme'})`,
                    bodyHtml:
                      previewMode === 'pupil'
                        ? buildExamPupilHtml(activeExam)
                        : buildExamMarkSchemeHtml(activeExam),
                  })
                }
                className="studio-btn-primary text-xs px-3 py-1.5"
              >
                <Printer className="h-3.5 w-3.5" />
                Print {previewMode === 'pupil' ? 'Pupil Paper' : 'Mark Scheme'}
              </button>
              <button
                type="button"
                onClick={() => handleDownloadWord(previewMode)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#1E3A8A] hover:bg-blue-100"
              >
                <Download className="h-3.5 w-3.5" />
                Word (.doc)
              </button>
              <SaveToDriveButton
                fileName={`${activeExam.title.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 60)}_${previewMode === 'pupil' ? 'Pupil_Paper' : 'Mark_Scheme'}.doc`}
                mimeType="application/msword"
                getContent={() =>
                  wrapAsWordDoc(
                    activeExam.title,
                    previewMode === 'pupil'
                      ? buildExamPupilHtml(activeExam)
                      : buildExamMarkSchemeHtml(activeExam)
                  )
                }
                category="exam"
                savedBy={teacherName}
                compact
                label="Save to Google Drive"
                onSaved={(link) => {
                  if (link) {
                    const updated = { ...activeExam, driveWebViewLink: link };
                    setActiveExam(updated);
                    dataService.saveExamPaper(updated);
                  }
                }}
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPreviewMode('pupil')}
              className={
                previewMode === 'pupil'
                  ? 'studio-tab-active text-xs px-3.5 py-2'
                  : 'studio-tab-inactive text-xs px-3.5 py-2'
              }
            >
              <FileText className="h-3.5 w-3.5" />
              Pupil Exam Paper (No Answers)
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('mark-scheme')}
              className={
                previewMode === 'mark-scheme'
                  ? 'studio-tab-active text-xs px-3.5 py-2'
                  : 'studio-tab-inactive text-xs px-3.5 py-2'
              }
            >
              <FileCheck2 className="h-3.5 w-3.5" />
              Confidential Teacher Mark Scheme
            </button>
          </div>

          {/* Structured Live Preview */}
          <div className="rounded-xl border border-slate-200 bg-[#F7F6F2] p-4 space-y-4 text-xs">
            {previewMode === 'pupil' ? (
              <>
                {activeExam.theoreticalQuestions.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="font-display text-sm font-extrabold text-[#1E3A8A]">
                      Section A: Theoretical Knowledge ({activeExam.theoreticalQuestions.reduce((s, q) => s + q.marks, 0)} Marks)
                    </h4>
                    {activeExam.theoreticalQuestions.map((q, idx) => (
                      <div key={q.id} className="rounded-lg border border-slate-200 bg-white p-3 space-y-1.5">
                        <div className="flex justify-between gap-2 font-extrabold text-[#111827]">
                          <span>
                            Q{idx + 1}. {q.prompt}
                          </span>
                          <span className="text-slate-500 whitespace-nowrap">[{q.marks}m]</span>
                        </div>
                        {q.codeSnippet && (
                          <pre className="rounded bg-slate-900 text-amber-200 p-2 font-mono text-[11px] overflow-x-auto">
                            {q.codeSnippet}
                          </pre>
                        )}
                        {q.options ? (
                          <ul className="space-y-1 pl-3 text-slate-700">
                            {q.options.map((opt, oi) => (
                              <li key={oi}>
                                <strong>{String.fromCharCode(65 + oi)}.</strong> {opt}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <div className="pt-2 space-y-2">
                            <div className="border-b border-dashed border-slate-300 h-4" />
                            <div className="border-b border-dashed border-slate-300 h-4" />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {activeExam.practicalBrief && (
                  <div className="rounded-xl border border-emerald-300 bg-white p-4 space-y-2">
                    <h4 className="font-display text-sm font-extrabold text-[#0B6650]">
                      Practical Lab Task ({activeExam.practicalBrief.totalPracticalMarks} Marks) —{' '}
                      {activeExam.practicalBrief.softwareTool}
                    </h4>
                    <ol className="list-decimal list-inside space-y-1 text-slate-700">
                      {activeExam.practicalBrief.instructions.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                    <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-emerald-950">
                      <strong>Checklist:</strong>
                      <ul className="mt-1 space-y-0.5">
                        {activeExam.practicalBrief.checklist.map((c, i) => (
                          <li key={i}>☐ {c}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                {activeExam.theoreticalQuestions.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-display text-sm font-extrabold text-rose-900">
                      Confidential Mark Scheme — Theoretical Answers
                    </h4>
                    {activeExam.theoreticalQuestions.map((q, idx) => (
                      <div key={q.id} className="rounded-lg border border-emerald-200 bg-white p-3 space-y-1">
                        <div className="font-bold text-slate-900">
                          Q{idx + 1}. {q.prompt} [{q.marks}m]
                        </div>
                        <div className="font-extrabold text-emerald-900">{q.modelAnswer}</div>
                      </div>
                    ))}
                  </div>
                )}

                {activeExam.practicalBrief && (
                  <div className="space-y-2">
                    <h4 className="font-display text-sm font-extrabold text-[#0B6650]">
                      Practical Assessment Rubric (/25)
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {activeExam.practicalBrief.rubric.map((r) => (
                        <div key={r.id} className="rounded-lg border border-slate-200 bg-white p-3 space-y-1">
                          <div className="font-extrabold text-[#111827]">
                            {r.criterion} (/{r.maxMarks})
                          </div>
                          <div className="text-[11px] text-amber-900">{r.emerging}</div>
                          <div className="text-[11px] text-[#1E3A8A]">{r.expected}</div>
                          <div className="text-[11px] text-emerald-900">{r.greaterDepth}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      )}

      {/* Saved Department Exam Bank */}
      <section className="studio-card p-5 space-y-3">
        <h3 className="font-display text-base font-extrabold text-[#111827]">
          Saved Department Exam Bank ({savedExams.length})
        </h3>
        {savedExams.length === 0 ? (
          <p className="text-xs text-slate-500">
            No saved exams yet. Generate an exam above and click “Save to Bank” or “Save to Google Drive”.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
            {savedExams.map((ex) => (
              <div
                key={ex.id}
                className="rounded-xl border border-slate-200 bg-[#F7F6F2] p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-extrabold text-[#111827] truncate">{ex.title}</div>
                  <div className="text-[11px] text-slate-600">
                    {ex.totalMarks} marks · {ex.durationMinutes}m · By {ex.createdBy}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveExam(ex)}
                    className="rounded-lg border border-blue-300 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-[#1E3A8A]"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => dataService.deleteExamPaper(ex.id)}
                    aria-label="Delete saved exam"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
