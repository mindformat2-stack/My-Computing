import {
  CheckCircle2,
  Home,
  Moon,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import type { HomeModeSettings, Lesson, Student, Unit } from '../../types/afl';

interface HomeModePanelProps {
  student: Student;
  activeUnit: Unit | null;
  activeLesson: Lesson | null;
  settings: HomeModeSettings;
  schoolWindowLabel: string;
  reason: 'school-hours' | 'weekend' | 'before-school' | 'after-school';
  pledgeConfirmed: boolean;
  effectiveMode?: 'school-live' | 'independent-only' | 'full-lesson-pack';
  restrictToCurrentLesson?: boolean;
  isModern?: boolean;
  onConfirmESafetyPledge: () => void;
  onLaunchIndependentTask?: (task: 'guide' | 'simulator' | 'wordwall' | 'checkin', label: string) => void;
}

const ESAFETY_CHECKS = [
  'I am practising in a shared family space where a parent or carer can see my screen.',
  'I will keep my secret Pupil Code, full name, and personal details completely private.',
  'I will tell a trusted adult (parent, carer, or teacher) straight away if anything looks strange or makes me feel unsure.',
];

export function HomeModePanel({
  student,
  activeUnit,
  activeLesson,
  settings,
  schoolWindowLabel,
  reason,
  pledgeConfirmed,
  effectiveMode = 'independent-only',
  restrictToCurrentLesson = true,
  isModern = false,
  onConfirmESafetyPledge,
}: HomeModePanelProps) {
  const [checks, setChecks] = useState<boolean[]>([false, false, false]);
  const [showParentTip, setShowParentTip] = useState(false);
  const allChecked = checks.every(Boolean);

  const reasonText =
    reason === 'weekend'
      ? 'Weekend Home Study (Qatar Fri–Sat)'
      : reason === 'after-school'
        ? 'After-School Home Study'
        : reason === 'before-school'
          ? 'Early Morning Home Study'
          : 'Remote Home Practice Mode';

  // Once the mandatory E-Safety Pledge is confirmed (or not required), stay sleek and out of the way
  if (!settings.requireESafetyPledge || pledgeConfirmed) {
    if (isModern) {
      return (
        <section aria-label="Home Practice Mode Status" className="mb-3 space-y-2 no-print">
          <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-emerald-200/80 dark:border-emerald-700/70 bg-white/80 dark:bg-slate-900/90 px-3 py-1.5 text-xs font-bold text-strand-programming-deep dark:text-emerald-300 shadow-xs backdrop-blur-md">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-strand-programming text-white">
              <Home className="h-3 w-3" />
            </span>
            <span className="text-ink-primary">Home Mode</span>
            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-emerald-800 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5 text-strand-programming dark:text-emerald-400" />
              E-Safety Confirmed
            </span>
            {settings.showParentTipCard && (
              <>
                <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setShowParentTip((v) => !v)}
                  className="font-extrabold text-strand-systems dark:text-blue-400 hover:underline"
                >
                  {showParentTip ? 'Hide Family Tip' : 'Family Tip'}
                </button>
              </>
            )}
          </div>
          {settings.showParentTipCard && showParentTip && (
            <div className="rounded-2xl border border-blue-200/70 dark:border-slate-700 bg-white/85 dark:bg-slate-900/95 px-4 py-3 text-xs text-slate-700 dark:text-slate-200 shadow-xs backdrop-blur-md">
              <strong className="text-ink-primary">Parent &amp; Carer Tip:</strong> Ask your child to explain ONE Computing keyword from today’s Word Wall in their own words. Classroom timers are paused at home so your child can learn calmly.
            </div>
          )}
        </section>
      );
    }

    return (
      <section
        aria-label="Home Practice Mode Status"
        className="mb-3 rounded-2xl border border-strand-programming/30 dark:border-emerald-700/60 bg-gradient-to-r from-canvas via-canvas to-strand-programming-tint dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/55 px-3.5 py-2.5 shadow-2xs no-print"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0 text-xs">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-strand-programming text-white">
              <Home className="h-3.5 w-3.5" />
            </span>
            <span className="font-display font-extrabold text-ink-primary dark:text-slate-100">
              Home Mode
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/70 px-2 py-0.5 text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
              <ShieldCheck className="h-3 w-3 text-emerald-700 dark:text-emerald-400" />
              E-Safety Confirmed
            </span>
            <span className="hidden sm:inline text-xs font-semibold text-strand-programming-deep dark:text-emerald-300">
              Self-paced · No lesson timers
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {settings.showParentTipCard && (
              <button
                type="button"
                onClick={() => setShowParentTip((v) => !v)}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-blue-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-bold text-strand-systems-deep dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-slate-700"
              >
                <CheckCircle2 className="h-3 w-3 text-strand-systems dark:text-blue-400" />
                <span>{showParentTip ? 'Hide Parent Tip' : 'Parent Tip'}</span>
              </button>
            )}
            <span className="hidden md:inline rounded-lg border border-strand-programming/20 dark:border-emerald-700/60 bg-white/90 dark:bg-slate-800/90 px-2 py-0.5 font-mono text-xs font-bold text-strand-programming-deep dark:text-emerald-300">
              School: {schoolWindowLabel}
            </span>
          </div>
        </div>

        {settings.showParentTipCard && showParentTip && (
          <div className="mt-2.5 rounded-xl border border-blue-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/95 px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-200">
            <strong className="text-ink-primary dark:text-slate-100">Parent &amp; Carer Tip:</strong> Ask your child to explain ONE Computing keyword from today’s Word Wall in their own words. Classroom timers are paused at home so your child can learn calmly.
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      aria-label="Home Practice Mode and E-Safety"
      className="mb-4 rounded-2xl border-2 border-strand-programming/35 dark:border-emerald-700/60 bg-gradient-to-br from-canvas via-canvas to-strand-programming-tint dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/50 p-4 sm:p-5 shadow-xs space-y-4 no-print"
    >
      {/* Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-strand-programming/20 dark:border-emerald-800/60 pb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-strand-programming text-white">
            <Home className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-md bg-strand-programming/15 dark:bg-emerald-900/60 px-2 py-0.5 text-xs font-extrabold uppercase tracking-wider text-strand-programming-deep dark:text-emerald-200">
                <Moon className="h-3 w-3" />
                {reasonText}
              </span>
              <span className="rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-xs font-bold text-slate-600 dark:text-slate-200">
                {effectiveMode === 'full-lesson-pack'
                  ? 'Full Lesson Pack Unlocked'
                  : 'Independent Work · Current Lesson Only'}
              </span>
            </div>
            <h2 className="mt-0.5 font-display text-sm sm:text-base font-extrabold text-ink-primary">
              {effectiveMode === 'full-lesson-pack'
                ? 'Home Study Mode — Full Computing Lesson Pack'
                : 'Home Practice Mode — Current Lesson Independent Study'}
            </h2>
            {restrictToCurrentLesson && activeLesson && (
              <p className="mt-0.5 text-xs font-semibold text-strand-programming-deep dark:text-emerald-300">
                {activeUnit?.title ?? student.yearGroup} · Lesson {activeLesson.lessonNumber} — {activeLesson.title}
              </p>
            )}
          </div>
        </div>
        <span className="rounded-lg bg-white/90 dark:bg-slate-800 border border-strand-programming/25 dark:border-emerald-700/60 px-2.5 py-1 font-mono text-xs font-bold text-strand-programming-deep dark:text-emerald-200">
          School hours: {schoolWindowLabel}
        </span>
      </div>

      {/* Mandatory 1-Tap Home E-Safety Pledge */}
      <div className="rounded-xl border-2 border-amber-400 dark:border-amber-600/80 bg-amber-50/90 dark:bg-amber-950/45 p-4 space-y-3">
        <div className="flex items-start gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-600 text-white">
            <ShieldCheck className="h-4.5 w-4.5" />
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-amber-900 dark:text-amber-300">
              Required E-Safety Check Before Home Practice
            </p>
            <h3 className="font-display text-sm font-extrabold text-ink-primary">
              Tick all 3 NIS West Bay Home E-Safety Rules to unlock your independent tasks:
            </h3>
          </div>
        </div>

        <div className="space-y-2">
          {ESAFETY_CHECKS.map((rule, idx) => (
            <label
              key={idx}
              className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-bold cursor-pointer transition-colors ${
                checks[idx]
                  ? 'border-emerald-400 dark:border-emerald-500 bg-emerald-50 dark:bg-emerald-950/65 text-emerald-950 dark:text-emerald-100'
                  : 'border-amber-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-amber-400 dark:hover:border-amber-500'
              }`}
            >
              <input
                type="checkbox"
                checked={checks[idx]}
                onChange={(e) =>
                  setChecks((prev) => prev.map((v, i) => (i === idx ? e.target.checked : v)))
                }
                className="mt-0.5 h-4 w-4 rounded border-amber-400 text-strand-programming"
              />
              <span>{rule}</span>
            </label>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-xs font-semibold text-amber-900 dark:text-amber-200">
            All home practice activities &amp; Online Safety checks are saved for your teacher.
          </span>
          <button
            type="button"
            disabled={!allChecked}
            onClick={onConfirmESafetyPledge}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition-colors ${
              allChecked
                ? 'bg-strand-programming text-white hover:bg-strand-programming-deep shadow-xs'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            Confirm Safety Check &amp; Start
          </button>
        </div>
      </div>
    </section>
  );
}

