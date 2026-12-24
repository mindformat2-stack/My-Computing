import { Check, ExternalLink, Eye, EyeOff, Link2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { SchoolExtraResourceLink, YearGroup } from '../../types/afl';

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

export function ExtraResourceLinksPanel({ teacherName = 'Teacher' }: ExtraResourceLinksPanelProps) {
  const db = useAfLDatabase();
  const links = db.settings.schedule.schoolExtraResourceLinks ?? [];
  const activeUnits = useMemo(() => db.units.filter((u) => !u.isArchived), [db.units]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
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
    setCategory('interactive');
    setScope('school');
    setYearGroup('All KS2');
    setNote('');
    setVisibleToPupils(true);
    setError(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !url.trim()) {
      setError('Please enter both a clear resource title and a valid https:// web link.');
      return;
    }
    if (!isValidHttpsUrl(url)) {
      setError('Resource URL must start with https:// or http:// (safe web address).');
      return;
    }
    const payload: SchoolExtraResourceLink = {
      id: editingId ?? `xres_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      title: title.trim(),
      url: url.trim(),
      category,
      scope,
      yearGroup,
      unitId: scope === 'unit' ? unitId : undefined,
      note: note.trim() || undefined,
      visibleToPupils,
      createdBy: teacherName,
      createdAt: new Date().toISOString(),
    };

    if (editingId) {
      dataService.updateSchoolExtraResourceLink(payload);
      setNotice(`Updated resource link "${payload.title}".`);
    } else {
      dataService.addSchoolExtraResourceLink(payload);
      setNotice(`Added extra resource link "${payload.title}".`);
    }
    resetForm();
    window.setTimeout(() => setNotice(null), 3200);
  };

  const startEdit = (item: SchoolExtraResourceLink) => {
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
          <select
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
          </select>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 inline-flex items-center gap-2">
          <Check className="h-4 w-4 text-emerald-700" />
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-900">
          {error}
        </div>
      )}

      {/* Add / Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-[#F7F6F2] p-4 space-y-3 text-xs"
      >
        <div className="flex items-center justify-between">
          <span className="font-extrabold text-[#111827]">
            {editingId ? 'Edit Extra Resource Link' : 'Add New Extra Resource Link'}
          </span>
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
            <label className="block font-bold text-slate-700 mb-1">Resource Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. BBC Bitesize KS2 Algorithms Guide"
              className="studio-input w-full py-1.5 px-3 text-xs bg-white"
            />
          </div>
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
          <div>
            <label className="block font-bold text-slate-700 mb-1">Category</label>
            <select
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
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Target Scope</label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as SchoolExtraResourceLink['scope'])}
              className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
            >
              <option value="school">Whole School / Year Group</option>
              <option value="unit">Specific Curriculum Unit</option>
            </select>
          </div>
          {scope === 'unit' ? (
            <div>
              <label className="block font-bold text-slate-700 mb-1">Curriculum Unit</label>
              <select
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
                className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
              >
                {activeUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.yearGroup} · {u.title}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="block font-bold text-slate-700 mb-1">Year Group</label>
              <select
                value={yearGroup}
                onChange={(e) => setYearGroup(e.target.value as YearGroup | 'All KS2')}
                className="studio-input w-full py-1.5 px-3 text-xs font-bold bg-white"
              >
                <option value="All KS2">All KS2 (Years 3–6)</option>
                <option value="Year 3">Year 3</option>
                <option value="Year 4">Year 4</option>
                <option value="Year 5">Year 5</option>
                <option value="Year 6">Year 6</option>
              </select>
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
            Visible to pupils in their Lesson Tools &amp; Help Centre
          </label>
          <button type="submit" className="studio-btn-primary text-xs px-4 py-2">
            <Plus className="h-3.5 w-3.5" />
            {editingId ? 'Save Changes' : 'Add Resource Link'}
          </button>
        </div>
      </form>

      {/* Links List */}
      {links.length === 0 ? (
        <p className="text-xs text-slate-500">
          No extra custom resource links added yet. Use the form above to add websites, videos, or worksheets for your classes.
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
                      {item.title}
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                    <span className="rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                      {item.category}
                    </span>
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
                    {item.url}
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
                      setNotice(`Removed resource link "${item.title}".`);
                      window.setTimeout(() => setNotice(null), 2500);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-800 hover:bg-rose-100"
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
