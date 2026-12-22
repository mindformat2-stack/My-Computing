import {
  ArrowRight,
  Blocks,
  BookOpen,
  CheckCircle2,
  Compass,
  ExternalLink,
  FileText,
  HelpCircle,
  Home,
  Laptop,
  Layers,
  Lightbulb,
  PlayCircle,
  Presentation,
  Printer,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { isScratchUnit } from '../../data/scratchVisualLibrary';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Lesson, Student, Unit } from '../../types/afl';
import { printDomElement } from '../../utils/printHelper';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { ComputingToolSpotlight } from '../shared/ComputingToolStudio';
import { LessonPresentationDeck } from '../shared/LessonPresentationDeck';
import { LessonVisualConceptBoard } from '../shared/LessonVisualConceptBoard';
import {
  getLocalUnitBlueprintSvg,
  getUnitCurriculumIconId,
} from '../../data/houseStyleAssets';
import { HouseStyleIcon } from '../shared/SchoolBrandMark';
import {
  ScratchCopyLinkButton,
  ScratchLessonSpotlight,
} from '../shared/ScratchVisualStudio';
import { SpeechButton } from '../shared/SpeechButton';
import { Year3OnlineSafetyCharter } from '../shared/Year3OnlineSafetyCharter';
import { AiStudyCoach } from './AiStudyCoach';
import { VisualCodePreview } from './VisualCodePreview';

type PackCategory = 'steps' | 'presentation' | 'studio' | 'practice' | 'rescue' | 'coach' | 'all';

function isSafeHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

interface HomeLearningPackViewProps {
  lesson: Lesson;
  unit: Unit;
  student?: Student;
  studentCode?: string;
  weekLabel?: string;
  dateRangeLabel?: string;
  onStartCheckIn: () => void;
  onOpenScratchGuide?: () => void;
  onOpenToolsGuide?: () => void;
}

function loadCheckedStepsMap(studentCode: string | undefined, lessonId: string): Record<number, boolean> {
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
  onStartCheckIn,
  onOpenScratchGuide,
  onOpenToolsGuide,
}: HomeLearningPackViewProps) {
  const db = useAfLDatabase();
  const liveTeacherName = sanitiseTeacherProfile(db.settings.teacherProfile).displayName;
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>(() =>
    loadCheckedStepsMap(studentCode, lesson.id)
  );
  const [activeCategory, setActiveCategory] = useState<PackCategory>('steps');
  const [selectedTier, setSelectedTier] = useState<'support' | 'core' | 'stretch'>('core');
  const packRef = useRef<HTMLDivElement | null>(null);
  const pack = lesson.homePack;
  const scratchLesson = isScratchUnit(unit);

  useEffect(() => {
    setActiveCategory('steps');
    setSelectedTier('core');
    setCheckedSteps(loadCheckedStepsMap(studentCode, lesson.id));
  }, [lesson.id, studentCode]);

  const handleSelectCategory = (cat: PackCategory) => {
    setActiveCategory(cat);
    if (cat === 'presentation' && studentCode) {
      dataService.markLessonStepCompleted(studentCode, lesson.id, 'slidesViewed');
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
      <div className="studio-card lesson-frame-cobalt p-6 sm:p-8 space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900">Lesson Guide</h2>
        <p className="text-sm leading-relaxed text-slate-600">{lesson.learningObjective}</p>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-sm text-indigo-950">
          <strong>Quick Tip:</strong> {lesson.quickTip}
        </div>
        <button type="button" onClick={onStartCheckIn} className="studio-btn-primary">
          Go to AfL Check-In &amp; Mini-Game
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  const completedCount = pack.stepByStep.filter((_, idx) => checkedSteps[idx]).length;
  const showSteps = activeCategory === 'steps' || activeCategory === 'all';
  const showPresentation = activeCategory === 'presentation' || activeCategory === 'all';
  const showStudio = activeCategory === 'studio' || activeCategory === 'all';
  const showPractice = activeCategory === 'practice' || activeCategory === 'all';
  const showRescue = activeCategory === 'rescue' || activeCategory === 'all';
  const showCoach = activeCategory === 'coach' || activeCategory === 'all';

  return (
    <div ref={packRef} className="space-y-6 print-home-pack">
      {/* Organised Lesson Category Switcher Bar — Symmetrical Equal-Size Grid */}
      <section className="studio-card lesson-frame-ink overflow-hidden no-print">
        <div className="grid h-1.5 w-full grid-cols-4" aria-hidden="true">
          <div className="bg-[#2554D4]" />
          <div className="bg-[#E04E32]" />
          <div className="bg-[#0F8B6D]" />
          <div className="bg-[#D98A16]" />
        </div>
        <div className="p-4 sm:p-5 space-y-3.5">
        <div className="space-y-0.5">
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#2554D4] whitespace-nowrap truncate">
            Lesson Pack Categories · {weekLabel ?? `Lesson ${lesson.lessonNumber}`}
          </p>
          <p className="text-xs text-[#475467]">
            Work through sections 1 to 6 one step at a time, or tap Show All to view the full sheet.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => handleSelectCategory('steps')}
            title={`1. Big Idea & Steps (${completedCount}/${pack.stepByStep.length})`}
            className={`${
              activeCategory === 'steps' ? 'studio-tab-active' : 'studio-tab-inactive'
            } h-10 w-full px-2.5 text-xs justify-start sm:justify-center`}
          >
            <Compass className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">1. Big Idea ({completedCount}/{pack.stepByStep.length})</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectCategory('presentation')}
            title="2. Lesson Presentation"
            className={`${
              activeCategory === 'presentation' ? 'studio-tab-active' : 'studio-tab-inactive'
            } h-10 w-full px-2.5 text-xs justify-start sm:justify-center`}
          >
            <Presentation className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">2. Lesson Slides</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectCategory('studio')}
            title={`3. ${scratchLesson ? 'Scratch Block Guide' : 'Software Visual Guide'}`}
            className={`${
              activeCategory === 'studio' ? 'studio-tab-active' : 'studio-tab-inactive'
            } h-10 w-full px-2.5 text-xs justify-start sm:justify-center`}
          >
            {scratchLesson ? (
              <Blocks className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Wrench className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="truncate">3. {scratchLesson ? 'Scratch Guide' : 'Visual Guide'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveCategory('practice')}
            title="4. Example & Home Task"
            className={`${
              activeCategory === 'practice' ? 'studio-tab-active' : 'studio-tab-inactive'
            } h-10 w-full px-2.5 text-xs justify-start sm:justify-center`}
          >
            <Lightbulb className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">4. Example &amp; Task</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveCategory('rescue')}
            title="5. Quick Fixes & Resources"
            className={`${
              activeCategory === 'rescue' ? 'studio-tab-active' : 'studio-tab-inactive'
            } h-10 w-full px-2.5 text-xs justify-start sm:justify-center`}
          >
            <HelpCircle className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">5. Quick Fixes</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveCategory('coach')}
            title="6. Ask AI Coach"
            className={`${
              activeCategory === 'coach' ? 'studio-tab-active' : 'studio-tab-inactive'
            } h-10 w-full px-2.5 text-xs justify-start sm:justify-center`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">6. Ask AI Coach</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            title="Show All Sections"
            className={`${
              activeCategory === 'all' ? 'studio-tab-active' : 'studio-tab-inactive'
            } h-10 w-full px-2.5 text-xs justify-start sm:justify-center`}
          >
            <Layers className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Show All</span>
          </button>

          <button
            type="button"
            onClick={handlePrintCard}
            title="Print Study Card"
            className="studio-tab-inactive h-10 w-full px-2.5 text-xs font-semibold text-[#111827] justify-start sm:justify-center"
          >
            <Printer className="h-3.5 w-3.5 shrink-0 text-[#2554D4]" />
            <span className="truncate">Print Card</span>
          </button>
        </div>
        </div>
      </section>

      {/* ======================== CATEGORY 1: BIG IDEA & STEPS ======================== */}
      <div className={showSteps ? 'space-y-6' : 'hidden print:block print:space-y-6'}>
        {/* Start Here: Big Idea Card */}
        <section className="studio-card lesson-frame-cobalt p-5 sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2 min-w-0 flex-1 max-w-3xl">
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-[#2554D4] whitespace-nowrap overflow-x-auto">
                <Compass className="h-3.5 w-3.5 shrink-0" />
                <span>Section 1</span>
                {weekLabel && (
                  <>
                    <span className="text-[#111827]/25" aria-hidden="true">·</span>
                    <span className="font-mono text-[#111827] font-semibold">{weekLabel}</span>
                  </>
                )}
                {dateRangeLabel && (
                  <>
                    <span className="text-[#111827]/25" aria-hidden="true">·</span>
                    <span className="font-mono text-[#475467] font-normal">{dateRangeLabel}</span>
                  </>
                )}
              </div>
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                Lesson Overview &amp; Key Concept
              </h2>
              <p className="text-base leading-relaxed text-slate-700">{pack.bigIdea}</p>
            </div>

            <div className="flex items-center gap-2 no-print shrink-0">
              <SpeechButton
                size="md"
                text={`Key concept for ${lesson.title}. ${pack.bigIdea}`}
                label="Read lesson overview aloud"
              />
            </div>
          </div>

          {/* Unit & Software Context Strip */}
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-200 pt-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <HouseStyleIcon id={getUnitCurriculumIconId(unit)} className="h-5 w-5" />
              <strong className="text-slate-900">Strand:</strong> {unit.strand ?? 'Computing'}
            </span>
            {unit.softwareTool && (
              <span className="inline-flex items-center gap-1.5">
                <Laptop className="h-3.5 w-3.5 text-indigo-700" />
                <strong className="text-slate-900">Tool:</strong> {unit.softwareTool}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <strong className="text-slate-900">Pathways:</strong> Support, Core &amp; Stretch tasks included
            </span>
          </div>

          {(() => {
            const blueprintSvg = getLocalUnitBlueprintSvg(unit);
            if (!blueprintSvg) return null;
            return (
              <div className="mt-5 overflow-hidden rounded-xl border border-[#111827]/12 bg-[#F7F6F2]">
                <img
                  src={blueprintSvg}
                  alt={`${unit.yearGroup} ${unit.title} concept blueprint`}
                  className="w-full h-auto object-contain block"
                />
              </div>
            );
          })()}
        </section>

        {/* Interactive Visual Concept Lab, Strand Poster & Word Wall Explorer (All 144 Lessons) */}
        <LessonVisualConceptBoard lesson={lesson} unit={unit} student={student} />

        {/* Dedicated Year 3 Term 1 Digital Citizenship & Safe Searching Check-In */}
        {unit.yearGroup === 'Year 3' && unit.term === 'Term 1' && (
          <Year3OnlineSafetyCharter studentCode={studentCode} />
        )}

        {/* Step-by-Step Interactive Checklist */}
        <section className="studio-card lesson-frame-emerald p-6 sm:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Step-by-Step Guide (Follow Along!)
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Tick each step as you read or try it on your device at school or home.
              </p>
            </div>
            <span className="no-print rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-mono text-xs font-bold text-indigo-900 tabular-nums">
              {completedCount} / {pack.stepByStep.length} ticked
            </span>
          </div>

          <ol className="mt-5 space-y-3">
            {pack.stepByStep.map((step, idx) => {
              const done = Boolean(checkedSteps[idx]);
              return (
                <li key={idx}>
                  <div
                    className={`flex items-start justify-between gap-3 rounded-xl border-2 p-4 transition-colors ${
                      done
                        ? 'border-emerald-400 bg-emerald-50/70'
                        : 'border-slate-300 bg-slate-50/60 hover:border-indigo-500 hover:bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleStep(idx)}
                      className="print-keep-btn flex flex-1 items-start gap-3.5 text-left"
                    >
                      <span
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-bold transition-colors ${
                          done
                            ? 'border-emerald-600 bg-emerald-500 text-white'
                            : 'border-indigo-300 bg-indigo-100 text-indigo-950'
                        }`}
                      >
                        {done ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                      </span>
                      <span
                        className={`text-sm sm:text-base leading-relaxed ${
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

          {activeCategory === 'steps' && (
            <div className="mt-5 flex justify-end border-t border-slate-200 pt-4 no-print">
              <button
                type="button"
                onClick={() => handleSelectCategory('presentation')}
                className="studio-btn-accent text-xs px-4 py-2"
              >
                Next: 2. Lesson Presentation
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </section>
      </div>

      {/* ======================== CATEGORY 2: INTERACTIVE LESSON PRESENTATION TEACHING AID ======================== */}
      <div className={showPresentation ? 'space-y-6' : 'hidden'}>
        <LessonPresentationDeck lesson={lesson} unit={unit} weekLabel={weekLabel} />

        {activeCategory === 'presentation' && (
          <div className="grid grid-cols-2 gap-2.5 no-print">
            <button
              type="button"
              onClick={() => handleSelectCategory('steps')}
              className="studio-btn-secondary h-10 w-full text-xs px-3 whitespace-nowrap overflow-hidden"
            >
              <span className="truncate">← Back to Big Idea</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectCategory('studio')}
              className="studio-btn-accent h-10 w-full text-xs px-3 whitespace-nowrap overflow-hidden"
            >
              <span className="truncate">Next: 3. {scratchLesson ? 'Scratch Guide' : 'Visual Guide'}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        )}
      </div>

      {/* ======================== CATEGORY 2: SCRATCH / TOOL STUDIO ======================== */}
      <div className={showStudio ? 'space-y-6' : 'hidden print:block print:space-y-6'}>
        <ScratchLessonSpotlight
          lesson={lesson}
          unit={unit}
          onOpenFullGuide={onOpenScratchGuide}
        />
        <ComputingToolSpotlight
          lesson={lesson}
          unit={unit}
          onOpenAllTools={onOpenToolsGuide}
        />

        {activeCategory === 'studio' && (
          <div className="grid grid-cols-2 gap-2.5 no-print">
            <button
              type="button"
              onClick={() => handleSelectCategory('steps')}
              className="studio-btn-secondary h-10 w-full text-xs px-3 whitespace-nowrap overflow-hidden"
            >
              <span className="truncate">← Back to Big Idea</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectCategory('practice')}
              className="studio-btn-accent h-10 w-full text-xs px-3 whitespace-nowrap overflow-hidden"
            >
              <span className="truncate">Next: 4. Example &amp; Task</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        )}
      </div>

      {/* ======================== CATEGORY 4: WORKED EXAMPLE & TRY AT HOME ======================== */}
      <div className={showPractice ? 'space-y-6' : 'hidden print:block print:space-y-6'}>
        {/* Worked Example + Visual Preview */}
        <section className="studio-card lesson-frame-emerald p-6 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-800">
                <Lightbulb className="h-4 w-4 text-amber-500" />
                <span>Section 4 · Example to Follow</span>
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

          <div className="rounded-xl border border-emerald-300 bg-emerald-50/80 px-4 py-3.5 text-sm text-emerald-950">
            <strong className="font-bold">Key Takeaway: </strong>
            {pack.workedExample.takeaway}
          </div>
        </section>

        {/* Differentiated Practice Pathways (Support / Core / Stretch) */}
        <section className="studio-card lesson-frame-cobalt p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-800">
                  <Home className="h-4 w-4" />
                  <span>Differentiated Activity · {unit.yearGroup}</span>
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
                    className={`h-8 w-full rounded-lg border px-3 text-xs font-bold transition-colors whitespace-nowrap ${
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
                  {lesson.teachingAids?.assignableCards.find((c) => c.category === 'starter-scaffold')?.summary ||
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
                  {lesson.teachingAids?.assignableCards.find((c) => c.category === 'stretch-challenge')?.summary ||
                    lesson.exceedingChallenge?.prompt ||
                    'Extend your project with one extra creative feature and explain how it works.'}
                </p>
              </div>
            </div>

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
                className="studio-btn-primary text-xs px-4 py-2 whitespace-nowrap"
              >
                Open {pack.tryAtHome.toolName}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              {pack.tryAtHome.toolUrl.includes('scratch.mit.edu') && (
                <ScratchCopyLinkButton
                  url={pack.tryAtHome.toolUrl}
                  label="Copy Link"
                />
              )}
            </div>
          )}

          {activeCategory === 'practice' && (
            <div className="grid grid-cols-2 gap-2.5 border-t border-[#111827]/12 pt-4 no-print">
              <button
                type="button"
                onClick={() => setActiveCategory('studio')}
                className="studio-btn-secondary h-10 w-full text-xs px-3 whitespace-nowrap overflow-hidden"
              >
                <span className="truncate">← Back to Visual Guide</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveCategory('rescue')}
                className="studio-btn-accent h-10 w-full text-xs px-3 whitespace-nowrap overflow-hidden"
              >
                <span className="truncate">Next: 5. Quick Fixes</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>
          )}
        </section>
      </div>

      {/* ======================== CATEGORY 4: QUICK FIXES & TEACHER LINKS ======================== */}
      <div className={showRescue ? 'space-y-6' : 'hidden print:block print:space-y-6'}>
        {/* Got Stuck? Quick Rescue */}
        <section className="studio-card lesson-frame-marigold p-6 space-y-4">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D98A16]">
            <HelpCircle className="h-4 w-4 text-[#D98A16]" />
            <span>Section 5 · Got Stuck? Quick Troubleshooting</span>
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

        {/* Extra Resources Uploaded by Computing Teacher */}
        {pack.externalResources && pack.externalResources.length > 0 && (
          <section className="studio-card lesson-frame-vermilion p-6 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Extra Resources from {liveTeacherName}
              </h2>
              <p className="text-xs text-slate-600">
                Lesson slides, worksheets, and interactive links attached for this week.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {pack.externalResources
                .filter((res) => isSafeHttpUrl(res.url))
                .map((res) => {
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
                      className="flex items-start justify-between gap-3 rounded-xl border-2 border-slate-300 bg-slate-50 p-4 hover:border-indigo-600 hover:bg-indigo-50/60 transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-800">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{res.title}</p>
                          <p className="text-xs text-slate-600 capitalize">
                            {res.kind === 'slides' ? 'Presentation Slides' : res.kind}
                            {res.note ? ` · ${res.note}` : ''}
                          </p>
                        </div>
                      </div>
                      <ExternalLink className="h-4 w-4 text-indigo-700 shrink-0 mt-1" />
                    </a>
                  );
                })}
            </div>
          </section>
        )}
      </div>

      {/* ======================== CATEGORY 6: AI COMPUTING STUDY COACH ======================== */}
      <div className={showCoach ? 'space-y-6' : 'hidden'}>
        <AiStudyCoach lesson={lesson} unit={unit} />
      </div>

      {/* Clear CTA to Step 1 Check-In & Mini-Game */}
      <div className="studio-card lesson-frame-cobalt flex flex-wrap items-center justify-between gap-4 bg-[#2554D4]/6 p-6 no-print">
        <div>
          <h3 className="font-display text-base font-extrabold text-indigo-950">
            Ready to test what you learnt?
          </h3>
          <p className="mt-0.5 text-sm text-indigo-900">
            Rate your 3 “I can…” statements and unlock this week’s interactive Computing challenge.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartCheckIn}
          className="studio-btn-primary whitespace-nowrap shrink-0"
        >
          Go to AfL Check-In &amp; Mini-Game
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
