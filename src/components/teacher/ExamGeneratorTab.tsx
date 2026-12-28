import {
  Check,
  Download,
  FileCheck2,
  FileText,
  FileUp,
  Lock,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2,
  Unlock,
} from 'lucide-react';
import { type ChangeEvent, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import { downloadLocalFile } from '../../services/googleDriveService';
import type {
  ExamQuestionTypesSelection,
  SavedExamPaper,
  TermId,
  YearGroup,
} from '../../types/afl';
import {
  buildExamMarkSchemeHtml,
  buildExamPupilHtml,
  DEFAULT_QUESTION_TYPES_SELECTION,
  EXAM_QUESTION_TYPE_CATALOG,
  generateExamPaper,
  wrapAsWordDoc,
} from '../../utils/examGeneratorEngine';
import {
  buildStarterTemplateDownloadHtml,
  DEFAULT_EXAM_TEMPLATE,
  DEFAULT_MARK_SCHEME_TEMPLATE,
  parseUploadedSchoolTemplateFile,
} from '../../utils/examTemplateEngine';
import { printHtmlDocument } from '../../utils/printHelper';
import { SaveToDriveButton } from '../shared/SaveToDriveButton';
import { PrismSelect } from '../shared/PrismSelect';
import { OnlineExamPublisherPanel } from './OnlineExamPublisherPanel';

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
  const schoolExamTemplate = db.settings.schedule.schoolExamTemplate ?? null;
  const schoolMarkSchemeTemplate = db.settings.schedule.schoolMarkSchemeTemplate ?? null;

  const [yearGroup, setYearGroup] = useState<YearGroup>('Year 4');
  const [scope, setScope] = useState<'unit' | 'term' | 'year'>('unit');
  const [term, setTerm] = useState<TermId>(db.settings.schedule.activeTerm);
  const yearUnits = useMemo(
    () => db.units.filter((u) => !u.isArchived && u.yearGroup === yearGroup),
    [db.units, yearGroup]
  );
  const [unitId, setUnitId] = useState<string>(yearUnits[0]?.id ?? '');
  const effectiveUnitId = yearUnits.some((u) => u.id === unitId) ? unitId : yearUnits[0]?.id ?? '';

  const [examType, setExamType] = useState<'theoretical' | 'practical' | 'combined'>('practical');
  const [tier, setTier] = useState<'foundation' | 'core' | 'stretch' | 'mixed'>('core');
  const [durationMinutes, setDurationMinutes] = useState<number>(45);
  const [questionTypes, setQuestionTypes] = useState<ExamQuestionTypesSelection>(
    DEFAULT_QUESTION_TYPES_SELECTION
  );
  const [activeExam, setActiveExam] = useState<SavedExamPaper | null>(() => savedExams[0] ?? null);
  const [previewMode, setPreviewMode] = useState<'pupil' | 'mark-scheme'>('pupil');
  const [notice, setNotice] = useState<string | null>(null);
  const [uploadingKind, setUploadingKind] = useState<'exam-paper' | 'mark-scheme' | null>(null);

  const visibleClasses = useMemo(() => {
    const all = db.classStates
      .map((c) => c.className)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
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
    window.setTimeout(() => setNotice((prev) => (prev === msg ? null : prev)), 4000);
  };

  const handleTemplateUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    kind: 'exam-paper' | 'mark-scheme'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingKind(kind);
    try {
      const parsed = await parseUploadedSchoolTemplateFile(file, kind, teacherName);
      if (kind === 'exam-paper') {
        dataService.saveSchoolExamTemplate(parsed);
        flashNotice(`Uploaded whole-school Exam Paper Template: "${file.name}" (${parsed.schoolHeaderTitle}).`);
      } else {
        dataService.saveSchoolMarkSchemeTemplate(parsed);
        flashNotice(`Uploaded whole-school Mark Scheme Template: "${file.name}" (${parsed.schoolHeaderTitle}).`);
      }
    } catch {
      flashNotice('Could not read template file. Please upload a .docx, .html, .pdf, or .txt file.');
    } finally {
      setUploadingKind(null);
    }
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
      questionTypes,
      createdBy: teacherName,
    });
    setActiveExam(paper);
    setPreviewMode('pupil');
    flashNotice(
      `Generated fresh ${paper.title} (${paper.totalMarks} marks) formatted with ${
        schoolExamTemplate ? schoolExamTemplate.fileName : 'NIS West Bay School Template'
      }.`
    );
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
        ? buildExamPupilHtml(activeExam, schoolExamTemplate)
        : buildExamMarkSchemeHtml(activeExam, schoolMarkSchemeTemplate);
    const slug = activeExam.title.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 60);
    const suffix = which === 'pupil' ? 'Pupil_Paper' : 'Mark_Scheme';
    downloadLocalFile(
      `${slug}_${suffix}.doc`,
      wrapAsWordDoc(activeExam.title, html),
      'application/msword'
    );
    flashNotice(`Downloaded editable Word file (${suffix.replace('_', ' ')}) using whole-school template.`);
  };

  const isSelectedClassLocked = Boolean(lockdownMap[activeLockdownClass]?.active);

  return (
    <div className="space-y-5">
      {/* Whole-School Exam Paper & Mark Scheme Template Uploader */}
      <section className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-strand-systems-tint border border-blue-200 px-2.5 py-0.5 font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems-deep">
              <FileUp className="h-3.5 w-3.5" />
              Whole-School Official Templates (.docx · .html · .pdf · .txt)
            </span>
            <h2 className="mt-1 font-display text-lg font-extrabold text-ink-primary">
              Upload Exam Paper &amp; Mark Scheme Templates
            </h2>
            <p className="text-xs text-slate-600">
              Upload your school’s official exam header/cover template and mark scheme template once. Every generated paper, printable PDF, Word export, and Google Drive file automatically matches your whole-school layout.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {/* Exam Paper Template Card */}
          <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-extrabold text-strand-systems-deep">1. Whole-School Exam Paper Template</p>
                <p className="text-xs text-slate-600">
                  Active:{' '}
                  <span className="font-bold text-slate-900">
                    {schoolExamTemplate?.fileName ?? DEFAULT_EXAM_TEMPLATE.fileName}
                  </span>
                </p>
                <p className="text-xs text-slate-500">
                  Header: {schoolExamTemplate?.schoolHeaderTitle ?? DEFAULT_EXAM_TEMPLATE.schoolHeaderTitle}
                </p>
              </div>
              {schoolExamTemplate && (
                <button
                  type="button"
                  onClick={() => {
                    dataService.saveSchoolExamTemplate(null);
                    flashNotice('Reset Exam Paper Template to school default.');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3 w-3" />
                  Default
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="studio-btn-primary cursor-pointer text-xs px-3 py-1.5">
                <FileUp className="h-3.5 w-3.5" />
                <span>{uploadingKind === 'exam-paper' ? 'Reading…' : 'Upload Exam Template'}</span>
                <input
                  type="file"
                  accept=".docx,.html,.htm,.pdf,.txt"
                  onChange={(e) => void handleTemplateUpload(e, 'exam-paper')}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  downloadLocalFile(
                    'NIS_Exam_Paper_Template.html',
                    buildStarterTemplateDownloadHtml('exam-paper'),
                    'text/html; charset=utf-8'
                  )
                }
                className="studio-btn-secondary text-xs px-2.5 py-1.5"
              >
                <Download className="h-3 w-3" />
                Starter Template
              </button>
            </div>
          </div>

          {/* Mark Scheme Template Card */}
          <div className="rounded-xl border border-red-200 bg-strand-media-tint/40 p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-extrabold text-strand-media-deep">2. Whole-School Mark Scheme Template</p>
                <p className="text-xs text-slate-600">
                  Active:{' '}
                  <span className="font-bold text-slate-900">
                    {schoolMarkSchemeTemplate?.fileName ?? DEFAULT_MARK_SCHEME_TEMPLATE.fileName}
                  </span>
                </p>
                <p className="text-xs text-slate-500">
                  Header: {schoolMarkSchemeTemplate?.schoolHeaderTitle ?? DEFAULT_MARK_SCHEME_TEMPLATE.schoolHeaderTitle}
                </p>
              </div>
              {schoolMarkSchemeTemplate && (
                <button
                  type="button"
                  onClick={() => {
                    dataService.saveSchoolMarkSchemeTemplate(null);
                    flashNotice('Reset Mark Scheme Template to school default.');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3 w-3" />
                  Default
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 cursor-pointer rounded-xl bg-strand-media-deep px-3 py-1.5 text-xs font-extrabold text-white hover:bg-strand-media-deep">
                <FileUp className="h-3.5 w-3.5" />
                <span>{uploadingKind === 'mark-scheme' ? 'Reading…' : 'Upload Mark Scheme Template'}</span>
                <input
                  type="file"
                  accept=".docx,.html,.htm,.pdf,.txt"
                  onChange={(e) => void handleTemplateUpload(e, 'mark-scheme')}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  downloadLocalFile(
                    'NIS_Mark_Scheme_Template.html',
                    buildStarterTemplateDownloadHtml('mark-scheme'),
                    'text/html; charset=utf-8'
                  )
                }
                className="studio-btn-secondary text-xs px-2.5 py-1.5"
              >
                <Download className="h-3 w-3" />
                Starter Template
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Header & Generator Controls */}
      <section className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems-deep">
              <FileCheck2 className="h-3.5 w-3.5" />
              Practical Lab Rubrics &amp; Optional Formative Revision Papers
            </span>
            <h2 className="mt-1 font-display text-xl font-extrabold text-ink-primary">
              KS2 Practical Lab Assessments &amp; Knowledge Checks
            </h2>
            <p className="text-xs text-slate-600">
              Official NIS West Bay Term Markbook is 100% Continuous Practical Assessment (/25). Generate timed practical lab rubrics by default, or optional non-weighted formative knowledge checks &amp; revision papers — saved to Google Drive as PDF or Word.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Year Group</label>
            <PrismSelect
              value={yearGroup}
              onChange={(e) => setYearGroup(e.target.value as YearGroup)}
              className="studio-input w-full py-1.5 px-2.5 text-xs font-bold"
            >
              {YEAR_GROUPS.map((yg) => (
                <option key={yg} value={yg}>
                  {yg}
                </option>
              ))}
            </PrismSelect>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Coverage Scope</label>
            <PrismSelect
              value={scope}
              onChange={(e) => setScope(e.target.value as 'unit' | 'term' | 'year')}
              className="studio-input w-full py-1.5 px-2.5 text-xs font-bold"
            >
              <option value="unit">Single Unit</option>
              <option value="term">Full Term (2 Units)</option>
              <option value="year">Whole Year (6 Units)</option>
            </PrismSelect>
          </div>

          {scope === 'unit' && (
            <div className="lg:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Curriculum Unit</label>
              <PrismSelect
                value={effectiveUnitId}
                onChange={(e) => setUnitId(e.target.value)}
                className="studio-input w-full py-1.5 px-2.5 text-xs font-bold"
              >
                {yearUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.term} · {u.title}
                  </option>
                ))}
              </PrismSelect>
            </div>
          )}

          {scope === 'term' && (
            <div className="lg:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Academic Term</label>
              <PrismSelect
                value={term}
                onChange={(e) => setTerm(e.target.value as TermId)}
                className="studio-input w-full py-1.5 px-2.5 text-xs font-bold"
              >
                {TERMS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </PrismSelect>
            </div>
          )}

          {scope === 'year' && (
            <div className="lg:col-span-2 flex items-end">
              <div className="w-full rounded-xl border border-blue-200 bg-blue-50/50 px-3 py-2 text-xs font-bold text-strand-systems-deep">
                Samples across all 6 {yearGroup} Computing units
              </div>
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-700 mb-1">Assessment Mode</label>
            <PrismSelect
              value={examType}
              onChange={(e) =>
                setExamType(e.target.value as 'theoretical' | 'practical' | 'combined')
              }
              className="studio-input w-full py-1.5 px-2.5 text-xs font-bold"
            >
              <option value="practical">Practical Lab Rubric (Official /25 Policy)</option>
              <option value="combined">Combined Revision (Practical + Optional Knowledge Check)</option>
              <option value="theoretical">Formative Knowledge Check Only (Non-Weighted)</option>
            </PrismSelect>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Tier &amp; Mins</label>
            <div className="flex gap-1.5">
              <PrismSelect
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
              </PrismSelect>
              <input aria-label="number input"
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

        {/* Question Types Blueprint (Clear description of every generated question type) */}
        {examType !== 'practical' && (
          <div className="rounded-xl border border-slate-200 bg-canvas/80 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-ink-primary">
                  Question Types Generated in Section A (Select which formats to include)
                </p>
                <p className="text-xs text-slate-600">
                  Every format is automatically paired with accepted answers, Bloom’s level, and misconception guidance in the Mark Scheme.
                </p>
              </div>
              <span className="rounded-lg bg-white border border-slate-200 px-2 py-0.5 font-mono text-xs font-bold text-slate-700">
                {Object.values(questionTypes).filter(Boolean).length} / {EXAM_QUESTION_TYPE_CATALOG.length} active
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {EXAM_QUESTION_TYPE_CATALOG.map((qt) => {
                const checked = questionTypes[qt.key];
                return (
                  <label
                    key={qt.key}
                    className={`flex items-start gap-2 rounded-xl border p-2.5 cursor-pointer transition-colors ${
                      checked
                        ? 'border-strand-systems bg-white shadow-2xs'
                        : 'border-slate-200 bg-slate-50/70 opacity-75'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setQuestionTypes((prev) => ({ ...prev, [qt.key]: e.target.checked }))
                      }
                      className="mt-0.5 rounded border-slate-300 text-strand-systems"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-ink-primary leading-tight">
                        {qt.label}
                      </div>
                      <div className="text-xs font-bold text-strand-systems mt-0.5">
                        {qt.marksRange} · {qt.bloom}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                        {qt.description}
                      </p>
                    </div>
                  </label>
                );
              })}
              {examType === 'combined' && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-2.5">
                  <div className="text-xs font-extrabold text-emerald-950 leading-tight">
                    + Practical Lab Task &amp; Rubric
                  </div>
                  <div className="text-xs font-bold text-emerald-800 mt-0.5">
                    25 marks · Apply / Create
                  </div>
                  <p className="text-xs text-emerald-900/90 mt-0.5 leading-snug">
                    Software task brief, pupil checklist, extension challenge &amp; 4-criterion marking rubric.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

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
              <PrismSelect
                value={activeLockdownClass}
                onChange={(e) => setLockdownClass(e.target.value)}
                className="rounded-lg border border-amber-300 bg-white px-2 py-1 text-xs font-bold"
              >
                {visibleClasses.map((c) => (
                  <option key={c} value={c}>
                    Class {c}
                  </option>
                ))}
              </PrismSelect>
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
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                  isSelectedClassLocked
                    ? 'bg-strand-media text-white'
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
              <h3 className="font-display text-lg font-extrabold text-ink-primary">
                {activeExam.title}
              </h3>
              <p className="text-xs text-slate-600">
                {activeExam.durationMinutes} Minutes · {activeExam.totalMarks} Total Marks ·{' '}
                {activeExam.theoreticalQuestions.length} Theoretical Questions
                {activeExam.practicalBrief
                  ? ` + Practical Lab Task (${activeExam.practicalBrief.totalPracticalMarks}m)`
                  : ''}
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
                        ? buildExamPupilHtml(activeExam, schoolExamTemplate)
                        : buildExamMarkSchemeHtml(activeExam, schoolMarkSchemeTemplate),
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
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-bold text-strand-systems-deep hover:bg-blue-100"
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
                      ? buildExamPupilHtml(activeExam, schoolExamTemplate)
                      : buildExamMarkSchemeHtml(activeExam, schoolMarkSchemeTemplate)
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
          <div className="rounded-xl border border-slate-200 bg-canvas p-4 space-y-4 text-xs">
            {previewMode === 'pupil' ? (
              <>
                {activeExam.theoreticalQuestions.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="font-display text-sm font-extrabold text-strand-systems-deep">
                      Section A: Theoretical Knowledge ({activeExam.theoreticalQuestions.reduce((s, q) => s + q.marks, 0)} Marks)
                    </h4>
                    {activeExam.theoreticalQuestions.map((q, idx) => (
                      <div key={q.id} className="rounded-lg border border-slate-200 bg-white p-3 space-y-1.5">
                        <div className="flex justify-between gap-2 font-extrabold text-ink-primary">
                          <span>
                            Q{idx + 1}. {q.prompt}
                          </span>
                          <span className="text-slate-500 whitespace-nowrap">[{q.marks}m]</span>
                        </div>
                        {q.codeSnippet && (
                          <pre className="rounded bg-slate-900 text-amber-200 p-2 font-mono text-xs overflow-x-auto">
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
                    <h4 className="font-display text-sm font-extrabold text-strand-programming-deep">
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
                    <h4 className="font-display text-sm font-extrabold text-strand-media-deep">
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
                    <h4 className="font-display text-sm font-extrabold text-strand-programming-deep">
                      Practical Assessment Rubric (/25)
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {activeExam.practicalBrief.rubric.map((r) => (
                        <div key={r.id} className="rounded-lg border border-slate-200 bg-white p-3 space-y-1">
                          <div className="font-extrabold text-ink-primary">
                            {r.criterion} (/{r.maxMarks})
                          </div>
                          <div className="text-xs text-amber-900">{r.emerging}</div>
                          <div className="text-xs text-strand-systems-deep">{r.expected}</div>
                          <div className="text-xs text-emerald-900">{r.greaterDepth}</div>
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
        <h3 className="font-display text-base font-extrabold text-ink-primary">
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
                className="rounded-xl border border-slate-200 bg-canvas p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-extrabold text-ink-primary truncate">{ex.title}</div>
                  <div className="text-xs text-slate-600">
                    {ex.totalMarks} marks · {ex.durationMinutes}m · By {ex.createdBy}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveExam(ex)}
                    className="rounded-lg border border-blue-300 bg-blue-50 px-2.5 py-1 text-xs font-bold text-strand-systems-deep"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => dataService.deleteExamPaper(ex.id)}
                    aria-label="Delete saved exam"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-strand-media-tint hover:text-strand-media"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* In-App Auto-Graded Online Exams & Baseline Progress Delta */}
      <OnlineExamPublisherPanel teacherName={teacherName} />
    </div>
  );
}
