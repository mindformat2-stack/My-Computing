import { Clock, Eye, EyeOff, Moon, Play } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import {
  formatCountdownMmSs,
  getActivePeriods,
  getEffectiveBellSchedule,
  getLivePeriodStatus,
  getQatarClockParts,
} from '../../utils/schoolTimetableEngine';
import { getEffectiveTeacherTimetable } from '../../utils/timetableLessonResolver';

interface LiveLessonCountdownBarProps {
  teacherId: string;
  isAdmin?: boolean;
  assignedClasses?: string[];
  compact?: boolean;
  projector?: boolean;
  onJumpToClass?: (className: string) => void;
}

const PHASE_META = {
  starter: { label: 'Starter', cls: 'bg-blue-100 text-strand-systems-deep border-blue-300' },
  main: { label: 'Main Activity', cls: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
  plenary: { label: 'Plenary', cls: 'bg-amber-100 text-amber-950 border-amber-300' },
  'final-5': { label: 'Final 5 Min', cls: 'bg-strand-media-tint text-strand-media-deep border-red-300 animate-pulse' },
  break: { label: 'Break', cls: 'bg-slate-100 text-slate-700 border-slate-300' },
  duty: { label: 'Duty', cls: 'bg-amber-100 text-amber-950 border-amber-300' },
  club: { label: 'Club', cls: 'bg-purple-100 text-purple-900 border-purple-300' },
  'outside-hours': { label: 'Standby', cls: 'bg-slate-100 text-slate-700 border-slate-300' },
} as const;

export function LiveLessonCountdownBar({
  teacherId,
  isAdmin = true,
  assignedClasses = [],
  compact = false,
  projector = false,
  onJumpToClass,
}: LiveLessonCountdownBarProps) {
  const db = useAfLDatabase();
  const schoolBellSchedule = db.settings.schedule.schoolBellSchedule;
  const timetable = useMemo(
    () => getEffectiveTeacherTimetable(db, teacherId, isAdmin, assignedClasses),
    [db, teacherId, isAdmin, assignedClasses]
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [previewPeriodId, setPreviewPeriodId] = useState<string | null>(null);

  const schedule = useMemo(
    () => getEffectiveBellSchedule(schoolBellSchedule),
    [schoolBellSchedule]
  );
  const showTimer = timetable?.showLiveTimer !== false;

  useEffect(() => {
    if (!showTimer || typeof window === 'undefined' || typeof document === 'undefined') return;
    let intervalId: number | null = null;

    const startTicker = () => {
      if (intervalId !== null || document.hidden) return;
      setNowMs(Date.now());
      intervalId = window.setInterval(() => {
        if (!document.hidden) setNowMs(Date.now());
      }, 1000);
    };

    const stopTicker = () => {
      if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopTicker();
      } else {
        startTicker();
      }
    };

    startTicker();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      stopTicker();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [showTimer]);

  const qatarIsoDate = getQatarClockParts(new Date(nowMs)).isoDate;

  const status = useMemo(
    () => getLivePeriodStatus(schedule, timetable, new Date(nowMs), previewPeriodId),
    [schedule, timetable, nowMs, previewPeriodId]
  );

  const activeLessonPeriods = useMemo(
    () => getActivePeriods(schedule, new Date(`${qatarIsoDate}T12:00:00+03:00`)).periods.filter((p) => p.kind === 'lesson'),
    [schedule, qatarIsoDate]
  );

  if (!showTimer) {
    return (
      <button
        type="button"
        onClick={() => dataService.setShowLiveTimer(teacherId, true)}
        title="Show live lesson countdown timer"
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-700 hover:text-strand-systems-deep dark:hover:text-blue-300 transition-colors whitespace-nowrap"
      >
        <Eye className="h-3.5 w-3.5 text-strand-systems" />
        <span className="hidden sm:inline">Show Timer</span>
      </button>
    );
  }

  const phaseMeta = PHASE_META[status.phase];

  if (projector) {
    return (
      <div className="rounded-2xl border-2 border-strand-systems/30 dark:border-blue-800/70 bg-white/95 dark:bg-slate-900/95 px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-strand-systems text-white shrink-0">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-600">
              <span>
                {status.activePeriod
                  ? `${status.activePeriod.label} (${status.activePeriod.startTime}–${status.activePeriod.endTime})`
                  : status.nextPeriod
                    ? `Next: ${status.nextPeriod.label} at ${status.nextPeriod.startTime}`
                    : `Qatar Time ${status.qatarTimeLabel}`}
              </span>
              {status.mode === 'ramadan' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-extrabold text-amber-900">
                  <Moon className="h-3 w-3" />
                  Ramadan
                </span>
              )}
              <span className={`rounded-full border px-2 py-0.5 text-xs font-extrabold ${phaseMeta.cls}`}>
                {phaseMeta.label}
              </span>
            </div>
            <div className="font-display text-lg font-extrabold text-ink-primary">
              {status.activeDutyLabel
                ? status.activeDutyLabel
                : status.activeSlot?.className
                  ? `Class ${status.activeSlot.className}${status.activeSlot.room ? ` · ${status.activeSlot.room}` : ''}`
                  : 'Live Lesson Countdown'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="font-mono text-2xl font-black tracking-tight text-ink-primary">
              {status.activePeriod
                ? formatCountdownMmSs(status.remainingSec)
                : status.nextPeriod
                  ? `Starts in ${formatCountdownMmSs(status.remainingSec)}`
                  : status.qatarTimeLabel}
            </div>
            {status.activePeriod && (
              <div className="w-36 h-1.5 rounded-full bg-slate-200 overflow-hidden mt-1">
                <div
                  className={`h-full transition-all duration-500 ${
                    status.phase === 'final-5' ? 'bg-strand-media' : 'bg-strand-systems'
                  }`}
                  style={{ width: `${status.progressPct}%` }}
                />
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => dataService.setShowLiveTimer(teacherId, false)}
            title="Hide lesson timer"
            className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <EyeOff className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-xl border px-2.5 py-1 text-xs shadow-2xs ${phaseMeta.cls}`}
      title={`Live lesson timer (${status.mode === 'ramadan' ? 'Ramadan' : 'Normal'} timings · Qatar ${status.qatarTimeLabel})`}
    >
      <Clock className="h-3.5 w-3.5 shrink-0" />
      {status.mode === 'ramadan' && (
        <span className="inline-flex items-center gap-0.5 rounded bg-amber-200/80 px-1.5 py-0.5 text-xs font-extrabold text-amber-950">
          <Moon className="h-2.5 w-2.5" />
          Ramadan
        </span>
      )}

      {status.activePeriod ? (
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="font-extrabold">
            {status.activeDutyLabel
              ? status.activeDutyLabel
              : compact
                ? status.activePeriod.label.replace(' (Ramadan)', '')
                : status.activePeriod.label}
          </span>
          {status.activeSlot?.className && !status.activeDutyLabel && (
            <button
              type="button"
              onClick={() => onJumpToClass?.(status.activeSlot!.className)}
              className="rounded bg-white/80 px-1.5 py-0.5 text-xs font-extrabold text-strand-systems-deep hover:bg-white"
            >
              {status.activeSlot.className}
            </button>
          )}
          <span className="font-mono text-xs font-black tracking-tight">
            {formatCountdownMmSs(status.remainingSec)}
          </span>
          {previewPeriodId && (
            <button
              type="button"
              onClick={() => setPreviewPeriodId(null)}
              className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-extrabold text-amber-950 hover:bg-amber-200"
              title="Exit countdown preview"
            >
              Exit
            </button>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="font-bold">
            {status.nextPeriod
              ? `${status.nextPeriod.label.replace(' (Ramadan)', '')} in ${formatCountdownMmSs(status.remainingSec)}`
              : `${status.weekday} ${status.qatarTimeLabel}`}
          </span>
          {!compact && activeLessonPeriods.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setPreviewPeriodId((curr) => (curr ? null : activeLessonPeriods[0].id))
              }
              title="Preview countdown for Period 1"
              className="inline-flex items-center gap-0.5 rounded bg-white/80 px-1.5 py-0.5 text-xs font-extrabold text-strand-systems-deep hover:bg-white"
            >
              <Play className="h-2.5 w-2.5" />
              Test
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => dataService.setShowLiveTimer(teacherId, false)}
        aria-label="Hide live lesson timer"
        title="Hide live lesson timer"
        className="rounded p-0.5 opacity-75 hover:opacity-100 hover:bg-black/5"
      >
        <EyeOff className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
