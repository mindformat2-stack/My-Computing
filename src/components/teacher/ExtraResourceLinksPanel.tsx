import { Check, ExternalLink, Eye, EyeOff, FileText, Link2, Paperclip, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { type FormEvent, useMemo, useRef, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import {
  SAFE_TEACHER_UPLOAD_EXTENSIONS,
  uploadTeacherResourceFileToDrive,
  validateUploadFile,
} from '../../services/googleDriveService';
import type { SchoolExtraResourceLink, YearGroup } from '../../types/afl';
import { PrismSelect } from '../shared/PrismSelect';

interface ExtraResourceLinksPanelProps {
  teacherName?: string;
}

function isValidHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ExtraResourceLinksPanel({ teacherName = 'Teacher' }: ExtraResourceLinksPanelProps) {
  const db = useAfLDatabase();
  const links = db.settings.schedule.schoolExtraResourceLinks ?? [];
  const activeUnits = useMemo(() => db.units.filter((u) => !u.isArchived), [db.units]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<'link' | 'file'>('link');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [category, setCategory] = useState<SchoolExtraResourceLink['category']>('interactive');
  const [scope, setScope] = useState<SchoolExtraResourceLink['scope']>('school');
  const [yearGroup, setYearGroup] = useState<YearGroup | 'All KS2'>('All KS2');
  const [unitId, setUnitId] = useState<string>(activeUnits[0]?.id ?? '');
  const [note, setNote] = useState('');
  const [visibleToPupils, setVisibleToPupils] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setUrl('');
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setCategory('interactive');
    setScope('school');
    setYearGroup('All KS2');
    setNote('');
    setVisibleToPupils(true);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'file' && !editingId) {
      if (!selectedFile) {
        setError('Please choose a file to upload to Google Drive.');
        return;
      }
      const check = validateUploadFile(selectedFile, 'teacher');
      if (!check.valid) {
        setError(check.error || 'This file cannot be uploaded.');
        return;
      }
      setUploading(true);
      try {
        const res = await uploadTeacherResourceFileToDrive({
          file: selectedFile,
          savedBy: teacherName,
        });
        if (!res.ok || !res.webViewLink) {
          setError(res.error || 'Could not upload file to Google Drive.');
          return;
        }
        const finalTitle = title.trim() || selectedFile.name.replace(/\.[^.]+$/, '');
        const payload: SchoolExtraResourceLink = {
          id: `xres_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          title: finalTitle,
          url: res.webViewLink,
          category: category === 'interactive' ? 'worksheet' : category,
          scope,
          yearGroup,
          unitId: scope === 'unit' ? unitId : undefined,
          note: note.trim() || undefined,
          uploadedFileName: res.fileName,
          uploadedMimeType: res.mimeType,
          uploadedSizeBytes: res.sizeBytes,
          driveFileId: res.driveFileId,
          visibleToPupils,
          createdBy: teacherName,
          createdAt: new Date().toISOString(),
        };
        dataService.addSchoolExtraResourceLink(payload);
        setNotice(`Uploaded "${res.fileName}" to Google Drive and shared in Resources.`);
        resetForm();
        window.setTimeout(() => setNotice(null), 4000);
      } finally {
        setUploading(false);
      }
      return;
    }

    if (!title.trim() || !url.trim()) {
      setError('Please enter both a clear resource title and a valid https:// web link.');
      return;
    }
    if (!isValidHttpsUrl(url)) {
      setError('Resource URL must start with https:// or http:// (safe web address).');
      return;
    }
    const existing = editingId ? links.find((l) => l.id === editingId) : undefined;
    const payload: SchoolExtraResourceLink = {
      id: editingId ?? `xres_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      title: title.trim(),
      url: url.trim(),
      category,
      scope,
      yearGroup,
      unitId: scope === 'unit' ? unitId : undefined,
      note: note.trim() || undefined,
      ...(existing?.uploadedFileName
        ? {
            uploadedFileName: existing.uploadedFileName,
            uploadedMimeType: existing.uploadedMimeType,
            uploadedSizeBytes: existing.uploadedSizeBytes,
            driveFileId: existing.driveFileId,
          }
        : {}),
      visibleToPupils,
      createdBy: teacherName,
      createdAt: new Date().toISOString(),
    };

    if (editingId) {
      dataService.updateSchoolExtraResourceLink(payload);
      setNotice(`Updated resource "${payload.title}".`);
    } else {
      dataService.addSchoolExtraResourceLink(payload);
      setNotice(`Added extra resource link "${payload.title}".`);
    }
    resetForm();
    window.setTimeout(() => setNotice(null), 3200);
  };

  const startEdit = (item: SchoolExtraResourceLink) => {
    setMode('link');
    setEditingId(item.id);
    setTitle(item.title);
    setUrl(item.url);
    setCategory(item.category);
    setScope(item.scope);
    setYearGroup(item.yearGroup ?? 'All KS2');
    setUnitId(item.unitId ?? activeUnits[0]?.id ?? '');
    setNote(item.note ?? '');
    setVisibleToPupils(item.visibleToPupils);
    setError(null);
  };

  const globalMaxResources = db.settings.schedule.teacherControls?.maxPupilResources ?? null;

  return (
    <section className="studio-card p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#1E3A8A]">
            <Link2 className="h-3.5 w-3.5" />
            Manage Extra Resource Links (Add · Edit · Remove)
          </span>
          <h3 className="mt-1 font-display text-lg font-extrabold text-[#111827]">
            Extra Computing Links &amp; Curated Classroom Web Tools
          </h3>
          <p className="text-xs text-slate-600">
            Add trusted links for specific units or whole KS2, edit descriptions anytime, toggle pupil visibility, or remove outdated links in one click.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-[#F7F6F2] px-3 py-2 text-xs space-y-1 shrink-0">
          <label
            htmlFor="teacher-max-pupil-resources"
            className="block text-[11px] font-extrabold text-slate-800"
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
              setNotice(
                nextVal === null
                  ? 'Pupils can now see all matching resources.'
                  : nextVal === 0
                    ? 'Extra resources are now hidden from pupils.'
                    : `Pupils will now see up to ${nextVal} ${nextVal === 1 ? 'resource' : 'resources'} per section.`
              );
              window.setTimeout(() => setNotice(null), 3000);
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
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 inline-flex items-center gap-2">
          <Check className="h-4 w-4 text-emerald-700" />
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-300 bg-[#FFF1EE] px-3.5 py-2 text-xs font-bold text-[#B2361F]">
          {error}
        </div>
      )}

      {/* Add / Edit Form */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-xl border border-slate-200 bg-[#F7F6F2] p-4 space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-extrabold text-[#111827]">
              {editingId ? 'Edit Resource' : 'Add Resource:'}
            </span>
            {!editingId && (
              <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setMode('link');
                    setError(null);
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-[11px] font-extrabold transition-colors ${
                    mode === 'link' ? 'bg-[#1E3A8A] text-white' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Web Link
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('file');
                    setError(null);
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-[11px] font-extrabold transition-colors ${
                    mode === 'file' ? 'bg-[#0F8B6D] text-white' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload File to Google Drive
                </button>
              </div>
            )}
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-slate-900"
            >
              <X className="h-3.5 w-3.5" />
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              {mode === 'file' && !editingId ? 'Resource Title (Optional)' : 'Resource Title'}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                mode === 'file' && !editingId
                  ? 'Defaults to file name'
                  : 'e.g. BBC Bitesize KS2 Algorithms Guide'
              }
              className="studio-input w-full py-1.5 px-3 text-xs bg-white"
            />
          </div>
          {mode === 'file' && !editingId ? (
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Choose File (max 8 MB)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept={SAFE_TEACHER_UPLOAD_EXTENSIONS.join(',')}
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setSelectedFile(file);
                  setError(null);
                  if (file && !title.trim()) {
                    setTitle(file.name.replace(/\.[^.]+$/, ''));
                  }
                }}
                className="studio-input w-full py-1 px-2 text-xs bg-white file:mr-2 file:rounded-md file:border-0 file:bg-[#0F8B6D] file:px-2.5 file:py-1 file:text-[11px] file:font-bold file:text-white"
              />
              {selectedFile && (
                <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-[#0F8B6D]">
                  <Paperclip className="h-3 w-3" />
                  {selectedFile.name} ({formatFileSize(selectedFile.size)})
                </p>
              )}
            </div>
          ) : (
            <div>
              <label className="block font-bold text-slate-700 mb-1">Web Address (URL)</label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://..."
                className="studio-input w-full py-1.5 px-3 text-xs bg-white"
              />
            </div>
          )}
          <div>
            <label className="block font-bold text-slate-700 mb-1">Category</label>
            <PrismSelect
              value={category}
              onChange={(e) => setCategory(e.target.value as SchoolExtraResourceLink['category'])}
              className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
            >
              <option value="interactive">Interactive Tool</option>
              <option value="slides">Presentation Slides</option>
              <option value="worksheet">Worksheet / Printable</option>
              <option value="video">Video Walkthrough</option>
              <option value="extension">Extension / Stretch</option>
              <option value="other">Reference Link</option>
            </PrismSelect>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Target Scope</label>
            <PrismSelect
              value={scope}
              onChange={(e) => setScope(e.target.value as SchoolExtraResourceLink['scope'])}
              className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
            >
              <option value="school">Whole School / Year Group</option>
              <option value="unit">Specific Curriculum Unit</option>
            </PrismSelect>
          </div>
          {scope === 'unit' ? (
            <div>
              <label className="block font-bold text-slate-700 mb-1">Curriculum Unit</label>
              <PrismSelect
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
                className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
              >
                {activeUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.yearGroup} · {u.title}
                  </option>
                ))}
              </PrismSelect>
            </div>
          ) : (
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
          <div>
            <label className="block font-bold text-slate-700 mb-1">Short Description (Optional)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="When to use this resource in class"
              className="studio-input w-full py-1.5 px-3 text-xs bg-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={visibleToPupils}
              onChange={(e) => setVisibleToPupils(e.target.checked)}
            />
            {visibleToPupils
              ? 'Share with Students (visible in Lesson Tools & Help)'
              : 'Teacher Only (hidden from students)'}
          </label>
          <button
            type="submit"
            disabled={uploading}
            className="studio-btn-primary text-xs px-4 py-2 min-h-[40px] disabled:opacity-60"
          >
            {mode === 'file' && !editingId ? (
              <Upload className="h-3.5 w-3.5" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            {editingId
              ? 'Save Changes'
              : mode === 'file'
                ? uploading
                  ? 'Uploading to Drive...'
                  : 'Upload to Google Drive'
                : 'Add Resource Link'}
          </button>
        </div>
      </form>

      {/* Links List */}
      {links.length === 0 ? (
        <p className="text-xs text-slate-500">
          No extra custom resource links or uploaded files yet. Use the form above to add websites or upload files to Google Drive.
        </p>
      ) : (
        <div className="space-y-2">
          {links.map((item) => {
            const matchedUnit = item.unitId
              ? db.units.find((u) => u.id === item.unitId)
              : null;
            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-display text-sm font-extrabold text-[#1E3A8A] hover:underline inline-flex items-center gap-1"
                    >
                      {item.uploadedFileName && <FileText className="h-3.5 w-3.5 shrink-0 text-[#0F8B6D]" />}
                      {item.title}
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                    <span className="rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                      {item.category}
                    </span>
                    {item.uploadedFileName && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFBF6] border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-[#0B6650]">
                        <Paperclip className="h-2.5 w-2.5" />
                        Drive File{item.uploadedSizeBytes ? ` · ${formatFileSize(item.uploadedSizeBytes)}` : ''}
                      </span>
                    )}
                    <span className="rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-bold text-[#1E3A8A]">
                      {matchedUnit ? `${matchedUnit.yearGroup} · ${matchedUnit.title}` : item.yearGroup ?? 'All KS2'}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        item.visibleToPupils
                          ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                          : 'bg-amber-50 text-amber-900 border border-amber-200'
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
                  <div className="font-mono text-[11px] text-slate-500 truncate max-w-xl">
                    {item.uploadedFileName ? `${item.uploadedFileName} — ${item.url}` : item.url}
                  </div>
                  {item.note && <p className="text-slate-600">{item.note}</p>}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-blue-50 hover:text-[#1E3A8A]"
                  >
                    <Pencil className="h-3 w-3" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      dataService.removeSchoolExtraResourceLink(item.id);
                      setNotice(`Removed resource "${item.title}".`);
                      window.setTimeout(() => setNotice(null), 2500);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-[#FFF1EE] px-2.5 py-1.5 text-[11px] font-bold text-[#B2361F] hover:bg-[#FFE1DA]"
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
