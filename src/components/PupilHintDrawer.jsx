import { Bug, Compass, Lightbulb, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getPupilHint } from '../utils/superAgentClient';
import { resolveUnitStrandKey } from '../utils/unitPresentationTheme';

const HOUSE_CARD_CLASS_BY_STRAND = {
  systems: 'house-card-blue',
  media: 'house-card-red',
  programming: 'house-card-green',
  data: 'house-card-yellow',
};

const HINT_STEPS = [
  {
    step: 1,
    label: 'Step 1',
    subtitle: 'Concept Clue',
    icon: Lightbulb,
  },
  {
    step: 2,
    label: 'Step 2',
    subtitle: 'Where to Look',
    icon: Compass,
  },
  {
    step: 3,
    label: 'Step 3',
    subtitle: 'Debug Check',
    icon: Bug,
  },
];

export function PupilHintDrawer({
  open,
  onClose,
  yearGroup = 'Year 3',
  unitTitle = 'Computing Unit',
  unitStrand = '',
  objective = '',
  arabicSupport = false,
}) {
  const [question, setQuestion] = useState('');
  const [loadingStep, setLoadingStep] = useState(null);
  const [activeHint, setActiveHint] = useState(null);
  const [openedSteps, setOpenedSteps] = useState([]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    setActiveHint(null);
    setOpenedSteps([]);
    setLoadingStep(null);
  }, [open, objective, unitTitle]);

  if (!open) return null;

  const strandKey = resolveUnitStrandKey({ strand: unitStrand, title: unitTitle });
  const houseCardClass = HOUSE_CARD_CLASS_BY_STRAND[strandKey] || 'house-card-blue';

  const handleRequestHint = async (step) => {
    if (loadingStep !== null) return;
    setLoadingStep(step);
    try {
      const result = await getPupilHint({
        yearGroup,
        unitTitle,
        objective,
        question: question.trim(),
        step,
      });
      setActiveHint(result);
      setOpenedSteps((prev) => (prev.includes(step) ? prev : [...prev, step]));
    } finally {
      setLoadingStep(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 sm:p-4 backdrop-blur-xs no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Need a Hint?"
      onClick={onClose}
    >
      <div
        className={`${houseCardClass} w-full max-w-xl overflow-hidden bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-strand-systems text-white shadow-xs">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                Need a Hint?
              </h2>
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                3 gentle clues — we help you think, never spoil the answer.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close hint helper"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="max-h-[80vh] overflow-y-auto px-4 py-4 sm:px-5 space-y-4">
          {/* Lesson Context */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3.5 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
              <span className="rounded-md bg-strand-systems-tint dark:bg-blue-950/70 border border-strand-systems/25 dark:border-blue-800 px-2 py-0.5 text-strand-systems-deep dark:text-blue-200">
                {yearGroup}
              </span>
              <span className="text-slate-800 dark:text-slate-100">{unitTitle}</span>
            </div>
            <p className="text-xs sm:text-sm font-medium leading-relaxed text-slate-700 dark:text-slate-200">
              <span className="font-extrabold text-slate-900 dark:text-white">Objective: </span>
              {objective || 'Explore this Computing lesson carefully and test your thinking.'}
            </p>
            {arabicSupport && (
              <p dir="rtl" lang="ar" className="text-xs font-semibold text-strand-systems-deep dark:text-blue-300">
                اختر خطوة واحدة في كل مرة للحصول على تلميح يساعدك على التفكير دون إعطائك الإجابة الكاملة.
              </p>
            )}
          </section>

          {/* 400-char Question Box */}
          <div className="space-y-1.5">
            <label
              htmlFor="pupil-hint-question"
              className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200"
            >
              What part are you stuck on? (Optional)
            </label>
            <textarea
              id="pupil-hint-question"
              value={question}
              onChange={(e) => setQuestion(e.target.value.slice(0, 400))}
              maxLength={400}
              rows={3}
              placeholder="Tell me what you tried so far — please do not type full names or passwords."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-strand-systems focus:outline-none focus:ring-2 focus:ring-strand-systems/25"
            />
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>Safe classroom helper · no chat history saved</span>
              <span className="font-mono tabular-nums">{question.length}/400</span>
            </div>
          </div>

          {/* 3 Symmetric Progressive Hint Buttons (min-h-[48px]) */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {HINT_STEPS.map((item) => {
              const Icon = item.icon;
              const isLoading = loadingStep === item.step;
              const isActive = activeHint?.step === item.step;
              const wasOpened = openedSteps.includes(item.step);
              return (
                <button
                  key={item.step}
                  type="button"
                  disabled={loadingStep !== null}
                  onClick={() => void handleRequestHint(item.step)}
                  className={`flex min-h-[48px] w-full flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-3 py-2 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                    isActive
                      ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                      : wasOpened
                        ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:border-strand-systems'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{isLoading ? 'Thinking…' : item.label}</span>
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      isActive ? 'text-white/90' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {item.subtitle}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Hint Display */}
          {activeHint && (
            <section
              role="status"
              aria-live="polite"
              className="rounded-2xl border-2 border-strand-systems/30 dark:border-blue-700 bg-blue-50/70 dark:bg-blue-950/40 p-4 space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-strand-systems-deep dark:text-blue-200">
                  {activeHint.title}
                </h3>
                {activeHint.offline && (
                  <span className="rounded-md border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                    Offline Guide
                  </span>
                )}
              </div>
              <p className="text-sm font-medium leading-relaxed text-slate-900 dark:text-slate-100">
                {activeHint.hint}
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
