import {
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardList,
  Plus,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { SAMPLE_STUDENT_CODES } from '../../data/seedData';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { YearGroup } from '../../types/afl';
import { PrismSelect } from '../shared/PrismSelect';

interface HomeworkTrackerPanelProps {
  teacherName: string;
}

export function HomeworkTrackerPanel({ teacherName }: HomeworkTrackerPanelProps) {
  const db = useAfLDatabase();
  const hasRealStudents = useMemo(
    () => db.students.some((s) => s.active && !SAMPLE_STUDENT_CODES.has(s.code)),
    [db.students]
  );

  const classes = useMemo(() => {
    const map = new Map<string, YearGroup>();
    for (const s of db.students) {
      if (!s.active) continue;
      if (hasRealStudents && SAMPLE_STUDENT_CODES.has(s.code)) continue;
      map.set(s.className, s.yearGroup);
    }
    if (map.size === 0) {
      db.classStates.forEach((c) => map.set(c.className, c.yearGroup));
    }
    return Array.from(map.entries())
      .map(([className, yearGroup]) => ({ className, yearGroup }))
      .sort((a, b) => a.className.localeCompare(b.className, undefined, { numeric: true }));
  }, [db.students, db.classStates, hasRealStudents]);

  const [selectedClass, setSelectedClass] = useState<string>(classes[0]?.className ?? '3A');
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [activeHomeworkId, setActiveHomeworkId] = useState<string>('');
  const [notice, setNotice] = useState<string | null>(null);

  const assignments = db.settings.schedule.homeworkAssignments ?? [];
  const activeHw =
    assignments.find((h) => h.id === activeHomeworkId) ?? assignments[0] ?? null;

  const handleCreate = () => {
    const cls = classes.find((c) => c.className === selectedClass) ?? classes[0];
    if (!cls || !title.trim()) return;
    const created = dataService.createHomeworkAssignment({
      title,
      instructions:
        instructions.trim() ||
        'Complete this Computing task at home and submit a short note or project link before the due date.',
      className: cls.className,
      yearGroup: cls.yearGroup,
      dueAt: `${dueDate}T18:00:00.000Z`,
      createdBy: teacherName,
    });
    setActiveHomeworkId(created.id);
    setTitle('');
    setInstructions('');
    setNotice(`Assigned "${created.title}" to Class ${cls.className}.`);
  };

  const activeClassPupils = useMemo(() => {
    if (!activeHw) return [];
    return db.students
      .filter(
        (s) =>
          s.active &&
          s.className === activeHw.className &&
          (!hasRealStudents || !SAMPLE_STUDENT_CODES.has(s.code))
      )
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  }, [db.students, activeHw, hasRealStudents]);

  return (
    <section className="studio-card p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-strand-systems">
            <ClipboardList className="h-4 w-4" />
            <span>Homework &amp; Assignment Deadline Tracker</span>
          </div>
          <h2 className="mt-0.5 font-display text-lg font-extrabold text-ink-primary">
            Assign Tasks, Track Deadlines &amp; Verify Submissions
          </h2>
          <p className="text-xs text-ink-secondary">
            Pupils immediately see due dates on their portal, while you monitor Submitted, Late, and Missing completion in real time.
          </p>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-900"
        >
          {notice}
        </div>
      )}

      {/* New Assignment Creator */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12 rounded-2xl border border-slate-200 bg-canvas/75 p-4">
        <div className="md:col-span-3">
          <label className="block text-xs font-bold text-slate-600 mb-1">Class</label>
          <PrismSelect
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="studio-input w-full py-1.5 text-xs font-semibold"
          >
            {classes.map((c) => (
              <option key={c.className} value={c.className}>
                Class {c.className} ({c.yearGroup})
              </option>
            ))}
          </PrismSelect>
        </div>
        <div className="md:col-span-5">
          <label className="block text-xs font-bold text-slate-600 mb-1">Homework Title</label>
          <input aria-label="Practise Repeat Loops & Algorithm Poster"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Practise Repeat Loops & Algorithm Poster"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-ink-primary focus:border-strand-systems focus:outline-none"
          />
        </div>
        <div className="md:col-span-4">
          <label className="block text-xs font-bold text-slate-600 mb-1">Due Date</label>
          <input aria-label="date input"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-ink-primary focus:border-strand-systems focus:outline-none"
          />
        </div>
        <div className="md:col-span-9">
          <input aria-label="Clear instructions for pupils and families"
            type="text"
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="Clear instructions for pupils and families…"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-ink-primary focus:border-strand-systems focus:outline-none"
          />
        </div>
        <div className="md:col-span-3 flex items-end">
          <button
            type="button"
            onClick={handleCreate}
            disabled={!title.trim()}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-strand-systems px-4 py-2 text-xs font-extrabold text-white hover:bg-strand-systems-deep disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
            <span>Assign Homework</span>
          </button>
        </div>
      </div>

      {/* Assignment Selector + Completion Matrix */}
      {assignments.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-xs text-slate-500">
          No homework assignments set yet. Create one above to track completion across your class.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-4 space-y-2">
            {assignments.map((hw) => {
              const selected = activeHw?.id === hw.id;
              const isPast = Date.parse(hw.dueAt) < Date.now();
              const subCount = Object.keys(hw.submissions).length;
              return (
                <div
                  key={hw.id}
                  className={`rounded-xl border p-3 transition-colors ${
                    selected
                      ? 'border-strand-systems bg-strand-systems-tint'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveHomeworkId(hw.id)}
                      className="text-left min-w-0 flex-1"
                    >
                      <p className="font-display text-xs font-extrabold text-ink-primary truncate">
                        {hw.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                        Class {hw.className} · Due {new Date(hw.dueAt).toLocaleDateString()} ·{' '}
                        {subCount} submitted
                      </p>
                      {isPast && (
                        <span className="mt-1 inline-flex items-center gap-1 text-xs font-extrabold text-strand-media-deep">
                          <CalendarClock className="h-3 w-3" />
                          Past deadline
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => dataService.deleteHomeworkAssignment(hw.id)}
                      title="Move to 30-day Recovery Bin"
                      aria-label={`Delete ${hw.title}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-strand-media-deep"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {activeHw && (
            <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="border-b border-slate-200 bg-canvas/70 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-extrabold text-ink-primary">
                    {activeHw.title} — Class {activeHw.className}
                  </h3>
                  <p className="text-xs text-slate-600">{activeHw.instructions}</p>
                </div>
                <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs font-bold text-strand-systems-deep tabular-nums">
                  {Object.keys(activeHw.submissions).length} / {activeClassPupils.length} submitted
                </span>
              </div>

              <div className="max-h-[340px] overflow-y-auto divide-y divide-slate-100">
                {activeClassPupils.map((pupil) => {
                  const sub = activeHw.submissions[pupil.code];
                  return (
                    <div
                      key={pupil.code}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-ink-primary">{pupil.displayName}</p>
                        {sub?.note && (
                          <p className="text-xs text-slate-600 truncate max-w-md">
                            “{sub.note}”
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {!sub ? (
                          <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-bold text-slate-500">
                            Missing
                          </span>
                        ) : sub.status === 'verified' ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-extrabold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            Verified
                          </span>
                        ) : (
                          <>
                            <span
                              className={`rounded-lg border px-2 py-0.5 text-xs font-extrabold ${
                                sub.status === 'late'
                                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                                  : 'border-blue-200 bg-blue-50 text-strand-systems-deep'
                              }`}
                            >
                              {sub.status === 'late' ? 'Submitted Late' : 'Submitted'}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                dataService.verifyHomeworkSubmission(activeHw.id, pupil.code)
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-strand-programming px-2.5 py-1 text-xs font-extrabold text-white hover:bg-strand-programming-deep"
                            >
                              <Check className="h-3 w-3" />
                              Verify
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
