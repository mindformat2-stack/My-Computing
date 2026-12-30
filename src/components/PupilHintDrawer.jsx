import { useEffect, useState } from 'react';
import { getPupilHint } from '../utils/superAgentClient';
import { resolveUnitStrandKey, UNIT_STRAND_PALETTES } from '../utils/unitPresentationTheme';

const HINT_STEPS = [
  { step: 1, title: 'Step 1: Concept Clue' },
  { step: 2, title: 'Step 2: Where to Look' },
  { step: 3, title: 'Step 3: Debug Check' },
];

export function PupilHintDrawer({
  open = false,
  isOpen = false,
  onClose,
  yearGroup = 'Year 4',
  unitTitle = 'KS2 Computing',
  unitStrand = '',
  objective = '',
  lessonObjective = '',
  unitAccentClass = '',
  arabicSupport = false,
}) {
  const visible = Boolean(open ?? isOpen);
  const resolvedObjective = objective || lessonObjective || "Explore today's Computing goal";
  const palette = UNIT_STRAND_PALETTES[resolveUnitStrandKey({ strand: unitStrand, title: unitTitle })];

  const [question, setQuestion] = useState('');
  const [currentStep, setCurrentStep] = useState(1);
  const [hintText, setHintText] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onClose]);

  useEffect(() => {
    if (!visible) return;
    setCurrentStep(1);
    setHintText('');
  }, [visible, unitTitle, resolvedObjective]);

  if (!visible) return null;

  const requestStepHint = async (stepNumber) => {
    const cleanQ = question.trim();
    if (!cleanQ) return;
    setCurrentStep(stepNumber);
    setLoading(true);
    try {
      const result = await getPupilHint({
        yearGroup,
        unitTitle,
        lessonObjective: resolvedObjective,
        pupilQuestion: cleanQ,
        hintStep: stepNumber,
      });
      const resolvedHint = typeof result === 'string' ? result : result?.hint;
      setHintText(
        resolvedHint ||
          'Check your blocks carefully and test one step at a time, or raise your hand for your teacher.'
      );
    } catch {
      setHintText(
        'Check your blocks carefully and test one step at a time, or raise your hand for your teacher.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Computing Lesson Hint Helper"
    >
      <section className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
        <header
          className={`flex items-center justify-between gap-3 px-5 py-4 ${unitAccentClass}`}
          style={{
            backgroundColor: palette.solidFillHex,
            color: palette.solidTextHex,
          }}
        >
          <div className="min-w-0">
            <h2 className="text-base font-bold">Lesson Hint Helper</h2>
            <p className="truncate text-xs opacity-90">
              {yearGroup} • {unitTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] shrink-0 rounded-lg px-4 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.18)',
              color: palette.solidTextHex,
              border: `1px solid ${palette.solidTextHex === '#111827' ? 'rgba(17,24,39,0.28)' : 'rgba(255,255,255,0.32)'}`,
            }}
          >
            Done
          </button>
        </header>

        <div className="space-y-4 p-5">
          <div
            className="rounded-xl border p-3 dark:border-slate-700 dark:bg-slate-800/80"
            style={{
              backgroundColor: palette.tints[0],
              borderColor: palette.borders[0],
            }}
          >
            <span className="block text-xs font-bold uppercase text-slate-600 dark:text-slate-300">
              Today&apos;s Goal
            </span>
            <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {resolvedObjective}
            </p>
            {arabicSupport && (
              <p
                dir="rtl"
                lang="ar"
                className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                اكتب ما تحاول تنفيذه، ثم اختر خطوة واحدة في كل مرة للحصول على تلميح دون كشف الحل الكامل.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="pupil-question-input"
              className="block text-sm font-bold text-slate-800 dark:text-slate-100"
            >
              What are you stuck on?
            </label>
            <textarea
              id="pupil-question-input"
              rows={2}
              maxLength={400}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g. My sprite keeps moving off the screen and will not turn around..."
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-500 focus:border-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30 dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400"
            />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {HINT_STEPS.map((item) => {
              const isActive = currentStep === item.step && Boolean(hintText);
              return (
                <button
                  key={item.step}
                  type="button"
                  disabled={loading || !question.trim()}
                  aria-pressed={isActive}
                  onClick={() => requestStepHint(item.step)}
                  className={`min-h-[44px] rounded-xl px-2.5 text-xs font-bold transition disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isActive
                      ? 'shadow-xs'
                      : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
                  }`}
                  style={
                    isActive
                      ? {
                          backgroundColor: palette.solidFillHex,
                          color: palette.solidTextHex,
                          borderColor: palette.solidFillHex,
                        }
                      : undefined
                  }
                >
                  {item.title}
                </button>
              );
            })}
          </div>

          <div
            className="flex min-h-[96px] items-center rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-800/70 dark:bg-slate-800"
            role="status"
            aria-live="polite"
          >
            {loading ? (
              <p className="text-sm font-semibold text-blue-900 dark:text-blue-200">
                Thinking of a helpful clue...
              </p>
            ) : hintText ? (
              <p className="text-sm font-medium leading-relaxed text-slate-900 dark:text-slate-100">
                {hintText}
              </p>
            ) : (
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Type what you are trying to make happen above, then tap{' '}
                <strong>Step 1: Concept Clue</strong> to get started.
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

export default PupilHintDrawer;
