import {
  Check,
  Edit3,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Printer,
  RotateCcw,
  Save,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { resolveLessonMediaBundle } from '../../data/lessonMediaCatalog';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  AcademicCalendarWeek,
  Lesson,
  ShortTermPlanData,
  TermId,
  Unit,
} from '../../types/afl';
import {
  buildHouseStyleFooterHtml,
  buildHouseStyleHeaderHtml,
  buildHouseStylePrintCss,
  buildHouseStyleWatermarkHtml,
} from '../../utils/ipProtection';
import type { ParsedPlanImportResult } from '../../utils/planningEngine';
import { printHtmlDocument } from '../../utils/printHelper';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { toSafeResourceHref } from '../../utils/urlSafety';
import {
  buildShortTermPlanPageHtml,
  buildTermShortTermPlansPackHtml,
  type GeneratedShortTermPlan,
  generateShortTermPlan,
} from '../../utils/shortTermPlanGenerator';
import { buildTwoMinuteTeacherBrief } from '../../utils/pedagogyUpgradesEngine';
import { PrismExpandable } from '../shared/PrismExpandable';
import { SafeLessonMediaStrip } from '../shared/SafeLessonMediaStrip';
import { SaveToDriveButton } from '../shared/SaveToDriveButton';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';
import { UniversalResourceUploader } from './UniversalResourceUploader';

export type ResourceQuickActionType =
  | 'slides'
  | 'visual-board'
  | 'study-card'
  | 'exit-tickets'
  | 'help-packs'
  | 'activity'
  | 'scratch-atlas'
  | 'tool-atlas'
  | 'external';

interface ShortTermPlanningSheetProps {
  lesson: Lesson;
  unit: Unit;
  week?: AcademicCalendarWeek | null;
  weekNumberFallback?: number;
  allTermPlansForPrint?: GeneratedShortTermPlan[];
  termPackLabel?: string;
  onLaunchResource?: (actionType: ResourceQuickActionType, url?: string) => void;
}

const OFFICIAL_TEMPLATE_PDF_URL = '/assets/aistudio/Planning_Template_copy_684f92a8.pdf';

export function ShortTermPlanningSheet({
  lesson,
  unit,
  week,
  weekNumberFallback,
  allTermPlansForPrint,
  termPackLabel,
  onLaunchResource,
}: ShortTermPlanningSheetProps) {
  const db = useAfLDatabase();
  const teacherProfile = useMemo(
    () => sanitiseTeacherProfile(db.settings.teacherProfile),
    [db.settings.teacherProfile]
  );

  const override = db.settings.schedule.shortTermPlans?.[lesson.id] ?? null;

  const generated = useMemo(
    () =>
      generateShortTermPlan({
        lesson,
        unit,
        week,
        weekNumberFallback,
        override,
        db,
      }),
    [lesson, unit, week, weekNumberFallback, override, db]
  );

  const [isEditing, setIsEditing] = useState(false);
  const [showUploader, setShowUploader] = useState(false);
  const [showLessonVideo, setShowLessonVideo] = useState(false);
  const [draft, setDraft] = useState<ShortTermPlanData>(generated.data);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const mediaBundle = useMemo(
    () => resolveLessonMediaBundle(unit, lesson, db),
    [unit, lesson, db]
  );

  useEffect(() => {
    setDraft(generated.data);
    setIsEditing(false);
    setShowLessonVideo(false);
  }, [lesson.id, generated.data]);

  const handleFieldChange = (field: keyof ShortTermPlanData, value: string) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = () => {
    dataService.saveShortTermPlanOverride(lesson.id, draft);
    setIsEditing(false);
    setSavedNotice('Short Term Plan saved and synced.');
    window.setTimeout(() => setSavedNotice(null), 2600);
  };

  const handleReset = () => {
    dataService.resetShortTermPlanOverride(lesson.id);
    setIsEditing(false);
    setSavedNotice('Restored automatically generated plan from lesson resources.');
    window.setTimeout(() => setSavedNotice(null), 2600);
  };

  const handleApplyParsedStp = (parsed: ParsedPlanImportResult) => {
    if (!parsed.stpPatch) return;
    dataService.saveShortTermPlanOverride(lesson.id, parsed.stpPatch);
    setSavedNotice(parsed.summary);
    window.setTimeout(() => setSavedNotice(null), 3200);
  };

  const handlePrintWeek = () => {
    const html = buildShortTermPlanPageHtml(
      { ...generated, data: isEditing ? draft : generated.data },
      teacherProfile.displayName
    ).replace('page-break-after: always; break-after: page;', '');
    printHtmlDocument({
      title: `NIS West Bay Short Term Plan — ${unit.yearGroup} ${unit.term} ${generated.weekLabel}`,
      bodyHtml: html,
      landscape: true,
    });
  };

  const handlePrintFullTermPack = () => {
    if (!allTermPlansForPrint || allTermPlansForPrint.length === 0) return;
    const html = buildTermShortTermPlansPackHtml(
      allTermPlansForPrint,
      teacherProfile.displayName
    );
    printHtmlDocument({
      title: termPackLabel || `NIS West Bay Short Term Plans — ${unit.yearGroup} ${unit.term}`,
      bodyHtml: html,
      landscape: true,
    });
  };

  const activeData = isEditing ? draft : generated.data;

  const mainColumns: Array<{
    key: keyof ShortTermPlanData;
    heading: string;
    widthClass: string;
  }> = [
    { key: 'starterActivity', heading: 'Starter Activity', widthClass: 'min-w-[180px]' },
    { key: 'learningObjectiveWalt', heading: 'Learning Objective (WALT)', widthClass: 'min-w-[170px]' },
    { key: 'successCriteriaWilf', heading: 'Success criteria (WILF)', widthClass: 'min-w-[190px]' },
    {
      key: 'mainActivity',
      heading: 'Main Activity: Teaching Strategies, Whole Class Teaching,',
      widthClass: 'min-w-[270px]',
    },
    { key: 'differentiation', heading: 'Differentiation', widthClass: 'min-w-[230px]' },
    { key: 'plenary', heading: 'Plenary', widthClass: 'min-w-[190px]' },
    { key: 'criticalThinking', heading: 'Critical thinking', widthClass: 'min-w-[185px]' },
    {
      key: 'professionalDevelopmentEvidence',
      heading: 'Professional development evidence',
      widthClass: 'min-w-[195px]',
    },
  ];

  const teacherBrief = useMemo(
    () => buildTwoMinuteTeacherBrief(unit, lesson),
    [unit, lesson]
  );

  return (
    <div className="space-y-4">
      {/* Collapsed 2-Minute Non-Specialist / Cover Teacher Prep Brief (screen only) */}
      <div className="no-print">
        <PrismExpandable
          title="2-Min Teacher Prep Brief (Misconceptions, Exemplar & Unplugged Fallback)"
          accent="emerald"
          defaultOpen={false}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-1">
              <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-amber-900">
                Key Misconception to Watch For
              </p>
              <p className="text-slate-800 leading-relaxed">{teacherBrief.misconception}</p>
              <p className="text-emerald-900 font-semibold">Quick fix: {teacherBrief.quickFix}</p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-1">
              <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-programming-deep">
                What Good Looks Like (Exemplar)
              </p>
              <p className="text-slate-800 leading-relaxed">{teacherBrief.exemplarGoodLooksLike}</p>
            </div>
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 space-y-1">
              <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems-deep">
                Key Vocabulary ({teacherBrief.keyVocab.length})
              </p>
              <ul className="space-y-1 text-slate-800">
                {teacherBrief.keyVocab.map((v) => (
                  <li key={v.term}>
                    <strong>{v.term}:</strong> {v.meaning}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
              <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Zero-Tech / Unplugged Fallback
              </p>
              <p className="text-slate-800 leading-relaxed">{teacherBrief.unpluggedFallback}</p>
            </div>
          </div>
        </PrismExpandable>
      </div>

      {/* Visual Teaching Aids & Video Reference Strip (Printable thumbnails + screen-only actions) */}
      <div className="hs-keep-together rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-center">
          <div className="sm:col-span-3 overflow-hidden rounded-xl border border-slate-200 bg-canvas">
            <img
              src={mediaBundle.heroImage}
              alt={mediaBundle.heroAlt}
              loading="lazy"
              decoding="async"
              className="aspect-video w-full object-cover"
            />
          </div>
          {mediaBundle.blueprintSvg && (
            <div className="sm:col-span-3 overflow-hidden rounded-xl border border-slate-200 bg-white p-1">
              <img
                src={mediaBundle.blueprintSvg}
                alt={`${unit.title} concept blueprint diagram`}
                loading="lazy"
                decoding="async"
                className="aspect-video w-full object-contain"
              />
            </div>
          )}
          <div className={`${mediaBundle.blueprintSvg ? 'sm:col-span-6' : 'sm:col-span-9'} space-y-1.5 text-xs`}>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems-deep">
              <ImageIcon className="h-3.5 w-3.5 shrink-0" />
              <span>Visual Teaching Aids ({mediaBundle.pictures.length} pictures · {mediaBundle.attachedVideos.length + 1} video{mediaBundle.attachedVideos.length > 0 ? 's' : ''})</span>
            </div>
            <p className="text-slate-700 leading-relaxed">{mediaBundle.captionEn}</p>
            <div className="flex flex-wrap items-center gap-2 pt-1 no-print">
              <button
                type="button"
                onClick={() => setShowLessonVideo((v) => !v)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-strand-programming px-3 py-1.5 text-xs font-extrabold text-white hover:bg-strand-programming-deep"
              >
                <Film className="h-3.5 w-3.5" />
                <span>{showLessonVideo ? 'Hide Lesson Video' : 'Watch 1-Min Video'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowUploader((v) => !v)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-strand-systems/40 bg-strand-systems-tint/60 px-3 py-1.5 text-xs font-bold text-strand-systems-deep hover:bg-strand-systems-tint"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Attach Video / Picture</span>
              </button>
            </div>
          </div>
        </div>

        {showLessonVideo && (
          <div className="no-print">
            <SafeLessonMediaStrip
              unit={unit}
              lesson={lesson}
              mode="compact"
              defaultTab="video"
              onAddMediaClick={() => setShowUploader(true)}
            />
          </div>
        )}
      </div>

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 no-print">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600">
          <span className="font-bold text-slate-900">
            Official NIS West Bay Short Term Planning Template
          </span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span>
            {unit.yearGroup} · {unit.term} · {generated.weekLabel}
          </span>
          {generated.isEdited && (
            <>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="font-semibold text-strand-systems-deep">Teacher Edited</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isEditing ? (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="studio-btn-secondary text-xs px-3 py-1.5"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit Plan
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleSave}
                className="studio-btn-primary text-xs px-3 py-1.5"
              >
                <Save className="h-3.5 w-3.5" />
                Save Changes
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraft(generated.data);
                  setIsEditing(false);
                }}
                className="studio-btn-secondary text-xs px-3 py-1.5"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
            </>
          )}

          {generated.isEdited && !isEditing && (
            <button
              type="button"
              onClick={handleReset}
              className="studio-btn-secondary text-xs px-3 py-1.5"
              title="Restore auto-populated plan from lesson resources"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset to Generated
            </button>
          )}

          <button
            type="button"
            onClick={handlePrintWeek}
            className="studio-btn-primary studio-btn-sm text-xs"
          >
            <Printer className="h-3.5 w-3.5 shrink-0" />
            <span>Print Week (Landscape)</span>
          </button>

          <SaveToDriveButton
            compact
            label="Save STP to Drive"
            category="lesson-plan"
            savedBy={teacherProfile.displayName}
            fileName={`NIS_STP_${unit.yearGroup.replace(/\s+/g, '')}_${unit.term.replace(/\s+/g, '')}_${generated.weekLabel.replace(/[^A-Za-z0-9_-]+/g, '_')}.html`}
            getContent={() => {
              const title = `${unit.yearGroup} ${unit.term} ${generated.weekLabel} — Short Term Plan`;
              const header = buildHouseStyleHeaderHtml({
                documentType: 'Short Term Plan (STP)',
                title,
                subtitle: `${unit.title} · Lesson ${lesson.lessonNumber}: ${lesson.title}`,
                metaRight: [teacherProfile.displayName, `${unit.yearGroup} · ${unit.term}`],
              });
              const body = buildShortTermPlanPageHtml(
                { ...generated, data: isEditing ? draft : generated.data },
                teacherProfile.displayName
              );
              return `<!DOCTYPE html><html lang="en" style="color-scheme:only light;background:#ffffff;color:#0f172a;"><head><meta charset="utf-8"><meta name="color-scheme" content="only light" /><title>${title}</title><style>${buildHouseStylePrintCss({ landscape: true })}</style></head><body style="background:#ffffff;color:#0f172a;font-family:'Plus Jakarta Sans',Arial,sans-serif;padding:18px;">${buildHouseStyleWatermarkHtml()}<div style="position:relative;z-index:1;">${header}${body}${buildHouseStyleFooterHtml()}</div></body></html>`;
            }}
          />

          {allTermPlansForPrint && allTermPlansForPrint.length > 0 && (
            <button
              type="button"
              onClick={handlePrintFullTermPack}
              className="studio-btn-accent studio-btn-sm text-xs"
            >
              <Layers className="h-3.5 w-3.5 shrink-0" />
              <span>Print All {allTermPlansForPrint.length} Weeks ({unit.term})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowUploader((v) => !v)}
            className="studio-btn-secondary text-xs px-3 py-1.5"
          >
            <Upload className="h-3.5 w-3.5" />
            {showUploader ? 'Hide Uploader' : 'Upload STP / Resource'}
          </button>

          <a
            href={OFFICIAL_TEMPLATE_PDF_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="studio-btn-secondary text-xs px-3 py-1.5"
          >
            <FileText className="h-3.5 w-3.5" />
            Blank PDF
            <ExternalLink className="h-3 w-3 opacity-70" />
          </a>
        </div>
      </div>

      {showUploader && (
        <div className="no-print">
          <UniversalResourceUploader
            teacherName={teacherProfile.displayName}
            defaultPlanLevel="stp"
            defaultScope="lesson"
            defaultYearGroup={unit.yearGroup}
            defaultTerm={unit.term as TermId}
            defaultUnitId={unit.id}
            defaultLessonId={lesson.id}
            defaultVisibleToPupils={false}
            compact
            heading={`Upload Short Term Plan or Lesson Resource (Lesson ${lesson.lessonNumber}: ${lesson.title})`}
            subtitle="Attach slides, worksheets, videos, Scratch/micro:bit files, or import a CSV/JSON/TXT lesson plan directly into this STP."
            onApplyParsedPlan={handleApplyParsedStp}
          />
        </div>
      )}

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 no-print">
          <Check className="h-4 w-4 text-emerald-700" />
          <span>{savedNotice}</span>
        </div>
      )}

      {generated.specialEvent && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-950 no-print">
          <span>
            <strong>Calendar Note ({generated.weekLabel}):</strong> {generated.specialEvent}
            {generated.pacingGuidance ? ` — ${generated.pacingGuidance}` : ''}
          </span>
        </div>
      )}

      {/* Official NIS West Bay Document Surface */}
      <div className="studio-card lesson-frame-cobalt overflow-hidden p-4 sm:p-6">
        {/* Official Dual-Crest Header — Mobile Stacked Bar */}
        <div className="border-b-2 border-slate-300 pb-4">
          <div className="flex items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-200/80 sm:hidden">
            <img
              src={SCHOOL_INFO.schoolCrestUrl}
              alt="Newton International School West Bay Crest"
              loading="lazy"
              decoding="async"
              className="h-12 w-12 shrink-0 object-contain"
            />
            <span className="glass-chip rounded-full px-2.5 py-1 font-mono text-xs font-bold uppercase tracking-wider text-strand-systems-deep">
              Official STP
            </span>
            <img
              src={SCHOOL_INFO.logoUrl}
              alt="MyComputing Logic Prism Emblem"
              loading="lazy"
              decoding="async"
              className="h-12 w-12 shrink-0 object-contain"
            />
          </div>

          {/* Mobile Title Stack */}
          <div className="text-center px-1 min-w-0 sm:hidden">
            <h2 className="font-display text-sm font-extrabold tracking-wide text-slate-900 uppercase break-words">
              NEWTON INTERNATIONAL SCHOOL WEST BAY
            </h2>
            <p className="text-xs font-medium text-slate-500 break-words [overflow-wrap:anywhere]">
              www.newtoninternationalschool.edu.qa
            </p>
            <p className="mt-0.5 text-xs italic text-slate-700">
              “An international community of learners striving for excellence and celebrating success”
            </p>
            <p className="mt-1.5 font-display text-base font-extrabold text-strand-systems-deep">
              Short Term Planning
            </p>
          </div>

          {/* Tablet & Desktop Official 3-Column Crest Header */}
          <div className="hidden sm:grid sm:grid-cols-[84px_minmax(0,1fr)_84px] items-center gap-3">
            <div className="flex items-center justify-center border-r border-slate-300 pr-2">
              <img
                src={SCHOOL_INFO.schoolCrestUrl}
                alt="Newton International School West Bay Crest"
                loading="lazy"
                decoding="async"
                className="h-16 w-16 shrink-0 object-contain"
              />
            </div>
            <div className="min-w-0 text-center px-1">
              <h2 className="font-display text-base lg:text-lg font-extrabold tracking-wide text-slate-900 uppercase break-words">
                NEWTON INTERNATIONAL SCHOOL WEST BAY
              </h2>
              <p className="text-xs font-medium text-slate-500 break-words [overflow-wrap:anywhere]">
                www.newtoninternationalschool.edu.qa
              </p>
              <p className="mt-0.5 text-xs italic text-slate-700">
                “An international community of learners striving for excellence and celebrating success”
              </p>
              <p className="mt-1.5 font-display text-lg font-extrabold text-strand-systems-deep">
                Short Term Planning
              </p>
            </div>
            <div className="flex items-center justify-center border-l border-slate-300 pl-2">
              <img
                src={SCHOOL_INFO.logoUrl}
                alt="MyComputing Logic Prism Emblem"
                loading="lazy"
                decoding="async"
                className="h-16 w-16 shrink-0 object-contain"
              />
            </div>
          </div>
        </div>

        {/* Meta Header Grid (2 Official Rows) */}
        <div className="mt-4 overflow-hidden rounded-lg border border-slate-400 text-xs">
          {/* Row 1 */}
          <div className="grid grid-cols-1 sm:grid-cols-4 border-b border-slate-400">
            <div className="border-b sm:border-b-0 sm:border-r border-slate-400 bg-slate-50 px-3 py-2 font-bold text-slate-900">
              Newton International School West Bay
            </div>
            <div className="border-b sm:border-b-0 sm:border-r border-slate-400 px-3 py-2">
              <span className="font-bold text-slate-700">Subject: </span>
              {isEditing ? (
                <input aria-label="Subject:"
                  type="text"
                  value={draft.subject}
                  onChange={(e) => handleFieldChange('subject', e.target.value)}
                  className="mt-1 w-full rounded border border-blue-300 bg-white px-2 py-1 text-xs text-slate-900"
                />
              ) : (
                <span className="text-slate-900">{activeData.subject}</span>
              )}
            </div>
            <div className="border-b sm:border-b-0 sm:border-r border-slate-400 px-3 py-2">
              <span className="font-bold text-slate-700">Year: </span>
              <span className="font-semibold text-slate-900">{unit.yearGroup}</span>
            </div>
            <div className="px-3 py-2">
              <span className="font-bold text-slate-700">Week: </span>
              <span className="font-semibold text-slate-900">
                {unit.term} · {generated.weekLabel}
              </span>
            </div>
          </div>

          {/* Row 2: Topic + 4 Official Values */}
          <div className="p-3 space-y-2.5 bg-white">
            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5">
              <span className="font-bold text-slate-700 shrink-0">Topic:</span>
              {isEditing ? (
                <input aria-label="Topic"
                  type="text"
                  value={draft.topic}
                  onChange={(e) => handleFieldChange('topic', e.target.value)}
                  className="w-full rounded border border-blue-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900"
                />
              ) : (
                <span className="font-semibold text-slate-900">{activeData.topic}</span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1 border-t border-slate-200">
              <div>
                <span className="font-bold text-slate-700">Newton Value: </span>
                {isEditing ? (
                  <input aria-label="Newton Value:"
                    type="text"
                    value={draft.newtonValue}
                    onChange={(e) => handleFieldChange('newtonValue', e.target.value)}
                    className="mt-1 w-full rounded border border-blue-300 bg-white px-2 py-1 text-xs text-slate-900"
                  />
                ) : (
                  <span className="text-slate-900">{activeData.newtonValue}</span>
                )}
              </div>
              <div>
                <span className="font-bold text-slate-700">British Value: </span>
                {isEditing ? (
                  <input aria-label="British Value:"
                    type="text"
                    value={draft.britishValue}
                    onChange={(e) => handleFieldChange('britishValue', e.target.value)}
                    className="mt-1 w-full rounded border border-blue-300 bg-white px-2 py-1 text-xs text-slate-900"
                  />
                ) : (
                  <span className="text-slate-900">{activeData.britishValue}</span>
                )}
              </div>
              <div>
                <span className="font-bold text-slate-700">Qatar Identity and Values: </span>
                {isEditing ? (
                  <input aria-label="Qatar Identity and Values:"
                    type="text"
                    value={draft.qatarIdentityValue}
                    onChange={(e) => handleFieldChange('qatarIdentityValue', e.target.value)}
                    className="mt-1 w-full rounded border border-blue-300 bg-white px-2 py-1 text-xs text-slate-900"
                  />
                ) : (
                  <span className="text-slate-900">{activeData.qatarIdentityValue}</span>
                )}
              </div>
              <div>
                <span className="font-bold text-slate-700">Character Education focus: </span>
                {isEditing ? (
                  <input aria-label="Character Education focus:"
                    type="text"
                    value={draft.characterEducationFocus}
                    onChange={(e) => handleFieldChange('characterEducationFocus', e.target.value)}
                    className="mt-1 w-full rounded border border-blue-300 bg-white px-2 py-1 text-xs text-slate-900"
                  />
                ) : (
                  <span className="text-slate-900">{activeData.characterEducationFocus}</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Main 8-Column Landscape Planning Table */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs text-slate-500 no-print">
            <span>
              8-Column Official Planning Grid — scroll horizontally on smaller screens or print A4 Landscape
            </span>
            <span className="font-semibold text-strand-systems-deep">
              {teacherProfile.displayName} · {unit.softwareTool || 'Computing Lab'}
            </span>
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-400">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-200/90 text-slate-900">
                  {mainColumns.map((col) => (
                    <th
                      key={col.key}
                      className={`border-b border-r last:border-r-0 border-slate-400 px-3 py-2.5 font-bold align-top ${col.widthClass}`}
                    >
                      {col.heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="bg-white">
                  {mainColumns.map((col) => (
                    <td
                      key={col.key}
                      className={`border-r last:border-r-0 border-slate-400 px-3 py-3 align-top leading-relaxed text-slate-800 ${col.widthClass}`}
                    >
                      {isEditing ? (
                        <textarea
                          rows={10}
                          value={draft[col.key]}
                          onChange={(e) => handleFieldChange(col.key, e.target.value)}
                          className="w-full rounded-md border border-blue-300 bg-strand-systems-tint/30 p-2 text-xs leading-relaxed text-slate-900 focus:border-strand-systems-deep focus:bg-white focus:outline-none"
                        />
                      ) : (
                        <div className="whitespace-pre-line">{activeData[col.key]}</div>
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Bottom 3-Row Official Table (Key Vocabulary, Resources, Evaluation/Assessment Notes) */}
        <div className="mt-4 overflow-hidden rounded-lg border border-slate-400 text-xs">
          {/* Key Vocabulary */}
          <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] border-b border-slate-400">
            <div className="border-b md:border-b-0 md:border-r border-slate-400 bg-slate-100 px-3 py-2.5 font-bold text-slate-900">
              Key Vocabulary:
            </div>
            <div className="px-3 py-2.5 text-slate-800 leading-relaxed">
              {isEditing ? (
                <textarea
                  rows={3}
                  value={draft.keyVocabulary}
                  onChange={(e) => handleFieldChange('keyVocabulary', e.target.value)}
                  className="w-full rounded-md border border-blue-300 bg-strand-systems-tint/30 p-2 text-xs text-slate-900 focus:bg-white focus:outline-none"
                />
              ) : (
                <div className="whitespace-pre-line">{activeData.keyVocabulary}</div>
              )}
            </div>
          </div>

          {/* Resources (with direct launchers!) */}
          <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] border-b border-slate-400">
            <div className="border-b md:border-b-0 md:border-r border-slate-400 bg-slate-100 px-3 py-2.5 font-bold text-slate-900">
              Resources:
            </div>
            <div className="px-3 py-2.5 text-slate-800 leading-relaxed space-y-3">
              {isEditing ? (
                <textarea
                  rows={5}
                  value={draft.resources}
                  onChange={(e) => handleFieldChange('resources', e.target.value)}
                  className="w-full rounded-md border border-blue-300 bg-strand-systems-tint/30 p-2 text-xs text-slate-900 focus:bg-white focus:outline-none"
                />
              ) : (
                <div className="whitespace-pre-line">{activeData.resources}</div>
              )}

              {onLaunchResource && generated.resourceInventory.length > 0 && (
                <div className="border-t border-slate-200 pt-2.5 no-print">
                  <p className="mb-1.5 text-xs font-bold text-strand-systems-deep flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-strand-systems-deep" />
                    Launch This Week’s Generated Resources Directly:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {generated.resourceInventory.map((res) => {
                      const safeHref = res.actionType === 'external' ? toSafeResourceHref(res.url) : null;
                      return res.actionType === 'external' && safeHref ? (
                        <a
                          key={res.id}
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-strand-systems-tint px-2.5 py-1 text-xs font-semibold text-strand-systems-deep hover:bg-strand-systems-tint transition-colors"
                        >
                          <span>{res.label}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <button
                          key={res.id}
                          type="button"
                          onClick={() => onLaunchResource(res.actionType, res.url)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:border-blue-500 hover:bg-strand-systems-tint hover:text-strand-systems-deep transition-colors"
                        >
                          <span>{res.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Evaluation / Assessment Notes */}
          <div className="grid grid-cols-1 md:grid-cols-[200px_1fr]">
            <div className="border-b md:border-b-0 md:border-r border-slate-400 bg-slate-100 px-3 py-2.5 font-bold text-slate-900">
              Evaluation/Assessment Notes:
            </div>
            <div className="px-3 py-2.5 text-slate-800 leading-relaxed">
              {isEditing ? (
                <textarea
                  rows={4}
                  value={draft.evaluationNotes}
                  onChange={(e) => handleFieldChange('evaluationNotes', e.target.value)}
                  className="w-full rounded-md border border-blue-300 bg-strand-systems-tint/30 p-2 text-xs text-slate-900 focus:bg-white focus:outline-none"
                />
              ) : (
                <div className="whitespace-pre-line">{activeData.evaluationNotes}</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
