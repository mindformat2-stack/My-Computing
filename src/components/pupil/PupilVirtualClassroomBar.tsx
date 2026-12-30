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
          className="border-b-2 border-amber-500 bg-gradient-to-r from-amber-50 via-white to-blue-50 shadow-xs"
        >
          <div className="mx-auto max-w-6xl px-3 sm:px-5 py-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-0.5 font-mono text-xs font-extrabold text-white">
                  <Sparkles className="h-3.5 w-3.5" />
                  Live House Plenary Race · Q{plenaryRace!.currentQuestionIdx + 1}/{plenaryRace!.questions.length}
                </span>
                <span className="font-display text-sm font-extrabold text-ink-primary">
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

            <p className="font-display text-sm font-extrabold text-slate-900">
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
                    className={`rounded-xl border-2 px-3 py-2 text-left text-xs font-bold transition-all disabled:cursor-default ${
                      alreadyPicked && isCorrect
                        ? 'border-emerald-600 bg-emerald-100 text-emerald-950'
                        : isSelected && !isCorrect
                          ? 'border-red-400 bg-strand-media-tint text-strand-media-deep'
                          : 'border-slate-200 bg-white text-slate-800 hover:border-amber-500'
                    }`}
                  >
                    <span className="font-mono mr-1.5">{String.fromCharCode(65 + idx)}.</span>
                    {opt}
                  </button>
                );
              })}
            </div>
            {(chosenRaceIdx !== undefined || alreadyAnsweredInDb) && (
              <p className="text-xs font-extrabold text-emerald-800">
                {chosenRaceIdx === undefined
                  ? 'You have already answered this race question — House Points & Score saved!'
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
      className="no-print border-b-2 border-strand-programming bg-gradient-to-r from-[#EFF6FF] via-white to-strand-programming-tint shadow-xs"
    >
      <div className="mx-auto max-w-6xl px-3 sm:px-5 py-2.5 space-y-3">
        {/* Compact Top Strip: Live Badge + Session Title + Teams Link + Ready/Hint Pulse */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-2.5 py-0.5 font-mono text-xs font-extrabold text-white">
              <Radio className="h-3.5 w-3.5" />
              Live Virtual Class
            </span>
            <span className="font-display text-sm font-extrabold text-ink-primary truncate">
              {session.title}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {isSafeHttpUrl(session.meetingUrl) && (
              <a
                href={session.meetingUrl!.trim()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-strand-systems px-3 py-1.5 text-xs font-extrabold text-white hover:bg-strand-systems-deep transition-colors"
              >
                <Video className="h-3.5 w-3.5" />
                Join Online Call
                <ExternalLink className="h-3 w-3" />
              </a>
            )}

            <button
              type="button"
              onClick={() => dataService.setVirtualPupilStatus(student, 'ready')}
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
                myStatus === 'ready'
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              I’m Ready
            </button>

            <button
              type="button"
              onClick={() => dataService.setVirtualPupilStatus(student, 'needs-hint')}
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
                myStatus === 'needs-hint'
                  ? 'border-strand-media bg-strand-media text-white shadow-xs'
                  : 'border-red-300 bg-strand-media-tint text-strand-media-deep hover:bg-strand-media-tint'
              }`}
            >
              <Hand className="h-3.5 w-3.5" />
              Need a Hint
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

        {/* Expanded Live Classroom Body: Whiteboard + Pushed Activity + Live Assessment Poll */}
        <PrismCollapseBody open={!collapsed} className="grid grid-cols-1 lg:grid-cols-12 gap-3 pb-1">
            {/* Live Whiteboard & Checklist */}
            <div className="lg:col-span-5 rounded-xl border border-blue-200 bg-white p-3.5 space-y-2 text-xs">
              <div className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems">
                {liveTeacherName}’s Live Board
              </div>
              {session.whiteboardNote && (
                <p className="font-semibold text-slate-800 leading-relaxed">
                  {session.whiteboardNote}
                </p>
              )}
              {session.whiteboardChecklist.length > 0 && (
                <ol className="space-y-1 pt-1 text-xs font-medium text-slate-700 list-decimal list-inside">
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

            {/* Pushed Activity / Simulator / Visual Aid OR Live Quick Poll */}
            <div className="lg:col-span-7 space-y-3">
              {pushed && (
                <div className="rounded-xl border-2 border-strand-systems bg-blue-50/50 p-3.5 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1 rounded-md bg-strand-systems px-2 py-0.5 font-mono text-xs font-extrabold uppercase text-white">
                        <Sparkles className="h-3 w-3" />
                        Pushed by Teacher
                      </span>
                      <h4 className="mt-1 font-display text-sm font-extrabold text-ink-primary">
                        {pushed.title}
                      </h4>
                      <p className="text-slate-700">{pushed.instruction}</p>
                    </div>

                    {pushed.kind === 'simulator' && pushedUnit && pushedLesson ? (
                      <button
                        type="button"
                        onClick={() => setOpenInlineSimulator((v) => !v)}
                        className="studio-btn-primary text-xs px-3.5 py-2 whitespace-nowrap"
                      >
                        {openInlineSimulator ? 'Hide Live Simulator' : 'Open Live Simulator'}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    ) : pushed.kind !== 'visual-aid' ? (
                      <button
                        type="button"
                        onClick={() => onLaunchActivity(pushed)}
                        className="studio-btn-primary text-xs px-3.5 py-2 whitespace-nowrap"
                      >
                        Open Pushed Activity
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
                      compact
                    />
                  )}
                </div>
              )}

              {livePoll && (
                <div className="rounded-xl border-2 border-amber-400 bg-amber-50/70 p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-extrabold uppercase tracking-wider text-amber-900">
                      Live Quick Assessment
                    </span>
                    {myPollAnswer && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-xs font-extrabold text-white">
                        <Check className="h-3 w-3" />
                        Answer Sent!
                      </span>
                    )}
                  </div>
                  <p className="font-display text-sm font-extrabold text-ink-primary">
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
                          className={`rounded-xl border-2 px-3 py-2 text-left text-xs font-bold transition-all disabled:opacity-75 ${
                            showCorrect
                              ? 'border-emerald-600 bg-emerald-100 text-emerald-950'
                              : chosen
                                ? 'border-strand-systems bg-strand-systems text-white'
                                : 'border-slate-200 bg-white text-slate-800 hover:border-strand-systems'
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

        {/* Inline Pushed Simulator Drawer so pupils can run ANY pushed unit simulator right inside the live class */}
        {openInlineSimulator && pushedUnit && pushedLesson && (
          <div className="rounded-2xl border-2 border-strand-systems bg-white p-3 shadow-lg space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="font-display text-xs font-extrabold text-strand-systems">
                Live Pushed Simulator: {pushedUnit.title} · L{pushedLesson.lessonNumber}
              </span>
              <button
                type="button"
                onClick={() => setOpenInlineSimulator(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                aria-label="Close live simulator"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <Suspense fallback={<HouseStyleLoader variant="compact" title="Loading visual lab…" />}>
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
