import {
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Link2,
  Paperclip,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import { apiClient } from '../../services/apiClient';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  PlanLevel,
  SchoolExtraResourceLink,
  TermId,
  YearGroup,
} from '../../types/afl';
import { toSafeResourceHref } from '../../utils/urlSafety';
import { PrismSelect } from '../shared/PrismSelect';
import {
  formatResourceBytes,
  getResourceCategoryIcon,
  UniversalResourceUploader,
} from './UniversalResourceUploader';

interface ExtraResourceLinksPanelProps {
  teacherName?: string;
}

function isValidResourceUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.startsWith('/api/resources/files/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function ExtraResourceLinksPanel({
  teacherName = 'Teacher',
}: ExtraResourceLinksPanelProps) {
  const db = useAfLDatabase();
  const links = db.settings.schedule.schoolExtraResourceLinks ?? [];
  const activeUnits = useMemo(() => db.units.filter((u) => !u.isArchived), [db.units]);

  const [filterLevel, setFilterLevel] = useState<'all' | PlanLevel>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editCategory, setEditCategory] =
    useState<SchoolExtraResourceLink['category']>('document');
  const [editPlanLevel, setEditPlanLevel] = useState<PlanLevel>('resource');
  const [editScope, setEditScope] = useState<SchoolExtraResourceLink['scope']>('school');
  const [editYearGroup, setEditYearGroup] = useState<YearGroup | 'All KS2'>('All KS2');
  const [editTerm, setEditTerm] = useState<TermId | 'All Terms'>('All Terms');
  const [editUnitId, setEditUnitId] = useState<string>(activeUnits[0]?.id ?? '');
  const [editLessonId, setEditLessonId] = useState<string>('');
  const [editNote, setEditNote] = useState('');
  const [editVisibleToPupils, setEditVisibleToPupils] = useState(true);
  const [editIntegrate, setEditIntegrate] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3200);
  };

  const lessonsForEditUnit = useMemo(
    () =>
      db.lessons
        .filter((l) => l.unitId === editUnitId)
        .sort((a, b) => a.lessonNumber - b.lessonNumber),
    [db.lessons, editUnitId]
  );

  const startEdit = (item: SchoolExtraResourceLink) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditUrl(item.url);
    setEditCategory(item.category);
    setEditPlanLevel(item.planLevel ?? 'resource');
    setEditScope(item.scope);
    setEditYearGroup(item.yearGroup ?? 'All KS2');
    setEditTerm(item.term ?? 'All Terms');
    setEditUnitId(item.unitId ?? activeUnits[0]?.id ?? '');
    setEditLessonId(item.lessonId ?? '');
    setEditNote(item.note ?? '');
    setEditVisibleToPupils(item.visibleToPupils);
    setEditIntegrate(item.integrateIntoPlans !== false);
    setError(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setError(null);
  };

  const handleSaveEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    if (!editTitle.trim() || !editUrl.trim()) {
      setError('Please enter a title and valid link or file URL.');
      return;
    }
    if (!isValidResourceUrl(editUrl)) {
      setError('URL must start with https://, http://, or be an uploaded file.');
      return;
    }
    const existing = links.find((l) => l.id === editingId);
    if (!existing) return;

    const unit = activeUnits.find((u) => u.id === editUnitId);
    const updated: SchoolExtraResourceLink = {
      ...existing,
      title: editTitle.trim(),
      url: editUrl.trim(),
      category: editCategory,
      planLevel: editPlanLevel,
      scope: editScope,
      yearGroup:
        editScope === 'unit' || editScope === 'lesson'
          ? unit?.yearGroup ?? editYearGroup
          : editYearGroup,
      term:
        editScope === 'unit' || editScope === 'lesson'
          ? ((unit?.term as TermId | undefined) ?? editTerm)
          : editScope === 'term'
            ? editTerm
            : 'All Terms',
      unitId: editScope === 'unit' || editScope === 'lesson' ? editUnitId || undefined : undefined,
      lessonId: editScope === 'lesson' ? editLessonId || undefined : undefined,
      note: editNote.trim() || undefined,
      visibleToPupils: editVisibleToPupils,
      integrateIntoPlans: editIntegrate,
    };
    dataService.updateSchoolExtraResourceLink(updated);
    if (existing.visibleToPupils !== editVisibleToPupils) {
      if (existing.serverFileId) {
        void apiClient.updateServerResourceVisibility(existing.serverFileId, editVisibleToPupils).catch(() => {});
      }
      if (existing.driveFileId) {
        void apiClient.updateDriveResourceVisibility(existing.driveFileId, editVisibleToPupils).catch(() => {});
      }
    }
    cancelEdit();
    flashNotice(`Updated "${updated.title}".`);
  };

  const filteredLinks = useMemo(() => {
    if (filterLevel === 'all') return links;
    return links.filter((l) => (l.planLevel ?? 'resource') === filterLevel);
  }, [links, filterLevel]);

  const globalMaxResources = db.settings.schedule.teacherControls?.maxPupilResources ?? null;

  return (
    <section className="studio-card p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-strand-systems-tint border border-blue-200 px-2.5 py-0.5 font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems-deep">
            <Link2 className="h-3.5 w-3.5" />
            Universal Resource &amp; Curriculum Uploads (LTP · MTP · STP · Classroom)
          </span>
          <h3 className="mt-1 font-display text-lg font-extrabold text-ink-primary">
            Uploaded Curriculum Plans, Files &amp; Curated Classroom Links
          </h3>
          <p className="text-xs text-slate-600">
            Upload any file type (PDF, slides, documents, spreadsheets, images, audio, video, Scratch/micro:bit projects up to 15 MB) or web link. Every upload integrates automatically into LTP, MTP, STP, Projector Mode, and Pupil Portal.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs space-y-1 shrink-0">
          <label
            htmlFor="teacher-max-pupil-resources"
            className="block text-xs font-extrabold text-slate-800"
          >
            Resources shown to pupils
          </label>
          <PrismSelect
            id="teacher-max-pupil-resources"
            value={typeof globalMaxResources === 'number' ? String(globalMaxResources) : 'all'}
            onChange={(e) => {
              const raw = e.target.value;
              const nextVal = raw === 'all' ? null : Number(raw);
              dataService.updateTeacherControls({ maxPupilResources: nextVal });
              flashNotice(
                nextVal === null
                  ? 'Pupils can now see all matching resources.'
                  : nextVal === 0
                    ? 'Extra resources are now hidden from pupils.'
                    : `Pupils will now see up to ${nextVal} ${nextVal === 1 ? 'resource' : 'resources'} per section.`
              );
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-900"
          >
            <option value="all">Show all</option>
            <option value="0">Hide all (0)</option>
            <option value="1">Up to 1</option>
            <option value="2">Up to 2</option>
            <option value="3">Up to 3</option>
            <option value="4">Up to 4</option>
            <option value="5">Up to 5</option>
            <option value="6">Up to 6</option>
            <option value="8">Up to 8</option>
            <option value="10">Up to 10</option>
          </PrismSelect>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-300 bg-strand-programming-tint px-3.5 py-2 text-xs font-bold text-strand-programming-deep inline-flex items-center gap-2">
          <Check className="h-4 w-4 text-strand-programming" />
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-300 bg-strand-media-tint px-3.5 py-2 text-xs font-bold text-strand-media-deep">
          {error}
        </div>
      )}

      {/* Uploader OR Inline Edit Form */}
      {editingId ? (
        <form
          onSubmit={handleSaveEdit}
          className="rounded-2xl border-2 border-strand-systems bg-strand-systems-tint/30 p-4 space-y-3 text-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-sm font-extrabold text-strand-systems-deep">
              Edit Resource Details &amp; Scope
            </span>
            <button
              type="button"
              onClick={cancelEdit}
              className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900"
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Title</span>
              <input aria-label="text input"
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="studio-input w-full py-1.5 px-3 text-xs bg-white"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">URL / File Path</span>
              <input aria-label="text input"
                type="text"
                value={editUrl}
                onChange={(e) => setEditUrl(e.target.value)}
                className="studio-input w-full py-1.5 px-3 text-xs bg-white"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Category</span>
              <PrismSelect
                value={editCategory}
                onChange={(e) =>
                  setEditCategory(e.target.value as SchoolExtraResourceLink['category'])
                }
                className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
              >
                <option value="plan">Curriculum Plan</option>
                <option value="slides">Presentation Slides</option>
                <option value="worksheet">Worksheet / Spreadsheet</option>
                <option value="document">Document / Handout</option>
                <option value="code">Code / Project</option>
                <option value="video">Video</option>
                <option value="audio">Audio</option>
                <option value="image">Image / Poster</option>
                <option value="interactive">Interactive Web Tool</option>
                <option value="extension">Extension</option>
                <option value="other">Other</option>
              </PrismSelect>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Scope</span>
              <PrismSelect
                value={editScope}
                onChange={(e) => setEditScope(e.target.value as SchoolExtraResourceLink['scope'])}
                className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
              >
                <option value="school">Whole School</option>
                <option value="year">Year Group</option>
                <option value="term">Term</option>
                <option value="unit">Unit (MTP)</option>
                <option value="lesson">Lesson (STP)</option>
              </PrismSelect>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Plan Tag</span>
              <PrismSelect
                value={editPlanLevel}
                onChange={(e) => setEditPlanLevel(e.target.value as PlanLevel)}
                className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
              >
                <option value="ltp">LTP</option>
                <option value="mtp">MTP</option>
                <option value="stp">STP</option>
                <option value="resource">Classroom Resource</option>
              </PrismSelect>
            </label>

            {(editScope === 'school' || editScope === 'year' || editScope === 'term') && (
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Year Group</span>
                <PrismSelect
                  value={editYearGroup}
                  onChange={(e) => setEditYearGroup(e.target.value as YearGroup | 'All KS2')}
                  className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
                >
                  <option value="All KS2">All KS2</option>
                  <option value="Year 3">Year 3</option>
                  <option value="Year 4">Year 4</option>
                  <option value="Year 5">Year 5</option>
                  <option value="Year 6">Year 6</option>
                </PrismSelect>
              </label>
            )}

            {editScope === 'term' && (
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Term</span>
                <PrismSelect
                  value={editTerm}
                  onChange={(e) => setEditTerm(e.target.value as TermId | 'All Terms')}
                  className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
                >
                  <option value="All Terms">All Terms</option>
                  <option value="Term 1">Term 1</option>
                  <option value="Term 2">Term 2</option>
                  <option value="Term 3">Term 3</option>
                </PrismSelect>
              </label>
            )}

            {(editScope === 'unit' || editScope === 'lesson') && (
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Unit</span>
                <PrismSelect
                  value={editUnitId}
                  onChange={(e) => setEditUnitId(e.target.value)}
                  className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
                >
                  {activeUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.yearGroup} · {u.title}
                    </option>
                  ))}
                </PrismSelect>
              </label>
            )}

            {editScope === 'lesson' && (
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Lesson</span>
                <PrismSelect
                  value={editLessonId}
                  onChange={(e) => setEditLessonId(e.target.value)}
                  className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
                >
                  {lessonsForEditUnit.map((l) => (
                    <option key={l.id} value={l.id}>
                      Lesson {l.lessonNumber}: {l.title}
                    </option>
                  ))}
                </PrismSelect>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editVisibleToPupils}
                  onChange={(e) => setEditVisibleToPupils(e.target.checked)}
                />
                Share with pupils
              </label>
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editIntegrate}
                  onChange={(e) => setEditIntegrate(e.target.checked)}
                />
                Integrate into plans &amp; Projector
              </label>
            </div>
            <button type="submit" className="studio-btn-primary text-xs px-4 py-2">
              <Check className="h-3.5 w-3.5" />
              Save Changes
            </button>
          </div>
        </form>
      ) : (
        <UniversalResourceUploader
          teacherName={teacherName}
          defaultPlanLevel="resource"
          defaultScope="school"
          defaultYearGroup="All KS2"
          defaultVisibleToPupils={true}
        />
      )}

      {/* Plan Level Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-200 pt-3">
        {(
          [
            { id: 'all', label: `All (${links.length})` },
            { id: 'ltp', label: `LTP (${links.filter((l) => l.planLevel === 'ltp').length})` },
            { id: 'mtp', label: `MTP (${links.filter((l) => l.planLevel === 'mtp').length})` },
            { id: 'stp', label: `STP (${links.filter((l) => l.planLevel === 'stp').length})` },
            {
              id: 'resource',
              label: `Classroom (${links.filter((l) => !l.planLevel || l.planLevel === 'resource').length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterLevel(tab.id)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
              filterLevel === tab.id
                ? 'border-strand-systems-deep bg-strand-systems text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-strand-systems-tint'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Resources List */}
      {filteredLinks.length === 0 ? (
        <p className="text-xs text-slate-500">
          No resources in this section yet. Use the uploader above to add files or curated web links.
        </p>
      ) : (
        <div className="space-y-2">
          {filteredLinks.map((item) => {
            const Icon = getResourceCategoryIcon(item.category);
            const matchedUnit = item.unitId ? db.units.find((u) => u.id === item.unitId) : null;
            const matchedLesson = item.lessonId
              ? db.lessons.find((l) => l.id === item.lessonId)
              : null;
            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 space-y-1 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {toSafeResourceHref(item.url) ? (
                      <a
                        href={toSafeResourceHref(item.url)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-display text-sm font-extrabold text-strand-systems-deep hover:underline inline-flex items-center gap-1.5"
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0 text-strand-programming" />
                        {item.title}
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ) : (
                      <span className="font-display text-sm font-extrabold text-slate-700 inline-flex items-center gap-1.5">
                        <Icon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        {item.title}
                      </span>
                    )}
                    {item.planLevel && (
                      <span className="rounded bg-strand-systems-tint border border-blue-200 px-1.5 py-0.5 text-xs font-bold uppercase text-strand-systems-deep">
                        {item.planLevel}
                      </span>
                    )}
                    <span className="rounded bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-xs font-bold uppercase text-slate-700">
                      {item.category}
                    </span>
                    {item.uploadedFileName && (
                      <span className="inline-flex items-center gap-1 rounded bg-strand-programming-tint border border-emerald-200 px-1.5 py-0.5 text-xs font-bold text-strand-programming-deep">
                        <Paperclip className="h-2.5 w-2.5" />
                        {item.storageBackend === 'drive' ? 'Drive File' : 'Uploaded File'}
                        {item.uploadedSizeBytes ? ` · ${formatResourceBytes(item.uploadedSizeBytes)}` : ''}
                      </span>
                    )}
                    <span className="rounded bg-slate-50 border border-slate-200 px-1.5 py-0.5 text-xs font-bold text-slate-700">
                      {matchedLesson
                        ? `${matchedUnit?.yearGroup ?? ''} · L${matchedLesson.lessonNumber}: ${matchedLesson.title}`
                        : matchedUnit
                          ? `${matchedUnit.yearGroup} · ${matchedUnit.title}`
                          : `${item.yearGroup ?? 'All KS2'}${item.term && item.term !== 'All Terms' ? ` · ${item.term}` : ''}`}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-bold ${
                        item.visibleToPupils
                          ? 'bg-strand-programming-tint text-strand-programming-deep border border-emerald-200'
                          : 'bg-strand-data-tint text-strand-data-deep border border-amber-200'
                      }`}
                    >
                      {item.visibleToPupils ? (
                        <>
                          <Eye className="h-3 w-3" /> Pupils &amp; Staff
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3 w-3" /> Staff Only
                        </>
                      )}
                    </span>
                  </div>
                  <div className="font-mono text-xs text-slate-500 truncate max-w-xl">
                    {item.uploadedFileName ? `${item.uploadedFileName}` : item.url}
                  </div>
                  {item.note && <p className="text-slate-600">{item.note}</p>}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-strand-systems-tint hover:text-strand-systems-deep"
                  >
                    <Pencil className="h-3 w-3" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      dataService.removeSchoolExtraResourceLink(item.id);
                      flashNotice(`Removed resource "${item.title}".`);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-strand-media-tint px-2.5 py-1.5 text-xs font-bold text-strand-media-deep hover:bg-strand-media-tint"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
