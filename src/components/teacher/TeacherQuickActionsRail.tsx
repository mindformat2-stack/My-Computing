import {
  Clock,
  Eye,
  Hand,
  Home,
  Laptop,
  LayoutGrid,
  LayoutPanelLeft,
  LogOut,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  ClassOutOfHoursOverride,
  OutOfHoursAccessMode,
  PushedFocusSignal,
} from '../../types/afl';
import { getLivePeriodStatus, isSchoolInSessionNow } from '../../utils/schoolTimetableEngine';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { PrismSelect } from '../shared/PrismSelect';

interface TeacherQuickActionsRailProps {
  onOpenStudentProfile: (studentCode: string, focusLessonId?: string) => void;
  onCloseMobile?: () => void;
  onFlashToast?: (message: string) => void;
  isDrawer?: boolean;
}

const FOCUS_OPTIONS: Array<{
  mode: PushedFocusSignal['mode'];
  label: string;
  activeClass: string;
}> = [
  {
    mode: 'eyes-front',
    label: 'Eyes on Board',
    activeClass: 'border-rose-700 bg-rose-700 text-white',
  },
  {
    mode: 'quiet-coding',
    label: 'Quiet Coding',
    activeClass: 'border-[#0F8B6D] bg-[#0F8B6D] text-white',
  },
  {
    mode: 'save-logoff',
    label: 'Save & Log Off',
    activeClass: 'border-[#D98A16] bg-[#D98A16] text-white',
  },
];

function formatExpiryTime(iso?: string): string {
  if (!iso) return 'End of lesson';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'End of lesson';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function TeacherQuickActionsRail({
  onOpenStudentProfile,
  onCloseMobile,
  onFlashToast,
  isDrawer = false,
}: TeacherQuickActionsRailProps) {
  const db = useAfLDatabase();
  const [now, setNow] = useState<Date>(() => new Date());
  const [focusScopeClass, setFocusScopeClass] = useState<string>('');
  const [allowAtHome, setAllowAtHome] = useState<boolean>(false);
  const [selectedOverrideClass, setSelectedOverrideClass] = useState<string>('');

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const activeClasses = useMemo(() => {
    const set = new Set<string>();
    for (const s of db.students) {
      if (s.active && s.className) set.add(s.className);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [db.students]);

  useEffect(() => {
    if (!selectedOverrideClass && activeClasses.length > 0) {
      setSelectedOverrideClass(activeClasses[0]);
    }
  }, [activeClasses, selectedOverrideClass]);

  const bellSchedule = db.settings.schedule.schoolBellSchedule;
  const schoolHoursStatus = useMemo(
    () => isSchoolInSessionNow(bellSchedule, now),
    [bellSchedule, now]
  );
  const livePeriod = useMemo(
    () => getLivePeriodStatus(bellSchedule, undefined, now),
    [bellSchedule, now]
  );

  const pushedSignal = db.settings.schedule.pushedFocusSignal ?? null;
  const homeModeSettings = useMemo(
    () => dataService.getHomeModeSettings(),
    [db.settings.schedule.homeModeSettings]
  );
  const uiLayout = useMemo(
    () => dataService.getUiLayoutSettings(),
    [db.settings.schedule.uiLayoutSettings]
  );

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
      .filter((item) => Boolean(item.student && item.student.active))
      .slice(0, 8);
  }, [db.assessments, db.students, db.lessons]);

  const activeClassOverrides = useMemo(() => {
    const map = homeModeSettings.classOutOfHoursOverrides ?? {};
    return Object.entries(map).filter(([, mode]) => mode !== 'inherit');
  }, [homeModeSettings.classOutOfHoursOverrides]);

  const currentClassOverride: ClassOutOfHoursOverride = selectedOverrideClass
    ? homeModeSettings.classOutOfHoursOverrides?.[selectedOverrideClass] ?? 'inherit'
    : 'inherit';

  const handlePushFocus = (mode: PushedFocusSignal['mode']) => {
    const signal = dataService.pushFocusSignal({
      mode,
      className: focusScopeClass || undefined,
      allowAtHome,
    });
    magicSoundFx.playTap();
    onFlashToast?.(
      `${mode === 'eyes-front' ? 'Eyes on Board' : mode === 'quiet-coding' ? 'Quiet Coding' : 'Save & Log Off'} active until ${formatExpiryTime(signal.expiresAt)}${
        allowAtHome ? ' (including at home)' : ' (school lab only)'
      }.`
    );
  };

  const handleClearFocus = () => {
    dataService.clearFocusSignal();
    magicSoundFx.playTap();
    onFlashToast?.('Classroom focus signal cleared from all pupil screens.');
  };

  const handleGlobalOutOfHours = (mode: OutOfHoursAccessMode) => {
    dataService.setGlobalOutOfHoursMode(mode);
    magicSoundFx.playTap();
    onFlashToast?.(
      mode === 'full-lesson-pack'
        ? 'Out-of-school access set to Full Lesson Pack.'
        : 'Out-of-school access restricted to Independent Work Only (current lesson).'
    );
  };

  const handleClassOverrideChange = (cls: string, mode: ClassOutOfHoursOverride) => {
    if (!cls) return;
    dataService.setClassOutOfHoursOverride(cls, mode);
    magicSoundFx.playTap();
    onFlashToast?.(
      mode === 'inherit'
        ? `Class ${cls} now inherits the global out-of-hours setting.`
        : `Class ${cls} out-of-hours override set to ${
            mode === 'full-lesson-pack' ? 'Full Lesson Pack' : 'Independent Work Only'
          }.`
    );
  };

  const toggleTeacherLayout = () => {
    const next = uiLayout.teacherLayout === 'studio-sidebar' ? 'classic' : 'studio-sidebar';
    dataService.saveUiLayoutSettings({ teacherLayout: next });
    magicSoundFx.playTap();
    onFlashToast?.(
      next === 'classic'
        ? 'Switched Teacher Portal to Classic view. You can switch back anytime.'
        : 'Switched Teacher Portal to Studio Sidebar view.'
    );
  };

  const toggleStudentLayout = () => {
    const next = uiLayout.studentLayout === 'mission-control' ? 'classic' : 'mission-control';
    dataService.saveUiLayoutSettings({ studentLayout: next });
    magicSoundFx.playTap();
    onFlashToast?.(
      next === 'classic'
        ? 'Pupil Pages reverted to Classic view for all students.'
        : 'Pupil Pages set to Mission Control view.'
    );
  };

  const globalOutMode: OutOfHoursAccessMode =
    homeModeSettings.outOfHoursMode ?? 'independent-only';

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Header */}
      <div className="shrink-0 border-b border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[10px] font-black uppercase tracking-[0.12em] text-[#2554D4]">
            Live Control Rail
          </div>
          <div className="text-xs font-extrabold text-[#111827] truncate">
            Classroom &amp; Home Controls
          </div>
        </div>
        {isDrawer && onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Close quick actions rail"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Scrollable Controls Body */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {/* 1. Live School Hours & Bell Period */}
        <section className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-600">
              <Clock className="h-3.5 w-3.5 text-[#2554D4]" />
              School Timing
            </span>
            <span
              className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                schoolHoursStatus.inSchoolHours
                  ? 'bg-emerald-100 text-emerald-900'
                  : 'bg-amber-100 text-amber-900'
              }`}
            >
              {schoolHoursStatus.inSchoolHours ? 'In School Hours' : 'Out of Hours'}
            </span>
          </div>
          <div className="mt-1.5 text-xs font-bold text-[#111827]">
            {livePeriod.activePeriod
              ? `${livePeriod.activePeriod.label} · ${Math.ceil(livePeriod.remainingSec / 60)}m left`
              : schoolHoursStatus.reason}
          </div>
          <div className="mt-0.5 font-mono text-[10.5px] tabular-nums text-slate-500">
            {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · Qatar Bell Schedule
          </div>
        </section>

        {/* 2. Focus Signal (Auto-Clears at Lesson End + Home Gate) */}
        <section className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-700">
              Classroom Focus Signal
            </span>
            {pushedSignal && (
              <button
                type="button"
                onClick={handleClearFocus}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-700 hover:bg-slate-100"
              >
                <X className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-1.5">
            {FOCUS_OPTIONS.map((opt) => {
              const isActive = pushedSignal?.mode === opt.mode;
              return (
                <button
                  key={opt.mode}
                  type="button"
                  onClick={() => (isActive ? handleClearFocus() : handlePushFocus(opt.mode))}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs font-bold transition-colors ${
                    isActive
                      ? opt.activeClass
                      : 'border-slate-200 bg-[#F8FAFC] text-slate-800 hover:border-[#2554D4]/40 hover:bg-blue-50/40'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    {opt.mode === 'eyes-front' && <Eye className="h-3.5 w-3.5" />}
                    {opt.mode === 'quiet-coding' && <Laptop className="h-3.5 w-3.5" />}
                    {opt.mode === 'save-logoff' && <LogOut className="h-3.5 w-3.5" />}
                    {opt.label}
                  </span>
                  <span className="text-[10px] font-extrabold opacity-85">
                    {isActive ? 'Live' : 'Push'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5 pt-1 border-t border-slate-100">
            <label className="block text-[10px] font-bold text-slate-600">
              Target Class
              <PrismSelect
                value={focusScopeClass}
                onChange={(e) => setFocusScopeClass(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800 focus:border-[#2554D4] focus:outline-none"
              >
                <option value="">All Classes in Lab</option>
                {activeClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    Class {cls} only
                  </option>
                ))}
              </PrismSelect>
            </label>

            <label className="flex items-start gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-2 text-[11px] font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={allowAtHome}
                onChange={(e) => setAllowAtHome(e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-[#2554D4] focus:ring-[#2554D4]"
              />
              <span className="leading-snug">
                Force banner at home too
                <span className="block text-[10px] font-normal text-slate-500">
                  Off by default so pupils working at home are never interrupted.
                </span>
              </span>
            </label>

            {pushedSignal && (
              <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1.5 text-[10.5px] font-semibold text-[#1E3A8A]">
                Auto-clears at{' '}
                <span className="font-mono font-extrabold tabular-nums">
                  {formatExpiryTime(pushedSignal.expiresAt)}
                </span>
                {' · '}
                {pushedSignal.allowAtHome ? 'Shown at school & home' : 'School lab only'}
              </div>
            )}
          </div>
        </section>

        {/* 3. Out-of-School-Hours Access (Global + Per-Class Override) */}
        <section className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-700">
              <Home className="h-3.5 w-3.5 text-[#D98A16]" />
              Out-of-Hours Access
            </span>
          </div>

          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={() => handleGlobalOutOfHours('independent-only')}
              className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                globalOutMode === 'independent-only'
                  ? 'border-[#2554D4] bg-blue-50 text-[#1E3A8A]'
                  : 'border-slate-200 bg-[#F8FAFC] text-slate-700 hover:bg-slate-100'
              }`}
            >
              <div className="text-xs font-extrabold">Independent Work Only</div>
              <div className="text-[10px] font-medium opacity-80">
                Strict lock to the current lesson plan slot
              </div>
            </button>
            <button
              type="button"
              onClick={() => handleGlobalOutOfHours('full-lesson-pack')}
              className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                globalOutMode === 'full-lesson-pack'
                  ? 'border-[#0F8B6D] bg-emerald-50 text-emerald-950'
                  : 'border-slate-200 bg-[#F8FAFC] text-slate-700 hover:bg-slate-100'
              }`}
            >
              <div className="text-xs font-extrabold">Full Lesson Pack</div>
              <div className="text-[10px] font-medium opacity-80">
                Show full interactive lesson pack after school
              </div>
            </button>
          </div>

          <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
            <span>Force Out-of-Hours Now</span>
            <input
              type="checkbox"
              checked={Boolean(homeModeSettings.forceHomeMode)}
              onChange={(e) => {
                dataService.saveHomeModeSettings({ forceHomeMode: e.target.checked });
                magicSoundFx.playTap();
              }}
              className="h-3.5 w-3.5 rounded border-slate-300 text-[#2554D4]"
            />
          </label>

          {/* Per-Class Override */}
          {activeClasses.length > 0 && (
            <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Per-Class Override
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <PrismSelect
                  value={selectedOverrideClass}
                  onChange={(e) => setSelectedOverrideClass(e.target.value)}
                  aria-label="Select class for out-of-hours override"
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold text-slate-800"
                >
                  {activeClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      Class {cls}
                    </option>
                  ))}
                </PrismSelect>
                <PrismSelect
                  value={currentClassOverride}
                  onChange={(e) =>
                    handleClassOverrideChange(
                      selectedOverrideClass,
                      e.target.value as ClassOutOfHoursOverride
                    )
                  }
                  aria-label="Choose out-of-hours access mode for selected class"
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800"
                >
                  <option value="inherit">Inherit Global</option>
                  <option value="independent-only">Independent Only</option>
                  <option value="full-lesson-pack">Full Pack</option>
                </PrismSelect>
              </div>

              {activeClassOverrides.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {activeClassOverrides.map(([cls, mode]) => (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => handleClassOverrideChange(cls, 'inherit')}
                      className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-[#1E3A8A] hover:bg-blue-100"
                      title="Click to clear class override"
                    >
                      <span>
                        {cls}: {mode === 'full-lesson-pack' ? 'Full Pack' : 'Indep. Only'}
                      </span>
                      <X className="h-2.5 w-2.5" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* 4. Silent Raised Hands Queue */}
        <section className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-700">
              <Hand className="h-3.5 w-3.5 text-[#E04E32]" />
              Silent Raised Hands
            </span>
            <span
              className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-extrabold tabular-nums ${
                silentHands.length > 0
                  ? 'bg-[#E04E32] text-white'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              {silentHands.length}
            </span>
          </div>

          {silentHands.length === 0 ? (
            <p className="text-[11px] font-medium text-slate-500">
              No silent help requests right now.
            </p>
          ) : (
            <div className="space-y-1.5">
              {silentHands.map(({ assessment, student, lesson }) => {
                if (!student) return null;
                return (
                  <button
                    key={`${assessment.studentCode}-${assessment.lessonId}`}
                    type="button"
                    onClick={() => onOpenStudentProfile(student.code, assessment.lessonId)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-2 text-left hover:bg-rose-100/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-rose-950 truncate">
                        {student.displayName}
                      </div>
                      <div className="text-[10px] font-semibold text-rose-800 truncate">
                        {student.className}
                        {lesson ? ` · L${lesson.lessonNumber}` : ''}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md bg-white border border-rose-200 px-1.5 py-0.5 text-[10px] font-extrabold text-rose-800">
                      Profile
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* 5. 1-Click UI Layout Switches (Reversible Undo) */}
        <section className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-700">
            <RotateCcw className="h-3.5 w-3.5 text-[#2554D4]" />
            Portal Layout &amp; Undo
          </div>

          <button
            type="button"
            onClick={toggleTeacherLayout}
            className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left hover:border-[#2554D4]/50 transition-colors"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <LayoutPanelLeft className="h-3.5 w-3.5 shrink-0 text-[#2554D4]" />
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-[#111827] truncate">
                  Teacher: {uiLayout.teacherLayout === 'studio-sidebar' ? 'Studio' : 'Classic'}
                </span>
                <span className="block text-[10px] font-medium text-slate-500">
                  1-click switch to {uiLayout.teacherLayout === 'studio-sidebar' ? 'Classic' : 'Studio'}
                </span>
              </span>
            </span>
            <span className="shrink-0 rounded-md bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-extrabold text-[#1E3A8A]">
              Undo
            </span>
          </button>

          <button
            type="button"
            onClick={toggleStudentLayout}
            className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left hover:border-[#0F8B6D]/50 transition-colors"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              {uiLayout.studentLayout === 'mission-control' ? (
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#0F8B6D]" />
              ) : (
                <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-slate-600" />
              )}
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-[#111827] truncate">
                  Students: {uiLayout.studentLayout === 'mission-control' ? 'Mission Control' : 'Classic'}
                </span>
                <span className="block text-[10px] font-medium text-slate-500">
                  1-click switch to {uiLayout.studentLayout === 'mission-control' ? 'Classic' : 'Mission Control'}
                </span>
              </span>
            </span>
            <span className="shrink-0 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-extrabold text-emerald-900">
              {uiLayout.studentLayout === 'mission-control' ? 'Undo' : 'Enable'}
            </span>
          </button>

          <div className="flex items-center gap-1.5 pt-0.5 text-[10px] font-semibold text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0F8B6D]" />
            <span>Reversible anytime without losing data.</span>
          </div>
        </section>
      </div>
    </div>
  );
}
