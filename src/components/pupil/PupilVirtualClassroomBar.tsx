import {
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  Hand,
  Radio,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import { Suspense, lazy, useState } from 'react';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { PrismCollapseBody, PrismExpandOrb } from '../shared/PrismExpandable';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Lesson, Student, Unit, VirtualPushedActivity } from '../../types/afl';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { HouseStyleLoader } from '../shared/HouseStyleLoader';
import {
  resolveVisualAidForContext,
} from '../../data/interactiveVisualAidsCatalog';
import {
  InteractiveVisualAidsDeck,
  type VisualAidId,
} from '../shared/InteractiveVisualAidsDeck';
import { LiveInkWhiteboard } from '../shared/LiveInkWhiteboard';

const LessonVisualConceptBoard = lazy(() =>
  import('../shared/LessonVisualConceptBoard').then((m) => ({ default: m.LessonVisualConceptBoard }))
);

function isSafeHttpUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

interface PupilVirtualClassroomBarProps {
  student: Student;
  activeUnit?: Unit | null;
  activeLesson?: Lesson | null;
  onLaunchActivity: (activity: VirtualPushedActivity) => void;
}

export function PupilVirtualClassroomBar({
  student,
  activeUnit,
  activeLesson,
  onLaunchActivity,
}: PupilVirtualClassroomBarProps) {
  const db = useAfLDatabase();
  const session = db.settings.schedule.virtualClassroom ?? null;
  const plenaryRace = db.settings.schedule.plenaryRace ?? null;
  const [collapsed, setCollapsed] = useState(false);
  const [openInlineSimulator, setOpenInlineSimulator] = useState(false);
  const [answeredRaceQuestions, setAnsweredRaceQuestions] = useState<Record<string, number>>({});

  // Scope filter: only show virtual session to targeted pupils
  const isTargeted =
    Boolean(session && session.active) &&
    (session!.targetScope === 'all' ||
      (session!.targetScope === 'year' && session!.targetYearGroup === student.yearGroup) ||
      (session!.targetScope === 'class' && session!.targetClassName === student.className));

  const showRace =
    Boolean(plenaryRace && plenaryRace.active) &&
    (!plenaryRace?.targetScope ||
      plenaryRace.targetScope === 'all' ||
      (plenaryRace.targetScope === 'year' && plenaryRace.targetYearGroup === student.yearGroup) ||
      (plenaryRace.targetScope === 'class' && plenaryRace.targetClassName === student.className));

  if (!isTargeted && !showRace) return null;

  const myStatus = session?.pupilStatuses?.[student.code]?.status ?? 'working';
  const livePoll = session?.livePoll ?? null;
  const myPollAnswer = livePoll?.responses?.[student.code] ?? null;
  const pushed = session?.pushedActivity ?? null;

  const rawPushedUnit = pushed?.unitId
    ? db.units.find((u) => u.id === pushed.unitId) ?? null
    : null;
  const rawPushedLesson = pushed?.lessonId
    ? db.lessons.find((l) => l.id === pushed.lessonId) ?? null
    : null;

  // Never show cross-year pushed units/lessons (e.g. a Year 3 diagram pushed to "all") to another year group.
  const pushedUnitMatchesYear = Boolean(rawPushedUnit && rawPushedUnit.yearGroup === student.yearGroup);
  const pushedUnit = pushedUnitMatchesYear ? rawPushedUnit : activeUnit ?? null;
  const pushedLesson = pushedUnitMatchesYear ? rawPushedLesson : activeLesson ?? null;
  const yearFallbackAidId: VisualAidId =
    student.yearGroup === 'Year 4'
      ? 'y4-u1'
      : student.yearGroup === 'Year 5'
        ? 'y5-u1'
        : student.yearGroup === 'Year 6'
          ? 'y6-u1'
          : 'y3-u1';

  const matchedVisualAid =
    pushed?.kind === 'visual-aid'
      ? resolveVisualAidForContext({
          unit: pushedUnit ?? undefined,
          lesson: pushedLesson ?? undefined,
          initialAidId: (pushed.visualAidId as VisualAidId) || yearFallbackAidId,
        })
      : null;

  const displayPushedTitle = (() => {
    if (!pushed) return '';
    if (pushed.kind === 'visual-aid' && matchedVisualAid) {
      if (!pushedUnitMatchesYear) {
        return `3D Computing Lab · ${matchedVisualAid.board.strandTag}: ${matchedVisualAid.board.title}`;
      }
      return pushed.title.replace(/^Visual Diagram:\s*/i, '3D Computing Lab · ');
    }
    return pushed.title;
  })();

  const displayPushedInstruction = (() => {
    if (!pushed) return '';
    if (pushed.kind === 'visual-aid' && !pushedUnitMatchesYear) {
      return 'Explore this interactive 3D Computing Lab: inspect each part, connect wires, and test what happens when you swap slots.';
    }
    return pushed.instruction
      .replace(/Tap every numbered hotspot on this diagram to inspect how the hardware works\./i, 'Inspect each 3D part, connect cables, and test what happens when you swap slots.')
      .replace(/open the pushed Interactive Simulator or Slides/gi, 'open the shared 3D Computing Lab or Slides');
  })();

  const liveTeacherName = sanitiseTeacherProfile(db.settings.teacherProfile).displayName;
  const gamification = dataService.getPupilGamification(student.code);

  const activeRaceQuestion = showRace
    ? plenaryRace!.questions[plenaryRace!.currentQuestionIdx] ?? null
    : null;
  const raceQuestionKey = showRace
    ? `${plenaryRace!.id}::${plenaryRace!.currentQuestionIdx}`
    : '';
  const raceActivityKey = showRace
    ? `plenary_race_${plenaryRace!.id}_q${plenaryRace!.currentQuestionIdx}`
    : '';
  const chosenRaceIdx = answeredRaceQuestions[raceQuestionKey];
  const alreadyAnsweredInDb = Boolean(
    raceActivityKey && gamification.claimedActivityKeys?.includes(raceActivityKey)
  );

  return (
    <div className="no-print">
      {showRace && activeRaceQuestion && (
        <section
          aria-label="Live House Plenary Race"
          className="border-b-2 border-amber-500 bg-gradient-to-r from-amber-50 via-white to-blue-50 dark:from-slate-900 dark:via-slate-950 dark:to-blue-950/60 shadow-xs"
        >
          <div className="mx-auto max-w-6xl px-3 sm:px-5 py-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-0.5 font-mono text-xs font-extrabold text-white">
                  <Sparkles className="h-3.5 w-3.5" />
                  Live House Challenge · Q{plenaryRace!.currentQuestionIdx + 1}/{plenaryRace!.questions.length}
                </span>
                <span className="font-display text-sm font-extrabold text-ink-primary dark:text-slate-100">
                  {plenaryRace!.title}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs font-black">
                <span className="rounded-md bg-[#FFE600] px-2 py-0.5 text-[#0A1138]">
                  BELL: {plenaryRace!.houseScores?.Bell ?? 0}
                </span>
                <span className="rounded-md bg-[#009E49] px-2 py-0.5 text-white">
                  WRIGHT: {plenaryRace!.houseScores?.Wright ?? 0}
                </span>
                <span className="rounded-md bg-strand-systems px-2 py-0.5 text-white">
                  EDISON: {plenaryRace!.houseScores?.Edison ?? 0}
                </span>
                <span className="rounded-md bg-[#D61C24] px-2 py-0.5 text-white">
                  CURIE: {plenaryRace!.houseScores?.Curie ?? 0}
                </span>
              </div>
            </div>

            <p className="font-display text-sm font-extrabold text-slate-900 dark:text-slate-100">
              {activeRaceQuestion.prompt}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {activeRaceQuestion.options.map((opt, idx) => {
                const alreadyPicked = chosenRaceIdx !== undefined || alreadyAnsweredInDb;
                const isSelected = chosenRaceIdx === idx;
                const isCorrect = idx === activeRaceQuestion.correctIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={alreadyPicked}
                    onClick={() => {
                      setAnsweredRaceQuestions((prev) => ({ ...prev, [raceQuestionKey]: idx }));
                      dataService.recordPlenaryRaceAnswer(
                        student,
                        isCorrect,
                        plenaryRace!.currentQuestionIdx
                      );
                    }}
                    className={`min-h-[44px] rounded-xl border-2 px-3 py-2 text-left text-xs font-bold transition-all disabled:cursor-default ${
                      alreadyPicked && isCorrect
                        ? 'border-emerald-600 bg-emerald-100 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/75 dark:text-emerald-100'
                        : isSelected && !isCorrect
                          ? 'border-red-400 bg-strand-media-tint text-strand-media-deep dark:border-rose-500 dark:bg-rose-950/75 dark:text-rose-100'
                          : 'border-slate-200 bg-white text-slate-800 hover:border-amber-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-amber-400'
                    }`}
                  >
                    <span className="font-mono mr-1.5">{String.fromCharCode(65 + idx)}.</span>
                    {opt}
                  </button>
                );
              })}
            </div>
            {(chosenRaceIdx !== undefined || alreadyAnsweredInDb) && (
              <p className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                {chosenRaceIdx === undefined
                  ? 'You have already answered this question — House Points & Score saved!'
                  : chosenRaceIdx === activeRaceQuestion.correctIndex
                    ? '+10 House Points scored for your House!'
                    : '+2 Participation Points scored for your House — keep going!'}
              </p>
            )}
          </div>
        </section>
      )}

      {isTargeted && session && (
    <section
      aria-label="Live Virtual Classroom"
      className="no-print border-b-2 border-strand-programming bg-gradient-to-r from-[#EFF6FF] via-white to-strand-programming-tint dark:from-slate-900 dark:via-slate-950 dark:to-emerald-950/55 shadow-xs"
    >
      <div className="mx-auto max-w-6xl px-3 sm:px-5 py-2.5 space-y-3">
        {/* Compact Top Strip: Live Badge + Session Title + Teams Link + Ready/Hint Pulse */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-2.5 py-0.5 font-mono text-xs font-extrabold text-white">
              <Radio className="h-3.5 w-3.5" />
              Live Virtual Class
            </span>
            <span className="font-display text-sm font-extrabold text-ink-primary dark:text-slate-100 truncate">
              {session.title}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {isSafeHttpUrl(session.meetingUrl) && (
              <a
                href={session.meetingUrl!.trim()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-strand-systems px-3 py-1.5 text-xs font-extrabold text-white hover:bg-strand-systems-deep transition-colors"
              >
                <Video className="h-3.5 w-3.5" />
                Join Online Call
                <ExternalLink className="h-3 w-3" />
              </a>
            )}

            <button
              type="button"
              onClick={() => dataService.setVirtualPupilStatus(student, 'ready')}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                myStatus === 'ready'
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-700/80 dark:bg-emerald-950/65 dark:text-emerald-100 dark:hover:bg-emerald-900/70'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              I’m Ready
            </button>

            <button
              type="button"
              onClick={() => dataService.setVirtualPupilStatus(student, 'needs-hint')}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                myStatus === 'needs-hint'
                  ? 'border-strand-media bg-strand-media text-white shadow-xs'
                  : 'border-red-300 bg-strand-media-tint text-strand-media-deep hover:bg-red-100 dark:border-rose-700/80 dark:bg-rose-950/65 dark:text-rose-100 dark:hover:bg-rose-900/75'
              }`}
            >
              <Hand className="h-3.5 w-3.5" />
              Need Help
            </button>

            <button
              type="button"
              data-custom-sfx="true"
              onClick={() =>
                setCollapsed((c) => {
                  const next = !c;
                  if (next) magicSoundFx.playHoloCollapse();
                  else magicSoundFx.playHoloExpand();
                  return next;
                })
              }
              className="inline-flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems/40"
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Expand Virtual Classroom panel' : 'Collapse Virtual Classroom panel'}
            >
              <PrismExpandOrb open={!collapsed} accent="cobalt" size="sm" />
            </button>
          </div>
        </div>

        {/* Expanded Live Classroom Body: Whiteboard + Shared Activity + Quick Class Question */}
        <PrismCollapseBody open={!collapsed} className="grid grid-cols-1 lg:grid-cols-12 gap-3 pb-1">
            {/* Live Whiteboard & Checklist */}
            <div className="lg:col-span-5 rounded-xl border border-blue-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 p-3.5 space-y-2 text-xs">
              <div className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems dark:text-blue-300">
                {liveTeacherName}’s Live Board
              </div>
              {session.whiteboardNote && (
                <p className="font-semibold text-slate-800 dark:text-slate-100 leading-relaxed">
                  {session.whiteboardNote}
                </p>
              )}
              {session.whiteboardChecklist.length > 0 && (
                <ol className="space-y-1 pt-1 text-xs font-medium text-slate-700 dark:text-slate-200 list-decimal list-inside">
                  {session.whiteboardChecklist.map((step, i) => (
                    <li key={`${step}-${i}`}>{step}</li>
                  ))}
                </ol>
              )}
              {(session.whiteboardInkStrokes?.length ?? 0) > 0 && (
                <div className="pt-2">
                  <LiveInkWhiteboard
                    strokes={session.whiteboardInkStrokes ?? []}
                    readOnly
                  />
                </div>
              )}
            </div>

            {/* Shared Activity / 3D Computing Lab OR Quick Class Question */}
            <div className="lg:col-span-7 space-y-3">
              {pushed && (
                <div className="rounded-xl border-2 border-strand-systems dark:border-blue-500/80 bg-blue-50/50 dark:bg-slate-900/95 p-3.5 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1 rounded-md bg-strand-systems px-2 py-0.5 font-mono text-xs font-extrabold uppercase text-white">
                        <Sparkles className="h-3 w-3" />
                        Shared by Teacher
                      </span>
                      <h4 className="mt-1 font-display text-sm font-extrabold text-ink-primary dark:text-slate-100">
                        {displayPushedTitle}
                      </h4>
                      <p className="text-slate-700 dark:text-slate-200">{displayPushedInstruction}</p>
                    </div>

                    {pushed.kind === 'simulator' && pushedUnit && pushedLesson ? (
                      <button
                        type="button"
                        onClick={() => setOpenInlineSimulator((v) => !v)}
                        className="studio-btn-primary min-h-[44px] text-xs px-3.5 py-2 whitespace-nowrap"
                      >
                        {openInlineSimulator ? 'Hide Lab' : 'Open Lab'}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    ) : pushed.kind !== 'visual-aid' ? (
                      <button
                        type="button"
                        onClick={() => onLaunchActivity(pushed)}
                        className="studio-btn-primary min-h-[44px] text-xs px-3.5 py-2 whitespace-nowrap"
                      >
                        Open Activity
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>

                  {pushed.kind === 'visual-aid' && (
                    <InteractiveVisualAidsDeck
                      initialAidId={(pushed.visualAidId as VisualAidId) || yearFallbackAidId}
                      unit={pushedUnit ?? undefined}
                      lesson={pushedLesson ?? undefined}
                      restrictYearGroup={student.yearGroup}
                      teacherPushed
                      compact
                    />
                  )}
                </div>
              )}

              {livePoll && (
                <div className="rounded-xl border-2 border-amber-400 dark:border-amber-500/80 bg-amber-50/70 dark:bg-amber-950/45 p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-extrabold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                      Quick Class Question
                    </span>
                    {myPollAnswer && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-xs font-extrabold text-white">
                        <Check className="h-3 w-3" />
                        Answer Sent!
                      </span>
                    )}
                  </div>
                  <p className="font-display text-sm font-extrabold text-ink-primary dark:text-slate-100">
                    {livePoll.question}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {livePoll.options.map((opt, idx) => {
                      const chosen = myPollAnswer?.optionIndex === idx;
                      const showCorrect =
                        Boolean(myPollAnswer) &&
                        livePoll.correctIndex !== null &&
                        livePoll.correctIndex !== undefined &&
                        livePoll.correctIndex === idx;
                      return (
                        <button
                          key={`${opt}-${idx}`}
                          type="button"
                          disabled={Boolean(livePoll.closed)}
                          onClick={() => dataService.submitVirtualPollResponse(student, idx)}
                          className={`min-h-[44px] rounded-xl border-2 px-3 py-2 text-left text-xs font-bold transition-all disabled:cursor-default disabled:opacity-75 ${
                            showCorrect
                              ? 'border-emerald-600 bg-emerald-100 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/75 dark:text-emerald-100'
                              : chosen
                                ? 'border-strand-systems bg-strand-systems text-white'
                                : 'border-slate-200 bg-white text-slate-800 hover:border-strand-systems dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-blue-400'
                          }`}
                        >
                          <span className="font-mono mr-1.5">{String.fromCharCode(65 + idx)}.</span>
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
        </PrismCollapseBody>

        {/* Inline Shared Lab Drawer so pupils can run ANY shared unit simulator right inside the live class */}
        {openInlineSimulator && pushedUnit && pushedLesson && (
          <div className="rounded-2xl border-2 border-strand-systems dark:border-blue-500 bg-white dark:bg-slate-900 p-3 shadow-lg space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="font-display text-xs font-extrabold text-strand-systems dark:text-blue-300">
                Shared Lab: {pushedUnit.title} · Lesson {pushedLesson.lessonNumber}
              </span>
              <button
                type="button"
                onClick={() => setOpenInlineSimulator(false)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg p-1 text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close live computing lab"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <Suspense fallback={<HouseStyleLoader variant="compact" title="Loading 3D computing lab…" />}>
              <LessonVisualConceptBoard
                unit={pushedUnit}
                lesson={pushedLesson}
                compact
                showWordWall={false}
              />
            </Suspense>
          </div>
        )}
      </div>
    </section>
      )}
    </div>
  );
}
