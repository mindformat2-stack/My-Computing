import {
  ArrowRight,
  BookOpen,
  Check,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Layers,
  Paperclip,
  Printer,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { apiClient } from '../../services/apiClient';
import { dataService, useAfLDatabase } from '../../services/dataService';
import { downloadLocalFile } from '../../services/googleDriveService';
import type {
  LongTermPlanConfig,
  LongTermPlanUnitOverride,
  TermId,
  YearGroup,
} from '../../types/afl';
import {
  buildLongTermPlanCsvTemplate,
  buildLongTermPlanPrintHtml,
  KS2_TERMS,
  KS2_YEAR_GROUPS,
  type LongTermPlanUnitCell,
  type ParsedPlanImportResult,
  resolveLongTermPlan,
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

interface LongTermPlanSectionProps {
  onOpenUnitMtp?: (yearGroup: YearGroup, term: TermId, unitId: string) => void;
  onOpenUnitStp?: (yearGroup: YearGroup, term: TermId, unitId: string) => void;
}

export function LongTermPlanSection({
  onOpenUnitMtp,
  onOpenUnitStp,
}: LongTermPlanSectionProps) {
  const db = useAfLDatabase();
  const teacherProfile = useMemo(
    () => sanitiseTeacherProfile(db.settings.teacherProfile),
    [db.settings.teacherProfile]
  );

  const ltp = useMemo(() => resolveLongTermPlan(db), [db]);

  const [isEditingOverview, setIsEditingOverview] = useState(false);
  const [draftConfig, setDraftConfig] = useState<LongTermPlanConfig>(ltp.config);
  const [showUploader, setShowUploader] = useState(false);
  const [editingUnitCell, setEditingUnitCell] = useState<LongTermPlanUnitCell | null>(null);
  const [unitDraft, setUnitDraft] = useState<LongTermPlanUnitOverride | null>(null);
  const [filterYear, setFilterYear] = useState<YearGroup | 'All KS2'>('All KS2');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isEditingOverview) {
      setDraftConfig(ltp.config);
    }
  }, [ltp.config, isEditingOverview]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3500);
  };

  const handleSaveOverview = () => {
    dataService.saveLongTermPlan(draftConfig, teacherProfile.displayName);
    setIsEditingOverview(false);
    flashNotice('Whole-year Long Term Plan saved and synced.');
  };

  const handleResetLtp = () => {
    dataService.resetLongTermPlan();
    setIsEditingOverview(false);
    setEditingUnitCell(null);
    flashNotice('Restored default KS2 whole-year Long Term Plan.');
  };

  const openUnitEditor = (cell: LongTermPlanUnitCell) => {
    setEditingUnitCell(cell);
    setUnitDraft({
      unitId: cell.unit.id,
      overview: cell.overview,
      keyObjectives: cell.keyObjectives,
      assessmentFocus: cell.assessmentFocus,
      crossCurricular: cell.crossCurricular,
      weeksAllocated: cell.weeksAllocated,
    });
  };

  const handleSaveUnitEdit = () => {
    if (!editingUnitCell || !unitDraft) return;
    dataService.saveLongTermPlanUnitOverride(
      editingUnitCell.unit.id,
      unitDraft,
      ltp.config,
      teacherProfile.displayName
    );
    setEditingUnitCell(null);
    setUnitDraft(null);
    flashNotice(`Updated Long Term Plan notes for ${editingUnitCell.unit.title}.`);
  };

  const handleApplyParsedLtp = (parsed: ParsedPlanImportResult) => {
    if (!parsed.ltpPatch) return;
    const merged: LongTermPlanConfig = {
      ...ltp.config,
      academicYearLabel: parsed.ltpPatch.academicYearLabel ?? ltp.config.academicYearLabel,
      curriculumIntent: parsed.ltpPatch.curriculumIntent ?? ltp.config.curriculumIntent,
      implementationSummary:
        parsed.ltpPatch.implementationSummary ?? ltp.config.implementationSummary,
      impactSummary: parsed.ltpPatch.impactSummary ?? ltp.config.impactSummary,
      termFocusNotes: parsed.ltpPatch.termFocusNotes
        ? { ...ltp.config.termFocusNotes, ...parsed.ltpPatch.termFocusNotes }
        : ltp.config.termFocusNotes,
      unitOverrides: parsed.ltpPatch.unitOverrides
        ? { ...ltp.config.unitOverrides, ...parsed.ltpPatch.unitOverrides }
        : ltp.config.unitOverrides,
    };
    dataService.saveLongTermPlan(merged, teacherProfile.displayName);
    flashNotice(parsed.summary);
  };

  const handleDownloadCsvTemplate = () => {
    const csv = buildLongTermPlanCsvTemplate(db);
    downloadLocalFile('NIS_KS2_Computing_Long_Term_Plan_Template.csv', csv, 'text/csv;charset=utf-8');
    flashNotice('Downloaded editable Whole-Year LTP CSV template.');
  };

  const handlePrintWholeYear = () => {
    const html = buildLongTermPlanPrintHtml(ltp, teacherProfile.displayName);
    printHtmlDocument({
      title: `KS2 Computing Long Term Plan — ${ltp.config.academicYearLabel}`,
      documentType: 'Long Term Plan (Whole Year)',
      bodyHtml: html,
      landscape: true,
    });
  };

  const visibleYears =
    filterYear === 'All KS2' ? KS2_YEAR_GROUPS : [filterYear];

  return (
    <div className="space-y-5">
      {/* Executive Header & Action Bar */}
      <section className="studio-card lesson-frame-cobalt p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wider text-strand-systems-deep">
              Long Term Plan (LTP) · Whole-Year KS2 Computing Curriculum Map
            </p>
            <h2 className="mt-0.5 font-display text-xl sm:text-2xl font-extrabold text-slate-900 break-words">
              {ltp.config.academicYearLabel} — Years 3–6 Overview
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              {ltp.totalUnits} units · {ltp.totalLessons} lessons across 36 teaching weeks. Click any unit cell to edit its whole-year overview or jump straight into its Medium Term Plan and weekly Short Term Plans.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowUploader((v) => !v)}
              className="studio-btn-primary text-xs px-3 py-2"
            >
              <Upload className="h-3.5 w-3.5" />
              {showUploader ? 'Hide Uploader' : 'Upload LTP / Resource'}
            </button>
            {!isEditingOverview ? (
              <button
                type="button"
                onClick={() => setIsEditingOverview(true)}
                className="studio-btn-secondary text-xs px-3 py-2"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Year Overview
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleSaveOverview}
                  className="studio-btn-primary text-xs px-3 py-2"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Overview
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftConfig(ltp.config);
                    setIsEditingOverview(false);
                  }}
                  className="studio-btn-secondary text-xs px-3 py-2"
                >
                  <X className="h-3.5 w-3.5" />
                  Cancel
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleDownloadCsvTemplate}
              className="studio-btn-secondary text-xs px-3 py-2"
              title="Download editable CSV of all 24 units for Excel, then re-upload"
            >
              <Download className="h-3.5 w-3.5" />
              CSV Template
            </button>
            <button
              type="button"
              onClick={handlePrintWholeYear}
              className="studio-btn-secondary studio-btn-sm text-xs"
            >
              <Printer className="h-3.5 w-3.5 shrink-0" />
              <span>Print Whole-Year LTP</span>
            </button>
            <SaveToDriveButton
              compact
              label="Save LTP to Drive"
              category="ltp"
              savedBy={teacherProfile.displayName}
              fileName={`NIS_KS2_Long_Term_Plan_${ltp.config.academicYearLabel.replace(/[^A-Za-z0-9_-]+/g, '_')}.html`}
              getContent={() =>
                `<!DOCTYPE html><html lang="en" style="color-scheme:only light;background:#fff;color:#0f172a;"><head><meta charset="utf-8"><meta name="color-scheme" content="only light" /><title>KS2 Computing Long Term Plan</title><style>@page{size:A4 landscape;margin:10mm;}${buildHouseStylePrintCss()}</style></head><body style="background:#fff;color:#0f172a;font-family:'Plus Jakarta Sans',Arial,sans-serif;padding:18px;">${buildLongTermPlanPrintHtml(ltp, teacherProfile.displayName)}</body></html>`
              }
            />
            {ltp.isEdited && (
              <button
                type="button"
                onClick={handleResetLtp}
                className="studio-btn-secondary studio-btn-sm text-xs"
                title="Reset Long Term Plan edits back to curriculum defaults"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              </button>
            )}
          </div>
        </div>

        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-strand-programming-tint px-3.5 py-2 text-xs font-semibold text-strand-programming-deep">
            <Check className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* Expandable Universal Uploader for LTP & Whole-Year Resources */}
        {showUploader && (
          <UniversalResourceUploader
            teacherName={teacherProfile.displayName}
            defaultPlanLevel="ltp"
            defaultScope="school"
            defaultYearGroup="All KS2"
            defaultTerm="All Terms"
            defaultVisibleToPupils={false}
            heading="Upload Long Term Plan Document or Whole-Year Resource"
            subtitle="Upload a CSV (using our template), JSON, TXT/MD, PDF, DOCX, XLSX, or PPTX. Structured CSV/JSON/TXT files automatically update the whole-year grid, while all files attach and integrate across the platform."
            onApplyParsedPlan={handleApplyParsedLtp}
          />
        )}

        {/* Curriculum Intent · Implementation · Impact Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div className="rounded-xl border border-slate-200 border-t-4 border-t-[#2554D4] bg-white p-3.5 space-y-1.5">
            <div className="text-xs font-extrabold uppercase tracking-wider text-strand-systems-deep">
              Curriculum Intent
            </div>
            {isEditingOverview ? (
              <div className="space-y-2">
                <input aria-label="Academic Year Label"
                  type="text"
                  value={draftConfig.academicYearLabel}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({ ...prev, academicYearLabel: e.target.value }))
                  }
                  placeholder="Academic Year Label"
                  className="studio-input w-full px-2.5 py-1 text-xs font-bold"
                />
                <textarea
                  rows={4}
                  value={draftConfig.curriculumIntent}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({ ...prev, curriculumIntent: e.target.value }))
                  }
                  className="studio-input w-full p-2 text-xs leading-relaxed"
                />
              </div>
            ) : (
              <p className="text-xs text-slate-700 leading-relaxed">{ltp.config.curriculumIntent}</p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 border-t-4 border-t-[#0F8B6D] bg-white p-3.5 space-y-1.5">
            <div className="text-xs font-extrabold uppercase tracking-wider text-strand-programming-deep">
              Implementation (36 Teaching Weeks)
            </div>
            {isEditingOverview ? (
              <textarea
                rows={5}
                value={draftConfig.implementationSummary}
                onChange={(e) =>
                  setDraftConfig((prev) => ({ ...prev, implementationSummary: e.target.value }))
                }
                className="studio-input w-full p-2 text-xs leading-relaxed"
              />
            ) : (
              <p className="text-xs text-slate-700 leading-relaxed">
                {ltp.config.implementationSummary}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 border-t-4 border-t-[#D98A16] bg-white p-3.5 space-y-1.5">
            <div className="text-xs font-extrabold uppercase tracking-wider text-strand-data-deep">
              Impact &amp; Practical Assessment
            </div>
            {isEditingOverview ? (
              <textarea
                rows={5}
                value={draftConfig.impactSummary}
                onChange={(e) =>
                  setDraftConfig((prev) => ({ ...prev, impactSummary: e.target.value }))
                }
                className="studio-input w-full p-2 text-xs leading-relaxed"
              />
            ) : (
              <p className="text-xs text-slate-700 leading-relaxed">{ltp.config.impactSummary}</p>
            )}
          </div>
        </div>

        {/* Editable Term Focus Notes */}
        {isEditingOverview && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
            {KS2_TERMS.map((term) => (
              <label key={term} className="space-y-1 text-xs">
                <span className="font-bold text-slate-700">{term} Focus Summary</span>
                <textarea
                  rows={2}
                  value={draftConfig.termFocusNotes[term]}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({
                      ...prev,
                      termFocusNotes: { ...prev.termFocusNotes, [term]: e.target.value },
                    }))
                  }
                  className="studio-input w-full p-2 text-xs"
                />
              </label>
            ))}
          </div>
        )}

        {/* Strand Legend & Year Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['All KS2', ...KS2_YEAR_GROUPS] as const).map((yg) => (
              <button
                key={yg}
                type="button"
                onClick={() => setFilterYear(yg)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  filterYear === yg
                    ? 'border-strand-systems-deep bg-strand-systems text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-strand-systems-tint'
                }`}
              >
                {yg}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-700">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-strand-systems" />
              Systems &amp; Networks
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-strand-media" />
              Creating Media
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-strand-programming" />
              Programming
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-strand-data" />
              Data &amp; Information
            </span>
          </div>
        </div>
      </section>

      {/* Inline Unit Cell Editor Drawer */}
      {editingUnitCell && unitDraft && (
        <section className="studio-card border-2 border-strand-systems p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-strand-systems-deep">
                Editing Whole-Year Plan Cell · {editingUnitCell.unit.yearGroup} · {editingUnitCell.unit.term}
              </p>
              <h3 className="font-display text-base font-extrabold text-slate-900">
                {editingUnitCell.unit.title}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSaveUnitEdit}
                className="studio-btn-primary text-xs px-3 py-1.5"
              >
                <Save className="h-3.5 w-3.5" />
                Save Unit Cell
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingUnitCell(null);
                  setUnitDraft(null);
                }}
                className="studio-btn-secondary text-xs px-3 py-1.5"
              >
                <X className="h-3.5 w-3.5" />
                Close
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Whole-Year Unit Overview</span>
              <textarea
                rows={3}
                value={unitDraft.overview ?? ''}
                onChange={(e) => setUnitDraft((p) => (p ? { ...p, overview: e.target.value } : p))}
                className="studio-input w-full p-2 text-xs"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Key Curriculum Objectives</span>
              <textarea
                rows={3}
                value={unitDraft.keyObjectives ?? ''}
                onChange={(e) =>
                  setUnitDraft((p) => (p ? { ...p, keyObjectives: e.target.value } : p))
                }
                className="studio-input w-full p-2 text-xs"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Assessment Focus</span>
              <input aria-label="Assessment Focus"
                type="text"
                value={unitDraft.assessmentFocus ?? ''}
                onChange={(e) =>
                  setUnitDraft((p) => (p ? { ...p, assessmentFocus: e.target.value } : p))
                }
                className="studio-input w-full px-2.5 py-1.5 text-xs"
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_120px] gap-2">
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Cross-Curricular Links</span>
                <input aria-label="Cross-Curricular Links"
                  type="text"
                  value={unitDraft.crossCurricular ?? ''}
                  onChange={(e) =>
                    setUnitDraft((p) => (p ? { ...p, crossCurricular: e.target.value } : p))
                  }
                  className="studio-input w-full px-2.5 py-1.5 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Weeks</span>
                <input aria-label="number input"
                  type="number"
                  min={1}
                  max={12}
                  value={unitDraft.weeksAllocated ?? 6}
                  onChange={(e) =>
                    setUnitDraft((p) =>
                      p ? { ...p, weeksAllocated: Math.max(1, Math.min(12, Number(e.target.value) || 6)) } : p
                    )
                  }
                  className="studio-input w-full px-2.5 py-1.5 text-xs font-bold"
                />
              </label>
            </div>
          </div>
        </section>
      )}

      {/* Whole-Year Curriculum Matrix (Years 3–6 × Terms 1–3) */}
      <section className="space-y-4">
        {visibleYears.map((yg) => (
          <div key={yg} className="studio-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 items-center rounded-lg bg-strand-systems px-2.5 font-display text-xs font-extrabold text-white">
                  {yg}
                </span>
                <span className="text-xs font-bold text-slate-700">
                  6 Teach Computing Units · 36 Weekly Lessons
                </span>
              </div>
              <span className="text-xs font-semibold text-slate-500">
                Click Edit to customise cell · Jump to MTP or STP in one click
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
              {KS2_TERMS.map((term) => {
                const cells = ltp.matrix[yg][term];
                return (
                  <div key={term} className="p-3.5 space-y-3 bg-white min-w-0">
                    <div className="border-b border-slate-100 pb-2">
                      <div className="font-display text-sm font-extrabold text-strand-systems-deep">
                        {term}
                      </div>
                      <p className="text-xs text-slate-500 leading-snug mt-0.5">
                        {ltp.config.termFocusNotes[term]}
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      {cells.map((cell) => (
                        <article
                          key={cell.unit.id}
                          className="rounded-xl border border-slate-200 bg-slate-50/40 p-3 space-y-2 transition-colors hover:border-slate-300"
                          style={{ borderLeftWidth: '4px', borderLeftColor: cell.strandStyle.hex }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div
                                className="text-xs font-extrabold uppercase tracking-wider"
                                style={{ color: cell.strandStyle.deepHex }}
                              >
                                {cell.strandStyle.shortLabel} · {cell.weeksAllocated} Weeks
                              </div>
                              <h4 className="mt-0.5 font-display text-sm font-extrabold text-slate-900 leading-snug break-words">
                                {cell.unit.title}
                              </h4>
                            </div>
                            <button
                              type="button"
                              onClick={() => openUnitEditor(cell)}
                              className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-600 hover:border-strand-systems hover:text-strand-systems-deep shrink-0"
                              title="Edit unit whole-year notes"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <p className="text-xs text-slate-700 leading-relaxed line-clamp-3">
                            {cell.overview}
                          </p>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-slate-600">
                            <span>Tool: {cell.unit.softwareTool || 'Computing Lab'}</span>
                            <span>{cell.lessonsCount} lessons</span>
                            {cell.integratedResourcesCount > 0 && (
                              <span className="font-bold text-strand-programming-deep">
                                {cell.integratedResourcesCount} attached resource
                                {cell.integratedResourcesCount === 1 ? '' : 's'}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/70">
                            {onOpenUnitMtp && (
                              <button
                                type="button"
                                onClick={() => onOpenUnitMtp(yg, term, cell.unit.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-strand-systems-tint px-2.5 py-1 text-xs font-bold text-strand-systems-deep hover:bg-strand-systems-tint"
                              >
                                <Layers className="h-3 w-3" />
                                Open MTP
                              </button>
                            )}
                            {onOpenUnitStp && (
                              <button
                                type="button"
                                onClick={() => onOpenUnitStp(yg, term, cell.unit.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-strand-programming hover:text-strand-programming-deep"
                              >
                                Weekly STPs
                                <ArrowRight className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      {/* Integrated Whole-Year & LTP Uploaded Documents */}
      <section className="studio-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
          <div>
            <h3 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-strand-programming" />
              Uploaded Plans &amp; Whole-Year Integrated Resources ({ltp.allIntegratedResources.length})
            </h3>
            <p className="text-xs text-slate-600">
              All uploaded Long Term Plans, schemes of work, and curriculum resources automatically flow into matching MTPs, STPs, Projector Mode, and Pupil Portal.
            </p>
          </div>
        </div>

        {ltp.allIntegratedResources.length === 0 ? (
          <p className="text-xs text-slate-500">
            No uploaded plan files or extra resources yet. Click <strong>Upload LTP / Resource</strong> above to attach any document, spreadsheet, presentation, video, audio, or project file.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {ltp.allIntegratedResources.map((item) => {
              const Icon = getResourceCategoryIcon(item.category);
              const unit = item.unitId ? db.units.find((u) => u.id === item.unitId) : null;
              const safeHref = toSafeResourceHref(item.url);
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white p-3 flex items-start justify-between gap-2.5 text-xs"
                >
                  <div className="min-w-0 space-y-1">
                    {safeHref ? (
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-display text-sm font-extrabold text-strand-systems-deep hover:underline inline-flex items-center gap-1.5 break-words"
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0 text-strand-programming" />
                        <span className="truncate">{item.title}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ) : (
                      <span className="font-display text-sm font-extrabold text-slate-600 inline-flex items-center gap-1.5 break-words">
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
                      <span className="text-slate-500">
                        {unit
                          ? `${unit.yearGroup} · ${unit.title}`
                          : `${item.yearGroup ?? 'All KS2'}${item.term && item.term !== 'All Terms' ? ` · ${item.term}` : ''}`}
                      </span>
                      {item.uploadedFileName && (
                        <span className="inline-flex items-center gap-0.5 text-strand-programming-deep">
                          <Paperclip className="h-2.5 w-2.5" />
                          {formatResourceBytes(item.uploadedSizeBytes)}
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
                      title={
                        item.visibleToPupils
                          ? 'Visible to pupils (click to make staff-only)'
                          : 'Staff only (click to share with pupils)'
                      }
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
