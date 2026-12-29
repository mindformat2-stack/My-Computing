import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronRight,
  Clock,
  Dices,
  Eye,
  Gamepad2,
  Hand,
  Home,
  Inbox,
  LayoutGrid,
  MessageSquare,
  Moon,
  RotateCcw,
  Send,
  ShieldCheck,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { SAMPLE_STUDENT_CODES } from '../../data/seedData';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { PushedFocusSignal, SchoolWeekday, TeacherPlatformControls } from '../../types/afl';
import {
  getAfterSchoolClubRoomLabel,
  getAfterSchoolDutyLabel,
  getBreakDutyDisplayForDay,
  getEffectiveBellSchedule,
  getEffectiveWeatherBreakMode,
  getLivePeriodStatus,
  getQatarClockParts,
  isRamadanTimetableActive,
  isSchoolInSessionNow,
  SCHOOL_WEEKDAYS,
  WEATHER_BREAK_MODE_META,
} from '../../utils/schoolTimetableEngine';
import { PrismExpandable } from '../shared/PrismExpandable';
import { PrismSelect } from '../shared/PrismSelect';
import { EarlyWarningRadarPanel } from './EarlyWarningRadarPanel';
import { InterventionGroupBuilderPanel } from './InterventionGroupBuilderPanel';

interface TeacherTodayDashboardProps {
  teacherId: string;
  teacherName: string;
  isAdmin: boolean;
  assignedClasses: string[];
  onNavigateTab: (tab: string) => void;
  onOpenStudentProfile: (studentCode: string, focusLessonId?: string) => void;
  onOpenInbox: (initial: 'notices' | 'messages') => void;
  onOpenAssistant: () => void;
  onFlashToast: (message: string) => void;
}

const ROOM_SIGNALS: Array<{
  mode: PushedFocusSignal['mode'] | 'normal';
  label: string;
  activeClass: string;
}> = [
  { mode: 'normal', label: 'Normal', activeClass: 'border-slate-800 bg-slate-800 text-white' },
  { mode: 'eyes-front', label: 'Eyes on Board', activeClass: 'border-strand-media-deep bg-strand-media-deep text-white' },
  { mode: 'quiet-coding', label: 'Quiet Coding', activeClass: 'border-strand-programming bg-strand-programming text-white' },
  { mode: 'save-logoff', label: 'Save & Log Off', activeClass: 'border-strand-data bg-strand-data text-white' },
];

type PacingMode = NonNullable<TeacherPlatformControls['guidedStepPacing']>;
const PACING_OPTIONS: Array<{ id: PacingMode; label: string }> = [
  { id: 'self-paced', label: 'Self-Paced' },
  { id: 'step-1', label: 'Step 1' },
  { id: 'step-2', label: 'Step 2' },
  { id: 'step-3', label: 'Step 3' },
  { id: 'step-4', label: 'Step 4' },
  { id: 'step-5', label: 'Step 5' },
];

export function TeacherTodayDashboard({
  teacherId: _teacherId,
  teacherName,
  isAdmin,
  assignedClasses,
  onNavigateTab,
  onOpenStudentProfile,
  onOpenInbox,
  onOpenAssistant,
  onFlashToast,
}: TeacherTodayDashboardProps) {
  const db = useAfLDatabase();
  void db.settings.schedule.uiLayoutSettings;
  const isModern = dataService.getEffectiveDesignTheme('teacher') === 'modern';
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const hasRealStudents = useMemo(
    () => db.students.some((s) => s.active && !SAMPLE_STUDENT_CODES.has(s.code)),
    [db.students]
  );

  const visibleStudents = useMemo(
    () =>
      db.students.filter(
        (s) => s.active && (!hasRealStudents || !SAMPLE_STUDENT_CODES.has(s.code))
      ),
    [db.students, hasRealStudents]
  );

  const allClasses = useMemo(() => {
    const set = new Set<string>();
    for (const s of visibleStudents) {
      if (s.className) set.add(s.className);
    }
    const list = Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    if (!isAdmin && assignedClasses.length > 0) {
      const filtered = list.filter((c) => assignedClasses.includes(c));
      return filtered.length > 0 ? filtered : list;
    }
    return list;
  }, [visibleStudents, isAdmin, assignedClasses]);

  const [selectedClass, setSelectedClass] = useState<string>('');
  useEffect(() => {
    if (allClasses.length > 0 && (!selectedClass || !allClasses.includes(selectedClass))) {
      setSelectedClass(allClasses[0]);
    }
  }, [allClasses, selectedClass]);

  // Fair Equity Cold-Call Picker (Rosenshine Principle 3) — no repeats until everyone has been called
  const [calledCodes, setCalledCodes] = useState<string[]>([]);
  const [pickedStudentCode, setPickedStudentCode] = useState<string | null>(null);
  useEffect(() => {
    setCalledCodes([]);
    setPickedStudentCode(null);
  }, [selectedClass]);

  const classRoster = useMemo(
    () =>
      visibleStudents
        .filter((s) => !selectedClass || s.className === selectedClass)
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [visibleStudents, selectedClass]
  );

  const pickedStudent = useMemo(
    () => (pickedStudentCode ? classRoster.find((s) => s.code === pickedStudentCode) ?? null : null),
    [pickedStudentCode, classRoster]
  );

  const handlePickFairStudent = () => {
    if (classRoster.length === 0) return;
    const calledSet = new Set(calledCodes);
    let pool = classRoster.filter((s) => !calledSet.has(s.code));
    if (pool.length === 0) {
      pool = classRoster;
      setCalledCodes([]);
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setPickedStudentCode(pick.code);
    setCalledCodes((prev) => {
      const base = prev.length >= classRoster.length ? [] : prev;
      return base.includes(pick.code) ? base : [...base, pick.code];
    });
  };

  const bellSchedule = db.settings.schedule.schoolBellSchedule;
  const schoolHours = useMemo(() => isSchoolInSessionNow(bellSchedule, now), [bellSchedule, now]);
  const livePeriod = useMemo(
    () => getLivePeriodStatus(bellSchedule, undefined, now),
    [bellSchedule, now]
  );

  const pushedSignal = db.settings.schedule.pushedFocusSignal ?? null;
  const allowGames = db.settings.schedule.teacherControls?.allowGames !== false;
  const allowMessages = db.settings.schedule.allowStudentMessages !== false;
  const quietModeEnabled = Boolean(
    db.settings.schedule.teacherControls?.quietModeEnabled ?? db.settings.schedule.mutePupilAudio
  );
  const guidedStepPacing: PacingMode =
    db.settings.schedule.teacherControls?.guidedStepPacing ?? 'self-paced';
  const ramadanActive = Boolean(bellSchedule?.forceRamadanMode);

  const handleSetPacing = (next: PacingMode) => {
    dataService.updateTeacherControls({ guidedStepPacing: next });
    onFlashToast(
      next === 'self-paced' || next === 'all-unlocked'
        ? 'Lesson pacing set to Self-Paced (all 6 steps open).'
        : `Class held at ${next.replace('-', ' ').toUpperCase()} (Home Mode stays self-paced).`
    );
  };

  const handleUnlockNextStep = () => {
    const order: PacingMode[] = ['step-1', 'step-2', 'step-3', 'step-4', 'step-5', 'self-paced'];
    const idx = order.indexOf(guidedStepPacing);
    const next = idx >= 0 && idx < order.length - 1 ? order[idx + 1] : 'self-paced';
    handleSetPacing(next);
  };

  const silentHands = useMemo(() => {
    const studentMap = new Map(visibleStudents.map((s) => [s.code, s]));
    const lessonMap = new Map(db.lessons.map((l) => [l.id, l]));
    return db.assessments
      .filter((a) => a.needsHelp && !a.absent)
      .map((a) => ({
        assessment: a,
        student: studentMap.get(a.studentCode),
        lesson: lessonMap.get(a.lessonId),
      }))
      .filter((item) => Boolean(item.student))
      .slice(0, 6);
  }, [db.assessments, visibleStudents, db.lessons]);

  const unreadMessages = useMemo(
    () =>
      (db.settings.schedule.directMessages ?? []).filter(
        (m) => m.sender === 'student' && !m.readByTeacher
      ).length,
    [db.settings.schedule.directMessages]
  );

  const pendingSubmissions = useMemo(
    () =>
      (db.settings.schedule.pupilSubmissions ?? []).filter(
        (sub) => !sub.verifiedByTeacher && (!selectedClass || sub.className === selectedClass)
      ),
    [db.settings.schedule.pupilSubmissions, selectedClass]
  );

  const classPulse = useMemo(() => {
    const pupils = classRoster;
    const total = pupils.length;
    if (total === 0) {
      return { total: 0, securePct: 0, supportPct: 0, submittedPct: 0, needHelpList: [] as typeof pupils };
    }
    const pupilCodes = new Set(pupils.map((p) => p.code));
    const latestByPupil = new Map<string, 'red' | 'amber' | 'green'>();
    for (const a of db.assessments) {
      if (a.absent || !pupilCodes.has(a.studentCode)) continue;
      const cur = latestByPupil.get(a.studentCode);
      if (!cur || a.currentRating === 'red' || (a.currentRating === 'amber' && cur === 'green')) {
        latestByPupil.set(a.studentCode, a.currentRating);
      }
    }
    let green = 0;
    let support = 0;
    const needHelpList: typeof pupils = [];
    for (const p of pupils) {
      const r = latestByPupil.get(p.code);
      if (r === 'green') green += 1;
      else if (r === 'red' || r === 'amber') {
        support += 1;
        needHelpList.push(p);
      }
    }
    const submittedPupils = new Set(
      (db.settings.schedule.pupilSubmissions ?? [])
        .filter((sub) => pupilCodes.has(sub.studentCode))
        .map((sub) => sub.studentCode)
    );
    return {
      total,
      securePct: Math.round((green / total) * 100),
      supportPct: Math.round((support / total) * 100),
      submittedPct: Math.round((submittedPupils.size / total) * 100),
      needHelpList: needHelpList.slice(0, 5),
    };
  }, [classRoster, db.assessments, db.settings.schedule.pupilSubmissions]);

  const handleSetSignal = (mode: PushedFocusSignal['mode'] | 'normal') => {
    if (mode === 'normal') {
      dataService.clearFocusSignal();
      onFlashToast('Room signal cleared (Normal lesson mode).');
      return;
    }
    dataService.pushFocusSignal({
      mode,
      className: selectedClass || undefined,
      allowAtHome: false,
    });
    onFlashToast(`Sent room signal: ${mode.replace('-', ' ')}`);
  };

  const liveRoomControlsBody = (
    <div className="space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <label htmlFor="today-class-picker" className="text-xs font-extrabold text-slate-600">
            Class:
          </label>
          <PrismSelect
            id="today-class-picker"
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="studio-input py-1.5 px-3 text-xs font-extrabold min-w-[116px]"
          >
            {allClasses.length === 0 ? (
              <option value="">All Classes</option>
            ) : (
              allClasses.map((cls) => (
                <option key={cls} value={cls}>
                  Class {cls}
                </option>
              ))
            )}
          </PrismSelect>
          <span className="text-xs font-bold text-slate-500">
            {classRoster.length} pupil{classRoster.length === 1 ? '' : 's'}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold ${
              schoolHours.inSchoolHours
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-amber-50 text-amber-900 border border-amber-200'
            }`}
          >
            <Home className="h-3.5 w-3.5" />
            {schoolHours.inSchoolHours ? 'School Hours' : 'Home Mode'}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenAssistant}
          className="inline-flex min-h-[40px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-strand-systems/30 bg-blue-50 px-3 text-xs font-extrabold text-[#1E3A8A] hover:bg-blue-100"
        >
          <Bot className="h-3.5 w-3.5 text-strand-systems" />
          <span>Teacher Assistant</span>
        </button>
      </div>

      {/* Room Signal Buttons (neat 2×2 grid on mobile) + Quick Toggles */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 border-t border-slate-100 pt-3">
        <div className="space-y-1.5 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-slate-500">
            <Eye className="h-3.5 w-3.5" /> Room Signal
          </span>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 w-full sm:w-auto">
            {ROOM_SIGNALS.map((sig) => {
              const active =
                sig.mode === 'normal' ? !pushedSignal : pushedSignal?.mode === sig.mode;
              return (
                <button
                  key={sig.mode}
                  type="button"
                  onClick={() => handleSetSignal(sig.mode)}
                  className={`min-h-[38px] rounded-xl border px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                    active
                      ? sig.activeClass
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {sig.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => {
              dataService.updateTeacherControls({ allowGames: !allowGames });
              onFlashToast(`Student games ${!allowGames ? 'enabled' : 'paused'}.`);
            }}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold ${
              allowGames
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                : 'border-slate-300 bg-slate-100 text-slate-600'
            }`}
          >
            <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Games {allowGames ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              dataService.setAllowStudentMessages(!allowMessages);
              onFlashToast(`Student messages ${!allowMessages ? 'enabled' : 'paused'}.`);
            }}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold ${
              allowMessages
                ? 'border-blue-300 bg-blue-50 text-blue-900'
                : 'border-slate-300 bg-slate-100 text-slate-600'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Messages {allowMessages ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              dataService.updateTeacherControls({ quietModeEnabled: !quietModeEnabled });
              onFlashToast(`Lab Quiet Mode ${!quietModeEnabled ? 'ON (sounds muted)' : 'OFF'}.`);
            }}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold ${
              quietModeEnabled
                ? 'border-blue-400 bg-[#DCE6FF] text-strand-systems-deep'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {quietModeEnabled ? (
              <VolumeX className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="truncate">{quietModeEnabled ? 'Lab Muted' : 'Sound ON'}</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                dataService.setForceRamadanMode(!ramadanActive, teacherName);
                onFlashToast(`Ramadan timings ${!ramadanActive ? 'turned ON' : 'turned OFF'}.`);
              }}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold ${
                ramadanActive
                  ? 'border-amber-400 bg-amber-100 text-amber-950'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Moon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Ramadan {ramadanActive ? 'ON' : 'OFF'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Lesson Step Pacing Bar (Rosenshine Guided Release) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Lesson Pacing:
          </span>
          <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-1 w-full sm:w-auto">
            {PACING_OPTIONS.map((opt) => {
              const active = guidedStepPacing === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSetPacing(opt.id)}
                  className={`min-h-[34px] rounded-lg border px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                    active
                      ? 'border-strand-systems bg-strand-systems text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
        {guidedStepPacing !== 'self-paced' && guidedStepPacing !== 'all-unlocked' && (
          <button
            type="button"
            onClick={handleUnlockNextStep}
            className="inline-flex min-h-[36px] w-full sm:w-auto items-center justify-center gap-1 rounded-xl bg-strand-programming px-3 text-xs font-extrabold text-white hover:bg-strand-programming-deep shrink-0"
          >
            <span>Unlock Next Step</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );

  const myDutiesSummary = useMemo(() => {
    const effSchedule = getEffectiveBellSchedule(bellSchedule);
    const weather = getEffectiveWeatherBreakMode(effSchedule, now);
    const ramadan = isRamadanTimetableActive(effSchedule, now);
    const qatarDay = getQatarClockParts(now).weekday as SchoolWeekday;
    const isSchoolDay = SCHOOL_WEEKDAYS.includes(qatarDay);
    const myTt = db.settings.schedule.teacherTimetables?.[_teacherId];
    const b1 = isSchoolDay ? getBreakDutyDisplayForDay(effSchedule, myTt, qatarDay, 1, now) : null;
    const b2 = isSchoolDay && !ramadan ? getBreakDutyDisplayForDay(effSchedule, myTt, qatarDay, 2, now) : null;
    const gateLoc = isSchoolDay ? myTt?.afterSchoolDuties?.[qatarDay]?.location : 'none';
    const hasClubToday = Boolean(
      isSchoolDay && myTt?.afterSchoolClub?.enabled && myTt.afterSchoolClub.day === qatarDay
    );
    return {
      isSchoolDay,
      qatarDay,
      ramadan,
      weatherLabel: WEATHER_BREAK_MODE_META[weather.mode].label,
      b1Label: b1?.label ?? 'No duty',
      b2Label: b2?.label ?? 'No duty',
      gateLabel: gateLoc && gateLoc !== 'none' ? getAfterSchoolDutyLabel(gateLoc) : 'No duty',
      clubText:
        hasClubToday && myTt?.afterSchoolClub
          ? `${myTt.afterSchoolClub.clubName || 'After-School Club'} (${getAfterSchoolClubRoomLabel(myTt.afterSchoolClub.room)}, ${myTt.afterSchoolClub.startTime ?? '13:40'}–${myTt.afterSchoolClub.endTime ?? '14:20'})`
          : null,
    };
  }, [bellSchedule, now, db.settings.schedule.teacherTimetables, _teacherId]);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact 1-Row My Duties Today Card */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 shadow-xs flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-extrabold text-[#1E3A8A] dark:text-blue-300">
            <Clock className="h-3.5 w-3.5" />
            My Duties ({myDutiesSummary.qatarDay}):
          </span>
          <span className="rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-2 py-0.5 font-bold text-amber-900 dark:text-amber-200">
            {myDutiesSummary.weatherLabel}
          </span>
          {myDutiesSummary.isSchoolDay ? (
            <>
              <span className="text-ink-secondary">
                <strong className="text-ink-primary">
                  {myDutiesSummary.ramadan ? 'Ramadan Break:' : 'B1:'}
                </strong>{' '}
                {myDutiesSummary.b1Label}
              </span>
              {!myDutiesSummary.ramadan && (
                <span className="text-ink-secondary">
                  <strong className="text-ink-primary">B2:</strong> {myDutiesSummary.b2Label}
                </span>
              )}
              <span className="text-ink-secondary">
                <strong className="text-ink-primary">Gate (13:30–13:45):</strong>{' '}
                {myDutiesSummary.gateLabel}
              </span>
              {myDutiesSummary.clubText && (
                <span className="rounded-full bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 px-2 py-0.5 font-bold text-purple-900 dark:text-purple-200">
                  Club: {myDutiesSummary.clubText}
                </span>
              )}
            </>
          ) : (
            <span className="text-ink-secondary">Weekend — no school duties today</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('timetable')}
          className="text-xs font-extrabold text-strand-systems hover:underline whitespace-nowrap shrink-0"
        >
          Timetable &amp; Duties →
        </button>
      </div>

      {isModern ? (
        <>
          {/* Calm 2-Tile Modern Bento Hero */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <section className="modern-bento-tile lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-strand-systems">
                  <Clock className="h-4 w-4 shrink-0" />
                  <span>
                    {livePeriod?.activePeriod
                      ? `${livePeriod.activePeriod.label} (${livePeriod.activePeriod.startTime}–${livePeriod.activePeriod.endTime})`
                      : livePeriod?.nextPeriod
                        ? `Next: ${livePeriod.nextPeriod.label} at ${livePeriod.nextPeriod.startTime}`
                        : 'No period running right now'}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${
                      schoolHours.inSchoolHours
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-amber-50 text-amber-900 border border-amber-200'
                    }`}
                  >
                    {schoolHours.inSchoolHours ? 'School Hours' : 'Home Mode'}
                  </span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-black text-ink-primary leading-tight">
                  {livePeriod?.activePeriod
                    ? `${livePeriod.activePeriod.label} — ${Math.max(1, Math.ceil(livePeriod.remainingSec / 60))} min left`
                    : `Ready for Class ${selectedClass || 'Computing'}`}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Launch today’s slides &amp; resources or jump straight into live progress monitoring.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateTab('heatmap')}
                  className="studio-btn-primary min-h-[44px] px-4 text-xs"
                >
                  <LayoutGrid className="h-4 w-4" />
                  <span>Open Live Class</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('resources')}
                  className="studio-btn-secondary min-h-[44px] px-4 text-xs"
                >
                  <BookOpen className="h-4 w-4 text-strand-systems" />
                  <span>Resources &amp; Slides</span>
                </button>
              </div>
            </section>

            <section className="modern-bento-tile lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-extrabold text-ink-primary">
                  Live Class Pulse
                </h3>
                <button
                  type="button"
                  onClick={() => onOpenInbox('messages')}
                  className="text-xs font-extrabold text-strand-systems hover:underline whitespace-nowrap"
                >
                  Inbox →
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateTab('heatmap')}
                  className="rounded-xl border border-red-200/80 bg-strand-media-tint/80 p-3 text-left hover:bg-[#FFE1DA] transition-colors"
                >
                  <Hand className="h-4 w-4 text-strand-media-deep mb-1" />
                  <div className="font-display text-xl font-black text-strand-media-deep">{silentHands.length}</div>
                  <div className="text-xs font-bold text-strand-media-deep leading-tight">Silent Hands</div>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenInbox('messages')}
                  className="rounded-xl border border-blue-200/80 bg-blue-50/80 p-3 text-left hover:bg-blue-100 transition-colors"
                >
                  <Inbox className="h-4 w-4 text-strand-systems mb-1" />
                  <div className="font-display text-xl font-black text-[#1E3A8A]">{unreadMessages}</div>
                  <div className="text-xs font-bold text-blue-900 leading-tight">Messages</div>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('heatmap')}
                  className="rounded-xl border border-emerald-200/80 bg-emerald-50/80 p-3 text-left hover:bg-emerald-100 transition-colors"
                >
                  <Send className="h-4 w-4 text-strand-programming mb-1" />
                  <div className="font-display text-xl font-black text-emerald-900">
                    {pendingSubmissions.length}
                  </div>
                  <div className="text-xs font-bold text-emerald-800 leading-tight">To Mark</div>
                </button>
              </div>
              <p className="text-xs font-semibold text-slate-500">
                Class {selectedClass || '—'} · {classRoster.length} active pupil{classRoster.length === 1 ? '' : 's'}
              </p>
            </section>
          </div>

          {/* Collapsible Live Room Controls Drawer */}
          <PrismExpandable
            title={`Live Room Controls · Class ${selectedClass || 'All'}`}
            accent="cobalt"
            defaultOpen={false}
          >
            {liveRoomControlsBody}
          </PrismExpandable>
        </>
      ) : (
        <>
          {/* 1. Classic Live Classroom Control Strip (Mobile-First) */}
          <section className="studio-card p-3.5 sm:p-5 space-y-3.5">
            {liveRoomControlsBody}
          </section>

          {/* 2. Classic Current / Next Lesson Card */}
          <section className="studio-card p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-3.5 border-t-[3px] border-t-[#2554D4]">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-strand-systems">
                <Clock className="h-4 w-4 shrink-0" />
                <span>
                  {livePeriod?.activePeriod
                    ? `${livePeriod.activePeriod.label} (${livePeriod.activePeriod.startTime}–${livePeriod.activePeriod.endTime})`
                    : livePeriod?.nextPeriod
                      ? `Next: ${livePeriod.nextPeriod.label} at ${livePeriod.nextPeriod.startTime}`
                      : 'No period running right now'}
                </span>
              </div>
              <h2 className="font-display text-lg sm:text-xl font-black text-ink-primary">
                {livePeriod?.activePeriod
                  ? `${livePeriod.activePeriod.label} — ${Math.max(1, Math.ceil(livePeriod.remainingSec / 60))} min remaining`
                  : `Ready for Class ${selectedClass || 'Computing'}`}
              </h2>
              <p className="text-xs font-medium text-slate-600">
                Open today’s slides and resources, or jump straight into live student progress.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
              <button
                type="button"
                onClick={() => onNavigateTab('resources')}
                className="studio-btn-secondary min-h-[44px] justify-center px-4 text-xs"
              >
                <BookOpen className="h-4 w-4 text-strand-systems" />
                <span>Resources &amp; Slides</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('heatmap')}
                className="studio-btn-primary min-h-[44px] justify-center px-4 text-xs"
              >
                <LayoutGrid className="h-4 w-4" />
                <span>Live Class View</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        </>
      )}

      {/* 3. Actionable Data & Needs Attention Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Needs Attention Right Now */}
        <section className="studio-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-extrabold text-ink-primary">
              Needs Attention Right Now
            </h3>
            <button
              type="button"
              onClick={() => onOpenInbox('messages')}
              className="text-xs font-extrabold text-strand-systems hover:underline whitespace-nowrap"
            >
              Open Inbox →
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab('heatmap')}
              className="rounded-xl border border-red-200 bg-strand-media-tint/70 p-2.5 sm:p-3 text-left hover:bg-[#FFE1DA] transition-colors"
            >
              <Hand className="h-4 w-4 text-strand-media-deep mb-1" />
              <div className="font-display text-lg sm:text-xl font-black text-strand-media-deep">{silentHands.length}</div>
              <div className="text-xs font-bold text-strand-media-deep leading-tight">Help Hands</div>
            </button>

            <button
              type="button"
              onClick={() => onOpenInbox('messages')}
              className="rounded-xl border border-blue-200 bg-blue-50/70 p-2.5 sm:p-3 text-left hover:bg-blue-100 transition-colors"
            >
              <Inbox className="h-4 w-4 text-strand-systems mb-1" />
              <div className="font-display text-lg sm:text-xl font-black text-[#1E3A8A]">{unreadMessages}</div>
              <div className="text-xs font-bold text-blue-900 leading-tight">Messages</div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('heatmap')}
              className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 sm:p-3 text-left hover:bg-emerald-100 transition-colors"
            >
              <Send className="h-4 w-4 text-strand-programming mb-1" />
              <div className="font-display text-lg sm:text-xl font-black text-emerald-900">
                {pendingSubmissions.length}
              </div>
              <div className="text-xs font-bold text-emerald-800 leading-tight">To Mark</div>
            </button>
          </div>

          {silentHands.length > 0 ? (
            <div className="space-y-1.5 pt-1">
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Raised Silent Hands
              </p>
              {silentHands.map((item) => (
                <button
                  key={`${item.assessment.studentCode}-${item.assessment.objectiveId}`}
                  type="button"
                  onClick={() =>
                    item.student && onOpenStudentProfile(item.student.code, item.lesson?.id)
                  }
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs hover:border-strand-systems hover:bg-blue-50"
                >
                  <span className="font-extrabold text-ink-primary truncate">
                    {item.student?.displayName}{' '}
                    <span className="font-normal text-slate-500">({item.student?.className})</span>
                  </span>
                  <span className="shrink-0 font-bold text-strand-systems">Help →</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 px-3.5 py-2.5 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-strand-programming" />
              <span>No raised help hands right now. Great flow!</span>
            </div>
          )}
        </section>

        {/* Class Pulse (3 Headline Numbers) + Fair Cold-Call Picker */}
        <section className="studio-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-extrabold text-ink-primary">
              Class {selectedClass || 'All'} Pulse
            </h3>
            <div className="flex items-center gap-3 text-xs font-extrabold whitespace-nowrap">
              <button
                type="button"
                onClick={() => onNavigateTab('students')}
                className="text-strand-systems hover:underline"
              >
                Students →
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('kpis-action')}
                className="text-strand-programming hover:underline"
              >
                KPIs →
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5 sm:p-3 text-center">
              <ShieldCheck className="mx-auto h-4 w-4 text-strand-programming mb-1" />
              <div className="font-display text-lg sm:text-2xl font-black text-emerald-900 tabular-nums">
                {classPulse.securePct}%
              </div>
              <div className="text-xs font-bold text-emerald-800 leading-tight">Secure</div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-2.5 sm:p-3 text-center">
              <Users className="mx-auto h-4 w-4 text-[#B45309] mb-1" />
              <div className="font-display text-lg sm:text-2xl font-black text-amber-950 tabular-nums">
                {classPulse.supportPct}%
              </div>
              <div className="text-xs font-bold text-amber-900 leading-tight">Support</div>
            </div>
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-2.5 sm:p-3 text-center">
              <BarChart3 className="mx-auto h-4 w-4 text-strand-systems mb-1" />
              <div className="font-display text-lg sm:text-2xl font-black text-[#1E3A8A] tabular-nums">
                {classPulse.submittedPct}%
              </div>
              <div className="text-xs font-bold text-blue-900 leading-tight">Submitted</div>
            </div>
          </div>

          {/* Fair Equity Cold-Call Picker (Rosenshine Principle 3) */}
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Fair Cold-Call Picker · Called {calledCodes.length}/{classRoster.length}
              </p>
              <p className="font-display text-sm font-black text-ink-primary truncate">
                {pickedStudent ? pickedStudent.displayName : 'Tap Pick Student for questioning'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={classRoster.length === 0}
                onClick={handlePickFairStudent}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-strand-systems px-3 text-xs font-extrabold text-white hover:bg-strand-systems-deep disabled:opacity-50"
              >
                <Dices className="h-3.5 w-3.5" />
                <span>Pick Student</span>
              </button>
              {calledCodes.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCalledCodes([]);
                    setPickedStudentCode(null);
                  }}
                  className="inline-flex min-h-[38px] w-9 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-600 hover:bg-slate-100"
                  title="Reset cold-call tracker"
                  aria-label="Reset cold-call tracker"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {classPulse.needHelpList.length > 0 ? (
            <div className="space-y-1.5 pt-1">
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Who Needs Support Today
              </p>
              <div className="flex flex-wrap gap-1.5">
                {classPulse.needHelpList.map((p) => (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() => onOpenStudentProfile(p.code)}
                    className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-950 hover:bg-amber-100"
                  >
                    {p.displayName}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs font-medium text-slate-600">
              Showing data across {classPulse.total} active pupil{classPulse.total === 1 ? '' : 's'}. Open <strong>Reports → KPIs &amp; Action Plan</strong> for Ofsted/BSO summaries.
            </p>
          )}
        </section>
      </div>

      {/* 4. Proactive Early-Warning & Intervention Radar */}
      <EarlyWarningRadarPanel
        selectedClass={selectedClass || undefined}
        onOpenStudentProfile={onOpenStudentProfile}
        onNavigateTab={onNavigateTab}
      />

      {/* 5. Auto-Grouped Live Lab Intervention & Seating Tables */}
      <InterventionGroupBuilderPanel
        initialClass={selectedClass || undefined}
        onOpenStudentProfile={onOpenStudentProfile}
      />
    </div>
  );
}
