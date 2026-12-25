import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  CheckCircle2,
  Clock,
  Eye,
  Gamepad2,
  Hand,
  Home,
  Inbox,
  LayoutGrid,
  MessageSquare,
  Moon,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { PushedFocusSignal } from '../../types/afl';
import { getLivePeriodStatus, isSchoolInSessionNow } from '../../utils/schoolTimetableEngine';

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
  { mode: 'eyes-front', label: 'Eyes on Board', activeClass: 'border-rose-700 bg-rose-700 text-white' },
  { mode: 'quiet-coding', label: 'Quiet Coding', activeClass: 'border-[#0F8B6D] bg-[#0F8B6D] text-white' },
  { mode: 'save-logoff', label: 'Save & Log Off', activeClass: 'border-[#D98A16] bg-[#D98A16] text-white' },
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
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const allClasses = useMemo(() => {
    const set = new Set<string>();
    for (const s of db.students) {
      if (s.active && s.className) set.add(s.className);
    }
    const list = Array.from(set).sort((a, b) => a.localeCompare(b));
    if (!isAdmin && assignedClasses.length > 0) {
      const filtered = list.filter((c) => assignedClasses.includes(c));
      return filtered.length > 0 ? filtered : list;
    }
    return list;
  }, [db.students, isAdmin, assignedClasses]);

  const [selectedClass, setSelectedClass] = useState<string>('');
  useEffect(() => {
    if (!selectedClass && allClasses.length > 0) {
      setSelectedClass(allClasses[0]);
    }
  }, [allClasses, selectedClass]);

  const bellSchedule = db.settings.schedule.schoolBellSchedule;
  const schoolHours = useMemo(() => isSchoolInSessionNow(bellSchedule, now), [bellSchedule, now]);
  const livePeriod = useMemo(
    () => getLivePeriodStatus(bellSchedule, undefined, now),
    [bellSchedule, now]
  );

  const pushedSignal = db.settings.schedule.pushedFocusSignal ?? null;
  const allowGames = db.settings.schedule.teacherControls?.allowGames !== false;
  const allowMessages = db.settings.schedule.allowStudentMessages !== false;
  const ramadanActive = Boolean(bellSchedule?.forceRamadanMode);

  const silentHands = useMemo(() => {
    const studentMap = new Map(db.students.map((s) => [s.code, s]));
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
  }, [db.assessments, db.students, db.lessons]);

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
    const pupils = db.students.filter(
      (s) => s.active && (!selectedClass || s.className === selectedClass)
    );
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
  }, [db.students, db.assessments, db.settings.schedule.pupilSubmissions, selectedClass]);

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

  return (
    <div className="space-y-5">
      {/* 1. Compact Live Classroom Control Strip */}
      <section className="studio-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <label htmlFor="today-class-picker" className="text-xs font-extrabold text-slate-600">
              Active Class:
            </label>
            <select
              id="today-class-picker"
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="studio-input py-1.5 px-3 text-xs font-extrabold min-w-[120px]"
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
            </select>
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
                schoolHours.inSchoolHours
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-amber-50 text-amber-900 border border-amber-200'
              }`}
            >
              <Home className="h-3.5 w-3.5" />
              {schoolHours.inSchoolHours ? 'School Hours' : 'Home Mode Active'}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenAssistant}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#2554D4]/30 bg-blue-50 px-3 text-xs font-extrabold text-[#1E3A8A] hover:bg-blue-100"
          >
            <Bot className="h-3.5 w-3.5 text-[#2554D4]" />
            <span>Teacher Assistant</span>
          </button>
        </div>

        {/* Room Signal Buttons + Quick Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              <Eye className="h-3.5 w-3.5" /> Room:
            </span>
            {ROOM_SIGNALS.map((sig) => {
              const active =
                sig.mode === 'normal' ? !pushedSignal : pushedSignal?.mode === sig.mode;
              return (
                <button
                  key={sig.mode}
                  type="button"
                  onClick={() => handleSetSignal(sig.mode)}
                  className={`min-h-[36px] rounded-xl border px-3 text-xs font-extrabold transition-colors whitespace-nowrap ${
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

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                dataService.updateTeacherControls({ allowGames: !allowGames });
                onFlashToast(`Student games ${!allowGames ? 'enabled' : 'paused'}.`);
              }}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold ${
                allowGames
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : 'border-slate-300 bg-slate-100 text-slate-600'
              }`}
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              <span>Games {allowGames ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                dataService.setAllowStudentMessages(!allowMessages);
                onFlashToast(`Student messages ${!allowMessages ? 'enabled' : 'paused'}.`);
              }}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold ${
                allowMessages
                  ? 'border-blue-300 bg-blue-50 text-blue-900'
                  : 'border-slate-300 bg-slate-100 text-slate-600'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Messages {allowMessages ? 'ON' : 'OFF'}</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  dataService.setForceRamadanMode(!ramadanActive, teacherName);
                  onFlashToast(`Ramadan timings ${!ramadanActive ? 'turned ON' : 'turned OFF'}.`);
                }}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold ${
                  ramadanActive
                    ? 'border-amber-400 bg-amber-100 text-amber-950'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>Ramadan {ramadanActive ? 'ON' : 'OFF'}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 2. Current / Next Lesson Card */}
      <section className="studio-card p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-l-4 border-l-[#2554D4]">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[#2554D4]">
            <Clock className="h-4 w-4" />
            <span>
              {livePeriod?.activePeriod
                ? `${livePeriod.activePeriod.label} (${livePeriod.activePeriod.startTime}–${livePeriod.activePeriod.endTime})`
                : livePeriod?.nextPeriod
                  ? `Next: ${livePeriod.nextPeriod.label} at ${livePeriod.nextPeriod.startTime}`
                  : 'No period running right now'}
            </span>
          </div>
          <h2 className="font-display text-xl font-black text-[#111827]">
            {livePeriod?.activePeriod
              ? `${livePeriod.activePeriod.label} — ${Math.max(1, Math.ceil(livePeriod.remainingSec / 60))} min remaining`
              : `Ready for Class ${selectedClass || 'Computing'}`}
          </h2>
          <p className="text-xs font-medium text-slate-600">
            Open today’s slides and resources, or jump straight into live student progress.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateTab('resources')}
            className="studio-btn-secondary min-h-[44px] px-4 text-xs"
          >
            <BookOpen className="h-4 w-4 text-[#2554D4]" />
            <span>Resources &amp; Slides</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('heatmap')}
            className="studio-btn-primary min-h-[44px] px-4 text-xs"
          >
            <LayoutGrid className="h-4 w-4" />
            <span>Live Class View</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* 3. Actionable Data & Needs Attention Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Needs Attention Right Now */}
        <section className="studio-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-extrabold text-[#111827]">
              Needs Attention Right Now
            </h3>
            <button
              type="button"
              onClick={() => onOpenInbox('messages')}
              className="text-xs font-extrabold text-[#2554D4] hover:underline"
            >
              Open Inbox →
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab('heatmap')}
              className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-left hover:bg-rose-100 transition-colors"
            >
              <Hand className="h-4 w-4 text-rose-700 mb-1" />
              <div className="font-display text-xl font-black text-rose-900">{silentHands.length}</div>
              <div className="text-[11px] font-bold text-rose-800">Help Hands</div>
            </button>

            <button
              type="button"
              onClick={() => onOpenInbox('messages')}
              className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-left hover:bg-blue-100 transition-colors"
            >
              <Inbox className="h-4 w-4 text-[#2554D4] mb-1" />
              <div className="font-display text-xl font-black text-[#1E3A8A]">{unreadMessages}</div>
              <div className="text-[11px] font-bold text-blue-900">Messages</div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('heatmap')}
              className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-left hover:bg-emerald-100 transition-colors"
            >
              <Send className="h-4 w-4 text-[#0F8B6D] mb-1" />
              <div className="font-display text-xl font-black text-emerald-900">
                {pendingSubmissions.length}
              </div>
              <div className="text-[11px] font-bold text-emerald-800">To Mark</div>
            </button>
          </div>

          {silentHands.length > 0 ? (
            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                Raised Silent Hands
              </p>
              {silentHands.map((item) => (
                <button
                  key={`${item.assessment.studentCode}-${item.assessment.objectiveId}`}
                  type="button"
                  onClick={() =>
                    item.student && onOpenStudentProfile(item.student.code, item.lesson?.id)
                  }
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs hover:border-[#2554D4] hover:bg-blue-50"
                >
                  <span className="font-extrabold text-[#111827] truncate">
                    {item.student?.displayName}{' '}
                    <span className="font-normal text-slate-500">({item.student?.className})</span>
                  </span>
                  <span className="shrink-0 font-bold text-[#2554D4]">Help →</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 px-3.5 py-2.5 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F8B6D]" />
              <span>No raised help hands right now. Great flow!</span>
            </div>
          )}
        </section>

        {/* Class Pulse (3 Headline Numbers) */}
        <section className="studio-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-extrabold text-[#111827]">
              Class {selectedClass || 'All'} Pulse
            </h3>
            <div className="flex items-center gap-3 text-xs font-extrabold">
              <button
                type="button"
                onClick={() => onNavigateTab('students')}
                className="text-[#2554D4] hover:underline"
              >
                Students →
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('kpis-action')}
                className="text-[#0F8B6D] hover:underline"
              >
                KPIs →
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-center">
              <ShieldCheck className="mx-auto h-4 w-4 text-[#0F8B6D] mb-1" />
              <div className="font-display text-2xl font-black text-emerald-900 tabular-nums">
                {classPulse.securePct}%
              </div>
              <div className="text-[11px] font-bold text-emerald-800">Secure (Green)</div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-center">
              <Users className="mx-auto h-4 w-4 text-[#B45309] mb-1" />
              <div className="font-display text-2xl font-black text-amber-950 tabular-nums">
                {classPulse.supportPct}%
              </div>
              <div className="text-[11px] font-bold text-amber-900">Need Support</div>
            </div>
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-center">
              <BarChart3 className="mx-auto h-4 w-4 text-[#2554D4] mb-1" />
              <div className="font-display text-2xl font-black text-[#1E3A8A] tabular-nums">
                {classPulse.submittedPct}%
              </div>
              <div className="text-[11px] font-bold text-blue-900">Submitted</div>
            </div>
          </div>

          {classPulse.needHelpList.length > 0 ? (
            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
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
    </div>
  );
}
