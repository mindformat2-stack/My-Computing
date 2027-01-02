import {
  CheckCircle2,
  Clock,
  Eye,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  WELLNESS_BONUS_XP,
  WELLNESS_BREAK_SECONDS,
  canClaimWellnessXp,
  getWellnessStats,
  type PhysicalSafetyTip,
} from '../../utils/physicalSafety';
import { SpeechButton } from '../shared/SpeechButton';
import { MascotAvatar } from '../characters';

export interface ErgonomicsWellnessModalProps {
  open: boolean;
  tip: PhysicalSafetyTip;
  studentCode?: string | null;
  teacherTriggered?: boolean;
  reducedMotion?: boolean;
  onComplete: (tip: PhysicalSafetyTip, xpEligible: boolean) => void;
  onSnooze: () => void;
  onDismiss: () => void;
}

const CHECKLIST_ITEMS = [
  {
    id: 'eye-20',
    group: '20-20-20 Eye Rule',
    label: 'Look 20 feet away across the room or outside for 20 seconds and blink slowly.',
  },
  {
    id: 'posture-feet',
    group: '90-90-90 Posture',
    label: 'Both feet planted flat on the floor with knees near a 90° angle.',
  },
  {
    id: 'posture-back',
    group: '90-90-90 Posture',
    label: 'Straight back resting against your chair and shoulders relaxed.',
  },
  {
    id: 'posture-screen',
    group: '90-90-90 Posture',
    label: 'Screen at arm’s length with minimal overhead glare.',
  },
] as const;

function mascotIdToPreset(mascotId: PhysicalSafetyTip['mascotId']): string {
  switch (mascotId) {
    case 'bytefox':
      return 'tech-bytefox';
    case 'robot-inventor':
      return 'robot-inventor';
    case 'pixelina':
      return 'tech-pixelina';
    case 'sparkychip':
      return 'tech-sparkychip';
    default:
      return 'tech-bitbot';
  }
}

/**
 * Character-voiced KS2 Ergonomics & Healthy Screen Habits modal.
 * Guides pupils through the 20-20-20 Eye Rule, 90-90-90 Posture checklist,
 * and a live 20-second stretch countdown with +5 Wellness XP (15-min cooldown).
 */
export function ErgonomicsWellnessModal({
  open,
  tip,
  studentCode,
  teacherTriggered = false,
  reducedMotion = false,
  onComplete,
  onSnooze,
  onDismiss,
}: ErgonomicsWellnessModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(WELLNESS_BREAK_SECONDS);
  const [timerRunning, setTimerRunning] = useState(false);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setSecondsLeft(tip.durationSeconds || WELLNESS_BREAK_SECONDS);
    setTimerRunning(teacherTriggered);
    setCheckedIds([]);
  }, [open, tip.id, tip.durationSeconds, teacherTriggered]);

  useEffect(() => {
    if (!open || !timerRunning || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, timerRunning, secondsLeft]);

  const cooldownInfo = useMemo(() => {
    const stats = getWellnessStats(studentCode);
    return canClaimWellnessXp(stats.lastCompletedAt);
  }, [studentCode, open]);

  if (!open) return null;

  const remainingMinutes = Math.ceil(cooldownInfo.remainingMs / 60000);
  const totalDuration = tip.durationSeconds || WELLNESS_BREAK_SECONDS;
  const pct = Math.min(100, Math.round(((totalDuration - secondsLeft) / totalDuration) * 100));
  const timerDone = secondsLeft === 0;
  const allChecked = checkedIds.length === CHECKLIST_ITEMS.length;
  const canClaim = timerDone || allChecked;
  const speechText = `${tip.mascotName} says: ${tip.categoryLabel}. ${tip.tipText} ${tip.actionStep}`;

  const toggleItem = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ergonomics-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
    >
      <div className="liquid-glass-pro relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl border border-amber-400/40 bg-white/95 dark:bg-slate-900/95 p-5 sm:p-7 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 dark:border-slate-700/80 pb-4">
          <div className="flex items-center gap-4">
            <MascotAvatar
              characterId={mascotIdToPreset(tip.mascotId)}
              size="md"
              mood="wellness"
              reducedMotion={reducedMotion}
              ariaLabel={tip.mascotName}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-900/50 px-2.5 py-0.5 text-xs font-extrabold text-amber-950 dark:text-amber-200">
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  {teacherTriggered ? 'Class Stretch Triggered' : tip.categoryLabel}
                </span>
                <SpeechButton text={speechText} label="Read to Me" />
              </div>
              <h2
                id="ergonomics-modal-title"
                className="mt-1.5 font-display text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white"
              >
                {tip.shortTitle}
              </h2>
              <p className="mt-0.5 text-sm sm:text-base font-medium leading-relaxed text-slate-600 dark:text-slate-300">
                {tip.tipText}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close wellness break"
            className="flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Live 20-second countdown stage */}
        <div className="mt-5 rounded-2xl border border-blue-200/80 dark:border-blue-800/70 bg-blue-50/70 dark:bg-slate-800/80 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-900 text-white font-mono text-lg font-extrabold">
                {secondsLeft}s
              </span>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-blue-900 dark:text-blue-200">
                  20-Second Screen Break Timer
                </p>
                <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300">
                  {timerDone
                    ? 'Brilliant work — your eyes and shoulders are refreshed!'
                    : tip.actionStep}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                disabled={timerDone}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-b-4 border-blue-950 bg-blue-900 px-4 text-xs font-extrabold text-white transition-all duration-150 active:border-b-0 active:translate-y-[3px] disabled:opacity-50"
              >
                {timerRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {timerRunning ? 'Pause' : timerDone ? 'Done' : 'Start 20s'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setSecondsLeft(totalDuration);
                }}
                aria-label="Reset 20-second timer"
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-b-4 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 text-xs font-bold text-slate-800 dark:text-slate-100 transition-all duration-150 active:border-b-0 active:translate-y-[3px]"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white dark:bg-slate-950">
            <div
              className={`h-full rounded-full bg-gradient-to-r from-blue-800 via-emerald-500 to-amber-400 ${
                reducedMotion ? '' : 'transition-all duration-500'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* 20-20-20 Eye Rule & 90-90-90 Posture Checklist */}
        <div className="mt-5">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            <UserCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>Quick Ergonomics Check ({checkedIds.length}/{CHECKLIST_ITEMS.length})</span>
          </div>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {CHECKLIST_ITEMS.map((item) => {
              const checked = checkedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  className={`flex min-h-[48px] items-start gap-2.5 rounded-xl border-2 px-3 py-2.5 text-left text-xs font-semibold transition ${
                    checked
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-100'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-800 dark:text-slate-200 hover:border-blue-300'
                  }`}
                >
                  <CheckCircle2
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      checked ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-300 dark:text-slate-600'
                    }`}
                  />
                  <span>
                    <strong className="block text-slate-900 dark:text-white">{item.group}</strong>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Reward cooldown readout & symmetric action bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 dark:border-slate-700/80 pt-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
            {cooldownInfo.eligible ? (
              <>
                <Sparkles className="h-4 w-4 text-amber-500" />
                <span>Ready: +{WELLNESS_BONUS_XP} Wellness XP bonus available!</span>
              </>
            ) : (
              <>
                <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>
                  Next +{WELLNESS_BONUS_XP} Wellness XP in {remainingMinutes} min (great habit!).
                </span>
              </>
            )}
          </div>
          <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto">
            {!teacherTriggered && (
              <button
                type="button"
                onClick={onSnooze}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-b-4 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-4 text-xs font-extrabold text-slate-800 dark:text-slate-100 transition-all duration-150 active:border-b-0 active:translate-y-[3px]"
              >
                Remind in 2 min
              </button>
            )}
            <button
              type="button"
              onClick={() => onComplete(tip, cooldownInfo.eligible)}
              disabled={!canClaim && !teacherTriggered}
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border-b-4 border-amber-700 bg-amber-400 px-5 text-xs font-extrabold text-slate-950 transition-all duration-150 hover:bg-amber-300 active:border-b-0 active:translate-y-[3px] disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {cooldownInfo.eligible
                ? `Finish (+${WELLNESS_BONUS_XP} XP)`
                : 'Finish Break'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
