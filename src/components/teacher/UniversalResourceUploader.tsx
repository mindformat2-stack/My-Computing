import {
  Check,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Film,
  Image as ImageIcon,
  Link2,
  Music,
  Paperclip,
  Plus,
  Presentation,
  Sparkles,
  Upload,
} from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import {
  inferResourceCategoryFromFileName,
  uploadTeacherResourceFileToDrive,
  validateUploadFile,
} from '../../services/googleDriveService';
import type {
  PlanLevel,
  SchoolExtraResourceLink,
  TermId,
  YearGroup,
} from '../../types/afl';
import {
  type ParsedPlanImportResult,
  parseUploadedPlanFile,
} from '../../utils/planningEngine';
import { PrismSelect } from '../shared/PrismSelect';

export interface UniversalResourceUploaderProps {
  teacherName: string;
  defaultPlanLevel?: PlanLevel;
  defaultScope?: SchoolExtraResourceLink['scope'];
  defaultYearGroup?: YearGroup | 'All KS2';
  defaultTerm?: TermId | 'All Terms';
  defaultUnitId?: string;
  defaultLessonId?: string;
  defaultVisibleToPupils?: boolean;
  heading?: string;
  subtitle?: string;
  compact?: boolean;
  onUploaded?: (
    resource: SchoolExtraResourceLink,
    parsedPlan?: ParsedPlanImportResult
  ) => void;
  onApplyParsedPlan?: (parsed: ParsedPlanImportResult) => void;
}

export function formatResourceBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getResourceCategoryIcon(
  category: SchoolExtraResourceLink['category']
) {
  switch (category) {
    case 'slides':
      return Presentation;
    case 'worksheet':
      return FileSpreadsheet;
    case 'video':
      return Film;
    case 'audio':
      return Music;
    case 'image':
      return ImageIcon;
    case 'code':
      return FileCode2;
    case 'document':
    case 'plan':
      return FileText;
    default:
      return Link2;
  }
}

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function UniversalResourceUploader({
  teacherName,
  defaultPlanLevel = 'resource',
  defaultScope = 'school',
  defaultYearGroup = 'All KS2',
  defaultTerm = 'All Terms',
  defaultUnitId,
  defaultLessonId,
  defaultVisibleToPupils,
  heading = 'Upload Any Resource or Plan File',
  subtitle = 'Upload documents, slides, spreadsheets, PDFs, images, audio, video, Scratch/micro:bit files (up to 15 MB) or add web links. Every upload integrates across plans, Projector Mode, Resources Library, and Pupil Portal.',
  compact = false,
  onUploaded,
  onApplyParsedPlan,
}: UniversalResourceUploaderProps) {
  const db = useAfLDatabase();
  const activeUnits = useMemo(() => db.units.filter((u) => !u.isArchived), [db.units]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<'file' | 'link'>('file');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [planLevel, setPlanLevel] = useState<PlanLevel>(defaultPlanLevel);
  const [category, setCategory] = useState<SchoolExtraResourceLink['category']>(
    defaultPlanLevel === 'resource' ? 'document' : 'plan'
  );
  const [scope, setScope] = useState<SchoolExtraResourceLink['scope']>(defaultScope);
  const [yearGroup, setYearGroup] = useState<YearGroup | 'All KS2'>(defaultYearGroup);
  const [term, setTerm] = useState<TermId | 'All Terms'>(defaultTerm);
  const [unitId, setUnitId] = useState<string>(defaultUnitId ?? activeUnits[0]?.id ?? '');
  const [lessonId, setLessonId] = useState<string>(defaultLessonId ?? '');
  const [note, setNote] = useState('');
  const [visibleToPupils, setVisibleToPupils] = useState<boolean>(
    defaultVisibleToPupils ?? defaultPlanLevel === 'resource'
  );
  const [integrateIntoPlans, setIntegrateIntoPlans] = useState(true);
  const [autoApplyParsed, setAutoApplyParsed] = useState(Boolean(onApplyParsedPlan));
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingParsed, setPendingParsed] = useState<ParsedPlanImportResult | null>(null);

  useEffect(() => {
    if (defaultUnitId) setUnitId(defaultUnitId);
  }, [defaultUnitId]);

  useEffect(() => {
    if (defaultLessonId) setLessonId(defaultLessonId);
  }, [defaultLessonId]);

  useEffect(() => {
    if (defaultYearGroup) setYearGroup(defaultYearGroup);
  }, [defaultYearGroup]);

  useEffect(() => {
    if (defaultTerm) setTerm(defaultTerm);
  }, [defaultTerm]);

  const lessonsForSelectedUnit = useMemo(
    () =>
      db.lessons
        .filter((l) => l.unitId === unitId)
        .sort((a, b) => a.lessonNumber - b.lessonNumber),
    [db.lessons, unitId]
  );

  useEffect(() => {
    if (scope === 'lesson' && lessonsForSelectedUnit.length > 0) {
      if (!lessonsForSelectedUnit.some((l) => l.id === lessonId)) {
        setLessonId(lessonsForSelectedUnit[0].id);
      }
    }
  }, [scope, lessonsForSelectedUnit, lessonId]);

  const handleFilePicked = (file: File | null) => {
    setSelectedFile(file);
    setError(null);
    setPendingParsed(null);
    if (file) {
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, ''));
      }
      setCategory(inferResourceCategoryFromFileName(file.name, planLevel));
    }
  };

  const resetInputs = () => {
    setTitle('');
    setUrl('');
    setSelectedFile(null);
    setNote('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setPendingParsed(null);

    const chosenUnit = activeUnits.find((u) => u.id === unitId);
    const resolvedYear: YearGroup | 'All KS2' =
      scope === 'unit' || scope === 'lesson'
        ? chosenUnit?.yearGroup ?? yearGroup
        : yearGroup;
    const resolvedTerm: TermId | 'All Terms' =
      scope === 'unit' || scope === 'lesson'
        ? ((chosenUnit?.term as TermId | undefined) ?? term)
        : scope === 'term'
          ? term
          : 'All Terms';

    if (mode === 'link') {
      if (!title.trim() || !url.trim()) {
        setError('Please enter both a resource title and a valid web address.');
        return;
      }
      if (!isValidHttpUrl(url)) {
        setError('Web link must start with https:// or http://.');
        return;
      }

      const payload: SchoolExtraResourceLink = {
        id: `xres_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: title.trim(),
        url: url.trim(),
        category,
        planLevel,
        scope,
        yearGroup: resolvedYear,
        term: resolvedTerm,
        unitId: scope === 'unit' || scope === 'lesson' ? unitId || undefined : undefined,
        lessonId: scope === 'lesson' ? lessonId || undefined : undefined,
        note: note.trim() || undefined,
        storageBackend: 'link',
        integrateIntoPlans,
        visibleToPupils,
        createdBy: teacherName,
        createdAt: new Date().toISOString(),
      };
      dataService.addSchoolExtraResourceLink(payload);
      setNotice(`Added "${payload.title}" and integrated it across matching views.`);
      resetInputs();
      onUploaded?.(payload);
      return;
    }

    if (!selectedFile) {
      setError('Please choose a file to upload.');
      return;
    }

    const validation = validateUploadFile(selectedFile, 'teacher');
    if (!validation.valid) {
      setError(validation.error || 'This file cannot be uploaded.');
      return;
    }

    setUploading(true);
    try {
      const uploadRes = await uploadTeacherResourceFileToDrive({
        file: selectedFile,
        savedBy: teacherName,
        planLevel,
        visibleToPupils,
      });

      if (!uploadRes.ok || !uploadRes.webViewLink) {
        setError(uploadRes.error || 'Upload failed. Please try again.');
        return;
      }

      const finalTitle = title.trim() || selectedFile.name.replace(/\.[^.]+$/, '');
      const payload: SchoolExtraResourceLink = {
        id: `xres_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: finalTitle,
        url: uploadRes.webViewLink,
        category,
        planLevel,
        scope,
        yearGroup: resolvedYear,
        term: resolvedTerm,
        unitId: scope === 'unit' || scope === 'lesson' ? unitId || undefined : undefined,
        lessonId: scope === 'lesson' ? lessonId || undefined : undefined,
        note: note.trim() || undefined,
        uploadedFileName: uploadRes.fileName,
        uploadedMimeType: uploadRes.mimeType,
        uploadedSizeBytes: uploadRes.sizeBytes,
        storageBackend: uploadRes.storageBackend ?? 'server',
        driveFileId: uploadRes.driveFileId,
        serverFileId: uploadRes.serverFileId,
        extractedSummary: uploadRes.extractedSummary,
        integrateIntoPlans,
        visibleToPupils,
        createdBy: teacherName,
        createdAt: new Date().toISOString(),
      };

      dataService.addSchoolExtraResourceLink(payload);

      let parsedPlan: ParsedPlanImportResult | undefined;
      if (planLevel === 'ltp' || planLevel === 'mtp' || planLevel === 'stp') {
        parsedPlan = parseUploadedPlanFile(
          uploadRes.fileName,
          uploadRes.rawTextContent,
          planLevel,
          db
        );
        if (parsedPlan.matchedFieldsCount > 0 && onApplyParsedPlan) {
          if (autoApplyParsed) {
            onApplyParsedPlan(parsedPlan);
            setNotice(
              `Uploaded "${uploadRes.fileName}" (${uploadRes.storageBackend === 'drive' ? 'Google Drive' : 'School Storage'}) and applied ${parsedPlan.matchedFieldsCount} structured field${parsedPlan.matchedFieldsCount === 1 ? '' : 's'}.`
            );
          } else {
            setPendingParsed(parsedPlan);
            setNotice(
              `Uploaded "${uploadRes.fileName}". Structured plan content detected — click Apply below to populate fields.`
            );
          }
        } else {
          setNotice(
            `Uploaded "${uploadRes.fileName}" (${uploadRes.storageBackend === 'drive' ? 'Google Drive' : 'School Storage'}) and integrated it across the system.`
          );
        }
      } else {
        setNotice(
          `Uploaded "${uploadRes.fileName}" (${uploadRes.storageBackend === 'drive' ? 'Google Drive' : 'School Storage'}) and integrated it across plans, Projector Mode, and Resources.`
        );
      }

      resetInputs();
      onUploaded?.(payload, parsedPlan);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? `Upload failed: ${err.message}`
          : 'Upload failed due to a network error. Please try again.'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className={`rounded-2xl border border-slate-200 bg-slate-50/90 ${
        compact ? 'p-3.5 space-y-3' : 'p-4 sm:p-5 space-y-3.5'
      } text-xs`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 font-display text-sm font-extrabold text-slate-900">
            <Upload className="h-4 w-4 text-strand-systems shrink-0" />
            <span>{heading}</span>
          </div>
          {!compact && (
            <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">{subtitle}</p>
          )}
        </div>

        <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMode('file');
              setError(null);
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
              mode === 'file' ? 'bg-strand-programming text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Upload className="h-3 w-3" />
            Upload File
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('link');
              setError(null);
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
              mode === 'link' ? 'bg-strand-systems text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Link2 className="h-3 w-3" />
            Web Link
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-strand-programming-tint px-3 py-2 text-xs font-semibold text-strand-programming-deep">
          <span className="inline-flex items-center gap-1.5">
            <Check className="h-4 w-4 shrink-0" />
            {notice}
          </span>
          {pendingParsed && onApplyParsedPlan && (
            <button
              type="button"
              onClick={() => {
                onApplyParsedPlan(pendingParsed);
                setPendingParsed(null);
                setNotice(`Applied ${pendingParsed.summary}`);
              }}
              className="rounded-lg bg-strand-programming px-2.5 py-1 text-xs font-bold text-white hover:bg-strand-programming-deep"
            >
              <Sparkles className="mr-1 inline h-3 w-3" />
              Apply Parsed Plan Content
            </button>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-300 bg-strand-media-tint px-3 py-2 text-xs font-bold text-strand-media-deep">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {mode === 'file' ? (
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Choose Any Resource File (max 15 MB)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              onChange={(e) => handleFilePicked(e.target.files?.[0] ?? null)}
              className="studio-input w-full py-1 px-2 text-xs bg-white file:mr-2 file:rounded-md file:border-0 file:bg-strand-programming file:px-2.5 file:py-1 file:text-xs file:font-bold file:text-white"
            />
            {selectedFile && (
              <p className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-strand-programming-deep break-all">
                <Paperclip className="h-3 w-3 shrink-0" />
                {selectedFile.name} ({formatResourceBytes(selectedFile.size)})
              </p>
            )}
          </div>
        ) : (
          <div>
            <label className="block font-bold text-slate-700 mb-1">Web Link (https://)</label>
            <input aria-label="url input"
              type="url"
              value={url}
              onChange={(e) => {
                const nextUrl = e.target.value;
                setUrl(nextUrl);
                if (
                  planLevel === 'resource' &&
                  /(youtube\.com|youtu\.be|vimeo\.com|loom\.com|\.(mp4|webm|mov)(\?|$))/i.test(nextUrl)
                ) {
                  setCategory('video');
                }
              }}
              placeholder="https://..."
              className="studio-input w-full py-1.5 px-3 text-xs bg-white"
            />
          </div>
        )}

        <div>
          <label className="block font-bold text-slate-700 mb-1">
            Title {mode === 'file' ? '(Optional — defaults to file name)' : ''}
          </label>
          <input aria-label="Item title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              planLevel === 'ltp'
                ? 'e.g. KS2 Computing Whole-Year LTP 2026–27'
                : planLevel === 'mtp'
                  ? 'e.g. Unit Medium Term Plan & Assessment Rubric'
                  : planLevel === 'stp'
                    ? 'e.g. Lesson Slides or Differentiated Worksheet'
                    : 'e.g. Scratch Starter Project or Interactive Guide'
            }
            className="studio-input w-full py-1.5 px-3 text-xs bg-white"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">Resource Type</label>
          <PrismSelect
            value={category}
            onChange={(e) => setCategory(e.target.value as SchoolExtraResourceLink['category'])}
            className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
          >
            <option value="plan">Curriculum Plan (LTP / MTP / STP)</option>
            <option value="slides">Presentation Slides (PPTX / PDF)</option>
            <option value="worksheet">Worksheet / Spreadsheet (CSV / XLSX)</option>
            <option value="document">Document / Handout (PDF / DOCX / TXT)</option>
            <option value="code">Code / Project (.sb3 / .hex / .py / .zip)</option>
            <option value="video">Video Walkthrough (MP4 / WebM)</option>
            <option value="audio">Audio Clip (MP3 / WAV)</option>
            <option value="image">Diagram / Poster Image</option>
            <option value="interactive">Interactive Web Tool</option>
            <option value="extension">Greater Depth Extension</option>
            <option value="other">Other Resource</option>
          </PrismSelect>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div>
          <label className="block font-bold text-slate-700 mb-1">Attach To Scope</label>
          <PrismSelect
            value={scope}
            onChange={(e) => setScope(e.target.value as SchoolExtraResourceLink['scope'])}
            className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
          >
            <option value="school">Whole School (All KS2)</option>
            <option value="year">Specific Year Group</option>
            <option value="term">Specific Term</option>
            <option value="unit">Specific Unit (MTP)</option>
            <option value="lesson">Specific Lesson (STP)</option>
          </PrismSelect>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">Plan Section Tag</label>
          <PrismSelect
            value={planLevel}
            onChange={(e) => setPlanLevel(e.target.value as PlanLevel)}
            className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
          >
            <option value="ltp">Long Term Plan (LTP)</option>
            <option value="mtp">Medium Term Plan (MTP)</option>
            <option value="stp">Short Term Plan (STP)</option>
            <option value="resource">Classroom Resource</option>
          </PrismSelect>
        </div>

        {(scope === 'school' || scope === 'year' || scope === 'term') && (
          <div>
            <label className="block font-bold text-slate-700 mb-1">Year Group</label>
            <PrismSelect
              value={yearGroup}
              onChange={(e) => setYearGroup(e.target.value as YearGroup | 'All KS2')}
              className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
            >
              <option value="All KS2">All KS2 (Years 3–6)</option>
              <option value="Year 3">Year 3</option>
              <option value="Year 4">Year 4</option>
              <option value="Year 5">Year 5</option>
              <option value="Year 6">Year 6</option>
            </PrismSelect>
          </div>
        )}

        {scope === 'term' && (
          <div>
            <label className="block font-bold text-slate-700 mb-1">Term</label>
            <PrismSelect
              value={term}
              onChange={(e) => setTerm(e.target.value as TermId | 'All Terms')}
              className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
            >
              <option value="All Terms">All Terms (Whole Year)</option>
              <option value="Term 1">Term 1</option>
              <option value="Term 2">Term 2</option>
              <option value="Term 3">Term 3</option>
            </PrismSelect>
          </div>
        )}

        {(scope === 'unit' || scope === 'lesson') && (
          <div>
            <label className="block font-bold text-slate-700 mb-1">Curriculum Unit</label>
            <PrismSelect
              value={unitId}
              onChange={(e) => setUnitId(e.target.value)}
              className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
            >
              {activeUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.yearGroup} · {u.term} · {u.title}
                </option>
              ))}
            </PrismSelect>
          </div>
        )}

        {scope === 'lesson' && (
          <div>
            <label className="block font-bold text-slate-700 mb-1">Lesson</label>
            <PrismSelect
              value={lessonId}
              onChange={(e) => setLessonId(e.target.value)}
              className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
            >
              {lessonsForSelectedUnit.map((l) => (
                <option key={l.id} value={l.id}>
                  Lesson {l.lessonNumber}: {l.title}
                </option>
              ))}
            </PrismSelect>
          </div>
        )}

        <div>
          <label className="block font-bold text-slate-700 mb-1">Teacher Note (Optional)</label>
          <input aria-label="When to use this resource"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="When to use this resource"
            className="studio-input w-full py-1.5 px-3 text-xs bg-white"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-2.5">
        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-700">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={visibleToPupils}
              onChange={(e) => setVisibleToPupils(e.target.checked)}
            />
            <span>Share with pupils</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={integrateIntoPlans}
              onChange={(e) => setIntegrateIntoPlans(e.target.checked)}
            />
            <span>Auto-integrate into LTP/MTP/STP &amp; Projector</span>
          </label>
          {onApplyParsedPlan && mode === 'file' && (
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-strand-programming-deep">
              <input
                type="checkbox"
                checked={autoApplyParsed}
                onChange={(e) => setAutoApplyParsed(e.target.checked)}
              />
              <span>Auto-populate fields from CSV/JSON/TXT plans</span>
            </label>
          )}
        </div>

        <button
          type="submit"
          disabled={uploading}
          className="studio-btn-primary text-xs px-4 py-2 min-h-[38px] disabled:opacity-60"
        >
          {mode === 'file' ? <Upload className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {mode === 'file'
            ? uploading
              ? 'Uploading & Integrating...'
              : 'Upload & Integrate Resource'
            : 'Add & Integrate Link'}
        </button>
      </div>
    </form>
  );
}
