import {
  BookOpen,
  Check,
  CheckCircle2,
  Cpu,
  Gamepad2,
  Home,
  Moon,
  ShieldCheck,
  Sparkles,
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
  onConfirmESafetyPledge: () => void;
  onLaunchIndependentTask: (task: 'guide' | 'simulator' | 'wordwall' | 'checkin', label: string) => void;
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
  onConfirmESafetyPledge,
  onLaunchIndependentTask,
}: HomeModePanelProps) {
  const [checks, setChecks] = useState<boolean[]>([false, false, false]);
  const [completedTasks, setCompletedTasks] = useState<Record<string, boolean>>({});
  const allChecked = checks.every(Boolean);

  const reasonText =
    reason === 'weekend'
      ? 'Weekend Home Study (Qatar Fri–Sat)'
      : reason === 'after-school'
        ? 'After-School Home Study'
        : reason === 'before-school'
          ? 'Early Morning Home Study'
          : 'Remote Home Practice Mode';

  const handleTaskClick = (
    task: 'guide' | 'simulator' | 'wordwall' | 'checkin',
    label: string
  ) => {
    setCompletedTasks((prev) => ({ ...prev, [task]: true }));
    onLaunchIndependentTask(task, label);
  };

  return (
    <section
      aria-label="Home Practice Mode and E-Safety"
      className="mb-5 rounded-2xl border-2 border-[#0F8B6D]/35 bg-gradient-to-br from-[#F7F3EA] via-[#FBF9F4] to-[#EDF7F4] p-4 sm:p-5 shadow-xs space-y-4 no-print"
    >
      {/* Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0F8B6D]/20 pb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F8B6D] text-white">
            <Home className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#0F8B6D]/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0B6650]">
                <Moon className="h-3 w-3" />
                {reasonText}
              </span>
              <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                {effectiveMode === 'full-lesson-pack'
                  ? 'Full Lesson Pack Unlocked'
                  : 'Independent Work · Current Lesson Only'}
              </span>
            </div>
            <h2 className="mt-0.5 font-display text-sm sm:text-base font-extrabold text-[#111827]">
              {effectiveMode === 'full-lesson-pack'
                ? 'Home Study Mode — Full Computing Lesson Pack'
                : 'Home Practice Mode — Current Lesson Independent Study'}
            </h2>
            {restrictToCurrentLesson && activeLesson && (
              <p className="mt-0.5 text-[11px] font-semibold text-[#0B6650]">
                Strictly matched to your lesson plan: Lesson {activeLesson.lessonNumber} — {activeLesson.title}
              </p>
            )}
          </div>
        </div>
        <span className="rounded-lg bg-white/90 border border-[#0F8B6D]/25 px-2.5 py-1 font-mono text-[10px] font-bold text-[#0B6650]">
          School hours: {schoolWindowLabel}
        </span>
      </div>

      {/* Mandatory 1-Tap Home E-Safety Pledge (when enabled & not yet confirmed today) */}
      {settings.requireESafetyPledge && !pledgeConfirmed ? (
        <div className="rounded-xl border-2 border-amber-400 bg-amber-50/90 p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-600 text-white">
              <ShieldCheck className="h-4.5 w-4.5" />
            </div>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
                Required E-Safety Check Before Home Practice
              </p>
              <h3 className="font-display text-sm font-extrabold text-[#111827]">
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
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-950'
                    : 'border-amber-200 bg-white text-slate-800 hover:border-amber-400'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checks[idx]}
                  onChange={(e) =>
                    setChecks((prev) => prev.map((v, i) => (i === idx ? e.target.checked : v)))
                  }
                  className="mt-0.5 h-4 w-4 rounded border-amber-400 text-[#0F8B6D]"
                />
                <span>{rule}</span>
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] font-semibold text-amber-900">
              All home practice activities &amp; e-safety confirmations are saved for your teacher.
            </span>
            <button
              type="button"
              disabled={!allChecked}
              onClick={onConfirmESafetyPledge}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition-colors ${
                allChecked
                  ? 'bg-[#0F8B6D] text-white hover:bg-[#0B6650] shadow-xs'
                  : 'bg-slate-200 text-slate-500 cursor-not-allowed'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              Confirm E-Safety Pledge &amp; Start
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Verified E-Safety Pill + Independent Work Mission */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-100 border border-emerald-300 px-2.5 py-1 text-[11px] font-extrabold text-emerald-950">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
              Home E-Safety Pledge Confirmed · Activity Logging Active
            </div>
            <span className="text-[11px] font-bold text-slate-600">
              {Object.values(completedTasks).filter(Boolean).length} / 4 independent tasks opened today
            </span>
          </div>

          <div>
            <p className="text-xs font-extrabold text-[#111827] mb-2">
              Independent Home Practice Pathway ({activeUnit?.title ?? student.yearGroup}
              {activeLesson ? ` · Lesson ${activeLesson.lessonNumber}` : ''})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {(
                [
                  {
                    id: 'guide' as const,
                    title: '1. Worked Example',
                    desc: 'Read the step-by-step home guide at your own pace',
                    icon: BookOpen,
                  },
                  {
                    id: 'simulator' as const,
                    title: '2. Browser Simulator',
                    desc: 'Practise safely online — no extra software needed',
                    icon: Cpu,
                  },
                  {
                    id: 'wordwall' as const,
                    title: '3. Word Wall Recall',
                    desc: 'Revise key Computing terms & bilingual glossary',
                    icon: Sparkles,
                  },
                  {
                    id: 'checkin' as const,
                    title: '4. Self-Check & Quiz',
                    desc: 'Test your memory with freshly shuffled questions',
                    icon: Gamepad2,
                  },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const done = Boolean(completedTasks[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTaskClick(item.id, item.title)}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all ${
                      done
                        ? 'border-emerald-400 bg-emerald-50/80'
                        : 'border-slate-200 bg-white hover:border-[#0F8B6D] hover:bg-emerald-50/30'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                        done ? 'bg-emerald-600 text-white' : 'bg-[#EEF3FF] text-[#2554D4]'
                      }`}
                    >
                      {done ? <Check className="h-4 w-4" /> : <Icon className="h-3.5 w-3.5" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#111827]">{item.title}</p>
                      <p className="text-[11px] text-slate-600 leading-snug mt-0.5">{item.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {settings.showParentTipCard && (
            <div className="rounded-xl border border-blue-200 bg-white/85 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-700">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#2554D4] shrink-0" />
                <span>
                  <strong className="text-[#111827]">Parent &amp; Carer Tip:</strong> Ask your child to explain ONE Computing keyword from today’s Word Wall in their own words. Live classroom trading is gently paused at home.
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
