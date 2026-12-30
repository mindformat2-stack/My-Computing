import { BellRing, Megaphone, Pin, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { ParentNotice, YearGroup } from '../../types/afl';
import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import { PrismSelect } from '../shared/PrismSelect';

const YEAR_OPTIONS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];

const CATEGORY_META: Record<
  ParentNotice['category'],
  { label: string; badgeClass: string }
> = {
  announcement: {
    label: 'Department Update',
    badgeClass: 'bg-blue-100 text-strand-systems-deep border-blue-200',
  },
  assessment: {
    label: 'Assessment & Reports',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
  },
  esafety: {
    label: 'E-Safety & Home Tips',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  },
  celebration: {
    label: 'Celebration & Stars',
    badgeClass: 'bg-purple-100 text-purple-900 border-purple-200',
  },
};

export function ParentNoticeboardPanel() {
  const db = useAfLDatabase();
  const [titleEn, setTitleEn] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [bodyEn, setBodyEn] = useState('');
  const [bodyAr, setBodyAr] = useState('');
  const [audience, setAudience] = useState<string>('ALL');
  const [category, setCategory] = useState<ParentNotice['category']>('announcement');
  const [pinned, setPinned] = useState(false);

  const classOptions = useMemo(() => {
    const set = new Set(getVisibleSchoolStudents(db.students).map((s) => s.className));
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [db.students]);

  const notices = useMemo(() => {
    const raw = db.settings.schedule.parentNotices ?? [];
    return [...raw].sort(
      (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.publishedAt.localeCompare(a.publishedAt)
    );
  }, [db.settings.schedule.parentNotices]);

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleEn.trim() || !bodyEn.trim()) return;
    dataService.createParentNotice({
      titleEn,
      titleAr,
      bodyEn,
      bodyAr,
      audience,
      category,
      pinned,
      publishedBy: db.settings.teacherProfile?.displayName || 'Computing Department',
    });
    setTitleEn('');
    setTitleAr('');
    setBodyEn('');
    setBodyAr('');
    setPinned(false);
  };

  return (
    <section className="studio-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-programming-deep">
            Live Family Broadcast · English + العربية
          </p>
          <h3 className="font-display text-lg font-extrabold text-ink-primary flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-strand-programming" />
            Bilingual Parent Noticeboard Publisher
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Publish computing updates, e-safety reminders, or celebration notices directly to families’ Read-Only Parent Portal in English and Arabic.
          </p>
        </div>
        <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-900">
          {notices.length} Published Notice{notices.length === 1 ? '' : 's'}
        </span>
      </div>

      <form
        onSubmit={handlePublish}
        className="rounded-xl border border-slate-200 bg-canvas p-4 space-y-3"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-1">Audience</label>
            <PrismSelect
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              className="studio-input w-full py-1.5 text-xs font-semibold"
            >
              <option value="ALL">All KS2 Families (Years 3–6)</option>
              {YEAR_OPTIONS.map((y) => (
                <option key={y} value={y}>
                  {y} Families Only
                </option>
              ))}
              {classOptions.map((c) => (
                <option key={c} value={c}>
                  Class {c} Families Only
                </option>
              ))}
            </PrismSelect>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-1">Category</label>
            <PrismSelect
              value={category}
              onChange={(e) => setCategory(e.target.value as ParentNotice['category'])}
              className="studio-input w-full py-1.5 text-xs font-semibold"
            >
              <option value="announcement">Department Update</option>
              <option value="assessment">Assessment &amp; Reports</option>
              <option value="esafety">E-Safety &amp; Home Tips</option>
              <option value="celebration">Celebration &amp; Stars</option>
            </PrismSelect>
          </div>

          <div className="flex items-end">
            <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 cursor-pointer w-full">
              <input
                type="checkbox"
                checked={pinned}
                onChange={(e) => setPinned(e.target.checked)}
                className="h-4 w-4 rounded accent-strand-systems"
              />
              <Pin className="h-3.5 w-3.5 text-strand-systems" />
              Pin to Top of Family Portal
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-2">
            <label className="block text-xs font-extrabold text-slate-700">
              English Notice (Required)
            </label>
            <input aria-label="Term 2 Practical Computing Week & E-Safety Reminder"
              type="text"
              required
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              placeholder="e.g. Term 2 Practical Computing Week & E-Safety Reminder"
              className="studio-input w-full text-xs"
            />
            <textarea
              rows={2}
              required
              value={bodyEn}
              onChange={(e) => setBodyEn(e.target.value)}
              placeholder="Write a concise, parent-friendly update in English…"
              className="studio-input w-full text-xs"
            />
          </div>

          <div className="space-y-2" dir="rtl">
            <label className="block text-xs font-extrabold text-slate-700">
              النسخة العربية (اختياري)
            </label>
            <input aria-label="مثال: تذكير بأسبوع المشاريع العملية والسلامة الرقمية"
              type="text"
              value={titleAr}
              onChange={(e) => setTitleAr(e.target.value)}
              placeholder="مثال: تذكير بأسبوع المشاريع العملية والسلامة الرقمية"
              className="studio-input w-full text-xs"
            />
            <textarea
              rows={2}
              value={bodyAr}
              onChange={(e) => setBodyAr(e.target.value)}
              placeholder="اكتب إعلاناً مختصراً لولي الأمر باللغة العربية…"
              className="studio-input w-full text-xs"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="studio-btn-primary text-xs px-4 py-2">
            <Plus className="h-3.5 w-3.5" />
            Publish to Parent Portal
          </button>
        </div>
      </form>

      {notices.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs font-semibold text-slate-500">
          No parent notices published yet. Notices posted above appear instantly on the Bilingual Family Portal.
        </div>
      ) : (
        <div className="space-y-2.5">
          {notices.map((notice) => {
            const meta = CATEGORY_META[notice.category];
            return (
              <div
                key={notice.id}
                className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-wrap items-start justify-between gap-3"
              >
                <div className="space-y-1 flex-1 min-w-[240px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {notice.pinned && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-strand-systems-tint px-2 py-0.5 text-xs font-extrabold text-strand-systems-deep">
                        <Pin className="h-3 w-3" /> Pinned
                      </span>
                    )}
                    <span
                      className={`rounded-md border px-2 py-0.5 text-xs font-extrabold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                      Audience: {notice.audience === 'ALL' ? 'All KS2' : notice.audience}
                    </span>
                    <span className="text-xs text-slate-400">
                      {new Date(notice.publishedAt).toLocaleDateString('en-GB')}
                    </span>
                  </div>
                  <p className="text-sm font-extrabold text-ink-primary flex items-center gap-1.5">
                    <BellRing className="h-3.5 w-3.5 text-strand-systems shrink-0" />
                    {notice.titleEn}
                  </p>
                  <p className="text-xs text-slate-600">{notice.bodyEn}</p>
                  {(notice.titleAr || notice.bodyAr) && (
                    <div
                      dir="rtl"
                      className="mt-1.5 rounded-lg border border-emerald-100 bg-emerald-50/50 px-3 py-1.5 text-xs text-emerald-950"
                    >
                      {notice.titleAr && <p className="font-extrabold">{notice.titleAr}</p>}
                      {notice.bodyAr && <p>{notice.bodyAr}</p>}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => dataService.deleteParentNotice(notice.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
