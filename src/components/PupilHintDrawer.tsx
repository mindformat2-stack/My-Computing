import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { magicSoundFx } from '../utils/magicSoundFx';
import { getPupilHint } from '../utils/superAgentClient';
import { resolveUnitStrandKey, UNIT_STRAND_PALETTES } from '../utils/unitPresentationTheme';
import { FROSTED_SCENE_LIST, FrostedSceneOverlay } from './shared/FrostedSceneOverlay';
import { SpeechButton } from './shared/SpeechButton';

interface HintStepItem {
  step: 1 | 2 | 3;
  title: string;
}

function getHintSteps(unitStrand: string, unitTitle: string): HintStepItem[] {
  const isProgramming =
    /programming|scratch|logo|micro:bit|crumble|selection|variables|repetition|sequencing|events/i.test(
      `${unitStrand} ${unitTitle}`
    );
  return [
    { step: 1, title: '1. Nudge' },
    { step: 2, title: isProgramming ? '2. Block Clue' : '2. Visual Clue' },
    { step: 3, title: '3. Worked Example' },
  ];
}

function getOfflineHintFallback(unitStrand: string, unitTitle: string): string {
  const strandKey = resolveUnitStrandKey({ strand: unitStrand, title: unitTitle });
  if (strandKey === 'systems') {
    return 'Check how each device, router, or connection links together one step at a time, or raise your hand for your teacher.';
  }
  if (strandKey === 'media') {
    return 'Check your layout, layers, or timeline carefully and review one detail at a time, or raise your hand for your teacher.';
  }
  if (strandKey === 'data') {
    return 'Check your fields, sorting rules, or formula carefully one value at a time, or raise your hand for your teacher.';
  }
  return 'Check your instructions and blocks carefully, test one step at a time, or raise your hand for your teacher.';
}

const QUICK_STUCK_PROMPTS = [
  "My steps aren't working as expected",
  'How do I start?',
  'I spotted a bug or error in my work',
] as const;

export interface PupilHintDrawerProps {
  open?: boolean;
  isOpen?: boolean;
  onClose?: () => void;
  yearGroup?: string;
  unitTitle?: string;
  unitStrand?: string;
  objective?: string;
  lessonObjective?: string;
  unitAccentClass?: string;
  arabicSupport?: boolean;
}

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
}: PupilHintDrawerProps) {
  const visible = Boolean(open || isOpen);
  const resolvedObjective = objective || lessonObjective || "Explore today's Computing goal";
  const palette = UNIT_STRAND_PALETTES[resolveUnitStrandKey({ strand: unitStrand, title: unitTitle })];
  const hintSteps = getHintSteps(unitStrand, unitTitle);

  const [question, setQuestion] = useState('');
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [hintText, setHintText] = useState('');
  const [loading, setLoading] = useState(false);
  const [previewScene, setPreviewScene] = useState(false);
  const [sceneIndex, setSceneIndex] = useState(0);

  useEffect(() => {
    if (!visible) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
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

  const requestStepHint = async (stepNumber: 1 | 2 | 3) => {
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
      const fallbackHint = getOfflineHintFallback(unitStrand, unitTitle);
      setHintText(resolvedHint || fallbackHint);
      magicSoundFx.playHintShimmer();
    } catch {
      setHintText(getOfflineHintFallback(unitStrand, unitTitle));
      magicSoundFx.playGentleMiss();
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-50 flex items-stretch justify-end bg-slate-950/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Need a Hint Computing Helper"
      onClick={() => onClose?.()}
    >
      <motion.aside
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl"
      >
        <header
          className={`flex items-center justify-between gap-3 px-5 py-4 border-b border-white/15 ${unitAccentClass}`}
          style={{
            backgroundColor: palette.solidFillHex,
            color: palette.solidTextHex,
          }}
        >
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-extrabold tracking-tight">
              💡 Need a Hint?
            </h2>
            <p className="truncate font-mono text-xs opacity-90">
              {yearGroup} • {unitTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] min-w-[64px] shrink-0 rounded-xl border border-b-2 active:border-b active:translate-y-[1px] px-4 text-sm font-extrabold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.2)',
              color: palette.solidTextHex,
              borderColor: palette.solidTextHex === '#111827' ? 'rgba(17,24,39,0.28)' : 'rgba(255,255,255,0.34)',
            }}
          >
            Done
          </button>
        </header>

        <div className="flex-1 space-y-4 p-5">
          {/* Stepped Progress Indicator Bar */}
          <div
            aria-label="Hint progress steps"
            className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 p-1.5"
          >
            {hintSteps.map((item) => {
              const reached = currentStep >= item.step && Boolean(hintText);
              const active = currentStep === item.step && Boolean(hintText);
              return (
                <div
                  key={`pill-${item.step}`}
                  className={`rounded-xl px-2 py-1.5 text-center font-mono text-xs font-extrabold transition-colors ${
                    active
                      ? 'bg-strand-systems text-white shadow-2xs'
                      : reached
                        ? 'bg-strand-programming-tint text-strand-programming-deep'
                        : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {item.title}
                </div>
              );
            })}
          </div>

          <div
            className="rounded-2xl border p-3.5 dark:border-slate-700 dark:bg-slate-800/80"
            style={{
              backgroundColor: palette.tints[0],
              borderColor: palette.borders[0],
            }}
          >
            <span className="block font-mono text-xs font-extrabold text-slate-600 dark:text-slate-300">
              Today&apos;s Goal
            </span>
            <p className="mt-1 text-sm sm:text-base font-semibold leading-relaxed text-slate-900 dark:text-slate-100">
              {resolvedObjective}
            </p>
            {arabicSupport && (
              <p
                dir="rtl"
                lang="ar"
                className="font-arabic mt-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                اكتب ما تحاول تنفيذه، ثم اختر خطوة واحدة في كل مرة للحصول على تلميح دون كشف الحل الكامل.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="pupil-question-input"
                className="block text-sm font-bold text-slate-800 dark:text-slate-100"
              >
                What are you stuck on?
              </label>
              <button
                type="button"
                aria-pressed={previewScene}
                onClick={() => {
                  if (previewScene) {
                    setSceneIndex((i) => (i + 1) % FROSTED_SCENE_LIST.length);
                  } else {
                    setPreviewScene(true);
                  }
                }}
                className="min-h-[44px] rounded-xl border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-900 transition hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200"
              >
                {previewScene
                  ? `Next: ${FROSTED_SCENE_LIST[(sceneIndex + 1) % FROSTED_SCENE_LIST.length].label}`
                  : 'Preview Scene'}
              </button>
            </div>
            <div className="relative overflow-hidden rounded-2xl">
              <textarea
                id="pupil-question-input"
                rows={4}
                maxLength={400}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask anything — e.g. My sprite keeps moving off the screen..."
                className="block min-h-[118px] w-full rounded-2xl border border-slate-300 bg-white p-3.5 text-sm sm:text-base text-slate-900 placeholder:text-slate-500 focus:border-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30 dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400"
              />
              <FrostedSceneOverlay
                active={loading || previewScene}
                scene={FROSTED_SCENE_LIST[sceneIndex].id}
                label="Thinking of a helpful clue..."
                onDismiss={previewScene && !loading ? () => setPreviewScene(false) : undefined}
              />
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1" aria-label="Quick starter questions">
              {QUICK_STUCK_PROMPTS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  data-custom-sfx="true"
                  onClick={() => {
                    magicSoundFx.playTap();
                    setQuestion(chip);
                  }}
                  className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-strand-systems hover:text-strand-systems-deep dark:hover:text-blue-300 transition-colors"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {hintSteps.map((item) => {
              const isActive = currentStep === item.step && Boolean(hintText);
              return (
                <button
                  key={item.step}
                  type="button"
                  data-custom-sfx="true"
                  disabled={loading || !question.trim()}
                  aria-pressed={isActive}
                  onClick={() => {
                    magicSoundFx.playTap();
                    void requestStepHint(item.step);
                  }}
                  className={`min-h-[48px] rounded-xl border border-b-2 active:border-b active:translate-y-[1px] px-2.5 text-xs font-extrabold transition-all duration-150 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isActive
                      ? 'shadow-xs'
                      : 'border-slate-300 border-b-slate-400 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-600 dark:border-b-slate-950 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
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
            className="surface-elevated flex min-h-[112px] flex-col justify-center gap-2.5 rounded-2xl border border-blue-200 bg-blue-50/90 p-4 dark:border-blue-800/70 dark:bg-slate-800"
            role="status"
            aria-live="polite"
          >
            {loading ? (
              <p className="text-sm font-semibold text-blue-900 dark:text-blue-200">
                Thinking of a helpful clue...
              </p>
            ) : hintText ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-extrabold text-strand-systems-deep dark:text-blue-300">
                    Step {currentStep} Clue
                  </span>
                  <SpeechButton text={hintText} label="Read to Me" size="sm" />
                </div>
                <p className="text-sm sm:text-base font-medium leading-relaxed text-slate-900 dark:text-slate-100">
                  {hintText}
                </p>
              </>
            ) : (
              <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Type or tap what you are stuck on above, then tap{' '}
                <strong>1. Nudge</strong> to get started.
              </p>
            )}
          </div>
        </div>
      </motion.aside>
    </motion.div>
  );
}

export default PupilHintDrawer;
