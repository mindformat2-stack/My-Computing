import {
  ArrowRight,
  Blocks,
  CheckCircle2,
  Compass,
  ExternalLink,
  FileText,
  HelpCircle,
  Home,
  Laptop,
  Lightbulb,
  PlayCircle,
  Presentation,
  Printer,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  getLocalUnitBlueprintSvg,
  getUnitCurriculumIconId,
} from '../../data/houseStyleAssets';
import { isScratchUnit } from '../../data/scratchVisualLibrary';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Lesson, Student, Unit } from '../../types/afl';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { printDomElement } from '../../utils/printHelper';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { toSafeResourceHref } from '../../utils/urlSafety';
import { ComputingToolSpotlight } from '../shared/ComputingToolStudio';
import { HouseStyleLoader } from '../shared/HouseStyleLoader';
import { SafeLessonMediaStrip } from '../shared/SafeLessonMediaStrip';
import { HouseStyleIcon } from '../shared/SchoolBrandMark';

const LessonVisualConceptBoard = lazy(() =>
  import('../shared/LessonVisualConceptBoard').then((m) => ({ default: m.LessonVisualConceptBoard }))
);
import {
  ScratchCopyLinkButton,
  ScratchLessonSpotlight,
} from '../shared/ScratchVisualStudio';
import { SpeechButton } from '../shared/SpeechButton';
import { TaskProofUploader } from '../shared/TaskProofUploader';
import { TopicPlaceholderScene } from '../shared/TopicPlaceholderScene';
import { Year3OnlineSafetyCharter } from '../shared/Year3OnlineSafetyCharter';
import { VisualCodePreview } from './VisualCodePreview';

export type PackCategory = 'steps' | 'studio' | 'practice' | 'rescue';

function isSafeHttpUrl(raw: string): boolean {
  return Boolean(toSafeResourceHref(raw));
}

interface HomeLearningPackViewProps {
  lesson: Lesson;
  unit: Unit;
  student?: Student;
  studentCode?: string;
  weekLabel?: string;
  dateRangeLabel?: string;
  requestedCategory?: { category: PackCategory; nonce: number } | null;
  reducedMotion?: boolean;
  showArabicGlossary?: boolean;
  maxResources?: number | null;
  sequencedMode?: 'learn-steps' | 'practical-lab';
  onStartCheckIn: () => void;
  onOpenScratchGuide?: () => void;
  onOpenToolsGuide?: () => void;
}

const SCRATCH_STEP_CALLOUTS = [
  { cls: 'scratch-callout-events', badge: 'EVENTS', badgeBg: 'bg-strand-programming text-white' },
  { cls: 'scratch-callout-motion', badge: 'MOTION', badgeBg: 'bg-strand-systems text-white' },
  { cls: 'scratch-callout-control', badge: 'CONTROL', badgeBg: 'bg-strand-data text-slate-950' },
  { cls: 'scratch-callout-sensing', badge: 'SENSING', badgeBg: 'bg-strand-systems-deep text-white' },
] as const;

function loadCheckedStepsMap(
  studentCode: string | undefined,
  lessonId: string
): Record<number, boolean> {
  if (!studentCode) return {};
  const gam = dataService.getPupilGamification(studentCode);
  const saved = gam.lessonStepsCompleted?.[lessonId]?.checkedGuideSteps ?? [];
  const map: Record<number, boolean> = {};
  for (const idx of saved) {
    map[idx] = true;
  }
  return map;
}

export function HomeLearningPackView({
  lesson,
  unit,
  student,
  studentCode,
  weekLabel,
  dateRangeLabel,
  requestedCategory,
  reducedMotion = false,
  showArabicGlossary = false,
  maxResources = null,
  sequencedMode,
  onStartCheckIn,
  onOpenScratchGuide,
  onOpenToolsGuide,
}: HomeLearningPackViewProps) {
  const db = useAfLDatabase();
  const liveTeacherName = sanitiseTeacherProfile(db.settings.teacherProfile).displayName;
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>(() =>
    loadCheckedStepsMap(studentCode, lesson.id)
  );
  const [activeCategory, setActiveCategory] = useState<PackCategory>(
    () => requestedCategory?.category ?? 'steps'
  );
  const [selectedTier, setSelectedTier] = useState<'support' | 'core' | 'stretch'>('core');
  const [showBlueprint, setShowBlueprint] = useState(true);
  const [openHelpDrawer, setOpenHelpDrawer] = useState<'example' | 'fixes' | 'links' | null>(null);
  const [exceedingOpen, setExceedingOpen] = useState(false);
  const packRef = useRef<HTMLDivElement | null>(null);
  const pack = lesson.homePack;
  const scratchLesson = isScratchUnit(unit);

  useEffect(() => {
    setActiveCategory(requestedCategory?.category ?? 'steps');
    setSelectedTier('core');
    setShowBlueprint(true);
    setOpenHelpDrawer(null);
    setExceedingOpen(false);
    setCheckedSteps(loadCheckedStepsMap(studentCode, lesson.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id, studentCode]);

  useEffect(() => {
    if (!requestedCategory) return;
    setActiveCategory(requestedCategory.category);
    if ((requestedCategory.category === 'studio' || requestedCategory.category === 'practice') && studentCode) {
      dataService.markLessonStepCompleted(studentCode, lesson.id, 'guideStudied');
    }
  }, [requestedCategory, studentCode, lesson.id]);

  const handleSelectCategory = (cat: PackCategory) => {
    setActiveCategory(cat);
    if ((cat === 'studio' || cat === 'practice') && studentCode) {
      dataService.markLessonStepCompleted(studentCode, lesson.id, 'guideStudied');
    }
  };

  const toggleStep = (idx: number) => {
    setCheckedSteps((prev) => {
      const next = { ...prev, [idx]: !prev[idx] };
      if (studentCode) {
        const checkedIndices = Object.entries(next)
          .filter(([, val]) => Boolean(val))
          .map(([k]) => Number(k));
        dataService.saveCheckedGuideSteps(
          studentCode,
          lesson.id,
          checkedIndices,
          pack?.stepByStep.length ?? 0
        );
      }
      return next;
    });
  };

  const handlePrintCard = () => {
    printDomElement(packRef.current, {
      title: `${unit.yearGroup} ${weekLabel ?? `Lesson ${lesson.lessonNumber}`} — ${lesson.title} Study Card`,
    });
  };

  if (!pack) {
    return (
      <TopicPlaceholderScene
        unit={unit}
        lesson={lesson}
        yearGroup={student?.yearGroup ?? unit.yearGroup}
        variant="placeholder"
        badge={`Lesson ${lesson.lessonNumber} Guide`}
        title={lesson.title}
        subtitle={`${lesson.learningObjective} — Quick Tip: ${lesson.quickTip}`}
        reducedMotion={reducedMotion}
      >
        <button type="button" onClick={onStartCheckIn} className="studio-btn-primary min-h-[44px]">
          Go to Check-In &amp; Quiz
          <ArrowRight className="h-4 w-4" />
        </button>
      </TopicPlaceholderScene>
    );
  }

  const completedCount = pack.stepByStep.filter((_, idx) => checkedSteps[idx]).length;
  const blueprintSvg = getLocalUnitBlueprintSvg(unit);

  return (
    <div ref={packRef} className="space-y-4 print-home-pack">
      {/* Calm 4-Tab Lesson Navigation Strip (hidden when inside SequencedLessonJourney) */}
      {!sequencedMode && (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xs no-print">
        <div className="grid flex-1 grid-cols-2 sm:grid-cols-4 gap-1.5">
          {(
            [
              {
                id: 'steps' as const,
                label: `1. Steps (${completedCount}/${pack.stepByStep.length})`,
                icon: Compass,
              },
              {
                id: 'studio' as const,
                label: '2. Simulator & Tools',
                icon: scratchLesson ? Blocks : Wrench,
              },
              {
                id: 'practice' as const,
                label: '3. Example & Task',
                icon: Lightbulb,
              },
              {
                id: 'rescue' as const,
                label: '4. Quick Fixes',
                icon: HelpCircle,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectCategory(tab.id)}
                className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-strand-systems text-white shadow-xs'
                    : 'bg-canvas text-slate-700 hover:bg-strand-systems-tint hover:text-strand-systems-deep'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handlePrintCard}
          title="Print Study Card"
          aria-label="Print Study Card"
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:border-strand-systems hover:text-strand-systems shrink-0"
        >
          <Printer className="h-3.5 w-3.5 text-strand-systems" />
          <span className="hidden md:inline">Print</span>
        </button>
      </div>
      )}

      {/* ======================== TAB 1: BIG IDEA + STEP-BY-STEP GUIDE (ABOVE THE FOLD!) ======================== */}
      {(sequencedMode === 'learn-steps' || (!sequencedMode && activeCategory === 'steps')) && (
        <div className="space-y-4">
          {/* Compact Big Idea Card — hidden in sequencedMode since Step 1 already shows Big Idea */}
          {!sequencedMode && (
          <section className="relative overflow-hidden studio-card lesson-frame-cobalt p-4 sm:p-5 space-y-3">
            <TopicPlaceholderScene
              unit={unit}
              lesson={lesson}
              yearGroup={student?.yearGroup ?? unit.yearGroup}
              variant="banner-accent"
              reducedMotion={reducedMotion}
            />
            <div className="relative z-10 flex flex-col md:flex-row items-start justify-between gap-4">
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-strand-systems">
                    <span className="inline-flex items-center gap-1">
                      <HouseStyleIcon id={getUnitCurriculumIconId(unit)} className="h-4 w-4" />
                      {unit.strand ?? 'Computing'}
                    </span>
                    {unit.softwareTool && (
                      <>
                        <span className="text-slate-300">·</span>
                        <span className="inline-flex items-center gap-1 text-slate-700">
                          <Laptop className="h-3.5 w-3.5 text-strand-systems-deep" />
                          {unit.softwareTool}
                        </span>
                      </>
                    )}
                    {dateRangeLabel && (
                      <>
                        <span className="text-slate-300">·</span>
                        <span className="font-mono text-slate-500 font-normal">{dateRangeLabel}</span>
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 no-print shrink-0">
                    <SpeechButton
                      size="md"
                      text={`Big idea for ${lesson.title}. ${pack.bigIdea}`}
                      label="Read Big Idea aloud"
                    />
                  </div>
                </div>
                <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900">
                  Big Idea
                </h2>
                <p className="text-sm sm:text-base leading-relaxed text-slate-700">
                  {pack.bigIdea}
                </p>
              </div>
              <TopicPlaceholderScene
                unit={unit}
                lesson={lesson}
                yearGroup={student?.yearGroup ?? unit.yearGroup}
                variant="cameo"
                reducedMotion={reducedMotion}
                className="w-full md:w-52 shrink-0 no-print"
              />
            </div>

            {blueprintSvg && (
              <div className="pt-1 no-print">
                <button
                  type="button"
                  onClick={() => setShowBlueprint((prev) => !prev)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-canvas px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-strand-systems hover:text-strand-systems"
                >
                  <Sparkles className="h-3.5 w-3.5 text-strand-systems" />
                  {showBlueprint ? 'Hide Unit Diagram Blueprint' : 'View Unit Diagram Blueprint'}
                </button>
                {showBlueprint && (
                  <div className="mt-2.5 overflow-hidden rounded-xl border border-ink-primary/12 bg-canvas">
                    <img
                      src={blueprintSvg}
                      alt={`${unit.yearGroup} ${unit.title} concept blueprint`}
                      loading="lazy"
                      decoding="async"
                      className="w-full max-h-[300px] object-contain block mx-auto"
                    />
                  </div>
                )}
              </div>
            )}
          </section>
          )}

          {/* Visual Picture, Blueprint & 1-Min Lesson Video Guide in Step 2 Checklist */}
          {sequencedMode === 'learn-steps' && (
            <div className="no-print">
              <SafeLessonMediaStrip
                unit={unit}
                lesson={lesson}
                mode="compact"
                pupilOnly
                reducedMotion={reducedMotion}
                showArabicGlossary={showArabicGlossary}
              />
            </div>
          )}

          {/* Step-by-Step Guide RIGHT AT THE TOP (Scratch-style colour-coded instruction callouts) */}
          <section className="studio-card surface-elevated lesson-frame-emerald p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-3">
              <div>
                <h2 className="font-display text-base sm:text-lg font-extrabold tracking-tight text-ink-primary">
                  Step-by-Step Guide (Follow Along!)
                </h2>
                <p className="text-xs sm:text-sm text-ink-secondary">
                  Tick each colour-coded Computing block as you try it—ticks save automatically.
                </p>
              </div>
              <span className="no-print rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 font-mono text-xs font-extrabold text-emerald-900 dark:text-emerald-200 tabular-nums">
                {completedCount} / {pack.stepByStep.length} ticked
              </span>
            </div>

            <ol className="mt-3.5 space-y-2.5">
              {pack.stepByStep.map((step, idx) => {
                const done = Boolean(checkedSteps[idx]);
                const callout = SCRATCH_STEP_CALLOUTS[idx % SCRATCH_STEP_CALLOUTS.length];
                return (
                  <li key={idx}>
                    <div
                      className={`flex items-start justify-between gap-2.5 rounded-xl border p-3 sm:p-3.5 transition-all ${
                        done
                          ? 'border-emerald-400 bg-emerald-50/75 dark:bg-emerald-950/35'
                          : `border-slate-200 dark:border-slate-700 ${callout.cls} hover:border-strand-systems`
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleStep(idx)}
                        className="print-keep-btn flex flex-1 items-start gap-3 text-left min-h-[44px] py-0.5"
                      >
                        <span
                          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-bold transition-colors ${
                            done
                              ? 'border-emerald-600 bg-emerald-500 text-white'
                              : 'border-blue-300 bg-strand-systems-tint text-strand-systems-deep'
                          }`}
                        >
                          {done ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                        </span>
                        <div className="min-w-0 space-y-1">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-xs font-extrabold ${callout.badgeBg}`}
                          >
                            {callout.badge} · Block {idx + 1}
                          </span>
                          <span
                            className={`block text-sm sm:text-base leading-relaxed ${
                              done ? 'text-emerald-950 dark:text-emerald-100 font-semibold' : 'text-ink-primary'
                            }`}
                          >
                            {step}
                          </span>
                        </div>
                      </button>
                      <SpeechButton
                        text={`Step ${idx + 1}. ${step}`}
                        label="Read to Me"
                      />
                    </div>
                  </li>
                );
              })}
            </ol>

            {!sequencedMode && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3.5 no-print">
              <button
                type="button"
                onClick={onStartCheckIn}
                className="studio-btn-secondary min-h-[44px] text-xs px-4"
              >
                Skip to Check-In &amp; Quiz
              </button>
              <button
                type="button"
                onClick={() => handleSelectCategory('studio')}
                className="studio-btn-primary min-h-[44px] text-xs px-4"
              >
                Next: 2. Open Simulator &amp; Tools
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
            )}
          </section>
        </div>
      )}

      {/* ======================== TAB 2: INTERACTIVE SIMULATOR & TOOLS ======================== */}
      {(sequencedMode === 'practical-lab' || (!sequencedMode && activeCategory === 'studio')) && (
        <div className="space-y-4">
          <Suspense fallback={<HouseStyleLoader variant="compact" title="Loading visual lab…" />}>
            <LessonVisualConceptBoard
              key={`${unit.id}-${lesson.id}`}
              lesson={lesson}
              unit={unit}
              student={student}
            />
          </Suspense>

          <ScratchLessonSpotlight
            key={`scratch-${unit.id}-${lesson.id}`}
            lesson={lesson}
            unit={unit}
            onOpenFullGuide={onOpenScratchGuide}
          />
          <ComputingToolSpotlight
            key={`tool-${unit.id}-${lesson.id}`}
            lesson={lesson}
            unit={unit}
            onOpenAllTools={onOpenToolsGuide}
          />

          {!sequencedMode && (
          <div className="grid grid-cols-2 gap-2.5 no-print">
            <button
              type="button"
              onClick={() => handleSelectCategory('steps')}
              className="studio-btn-secondary min-h-[44px] w-full text-xs px-3"
            >
              ← Back to Steps
            </button>
            <button
              type="button"
              onClick={() => handleSelectCategory('practice')}
              className="studio-btn-primary min-h-[44px] w-full text-xs px-3"
            >
              Next: 3. Example &amp; Task
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
          )}
        </div>
      )}

      {/* ======================== TAB 3: WORKED EXAMPLE & DIFFERENTIATED TASK ======================== */}
      {(sequencedMode === 'practical-lab' || (!sequencedMode && activeCategory === 'practice')) && (
        <div className="space-y-4">
          {!sequencedMode && (
          <section className="studio-card lesson-frame-emerald p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-strand-systems-deep">
                  <Lightbulb className="h-4 w-4 text-amber-500" />
                  <span>Section 3 · Example to Follow</span>
                </div>
                <h2 className="mt-1 font-display text-lg font-bold text-slate-900">
                  {pack.workedExample.title}
                </h2>
              </div>
              <SpeechButton
                text={`Worked example: ${pack.workedExample.title}. ${pack.workedExample.walkthrough}. Remember: ${pack.workedExample.takeaway}`}
                label="Read worked example aloud"
              />
            </div>

            <p className="text-sm sm:text-base leading-relaxed text-slate-700">
              {pack.workedExample.walkthrough}
            </p>

            {lesson.visualPreview && (
              <div className="pt-1">
                <VisualCodePreview preview={lesson.visualPreview} />
              </div>
            )}

            <div className="rounded-xl border border-emerald-300 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-950">
              <strong className="font-bold">Key Takeaway: </strong>
              {pack.workedExample.takeaway}
            </div>
          </section>
          )}

          <section className="studio-card surface-elevated lesson-frame-cobalt p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-strand-systems-deep dark:text-blue-300">
                    <Home className="h-4 w-4" />
                    <span>Your Practical Task · {unit.yearGroup}</span>
                  </div>
                  <h2 className="mt-1 font-display text-lg sm:text-xl font-extrabold tracking-tight text-ink-primary">
                    {pack.tryAtHome.title}
                  </h2>
                </div>

                <div className="grid grid-cols-3 gap-1.5 w-full sm:w-auto rounded-2xl border border-ink-primary/15 dark:border-slate-700 bg-canvas dark:bg-slate-800/80 p-1.5 no-print">
                  {(
                    [
                      { id: 'support', label: 'Support' },
                      { id: 'core', label: 'Core' },
                      { id: 'stretch', label: 'Stretch' },
                    ] as const
                  ).map((tier) => (
                    <button
                      key={tier.id}
                      type="button"
                      data-custom-sfx="true"
                      onClick={() => {
                        magicSoundFx.playTap();
                        setSelectedTier(tier.id);
                      }}
                      className={`tactile-pill min-h-[48px] w-full rounded-xl border-2 border-b-4 active:border-b-0 active:translate-y-[3px] px-3.5 text-xs font-extrabold transition-all duration-150 whitespace-nowrap ${
                        selectedTier === tier.id
                          ? 'border-strand-systems-deep border-b-blue-950 bg-strand-systems text-white shadow-sm'
                          : 'border-slate-200 border-b-slate-300 dark:border-slate-700 dark:border-b-slate-950 bg-white dark:bg-slate-900 text-ink-primary hover:border-strand-systems/50'
                      }`}
                    >
                      {tier.label}
                    </button>
                  ))}
                </div>
              </div>

              {sequencedMode === 'practical-lab' ? (
                <div
                  className={`rounded-2xl border p-4 sm:p-5 space-y-1.5 transition-all ${
                    selectedTier === 'support'
                      ? 'border-strand-systems/40 bg-strand-systems/8 dark:bg-blue-950/35'
                      : selectedTier === 'stretch'
                        ? 'border-strand-programming/40 bg-strand-programming/10 dark:bg-emerald-950/35'
                        : 'border-strand-data/45 bg-strand-data/10 dark:bg-amber-950/35'
                  }`}
                >
                  <p
                    className={`font-mono text-xs font-extrabold ${
                      selectedTier === 'support'
                        ? 'text-strand-systems dark:text-blue-300'
                        : selectedTier === 'stretch'
                          ? 'text-strand-programming dark:text-emerald-300'
                          : 'text-strand-data-deep dark:text-amber-300'
                    }`}
                  >
                    {selectedTier === 'support'
                      ? 'Support Pathway (Guided)'
                      : selectedTier === 'stretch'
                        ? 'Stretch Pathway (Extra Challenge)'
                        : 'Core Pathway (Main Task)'}
                  </p>
                  <p className="text-sm sm:text-base leading-relaxed text-ink-primary">
                    {selectedTier === 'support'
                      ? lesson.teachingAids?.assignableCards.find(
                          (c) => c.category === 'starter-scaffold'
                        )?.summary ||
                        `Focus on steps 1–2 of the guide first: ${pack.stepByStep[0] ?? lesson.learningObjective}`
                      : selectedTier === 'stretch'
                        ? lesson.teachingAids?.assignableCards.find(
                            (c) => c.category === 'stretch-challenge'
                          )?.summary ||
                          lesson.exceedingChallenge?.prompt ||
                          'Extend your project with one extra creative feature and explain how it works.'
                        : pack.tryAtHome.instructions}
                  </p>
                </div>
              ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3 items-stretch">
                <div
                  className={`h-full flex flex-col rounded-2xl border p-4 space-y-1.5 transition-all ${
                    selectedTier === 'support'
                      ? 'border-strand-systems/60 bg-strand-systems/8 shadow-xs'
                      : 'border-strand-systems/25 bg-slate-50/70 dark:bg-slate-800/50'
                  }`}
                >
                  <p className="font-mono text-xs font-extrabold text-strand-systems">
                    Support Pathway
                  </p>
                  <p className="text-xs sm:text-sm leading-relaxed text-ink-secondary">
                    {lesson.teachingAids?.assignableCards.find(
                      (c) => c.category === 'starter-scaffold'
                    )?.summary ||
                      `Focus on steps 1–2 of the guide first: ${pack.stepByStep[0] ?? lesson.learningObjective}`}
                  </p>
                </div>

                <div
                  className={`h-full flex flex-col rounded-2xl border p-4 space-y-1.5 transition-all ${
                    selectedTier === 'core'
                      ? 'border-strand-data/60 bg-strand-data/10 shadow-xs'
                      : 'border-strand-data/30 bg-slate-50/70 dark:bg-slate-800/50'
                  }`}
                >
                  <p className="font-mono text-xs font-extrabold text-strand-data-deep">
                    Core Pathway
                  </p>
                  <p className="text-xs sm:text-sm leading-relaxed text-ink-secondary">
                    {pack.tryAtHome.instructions}
                  </p>
                </div>

                <div
                  className={`h-full flex flex-col rounded-2xl border p-4 space-y-1.5 transition-all ${
                    selectedTier === 'stretch'
                      ? 'border-strand-programming/60 bg-strand-programming/10 shadow-xs'
                      : 'border-strand-programming/25 bg-slate-50/70 dark:bg-slate-800/50'
                  }`}
                >
                  <p className="font-mono text-xs font-extrabold text-strand-programming">
                    Stretch Pathway
                  </p>
                  <p className="text-xs sm:text-sm leading-relaxed text-ink-secondary">
                    {lesson.teachingAids?.assignableCards.find(
                      (c) => c.category === 'stretch-challenge'
                    )?.summary ||
                      lesson.exceedingChallenge?.prompt ||
                      'Extend your project with one extra creative feature and explain how it works.'}
                  </p>
                </div>
              </div>
              )}

              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-xs sm:text-sm text-ink-secondary">
                <strong className="text-ink-primary">Recommended Tool:</strong> {pack.tryAtHome.toolName}
              </div>
            </div>

            {pack.tryAtHome.toolUrl && /^https?:\/\//i.test(pack.tryAtHome.toolUrl.trim()) && (
              <div className="flex flex-wrap items-center gap-2 no-print">
                <a
                  href={pack.tryAtHome.toolUrl.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tactile-btn-primary min-h-[44px] text-xs sm:text-sm px-4 whitespace-nowrap"
                >
                  Open {pack.tryAtHome.toolName}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                {pack.tryAtHome.toolUrl.includes('scratch.mit.edu') && (
                  <ScratchCopyLinkButton url={pack.tryAtHome.toolUrl.trim()} label="Copy Link" />
                )}
              </div>
            )}

            {student && (
              <TaskProofUploader
                storageKey={`mycomputing_practical_proof_${student.code}_${lesson.id}_${selectedTier}`}
                title={`Submit Your ${selectedTier === 'stretch' ? 'Stretch' : selectedTier === 'support' ? 'Support' : 'Core'} Creation`}
                subtitle={`Finished designing in ${pack.tryAtHome.toolName}? Paste your share link or upload a photo/export file here as proof of your work.`}
              />
            )}

            {!sequencedMode && (
            <div className="grid grid-cols-2 gap-2.5 border-t border-ink-primary/12 pt-3.5 no-print">
              <button
                type="button"
                onClick={() => handleSelectCategory('studio')}
                className="tactile-btn-secondary w-full text-xs px-3"
              >
                ← Back to Simulator
              </button>
              <button
                type="button"
                onClick={onStartCheckIn}
                className="tactile-btn-primary w-full text-xs px-3"
              >
                Go to Check-In &amp; Quiz
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>
            )}
          </section>

          {/* Collapsible Gold-Bordered Exceeding Challenge Card */}
          <section
            aria-label="Exceeding Challenge"
            className="exceeding-gold-card rounded-2xl p-4 sm:p-5 space-y-2.5 no-print"
          >
            <button
              type="button"
              data-custom-sfx="true"
              onClick={() =>
                setExceedingOpen((v) => {
                  const next = !v;
                  if (next) magicSoundFx.playHoloExpand();
                  else magicSoundFx.playHoloCollapse();
                  return next;
                })
              }
              aria-expanded={exceedingOpen}
              className="flex min-h-[48px] w-full items-center justify-between gap-3 text-left rounded-xl border-2 border-amber-400/70 border-b-4 border-b-amber-600/80 active:border-b-0 active:translate-y-[3px] bg-white/75 dark:bg-slate-900/75 px-3 py-2 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-slate-950 font-extrabold shadow-xs">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <span className="block font-display text-sm sm:text-base font-extrabold text-amber-950 dark:text-amber-200">
                    🌟 Exceeding Challenge
                  </span>
                  <span className="block text-xs font-semibold text-amber-900/90 dark:text-amber-300/90">
                    Optional greater-depth mission if you finish your main build early
                  </span>
                </div>
              </div>
              <span className="shrink-0 rounded-xl border border-amber-500/40 bg-white/80 dark:bg-slate-900/80 px-3 py-1.5 font-mono text-xs font-extrabold text-amber-950 dark:text-amber-200">
                {exceedingOpen ? 'Hide ▲' : 'Open ▼'}
              </span>
            </button>

            {exceedingOpen && (
              <div className="rounded-xl border border-amber-300/70 bg-white/90 dark:bg-slate-900/90 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="flex-1 min-w-[200px] text-sm sm:text-base leading-relaxed font-medium text-ink-primary">
                    {lesson.exceedingChallenge?.prompt ||
                      lesson.teachingAids?.assignableCards.find((c) => c.category === 'stretch-challenge')?.summary ||
                      'Add an extra conditional branch, timer, or custom sound effect to improve your programme, then test it carefully to check for bugs!'}
                  </p>
                  <SpeechButton
                    text={`Exceeding Challenge: ${
                      lesson.exceedingChallenge?.prompt ||
                      lesson.teachingAids?.assignableCards.find((c) => c.category === 'stretch-challenge')?.summary ||
                      'Add an extra conditional branch, timer, or custom sound effect to improve your programme, then test it carefully to check for bugs!'
                    }${lesson.exceedingChallenge?.explanation ? `. Goal: ${lesson.exceedingChallenge.explanation}` : ''}`}
                    label="Read to Me"
                    size="sm"
                  />
                </div>
                {lesson.exceedingChallenge?.explanation && (
                  <p className="text-xs font-semibold text-amber-900 dark:text-amber-300">
                    Goal: {lesson.exceedingChallenge.explanation}
                  </p>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ======================== SEQUENCED STEP 3: COLLAPSIBLE HELP STRIP ======================== */}
      {sequencedMode === 'practical-lab' && (() => {
        const safeExternal = (pack.externalResources ?? []).filter((res) => isSafeHttpUrl(res.url));
        const visibleExternal =
          typeof maxResources === 'number'
            ? safeExternal.slice(0, Math.max(0, maxResources))
            : safeExternal;

        return (
          <div className="space-y-3 no-print">
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-2xs">
              <span className="px-1.5 text-xs font-extrabold text-slate-500">
                Need help?
              </span>
              <button
                type="button"
                onClick={() => setOpenHelpDrawer((prev) => (prev === 'example' ? null : 'example'))}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                  openHelpDrawer === 'example'
                    ? 'border-strand-programming bg-strand-programming text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-strand-programming'
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5" />
                <span>Worked Example</span>
              </button>
              <button
                type="button"
                onClick={() => setOpenHelpDrawer((prev) => (prev === 'fixes' ? null : 'fixes'))}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                  openHelpDrawer === 'fixes'
                    ? 'border-strand-data bg-strand-data text-slate-950'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-strand-data'
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>Quick Fixes ({pack.quickRescue.length})</span>
              </button>
              {visibleExternal.length > 0 && (
                <button
                  type="button"
                  onClick={() => setOpenHelpDrawer((prev) => (prev === 'links' ? null : 'links'))}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                    openHelpDrawer === 'links'
                      ? 'border-strand-systems bg-strand-systems text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-strand-systems'
                  }`}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Extra Resources ({visibleExternal.length})</span>
                </button>
              )}
            </div>

            {openHelpDrawer === 'example' && (
              <section className="studio-card lesson-frame-emerald p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-strand-systems-deep">
                      <Lightbulb className="h-4 w-4 text-amber-500" />
                      <span>Worked Example to Follow</span>
                    </div>
                    <h2 className="mt-1 font-display text-lg font-bold text-slate-900">
                      {pack.workedExample.title}
                    </h2>
                  </div>
                  <SpeechButton
                    text={`Worked example: ${pack.workedExample.title}. ${pack.workedExample.walkthrough}. Remember: ${pack.workedExample.takeaway}`}
                    label="Read worked example aloud"
                  />
                </div>
                <p className="text-sm leading-relaxed text-slate-700">
                  {pack.workedExample.walkthrough}
                </p>
                {lesson.visualPreview && (
                  <div className="pt-1">
                    <VisualCodePreview preview={lesson.visualPreview} />
                  </div>
                )}
                <div className="rounded-xl border border-emerald-300 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-950">
                  <strong className="font-bold">Key Takeaway: </strong>
                  {pack.workedExample.takeaway}
                </div>
              </section>
            )}

            {openHelpDrawer === 'fixes' && (
              <div className="space-y-4">
                <section className="studio-card lesson-frame-marigold p-5 space-y-4">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-strand-data-deep">
                    <HelpCircle className="h-4 w-4 text-strand-data-deep" />
                    <span>Got Stuck? Quick Troubleshooting</span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 items-stretch">
                    {pack.quickRescue.map((item, idx) => (
                      <div
                        key={idx}
                        className="h-full rounded-2xl border border-strand-data/35 bg-strand-data/8 dark:bg-amber-950/35 p-4 text-sm space-y-1"
                      >
                        <p className="font-bold text-ink-primary">“{item.problem}”</p>
                        <p className="text-ink-secondary leading-relaxed">{item.fix}</p>
                      </div>
                    ))}
                  </div>
                </section>
                {unit.yearGroup === 'Year 3' && unit.term === 'Term 1' && (
                  <Year3OnlineSafetyCharter studentCode={studentCode} />
                )}
              </div>
            )}

            {openHelpDrawer === 'links' && visibleExternal.length > 0 && (
              <section className="studio-card lesson-frame-vermilion p-5 space-y-3.5">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Extra Resources from {liveTeacherName}
                  </h2>
                  <p className="text-xs text-slate-600">
                    Lesson slides, worksheets, and interactive links attached for this week.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {visibleExternal.map((res) => {
                    const Icon =
                      res.kind === 'slides'
                        ? Presentation
                        : res.kind === 'video'
                          ? PlayCircle
                          : res.kind === 'worksheet'
                            ? FileText
                            : ExternalLink;
                    return (
                      <a
                        key={res.id}
                        href={res.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-w-0 items-start justify-between gap-3 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/85 dark:bg-slate-800/55 p-4 hover:border-strand-systems/60 hover:bg-strand-systems-tint/60 transition-all"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-strand-systems-tint text-strand-systems-deep">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 break-words">
                              {res.title}
                            </p>
                            <p className="text-xs text-slate-600 capitalize break-words">
                              {res.kind === 'slides' ? 'Presentation Slides' : res.kind}
                              {res.note ? ` · ${res.note}` : ''}
                            </p>
                          </div>
                        </div>
                        <ExternalLink className="h-4 w-4 text-strand-systems-deep shrink-0 mt-1" />
                      </a>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        );
      })()}

      {/* ======================== TAB 4: QUICK FIXES, SAFETY & RESOURCES (Standalone Mode) ======================== */}
      {!sequencedMode && activeCategory === 'rescue' && (
        <div className="space-y-4">
          <section className="studio-card lesson-frame-marigold p-5 space-y-4">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-strand-data-deep">
              <HelpCircle className="h-4 w-4 text-strand-data-deep" />
              <span>Got Stuck? Quick Troubleshooting</span>
            </div>
            <h2 className="font-display text-lg font-bold text-ink-primary">
              Common Troubleshooting Fixes
            </h2>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 items-stretch">
              {pack.quickRescue.map((item, idx) => (
                <div
                  key={idx}
                  className="h-full rounded-2xl border border-strand-data/35 bg-strand-data/8 dark:bg-amber-950/35 p-4 text-sm space-y-1"
                >
                  <p className="font-bold text-ink-primary">“{item.problem}”</p>
                  <p className="text-ink-secondary leading-relaxed">{item.fix}</p>
                </div>
              ))}
            </div>
          </section>

          {unit.yearGroup === 'Year 3' && unit.term === 'Term 1' && (
            <Year3OnlineSafetyCharter studentCode={studentCode} />
          )}

          <div className="no-print">
            <SafeLessonMediaStrip
              unit={unit}
              lesson={lesson}
              mode="full"
              pupilOnly
              defaultTab="video"
              reducedMotion={reducedMotion}
            />
          </div>

          {(() => {
            const safeExternal = (pack.externalResources ?? []).filter((res) =>
              isSafeHttpUrl(res.url)
            );
            const visibleExternal =
              typeof maxResources === 'number'
                ? safeExternal.slice(0, Math.max(0, maxResources))
                : safeExternal;
            if (visibleExternal.length === 0) return null;
            return (
              <section className="studio-card lesson-frame-vermilion p-5 space-y-3.5">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Extra Resources from {liveTeacherName}
                  </h2>
                  <p className="text-xs text-slate-600">
                    Lesson slides, worksheets, and interactive links attached for this week.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {visibleExternal.map((res) => {
                    const Icon =
                      res.kind === 'slides'
                        ? Presentation
                        : res.kind === 'video'
                          ? PlayCircle
                          : res.kind === 'worksheet'
                            ? FileText
                            : ExternalLink;
                    return (
                      <a
                        key={res.id}
                        href={res.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-w-0 items-start justify-between gap-3 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/85 dark:bg-slate-800/55 p-4 hover:border-strand-systems/60 hover:bg-strand-systems-tint/60 transition-all"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-strand-systems-tint text-strand-systems-deep">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 break-words">
                              {res.title}
                            </p>
                            <p className="text-xs text-slate-600 capitalize break-words">
                              {res.kind === 'slides' ? 'Presentation Slides' : res.kind}
                              {res.note ? ` · ${res.note}` : ''}
                            </p>
                          </div>
                        </div>
                        <ExternalLink className="h-4 w-4 text-strand-systems-deep shrink-0 mt-1" />
                      </a>
                    );
                  })}
                </div>
              </section>
            );
          })()}
        </div>
      )}
    </div>
  );
}

