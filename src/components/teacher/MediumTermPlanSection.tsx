import {
  ArrowRight,
  BookOpen,
  Check,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Layers,
  Paperclip,
  Printer,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { apiClient } from '../../services/apiClient';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  MediumTermPlanOverride,
  TermId,
  Unit,
  YearGroup,
} from '../../types/afl';
import { sortUnitsForTerm } from '../../utils/classroomGovernance';
import {
  buildMediumTermPlanPrintHtml,
  type ParsedPlanImportResult,
  resolveMediumTermPlan,
} from '../../utils/planningEngine';
import { buildHouseStylePrintCss } from '../../utils/ipProtection';
import { printHtmlDocument } from '../../utils/printHelper';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { toSafeResourceHref } from '../../utils/urlSafety';
import { SaveToDriveButton } from '../shared/SaveToDriveButton';
import {
  formatResourceBytes,
  getResourceCategoryIcon,
  UniversalResourceUploader,
} from './UniversalResourceUploader';

interface MediumTermPlanSectionProps {
  selectedYear: YearGroup;
  selectedTerm: TermId;
  initialUnitId?: string | null;
  onOpenLessonStp?: (yearGroup: YearGroup, term: TermId, lessonId: string) => void;
}

export function MediumTermPlanSection({
  selectedYear,
  selectedTerm,
  initialUnitId,
  onOpenLessonStp,
}: MediumTermPlanSectionProps) {
  const db = useAfLDatabase();
  const teacherProfile = useMemo(
    () => sanitiseTeacherProfile(db.settings.teacherProfile),
    [db.settings.teacherProfile]
  );

  const termUnits = useMemo(
    () => sortUnitsForTerm(db.units, selectedYear, selectedTerm),
    [db.units, selectedYear, selectedTerm]
  );

  const [selectedUnitId, setSelectedUnitId] = useState<string>(
    initialUnitId || termUnits[0]?.id || ''
  );

  useEffect(() => {
    if (initialUnitId && termUnits.some((u) => u.id === initialUnitId)) {
      setSelectedUnitId(initialUnitId);
      return;
    }
    if (!termUnits.some((u) => u.id === selectedUnitId)) {
      setSelectedUnitId(termUnits[0]?.id ?? '');
    }
  }, [termUnits, initialUnitId, selectedUnitId]);

  const activeUnit: Unit | null = useMemo(
    () => termUnits.find((u) => u.id === selectedUnitId) ?? termUnits[0] ?? null,
    [termUnits, selectedUnitId]
  );

  const mtp = useMemo(
    () => (activeUnit ? resolveMediumTermPlan(activeUnit, db) : null),
    [activeUnit, db]
  );

  const [isEditing, setIsEditing] = useState(false);
  const [showUploader, setShowUploader] = useState(false);
  const [draft, setDraft] = useState<Partial<MediumTermPlanOverride>>({});
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!mtp) return;
    setDraft({
      unitId: mtp.unit.id,
      unitOverview: mtp.unitOverview,
      ncObjectives: mtp.ncObjectives,
      priorLearning: mtp.priorLearning,
      nextSteps: mtp.nextSteps,
      assessmentCriteria: mtp.assessmentCriteria,
      differentiationStrategy: mtp.differentiationStrategy,
      crossCurricularLinks: mtp.crossCurricularLinks,
      keyResourcesNote: mtp.keyResourcesNote,
    });
    setIsEditing(false);
  }, [mtp?.unit.id, mtp?.updatedAt]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3500);
  };

  if (!activeUnit || !mtp) {
    return (
      <div className="studio-card p-6 text-center text-sm text-slate-600">
        No active curriculum units found for {selectedYear} {selectedTerm}.
      </div>
    );
  }

  const handleSave = () => {
    dataService.saveMediumTermPlanOverride(activeUnit.id, draft, teacherProfile.displayName);
    setIsEditing(false);
    flashNotice(`Saved Medium Term Plan for ${activeUnit.title}.`);
  };

  const handleReset = () => {
    dataService.resetMediumTermPlanOverride(activeUnit.id);
    setIsEditing(false);
    flashNotice(`Restored auto-generated Medium Term Plan for ${activeUnit.title}.`);
  };

  const handleApplyParsedMtp = (parsed: ParsedPlanImportResult) => {
    if (!parsed.mtpPatch) return;
    dataService.saveMediumTermPlanOverride(
      activeUnit.id,
      parsed.mtpPatch,
      teacherProfile.displayName
    );
    flashNotice(parsed.summary);
  };

  const handlePrintUnit = () => {
    const html = buildMediumTermPlanPrintHtml(mtp, teacherProfile.displayName).replace(
      'page-break-after:always;break-after:page;',
      ''
    );
    printHtmlDocument({
      title: `Medium Term Plan — ${activeUnit.yearGroup} ${activeUnit.term} — ${activeUnit.title}`,
      documentType: 'Medium Term Plan (MTP)',
      bodyHtml: html,
      landscape: true,
    });
  };

  const handlePrintAllTermMtps = () => {
    const html = termUnits
      .map((u) => buildMediumTermPlanPrintHtml(resolveMediumTermPlan(u, db), teacherProfile.displayName))
      .join('\n');
    printHtmlDocument({
      title: `Medium Term Plans — ${selectedYear} ${selectedTerm}`,
      documentType: 'Medium Term Plan Pack',
      bodyHtml: html,
      landscape: true,
    });
  };

  return (
    <div className="space-y-5">
      {/* Unit Switcher & Action Bar */}
      <section className="studio-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: mtp.strandStyle.deepHex }}
            >
              Medium Term Plan (MTP) · {selectedYear} · {selectedTerm} · {mtp.strandStyle.canonical}
            </p>
            <h2 className="mt-0.5 font-display text-xl sm:text-2xl font-extrabold text-slate-900 break-words">
              {activeUnit.title}
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Primary Tool: <strong>{activeUnit.softwareTool || 'Computing Lab'}</strong> ·{' '}
              {mtp.lessons.length} sequenced lessons · {mtp.integratedResources.length} integrated resource
              {mtp.integratedResources.length === 1 ? '' : 's'}
              {mtp.isEdited ? ' · Teacher Edited' : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowUploader((v) => !v)}
              className="studio-btn-primary text-xs px-3 py-2"
            >
              <Upload className="h-3.5 w-3.5" />
              {showUploader ? 'Hide Uploader' : 'Upload MTP / Resource'}
            </button>

            {!isEditing ? (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="studio-btn-secondary text-xs px-3 py-2"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit MTP
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleSave}
                  className="studio-btn-primary text-xs px-3 py-2"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save MTP
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="studio-btn-secondary text-xs px-3 py-2"
                >
                  <X className="h-3.5 w-3.5" />
                  Cancel
                </button>
              </>
            )}

            {mtp.isEdited && !isEditing && (
              <button
                type="button"
                onClick={handleReset}
                className="studio-btn-secondary text-xs px-2.5 py-2"
                title="Restore generated Medium Term Plan"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={handlePrintUnit}
              className="studio-btn-secondary text-xs px-3 py-2"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Unit MTP
            </button>

            {termUnits.length > 1 && (
              <button
                type="button"
                onClick={handlePrintAllTermMtps}
                className="studio-btn-secondary studio-btn-sm text-xs"
              >
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span>Print All {selectedTerm} MTPs</span>
              </button>
            )}

            <SaveToDriveButton
              compact
              label="Save MTP to Drive"
              category="mtp"
              savedBy={teacherProfile.displayName}
              fileName={`NIS_MTP_${activeUnit.yearGroup.replace(/\s+/g, '')}_${activeUnit.term.replace(/\s+/g, '')}_${activeUnit.title.replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 40)}.html`}
              getContent={() =>
                `<!DOCTYPE html><html lang="en" style="color-scheme:only light;background:#fff;color:#0f172a;"><head><meta charset="utf-8"><meta name="color-scheme" content="only light" /><title>Medium Term Plan — ${activeUnit.title}</title><style>@page{size:A4 landscape;margin:10mm;}${buildHouseStylePrintCss()}</style></head><body style="background:#fff;color:#0f172a;font-family:'Plus Jakarta Sans',Arial,sans-serif;padding:18px;">${buildMediumTermPlanPrintHtml(mtp, teacherProfile.displayName)}</body></html>`
              }
            />
          </div>
        </div>

        {/* Unit Selector Pills for Selected Term */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 border-t border-slate-200 pt-3">
          {termUnits.map((unit) => {
            const isActive = unit.id === activeUnit.id;
            const unitMtp = resolveMediumTermPlan(unit, db);
            return (
              <button
                key={unit.id}
                type="button"
                onClick={() => setSelectedUnitId(unit.id)}
                className={`rounded-xl border-2 p-3 text-left transition-all ${
                  isActive
                    ? 'border-strand-systems-deep bg-strand-systems-tint/70 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-blue-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-xs font-extrabold uppercase tracking-wider"
                    style={{ color: unitMtp.strandStyle.deepHex }}
                  >
                    {unitMtp.strandStyle.shortLabel}
                  </span>
                  <span className="text-xs font-bold text-slate-500">
                    {unitMtp.lessons.length} lessons
                    {unitMtp.integratedResources.length > 0
                      ? ` · ${unitMtp.integratedResources.length} files`
                      : ''}
                  </span>
                </div>
                <div className="mt-0.5 font-display text-sm font-extrabold text-slate-900">
                  {unit.title}
                </div>
              </button>
            );
          })}
        </div>

        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-strand-programming-tint px-3.5 py-2 text-xs font-semibold text-strand-programming-deep">
            <Check className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {showUploader && (
          <UniversalResourceUploader
            teacherName={teacherProfile.displayName}
            defaultPlanLevel="mtp"
            defaultScope="unit"
            defaultYearGroup={activeUnit.yearGroup}
            defaultTerm={activeUnit.term as TermId}
            defaultUnitId={activeUnit.id}
            defaultVisibleToPupils={false}
            heading={`Upload Medium Term Plan or Unit Resource (${activeUnit.title})`}
            subtitle="Upload any unit slides, worksheets, videos, Scratch/micro:bit starter projects, or an MTP document (PDF/DOCX/CSV/JSON/TXT). Files uploaded here appear automatically in this MTP, all 6 weekly STPs, Projector Mode, and Pupil Portal (when shared)."
            onApplyParsedPlan={handleApplyParsedMtp}
          />
        )}
      </section>

      {/* Core MTP Structured Planning Grid */}
      <section
        className="studio-card p-4 sm:p-5 space-y-4"
        style={{ borderTopWidth: '4px', borderTopColor: mtp.strandStyle.hex }}
      >
        {/* Unit Overview */}
        <div
          className="rounded-xl p-4 space-y-1.5"
          style={{ backgroundColor: mtp.strandStyle.tintHex }}
        >
          <div
            className="text-xs font-extrabold uppercase tracking-wider"
            style={{ color: mtp.strandStyle.deepHex }}
          >
            Unit Overview &amp; Big Picture
          </div>
          {isEditing ? (
            <textarea
              rows={3}
              value={draft.unitOverview ?? ''}
              onChange={(e) => setDraft((p) => ({ ...p, unitOverview: e.target.value }))}
              className="studio-input w-full bg-white p-2 text-xs leading-relaxed"
            />
          ) : (
            <p className="text-sm font-medium text-slate-900 leading-relaxed">{mtp.unitOverview}</p>
          )}
        </div>

        {/* 2×2 Planning Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          {/* National Curriculum Mapping */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <h3 className="font-display text-sm font-extrabold text-strand-systems-deep">
              UK National Curriculum Objectives
            </h3>
            {isEditing ? (
              <textarea
                rows={5}
                value={draft.ncObjectives ?? ''}
                onChange={(e) => setDraft((p) => ({ ...p, ncObjectives: e.target.value }))}
                className="studio-input w-full p-2 text-xs leading-relaxed"
              />
            ) : (
              <div className="whitespace-pre-line text-slate-700 leading-relaxed">
                {mtp.ncObjectives}
              </div>
            )}
          </div>

          {/* Spiral Progression */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
            <h3 className="font-display text-sm font-extrabold text-strand-programming-deep">
              Spiral Progression (Prior Learning &amp; Next Steps)
            </h3>
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Prior Learning
              </span>
              {isEditing ? (
                <textarea
                  rows={2}
                  value={draft.priorLearning ?? ''}
                  onChange={(e) => setDraft((p) => ({ ...p, priorLearning: e.target.value }))}
                  className="studio-input w-full p-2 text-xs"
                />
              ) : (
                <p className="text-slate-700 leading-relaxed">{mtp.priorLearning}</p>
              )}
            </div>
            <div className="space-y-1 border-t border-slate-100 pt-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Next Steps
              </span>
              {isEditing ? (
                <textarea
                  rows={2}
                  value={draft.nextSteps ?? ''}
                  onChange={(e) => setDraft((p) => ({ ...p, nextSteps: e.target.value }))}
                  className="studio-input w-full p-2 text-xs"
                />
              ) : (
                <p className="text-slate-700 leading-relaxed">{mtp.nextSteps}</p>
              )}
            </div>
          </div>

          {/* Assessment & Moderation */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <h3 className="font-display text-sm font-extrabold text-strand-data-deep">
              Assessment &amp; Moderation Criteria
            </h3>
            {isEditing ? (
              <textarea
                rows={5}
                value={draft.assessmentCriteria ?? ''}
                onChange={(e) => setDraft((p) => ({ ...p, assessmentCriteria: e.target.value }))}
                className="studio-input w-full p-2 text-xs leading-relaxed"
              />
            ) : (
              <div className="whitespace-pre-line text-slate-700 leading-relaxed">
                {mtp.assessmentCriteria}
              </div>
            )}
          </div>

          {/* Differentiation & Inclusion */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <h3 className="font-display text-sm font-extrabold text-strand-media-deep">
              Differentiation &amp; Inclusion (SEND · EAL · Greater Depth)
            </h3>
            {isEditing ? (
              <textarea
                rows={5}
                value={draft.differentiationStrategy ?? ''}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, differentiationStrategy: e.target.value }))
                }
                className="studio-input w-full p-2 text-xs leading-relaxed"
              />
            ) : (
              <div className="whitespace-pre-line text-slate-700 leading-relaxed">
                {mtp.differentiationStrategy}
              </div>
            )}
          </div>
        </div>

        {/* 6-Lesson Sequenced Progression Table */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-extrabold text-slate-900">
              Unit Lesson Sequence ({mtp.lessons.length} Lessons)
            </h3>
            <span className="text-xs text-slate-500">
              Open any lesson directly in the Short Term Plan template
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-800">
                  <th className="border-b border-slate-200 px-3 py-2.5 font-extrabold w-20">
                    Lesson
                  </th>
                  <th className="border-b border-slate-200 px-3 py-2.5 font-extrabold">
                    Title &amp; Learning Objective (WALT)
                  </th>
                  <th className="border-b border-slate-200 px-3 py-2.5 font-extrabold">
                    Success Criteria (WILF)
                  </th>
                  <th className="border-b border-slate-200 px-3 py-2.5 font-extrabold w-36">
                    AfL Verification
                  </th>
                  {onOpenLessonStp && (
                    <th className="border-b border-slate-200 px-3 py-2.5 font-extrabold w-28 text-right">
                      STP
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {mtp.lessons.map((lesson) => (
                  <tr key={lesson.id} className="hover:bg-slate-50/70">
                    <td
                      className="px-3 py-3 font-mono font-extrabold align-top whitespace-nowrap"
                      style={{ color: mtp.strandStyle.deepHex }}
                    >
                      Lesson {lesson.lessonNumber}
                    </td>
                    <td className="px-3 py-3 align-top space-y-1">
                      <div className="font-display text-sm font-extrabold text-slate-900">
                        {lesson.title}
                      </div>
                      <p className="text-slate-600 leading-relaxed">{lesson.learningObjective}</p>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <ol className="space-y-1 text-slate-700 list-decimal list-inside">
                        {lesson.objectives.map((o) => (
                          <li key={o.id} className="leading-snug">
                            {o.text}
                          </li>
                        ))}
                      </ol>
                    </td>
                    <td className="px-3 py-3 align-top text-slate-700 font-semibold">
                      {lesson.gameType.toUpperCase()} · {lesson.gameData.length} items
                    </td>
                    {onOpenLessonStp && (
                      <td className="px-3 py-3 align-top text-right">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenLessonStp(
                              activeUnit.yearGroup,
                              activeUnit.term as TermId,
                              lesson.id
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-strand-systems-tint px-2.5 py-1 text-xs font-bold text-strand-systems-deep hover:bg-strand-systems-tint whitespace-nowrap"
                        >
                          Open STP
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Word Wall + Cross-Curricular + Resources Note */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
            <div className="flex items-center gap-1.5 font-display text-sm font-extrabold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-strand-programming" />
              Online Safety &amp; Cross-Curricular Links
            </div>
            {isEditing ? (
              <textarea
                rows={4}
                value={draft.crossCurricularLinks ?? ''}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, crossCurricularLinks: e.target.value }))
                }
                className="studio-input w-full bg-white p-2 text-xs leading-relaxed"
              />
            ) : (
              <div className="whitespace-pre-line text-slate-700 leading-relaxed">
                {mtp.crossCurricularLinks}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
            <div className="flex items-center gap-1.5 font-display text-sm font-extrabold text-slate-900">
              <BookOpen className="h-4 w-4 text-strand-systems" />
              Software, Equipment &amp; Resources Summary
            </div>
            {isEditing ? (
              <textarea
                rows={4}
                value={draft.keyResourcesNote ?? ''}
                onChange={(e) => setDraft((p) => ({ ...p, keyResourcesNote: e.target.value }))}
                className="studio-input w-full bg-white p-2 text-xs leading-relaxed"
              />
            ) : (
              <div className="whitespace-pre-line text-slate-700 leading-relaxed">
                {mtp.keyResourcesNote}
              </div>
            )}
          </div>
        </div>

        {/* Unit Vocabulary */}
        {activeUnit.wordWall.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
            <h3 className="font-display text-sm font-extrabold text-slate-900">
              Key Unit Vocabulary ({activeUnit.wordWall.length} Terms)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {activeUnit.wordWall.map((w) => (
                <div
                  key={w.term}
                  className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs"
                >
                  <div className="font-bold text-strand-systems-deep">{w.term}</div>
                  <p className="mt-0.5 text-xs text-slate-600 leading-snug">{w.definition}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Integrated Resources for this Unit */}
      <section className="studio-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
          <div>
            <h3 className="font-display text-base font-extrabold text-slate-900">
              Integrated Unit Resources &amp; Uploaded Files ({mtp.integratedResources.length})
            </h3>
            <p className="text-xs text-slate-600">
              Includes files attached to this unit, its lessons, {selectedTerm}, {selectedYear}, and Whole School.
            </p>
          </div>
        </div>

        {mtp.integratedResources.length === 0 ? (
          <p className="text-xs text-slate-500">
            No custom resources attached to this unit yet. Click <strong>Upload MTP / Resource</strong> above to upload slides, worksheets, videos, or project files.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {mtp.integratedResources.map((item) => {
              const Icon = getResourceCategoryIcon(item.category);
              const safeHref = toSafeResourceHref(item.url);
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white p-3 flex items-start justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 space-y-1">
                    {safeHref ? (
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-display text-sm font-extrabold text-strand-systems-deep hover:underline inline-flex items-center gap-1.5"
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0 text-strand-programming" />
                        <span className="truncate">{item.title}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ) : (
                      <span className="font-display text-sm font-extrabold text-slate-600 inline-flex items-center gap-1.5">
                        <Icon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{item.title}</span>
                      </span>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                      {item.planLevel && (
                        <span className="rounded bg-strand-systems-tint px-1.5 py-0.5 text-strand-systems-deep uppercase">
                          {item.planLevel}
                        </span>
                      )}
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700 uppercase">
                        {item.scope}
                      </span>
                      {item.uploadedFileName && (
                        <span className="inline-flex items-center gap-0.5 text-strand-programming-deep">
                          <Paperclip className="h-2.5 w-2.5" />
                          {item.uploadedFileName}{' '}
                          {item.uploadedSizeBytes ? `(${formatResourceBytes(item.uploadedSizeBytes)})` : ''}
                        </span>
                      )}
                    </div>
                    {item.note && <p className="text-xs text-slate-600">{item.note}</p>}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const nextVisible = !item.visibleToPupils;
                        dataService.updateSchoolExtraResourceLink({
                          ...item,
                          visibleToPupils: nextVisible,
                        });
                        if (item.url.startsWith('/api/resources/files/')) {
                          const fileId = item.url.slice('/api/resources/files/'.length).split('?')[0];
                          if (fileId) {
                            void apiClient
                              .updateServerResourceVisibility(fileId, nextVisible)
                              .catch(() => {});
                          }
                        } else if (item.url.startsWith('/api/drive/proxy/')) {
                          const driveId = item.url.slice('/api/drive/proxy/'.length).split('?')[0];
                          if (driveId) {
                            void apiClient
                              .updateDriveResourceVisibility(driveId, nextVisible)
                              .catch(() => {});
                          }
                        }
                      }}
                      className={`rounded-lg border p-1.5 ${
                        item.visibleToPupils
                          ? 'border-emerald-300 bg-strand-programming-tint text-strand-programming-deep'
                          : 'border-slate-300 bg-slate-50 text-slate-600'
                      }`}
                      title={item.visibleToPupils ? 'Shared with pupils' : 'Staff only'}
                    >
                      {item.visibleToPupils ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        dataService.removeSchoolExtraResourceLink(item.id);
                        if (item.url.startsWith('/api/resources/files/')) {
                          const fileId = item.url.slice('/api/resources/files/'.length).split('?')[0];
                          if (fileId) {
                            void apiClient.deleteServerResourceFile(fileId).catch(() => {});
                          }
                        }
                        flashNotice(`Removed "${item.title}".`);
                      }}
                      className="rounded-lg border border-red-200 bg-strand-media-tint p-1.5 text-strand-media-deep hover:bg-strand-media-tint"
                      title="Remove resource"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
