import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Compass,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Film,
  Gift,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  PlayCircle,
  Plus,
  Presentation,
  Printer,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Wrench,
} from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { getComputingToolForLesson } from '../../data/ks2ToolsLibrary';
import { resolveLessonMediaBundle } from '../../data/lessonMediaCatalog';
import { getScratchGuideForLesson, isScratchUnit } from '../../data/scratchVisualLibrary';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Lesson, TeachingAidCard, TermId, Unit } from '../../types/afl';
import { getGameTypeLabel, getLessonKeyWords } from '../../utils/aflHelpers';
import { shuffleQuestionOptionsDeterministic } from '../../utils/answerShuffle';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { getIntegratedResourcesForContext } from '../../utils/planningEngine';
import { printHtmlDocument } from '../../utils/printHelper';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import {
  buildShortTermPlanPageHtml,
  generateShortTermPlan,
} from '../../utils/shortTermPlanGenerator';
import { toSafeResourceHref } from '../../utils/urlSafety';
import { VisualCodePreview } from '../pupil/VisualCodePreview';
import { HouseStyleLoader } from '../shared/HouseStyleLoader';
import { LessonPictureLightbox, SafeLessonMediaStrip } from '../shared/SafeLessonMediaStrip';
import { UniversalResourceUploader } from './UniversalResourceUploader';

const LessonPresentationDeck = lazy(() =>
  import('../shared/LessonPresentationDeck').then((m) => ({ default: m.LessonPresentationDeck }))
);
const LessonVisualConceptBoard = lazy(() =>
  import('../shared/LessonVisualConceptBoard').then((m) => ({
    default: m.LessonVisualConceptBoard,
  }))
);

type TeachingStepId = 'starter' | 'slides' | 'demo-lab' | 'practice' | 'plenary';

interface TeachingStepMeta {
  id: TeachingStepId;
  number: number;
  shortLabel: string;
  title: string;
  duration: string;
}

const TEACHING_STEPS: TeachingStepMeta[] = [
  {
    id: 'starter',
    number: 1,
    shortLabel: 'Starter & WALT',
    title: 'Starter, Objectives & Key Words',
    duration: '10 min',
  },
  {
    id: 'slides',
    number: 2,
    shortLabel: 'Lesson Slides',
    title: 'Interactive Lesson Presentation',
    duration: '10 min',
  },
  {
    id: 'demo-lab',
    number: 3,
    shortLabel: 'Demo & Visual Lab',
    title: 'Live Modelling, Visual Lab & Tool Guide',
    duration: '10 min',
  },
  {
    id: 'practice',
    number: 4,
    shortLabel: 'Practice & Aids',
    title: 'Worked Example, Checklist & Differentiated Aids',
    duration: '15 min',
  },
  {
    id: 'plenary',
    number: 5,
    shortLabel: 'Plenary & Links',
    title: 'Plenary, Greater Depth & Lesson Links',
    duration: '5–10 min',
  },
];

function isSafeHttpUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

interface ProjectorLessonResourcesPanelProps {
  selectedClass: string;
  activeUnit: Unit;
  activeLesson: Lesson;
  onJumpToPoll?: () => void;
}

export function ProjectorLessonResourcesPanel({
  selectedClass,
  activeUnit,
  activeLesson,
  onJumpToPoll,
}: ProjectorLessonResourcesPanelProps) {
  const db = useAfLDatabase();
  const [activeStep, setActiveStep] = useState<TeachingStepId>('starter');
  const [checkedPracticeSteps, setCheckedPracticeSteps] = useState<number[]>([]);
  const [pushedAidIds, setPushedAidIds] = useState<Record<string, boolean>>({});
  const [showExceedingAnswer, setShowExceedingAnswer] = useState(false);
  const [showStarterVideo, setShowStarterVideo] = useState(false);
  const [showMediaUploader, setShowMediaUploader] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const mediaBundle = useMemo(
    () => resolveLessonMediaBundle(activeUnit, activeLesson, db),
    [activeUnit, activeLesson, db]
  );

  useEffect(() => {
    setActiveStep('starter');
    setCheckedPracticeSteps([]);
    setPushedAidIds({});
    setShowExceedingAnswer(false);
    setShowStarterVideo(false);
    setShowMediaUploader(false);
    setLightboxIdx(null);
  }, [activeLesson.id, activeUnit.id]);

  const teacherName = useMemo(
    () => sanitiseTeacherProfile(db.settings.teacherProfile).displayName,
    [db.settings.teacherProfile]
  );

  const plan = useMemo(
    () =>
      generateShortTermPlan({
        lesson: activeLesson,
        unit: activeUnit,
        override: db.settings.schedule.shortTermPlans?.[activeLesson.id] ?? null,
        db,
      }),
    [activeLesson, activeUnit, db]
  );

  const integratedResources = useMemo(
    () =>
      getIntegratedResourcesForContext(db, {
        yearGroup: activeUnit.yearGroup,
        term: activeUnit.term as TermId,
        unitId: activeUnit.id,
        lessonId: activeLesson.id,
      }),
    [db, activeUnit.yearGroup, activeUnit.term, activeUnit.id, activeLesson.id]
  );

  const lessonKeyWords = useMemo(
    () => getLessonKeyWords(activeUnit, activeLesson),
    [activeUnit, activeLesson]
  );

  const scratchLesson = isScratchUnit(activeUnit);
  const scratchGuide = useMemo(
    () => (scratchLesson ? getScratchGuideForLesson(activeLesson, activeUnit) : null),
    [scratchLesson, activeLesson, activeUnit]
  );
  const toolGuide = useMemo(
    () => (!scratchLesson ? getComputingToolForLesson(activeLesson, activeUnit) : null),
    [scratchLesson, activeLesson, activeUnit]
  );

  const practiceSteps = useMemo(() => {
    const raw = activeLesson.homePack?.stepByStep ?? [];
    if (raw.length > 0) return raw;
    return activeLesson.objectives.map((o) => o.text);
  }, [activeLesson]);

  const shuffledExceeding = useMemo(
    () =>
      shuffleQuestionOptionsDeterministic(
        activeLesson.exceedingChallenge.options,
        activeLesson.exceedingChallenge.correctIndex,
        `projector-exceeding:${activeLesson.id}`
      ),
    [activeLesson.id, activeLesson.exceedingChallenge]
  );

  const currentStepIdx = TEACHING_STEPS.findIndex((s) => s.id === activeStep);
  const currentMeta = TEACHING_STEPS[currentStepIdx] ?? TEACHING_STEPS[0];

  const goToStep = (nextId: TeachingStepId) => {
    setActiveStep(nextId);
    magicSoundFx.playTap();
  };

  const handleTogglePracticeStep = (idx: number) => {
    setCheckedPracticeSteps((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
    magicSoundFx.playTap();
  };

  const handlePushAidToClass = (card: TeachingAidCard) => {
    dataService.assignTeachingAid({
      lessonId: activeLesson.id,
      aidId: card.id,
      aidTitle: card.title,
      category: card.category,
      targetType: 'class',
      targetId: selectedClass,
      className: selectedClass,
      teacherNote: `Shared during Lesson ${activeLesson.lessonNumber} in Projector Mode.`,
    });
    setPushedAidIds((prev) => ({ ...prev, [card.id]: true }));
    magicSoundFx.playTap();
  };

  const handlePrintLessonPlan = () => {
    const html = buildShortTermPlanPageHtml(plan, teacherName);
    printHtmlDocument({
      title: `Short Term Plan — ${activeLesson.title}`,
      bodyHtml: html,
    });
  };

  const splitLines = (text: string) =>
    text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

  return (
    <section
      className="rounded-2xl border-2 border-slate-900 bg-white p-5 sm:p-6 shadow-sm space-y-5"
      aria-label="Step-by-step lesson teaching resources"
    >
      {/* Top Delivery Header & Print Plan Action */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-strand-systems">
            <Layers className="h-4 w-4 shrink-0" />
            <span>
              Step-by-Step Teaching Delivery · {activeUnit.yearGroup} · {activeUnit.term} ·{' '}
              {activeUnit.softwareTool ?? 'Computing Lab'}
            </span>
          </div>
          <h3 className="font-display text-xl sm:text-2xl font-extrabold text-slate-950">
            Step {currentMeta.number} of {TEACHING_STEPS.length}: {currentMeta.title}
          </h3>
          <p className="text-xs text-slate-600">
            Every slide, visual lab, worked example, scaffold aid, and plenary check organised in exact lesson-plan order.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMediaUploader((v) => !v)}
            className="studio-btn-accent text-xs px-3 py-2 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{showMediaUploader ? 'Close Uploader' : 'Add Video / Picture'}</span>
          </button>
          <button
            type="button"
            onClick={handlePrintLessonPlan}
            className="studio-btn-secondary text-xs px-3 py-2 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Lesson Plan
          </button>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentStepIdx <= 0}
              onClick={() =>
                currentStepIdx > 0 && goToStep(TEACHING_STEPS[currentStepIdx - 1].id)
              }
              className="studio-btn-secondary text-xs px-3 py-2 disabled:opacity-40 whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Previous
            </button>
            <button
              type="button"
              disabled={currentStepIdx >= TEACHING_STEPS.length - 1}
              onClick={() =>
                currentStepIdx < TEACHING_STEPS.length - 1 &&
                goToStep(TEACHING_STEPS[currentStepIdx + 1].id)
              }
              className="studio-btn-primary text-xs px-3.5 py-2 disabled:opacity-40 whitespace-nowrap"
            >
              Next Step
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {showMediaUploader && (
        <div className="rounded-2xl border-2 border-strand-systems/30 bg-strand-systems-tint/30 p-4">
          <UniversalResourceUploader
            teacherName={teacherName}
            defaultScope="lesson"
            defaultYearGroup={activeUnit.yearGroup}
            defaultTerm={activeUnit.term as TermId}
            defaultUnitId={activeUnit.id}
            defaultLessonId={activeLesson.id}
            defaultVisibleToPupils
            heading={`Attach Video or Picture to L${activeLesson.lessonNumber}: ${activeLesson.title}`}
            subtitle="Paste a YouTube link (auto-converted to safe no-cookie embed), Google Drive video, or upload MP4/WebM/PNG/JPG up to 15 MB."
            compact
            onUploaded={() => setShowMediaUploader(false)}
          />
        </div>
      )}

      {/* 5-Step Lesson Plan Sequence Rail */}
      <nav
        aria-label="Lesson teaching stages"
        className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5"
      >
        {TEACHING_STEPS.map((step) => {
          const isCurrent = step.id === activeStep;
          const isCompleted = step.number < currentMeta.number;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => goToStep(step.id)}
              className={`flex flex-col items-start rounded-xl border-2 px-3.5 py-2.5 text-left transition-all ${
                isCurrent
                  ? 'border-strand-systems-deep bg-strand-systems-deep text-white shadow-xs'
                  : isCompleted
                    ? 'border-emerald-300 bg-emerald-50/70 text-emerald-950 hover:border-emerald-500'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-blue-400 hover:bg-strand-systems-tint/50'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2 text-xs font-mono font-bold">
                <span>STEP 0{step.number}</span>
                <span className={isCurrent ? 'text-blue-200' : 'text-slate-500'}>
                  {step.duration}
                </span>
              </div>
              <span className="mt-0.5 font-display text-xs sm:text-sm font-extrabold leading-tight">
                {step.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* ======================== STEP 1: STARTER, WALT/WILF & CURRENT LESSON KEY WORDS ======================== */}
      {activeStep === 'starter' && (
        <div className="space-y-4">
          {/* Visual Hook Banner & 1-Click Starter Video */}
          <div className="overflow-hidden rounded-2xl border-2 border-slate-200 bg-slate-950 relative">
            <img
              src={mediaBundle.heroImage}
              alt={mediaBundle.heroAlt}
              loading="lazy"
              decoding="async"
              onError={(e) => {
                e.currentTarget.style.opacity = '0';
              }}
              className="aspect-video max-h-[240px] w-full object-cover opacity-95"
            />
            <div className="relative bg-slate-950 p-3.5 sm:absolute sm:inset-0 sm:bg-transparent sm:bg-gradient-to-t sm:from-slate-950/92 sm:via-slate-950/40 sm:to-transparent flex flex-wrap items-end justify-between gap-3 sm:p-5 text-white">
              <div className="max-w-2xl">
                <p className="font-mono text-xs font-bold uppercase tracking-wider text-amber-300">
                  Visual Lesson Hook · {activeUnit.yearGroup}
                </p>
                <p className="mt-0.5 text-sm sm:text-base font-bold leading-snug">
                  {mediaBundle.captionEn}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowStarterVideo((v) => !v)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-strand-programming px-3.5 py-2 text-xs font-extrabold text-white shadow-md hover:bg-strand-programming-deep"
                >
                  {showStarterVideo ? (
                    <Film className="h-4 w-4 shrink-0" />
                  ) : (
                    <PlayCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>{showStarterVideo ? 'Hide Starter Video' : 'Play 1-Min Starter Video'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxIdx(0)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/30 bg-white/15 px-3 py-2 text-xs font-extrabold text-white hover:bg-white/25"
                >
                  <ImageIcon className="h-4 w-4 shrink-0" />
                  <span>Pictures ({mediaBundle.pictures.length})</span>
                </button>
              </div>
            </div>
          </div>

          {showStarterVideo && (
            <SafeLessonMediaStrip
              unit={activeUnit}
              lesson={activeLesson}
              defaultTab="video"
              onAddMediaClick={() => setShowMediaUploader(true)}
            />
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            {/* WALT & Success Criteria */}
            <div className="rounded-2xl border-2 border-strand-systems bg-blue-50/40 p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-strand-systems">
                <Target className="h-4 w-4" />
                Learning Objective (WALT) &amp; Success Criteria (WILF)
              </div>
              <p className="font-display text-lg sm:text-xl font-extrabold text-slate-950 leading-snug">
                {plan.data.learningObjectiveWalt}
              </p>
              <ol className="space-y-2 pt-1">
                {activeLesson.objectives.map((obj, idx) => (
                  <li
                    key={obj.id}
                    className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-strand-systems font-mono text-xs font-extrabold text-white">
                      {idx + 1}
                    </span>
                    <span>{obj.text}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Starter Plan Script */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-700">
                <Lightbulb className="h-4 w-4 text-amber-600" />
                Starter &amp; Hook Plan (First 10 Minutes)
              </div>
              <ul className="space-y-2 text-sm leading-relaxed text-slate-800">
                {splitLines(plan.data.starterActivity).map((line, i) => (
                  <li key={i} className="font-medium">
                    {line}
                  </li>
                ))}
              </ul>
              {activeLesson.homePack?.bigIdea && (
                <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-950">
                  <strong className="font-bold">The Big Idea: </strong>
                  {activeLesson.homePack.bigIdea}
                </div>
              )}
            </div>
          </div>

          {/* Current Lesson Key Words Only */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border-2 border-strand-systems-deep bg-strand-systems-tint/40 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-strand-systems-deep" />
                  <h4 className="font-display text-base font-extrabold text-slate-950">
                    Lesson {activeLesson.lessonNumber} Key Words
                  </h4>
                </div>
                <span className="font-mono text-xs font-bold text-strand-systems-deep tabular-nums">
                  {lessonKeyWords.length} terms
                </span>
              </div>
              <div className="space-y-2.5">
                {lessonKeyWords.map((item) => (
                  <div
                    key={item.term}
                    className="rounded-xl border border-blue-200 bg-white px-4 py-3"
                  >
                    <div className="font-display text-lg font-extrabold text-strand-systems-deep">
                      {item.term}
                    </div>
                    <p className="mt-0.5 text-xs sm:text-sm font-medium text-slate-700 leading-relaxed">
                      {item.definition}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-xs text-slate-700 space-y-1">
              <div className="font-bold text-slate-900">Lesson Quick Tip</div>
              <p className="leading-relaxed">{activeLesson.quickTip}</p>
            </div>
          </div>
        </div>
        </div>
      )}

      {/* ======================== STEP 2: LESSON PRESENTATION SLIDES ======================== */}
      {activeStep === 'slides' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
              <Presentation className="h-4 w-4 text-strand-systems" />
              Whole-class teaching slides for Lesson {activeLesson.lessonNumber}: {activeLesson.title}
            </span>
            <span>Use Fullscreen inside the deck for distraction-free board display.</span>
          </div>
          <Suspense fallback={<HouseStyleLoader variant="compact" title="Loading lesson slides…" />}>
            <LessonPresentationDeck
              lesson={activeLesson}
              unit={activeUnit}
              finishLabel="Finish · Next Milestone"
              onFinish={() => setActiveStep('demo-lab')}
            />
          </Suspense>
        </div>
      )}

      {/* ======================== STEP 3: LIVE DEMO, VISUAL CONCEPT LAB & TOOL GUIDE ======================== */}
      {activeStep === 'demo-lab' && (
        <div className="space-y-5">
          {/* Teacher Live Demo Script & Misconception Watch */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7 rounded-2xl border border-blue-200 bg-strand-systems-tint/40 p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-strand-systems-deep">
                <Compass className="h-4 w-4" />
                Live Teacher Demonstration (I Do)
              </div>
              <p className="text-sm sm:text-base font-semibold leading-relaxed text-slate-900">
                {activeLesson.teachingAids?.liveDemoScript ??
                  `Model ${activeLesson.title} step by step on the board using ${activeUnit.softwareTool ?? 'the class tool'}, narrating each click and checking pupil predictions.`}
              </p>
              {splitLines(plan.data.mainActivity).length > 0 && (
                <div className="pt-2 border-t border-blue-200/70 space-y-1.5 text-xs text-slate-700">
                  {splitLines(plan.data.mainActivity)
                    .slice(0, 3)
                    .map((line, i) => (
                      <p key={i}>{line}</p>
                    ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-amber-200 bg-amber-50/60 p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-900">
                <AlertTriangle className="h-4 w-4" />
                Misconceptions to Spot Early
              </div>
              {(activeLesson.teachingAids?.commonMisconceptions ?? []).length > 0 ? (
                <div className="space-y-2.5">
                  {activeLesson.teachingAids!.commonMisconceptions.map((m, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-amber-200 bg-white px-3.5 py-2.5 text-xs space-y-1"
                    >
                      <p className="font-bold text-strand-media-deep">Watch for: {m.misconception}</p>
                      <p className="text-slate-700">
                        <strong className="text-emerald-800">Quick Fix:</strong> {m.quickFix}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-700 leading-relaxed">{activeLesson.quickTip}</p>
              )}
            </div>
          </div>

          {/* Embedded Live Interactive Visual Concept Board & Simulator */}
          <Suspense fallback={<HouseStyleLoader variant="compact" title="Loading visual lab…" />}>
            <LessonVisualConceptBoard
              unit={activeUnit}
              lesson={activeLesson}
              showWordWall={false}
            />
          </Suspense>

          {/* Scratch Blocks or Software Tool Quick Callouts */}
          {scratchGuide?.isScratchLesson && scratchGuide.visuals.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-800">
                <Wrench className="h-4 w-4 text-strand-programming" />
                Scratch Blocks Needed For This Lesson ({scratchGuide.visuals.length})
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {scratchGuide.visuals.slice(0, 6).map((vis) => {
                  const lbIdx = mediaBundle.pictures.findIndex(
                    (p) => p.src === vis.imageUrl
                  );
                  return (
                    <button
                      key={vis.id}
                      type="button"
                      onClick={() => setLightboxIdx(lbIdx >= 0 ? lbIdx : 0)}
                      className="group overflow-hidden rounded-xl border border-slate-200 bg-white text-left hover:border-strand-programming hover:shadow-xs transition-all"
                    >
                      <div className="relative aspect-video w-full bg-canvas p-1.5 border-b border-slate-100">
                        <img
                          src={vis.imageUrl}
                          alt={`${vis.title} — ${vis.subtitle}`}
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            e.currentTarget.style.opacity = '0';
                          }}
                          className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                        />
                        <span className="absolute right-2 bottom-2 rounded-md bg-slate-900/75 px-1.5 py-0.5 text-xs font-bold text-white opacity-0 group-hover:opacity-100 transition-opacity">
                          Zoom
                        </span>
                      </div>
                      <div className="p-3 space-y-1">
                        <div className="font-display text-sm font-extrabold text-slate-900">
                          {vis.title}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                          {vis.beginnerSummary}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {!scratchLesson && toolGuide && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  <Wrench className="h-4 w-4 text-strand-systems" />
                  {toolGuide.name} — Key Workspace Controls
                </div>
                {isSafeHttpUrl(toolGuide.primaryUrl) && (
                  <a
                    href={toolGuide.primaryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-strand-systems px-3 py-1.5 text-xs font-bold text-white hover:bg-strand-systems-deep"
                  >
                    Open {toolGuide.name}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
              {mediaBundle.blueprintSvg && (
                <button
                  type="button"
                  onClick={() => {
                    const bpIdx = mediaBundle.pictures.findIndex((p) => p.kind === 'blueprint');
                    setLightboxIdx(bpIdx >= 0 ? bpIdx : 0);
                  }}
                  className="block w-full overflow-hidden rounded-xl border border-slate-200 bg-white p-2 hover:border-strand-systems transition-colors"
                >
                  <img
                    src={mediaBundle.blueprintSvg}
                    alt={`${activeUnit.title} workspace concept blueprint`}
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      e.currentTarget.style.opacity = '0';
                    }}
                    className="max-h-52 w-full object-contain mx-auto"
                  />
                </button>
              )}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {toolGuide.workspaceCallouts.slice(0, 6).map((callout, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-slate-200 bg-white p-3 text-xs space-y-1"
                  >
                    <div className="font-bold text-slate-900">
                      {callout.badge} · {callout.area}
                    </div>
                    <p className="text-slate-600 leading-relaxed">{callout.explanation}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================== STEP 4: WORKED EXAMPLE, CHECKLIST & DIFFERENTIATED AIDS ======================== */}
      {activeStep === 'practice' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Interactive Practical Checklist */}
            <div className="lg:col-span-7 space-y-4">
              {activeLesson.homePack?.workedExample && (
                <div className="rounded-2xl border border-emerald-300 bg-emerald-50/50 p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                        Guided Worked Example (We Do)
                      </div>
                      <h4 className="font-display text-lg font-extrabold text-slate-950">
                        {activeLesson.homePack.workedExample.title}
                      </h4>
                    </div>
                    {mediaBundle.blueprintSvg && (
                      <button
                        type="button"
                        onClick={() => {
                          const bpIdx = mediaBundle.pictures.findIndex((p) => p.kind === 'blueprint');
                          setLightboxIdx(bpIdx >= 0 ? bpIdx : 0);
                        }}
                        aria-label="Zoom unit concept diagram"
                        className="overflow-hidden rounded-lg border border-emerald-300 bg-white w-28 shrink-0 hover:border-strand-systems"
                      >
                        <img
                          src={mediaBundle.blueprintSvg}
                          alt={`${activeUnit.title} concept diagram`}
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            e.currentTarget.style.opacity = '0';
                          }}
                          className="aspect-video w-full object-contain p-0.5"
                        />
                      </button>
                    )}
                  </div>
                  <p className="text-sm text-slate-800 leading-relaxed">
                    {activeLesson.homePack.workedExample.walkthrough}
                  </p>
                  {activeLesson.visualPreview && (
                    <VisualCodePreview preview={activeLesson.visualPreview} />
                  )}
                  <p className="text-xs font-bold text-emerald-900 pt-1">
                    Key Takeaway: {activeLesson.homePack.workedExample.takeaway}
                  </p>
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display text-base font-extrabold text-slate-950">
                    Independent Lab Steps ({checkedPracticeSteps.length}/{practiceSteps.length})
                  </h4>
                  {checkedPracticeSteps.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCheckedPracticeSteps([])}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                    >
                      Reset checks
                    </button>
                  )}
                </div>
                <ol className="space-y-2">
                  {practiceSteps.map((step, idx) => {
                    const done = checkedPracticeSteps.includes(idx);
                    return (
                      <li key={idx}>
                        <button
                          type="button"
                          onClick={() => handleTogglePracticeStep(idx)}
                          className={`flex w-full items-start gap-3 rounded-xl border-2 px-4 py-3 text-left transition-colors ${
                            done
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                              : 'border-slate-200 bg-slate-50/60 text-slate-900 hover:border-blue-400'
                          }`}
                        >
                          {done ? (
                            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                          ) : (
                            <Circle className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />
                          )}
                          <span
                            className={`text-sm font-bold leading-snug ${
                              done ? 'line-through opacity-75' : ''
                            }`}
                          >
                            Step {idx + 1}: {step}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>

            {/* Differentiated Teaching Aids + Push to Class */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  <Gift className="h-4 w-4 text-amber-600" />
                  Differentiated Support &amp; Stretch Aids
                </div>
                {(activeLesson.teachingAids?.assignableCards ?? []).length > 0 ? (
                  <div className="space-y-2.5">
                    {activeLesson.teachingAids!.assignableCards.map((card) => {
                      const sent = Boolean(pushedAidIds[card.id]);
                      return (
                        <div
                          key={card.id}
                          className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-display text-sm font-extrabold text-slate-900">
                                {card.title}
                              </div>
                              <p className="text-xs font-semibold text-strand-systems-deep">
                                {card.targetAudience}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handlePushAidToClass(card)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                                sent
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-strand-systems text-white hover:bg-strand-systems-deep'
                              }`}
                            >
                              {sent ? (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  Sent to {selectedClass}
                                </>
                              ) : (
                                <>
                                  <Send className="h-3 w-3" />
                                  Push to {selectedClass}
                                </>
                              )}
                            </button>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">{card.summary}</p>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2 text-xs text-slate-700">
                    {splitLines(plan.data.differentiation).map((line, i) => (
                      <p key={i}>{line}</p>
                    ))}
                  </div>
                )}
              </div>

              {/* Quick Rescue Troubleshooting */}
              {(activeLesson.homePack?.quickRescue ?? []).length > 0 && (
                <div className="rounded-2xl border border-red-200 bg-strand-media-tint/50 p-4 space-y-2">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-strand-media-deep">
                    Quick Rescue — If Pupils Get Stuck
                  </div>
                  {activeLesson.homePack!.quickRescue.map((item, idx) => (
                    <div key={idx} className="rounded-lg bg-white p-2.5 text-xs border border-red-100">
                      <p className="font-bold text-slate-900">{item.problem}</p>
                      <p className="mt-0.5 text-slate-600">Fix: {item.fix}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================== STEP 5: PLENARY, GREATER DEPTH & EXTERNAL RESOURCES ======================== */}
      {activeStep === 'plenary' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            {/* Plenary Discussion Prompt */}
            <div className="rounded-2xl border-2 border-strand-systems-deep bg-strand-systems-tint/50 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-strand-systems-deep">
                  <Sparkles className="h-4 w-4 text-amber-600" />
                  Whole-Class Plenary Discussion
                </div>
                {onJumpToPoll && (
                  <button
                    type="button"
                    onClick={onJumpToPoll}
                    className="studio-btn-primary text-xs px-3 py-1.5 whitespace-nowrap"
                  >
                    Launch Live Exit Poll
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <p className="font-display text-lg sm:text-xl font-extrabold text-slate-950 leading-snug">
                {activeLesson.teachingAids?.plenaryQuestion ??
                  `What is one thing you built or debugged today in ${activeLesson.title}, and how would you improve it next time?`}
              </p>
              <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 pt-1">
                {splitLines(plan.data.plenary).map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>

            {/* Greater Depth Exceeding Challenge */}
            <div className="rounded-2xl border border-amber-300 bg-amber-50/60 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                  Greater Depth / Critical Thinking Challenge
                </div>
                <button
                  type="button"
                  onClick={() => setShowExceedingAnswer((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-2.5 py-1 text-xs font-bold text-amber-950 hover:bg-amber-100"
                >
                  {showExceedingAnswer ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      Hide Answer
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      Reveal Answer
                    </>
                  )}
                </button>
              </div>
              <p className="text-sm sm:text-base font-bold text-slate-950">
                {activeLesson.exceedingChallenge.prompt}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {shuffledExceeding.options.map((opt, idx) => {
                  const isCorrect = idx === shuffledExceeding.correctIndex;
                  return (
                    <div
                      key={idx}
                      className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-semibold ${
                        showExceedingAnswer && isCorrect
                          ? 'border-emerald-600 bg-emerald-100 text-emerald-950'
                          : 'border-amber-200 bg-white text-slate-800'
                      }`}
                    >
                      <span className="font-mono font-bold mr-1.5">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      {opt}
                    </div>
                  );
                })}
              </div>
              {showExceedingAnswer && (
                <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
                  Explanation: {activeLesson.exceedingChallenge.explanation}
                </p>
              )}
            </div>
          </div>

          {/* Right: Lesson Links, Verification Activity & Online Safety */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-800">
                <FileText className="h-4 w-4 text-strand-systems" />
                Lesson Resource Links &amp; Verification
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs space-y-1">
                <div className="font-bold text-slate-900">
                  Pupil AfL Activity: {getGameTypeLabel(activeLesson.gameType)}
                </div>
                <p className="text-slate-600">
                  {activeLesson.gameData.length} interactive verification questions unlocked on pupil screens once RAG ratings are saved.
                </p>
              </div>

              {activeLesson.homePack?.tryAtHome && (
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs space-y-1.5">
                  <div className="font-bold text-slate-900">
                    Home / Lab Tool: {activeLesson.homePack.tryAtHome.toolName}
                  </div>
                  <p className="text-slate-600">{activeLesson.homePack.tryAtHome.instructions}</p>
                  {isSafeHttpUrl(activeLesson.homePack.tryAtHome.toolUrl) && (
                    <a
                      href={activeLesson.homePack.tryAtHome.toolUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-strand-systems hover:underline pt-0.5"
                    >
                      Launch {activeLesson.homePack.tryAtHome.toolName}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}

              {integratedResources.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-strand-programming-deep">
                    Uploaded Lesson &amp; Unit Resources ({integratedResources.length})
                  </div>
                  {integratedResources.map((res) => {
                    const safeHref = toSafeResourceHref(res.url);
                    if (!safeHref) return null;
                    return (
                      <a
                        key={res.id}
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-strand-programming-tint/60 px-3.5 py-2.5 text-xs font-bold text-slate-900 hover:border-strand-programming hover:text-strand-programming-deep transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="truncate">{res.title}</div>
                          <div className="text-xs font-semibold text-slate-600">
                            {res.planLevel ? `${res.planLevel.toUpperCase()} · ` : ''}
                            {res.category}
                            {res.uploadedFileName ? ` · ${res.uploadedFileName}` : ''}
                          </div>
                        </div>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-strand-programming" />
                      </a>
                    );
                  })}
                </div>
              )}

              {(activeLesson.homePack?.externalResources ?? []).length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Attached Teacher Links
                  </div>
                  {activeLesson.homePack!.externalResources!.map((res) => {
                    const safeHref = toSafeResourceHref(res.url);
                    if (!safeHref) return null;
                    return (
                      <a
                        key={res.id}
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-900 hover:border-strand-systems hover:text-strand-systems transition-colors"
                      >
                        <span className="truncate">{res.title}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      </a>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Online Safety & NIS Values */}
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-extrabold uppercase tracking-wider text-emerald-900">
                <ShieldCheck className="h-4 w-4" />
                Online Safety &amp; School Values
              </div>
              <p className="text-slate-800 leading-relaxed">{plan.onlineSafetyThread}</p>
              <p className="text-slate-600">
                Newton Value: <strong>{plan.data.newtonValue}</strong> · Qatar Identity:{' '}
                <strong>{plan.data.qatarIdentityValue}</strong>
              </p>
            </div>
          </div>
        </div>
      )}

      {lightboxIdx !== null && (
        <LessonPictureLightbox
          pictures={mediaBundle.pictures}
          activeIndex={lightboxIdx}
          onChangeIndex={setLightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </section>
  );
}
