import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import {
  CalendarClock,
  Check,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Moon,
  Plus,
  Printer,
  RotateCcw,
  Sun,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  SchoolBellSchedule,
  SchoolWeekday,
  TimetablePeriod,
  TimetableSlot,
} from '../../types/afl';
import { escapePrintHtml, printHtmlDocument } from '../../utils/printHelper';
import {
  createDefaultBellSchedule,
  getActivePeriods,
  getEffectiveBellSchedule,
  getPeriodDurationMinutes,
  getQatarClockParts,
  SCHOOL_WEEKDAYS,
} from '../../utils/schoolTimetableEngine';
import { SaveToDriveButton } from '../shared/SaveToDriveButton';
import { LiveLessonCountdownBar } from './LiveLessonCountdownBar';
import { PrismSelect } from '../shared/PrismSelect';

interface TeacherTimetableTabProps {
  teacherId: string;
  teacherName: string;
  isAdmin: boolean;
  assignedClasses?: string[];
  onJumpToClass?: (className: string) => void;
}

export function TeacherTimetableTab({
  teacherId,
  teacherName,
  isAdmin,
  assignedClasses = [],
  onJumpToClass,
}: TeacherTimetableTabProps) {
  const db = useAfLDatabase();
  const schedule = useMemo(
    () => getEffectiveBellSchedule(db.settings.schedule.schoolBellSchedule),
    [db.settings.schedule.schoolBellSchedule]
  );
  const myTimetable = db.settings.schedule.teacherTimetables?.[teacherId] ?? {
    teacherId,
    slots: [],
    showLiveTimer: true,
  };
  const handoverNotes = db.settings.schedule.classHandoverNotes ?? {};

  const availableClasses = useMemo(() => {
    const all = Array.from(
      new Set([
        ...db.classStates.map((c) => c.className),
        ...getVisibleSchoolStudents(db.students).map((s) => s.className),
      ])
    ).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    if (!isAdmin && assignedClasses.length > 0) {
      return all.filter((c) => assignedClasses.includes(c));
    }
    return all;
  }, [db.classStates, db.students, isAdmin, assignedClasses]);

  const [subTab, setSubTab] = useState<'weekly' | 'timings' | 'handover'>('weekly');
  const [timingEditorMode, setTimingEditorMode] = useState<'normal' | 'ramadan'>(
    schedule.forceRamadanMode ? 'ramadan' : 'normal'
  );
  const [draftNormalPeriods, setDraftNormalPeriods] = useState<TimetablePeriod[]>(
    () => schedule.normalPeriods
  );
  const [draftRamadanPeriods, setDraftRamadanPeriods] = useState<TimetablePeriod[]>(
    () => schedule.ramadanPeriods
  );
  const [hasUnsavedTimings, setHasUnsavedTimings] = useState(false);

  const [editingCell, setEditingCell] = useState<{ day: SchoolWeekday; periodId: string } | null>(
    null
  );
  const [slotDraft, setSlotDraft] = useState({ className: '', room: 'Computing Lab 1', note: '' });
  const [notice, setNotice] = useState<string | null>(null);

  // Handover draft state
  const [handoverClass, setHandoverClass] = useState(availableClasses[0] ?? '');
  const activeHandoverClass = availableClasses.includes(handoverClass)
    ? handoverClass
    : availableClasses[0] ?? '';
  const currentHandover = handoverNotes[activeHandoverClass];
  const [handoverStoppedAt, setHandoverStoppedAt] = useState(currentHandover?.lastStoppedAt ?? '');
  const [handoverFollowUp, setHandoverFollowUp] = useState(currentHandover?.followUpPupils ?? '');
  const [handoverHardware, setHandoverHardware] = useState(currentHandover?.labHardwareNotes ?? '');

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((prev) => (prev === msg ? null : prev)), 4000);
  };

  const activeScheduleInfo = useMemo(() => getActivePeriods(schedule), [schedule]);
  const displayPeriods = activeScheduleInfo.periods;
  const editablePeriods =
    timingEditorMode === 'ramadan' ? draftRamadanPeriods : draftNormalPeriods;

  const getSlot = (day: SchoolWeekday, periodId: string): TimetableSlot | undefined => {
    const exact = myTimetable.slots.find((s) => s.day === day && s.periodId === periodId);
    if (exact) return exact;
    // Map Ramadan lesson ordinal cleanly to Normal lesson slot if no Ramadan-specific slot exists
    if (activeScheduleInfo.mode === 'ramadan') {
      const lessonList = schedule.ramadanPeriods.filter((p) => p.kind === 'lesson');
      const idx = lessonList.findIndex((p) => p.id === periodId);
      const normalLessons = schedule.normalPeriods.filter((p) => p.kind === 'lesson');
      const mappedId = idx >= 0 ? normalLessons[idx]?.id : undefined;
      if (mappedId) {
        return myTimetable.slots.find((s) => s.day === day && s.periodId === mappedId);
      }
    }
    return undefined;
  };

  const openSlotEditor = (day: SchoolWeekday, periodId: string) => {
    const existing = getSlot(day, periodId);
    setEditingCell({ day, periodId });
    setSlotDraft({
      className: existing?.className ?? availableClasses[0] ?? '',
      room: existing?.room ?? 'Computing Lab 1',
      note: existing?.note ?? '',
    });
  };

  const handleSaveSlot = () => {
    if (!editingCell) return;
    const filtered = myTimetable.slots.filter(
      (s) => !(s.day === editingCell.day && s.periodId === editingCell.periodId)
    );
    const nextSlots = slotDraft.className
      ? [
          ...filtered,
          {
            day: editingCell.day,
            periodId: editingCell.periodId,
            className: slotDraft.className,
            room: slotDraft.room.trim() || undefined,
            note: slotDraft.note.trim() || undefined,
          },
        ]
      : filtered;
    dataService.saveTeacherTimetable({
      ...myTimetable,
      slots: nextSlots,
    });
    setEditingCell(null);
    flashNotice(`Saved ${editingCell.day} class slot.`);
  };

  const updateDraftPeriodList = (nextList: TimetablePeriod[]) => {
    const reordered = nextList.map((p, idx) => ({ ...p, order: idx }));
    if (timingEditorMode === 'ramadan') {
      setDraftRamadanPeriods(reordered);
    } else {
      setDraftNormalPeriods(reordered);
    }
    setHasUnsavedTimings(true);
  };

  const handleSaveAllTimings = () => {
    const nextSchedule: SchoolBellSchedule = {
      ...schedule,
      normalPeriods: draftNormalPeriods.map((p, idx) => ({ ...p, order: idx })),
      ramadanPeriods: draftRamadanPeriods.map((p, idx) => ({ ...p, order: idx })),
      updatedBy: teacherName,
    };
    dataService.saveBellSchedule(nextSchedule);
    setHasUnsavedTimings(false);
    flashNotice('Saved Normal & Ramadan bell timings. Live timers and lesson plans updated immediately.');
  };

  const handleDiscardTimings = () => {
    setDraftNormalPeriods(schedule.normalPeriods);
    setDraftRamadanPeriods(schedule.ramadanPeriods);
    setHasUnsavedTimings(false);
    flashNotice('Restored last saved bell timings.');
  };

  const handleAddPeriod = (kind: TimetablePeriod['kind']) => {
    const last = editablePeriods[editablePeriods.length - 1];
    const nextStart = last?.endTime ?? '08:00';
    const [h, m] = nextStart.split(':').map(Number);
    const mins = (Number.isFinite(h) ? h : 8) * 60 + (Number.isFinite(m) ? m : 0);
    const dur = kind === 'break' ? 20 : timingEditorMode === 'ramadan' ? 35 : 50;
    const endMins = mins + dur;
    const endStr = `${String(Math.floor(endMins / 60) % 24).padStart(2, '0')}:${String(endMins % 60).padStart(2, '0')}`;
    const lessonCount = editablePeriods.filter((p) => p.kind === 'lesson').length + 1;
    const newPeriod: TimetablePeriod = {
      id: `${timingEditorMode === 'ramadan' ? 'r_' : ''}${kind}_${Date.now()}`,
      label:
        kind === 'break'
          ? 'Break'
          : kind === 'assembly'
            ? 'Assembly'
            : kind === 'registration'
              ? 'Registration'
              : `Period ${lessonCount}${timingEditorMode === 'ramadan' ? ' (Ramadan)' : ''}`,
      kind,
      startTime: nextStart,
      endTime: endStr,
      order: editablePeriods.length,
    };
    updateDraftPeriodList([...editablePeriods, newPeriod]);
    flashNotice(`Added ${newPeriod.label}. Click "Save Timings" to apply.`);
  };

  // Extra #3: Live Timetable-Synced Cover Teacher Pack for Today
  const buildTodaysCoverPackHtml = () => {
    const clock = getQatarClockParts();
    const todayDay: SchoolWeekday = SCHOOL_WEEKDAYS.includes(clock.weekday as SchoolWeekday)
      ? (clock.weekday as SchoolWeekday)
      : 'Sun';
    const rows = displayPeriods
      .map((p) => {
        const slot = p.kind === 'lesson' ? getSlot(todayDay, p.id) : undefined;
        const cs = slot ? db.classStates.find((c) => c.className === slot.className) : undefined;
        const unit = cs ? db.units.find((u) => u.id === cs.activeUnitId) : undefined;
        const lesson = cs ? db.lessons.find((l) => l.id === cs.activeLessonId) : undefined;
        const handover = slot ? handoverNotes[slot.className] : undefined;
        return `
          <tr>
            <td style="padding:8px;border:1px solid #cbd5e1;font-weight:700;">${escapePrintHtml(p.label)}<br/><span style="font-size:11px;color:#475569;">${escapePrintHtml(p.startTime)}–${escapePrintHtml(p.endTime)} (${getPeriodDurationMinutes(p)}m)</span></td>
            <td style="padding:8px;border:1px solid #cbd5e1;font-weight:700;">${slot ? `Class ${escapePrintHtml(slot.className)} (${escapePrintHtml(slot.room || 'Lab')})` : escapePrintHtml(p.kind.toUpperCase())}</td>
            <td style="padding:8px;border:1px solid #cbd5e1;">${
              lesson && unit
                ? `<strong>${escapePrintHtml(unit.title)}</strong> — L${lesson.lessonNumber}: ${escapePrintHtml(lesson.title)}<br/><span style="font-size:11px;">Goal: ${escapePrintHtml(lesson.learningObjective)}</span>`
                : '—'
            }</td>
            <td style="padding:8px;border:1px solid #cbd5e1;font-size:11px;">${
              handover
                ? `Stopped: ${escapePrintHtml(handover.lastStoppedAt || '—')}<br/>Follow-up: ${escapePrintHtml(handover.followUpPupils || '—')}`
                : slot?.note
                  ? escapePrintHtml(slot.note)
                  : 'Standard lab routine'
            }</td>
          </tr>
        `;
      })
      .join('');

    return `
      <div class="hs-body">
        <div class="hs-meta-strip">
          <div class="hs-meta-cell"><span class="hs-meta-label">Teacher</span><span class="hs-meta-val">${escapePrintHtml(teacherName)}</span></div>
          <div class="hs-meta-cell"><span class="hs-meta-label">Day &amp; Date</span><span class="hs-meta-val">${todayDay} (${clock.isoDate})</span></div>
          <div class="hs-meta-cell"><span class="hs-meta-label">Bell Mode</span><span class="hs-meta-val">${activeScheduleInfo.mode === 'ramadan' ? 'Ramadan Timings' : 'Normal Timings'}</span></div>
        </div>
        <h2 class="hs-section-title">Daily Timetable &amp; Cover Teacher Handover Pack</h2>
        <table class="hs-table">
          <thead>
            <tr>
              <th>Period &amp; Time</th>
              <th>Class / Room</th>
              <th>Active Unit &amp; Lesson</th>
              <th>Handover &amp; Support Notes</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="hs-sig-row">
          <div class="hs-sig-box"><span class="hs-sig-label">Prepared By</span><span class="hs-sig-line">${escapePrintHtml(teacherName)}</span></div>
          <div class="hs-sig-box"><span class="hs-sig-label">Cover Teacher Sign-Off</span><span class="hs-sig-line"></span></div>
        </div>
      </div>
    `;
  };

  return (
    <div className="space-y-5">
      {/* Header & Live Countdown Strip */}
      <section className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems-deep">
              <CalendarClock className="h-3.5 w-3.5" />
              Teacher Timetable &amp; Bell Schedule ({activeScheduleInfo.mode === 'ramadan' ? 'Ramadan Active' : 'Normal Active'})
            </span>
            <h2 className="mt-1 font-display text-xl font-extrabold text-ink-primary">
              {teacherName}’s Weekly Schedule &amp; Live Lesson Countdown
            </h2>
            <p className="text-xs text-slate-600">
              Sun–Thu Qatar week with automatic start-to-end lesson countdowns, Normal &amp; Ramadan timings, and 1-click Cover Handover Packs.
            </p>
          </div>

          <div className="studio-btn-row">
            <button
              type="button"
              onClick={() => dataService.setShowLiveTimer(teacherId, !myTimetable.showLiveTimer)}
              className="studio-btn-secondary studio-btn-sm text-xs"
            >
              {myTimetable.showLiveTimer !== false ? (
                <>
                  <EyeOff className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                  <span>Hide Top-Bar Timer</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5 text-strand-systems shrink-0" />
                  <span>Show Top-Bar Timer</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                printHtmlDocument({
                  title: `Cover Pack — ${teacherName} (${new Date().toISOString().slice(0, 10)})`,
                  subtitle: `Daily Timetable & Cover Handover · ${activeScheduleInfo.mode === 'ramadan' ? 'Ramadan Timings' : 'Normal Timings'}`,
                  documentType: 'Cover Teacher Handover Pack',
                  bodyHtml: buildTodaysCoverPackHtml(),
                })
              }
              className="studio-btn-secondary studio-btn-sm text-xs"
            >
              <Printer className="h-3.5 w-3.5 shrink-0" />
              <span>Print Today’s Cover Pack</span>
            </button>

            <SaveToDriveButton
              fileName={`Timetable_Cover_Pack_${teacherName.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.html`}
              getContent={buildTodaysCoverPackHtml}
              category="lesson-plan"
              savedBy={teacherName}
              compact
              label="Save to Drive"
            />
          </div>
        </div>

        {/* Full Live Countdown Preview */}
        <LiveLessonCountdownBar
          teacherId={teacherId}
          projector
          onJumpToClass={onJumpToClass}
        />

        {/* Sub-Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
          <div className="studio-btn-row">
            {(
              [
                { id: 'weekly' as const, label: 'Weekly Grid (Sun–Thu)' },
                { id: 'timings' as const, label: 'Normal & Ramadan Timings' },
                { id: 'handover' as const, label: 'Class Handover Notes' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={
                  subTab === t.id
                    ? 'studio-tab-active studio-btn-md text-xs'
                    : 'studio-tab-inactive studio-btn-md text-xs'
                }
              >
                {t.label}
              </button>
            ))}
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                const next = !schedule.forceRamadanMode;
                dataService.saveBellSchedule({
                  ...schedule,
                  forceRamadanMode: next,
                  updatedBy: teacherName,
                });
                flashNotice(
                  next
                    ? 'Ramadan Timetable FORCED across all teachers & lesson plans.'
                    : 'Switched back to Normal Timetable.'
                );
              }}
              className={`studio-btn-sm inline-flex items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition-colors ${
                schedule.forceRamadanMode
                  ? 'bg-strand-data text-white shadow-xs'
                  : 'border border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100'
              }`}
            >
              {schedule.forceRamadanMode ? (
                <>
                  <Moon className="h-3.5 w-3.5 shrink-0" />
                  <span>Ramadan Timetable: FORCED ON</span>
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 shrink-0" />
                  <span>Force Ramadan Timetable (Admin)</span>
                </>
              )}
            </button>
          )}
        </div>

        {notice && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 inline-flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-700" />
            {notice}
          </div>
        )}
      </section>

      {/* SUB-TAB 1: WEEKLY SUN-THU GRID */}
      {subTab === 'weekly' && (
        <section className="studio-card p-5 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-xs">
            <thead>
              <tr className="bg-canvas text-left">
                <th className="border border-slate-200 px-3 py-2.5 font-extrabold text-slate-700 w-44">
                  Period &amp; Timing
                </th>
                {SCHOOL_WEEKDAYS.map((day) => (
                  <th
                    key={day}
                    className="border border-slate-200 px-3 py-2.5 text-center font-extrabold text-ink-primary"
                  >
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {displayPeriods.map((period) => {
                const dur = getPeriodDurationMinutes(period);
                if (period.kind !== 'lesson') {
                  return (
                    <tr key={period.id} className="bg-amber-50/60">
                      <td className="border border-slate-200 px-3 py-2 font-extrabold text-amber-950">
                        {period.label}
                        <div className="font-mono text-xs font-semibold text-amber-800">
                          {period.startTime}–{period.endTime} ({dur}m)
                        </div>
                      </td>
                      <td
                        colSpan={5}
                        className="border border-slate-200 px-3 py-2 text-center font-bold text-amber-900 uppercase tracking-wider text-xs"
                      >
                        {period.label} · {period.startTime} – {period.endTime}
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={period.id} className="bg-white">
                    <td className="border border-slate-200 px-3 py-2.5 bg-canvas/60">
                      <div className="font-extrabold text-ink-primary">{period.label}</div>
                      <div className="font-mono text-xs text-slate-600">
                        {period.startTime}–{period.endTime} · {dur} min
                      </div>
                    </td>
                    {SCHOOL_WEEKDAYS.map((day) => {
                      const slot = getSlot(day, period.id);
                      const isEditing =
                        editingCell?.day === day && editingCell?.periodId === period.id;

                      return (
                        <td
                          key={`${day}_${period.id}`}
                          className="border border-slate-200 p-2 align-top"
                        >
                          {isEditing ? (
                            <div className="space-y-1.5 rounded-lg border border-strand-systems bg-blue-50/60 p-2">
                              <PrismSelect
                                value={slotDraft.className}
                                onChange={(e) =>
                                  setSlotDraft((d) => ({ ...d, className: e.target.value }))
                                }
                                className="studio-input w-full py-1 px-1.5 text-xs font-bold bg-white"
                              >
                                <option value="">— Free / PPA —</option>
                                {availableClasses.map((c) => (
                                  <option key={c} value={c}>
                                    Class {c}
                                  </option>
                                ))}
                              </PrismSelect>
                              <input aria-label="text input"
                                type="text"
                                value={slotDraft.room}
                                onChange={(e) =>
                                  setSlotDraft((d) => ({ ...d, room: e.target.value }))
                                }
                                placeholder="Room / Lab"
                                className="studio-input w-full py-1 px-1.5 text-xs bg-white"
                              />
                              <input aria-label="text input"
                                type="text"
                                value={slotDraft.note}
                                onChange={(e) =>
                                  setSlotDraft((d) => ({ ...d, note: e.target.value }))
                                }
                                placeholder="Short note"
                                className="studio-input w-full py-1 px-1.5 text-xs bg-white"
                              />
                              <div className="flex justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => setEditingCell(null)}
                                  className="rounded px-2 py-0.5 text-xs font-bold text-slate-600 hover:bg-white"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={handleSaveSlot}
                                  className="rounded bg-strand-systems px-2 py-0.5 text-xs font-bold text-white"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          ) : slot ? (
                            <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-2 space-y-1">
                              <div className="flex items-center justify-between gap-1">
                                <button
                                  type="button"
                                  onClick={() => onJumpToClass?.(slot.className)}
                                  className="font-display text-xs font-extrabold text-strand-systems-deep hover:underline"
                                >
                                  Class {slot.className}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openSlotEditor(day, period.id)}
                                  className="text-xs font-bold text-slate-500 hover:text-strand-systems"
                                >
                                  Edit
                                </button>
                              </div>
                              {slot.room && (
                                <div className="text-xs font-semibold text-slate-600">
                                  {slot.room}
                                </div>
                              )}
                              {slot.note && (
                                <div className="text-xs text-slate-600 line-clamp-2">
                                  {slot.note}
                                </div>
                              )}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openSlotEditor(day, period.id)}
                              className="w-full h-14 rounded-lg border border-dashed border-slate-200 text-xs font-semibold text-slate-400 hover:border-strand-systems hover:text-strand-systems hover:bg-blue-50/30 transition-colors"
                            >
                              + Assign Class
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      {/* SUB-TAB 2: NORMAL & RAMADAN TIMINGS EDITOR */}
      {subTab === 'timings' && (
        <section className="studio-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setTimingEditorMode('normal')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold ${
                  timingEditorMode === 'normal'
                    ? 'bg-strand-systems text-white'
                    : 'bg-canvas text-slate-700 hover:bg-blue-50'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                Normal School Timings ({draftNormalPeriods.length})
              </button>
              <button
                type="button"
                onClick={() => setTimingEditorMode('ramadan')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold ${
                  timingEditorMode === 'ramadan'
                    ? 'bg-strand-data text-white'
                    : 'bg-canvas text-slate-700 hover:bg-amber-50'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                Ramadan Timings ({draftRamadanPeriods.length})
              </button>
            </div>

            {isAdmin && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleAddPeriod('lesson')}
                  className="studio-btn-secondary text-xs px-3 py-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Lesson Period
                </button>
                <button
                  type="button"
                  onClick={() => handleAddPeriod('break')}
                  className="studio-btn-secondary text-xs px-3 py-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Break
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const def = createDefaultBellSchedule();
                    updateDraftPeriodList(
                      timingEditorMode === 'ramadan' ? def.ramadanPeriods : def.normalPeriods
                    );
                    flashNotice(`Loaded Qatar default ${timingEditorMode} timings. Click "Save Timings" to apply.`);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Defaults
                </button>
                <button
                  type="button"
                  onClick={handleSaveAllTimings}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-extrabold text-white transition-colors ${
                    hasUnsavedTimings
                      ? 'bg-strand-programming hover:bg-strand-programming-deep shadow-sm ring-2 ring-emerald-300'
                      : 'bg-strand-systems hover:bg-strand-systems-deep'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                  {hasUnsavedTimings ? 'Save Timings (Unsaved Changes)' : 'Save Timings'}
                </button>
                {hasUnsavedTimings && (
                  <button
                    type="button"
                    onClick={handleDiscardTimings}
                    className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
                  >
                    Discard
                  </button>
                )}
              </div>
            )}
          </div>

          {hasUnsavedTimings && isAdmin && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-950 flex flex-wrap items-center justify-between gap-2">
              <span>You have unsaved timing edits. Click “Save Timings” to store them permanently.</span>
              <button
                type="button"
                onClick={handleSaveAllTimings}
                className="rounded-lg bg-strand-programming px-3 py-1 text-xs font-extrabold text-white hover:bg-strand-programming-deep"
              >
                Save Timings Now
              </button>
            </div>
          )}

          {!isAdmin && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-semibold text-strand-systems-deep">
              Viewing school bell timings in read-only mode. Only an Admin teacher can edit school timings or switch Ramadan mode.
            </div>
          )}

          <div className="space-y-2">
            {editablePeriods.map((p, idx) => (
              <div
                key={p.id}
                className={`grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl border p-2.5 text-xs ${
                  p.kind === 'break' ? 'border-amber-200 bg-amber-50/50' : 'border-slate-200 bg-canvas'
                }`}
              >
                <div className="sm:col-span-4">
                  <input aria-label="text input"
                    type="text"
                    disabled={!isAdmin}
                    value={p.label}
                    onChange={(e) => {
                      const next = editablePeriods.map((item, i) =>
                        i === idx ? { ...item, label: e.target.value } : item
                      );
                      updateDraftPeriodList(next);
                    }}
                    className="studio-input w-full py-1.5 px-2.5 text-xs font-bold bg-white disabled:opacity-75"
                  />
                </div>
                <div className="sm:col-span-2">
                  <PrismSelect
                    disabled={!isAdmin}
                    value={p.kind}
                    onChange={(e) => {
                      const next = editablePeriods.map((item, i) =>
                        i === idx
                          ? { ...item, kind: e.target.value as TimetablePeriod['kind'] }
                          : item
                      );
                      updateDraftPeriodList(next);
                    }}
                    className="studio-input w-full py-1.5 px-2 text-xs font-semibold bg-white disabled:opacity-75"
                  >
                    <option value="lesson">Lesson</option>
                    <option value="break">Break</option>
                    <option value="registration">Registration</option>
                    <option value="assembly">Assembly</option>
                  </PrismSelect>
                </div>
                <div className="sm:col-span-2">
                  <input aria-label="time input"
                    type="time"
                    disabled={!isAdmin}
                    value={p.startTime}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) return;
                      const next = editablePeriods.map((item, i) =>
                        i === idx ? { ...item, startTime: val } : item
                      );
                      updateDraftPeriodList(next);
                    }}
                    className="studio-input w-full py-1.5 px-2 text-xs font-mono bg-white disabled:opacity-75"
                  />
                </div>
                <div className="sm:col-span-2">
                  <input aria-label="time input"
                    type="time"
                    disabled={!isAdmin}
                    value={p.endTime}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) return;
                      const next = editablePeriods.map((item, i) =>
                        i === idx ? { ...item, endTime: val } : item
                      );
                      updateDraftPeriodList(next);
                    }}
                    className="studio-input w-full py-1.5 px-2 text-xs font-mono bg-white disabled:opacity-75"
                  />
                </div>
                <div className="sm:col-span-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-extrabold text-slate-700">
                    <Clock className="h-3 w-3 text-strand-systems" />
                    {getPeriodDurationMinutes(p)} min
                  </span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => updateDraftPeriodList(editablePeriods.filter((_, i) => i !== idx))}
                      aria-label={`Remove ${p.label}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-strand-media-tint hover:text-strand-media"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SUB-TAB 3: CLASS HANDOVER NOTES (EXTRA #5) */}
      {subTab === 'handover' && (
        <section className="studio-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h3 className="font-display text-base font-extrabold text-ink-primary inline-flex items-center gap-2">
                <FileText className="h-4 w-4 text-strand-programming" />
                Class Teaching Handover Notes
              </h3>
              <p className="text-xs text-slate-600">
                Record where each class stopped, which pupils need follow-up, and any lab PC notes — automatically included in Cover Packs.
              </p>
            </div>
            <PrismSelect
              value={activeHandoverClass}
              onChange={(e) => {
                const nextCls = e.target.value;
                setHandoverClass(nextCls);
                const found = handoverNotes[nextCls];
                setHandoverStoppedAt(found?.lastStoppedAt ?? '');
                setHandoverFollowUp(found?.followUpPupils ?? '');
                setHandoverHardware(found?.labHardwareNotes ?? '');
              }}
              className="studio-input py-1.5 px-3 text-xs font-bold"
            >
              {availableClasses.map((c) => (
                <option key={c} value={c}>
                  Class {c}
                </option>
              ))}
            </PrismSelect>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Where Previous Lesson Stopped</label>
              <textarea
                rows={3}
                value={handoverStoppedAt}
                onChange={(e) => setHandoverStoppedAt(e.target.value)}
                placeholder="e.g. Finished Step 2 in Scratch; start next lesson on testing loop speeds."
                className="studio-input w-full p-2.5 text-xs"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Pupils Needing Follow-Up</label>
              <textarea
                rows={3}
                value={handoverFollowUp}
                onChange={(e) => setHandoverFollowUp(e.target.value)}
                placeholder="e.g. Check PC-02 and PC-04 (absent last week — give Starter Scaffold)."
                className="studio-input w-full p-2.5 text-xs"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Lab Hardware / Equipment Notes</label>
              <textarea
                rows={3}
                value={handoverHardware}
                onChange={(e) => setHandoverHardware(e.target.value)}
                placeholder="e.g. Headphones plugged into PCs 1–25; micro:bit tray on Teacher Desk."
                className="studio-input w-full p-2.5 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                if (!activeHandoverClass) return;
                dataService.saveClassHandoverNote({
                  className: activeHandoverClass,
                  lastStoppedAt: handoverStoppedAt.trim(),
                  followUpPupils: handoverFollowUp.trim(),
                  labHardwareNotes: handoverHardware.trim(),
                  updatedBy: teacherName,
                  updatedAt: new Date().toISOString(),
                });
                flashNotice(`Saved handover note for Class ${activeHandoverClass}.`);
              }}
              className="studio-btn-primary text-xs px-4 py-2"
            >
              Save Handover Note
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
