import { PrismCollapseBody, PrismExpandOrb } from '../shared/PrismExpandable';
import { magicSoundFx } from '../../utils/magicSoundFx';
import {
  ArrowUpRight,
  Award,
  BookOpen,
  CheckCircle2,
  Diamond,
  Lock,
  Presentation,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import type { ResolvedWeekSlot } from '../../data/academicCalendar';
import { getLocalUnitBlueprintSvg } from '../../data/houseStyleAssets';
import { dataService } from '../../services/dataService';
import type {
  Assessment,
  GameScore,
  Lesson,
  Student,
  TermId,
  Unit,
} from '../../types/afl';
import { getGameTypeLabel } from '../../utils/aflHelpers';
import { RagStatusChip } from './RagControls';

type LessonSubTab = 'learn' | 'presentation' | 'checkin';

interface PupilUnitJourneyViewProps {
  student: Student;
  displayedUnit: Unit;
  yearGroupUnits: Unit[];
  termScopedUnits: Unit[];
  journeyLessons: Lesson[];
  resolvedSlots: ResolvedWeekSlot[];
  unlockedSlots: ResolvedWeekSlot[];
  selectedWeekId: string;
  activeLessonId: string | null;
  selectedTerm: TermId;
  currentTerm: TermId;
  pastTerms: TermId[];
  allowPastLearning: boolean;
  assessments: Assessment[];
  gameScores: GameScore[];
  savedRagPulse: { objectiveId: string; seq: number } | null;
  onSelectTerm: (term: TermId, firstUnitId?: string) => void;
  onSelectUnit: (unitId: string) => void;
  onOpenWeekMaterial: (weekId: string, subTab: LessonSubTab) => void;
  onLevelUpObjective: (unitId: string, lessonId: string, objectiveId: string) => void;
}

export function PupilUnitJourneyView({
  student,
  displayedUnit,
  yearGroupUnits,
  termScopedUnits,
  journeyLessons,
  resolvedSlots,
  unlockedSlots,
  selectedWeekId,
  activeLessonId,
  selectedTerm,
  currentTerm,
  pastTerms,
  allowPastLearning,
  assessments,
  gameScores,
  savedRagPulse,
  onSelectTerm,
  onSelectUnit,
  onOpenWeekMaterial,
  onLevelUpObjective,
}: PupilUnitJourneyViewProps) {
  const [expandedLessons, setExpandedLessons] = useState<Record<string, boolean>>({});
  const blueprintSvg = getLocalUnitBlueprintSvg(displayedUnit);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
            Unit Journey — {displayedUnit.title}
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            See every lesson in {student.yearGroup}. Tap any earlier Red or Amber goal once you feel
            confident to update it to Green.
          </p>
        </div>
      </div>

      {blueprintSvg && (
        <div className="studio-card overflow-hidden p-2 bg-canvas">
          <img
            src={blueprintSvg}
            alt={`${displayedUnit.yearGroup} ${displayedUnit.title} visual curriculum blueprint`}
            loading="lazy"
            decoding="async"
            className="w-full h-auto rounded-xl object-contain block"
          />
        </div>
      )}

      {yearGroupUnits.length > 1 && (
        <div className="studio-card surface-elevated flex flex-wrap items-center justify-between gap-3 w-full rounded-2xl p-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-700 mr-1">
              {selectedTerm === currentTerm ? 'Current Term:' : 'Past Learning:'}
            </span>
            <button
              type="button"
              onClick={() => {
                const firstInTerm = yearGroupUnits.find((u) => u.term === currentTerm);
                onSelectTerm(currentTerm, firstInTerm?.id);
              }}
              className={
                selectedTerm === currentTerm
                  ? 'studio-tab-active text-xs px-3 py-1.5'
                  : 'studio-tab-inactive text-xs px-3 py-1.5'
              }
            >
              {currentTerm}
            </button>
            {allowPastLearning &&
              pastTerms.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    const firstInTerm = yearGroupUnits.find((u) => u.term === t);
                    onSelectTerm(t, firstInTerm?.id);
                  }}
                  className={
                    selectedTerm === t
                      ? 'studio-tab-active text-xs px-3 py-1.5'
                      : 'studio-tab-inactive text-xs px-3 py-1.5'
                  }
                >
                  Past: {t}
                </button>
              ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 w-full">
            {(termScopedUnits.length > 0 ? termScopedUnits : yearGroupUnits).map((u) => {
              const active = u.id === displayedUnit.id;
              const label = u.title.startsWith('Unit ')
                ? u.title
                : `Unit ${u.unitNumber ?? ''}: ${u.title}`;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onSelectUnit(u.id)}
                  title={label}
                  className={`${
                    active ? 'studio-tab-active' : 'studio-tab-inactive'
                  } h-9 w-full justify-start sm:justify-center text-xs px-3`}
                >
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Crystal-Clear Week Selector Bar for Direct Material Access */}
      <div className="studio-card house-card-blue p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base sm:text-lg font-extrabold text-ink-primary">
              Choose a Week to Open Its Materials
            </h2>
            <p className="text-xs text-ink-secondary">
              Click any unlocked week below to open its Lesson Guide, Slides, and Check-In right
              away.
            </p>
          </div>
          <span className="rounded-lg bg-blue-50 border border-strand-systems/25 px-2.5 py-1 font-mono text-xs font-bold text-strand-systems">
            {unlockedSlots.length} of {resolvedSlots.filter((s) => s.lesson).length} Weeks Unlocked
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
          {resolvedSlots
            .filter((slot) => slot.lesson)
            .map((slot) => {
              const isUnlocked = slot.status === 'current' || slot.status === 'unlocked';
              const isSelectedWeek = slot.week.id === selectedWeekId;
              const slotLesson = slot.lesson!;
              const done = dataService.getLessonUnlockStatus(student.code, slotLesson.id).unlocked;
              return (
                <button
                  key={slot.week.id}
                  type="button"
                  disabled={!isUnlocked}
                  onClick={() => {
                    if (!isUnlocked) return;
                    onOpenWeekMaterial(slot.week.id, 'learn');
                  }}
                  className={`flex min-h-[84px] flex-col items-start justify-between rounded-2xl border p-3.5 text-left transition-all min-w-0 overflow-hidden shadow-2xs ${
                    !isUnlocked
                      ? 'border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-slate-800/40 text-slate-400 cursor-not-allowed'
                      : isSelectedWeek
                        ? 'border-blue-600/75 bg-blue-50/90 dark:bg-blue-950/55 text-ink-primary ring-2 ring-blue-500/20 shadow-xs'
                        : done
                          ? 'border-emerald-400/60 bg-emerald-50/75 dark:bg-emerald-950/45 text-ink-primary hover:border-emerald-500'
                          : 'border-amber-400/60 bg-amber-50/65 dark:bg-amber-950/40 text-ink-primary hover:border-blue-500'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="font-mono text-xs font-extrabold text-strand-systems">
                      Wk {slot.week.teachingWeekNumber ?? '—'}
                    </span>
                    {!isUnlocked ? (
                      <Lock className="h-3 w-3 text-slate-400 shrink-0" />
                    ) : done ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-strand-programming shrink-0" />
                    ) : (
                      <span className="h-2 w-2 rounded-full bg-strand-data shrink-0" />
                    )}
                  </div>
                  <span className="mt-1 w-full truncate text-xs font-bold">
                    {slotLesson.title}
                  </span>
                  <span className="mt-0.5 text-xs font-semibold text-ink-secondary">
                    {!isUnlocked ? 'Locked' : done ? 'Finished ✓' : 'Open Week →'}
                  </span>
                </button>
              );
            })}
        </div>
      </div>

      <div className="space-y-4">
        {journeyLessons.map((lesson) => {
          const lessonAssessments = assessments.filter(
            (a) => a.studentCode === student.code && a.lessonId === lesson.id
          );
          const score = gameScores.find(
            (s) => s.studentCode === student.code && s.lessonId === lesson.id
          );
          const matchedSlot = resolvedSlots.find((s) => s.lesson?.id === lesson.id) ?? null;
          const isSlotUnlocked =
            matchedSlot !== null &&
            (matchedSlot.status === 'current' || matchedSlot.status === 'unlocked');
          const isAbsent = lessonAssessments.some((a) => a.absent);
          const isCurrent = activeLessonId === lesson.id;
          const isExpanded = expandedLessons[lesson.id] ?? true;
          const isLessonDone = dataService.getLessonUnlockStatus(student.code, lesson.id).unlocked;

          const openMaterial = (sub: LessonSubTab) => {
            if (!matchedSlot || !isSlotUnlocked) return;
            onOpenWeekMaterial(matchedSlot.week.id, sub);
          };

          return (
            <div
              key={lesson.id}
              className={`studio-card surface-elevated overflow-hidden ${
                isLessonDone
                  ? 'lesson-frame-emerald'
                  : isCurrent
                    ? 'lesson-frame-cobalt'
                    : isAbsent
                      ? 'lesson-frame-marigold'
                      : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedLessons((prev) => ({
                      ...prev,
                      [lesson.id]: !isExpanded,
                    }))
                  }
                  className="flex-1 min-w-0 text-left space-y-1"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    {matchedSlot?.week.teachingWeekNumber && (
                      <span className="rounded-md bg-strand-systems/10 px-2 py-0.5 font-mono text-xs font-extrabold text-strand-systems">
                        Week {matchedSlot.week.teachingWeekNumber}
                      </span>
                    )}
                    <span className="font-mono font-semibold text-slate-700">
                      Lesson {lesson.lessonNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{getGameTypeLabel(lesson.gameType)}</span>
                    {isLessonDone ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-extrabold text-strand-programming-deep">
                        <CheckCircle2 className="h-3 w-3" />
                        Completed
                      </span>
                    ) : isSlotUnlocked ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-extrabold text-strand-data-deep">
                        In Progress
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-500">
                        <Lock className="h-3 w-3" />
                        Coming Soon
                      </span>
                    )}
                    {isAbsent && (
                      <span className="rounded-lg border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                        Catch-Up Lesson
                      </span>
                    )}
                  </div>
                  <h2 className="font-display text-base font-extrabold text-slate-900 break-words">
                    {lesson.title}
                  </h2>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  {isSlotUnlocked && (
                    <>
                      <button
                        type="button"
                        onClick={() => openMaterial('learn')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-strand-systems px-3 py-1.5 text-xs font-extrabold text-white hover:bg-house-royal transition-colors"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Open Guide
                      </button>
                      <button
                        type="button"
                        onClick={() => openMaterial('presentation')}
                        className="inline-flex items-center gap-1.5 rounded-xl border-2 border-strand-systems/30 bg-blue-50 px-3 py-1.5 text-xs font-extrabold text-strand-systems hover:bg-blue-100 transition-colors"
                      >
                        <Presentation className="h-3.5 w-3.5" />
                        Slides
                      </button>
                      <button
                        type="button"
                        onClick={() => openMaterial('checkin')}
                        className="inline-flex items-center gap-1.5 rounded-xl border-2 border-strand-programming/35 bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-strand-programming-deep hover:bg-emerald-100 transition-colors"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Check-In
                      </button>
                    </>
                  )}

                  {score && !isAbsent && (
                    <div className="flex items-center gap-2 text-xs tabular-nums pl-1">
                      <span className="rounded-lg bg-slate-100 px-2 py-1 text-slate-600 font-mono font-bold">
                        Best {score.bestScorePct}%
                      </span>
                      {score.exceedingComplete && (
                        <span className="inline-flex items-center gap-1 rounded-lg exceeding-gradient px-2 py-1 text-xs font-semibold shadow-xs">
                          <Diamond className="h-3 w-3" />
                          Diamond
                        </span>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    data-custom-sfx="true"
                    onClick={() =>
                      setExpandedLessons((prev) => {
                        const next = !isExpanded;
                        if (next) magicSoundFx.playHoloExpand();
                        else magicSoundFx.playHoloCollapse();
                        return {
                          ...prev,
                          [lesson.id]: next,
                        };
                      })
                    }
                    aria-expanded={isExpanded}
                    aria-label={isExpanded ? 'Collapse lesson details' : 'Expand lesson details'}
                    className="inline-flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems/40"
                  >
                    <PrismExpandOrb open={isExpanded} accent="cobalt" size="sm" />
                  </button>
                </div>
              </div>

              <PrismCollapseBody
                open={isExpanded}
                className="border-t border-slate-200/70 px-6 py-4 space-y-3"
              >
                  {isAbsent && (
                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-300 rounded-xl px-4 py-2.5 leading-relaxed">
                      You were marked absent for this lesson. Use its Home Guide in your Weekly
                      Learning Pack, then tap “Level Up to Green” once you have caught up!
                    </p>
                  )}
                  <div className="divide-y divide-slate-100">
                    {lesson.objectives.map((obj) => {
                      const rec = lessonAssessments.find((a) => a.objectiveId === obj.id);
                      const rating = rec && !rec.absent ? rec.currentRating : null;
                      const levelledUp = Boolean(
                        rec &&
                          !rec.absent &&
                          rec.initialRating !== 'green' &&
                          rec.currentRating === 'green'
                      );
                      const verified = Boolean(rec && !rec.absent && rec.verifiedGreen);

                      return (
                        <div
                          key={obj.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-sm leading-relaxed text-slate-800">{obj.text}</p>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                              {levelledUp && (
                                <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800">
                                  <Sparkles className="h-3 w-3" />
                                  Levelled Up! (from{' '}
                                  {rec?.initialRating === 'red' ? 'Red' : 'Amber'})
                                </span>
                              )}
                              {verified && (
                                <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                                  <Award className="h-3.5 w-3.5 text-amber-500" />
                                  Verified Green
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <RagStatusChip
                              rating={rating}
                              verified={verified}
                              celebrateSeq={
                                savedRagPulse?.objectiveId === obj.id ? savedRagPulse.seq : null
                              }
                            />
                            {(rating === 'red' || rating === 'amber' || isAbsent) && (
                              <button
                                type="button"
                                onClick={() =>
                                  onLevelUpObjective(displayedUnit.id, lesson.id, obj.id)
                                }
                                className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 active:scale-95 transition-all whitespace-nowrap"
                              >
                                <ArrowUpRight className="h-3.5 w-3.5" />
                                Level Up to Green
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
              </PrismCollapseBody>
            </div>
          );
        })}
      </div>
    </div>
  );
}
