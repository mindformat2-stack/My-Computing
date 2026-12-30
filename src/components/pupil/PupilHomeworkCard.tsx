import { CalendarClock, CheckCircle2, ClipboardList, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLSelector } from '../../services/dataService';
import type { Student } from '../../types/afl';
import { magicSoundFx } from '../../utils/magicSoundFx';

interface PupilHomeworkCardProps {
  student: Student;
}

export function PupilHomeworkCard({ student }: PupilHomeworkCardProps) {
  const homeworkAssignments = useAfLSelector((d) => d.settings.schedule.homeworkAssignments);
  const [draftNoteById, setDraftNoteById] = useState<Record<string, string>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const classHomeworks = useMemo(
    () =>
      (homeworkAssignments ?? [])
        .filter((h) => h.className === student.className)
        .slice(0, 4),
    [homeworkAssignments, student.className]
  );

  if (classHomeworks.length === 0) return null;

  return (
    <section className="rounded-2xl border border-strand-data/35 bg-strand-data-tint/80 p-4 space-y-2.5">
      <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-strand-data-deep">
        <ClipboardList className="h-4 w-4" />
        <span>My Computing Homework ({classHomeworks.length})</span>
      </div>

      <div className="space-y-2">
        {classHomeworks.map((hw) => {
          const mySub = hw.submissions[student.code];
          const isOverdue = !mySub && Date.parse(hw.dueAt) < Date.now();
          const isOpen = expandedId === hw.id;

          return (
            <div
              key={hw.id}
              className="rounded-xl border border-amber-200/80 bg-white p-3 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display text-sm font-extrabold text-ink-primary">
                    {hw.title}
                  </p>
                  <p className="text-xs text-slate-600">{hw.instructions}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs font-extrabold ${
                      mySub?.status === 'verified'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : mySub
                          ? 'border-blue-200 bg-blue-50 text-strand-systems-deep'
                          : isOverdue
                            ? 'border-red-200 bg-strand-media-tint text-strand-media-deep'
                            : 'border-amber-200 bg-amber-50 text-amber-900'
                    }`}
                  >
                    {mySub ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" />
                        {mySub.status === 'verified' ? 'Verified ★' : 'Submitted ✓'}
                      </>
                    ) : (
                      <>
                        <CalendarClock className="h-3 w-3" />
                        {isOverdue ? 'Overdue' : `Due ${new Date(hw.dueAt).toLocaleDateString()}`}
                      </>
                    )}
                  </span>
                  {!mySub && (
                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : hw.id)}
                      className="rounded-lg bg-strand-systems px-3 py-1.5 text-xs font-extrabold text-white hover:bg-strand-systems-deep"
                    >
                      {isOpen ? 'Close' : 'Turn In'}
                    </button>
                  )}
                </div>
              </div>

              {isOpen && !mySub && (
                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
                  <input aria-label="Write what you built or paste your project link"
                    type="text"
                    value={draftNoteById[hw.id] ?? ''}
                    onChange={(e) =>
                      setDraftNoteById((prev) => ({ ...prev, [hw.id]: e.target.value }))
                    }
                    placeholder="Write what you built or paste your project link…"
                    className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-ink-primary focus:border-strand-systems focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      dataService.submitPupilHomework({
                        homeworkId: hw.id,
                        student,
                        note: draftNoteById[hw.id] || 'Completed Computing homework task.',
                      });
                      magicSoundFx.playSaveSuccess();
                      setExpandedId(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-strand-programming px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-strand-programming-deep"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Submit
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
