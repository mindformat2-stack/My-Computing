import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Coins,
  Cpu,
  Gem,
  HelpCircle,
  Layers,
  Lock,
  Presentation,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import type {
  HomeModeSettings,
  Lesson,
  Student,
  Unit,
} from '../../types/afl';
import { getLessonScopedWordWall } from '../../utils/lessonMaterialResolver';
import { getSchoolHouseMeta } from '../../utils/profileHelpers';
import { TopicPlaceholderScene } from '../shared/TopicPlaceholderScene';

interface PupilMissionControlViewProps {
  student: Student;
  activeUnit: Unit;
  activeLesson: Lesson;
  weekLabel?: string;
  isOutOfHours: boolean;
  restrictToCurrentLesson: boolean;
  outOfHoursLabel: string;
  homeModeSettings: HomeModeSettings;
  eSafetyConfirmed: boolean;
  guideStudied: boolean;
  objectivesRated: boolean;
  checkInDone: boolean;
  coins: number;
  gems: number;
  classPoints: number;
  verifiedGreens: number;
  allowGames: boolean;
  gamesUnlocked: boolean;
  reducedMotion?: boolean;
  onGoToLessonStep: (step: 'guide' | 'goals' | 'checkin') => void;
  onOpenSlides: () => void;
  onOpenWordWall: () => void;
  onOpenTools: () => void;
  onOpenRewards: () => void;
  onOpenHelp: () => void;
}

export function PupilMissionControlView({
  student,
  activeUnit,
  activeLesson,
  weekLabel,
  isOutOfHours,
  restrictToCurrentLesson,
  outOfHoursLabel,
  homeModeSettings,
  eSafetyConfirmed,
  guideStudied,
  objectivesRated,
  checkInDone,
  coins,
  gems,
  classPoints,
  verifiedGreens,
  reducedMotion = false,
  onGoToLessonStep,
  onOpenSlides,
  onOpenWordWall,
  onOpenTools,
  onOpenRewards,
  onOpenHelp,
}: PupilMissionControlViewProps) {
  const completedCount = [guideStudied, objectivesRated, checkInDone].filter(Boolean).length;
  const progressPct = Math.round((completedCount / 3) * 100);
  const primaryGoal =
    activeLesson.learningObjective ||
    activeLesson.objectives?.[0]?.text ||
    activeLesson.homePack?.bigIdea ||
    `Learn about ${activeLesson.title}`;

  // Filter unit key vocabulary strictly to terms relevant to this lesson
  const spotlightTerms = getLessonScopedWordWall(activeUnit, activeLesson).map((v) => v.term);
  const lessonKeywords = spotlightTerms.slice(0, 3);
  const houseMeta = student.profile?.houseTeam
    ? getSchoolHouseMeta(student.profile.houseTeam)
    : null;

  const nextStep: 'guide' | 'goals' | 'checkin' = !guideStudied
    ? 'guide'
    : !objectivesRated
      ? 'goals'
      : 'checkin';
  const nextStepLabel = !guideStudied
    ? 'Continue Lesson Guide'
    : !objectivesRated
      ? 'Rate My Learning Goals'
      : !checkInDone
        ? 'Complete Check-In Quiz'
        : 'Review Current Lesson';

  return (
    <section
      aria-label="Student Mission Control"
      className="space-y-4 no-print"
    >
      {/* 1. Parent Home Study Summary Strip (Visible at Home or when Parent Tip enabled) */}
      {(isOutOfHours || homeModeSettings.showParentTipCard) && (
        <div className="rounded-2xl border border-[#2554D4]/25 bg-white/95 px-4 py-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#EEF3FF] px-2 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wider text-[#1E3A8A]">
                <Target className="h-3 w-3 text-[#2554D4]" />
                Parent &amp; Home Study Summary
              </span>
              <span className="text-[11px] font-bold text-slate-600">
                {outOfHoursLabel}
              </span>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-extrabold ${
                eSafetyConfirmed || !isOutOfHours
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border border-amber-300 text-amber-900'
              }`}
            >
              <ShieldCheck className="h-3 w-3" />
              {eSafetyConfirmed || !isOutOfHours
                ? 'E-Safety Active'
                : 'Tick the e-safety check above'}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Current Lesson Goal (WALT)
              </div>
              <p className="mt-0.5 font-bold text-[#111827] leading-snug">
                {primaryGoal}
              </p>
            </div>
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Active Unit &amp; Plan Slot
              </div>
              <p className="mt-0.5 font-semibold text-slate-700 leading-snug">
                {activeUnit.title} · Lesson {activeLesson.lessonNumber}
                {restrictToCurrentLesson && (
                  <span className="ml-1.5 inline-flex items-center gap-0.5 text-[10.5px] font-extrabold text-[#2554D4]">
                    <Lock className="h-2.5 w-2.5" />
                    Focus lesson only
                  </span>
                )}
              </p>
            </div>
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Parent Support Tip
              </div>
              <p className="mt-0.5 font-medium text-slate-600 leading-snug">
                {lessonKeywords.length > 0
                  ? `Ask ${student.firstName || student.displayName} to explain “${lessonKeywords[0]}” in their own words.`
                  : 'Ask your child to share one new Computing idea they practised today.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 2. Continue Current Lesson Hero Card with Topic- & Age-Themed Frosted Reveal Accent */}
      <div className="relative rounded-2xl border border-slate-200/90 bg-white/95 shadow-sm overflow-hidden">
        <TopicPlaceholderScene
          unit={activeUnit}
          lesson={activeLesson}
          yearGroup={student.yearGroup}
          variant="banner-accent"
          reducedMotion={reducedMotion}
          className="bottom-1.5 right-4"
        />
        <div className="relative z-10 grid grid-cols-4 h-1.5 w-full" aria-hidden="true">
          <span className="bg-[#2554D4]" />
          <span className="bg-[#E04E32]" />
          <span className="bg-[#0F8B6D]" />
          <span className="bg-[#D98A16]" />
        </div>
        <div className="relative z-10 p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-8 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#EEF3FF] px-2 py-0.5 text-[11px] font-extrabold text-[#1E3A8A]">
                {weekLabel ?? activeUnit.term} · Lesson {activeLesson.lessonNumber}
              </span>
              <span className="text-xs font-bold text-slate-600 truncate">
                {activeUnit.title}
              </span>
              {restrictToCurrentLesson && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[#2554D4]/25 bg-blue-50 px-2 py-0.5 text-[10.5px] font-extrabold text-[#1E3A8A]">
                  <Lock className="h-3 w-3" />
                  Current Lesson Focus
                </span>
              )}
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-black tracking-tight text-[#0F172A]">
              {activeLesson.title}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-slate-600 leading-relaxed max-w-2xl">
              <strong className="font-extrabold text-[#1E3A8A]">WALT:</strong> {primaryGoal}
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onGoToLessonStep(nextStep)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#2554D4] px-4 py-2 text-xs sm:text-sm font-extrabold text-white shadow-xs hover:bg-[#1E3A8A] transition-colors"
              >
                <span>{nextStepLabel}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onOpenSlides}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-extrabold text-slate-800 hover:border-[#2554D4] hover:text-[#2554D4] transition-colors"
              >
                <Presentation className="h-4 w-4 text-[#2554D4]" />
                <span>Lesson Slides</span>
              </button>
            </div>
          </div>

          {/* Right Column: 3D Cinematic Topic Companion + Today's Progress */}
          <div className="lg:col-span-4 space-y-2.5">
            <TopicPlaceholderScene
              unit={activeUnit}
              lesson={activeLesson}
              yearGroup={student.yearGroup}
              variant="cameo"
              reducedMotion={reducedMotion}
            />
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-extrabold text-[#111827]">
                <span>Today’s Lesson Progress</span>
                <span className="font-mono tabular-nums text-[#2554D4]">
                  {completedCount}/3 ({progressPct}%)
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0F8B6D] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="space-y-1.5">
              {(
                [
                  {
                    id: 'guide' as const,
                    label: '1. Study the Lesson Guide',
                    done: guideStudied,
                  },
                  {
                    id: 'goals' as const,
                    label: '2. Save Confidence Check (RAG)',
                    done: objectivesRated,
                  },
                  {
                    id: 'checkin' as const,
                    label: '3. Finish Lesson Check-In Quiz',
                    done: checkInDone,
                  },
                ] as const
              ).map((mission) => (
                <button
                  key={mission.id}
                  type="button"
                  onClick={() => onGoToLessonStep(mission.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11.5px] font-bold transition-colors ${
                    mission.done
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-[#2554D4]/50'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <CheckCircle2
                      className={`h-3.5 w-3.5 shrink-0 ${
                        mission.done ? 'text-[#0F8B6D]' : 'text-slate-300'
                      }`}
                    />
                    <span className="truncate">{mission.label}</span>
                  </span>
                  <span className="shrink-0 text-[10px] font-extrabold text-[#2554D4]">
                    {mission.done ? 'Done' : 'Go'}
                  </span>
                </button>
              ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Symmetrical 4-Tile Bento Quick-Launch Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Tile 1: Current Lesson Key Words Spotlight */}
        <button
          type="button"
          onClick={onOpenWordWall}
          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white/95 p-4 text-left hover:border-[#2554D4]/50 hover:bg-blue-50/30 transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF3FF] text-[#2554D4]">
              <Sparkles className="h-4.5 w-4.5" />
            </span>
            <span className="font-mono text-[10.5px] font-extrabold text-[#2554D4] tabular-nums">
              {spotlightTerms.length} terms
            </span>
          </div>
          <div className="mt-3">
            <h2 className="font-display text-sm font-extrabold text-[#0F172A]">
              Lesson Key Words
            </h2>
            <p className="mt-0.5 text-[11.5px] font-medium text-slate-600 line-clamp-2">
              {lessonKeywords.length > 0
                ? lessonKeywords.join(' · ')
                : 'Explore vocabulary for this lesson only.'}
            </p>
          </div>
        </button>

        {/* Tile 2: Lesson Tools & Simulators */}
        <button
          type="button"
          onClick={onOpenTools}
          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white/95 p-4 text-left hover:border-[#0F8B6D]/50 hover:bg-emerald-50/30 transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#ECFBF6] text-[#0F8B6D]">
              <Cpu className="h-4.5 w-4.5" />
            </span>
            <Layers className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-3">
            <h2 className="font-display text-sm font-extrabold text-[#0F172A]">
              Tools &amp; Simulators
            </h2>
            <p className="mt-0.5 text-[11.5px] font-medium text-slate-600 line-clamp-2">
              Try the Computing tools we use in {student.yearGroup}.
            </p>
          </div>
        </button>

        {/* Tile 3: House Cup & Rewards */}
        <button
          type="button"
          onClick={onOpenRewards}
          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white/95 p-4 text-left hover:border-[#D98A16]/50 hover:bg-amber-50/30 transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF8EB] text-[#D98A16]">
              <Award className="h-4.5 w-4.5" />
            </span>
            {houseMeta && (
              <span
                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-black uppercase ${houseMeta.badgeCls}`}
              >
                {houseMeta.name}
              </span>
            )}
          </div>
          <div className="mt-3">
            <h2 className="font-display text-sm font-extrabold text-[#0F172A]">
              House &amp; Rewards
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] font-extrabold text-slate-700 tabular-nums">
              <span className="inline-flex items-center gap-0.5 text-amber-800">
                <Coins className="h-3 w-3 text-amber-600" />
                {coins}
              </span>
              <span className="inline-flex items-center gap-0.5 text-sky-800">
                <Gem className="h-3 w-3 text-sky-600" />
                {gems}
              </span>
              <span className="text-emerald-800">{verifiedGreens}★</span>
              {classPoints > 0 && (
                <span className="text-[#2554D4]">Class {classPoints}★</span>
              )}
            </div>
          </div>
        </button>

        {/* Tile 4: Help & Study Guide */}
        <button
          type="button"
          onClick={onOpenHelp}
          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white/95 p-4 text-left hover:border-[#E04E32]/50 hover:bg-rose-50/30 transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-[#E04E32]">
              <HelpCircle className="h-4.5 w-4.5" />
            </span>
            <BookOpen className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-3">
            <h2 className="font-display text-sm font-extrabold text-[#0F172A]">
              Student Help Centre
            </h2>
            <p className="mt-0.5 text-[11.5px] font-medium text-slate-600 line-clamp-2">
              Step-by-step Computing hints, e-safety guide, and teacher help.
            </p>
          </div>
        </button>
      </div>
    </section>
  );
}
