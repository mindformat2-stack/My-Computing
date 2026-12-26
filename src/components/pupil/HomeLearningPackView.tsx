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
import { printDomElement } from '../../utils/printHelper';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { toSafeResourceHref } from '../../utils/urlSafety';
import { ComputingToolSpotlight } from '../shared/ComputingToolStudio';
import { HouseStyleLoader } from '../shared/HouseStyleLoader';
import { HouseStyleIcon } from '../shared/SchoolBrandMark';

const LessonVisualConceptBoard = lazy(() =>
  import('../shared/LessonVisualConceptBoard').then((m) => ({ default: m.LessonVisualConceptBoard }))
);
import {
  ScratchCopyLinkButton,
  ScratchLessonSpotlight,
} from '../shared/ScratchVisualStudio';
import { SpeechButton } from '../shared/SpeechButton';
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
  maxResources?: number | null;
  sequencedMode?: 'learn-steps' | 'practical-lab';
  onStartCheckIn: () => void;
  onOpenScratchGuide?: () => void;
  onOpenToolsGuide?: () => void;
}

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
  const [showBlueprint, setShowBlueprint] = useState(false);
  const [openHelpDrawer, setOpenHelpDrawer] = useState<'example' | 'fixes' | 'links' | null>(null);
  const packRef = useRef<HTMLDivElement | null>(null);
  const pack = lesson.homePack;
  const scratchLesson = isScratchUnit(unit);

  useEffect(() => {
    setActiveCategory(requestedCategory?.category ?? 'steps');
    setSelectedTier('core');
    setShowBlueprint(false);
    setOpenHelpDrawer(null);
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
                className={`inline-flex min-h-[44px] sm:min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#2554D4] text-white shadow-xs'
                    : 'bg-[#F7F6F2] text-slate-700 hover:bg-[#EEF3FF] hover:text-[#1A3DA0]'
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
          className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:border-[#2554D4] hover:text-[#2554D4] shrink-0"
        >
          <Printer className="h-3.5 w-3.5 text-[#2554D4]" />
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
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold text-[#2554D4]">
                    <span className="inline-flex items-center gap-1">
                      <HouseStyleIcon id={getUnitCurriculumIconId(unit)} className="h-4 w-4" />
                      {unit.strand ?? 'Computing'}
                    </span>
                    {unit.softwareTool && (
                      <>
                        <span className="text-slate-300">·</span>
                        <span className="inline-flex items-center gap-1 text-slate-700">
                          <Laptop className="h-3.5 w-3.5 text-[#1A3DA0]" />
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
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F7F6F2] px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-[#2554D4] hover:text-[#2554D4]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#2554D4]" />
                  {showBlueprint ? 'Hide Unit Diagram Blueprint' : 'View Unit Diagram Blueprint'}
                </button>
                {showBlueprint && (
                  <div className="mt-2.5 overflow-hidden rounded-xl border border-[#111827]/12 bg-[#F7F6F2]">
                    <img
                      src={blueprintSvg}
                      alt={`${unit.yearGroup} ${unit.title} concept blueprint`}
                      className="w-full max-h-[300px] object-contain block mx-auto"
                    />
                  </div>
                )}
              </div>
            )}
          </section>
          )}

          {/* Step-by-Step Guide RIGHT AT THE TOP */}
          <section className="studio-card lesson-frame-emerald p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900">
                  Step-by-Step Guide (Follow Along!)
                </h2>
                <p className="text-xs text-slate-600">
                  Tick each step as you try it—ticks save automatically.
                </p>
              </div>
              <span className="no-print rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-xs font-extrabold text-emerald-900 tabular-nums">
                {completedCount} / {pack.stepByStep.length} ticked
              </span>
            </div>

            <ol className="mt-3.5 space-y-2.5">
              {pack.stepByStep.map((step, idx) => {
                const done = Boolean(checkedSteps[idx]);
                return (
                  <li key={idx}>
                    <div
                      className={`flex items-start justify-between gap-2.5 rounded-xl border-2 p-3 sm:p-3.5 transition-colors ${
                        done
                          ? 'border-emerald-400 bg-emerald-50/70'
                          : 'border-slate-200 bg-[#F7F6F2]/70 hover:border-[#2554D4] hover:bg-white'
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
                              : 'border-blue-300 bg-[#DCE6FF] text-[#1A3DA0]'
                          }`}
                        >
                          {done ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                        </span>
                        <span
                          className={`text-sm sm:text-[15px] leading-relaxed ${
                            done ? 'text-emerald-950 font-semibold' : 'text-slate-800'
                          }`}
                        >
                          {step}
                        </span>
                      </button>
                      <SpeechButton
                        text={`Step ${idx + 1}. ${step}`}
                        label={`Read step ${idx + 1} aloud`}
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
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1A3DA0]">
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

          <section className="studio-card lesson-frame-cobalt p-5 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1A3DA0]">
                    <Home className="h-4 w-4" />
                    <span>Your Practical Task · {unit.yearGroup}</span>
                  </div>
                  <h2 className="mt-1 font-display text-lg font-bold text-slate-900">
                    {pack.tryAtHome.title}
                  </h2>
                </div>

                <div className="grid grid-cols-3 gap-1 w-full sm:w-auto rounded-xl border border-[#111827]/15 bg-[#F7F6F2] p-1 no-print">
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
                      onClick={() => setSelectedTier(tier.id)}
                      className={`min-h-[40px] sm:min-h-[34px] w-full rounded-lg border px-3 text-xs font-bold transition-colors whitespace-nowrap ${
                        selectedTier === tier.id
                          ? 'border-[#1B3FA8] bg-[#2554D4] text-white shadow-xs'
                          : 'border-transparent bg-white text-[#111827] hover:border-[#2554D4]/40'
                      }`}
                    >
                      {tier.label}
                    </button>
                  ))}
                </div>
              </div>

              {sequencedMode === 'practical-lab' ? (
                <div
                  className={`rounded-xl border-2 p-4 space-y-1.5 transition-all ${
                    selectedTier === 'support'
                      ? 'border-[#2554D4] bg-[#2554D4]/8'
                      : selectedTier === 'stretch'
                        ? 'border-[#0F8B6D] bg-[#0F8B6D]/10'
                        : 'border-[#D98A16] bg-[#D98A16]/10'
                  }`}
                >
                  <p
                    className={`font-mono text-xs font-extrabold uppercase tracking-wider ${
                      selectedTier === 'support'
                        ? 'text-[#2554D4]'
                        : selectedTier === 'stretch'
                          ? 'text-[#0F8B6D]'
                          : 'text-[#B4700C]'
                    }`}
                  >
                    {selectedTier === 'support'
                      ? 'Support Pathway (Guided)'
                      : selectedTier === 'stretch'
                        ? 'Stretch Pathway (Extra Challenge)'
                        : 'Core Pathway (Main Task)'}
                  </p>
                  <p className="text-sm leading-relaxed text-slate-800">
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
                  className={`h-full flex flex-col rounded-xl border-2 p-4 space-y-1.5 transition-all ${
                    selectedTier === 'support'
                      ? 'border-[#2554D4] bg-[#2554D4]/8 shadow-xs'
                      : 'border-[#2554D4]/40 bg-[#F7F6F2]'
                  }`}
                >
                  <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-[#2554D4]">
                    Support Pathway
                  </p>
                  <p className="text-xs sm:text-sm leading-relaxed text-[#475467]">
                    {lesson.teachingAids?.assignableCards.find(
                      (c) => c.category === 'starter-scaffold'
                    )?.summary ||
                      `Focus on steps 1–2 of the guide first: ${pack.stepByStep[0] ?? lesson.learningObjective}`}
                  </p>
                </div>

                <div
                  className={`h-full flex flex-col rounded-xl border-2 p-4 space-y-1.5 transition-all ${
                    selectedTier === 'core'
                      ? 'border-[#D98A16] bg-[#D98A16]/10 shadow-xs'
                      : 'border-[#D98A16]/45 bg-[#F7F6F2]'
                  }`}
                >
                  <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-[#B4700C]">
                    Core Pathway
                  </p>
                  <p className="text-xs sm:text-sm leading-relaxed text-[#475467]">
                    {pack.tryAtHome.instructions}
                  </p>
                </div>

                <div
                  className={`h-full flex flex-col rounded-xl border-2 p-4 space-y-1.5 transition-all ${
                    selectedTier === 'stretch'
                      ? 'border-[#0F8B6D] bg-[#0F8B6D]/10 shadow-xs'
                      : 'border-[#0F8B6D]/40 bg-[#F7F6F2]'
                  }`}
                >
                  <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-[#0F8B6D]">
                    Stretch Pathway
                  </p>
                  <p className="text-xs sm:text-sm leading-relaxed text-[#475467]">
                    {lesson.teachingAids?.assignableCards.find(
                      (c) => c.category === 'stretch-challenge'
                    )?.summary ||
                      lesson.exceedingChallenge?.prompt ||
                      'Extend your project with one extra creative feature and explain how it works.'}
                  </p>
                </div>
              </div>
              )}

              <div className="rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                <strong className="text-slate-900">Recommended Tool:</strong> {pack.tryAtHome.toolName}
              </div>
            </div>

            {pack.tryAtHome.toolUrl && (
              <div className="flex flex-wrap items-center gap-2 no-print">
                <a
                  href={pack.tryAtHome.toolUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="studio-btn-primary min-h-[44px] text-xs px-4 whitespace-nowrap"
                >
                  Open {pack.tryAtHome.toolName}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                {pack.tryAtHome.toolUrl.includes('scratch.mit.edu') && (
                  <ScratchCopyLinkButton url={pack.tryAtHome.toolUrl} label="Copy Link" />
                )}
              </div>
            )}

            {!sequencedMode && (
            <div className="grid grid-cols-2 gap-2.5 border-t border-[#111827]/12 pt-3.5 no-print">
              <button
                type="button"
                onClick={() => handleSelectCategory('studio')}
                className="studio-btn-secondary min-h-[44px] w-full text-xs px-3"
              >
                ← Back to Simulator
              </button>
              <button
                type="button"
                onClick={onStartCheckIn}
                className="studio-btn-primary min-h-[44px] w-full text-xs px-3"
              >
                Go to Check-In &amp; Quiz
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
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
              <span className="px-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                Need help?
              </span>
              <button
                type="button"
                onClick={() => setOpenHelpDrawer((prev) => (prev === 'example' ? null : 'example'))}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                  openHelpDrawer === 'example'
                    ? 'border-[#0F8B6D] bg-[#0F8B6D] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#0F8B6D]'
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5" />
                <span>Worked Example</span>
              </button>
              <button
                type="button"
                onClick={() => setOpenHelpDrawer((prev) => (prev === 'fixes' ? null : 'fixes'))}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                  openHelpDrawer === 'fixes'
                    ? 'border-[#D98A16] bg-[#D98A16] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#D98A16]'
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>Quick Fixes ({pack.quickRescue.length})</span>
              </button>
              {visibleExternal.length > 0 && (
                <button
                  type="button"
                  onClick={() => setOpenHelpDrawer((prev) => (prev === 'links' ? null : 'links'))}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                    openHelpDrawer === 'links'
                      ? 'border-[#2554D4] bg-[#2554D4] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#2554D4]'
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
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1A3DA0]">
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
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D98A16]">
                    <HelpCircle className="h-4 w-4 text-[#D98A16]" />
                    <span>Got Stuck? Quick Troubleshooting</span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 items-stretch">
                    {pack.quickRescue.map((item, idx) => (
                      <div
                        key={idx}
                        className="h-full rounded-xl border-2 border-[#D98A16]/55 bg-[#D98A16]/8 p-4 text-sm space-y-1"
                      >
                        <p className="font-bold text-[#111827]">“{item.problem}”</p>
                        <p className="text-[#475467] leading-relaxed">{item.fix}</p>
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
                        className="flex min-w-0 items-start justify-between gap-3 rounded-xl border-2 border-slate-300 bg-slate-50 p-4 hover:border-[#2554D4] hover:bg-[#EEF3FF]/60 transition-colors"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#DCE6FF] text-[#1A3DA0]">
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
                        <ExternalLink className="h-4 w-4 text-[#1A3DA0] shrink-0 mt-1" />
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
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D98A16]">
              <HelpCircle className="h-4 w-4 text-[#D98A16]" />
              <span>Got Stuck? Quick Troubleshooting</span>
            </div>
            <h2 className="font-display text-lg font-bold text-[#111827]">
              Common Troubleshooting Fixes
            </h2>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 items-stretch">
              {pack.quickRescue.map((item, idx) => (
                <div
                  key={idx}
                  className="h-full rounded-xl border-2 border-[#D98A16]/55 bg-[#D98A16]/8 p-4 text-sm space-y-1"
                >
                  <p className="font-bold text-[#111827]">“{item.problem}”</p>
                  <p className="text-[#475467] leading-relaxed">{item.fix}</p>
                </div>
              ))}
            </div>
          </section>

          {unit.yearGroup === 'Year 3' && unit.term === 'Term 1' && (
            <Year3OnlineSafetyCharter studentCode={studentCode} />
          )}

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
                        className="flex min-w-0 items-start justify-between gap-3 rounded-xl border-2 border-slate-300 bg-slate-50 p-4 hover:border-[#2554D4] hover:bg-[#EEF3FF]/60 transition-colors"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#DCE6FF] text-[#1A3DA0]">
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
                        <ExternalLink className="h-4 w-4 text-[#1A3DA0] shrink-0 mt-1" />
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

