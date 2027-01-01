import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  Dices,
  Eye,
  Gamepad2,
  Hand,
  HelpCircle,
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
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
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
import { computeLiveClassMisconceptions } from '../../utils/misconceptionRadarEngine';
import { resolveLiveRoomTimetableState } from '../../utils/timetableLessonResolver';
import { formatClassDisplayName } from '../../utils/classHouseNames';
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
  syncedClass?: string;
  onSelectClass?: (className: string, isFollowingTimetable: boolean) => void;
}

const ROOM_SIGNALS: Array<{
  mode: PushedFocusSignal['mode'] | 'normal';
  label: string;
  activeClass: string;
}> = [
  { mode: 'normal', label: 'Normal', activeClass: 'border-slate-800 bg-slate-800 text-white' },
  { mode: 'eyes-front', label: 'Eyes on Board', activeClass: 'border-strand-media-deep bg-strand-media-deep text-white' },
  { mode: 'quiet-coding', label: 'Quiet Coding', activeClass: 'border-strand-programming bg-strand-programming text-white' },
  { mode: 'save-logoff', label: 'Save & Log Off', activeClass: 'border-strand-data bg-strand-data text-slate-950' },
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
  teacherId,
  teacherName,
  isAdmin,
  assignedClasses,
  onNavigateTab,
  onOpenStudentProfile,
  onOpenInbox,
  onOpenAssistant,
  onFlashToast,
  syncedClass,
  onSelectClass,
}: TeacherTodayDashboardProps) {
  const db = useAfLDatabase();
  void db.settings.schedule.uiLayoutSettings;
  const isModern = dataService.getEffectiveDesignTheme('teacher') === 'modern';
  const [now, setNow] = useState<Date>(() => new Date());
  const [activeTodaySection, setActiveTodaySection] = useState<
    'pulse' | 'controls' | 'radar' | 'groups'
  >('pulse');
  const quickGuideStorageKey = `mycomputing_teacher_quickguide_v1_${teacherId}`;
  const [quickGuideDismissed, setQuickGuideDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(quickGuideStorageKey) === '1';
    } catch {
      return false;
    }
  });

  const handleToggleQuickGuide = (dismissed: boolean) => {
    setQuickGuideDismissed(dismissed);
    try {
      window.localStorage.setItem(quickGuideStorageKey, dismissed ? '1' : '0');
    } catch {
      // Ignore storage restrictions
    }
  };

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
  const [isFollowingTimetable, setIsFollowingTimetable] = useState<boolean>(true);

  const bellSchedule = db.settings.schedule.schoolBellSchedule;
  const schoolHours = useMemo(() => isSchoolInSessionNow(bellSchedule, now), [bellSchedule, now]);

  const timetableState = useMemo(
    () =>
      resolveLiveRoomTimetableState({
        db,
        teacherId,
        isAdmin,
        assignedClasses,
        selectedClass,
        now,
      }),
    [db, teacherId, isAdmin, assignedClasses, selectedClass, now]
  );

  const livePeriod = timetableState.livePeriod;

  useEffect(() => {
    if (syncedClass && allClasses.includes(syncedClass)) {
      if (selectedClass !== syncedClass) {
        setSelectedClass(syncedClass);
      }
      setIsFollowingTimetable(syncedClass === timetableState.timetableSuggestedClass);
      return;
    }
    const suggested = timetableState.timetableSuggestedClass;
    if (isFollowingTimetable && suggested && allClasses.includes(suggested)) {
      if (selectedClass !== suggested) {
        setSelectedClass(suggested);
      }
      return;
    }
    if (allClasses.length > 0 && (!selectedClass || !allClasses.includes(selectedClass))) {
      setSelectedClass(allClasses[0]);
    }
  }, [syncedClass, allClasses, selectedClass, isFollowingTimetable, timetableState.timetableSuggestedClass]);

  const misconceptionRadar = useMemo(
    () => (selectedClass ? computeLiveClassMisconceptions(db, selectedClass, 3) : null),
    [db, selectedClass]
  );

  const handleCopyPlenaryScript = async () => {
    if (!misconceptionRadar) return;
    try {
      await navigator.clipboard.writeText(misconceptionRadar.whiteboardPlenaryScript);
      onFlashToast(`Copied 60-second mini-plenary script for Class ${misconceptionRadar.className}.`);
    } catch {
      onFlashToast('Mini-plenary script ready on screen.');
    }
  };

  const handleSelectClass = (nextClass: string) => {
    const following = Boolean(
      timetableState.timetableSuggestedClass &&
        nextClass === timetableState.timetableSuggestedClass
    );
    setSelectedClass(nextClass);
    setIsFollowingTimetable(following);
    onSelectClass?.(nextClass, following);
  };

  const handleFollowTimetableClass = () => {
    const target = timetableState.timetableSuggestedClass;
    if (!target) return;
    setIsFollowingTimetable(true);
    if (allClasses.includes(target)) {
      setSelectedClass(target);
      onSelectClass?.(target, true);
    }
  };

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

  const activeLessonInfo = timetableState.selectedClassLesson;
  const liveSlot = timetableState.liveClassSlot;
  const nextSlot = timetableState.nextClassSlot;
  const isViewingLiveTimetableClass = Boolean(
    liveSlot && selectedClass && selectedClass === liveSlot.slot.className
  );
  const matchingTimetableSlot = isViewingLiveTimetableClass
    ? liveSlot?.slot ?? null
    : nextSlot && selectedClass === nextSlot.slot.className
      ? nextSlot.slot
      : null;

  const activeLessonTitle = activeLessonInfo?.lesson
    ? `${activeLessonInfo.unit?.unitNumber ? `Unit ${activeLessonInfo.unit.unitNumber} · ` : ''}Lesson ${activeLessonInfo.lesson.lessonNumber}: ${activeLessonInfo.lesson.title}`
    : activeLessonInfo?.unit
      ? `${activeLessonInfo.unit.unitNumber ? `Unit ${activeLessonInfo.unit.unitNumber}: ` : ''}${activeLessonInfo.unit.title}`
      : 'No lesson mapped for this class yet';

  const activeLessonMeta = [
    activeLessonInfo?.unit?.title,
    activeLessonInfo?.term,
    activeLessonInfo?.weekLabel,
  ]
    .filter(Boolean)
    .join(' · ');

  const timetableScheduleSummary = (() => {
    if (isViewingLiveTimetableClass && liveSlot) {
      return `${liveSlot.period.label} (${liveSlot.period.startTime}–${liveSlot.period.endTime})${liveSlot.slot.room ? ` · ${liveSlot.slot.room}` : ''} · ${liveSlot.remainingMin} min left`;
    }
    if (liveSlot && selectedClass && selectedClass !== liveSlot.slot.className) {
      return `Timetable now: ${liveSlot.period.label} · Class ${liveSlot.slot.className}${liveSlot.slot.room ? ` (${liveSlot.slot.room})` : ''} (${liveSlot.period.startTime}–${liveSlot.period.endTime})`;
    }
    if (timetableState.status === 'break-or-free' && livePeriod.activePeriod) {
      const currentLabel =
        livePeriod.activePeriod.kind === 'lesson'
          ? `${livePeriod.activePeriod.label} — Free / PPA (${livePeriod.activePeriod.startTime}–${livePeriod.activePeriod.endTime})`
          : `${livePeriod.activePeriod.label} (${livePeriod.activePeriod.startTime}–${livePeriod.activePeriod.endTime})`;
      if (nextSlot) {
        return `${currentLabel} · Next: ${nextSlot.isToday ? '' : `${nextSlot.day} `}${nextSlot.period.label} (${nextSlot.period.startTime}) · Class ${nextSlot.slot.className}${nextSlot.slot.room ? ` · ${nextSlot.slot.room}` : ''}`;
      }
      return currentLabel;
    }
    if (nextSlot) {
      return `Next on timetable: ${nextSlot.isToday ? 'Today' : nextSlot.day} ${nextSlot.period.label} (${nextSlot.period.startTime}–${nextSlot.period.endTime}) · Class ${nextSlot.slot.className}${nextSlot.slot.room ? ` · ${nextSlot.slot.room}` : ''}`;
    }
    return 'No weekly timetable slots configured yet';
  })();

  const liveRoomShortStatus =
    isViewingLiveTimetableClass && liveSlot
      ? `Live · ${liveSlot.remainingMin}m left`
      : nextSlot
        ? `Next ${nextSlot.isToday ? nextSlot.period.startTime : `${nextSlot.day} ${nextSlot.period.startTime}`}`
        : `Class ${selectedClass || 'All'} controls`;

  const liveRoomControlsBody = (
    <div className="space-y-3.5">
      {/* Timetable-Synced Current Lesson Banner */}
      <div
        className={`rounded-xl border p-3 sm:p-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 ${
          isViewingLiveTimetableClass
            ? 'border-emerald-200 bg-emerald-50'
            : 'border-blue-200 bg-blue-50/80'
        }`}
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold">
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-extrabold ${
                isViewingLiveTimetableClass
                  ? 'bg-emerald-700 text-white'
                  : liveSlot
                    ? 'bg-amber-100 text-amber-950 border border-amber-300'
                    : 'bg-strand-systems text-white'
              }`}
            >
              <CalendarClock className="h-3 w-3 shrink-0" />
              <span>
                {isViewingLiveTimetableClass
                  ? 'Current Timetable Lesson'
                  : liveSlot
                    ? 'Manual Class View'
                    : nextSlot
                      ? 'Timetable Lesson'
                      : 'Calendar Lesson'}
              </span>
            </span>
            <span className="text-slate-700 font-bold">{timetableScheduleSummary}</span>
            {(activeLessonInfo?.source === 'forced-class' ||
              activeLessonInfo?.source === 'forced-year') && (
              <span className="rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-xs font-extrabold text-amber-900">
                Override Active
              </span>
            )}
          </div>

          <div className="flex items-start gap-2 min-w-0">
            <BookOpen className="h-4 w-4 text-strand-systems shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="font-display text-sm font-black text-ink-primary leading-snug">
                {activeLessonTitle}
              </p>
              {activeLessonMeta && (
                <p className="text-xs font-bold text-slate-600">{activeLessonMeta}</p>
              )}
              {activeLessonInfo?.lesson?.learningObjective && (
                <p className="text-xs font-medium text-slate-600 line-clamp-2 mt-0.5">
                  {activeLessonInfo.lesson.learningObjective}
                </p>
              )}
              {matchingTimetableSlot?.note && (
                <p className="text-xs font-bold text-strand-systems-deep mt-0.5">
                  Timetable note: {matchingTimetableSlot.note}
                </p>
              )}
            </div>
          </div>
        </div>

        <div
          className={`shrink-0 w-full sm:w-auto ${
            timetableState.timetableSuggestedClass &&
            selectedClass !== timetableState.timetableSuggestedClass
              ? 'grid grid-cols-2 gap-2 sm:flex sm:items-center'
              : 'flex items-center'
          }`}
        >
          {timetableState.timetableSuggestedClass &&
            selectedClass !== timetableState.timetableSuggestedClass && (
              <button
                type="button"
                onClick={handleFollowTimetableClass}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-strand-systems px-3 text-xs font-extrabold text-white hover:bg-strand-systems-deep whitespace-nowrap"
              >
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {liveSlot
                    ? `Follow ${liveSlot.slot.className}`
                    : `Class ${timetableState.timetableSuggestedClass}`}
                </span>
              </button>
            )}
          <button
            type="button"
            onClick={() => onNavigateTab('timetable')}
            className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-extrabold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <CalendarClock className="h-3.5 w-3.5 text-strand-systems shrink-0" />
            <span className="truncate">
              {timetableState.hasTimetableSlots ? 'Timetable' : 'Set Up Timetable'}
            </span>
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <label htmlFor="today-class-picker" className="text-xs font-extrabold text-slate-600">
            Class:
          </label>
          <PrismSelect
            id="today-class-picker"
            value={selectedClass}
            onChange={(e) => handleSelectClass(e.target.value)}
            className="studio-input min-h-[44px] py-1.5 px-3 text-xs font-extrabold min-w-[120px]"
          >
            {allClasses.length === 0 ? (
              <option value="">All Classes</option>
            ) : (
              allClasses.map((cls) => (
                <option key={cls} value={cls}>
                  Class {formatClassDisplayName(cls)}
                  {liveSlot?.slot.className === cls ? ' (Live)' : ''}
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
            <Home className="h-3.5 w-3.5 shrink-0" />
            <span>{schoolHours.inSchoolHours ? 'School Hours' : 'Home Mode'}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenAssistant}
          className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-strand-systems/30 bg-blue-50 px-3.5 text-xs font-extrabold text-strand-systems-deep hover:bg-blue-100"
        >
          <Bot className="h-3.5 w-3.5 text-strand-systems shrink-0" />
          <span>Teacher Assistant</span>
        </button>
      </div>

      {/* Room Signal Buttons (symmetrical 2×2 grid on mobile) + Quick Toggles */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-t border-slate-100 pt-3">
        <div className="space-y-1.5 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:gap-1.5">
          <span className="me-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <Eye className="h-3.5 w-3.5" /> Room Signal
          </span>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 sm:gap-1.5 w-full sm:w-auto">
            {ROOM_SIGNALS.map((sig) => {
              const active =
                sig.mode === 'normal' ? !pushedSignal : pushedSignal?.mode === sig.mode;
              return (
                <button
                  key={sig.mode}
                  type="button"
                  onClick={() => handleSetSignal(sig.mode)}
                  className={`inline-flex min-h-[44px] items-center justify-center rounded-xl border px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                    active
                      ? sig.activeClass
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{sig.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 sm:gap-1.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => {
              dataService.updateTeacherControls({ allowGames: !allowGames });
              onFlashToast(`Student games ${!allowGames ? 'enabled' : 'paused'}.`);
            }}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold ${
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
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold ${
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
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold ${
              quietModeEnabled
                ? 'border-blue-400 bg-strand-systems-tint text-strand-systems-deep'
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
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold ${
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-t border-slate-100 pt-3">
        <div className="space-y-1.5 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:gap-1.5 w-full sm:w-auto">
          <span className="me-1 block sm:inline text-xs font-semibold text-slate-600 dark:text-slate-300">
            Lesson Pacing:
          </span>
          <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-2 sm:gap-1.5 w-full sm:w-auto">
            {PACING_OPTIONS.map((opt) => {
              const active = guidedStepPacing === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSetPacing(opt.id)}
                  className={`inline-flex min-h-[44px] items-center justify-center rounded-xl sm:rounded-lg border px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                    active
                      ? 'border-strand-systems bg-strand-systems text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
        {guidedStepPacing !== 'self-paced' && guidedStepPacing !== 'all-unlocked' && (
          <button
            type="button"
            onClick={handleUnlockNextStep}
            className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1 rounded-xl bg-strand-programming px-3.5 text-xs font-extrabold text-white hover:bg-strand-programming-deep shrink-0"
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
    const myTt = db.settings.schedule.teacherTimetables?.[teacherId];
    const b1 = isSchoolDay ? getBreakDutyDisplayForDay(effSchedule, myTt, qatarDay, 1, now) : null;
    const b2 = isSchoolDay && !ramadan ? getBreakDutyDisplayForDay(effSchedule, myTt, qatarDay, 2, now) : null;
    const gateLoc = isSchoolDay ? myTt?.afterSchoolDuties?.[qatarDay]?.location : 'none';
    const hasClubToday = Boolean(
      isSchoolDay && myTt?.afterSchoolClub?.enabled && myTt.afterSchoolClub.day === qatarDay
    );
    const gateWindowLabel = ramadan
      ? '12:35–12:50'
      : `${effSchedule.afterSchoolDutyWindow?.startTime ?? '13:30'}–${effSchedule.afterSchoolDutyWindow?.endTime ?? '13:45'}`;
    return {
      isSchoolDay,
      qatarDay,
      ramadan,
      weatherLabel: WEATHER_BREAK_MODE_META[weather.mode].label,
      b1Label: b1?.label ?? 'No duty',
      b2Label: b2?.label ?? 'No duty',
      gateWindowLabel,
      gateLabel: gateLoc && gateLoc !== 'none' ? getAfterSchoolDutyLabel(gateLoc) : 'No duty',
      clubPausedRamadan: Boolean(hasClubToday && ramadan),
      clubText:
        hasClubToday && !ramadan && myTt?.afterSchoolClub
          ? `${myTt.afterSchoolClub.clubName || 'After-School Club'} (${getAfterSchoolClubRoomLabel(myTt.afterSchoolClub.room)}, ${myTt.afterSchoolClub.startTime ?? effSchedule.afterSchoolClubWindow?.startTime ?? '13:40'}–${myTt.afterSchoolClub.endTime ?? effSchedule.afterSchoolClubWindow?.endTime ?? '14:20'})`
          : null,
    };
  }, [bellSchedule, now, db.settings.schedule.teacherTimetables, teacherId]);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact 1-Row My Duties Today Card */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 shadow-xs flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-bold text-strand-systems-deep dark:text-blue-300">
            <Clock className="h-3.5 w-3.5" />
            My Duties ({myDutiesSummary.qatarDay})
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
          <span className="font-semibold text-amber-900 dark:text-amber-200">
            {myDutiesSummary.weatherLabel}
          </span>
          {myDutiesSummary.isSchoolDay ? (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span className="text-ink-secondary">
                <strong className="text-ink-primary">
                  {myDutiesSummary.ramadan ? 'Ramadan Break:' : 'B1:'}
                </strong>{' '}
                {myDutiesSummary.b1Label}
              </span>
              {!myDutiesSummary.ramadan && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                  <span className="text-ink-secondary">
                    <strong className="text-ink-primary">B2:</strong> {myDutiesSummary.b2Label}
                  </span>
                </>
              )}
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span className="text-ink-secondary">
                <strong className="text-ink-primary">Gate ({myDutiesSummary.gateWindowLabel}):</strong>{' '}
                {myDutiesSummary.gateLabel}
              </span>
              {myDutiesSummary.clubText && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                  <span className="font-semibold text-amber-900 dark:text-amber-200">
                    Club: {myDutiesSummary.clubText}
                  </span>
                </>
              )}
              {myDutiesSummary.clubPausedRamadan && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    Club paused (Ramadan)
                  </span>
                </>
              )}
            </>
          ) : (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span className="text-ink-secondary">Weekend — no school duties today</span>
            </>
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

      {/* Start Teaching in 60 Seconds — Dismissible Quick-Guide for Cover & New Staff */}
      {!quickGuideDismissed ? (
        <section
          aria-label="Start teaching in 60 seconds quick guide"
          className="surface-elevated border-strand-systems/25 bg-strand-systems-tint/60 dark:bg-slate-900/90 p-3.5 sm:p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-strand-systems text-white shrink-0 shadow-xs">
                <HelpCircle className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-sm font-extrabold tracking-tight text-ink-primary leading-tight">
                  Start Teaching in 60 Seconds
                </h2>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Three fast steps for daily lessons or cover classes — dismiss any time.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleToggleQuickGuide(true)}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-strand-systems hover:text-strand-systems-deep"
              aria-label="Dismiss 60-second quick guide"
            >
              <X className="h-3.5 w-3.5" />
              <span>Dismiss</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab('timetable')}
              className="flex min-h-[48px] items-start gap-2.5 rounded-xl border border-b-2 border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-800/90 p-3 text-start transition-all duration-150 hover:border-strand-systems active:translate-y-[1px]"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-strand-systems-tint font-mono text-xs font-black text-strand-systems-deep">
                1
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-ink-primary">
                  Confirm Class &amp; Lesson
                </span>
                <span className="block text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {selectedClass
                    ? `Class ${selectedClass} active · Check timetable`
                    : 'Verify class & period on timetable'}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('resources')}
              className="flex min-h-[48px] items-start gap-2.5 rounded-xl border border-b-2 border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-800/90 p-3 text-start transition-all duration-150 hover:border-strand-programming active:translate-y-[1px]"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-strand-programming-tint font-mono text-xs font-black text-strand-programming-deep">
                2
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-ink-primary">
                  Launch Projector Slides
                </span>
                <span className="block text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Open slide deck, demo script &amp; vocab
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('heatmap')}
              className="flex min-h-[48px] items-start gap-2.5 rounded-xl border border-b-2 border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-800/90 p-3 text-start transition-all duration-150 hover:border-strand-data active:translate-y-[1px]"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-strand-data-tint font-mono text-xs font-black text-strand-data-deep">
                3
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-ink-primary">
                  Open Live Heatmap &amp; Mark
                </span>
                <span className="block text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Track silent hands &amp; verify RAG greens
                </span>
              </span>
            </button>
          </div>
        </section>
      ) : (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => handleToggleQuickGuide(false)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-600 hover:border-strand-systems hover:text-strand-systems-deep"
          >
            <HelpCircle className="h-3.5 w-3.5 text-strand-systems" />
            <span>Show 60-Second Quick Guide</span>
          </button>
        </div>
      )}

      {isModern ? (
        <>
          {/* Calm 2-Tile Modern Bento Hero */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <section className="surface-elevated modern-bento-tile lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-strand-systems dark:text-blue-300">
                  <Clock className="h-4 w-4 shrink-0" />
                  <span>
                    {liveSlot
                      ? `${liveSlot.period.label} (${liveSlot.period.startTime}–${liveSlot.period.endTime}) · Class ${liveSlot.slot.className}${liveSlot.slot.room ? ` · ${liveSlot.slot.room}` : ''}`
                      : livePeriod?.activePeriod
                        ? `${livePeriod.activePeriod.label} (${livePeriod.activePeriod.startTime}–${livePeriod.activePeriod.endTime})`
                        : nextSlot
                          ? `Next: ${nextSlot.isToday ? '' : `${nextSlot.day} `}${nextSlot.period.label} at ${nextSlot.period.startTime} · Class ${nextSlot.slot.className}`
                          : livePeriod?.nextPeriod
                            ? `Next: ${livePeriod.nextPeriod.label} at ${livePeriod.nextPeriod.startTime}`
                            : 'No period running right now'}
                  </span>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                  <span
                    className={`text-xs font-semibold ${
                      schoolHours.inSchoolHours
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {schoolHours.inSchoolHours ? 'School Hours' : 'Home Mode'}
                  </span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-ink-primary leading-tight tabular-nums">
                  {liveSlot
                    ? `Class ${liveSlot.slot.className} — ${liveSlot.remainingMin} min left`
                    : livePeriod?.activePeriod
                      ? `${livePeriod.activePeriod.label} — ${Math.max(1, Math.ceil(livePeriod.remainingSec / 60))} min left`
                      : `Ready for Class ${selectedClass || 'Computing'}`}
                </h2>
                <p className="text-sm font-semibold leading-relaxed text-slate-700 dark:text-slate-300">
                  {activeLessonInfo?.lesson
                    ? `${activeLessonTitle}${activeLessonMeta ? ` · ${activeLessonMeta}` : ''}`
                    : 'Launch today’s slides & resources or jump straight into live progress monitoring.'}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 lg:gap-3 w-full">
                <button
                  type="button"
                  onClick={() => onNavigateTab('heatmap')}
                  className="tactile-btn-primary w-full justify-center px-4 py-2 text-xs sm:text-sm font-extrabold whitespace-nowrap"
                >
                  <LayoutGrid className="h-4 w-4 shrink-0" />
                  <span className="truncate">Open Live Class</span>
                  <ArrowRight className="h-4 w-4 shrink-0 hidden sm:inline" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('resources')}
                  className="tactile-btn-secondary w-full justify-center px-4 py-2 text-xs sm:text-sm font-extrabold whitespace-nowrap"
                >
                  <BookOpen className="h-4 w-4 text-strand-systems dark:text-blue-300 shrink-0" />
                  <span className="truncate">Resources &amp; Slides</span>
                </button>
              </div>
            </section>

            <section className="surface-elevated modern-bento-tile lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-extrabold tracking-tight text-ink-primary">
                  Live Class Pulse
                </h3>
                <button
                  type="button"
                  onClick={() => onOpenInbox('messages')}
                  className="text-xs font-extrabold text-strand-systems dark:text-blue-300 hover:underline whitespace-nowrap"
                >
                  Inbox →
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 tabular-nums">
                <button
                  type="button"
                  onClick={() => onNavigateTab('heatmap')}
                  className="rounded-xl border border-b-2 border-red-200/90 dark:border-red-800 bg-strand-media-tint/80 dark:bg-red-950/50 p-3 text-start transition-all duration-150 hover:bg-strand-media-tint active:translate-y-[1px]"
                >
                  <Hand className="h-4 w-4 text-strand-media-deep dark:text-red-300 mb-1" />
                  <div className="font-mono text-xl font-black text-strand-media-deep dark:text-red-200">{silentHands.length}</div>
                  <div className="text-xs font-bold text-strand-media-deep dark:text-red-200 leading-tight">Silent Hands</div>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenInbox('messages')}
                  className="rounded-xl border border-b-2 border-blue-200/90 dark:border-blue-800 bg-blue-50/80 dark:bg-blue-950/50 p-3 text-start transition-all duration-150 hover:bg-blue-100 dark:hover:bg-blue-900/50 active:translate-y-[1px]"
                >
                  <Inbox className="h-4 w-4 text-strand-systems dark:text-blue-300 mb-1" />
                  <div className="font-mono text-xl font-black text-strand-systems-deep dark:text-blue-200">{unreadMessages}</div>
                  <div className="text-xs font-bold text-blue-900 dark:text-blue-200 leading-tight">Messages</div>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('heatmap')}
                  className="rounded-xl border border-b-2 border-emerald-200/90 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/50 p-3 text-start transition-all duration-150 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 active:translate-y-[1px]"
                >
                  <Send className="h-4 w-4 text-strand-programming dark:text-emerald-300 mb-1" />
                  <div className="font-mono text-xl font-black text-emerald-900 dark:text-emerald-200">
                    {pendingSubmissions.length}
                  </div>
                  <div className="text-xs font-bold text-emerald-800 dark:text-emerald-200 leading-tight">To Mark</div>
                </button>
              </div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                Class {selectedClass || '—'} · {classRoster.length} active pupil{classRoster.length === 1 ? '' : 's'}
              </p>
            </section>
          </div>

          {/* Clickable Interactive Section Switcher: Tap a section button to show its focused content */}
          <nav
            aria-label="Teacher Today sections"
            className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 lg:gap-3 w-full"
          >
            {(
              [
                {
                  id: 'pulse' as const,
                  label: 'Help Hands & Pulse',
                  subtitle: `${classPulse.securePct}% Secure · Cold-Call`,
                  badge: silentHands.length + unreadMessages,
                  icon: Hand,
                },
                {
                  id: 'controls' as const,
                  label: 'Live Room Controls',
                  subtitle: liveRoomShortStatus,
                  badge: 0,
                  icon: Eye,
                },
                {
                  id: 'radar' as const,
                  label: 'Misconception Radar',
                  subtitle: `${misconceptionRadar?.openBugCount ?? 0} open bugs`,
                  badge: misconceptionRadar?.openBugCount ?? 0,
                  icon: BarChart3,
                },
                {
                  id: 'groups' as const,
                  label: 'Intervention & Groups',
                  subtitle: 'Alerts & Lab Tables',
                  badge: 0,
                  icon: Users,
                },
              ] as const
            ).map((sec) => {
              const Icon = sec.icon;
              const active = activeTodaySection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveTodaySection(sec.id)}
                  aria-pressed={active}
                  className={`group flex min-h-[56px] items-center justify-between gap-2 rounded-2xl border border-b-2 px-3.5 py-3 text-start transition-all duration-150 active:translate-y-[1px] ${
                    active
                      ? 'border-strand-systems bg-strand-systems text-white dark:border-blue-500 dark:bg-blue-600 dark:text-white shadow-sm'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-ink-primary hover:border-strand-systems/50 hover:bg-strand-systems-tint/30'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-strand-systems-tint text-strand-systems'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <span className="block font-display text-xs sm:text-sm font-extrabold truncate">
                        {sec.label}
                      </span>
                      <span
                        className={`block text-xs truncate ${
                          active ? 'text-blue-100 dark:text-blue-50' : 'text-ink-secondary'
                        }`}
                      >
                        {sec.subtitle}
                      </span>
                    </div>
                  </div>
                  {sec.badge > 0 && (
                    <span
                      className={`inline-flex h-6 min-w-[24px] shrink-0 items-center justify-center rounded-full px-1.5 font-mono text-xs font-extrabold ${
                        active
                          ? 'bg-white text-strand-systems-deep dark:text-blue-900'
                          : 'bg-strand-media dark:bg-red-700 text-white'
                      }`}
                    >
                      {sec.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {activeTodaySection === 'controls' && (
            <motion.section
              key="today-sec-controls"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="studio-card p-4 sm:p-5 space-y-3.5"
            >
              {liveRoomControlsBody}
            </motion.section>
          )}
        </>
      ) : (
        <>
          {/* 2. Classic Current / Next Lesson Card */}
          <section className="surface-elevated p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-3.5 border-t-[3px] border-t-strand-systems">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-strand-systems dark:text-blue-300">
                <Clock className="h-4 w-4 shrink-0" />
                <span>
                  {liveSlot
                    ? `${liveSlot.period.label} (${liveSlot.period.startTime}–${liveSlot.period.endTime}) · Class ${liveSlot.slot.className}${liveSlot.slot.room ? ` · ${liveSlot.slot.room}` : ''}`
                    : livePeriod?.activePeriod
                      ? `${livePeriod.activePeriod.label} (${livePeriod.activePeriod.startTime}–${livePeriod.activePeriod.endTime})`
                      : nextSlot
                        ? `Next: ${nextSlot.isToday ? '' : `${nextSlot.day} `}${nextSlot.period.label} at ${nextSlot.period.startTime} · Class ${nextSlot.slot.className}`
                        : livePeriod?.nextPeriod
                          ? `Next: ${livePeriod.nextPeriod.label} at ${livePeriod.nextPeriod.startTime}`
                          : 'No period running right now'}
                </span>
              </div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-ink-primary tabular-nums">
                {liveSlot
                  ? `Class ${liveSlot.slot.className} — ${liveSlot.remainingMin} min remaining`
                  : livePeriod?.activePeriod
                    ? `${livePeriod.activePeriod.label} — ${Math.max(1, Math.ceil(livePeriod.remainingSec / 60))} min remaining`
                    : `Ready for Class ${selectedClass || 'Computing'}`}
              </h2>
              <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
                {activeLessonInfo?.lesson
                  ? `${activeLessonTitle}${activeLessonMeta ? ` · ${activeLessonMeta}` : ''}`
                  : 'Open today’s slides and resources, or jump straight into live student progress.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 lg:gap-3 w-full md:flex md:w-auto md:items-center shrink-0">
              <button
                type="button"
                onClick={() => onNavigateTab('resources')}
                className="tactile-btn-secondary w-full md:w-auto md:min-w-[172px] justify-center px-4 py-2 text-xs font-extrabold whitespace-nowrap"
              >
                <BookOpen className="h-4 w-4 text-strand-systems dark:text-blue-300 shrink-0" />
                <span className="truncate">Resources &amp; Slides</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('heatmap')}
                className="tactile-btn-primary w-full md:w-auto md:min-w-[172px] justify-center px-4 py-2 text-xs font-extrabold whitespace-nowrap"
              >
                <LayoutGrid className="h-4 w-4 shrink-0" />
                <span className="truncate">Live Class View</span>
                <ArrowRight className="h-4 w-4 shrink-0 hidden sm:inline" />
              </button>
            </div>
          </section>

          {/* Clickable Interactive Section Switcher (Classic Mode) */}
          <nav
            aria-label="Teacher Today sections"
            className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 lg:gap-3 w-full"
          >
            {(
              [
                { id: 'pulse' as const, label: 'Help Hands & Pulse', badge: silentHands.length + unreadMessages, icon: Hand },
                { id: 'controls' as const, label: 'Live Room Controls', badge: 0, icon: Eye },
                { id: 'radar' as const, label: 'Misconception Radar', badge: misconceptionRadar?.openBugCount ?? 0, icon: BarChart3 },
                { id: 'groups' as const, label: 'Intervention & Groups', badge: 0, icon: Users },
              ] as const
            ).map((sec) => {
              const Icon = sec.icon;
              const active = activeTodaySection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveTodaySection(sec.id)}
                  aria-pressed={active}
                  className={`inline-flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-b-2 px-4 py-2 text-start text-xs font-extrabold whitespace-nowrap transition-all ${
                    active
                      ? 'border-strand-systems bg-strand-systems text-white dark:border-blue-500 dark:bg-blue-600 dark:text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-ink-primary hover:border-strand-systems/50'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{sec.label}</span>
                  </span>
                  {sec.badge > 0 && (
                    <span
                      className={`inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full px-1.5 font-mono text-xs font-extrabold ${
                        active
                          ? 'bg-white text-strand-systems-deep dark:text-blue-900'
                          : 'bg-strand-media dark:bg-red-700 text-white'
                      }`}
                    >
                      {sec.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {activeTodaySection === 'controls' && (
            <section className="studio-card p-3.5 sm:p-5 space-y-3.5">
              {liveRoomControlsBody}
            </section>
          )}
        </>
      )}

      {/* 3. Actionable Data & Needs Attention Grid (Shown when Help Hands & Pulse is selected) */}
      {activeTodaySection === 'pulse' && (
      <motion.div
        key="today-sec-pulse"
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="grid grid-cols-1 lg:grid-cols-2 gap-4"
      >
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
              className="rounded-xl border border-red-200 bg-strand-media-tint/70 p-2.5 sm:p-3 text-start hover:bg-strand-media-tint transition-colors"
            >
              <Hand className="h-4 w-4 text-strand-media-deep mb-1" />
              <div className="font-display text-lg sm:text-xl font-black text-strand-media-deep">{silentHands.length}</div>
              <div className="text-xs font-bold text-strand-media-deep leading-tight">Help Hands</div>
            </button>

            <button
              type="button"
              onClick={() => onOpenInbox('messages')}
              className="rounded-xl border border-blue-200 bg-blue-50/70 p-2.5 sm:p-3 text-start hover:bg-blue-100 transition-colors"
            >
              <Inbox className="h-4 w-4 text-strand-systems mb-1" />
              <div className="font-display text-lg sm:text-xl font-black text-strand-systems-deep">{unreadMessages}</div>
              <div className="text-xs font-bold text-blue-900 leading-tight">Messages</div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('heatmap')}
              className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 sm:p-3 text-start hover:bg-emerald-100 transition-colors"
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
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Raised Silent Hands
              </p>
              {silentHands.map((item) => (
                <button
                  key={`${item.assessment.studentCode}-${item.assessment.objectiveId}`}
                  type="button"
                  onClick={() =>
                    item.student && onOpenStudentProfile(item.student.code, item.lesson?.id)
                  }
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-start text-xs hover:border-strand-systems hover:bg-blue-50"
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
              <Users className="mx-auto h-4 w-4 text-strand-data-deep mb-1" />
              <div className="font-display text-lg sm:text-2xl font-black text-amber-950 tabular-nums">
                {classPulse.supportPct}%
              </div>
              <div className="text-xs font-bold text-amber-900 leading-tight">Support</div>
            </div>
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-2.5 sm:p-3 text-center">
              <BarChart3 className="mx-auto h-4 w-4 text-strand-systems mb-1" />
              <div className="font-display text-lg sm:text-2xl font-black text-strand-systems-deep tabular-nums">
                {classPulse.submittedPct}%
              </div>
              <div className="text-xs font-bold text-blue-900 leading-tight">Submitted</div>
            </div>
          </div>

          {/* Fair Equity Cold-Call Picker (Rosenshine Principle 3) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Fair Cold-Call Picker · Called {calledCodes.length}/{classRoster.length}
              </p>
              <p className="font-display text-sm font-black text-ink-primary truncate">
                {pickedStudent ? pickedStudent.displayName : 'Tap Pick Student for questioning'}
              </p>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
              <button
                type="button"
                disabled={classRoster.length === 0}
                onClick={handlePickFairStudent}
                className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl bg-strand-systems px-3.5 text-xs font-extrabold text-white hover:bg-strand-systems-deep disabled:opacity-50"
              >
                <Dices className="h-3.5 w-3.5 shrink-0" />
                <span>Pick Student</span>
              </button>
              {calledCodes.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCalledCodes([]);
                    setPickedStudentCode(null);
                  }}
                  className="inline-flex h-11 w-11 sm:h-[38px] sm:w-9 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-600 hover:bg-slate-100"
                  title="Reset cold-call tracker"
                  aria-label="Reset cold-call tracker"
                >
                  <RotateCcw className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                </button>
              )}
            </div>
          </div>

          {classPulse.needHelpList.length > 0 ? (
            <div className="space-y-1.5 pt-1">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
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
      </motion.div>
      )}

      {/* 3b. Live Class Misconception Radar (Shown when Misconception Radar button is clicked) */}
      {activeTodaySection === 'radar' && misconceptionRadar && (
        <motion.section
          key="today-sec-radar"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          aria-label="Live Class Misconception Radar"
          className="studio-card p-4 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-slate-800">
            <div>
              <p className="text-xs font-semibold text-strand-data-deep dark:text-amber-300">
                Responsive teaching · Live Bug Journal Radar
              </p>
              <h2 className="font-display text-base sm:text-lg font-bold text-ink-primary">
                Live Class {misconceptionRadar.className} Misconception Radar
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                {misconceptionRadar.openBugCount} open{' '}
                {misconceptionRadar.openBugCount === 1 ? 'bug' : 'bugs'}
              </span>
              {misconceptionRadar.topClusters.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleCopyPlenaryScript()}
                  className="studio-btn-secondary min-h-[44px] px-3 text-xs"
                >
                  Copy 60s Mini-Plenary
                </button>
              )}
            </div>
          </div>

          {misconceptionRadar.topClusters.length === 0 ? (
            <p className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
              No unresolved misconceptions logged in Class {misconceptionRadar.className} right now. As pupils complete checks and mini-games, shared sticking points appear here automatically for a 60-second whiteboard fix.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {misconceptionRadar.topClusters.map((cluster, idx) => (
                <article
                  key={cluster.key}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-strand-data-tint border border-strand-data/30 px-2 py-0.5 font-mono text-xs font-extrabold text-strand-data-deep">
                      #{idx + 1} · {cluster.affectedPupilCount}{' '}
                      {cluster.affectedPupilCount === 1 ? 'pupil' : 'pupils'} ({cluster.classSharePct}%)
                    </span>
                    <span className="text-xs font-semibold text-slate-500 truncate">
                      {cluster.lessonTitle}
                    </span>
                  </div>
                  <p className="font-bold text-ink-primary leading-snug">
                    {cluster.questionPrompt}
                  </p>
                  {cluster.correctAnswer && (
                    <p className="rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-1 font-semibold text-emerald-900">
                      Model fix: {cluster.correctAnswer}
                    </p>
                  )}
                  <p className="text-xs text-slate-600">
                    Pupils: {cluster.affectedPupilNames.slice(0, 5).join(', ')}
                    {cluster.affectedPupilNames.length > 5
                      ? ` +${cluster.affectedPupilNames.length - 5}`
                      : ''}
                  </p>
                </article>
              ))}
            </div>
          )}
        </motion.section>
      )}
      {activeTodaySection === 'radar' && !misconceptionRadar && (
        <motion.section
          key="today-sec-radar-empty"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          aria-label="Live Class Misconception Radar"
          className="studio-card p-4 sm:p-6 space-y-1.5"
        >
          <h2 className="font-display text-sm sm:text-base font-bold text-ink-primary">
            Misconception Radar Ready
          </h2>
          <p className="text-xs sm:text-sm font-normal text-ink-secondary leading-relaxed">
            Select an active KS2 class above to track live Bug Journal sticking points and generate a 60-second whiteboard mini-plenary.
          </p>
        </motion.section>
      )}

      {/* 4 & 5. Intervention Radar & Auto-Grouped Tables (Shown when Intervention & Groups button is clicked) */}
      {activeTodaySection === 'groups' && (
        <motion.div
          key="today-sec-groups"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="space-y-4"
        >
          <EarlyWarningRadarPanel
            selectedClass={selectedClass || undefined}
            onOpenStudentProfile={onOpenStudentProfile}
            onNavigateTab={onNavigateTab}
          />
          <InterventionGroupBuilderPanel
            initialClass={selectedClass || undefined}
            onOpenStudentProfile={onOpenStudentProfile}
          />
        </motion.div>
      )}
    </div>
  );
}
