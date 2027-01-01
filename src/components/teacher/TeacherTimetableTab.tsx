import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import {
  Building2,
  CalendarClock,
  Check,
  Clock,
  CloudSun,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Moon,
  Plus,
  Printer,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  AfterSchoolClubRoom,
  AfterSchoolDutyLocation,
  SchoolBellSchedule,
  SchoolWeekday,
  TimetablePeriod,
  TimetableSlot,
  WeatherBreakMode,
} from '../../types/afl';
import { escapePrintHtml, printHtmlDocument } from '../../utils/printHelper';
import {
  AFTER_SCHOOL_CLUB_ROOMS,
  AFTER_SCHOOL_DUTY_LOCATIONS,
  createDefaultBellSchedule,
  getActivePeriods,
  getAfterSchoolClubRoomLabel,
  getAfterSchoolDutyLabel,
  getBreakDutyDisplayForDay,
  getEffectiveBellSchedule,
  getEffectiveWeatherBreakMode,
  getOutdoorZoneLabel,
  getPeriodDurationMinutes,
  getQatarClockParts,
  isBreakOutdoor,
  OUTDOOR_ZONE_NUMBERS,
  SCHOOL_WEEKDAYS,
  WEATHER_BREAK_MODE_META,
} from '../../utils/schoolTimetableEngine';
import { SaveToDriveButton } from '../shared/SaveToDriveButton';
import { LiveLessonCountdownBar } from './LiveLessonCountdownBar';
import { MasterBreakDutyRotaPanel } from './MasterBreakDutyRotaPanel';
import { PrismSelect } from '../shared/PrismSelect';

interface TeacherTimetableTabProps {
  teacherId: string;
  teacherName: string;
  isAdmin: boolean;
  assignedClasses?: string[];
  onJumpToClass?: (className: string) => void;
  initialSubTab?: {
    tab: 'weekly' | 'duty-rota' | 'timings' | 'handover';
    nonce: number;
  } | null;
}

export function TeacherTimetableTab({
  teacherId,
  teacherName,
  isAdmin,
  assignedClasses = [],
  onJumpToClass,
  initialSubTab = null,
}: TeacherTimetableTabProps) {
  const db = useAfLDatabase();
  const schedule = useMemo(
    () => getEffectiveBellSchedule(db.settings.schedule.schoolBellSchedule),
    [db.settings.schedule.schoolBellSchedule]
  );
  const staffAccounts = useMemo(() => dataService.getStaffAccounts(), [db.settings.schedule.staffAccounts]);
  const [selectedStaffId, setSelectedStaffId] = useState<string>(teacherId);
  const activeTargetTeacherId = isAdmin && staffAccounts.some((s) => s.id === selectedStaffId)
    ? selectedStaffId
    : teacherId;
  const activeTargetTeacherName =
    staffAccounts.find((s) => s.id === activeTargetTeacherId)?.displayName ?? teacherName;

  const allTimetables = db.settings.schedule.teacherTimetables ?? {};
  const myTimetable = allTimetables[activeTargetTeacherId] ?? {
    teacherId: activeTargetTeacherId,
    slots: [],
    showLiveTimer: true,
  };
  const handoverNotes = db.settings.schedule.classHandoverNotes ?? {};
  const weatherInfo = useMemo(() => getEffectiveWeatherBreakMode(schedule), [schedule]);
  const weatherMeta = WEATHER_BREAK_MODE_META[weatherInfo.mode];
  const dutiesLockedForUser = Boolean(schedule.lockDutyAllocationByAdmin && !isAdmin);
  const indoorAreas = schedule.indoorDutyAreas ?? ['Classroom', 'Main Hall', 'Computer Lab'];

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

  const [subTab, setSubTab] = useState<'weekly' | 'duty-rota' | 'timings' | 'handover'>(
    initialSubTab?.tab ?? 'weekly'
  );

  useEffect(() => {
    if (!initialSubTab) return;
    if (initialSubTab.tab === 'duty-rota' && !isAdmin) {
      setSubTab('weekly');
      return;
    }
    setSubTab(initialSubTab.tab);
  }, [initialSubTab?.nonce, isAdmin]);
  const [timingEditorMode, setTimingEditorMode] = useState<'normal' | 'ramadan'>(
    schedule.forceRamadanMode ? 'ramadan' : 'normal'
  );
  const [draftNormalPeriods, setDraftNormalPeriods] = useState<TimetablePeriod[]>(
    () => schedule.normalPeriods
  );
  const [draftRamadanPeriods, setDraftRamadanPeriods] = useState<TimetablePeriod[]>(
    () => schedule.ramadanPeriods
  );
  const [draftZoneLabels, setDraftZoneLabels] = useState<Record<number, string>>(
    () => ({ ...(schedule.outdoorZoneLabels ?? {}) })
  );
  const [hasUnsavedTimings, setHasUnsavedTimings] = useState(false);
  const [mobileDay, setMobileDay] = useState<SchoolWeekday>(() => {
    const w = getQatarClockParts().weekday as SchoolWeekday;
    return SCHOOL_WEEKDAYS.includes(w) ? w : 'Sun';
  });

  useEffect(() => {
    if (hasUnsavedTimings) return;
    setDraftNormalPeriods(schedule.normalPeriods);
    setDraftRamadanPeriods(schedule.ramadanPeriods);
    setDraftZoneLabels({ ...(schedule.outdoorZoneLabels ?? {}) });
  }, [schedule, hasUnsavedTimings]);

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

  const handleForceWeatherMode = (mode: WeatherBreakMode, todayOnly = false) => {
    if (!isAdmin) return;
    const todayIso = getQatarClockParts().isoDate;
    dataService.saveBellSchedule({
      ...schedule,
      ...(todayOnly
        ? { todayWeatherOverride: { dateIso: todayIso, mode } }
        : { weatherBreakMode: mode, todayWeatherOverride: null }),
      updatedBy: teacherName,
    });
    flashNotice(
      todayOnly
        ? `Forced "${WEATHER_BREAK_MODE_META[mode].label}" for TODAY (${todayIso}) only.`
        : `Forced school-wide break mode: ${WEATHER_BREAK_MODE_META[mode].label}.`
    );
  };

  const handleUpdateBreakDuty = (
    day: SchoolWeekday,
    breakNumber: 1 | 2,
    outdoor: boolean,
    rawVal: string
  ) => {
    if (dutiesLockedForUser) return;
    const prevDay = myTimetable.breakDuties?.[day] ?? {};
    const nextDay = { ...prevDay };
    if (outdoor) {
      const z = Number(rawVal);
      if (breakNumber === 1) nextDay.break1Zone = z >= 1 && z <= 7 ? z : null;
      else nextDay.break2Zone = z >= 1 && z <= 7 ? z : null;
    } else {
      const area = rawVal === 'none' ? '' : rawVal;
      if (breakNumber === 1) nextDay.break1IndoorArea = area;
      else nextDay.break2IndoorArea = area;
    }
    dataService.saveTeacherTimetable({
      ...myTimetable,
      breakDuties: {
        ...(myTimetable.breakDuties ?? {}),
        [day]: nextDay,
      },
    });
    flashNotice(`Saved ${day} Break ${breakNumber} duty for ${activeTargetTeacherName}.`);
  };

  const handleUpdateAfterSchoolDuty = (day: SchoolWeekday, location: AfterSchoolDutyLocation) => {
    if (dutiesLockedForUser) return;
    dataService.saveTeacherTimetable({
      ...myTimetable,
      afterSchoolDuties: {
        ...(myTimetable.afterSchoolDuties ?? {}),
        [day]: { location },
      },
    });
    flashNotice(`Saved ${day} After-School Duty (${getAfterSchoolDutyLabel(location)}).`);
  };

  const handleUpdateAfterSchoolClub = (patch: {
    enabled?: boolean;
    day?: SchoolWeekday;
    room?: AfterSchoolClubRoom;
    clubName?: string;
    startTime?: string;
    endTime?: string;
  }) => {
    if (dutiesLockedForUser) return;
    const prev = myTimetable.afterSchoolClub ?? {
      enabled: false,
      day: 'Tue' as SchoolWeekday,
      room: 'computer-lab' as AfterSchoolClubRoom,
      clubName: 'Computing & Robotics Club',
      startTime: schedule.afterSchoolClubWindow?.startTime ?? '13:40',
      endTime: schedule.afterSchoolClubWindow?.endTime ?? '14:20',
    };
    dataService.saveTeacherTimetable({
      ...myTimetable,
      afterSchoolClub: { ...prev, ...patch },
    });
    flashNotice(`Updated weekly After-School Club for ${activeTargetTeacherName}.`);
  };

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
      outdoorZoneLabels: draftZoneLabels,
      updatedBy: teacherName,
    };
    dataService.saveBellSchedule(nextSchedule);
    setHasUnsavedTimings(false);
    flashNotice('Saved Normal & Ramadan bell timings and Outdoor Zone labels.');
  };

  const handleDiscardTimings = () => {
    setDraftNormalPeriods(schedule.normalPeriods);
    setDraftRamadanPeriods(schedule.ramadanPeriods);
    setDraftZoneLabels({ ...(schedule.outdoorZoneLabels ?? {}) });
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
    const breakPeriods = displayPeriods.filter((p) => p.kind === 'break');
    const rows = displayPeriods
      .map((p) => {
        const slot = p.kind === 'lesson' ? getSlot(todayDay, p.id) : undefined;
        const cs = slot ? db.classStates.find((c) => c.className === slot.className) : undefined;
        const unit = cs ? db.units.find((u) => u.id === cs.activeUnitId) : undefined;
        const lesson = cs ? db.lessons.find((l) => l.id === cs.activeLessonId) : undefined;
        const handover = slot ? handoverNotes[slot.className] : undefined;
        let dutyText = p.kind.toUpperCase();
        if (p.kind === 'break') {
          const bIdx = breakPeriods.findIndex((bp) => bp.id === p.id);
          const bNum: 1 | 2 = bIdx === 1 ? 2 : 1;
          const duty = getBreakDutyDisplayForDay(schedule, myTimetable, todayDay, bNum);
          dutyText = duty.label;
        }
        return `
          <tr>
            <td style="padding:8px;border:1px solid #cbd5e1;font-weight:700;">${escapePrintHtml(p.label)}<br/><span style="font-size:11px;color:#475569;">${escapePrintHtml(p.startTime)}–${escapePrintHtml(p.endTime)} (${getPeriodDurationMinutes(p)}m)</span></td>
            <td style="padding:8px;border:1px solid #cbd5e1;font-weight:700;">${slot ? `Class ${escapePrintHtml(slot.className)} (${escapePrintHtml(slot.room || 'Lab')})` : escapePrintHtml(dutyText)}</td>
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

    const gateLoc = myTimetable.afterSchoolDuties?.[todayDay]?.location ?? 'none';
    const gateWin = schedule.afterSchoolDutyWindow ?? { startTime: '13:30', endTime: '13:45' };
    const club = myTimetable.afterSchoolClub;
    const hasClubToday = Boolean(club?.enabled && club.day === todayDay);
    const clubWin = `${club?.startTime || schedule.afterSchoolClubWindow?.startTime || '13:40'}–${club?.endTime || schedule.afterSchoolClubWindow?.endTime || '14:20'}`;

    const afterSchoolRows = `
      <tr style="background:#FFFBEB;">
        <td style="padding:8px;border:1px solid #cbd5e1;font-weight:700;">After-School Duty<br/><span style="font-size:11px;color:#92400E;">${escapePrintHtml(gateWin.startTime)}–${escapePrintHtml(gateWin.endTime)}</span></td>
        <td style="padding:8px;border:1px solid #cbd5e1;font-weight:700;">${escapePrintHtml(getAfterSchoolDutyLabel(gateLoc))}</td>
        <td style="padding:8px;border:1px solid #cbd5e1;">Dismissal gate supervision</td>
        <td style="padding:8px;border:1px solid #cbd5e1;font-size:11px;">${gateLoc === 'none' ? 'No gate duty assigned today' : 'Wear high-vis vest at gate'}</td>
      </tr>
      ${
        hasClubToday
          ? `<tr style="background:#F5F3FF;">
              <td style="padding:8px;border:1px solid #cbd5e1;font-weight:700;">After-School Club<br/><span style="font-size:11px;color:#5B21B6;">${escapePrintHtml(clubWin)}</span></td>
              <td style="padding:8px;border:1px solid #cbd5e1;font-weight:700;">${escapePrintHtml(getAfterSchoolClubRoomLabel(club?.room))}</td>
              <td style="padding:8px;border:1px solid #cbd5e1;"><strong>${escapePrintHtml(club?.clubName || 'After-School Club')}</strong></td>
              <td style="padding:8px;border:1px solid #cbd5e1;font-size:11px;">Weekly club register &amp; safe dismissal</td>
            </tr>`
          : ''
      }
    `;

    return `
      <div>
        <div class="hs-meta-strip">
          <span><strong>Teacher:</strong> ${escapePrintHtml(activeTargetTeacherName)}</span>
          <span><strong>Day:</strong> ${todayDay} (${clock.isoDate})</span>
          <span><strong>Schedule Mode:</strong> ${activeScheduleInfo.mode === 'ramadan' ? 'Ramadan Timings' : 'Normal Timings'}</span>
          <span><strong>Weather Break Mode:</strong> ${escapePrintHtml(weatherMeta.label)}${weatherInfo.isTodayOverride ? ' (Today Override)' : ''}</span>
        </div>
        <table>
          <thead>
            <tr>
              <th style="width:18%;">Period &amp; Time</th>
              <th style="width:18%;">Class / Duty</th>
              <th style="width:36%;">Active Unit &amp; Lesson</th>
              <th style="width:28%;">Handover &amp; Support Notes</th>
            </tr>
          </thead>
          <tbody>${rows}${afterSchoolRows}</tbody>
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
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 font-mono text-xs font-extrabold text-strand-systems-deep">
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
              onClick={() => dataService.setShowLiveTimer(activeTargetTeacherId, !myTimetable.showLiveTimer)}
              className="studio-btn-secondary studio-btn-sm"
            >
              {myTimetable.showLiveTimer !== false ? (
                <>
                  <EyeOff className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                  <span>Hide Top-Bar Timer</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5 text-strand-systems" />
                  Show Top-Bar Timer
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                printHtmlDocument({
                  documentType: 'Daily Timetable & Cover Handover Pack',
                  title: `Daily Timetable & Cover Pack — ${teacherName}`,
                  subtitle: `${activeScheduleInfo.mode === 'ramadan' ? 'Ramadan Timings' : 'Normal Timings'} · ${getQatarClockParts().isoDate}`,
                  bodyHtml: buildTodaysCoverPackHtml(),
                  landscape: true,
                })
              }
              className="studio-btn-secondary studio-btn-sm"
            >
              <Printer className="h-3.5 w-3.5 shrink-0" />
              <span>Print Today’s Cover Pack</span>
            </button>

            <SaveToDriveButton
              fileName={`Timetable_Cover_Pack_${teacherName.replace(/\s+/g, '_')}_${getQatarClockParts().isoDate}.html`}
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
          teacherId={activeTargetTeacherId}
          projector
          onJumpToClass={onJumpToClass}
        />

        {/* Weather Break Mode Control Bar (Admin can force school-wide or today-only; teachers see live mode) */}
        <div className="rounded-2xl border border-amber-200 dark:border-amber-800/80 bg-amber-50/60 dark:bg-amber-950/30 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 px-2.5 py-0.5 text-xs font-extrabold text-amber-950 dark:text-amber-200">
                <CloudSun className="h-3.5 w-3.5 text-amber-600" />
                Active Weather Break Policy: {weatherMeta.label}
                {weatherInfo.isTodayOverride && ' (Forced Today Only)'}
              </span>
              {schedule.lockDutyAllocationByAdmin && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 text-white px-2.5 py-0.5 text-xs font-bold">
                  <Lock className="h-3 w-3" />
                  Duties Admin-Locked
                </span>
              )}
            </div>

            {isAdmin && (
              <div className="flex flex-wrap items-center gap-2">
                {weatherInfo.isTodayOverride && (
                  <button
                    type="button"
                    onClick={() => {
                      dataService.saveBellSchedule({
                        ...schedule,
                        todayWeatherOverride: null,
                        updatedBy: teacherName,
                      });
                      flashNotice('Cleared today-only weather override. Restored school-wide break mode.');
                    }}
                    className="studio-btn-secondary studio-btn-sm"
                  >
                    Clear Today Override
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const nextLocked = !schedule.lockDutyAllocationByAdmin;
                    dataService.saveBellSchedule({
                      ...schedule,
                      lockDutyAllocationByAdmin: nextLocked,
                      updatedBy: teacherName,
                    });
                    flashNotice(
                      nextLocked
                        ? 'Locked break & gate duty allocations to Admin only.'
                        : 'Unlocked break & gate duty allocations so teachers can edit their own zones.'
                    );
                  }}
                  className="studio-btn-secondary studio-btn-sm"
                >
                  {schedule.lockDutyAllocationByAdmin ? (
                    <>
                      <Unlock className="h-3.5 w-3.5" />
                      Unlock Duties
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" />
                      Lock Duties (Admin Only)
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {isAdmin ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    'both-inside',
                    'first-outside-second-inside',
                    'both-outside',
                  ] as WeatherBreakMode[]
                ).map((modeKey) => {
                  const active = weatherInfo.mode === modeKey;
                  return (
                    <button
                      key={modeKey}
                      type="button"
                      onClick={() => handleForceWeatherMode(modeKey, false)}
                      className={
                        active
                          ? 'inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-extrabold text-white shadow-xs'
                          : 'inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold text-ink-primary hover:bg-amber-100/70'
                      }
                    >
                      {modeKey === 'both-inside' ? (
                        <Building2 className="h-3.5 w-3.5" />
                      ) : (
                        <CloudSun className="h-3.5 w-3.5" />
                      )}
                      {WEATHER_BREAK_MODE_META[modeKey].label}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => handleForceWeatherMode('both-inside', true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 dark:border-red-700 bg-strand-media-tint dark:bg-red-950/40 px-3 py-1.5 text-xs font-extrabold text-strand-media-deep dark:text-red-200 hover:bg-red-100"
                title="Force indoor breaks for today only (e.g. sandstorm or extreme heat)"
              >
                <Building2 className="h-3.5 w-3.5" />
                Force Indoor Today Only
              </button>
            </div>
          ) : (
            <p className="text-xs text-ink-secondary">{weatherMeta.description}</p>
          )}
        </div>

        {/* Sub-Tabs & Admin Teacher Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-700 pt-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'weekly' as const, label: 'Weekly Grid (Sun–Thu)' },
                ...(isAdmin ? [{ id: 'duty-rota' as const, label: 'Master Duty Rota (All Staff)' }] : []),
                { id: 'timings' as const, label: 'Timings & Zones' },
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

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && staffAccounts.length > 1 && subTab === 'weekly' && (
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-secondary">
                <Users className="h-3.5 w-3.5 text-strand-systems" />
                <span>Teacher:</span>
                <PrismSelect
                  aria-label="Select teacher timetable"
                  value={activeTargetTeacherId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                  className="studio-input py-1 px-2 text-xs font-extrabold"
                >
                  {staffAccounts.filter((s) => s.active).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.displayName}
                    </option>
                  ))}
                </PrismSelect>
              </label>
            )}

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
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                  schedule.forceRamadanMode
                    ? 'bg-strand-data text-slate-950 shadow-xs'
                    : 'border border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100'
                }`}
              >
                {schedule.forceRamadanMode ? (
                  <>
                    <Moon className="h-3.5 w-3.5" />
                    Ramadan Timetable: FORCED ON
                  </>
                ) : (
                  <>
                    <Sun className="h-3.5 w-3.5" />
                    Force Ramadan Timetable (Admin)
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2 text-xs font-bold text-emerald-900 dark:text-emerald-200 inline-flex items-center gap-2"
          >
            <Check className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            {notice}
          </div>
        )}
      </section>

      {/* SUB-TAB 1: WEEKLY SUN-THU GRID */}
      {subTab === 'weekly' && (
        <section className="studio-card p-5 space-y-4">
          {/* Weekly After-School Club Quick Config Strip */}
          <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-2 text-xs font-extrabold text-amber-950 dark:text-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={dutiesLockedForUser}
                  checked={Boolean(myTimetable.afterSchoolClub?.enabled)}
                  onChange={(e) => handleUpdateAfterSchoolClub({ enabled: e.target.checked })}
                  className="rounded border-amber-400"
                />
                <Sparkles className="h-4 w-4 text-amber-600" />
                Weekly After-School Club (Once Weekly · 13:40–14:20)
              </label>
              {activeScheduleInfo.mode === 'ramadan' && schedule.pauseAfterSchoolInRamadan !== false && (
                <span className="rounded-full bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                  Paused during Ramadan timings
                </span>
              )}
            </div>

            {myTimetable.afterSchoolClub?.enabled && (
              <div className="flex flex-wrap items-center gap-2">
                <PrismSelect
                  aria-label="Weekly after-school club day"
                  disabled={dutiesLockedForUser}
                  value={myTimetable.afterSchoolClub.day}
                  onChange={(e) =>
                    handleUpdateAfterSchoolClub({ day: e.target.value as SchoolWeekday })
                  }
                  className="studio-input py-1 px-2 text-xs font-bold"
                >
                  {SCHOOL_WEEKDAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </PrismSelect>
                <PrismSelect
                  aria-label="Weekly after-school club room"
                  disabled={dutiesLockedForUser}
                  value={myTimetable.afterSchoolClub.room}
                  onChange={(e) =>
                    handleUpdateAfterSchoolClub({ room: e.target.value as AfterSchoolClubRoom })
                  }
                  className="studio-input py-1 px-2 text-xs font-bold"
                >
                  {AFTER_SCHOOL_CLUB_ROOMS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </PrismSelect>
                <input
                  type="text"
                  aria-label="Weekly after-school club name"
                  disabled={dutiesLockedForUser}
                  value={myTimetable.afterSchoolClub.clubName ?? ''}
                  onChange={(e) => handleUpdateAfterSchoolClub({ clubName: e.target.value })}
                  placeholder="Club name (e.g. Robotics Club)"
                  className="studio-input py-1 px-2.5 text-xs w-48"
                />
              </div>
            )}
          </div>

          {/* Mobile Day-Tab Card View */}
          <div className="md:hidden space-y-3">
            <div
              className="grid grid-cols-5 gap-1.5 w-full rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/70 p-1"
              role="tablist"
              aria-label="Select timetable weekday"
            >
              {SCHOOL_WEEKDAYS.map((day) => {
                const active = mobileDay === day;
                return (
                  <button
                    key={day}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMobileDay(day)}
                    className={`inline-flex min-h-[42px] w-full items-center justify-center rounded-xl border px-2 py-2 text-xs font-extrabold whitespace-nowrap transition-colors ${
                      active
                        ? 'border-strand-systems bg-strand-systems text-white shadow-xs'
                        : 'border-transparent bg-white dark:bg-slate-800 text-ink-primary hover:border-slate-200 dark:hover:border-slate-700'
                    }`}
                  >
                    <span className="truncate">{day}</span>
                  </button>
                );
              })}
            </div>
            <div className="space-y-2">
              {(() => {
                const breakPeriods = displayPeriods.filter((bp) => bp.kind === 'break');
                return displayPeriods.map((period) => {
                  const dur = getPeriodDurationMinutes(period);
                  if (period.kind === 'break') {
                    const breakIdx = breakPeriods.findIndex((bp) => bp.id === period.id);
                    const breakNum: 1 | 2 = breakIdx === 1 ? 2 : 1;
                    const dutyInfo = getBreakDutyDisplayForDay(schedule, myTimetable, mobileDay, breakNum);
                    return (
                      <div
                        key={`mob-${period.id}`}
                        className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3 flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-extrabold text-amber-950 dark:text-amber-200">{period.label}</div>
                          <div className="font-mono text-amber-800 dark:text-amber-300">
                            {period.startTime}–{period.endTime} ({dur}m)
                          </div>
                        </div>
                        <span className="font-bold text-ink-primary text-right">{dutyInfo.label}</span>
                      </div>
                    );
                  }
                  const slot = myTimetable.slots.find((s) => s.day === mobileDay && s.periodId === period.id);
                  return (
                    <div
                      key={`mob-${period.id}`}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-extrabold text-ink-primary">{period.label}</div>
                        <div className="font-mono text-ink-secondary">
                          {period.startTime}–{period.endTime} ({dur}m)
                        </div>
                      </div>
                      {slot ? (
                        <button
                          type="button"
                          onClick={() => openSlotEditor(mobileDay, period.id)}
                          className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-2.5 py-1.5 text-right font-extrabold text-strand-systems-deep dark:text-blue-200"
                        >
                          <div>{slot.className}</div>
                          <div className="text-xs font-semibold opacity-80">{slot.room || 'Lab'}</div>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openSlotEditor(mobileDay, period.id)}
                          className="rounded-lg border border-dashed border-slate-300 dark:border-slate-600 px-2.5 py-1.5 font-semibold text-ink-secondary hover:border-strand-systems hover:text-strand-systems"
                        >
                          + Assign
                        </button>
                      )}
                    </div>
                  );
                });
              })()}
              <div className="rounded-xl border border-orange-200 dark:border-orange-800 bg-orange-50/70 dark:bg-orange-950/30 p-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-extrabold text-orange-950 dark:text-orange-200">After-School Gate</div>
                  <div className="font-mono text-orange-800 dark:text-orange-300">
                    {schedule.afterSchoolDutyWindow?.startTime ?? '13:30'}–{schedule.afterSchoolDutyWindow?.endTime ?? '13:45'}
                  </div>
                </div>
                <span className="font-bold text-ink-primary">
                  {getAfterSchoolDutyLabel(myTimetable.afterSchoolDuties?.[mobileDay]?.location ?? 'none')}
                </span>
              </div>
              {myTimetable.afterSchoolClub?.enabled && myTimetable.afterSchoolClub.day === mobileDay && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-extrabold text-amber-950 dark:text-amber-200">
                      {myTimetable.afterSchoolClub.clubName || 'After-School Club'}
                    </div>
                    <div className="font-mono text-amber-800 dark:text-amber-300">
                      {myTimetable.afterSchoolClub.startTime ?? '13:40'}–{myTimetable.afterSchoolClub.endTime ?? '14:20'}
                    </div>
                  </div>
                  <span className="font-bold text-amber-900 dark:text-amber-200">
                    {getAfterSchoolClubRoomLabel(myTimetable.afterSchoolClub.room)}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="hidden md:block overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-xs">
            <thead>
              <tr className="bg-canvas dark:bg-slate-800 text-left">
                <th className="border border-slate-200 dark:border-slate-700 px-3 py-2.5 font-extrabold text-ink-primary w-48">
                  Period &amp; Timing
                </th>
                {SCHOOL_WEEKDAYS.map((day) => (
                  <th
                    key={day}
                    className="border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-center font-extrabold text-ink-primary"
                  >
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(() => {
                const breakPeriods = displayPeriods.filter((bp) => bp.kind === 'break');
                return displayPeriods.map((period) => {
                  const dur = getPeriodDurationMinutes(period);
                  if (period.kind === 'break') {
                    const breakIdx = breakPeriods.findIndex((bp) => bp.id === period.id);
                    const breakNum: 1 | 2 = breakIdx === 1 ? 2 : 1;
                    const outdoor = isBreakOutdoor(weatherInfo.mode, breakNum);
                    return (
                      <tr key={period.id} className="bg-amber-50/60 dark:bg-amber-950/25">
                        <td className="border border-slate-200 dark:border-slate-700 px-3 py-2 font-extrabold text-amber-950 dark:text-amber-200">
                          <div className="flex items-center gap-1.5">
                            {outdoor ? (
                              <CloudSun className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                            ) : (
                              <Building2 className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                            )}
                            <span>{period.label}</span>
                          </div>
                          <div className="font-mono text-xs font-semibold text-amber-800 dark:text-amber-300">
                            {period.startTime}–{period.endTime} ({dur}m)
                          </div>
                          <span className="mt-1 inline-block rounded-full bg-white/80 dark:bg-slate-900 px-2 py-0.5 text-xs font-bold text-ink-secondary">
                            {outdoor ? 'Outdoor · Zones 1–7' : 'Indoor Break'}
                          </span>
                        </td>
                        {SCHOOL_WEEKDAYS.map((day) => {
                          const dayDuty = myTimetable.breakDuties?.[day];
                          const currentOutdoorVal =
                            breakNum === 1
                              ? String(dayDuty?.break1Zone ?? '')
                              : String(dayDuty?.break2Zone ?? '');
                          const currentIndoorVal =
                            (breakNum === 1
                              ? dayDuty?.break1IndoorArea
                              : dayDuty?.break2IndoorArea) || 'none';
                          return (
                            <td
                              key={`${day}_${period.id}`}
                              className="border border-slate-200 dark:border-slate-700 p-2 align-middle"
                            >
                              <PrismSelect
                                aria-label={`${day} Break ${breakNum} duty`}
                                disabled={dutiesLockedForUser}
                                value={outdoor ? currentOutdoorVal : currentIndoorVal}
                                onChange={(e) =>
                                  handleUpdateBreakDuty(day, breakNum, outdoor, e.target.value)
                                }
                                className="studio-input w-full py-1.5 px-2 text-xs font-extrabold"
                              >
                                {outdoor ? (
                                  <>
                                    <option value="">— No Duty —</option>
                                    {OUTDOOR_ZONE_NUMBERS.map((z) => (
                                      <option key={z} value={String(z)}>
                                        {getOutdoorZoneLabel(schedule, z)}
                                      </option>
                                    ))}
                                  </>
                                ) : (
                                  <>
                                    <option value="none">Indoor (No Duty)</option>
                                    {indoorAreas.map((area) => (
                                      <option key={area} value={area}>
                                        {area}
                                      </option>
                                    ))}
                                  </>
                                )}
                              </PrismSelect>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  }

                  if (period.kind !== 'lesson') {
                    return (
                      <tr key={period.id} className="bg-slate-50/70 dark:bg-slate-900/50">
                        <td className="border border-slate-200 dark:border-slate-700 px-3 py-2 font-extrabold text-ink-primary">
                          {period.label}
                          <div className="font-mono text-xs font-semibold text-ink-secondary">
                            {period.startTime}–{period.endTime} ({dur}m)
                          </div>
                        </td>
                        <td
                          colSpan={5}
                          className="border border-slate-200 dark:border-slate-700 px-3 py-2 text-center font-bold text-ink-secondary text-xs"
                        >
                          {period.label} · {period.startTime} – {period.endTime}
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={period.id} className="bg-surface">
                      <td className="border border-slate-200 dark:border-slate-700 px-3 py-2.5 bg-canvas/60">
                        <div className="font-extrabold text-ink-primary">{period.label}</div>
                        <div className="font-mono text-xs text-ink-secondary">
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
                            className="border border-slate-200 dark:border-slate-700 p-2 align-top"
                          >
                            {isEditing ? (
                              <div className="space-y-1.5 rounded-lg border border-strand-systems bg-blue-50/60 dark:bg-blue-950/40 p-2">
                                <PrismSelect
                                  aria-label="Assign class to period"
                                  value={slotDraft.className}
                                  onChange={(e) =>
                                    setSlotDraft((d) => ({ ...d, className: e.target.value }))
                                  }
                                  className="studio-input w-full py-1 px-1.5 text-xs font-bold"
                                >
                                  <option value="">— Free / PPA —</option>
                                  {availableClasses.map((c) => (
                                    <option key={c} value={c}>
                                      Class {c}
                                    </option>
                                  ))}
                                </PrismSelect>
                                <input
                                  type="text"
                                  aria-label="Classroom or lab room"
                                  value={slotDraft.room}
                                  onChange={(e) =>
                                    setSlotDraft((d) => ({ ...d, room: e.target.value }))
                                  }
                                  placeholder="Room / Lab"
                                  className="studio-input w-full py-1 px-1.5 text-xs"
                                />
                                <input
                                  type="text"
                                  aria-label="Period note"
                                  value={slotDraft.note}
                                  onChange={(e) =>
                                    setSlotDraft((d) => ({ ...d, note: e.target.value }))
                                  }
                                  placeholder="Short note"
                                  className="studio-input w-full py-1 px-1.5 text-xs"
                                />
                                <div className="flex justify-end gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setEditingCell(null)}
                                    className="rounded px-2 py-0.5 text-xs font-bold text-ink-secondary hover:bg-surface"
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
                              <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30 p-2 space-y-1">
                                <div className="flex items-center justify-between gap-1">
                                  <button
                                    type="button"
                                    onClick={() => onJumpToClass?.(slot.className)}
                                    className="font-display text-xs font-extrabold text-strand-systems-deep dark:text-blue-200 hover:underline"
                                  >
                                    Class {slot.className}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openSlotEditor(day, period.id)}
                                    className="text-xs font-bold text-ink-secondary hover:text-strand-systems"
                                  >
                                    Edit
                                  </button>
                                </div>
                                {slot.room && (
                                  <div className="text-xs font-semibold text-ink-secondary">
                                    {slot.room}
                                  </div>
                                )}
                                {slot.note && (
                                  <div className="text-xs text-ink-secondary line-clamp-2">
                                    {slot.note}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openSlotEditor(day, period.id)}
                                className="w-full h-14 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold text-ink-secondary hover:border-strand-systems hover:text-strand-systems hover:bg-blue-50/30 transition-colors"
                              >
                                + Assign Class
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                });
              })()}

              {/* After-School Gate Duty Row (13:30–13:45) */}
              <tr className="bg-orange-50/60 dark:bg-orange-950/25">
                <td className="border border-slate-200 dark:border-slate-700 px-3 py-2.5 font-extrabold text-orange-950 dark:text-orange-200">
                  <div>After-School Duty</div>
                  <div className="font-mono text-xs font-semibold text-orange-800 dark:text-orange-300">
                    {schedule.afterSchoolDutyWindow?.startTime ?? '13:30'}–
                    {schedule.afterSchoolDutyWindow?.endTime ?? '13:45'} (15m)
                  </div>
                </td>
                {SCHOOL_WEEKDAYS.map((day) => {
                  const gateLoc = myTimetable.afterSchoolDuties?.[day]?.location ?? 'none';
                  return (
                    <td
                      key={`${day}_after_school_duty`}
                      className="border border-slate-200 dark:border-slate-700 p-2 align-middle"
                    >
                      <PrismSelect
                        aria-label={`${day} after-school gate duty`}
                        disabled={dutiesLockedForUser}
                        value={gateLoc}
                        onChange={(e) =>
                          handleUpdateAfterSchoolDuty(day, e.target.value as AfterSchoolDutyLocation)
                        }
                        className="studio-input w-full py-1.5 px-2 text-xs font-extrabold"
                      >
                        {AFTER_SCHOOL_DUTY_LOCATIONS.map((loc) => (
                          <option key={loc.id} value={loc.id}>
                            {loc.label}
                          </option>
                        ))}
                      </PrismSelect>
                    </td>
                  );
                })}
              </tr>

              {/* Weekly After-School Club Row (13:40–14:20) */}
              <tr className="bg-amber-50/50 dark:bg-amber-950/25">
                <td className="border border-slate-200 dark:border-slate-700 px-3 py-2.5 font-extrabold text-amber-950 dark:text-amber-200">
                  <div>After-School Club</div>
                  <div className="font-mono text-xs font-semibold text-amber-800 dark:text-amber-300">
                    {myTimetable.afterSchoolClub?.startTime ?? schedule.afterSchoolClubWindow?.startTime ?? '13:40'}–
                    {myTimetable.afterSchoolClub?.endTime ?? schedule.afterSchoolClubWindow?.endTime ?? '14:20'} (Once weekly)
                  </div>
                </td>
                {SCHOOL_WEEKDAYS.map((day) => {
                  const isClubDay = Boolean(
                    myTimetable.afterSchoolClub?.enabled && myTimetable.afterSchoolClub.day === day
                  );
                  return (
                    <td
                      key={`${day}_after_school_club`}
                      className="border border-slate-200 dark:border-slate-700 p-2 text-center align-middle"
                    >
                      {isClubDay ? (
                        <div className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-100/80 dark:bg-amber-900/50 px-2 py-1.5 text-xs font-extrabold text-amber-950 dark:text-amber-100">
                          <div>{myTimetable.afterSchoolClub?.clubName || 'After-School Club'}</div>
                          <div className="text-xs font-semibold text-amber-800 dark:text-amber-200">
                            {getAfterSchoolClubRoomLabel(myTimetable.afterSchoolClub?.room)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-ink-secondary">—</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
          </div>
        </section>
      )}

      {/* SUB-TAB 1B: ADMIN MASTER BREAK & GATE DUTY ROTA */}
      {subTab === 'duty-rota' && isAdmin && (
        <MasterBreakDutyRotaPanel
          schedule={schedule}
          allTimetables={allTimetables}
          staffAccounts={staffAccounts}
          actorName={teacherName}
          onFlashNotice={flashNotice}
        />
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
                    ? 'bg-strand-data text-slate-950'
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
                  <input aria-label="Item label"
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
                    aria-label={`Period ${idx + 1} type`}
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

          {/* 7 Outdoor Break Zones Custom Names */}
          <div className="border-t border-slate-200 dark:border-slate-700 pt-4 space-y-2.5">
            <div>
              <h3 className="font-display text-sm font-extrabold text-ink-primary">
                7 Outdoor Break Zones (Optional School Area Names)
              </h3>
              <p className="text-xs text-ink-secondary">
                Leave blank to show Zone 1–Zone 7, or enter specific playground / courtyard names. Click “Save Timings” above to apply.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {OUTDOOR_ZONE_NUMBERS.map((z) => (
                <label key={z} className="block space-y-1">
                  <span className="text-xs font-extrabold text-ink-primary">Zone {z}</span>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    aria-label={`Outdoor Zone ${z} label`}
                      value={draftZoneLabels[z] ?? ''}
                    onChange={(e) => {
                      setDraftZoneLabels((prev) => ({ ...prev, [z]: e.target.value }));
                      setHasUnsavedTimings(true);
                    }}
                    placeholder={`e.g. Zone ${z} Courtyard`}
                    className="studio-input w-full py-1.5 px-2.5 text-xs"
                  />
                </label>
              ))}
            </div>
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
              aria-label="Select class for handover notes"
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
