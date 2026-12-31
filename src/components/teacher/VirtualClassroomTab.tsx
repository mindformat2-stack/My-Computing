import {
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  Eye,
  Hand,
  Layers,
  Link2,
  Palette,
  Plus,
  Presentation,
  Radio,
  Send,
  Sparkles,
  Square,
  Trash2,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  QuizQuestion,
  VirtualClassroomSession,
  VirtualPushActivityKind,
  YearGroup,
} from '../../types/afl';
import { shuffleQuestionOptions } from '../../utils/answerShuffle';
import {
  INTERACTIVE_VISUAL_AIDS,
  InteractiveVisualAidsDeck,
  getSuggestedVisualAidForStrand,
  type VisualAidId,
} from '../shared/InteractiveVisualAidsDeck';
import { FourStrandBar, HouseStyleIcon } from '../shared/SchoolBrandMark';
import { LiveInkWhiteboard } from '../shared/LiveInkWhiteboard';
import { PlenaryRaceAndCoverPanel } from './PlenaryRaceAndCoverPanel';
import { PrismSelect } from '../shared/PrismSelect';

const YEAR_OPTIONS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];

function sanitiseMeetingUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https:\/\//i.test(trimmed)) return trimmed;
  return '';
}

interface VirtualClassroomTabProps {
  assignedClasses?: string[];
  isAdmin?: boolean;
}

export function VirtualClassroomTab({
  assignedClasses = [],
  isAdmin = true,
}: VirtualClassroomTabProps = {}) {
  const db = useAfLDatabase();
  const session = db.settings.schedule.virtualClassroom ?? null;
  const focusLight = db.settings.schedule.classroomFocusLight ?? 'green';
  const isScopedTeacher = !isAdmin && assignedClasses.length > 0;
  const assignedSet = useMemo(() => new Set(assignedClasses), [assignedClasses]);

  const activeUnits = useMemo(
    () => db.units.filter((u) => !u.isArchived),
    [db.units]
  );

  const availableClasses = useMemo(() => {
    const map = new Map<string, YearGroup>();
    db.classStates.forEach((c) => {
      if (isScopedTeacher && !assignedSet.has(c.className)) return;
      map.set(c.className, c.yearGroup);
    });
    db.students.forEach((s) => {
      if (!s.active) return;
      if (isScopedTeacher && !assignedSet.has(s.className)) return;
      map.set(s.className, s.yearGroup);
    });
    return Array.from(map.entries())
      .map(([className, yearGroup]) => ({ className, yearGroup }))
      .sort((a, b) => a.className.localeCompare(b.className, undefined, { numeric: true }));
  }, [db.classStates, db.students, isScopedTeacher, assignedSet]);

  // Session setup draft state
  const [titleDraft, setTitleDraft] = useState(
    session?.title || 'Live KS2 Computing Virtual Lesson'
  );
  const [targetScope, setTargetScope] = useState<'all' | 'year' | 'class'>(
    session?.targetScope ?? 'all'
  );
  const [targetYear, setTargetYear] = useState<YearGroup>(
    session?.targetYearGroup ?? 'Year 4'
  );
  const [targetClass, setTargetClass] = useState<string>(
    session?.targetClassName ?? availableClasses[0]?.className ?? ''
  );
  const effectiveTargetClass = useMemo(
    () =>
      availableClasses.some((c) => c.className === targetClass)
        ? targetClass
        : availableClasses[0]?.className ?? '',
    [availableClasses, targetClass]
  );
  const [meetingUrlDraft, setMeetingUrlDraft] = useState(session?.meetingUrl ?? '');
  const [meetingUrlError, setMeetingUrlError] = useState<string | null>(null);

  const patchLiveSessionMeta = (patch: Partial<VirtualClassroomSession>) => {
    if (!session?.active) return;
    dataService.updateVirtualClassroom((curr) =>
      curr && curr.active
        ? {
            ...curr,
            ...patch,
            updatedAt: new Date().toISOString(),
          }
        : curr
    );
  };

  // Live Whiteboard state
  const [whiteboardDraft, setWhiteboardDraft] = useState(
    session?.whiteboardNote ??
      'Welcome to our live Computing session! Follow the steps below and tap "I’m Ready" once your activity or 3D lab is open.'
  );
  const [checklistDraft, setChecklistDraft] = useState<string[]>(
    session?.whiteboardChecklist?.length
      ? session.whiteboardChecklist
      : [
          'Open the shared 3D Computing Lab or Slides',
          'Test at least 2 changes and check your prediction',
          'Complete the Quick Class Question when shared',
        ]
  );
  const [newStepInput, setNewStepInput] = useState('');

  // Push Activity state
  const [selectedUnitId, setSelectedUnitId] = useState<string>(activeUnits[0]?.id ?? '');
  const effectiveUnit = useMemo(
    () => activeUnits.find((u) => u.id === selectedUnitId) ?? activeUnits[0] ?? null,
    [activeUnits, selectedUnitId]
  );
  const unitLessons = useMemo(
    () =>
      db.lessons
        .filter((l) => l.unitId === (effectiveUnit?.id ?? ''))
        .sort((a, b) => a.lessonNumber - b.lessonNumber),
    [db.lessons, effectiveUnit]
  );
  const [selectedLessonId, setSelectedLessonId] = useState<string>('');
  const effectiveLesson = useMemo(
    () => unitLessons.find((l) => l.id === selectedLessonId) ?? unitLessons[0] ?? null,
    [unitLessons, selectedLessonId]
  );
  const [selectedVisualAidId, setSelectedVisualAidId] = useState<VisualAidId>('y3-u1');
  const [pushInstruction, setPushInstruction] = useState('');

  useEffect(() => {
    if (!effectiveUnit) return;
    setSelectedVisualAidId(
      getSuggestedVisualAidForStrand(effectiveUnit.strand ?? '', effectiveUnit.title, effectiveUnit)
    );
  }, [effectiveUnit]);

  // Push Live Poll / Quick Assessment state
  const [pollQuestion, setPollQuestion] = useState(
    'Which programming structure makes a micro:bit choose between two actions?'
  );
  const [pollOptions, setPollOptions] = useState<string[]>([
    'Selection (IF / THEN / ELSE)',
    'A fixed image file',
    'Turning off the monitor',
  ]);
  const [pollCorrectIdx, setPollCorrectIdx] = useState<number | null>(0);
  const [notice, setNotice] = useState<string | null>(null);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((prev) => (prev === msg ? null : prev)), 3200);
  };

  const ensureSessionBase = (
    current: VirtualClassroomSession | null
  ): VirtualClassroomSession => {
    const now = new Date().toISOString();
    return (
      current ?? {
        active: true,
        sessionId: `vc_${Date.now()}`,
        title: titleDraft.trim() || 'Live KS2 Computing Virtual Lesson',
        targetScope,
        targetYearGroup: targetScope === 'year' ? targetYear : undefined,
        targetClassName: targetScope === 'class' ? effectiveTargetClass : undefined,
        meetingUrl: sanitiseMeetingUrl(meetingUrlDraft) || undefined,
        whiteboardNote: whiteboardDraft.trim(),
        whiteboardChecklist: checklistDraft.filter(Boolean),
        pushedActivity: null,
        livePoll: null,
        pupilStatuses: {},
        startedAt: now,
        updatedAt: now,
      }
    );
  };

  const handleToggleGoLive = () => {
    if (session?.active) {
      dataService.updateVirtualClassroom((curr) =>
        curr
          ? {
              ...curr,
              active: false,
              updatedAt: new Date().toISOString(),
            }
          : null
      );
      flashNotice('Virtual Classroom session ended cleanly.');
      return;
    }

    if (meetingUrlDraft.trim() && !sanitiseMeetingUrl(meetingUrlDraft)) {
      setMeetingUrlError('Online meeting link must start with https:// (e.g. Microsoft Teams link).');
      return;
    }
    setMeetingUrlError(null);

    const now = new Date().toISOString();
    dataService.updateVirtualClassroom((curr) => ({
      ...ensureSessionBase(curr),
      active: true,
      sessionId: curr?.sessionId || `vc_${Date.now()}`,
      title: titleDraft.trim() || 'Live KS2 Computing Virtual Lesson',
      targetScope,
      targetYearGroup: targetScope === 'year' ? targetYear : undefined,
      targetClassName: targetScope === 'class' ? effectiveTargetClass : undefined,
      meetingUrl: sanitiseMeetingUrl(meetingUrlDraft) || undefined,
      whiteboardNote: whiteboardDraft.trim(),
      whiteboardChecklist: checklistDraft.filter(Boolean),
      startedAt: curr?.startedAt ?? now,
      updatedAt: now,
    }));
    flashNotice('Virtual Classroom is now LIVE! Targeted pupils see your live banner immediately.');
  };

  const handleBroadcastWhiteboard = () => {
    const now = new Date().toISOString();
    dataService.updateVirtualClassroom((curr) => ({
      ...ensureSessionBase(curr),
      whiteboardNote: whiteboardDraft.trim(),
      whiteboardChecklist: checklistDraft.filter(Boolean),
      updatedAt: now,
    }));
    flashNotice('Live Whiteboard & step checklist broadcasted to students!');
  };

  const handlePushActivity = (kind: VirtualPushActivityKind) => {
    const now = new Date().toISOString();
    const aidObj = INTERACTIVE_VISUAL_AIDS.find((a) => a.id === selectedVisualAidId);
    const title =
      kind === 'visual-aid'
        ? `3D Computing Lab · ${aidObj?.strandTag ? `${aidObj.strandTag}: ` : ''}${aidObj?.title ?? 'Computing Systems'}`
        : kind === 'studio'
          ? 'Creative Studio & Qatar Heritage Lab'
          : effectiveUnit && effectiveLesson
            ? `${effectiveUnit.title} — Lesson ${effectiveLesson.lessonNumber}: ${effectiveLesson.title}`
            : 'Computing Lab Activity';

    const defaultInstruction: Record<VirtualPushActivityKind, string> = {
      simulator: 'Open the interactive Computing Lab and test today’s task.',
      slides: 'Follow along with Mr. Mohammed Omar on these lesson slides.',
      guide: 'Work through each step in the Step-by-Step Guide and tick them off as you go.',
      checkin: 'Complete your Red / Amber / Green Traffic Light check and Quick Check-In.',
      studio: 'Explore the Creative Studio & Qatar Heritage Lab challenge.',
      'visual-aid': 'Inspect each 3D part, connect cables, and test what happens when you swap slots.',
    };

    dataService.updateVirtualClassroom((curr) => ({
      ...ensureSessionBase(curr),
      active: true,
      pushedActivity: {
        id: `act_${Date.now()}`,
        kind,
        title,
        instruction: pushInstruction.trim() || defaultInstruction[kind],
        unitId: effectiveUnit?.id,
        lessonId: effectiveLesson?.id,
        visualAidId: kind === 'visual-aid' ? selectedVisualAidId : undefined,
        pushedAt: now,
      },
      updatedAt: now,
    }));
    flashNotice(`Shared "${title}" to pupils' Live Virtual Class bar.`);
  };

  const handlePullLessonQuestion = () => {
    if (!effectiveLesson) return;
    const quizItem = effectiveLesson.gameData.find(
      (item): item is QuizQuestion => 'options' in item && 'correctIndex' in item
    );
    if (!quizItem) {
      flashNotice('No multiple-choice question found in this lesson—type your own custom question below.');
      return;
    }
    const rawOpts = quizItem.options.slice(0, 4);
    const safeCorrect = quizItem.correctIndex < rawOpts.length ? quizItem.correctIndex : 0;
    const shuf = shuffleQuestionOptions(rawOpts, safeCorrect);
    setPollQuestion(quizItem.prompt);
    setPollOptions(shuf.options);
    setPollCorrectIdx(shuf.correctIndex);
    flashNotice(`Loaded Check-In question from L${effectiveLesson.lessonNumber}: ${effectiveLesson.title}.`);
  };

  const handlePushLivePoll = () => {
    const cleanQ = pollQuestion.trim();
    const cleanOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (!cleanQ || cleanOpts.length < 2) {
      flashNotice('Please enter a question and at least 2 answer options.');
      return;
    }
    const now = new Date().toISOString();
    dataService.updateVirtualClassroom((curr) => ({
      ...ensureSessionBase(curr),
      active: true,
      livePoll: {
        id: `poll_${Date.now()}`,
        question: cleanQ,
        options: cleanOpts,
        correctIndex:
          pollCorrectIdx !== null && pollCorrectIdx < cleanOpts.length ? pollCorrectIdx : null,
        pushedAt: now,
        closed: false,
        responses: {},
      },
      updatedAt: now,
    }));
    flashNotice('Live Assessment Question pushed! Responses will appear in real time below.');
  };

  const liveResponses = Object.values(session?.livePoll?.responses ?? {});
  const pupilStatuses = Object.values(session?.pupilStatuses ?? {}).sort((a, b) => {
    const rank = { 'needs-hint': 0, working: 1, ready: 2 };
    return rank[a.status] - rank[b.status] || a.displayName.localeCompare(b.displayName);
  });
  const readyCount = pupilStatuses.filter((p) => p.status === 'ready').length;
  const hintCount = pupilStatuses.filter((p) => p.status === 'needs-hint').length;

  return (
    <div className="space-y-6">
      {/* ====================================================================
          TOP ONLINE SESSION CONTROL & MICROSOFT TEAMS LAUNCH BAR
          ==================================================================== */}
      <section
        className={`${
          session?.active
            ? 'house-card-green bg-strand-programming-tint/30 dark:bg-emerald-950/35'
            : 'house-card-blue bg-white dark:bg-slate-900'
        } p-5 sm:p-6 space-y-4`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <HouseStyleIcon id="live-demo" className="h-11 w-11 mt-0.5 hidden sm:block" />
            <div className="space-y-1">
              <FourStrandBar className="w-24 mb-1.5" heightClass="h-[2.5px]" />
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-extrabold uppercase tracking-wider ${
                    session?.active
                      ? 'bg-strand-programming text-white'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Radio className={`h-3.5 w-3.5 ${session?.active ? 'animate-pulse' : ''}`} />
                  {session?.active ? 'Virtual Classroom LIVE' : 'Virtual Classroom Offline'}
                </span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-ink-primary dark:text-slate-100">
                Live Virtual Teaching &amp; Activity Share
              </h2>
              <p className="text-xs sm:text-sm text-ink-secondary dark:text-slate-300">
                Share lesson slides, 3D Computing Labs, live whiteboard steps, Microsoft Teams links, and quick class questions directly to student screens.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Synced Classroom Focus Light Quick Pills */}
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
              {(
                [
                  { id: 'green', label: 'Lab', active: 'bg-emerald-600 text-white' },
                  { id: 'amber', label: 'Partner', active: 'bg-amber-500 text-slate-950' },
                  { id: 'red', label: 'Eyes on Board', active: 'bg-strand-media text-white' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => dataService.updateScheduleSettings({ classroomFocusLight: opt.id })}
                  className={`min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                    focusLight === opt.id ? opt.active : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleToggleGoLive}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold shadow-sm transition-colors ${
                session?.active
                  ? 'bg-strand-media text-white hover:bg-strand-media-deep'
                  : 'bg-strand-systems text-white hover:bg-strand-systems-deep'
              }`}
            >
              {session?.active ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  End Live Class
                </>
              ) : (
                <>
                  <Video className="h-4 w-4" />
                  Go Live Online
                </>
              )}
            </button>
          </div>
        </div>

        {/* Session Scope, Title & Microsoft Teams Link */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-xs">
          <div className="md:col-span-4">
            <label htmlFor="vc-title" className="block font-bold text-slate-700 mb-1 whitespace-nowrap">
              Live Session Title
            </label>
            <input
              id="vc-title"
              type="text"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={() =>
                patchLiveSessionMeta({
                  title: titleDraft.trim() || 'Live KS2 Computing Virtual Lesson',
                })
              }
              className="studio-input w-full py-1.5 px-3 text-xs font-semibold"
            />
          </div>

          <div className="md:col-span-4">
            <label htmlFor="vc-scope" className="block font-bold text-slate-700 mb-1 whitespace-nowrap">
              Target Students
            </label>
            <div className="flex gap-1.5">
              <PrismSelect
                id="vc-scope"
                value={targetScope}
                onChange={(e) => {
                  const nextScope = e.target.value as 'all' | 'year' | 'class';
                  setTargetScope(nextScope);
                  patchLiveSessionMeta({
                    targetScope: nextScope,
                    targetYearGroup: nextScope === 'year' ? targetYear : undefined,
                    targetClassName: nextScope === 'class' ? effectiveTargetClass : undefined,
                  });
                }}
                className="studio-input py-1.5 px-2.5 text-xs font-bold"
              >
                <option value="all">All KS2 Classes</option>
                <option value="year">Specific Year</option>
                <option value="class">Specific Class</option>
              </PrismSelect>

              {targetScope === 'year' && (
                <PrismSelect
                  aria-label="Select target year group"
                  value={targetYear}
                  onChange={(e) => {
                    const nextYear = e.target.value as YearGroup;
                    setTargetYear(nextYear);
                    patchLiveSessionMeta({
                      targetScope: 'year',
                      targetYearGroup: nextYear,
                      targetClassName: undefined,
                    });
                  }}
                  className="studio-input flex-1 py-1.5 px-2.5 text-xs font-bold"
                >
                  {YEAR_OPTIONS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </PrismSelect>
              )}

              {targetScope === 'class' && (
                <PrismSelect
                  aria-label="Select target class"
                  value={effectiveTargetClass}
                  onChange={(e) => {
                    const nextClass = e.target.value;
                    setTargetClass(nextClass);
                    patchLiveSessionMeta({
                      targetScope: 'class',
                      targetYearGroup: undefined,
                      targetClassName: nextClass,
                    });
                  }}
                  className="studio-input flex-1 py-1.5 px-2.5 text-xs font-bold"
                >
                  {availableClasses.map((c) => (
                    <option key={c.className} value={c.className}>
                      Class {c.className} ({c.yearGroup})
                    </option>
                  ))}
                </PrismSelect>
              )}
            </div>
            {isScopedTeacher && (
              <p className="mt-1 text-xs font-bold text-strand-systems-deep dark:text-blue-300">
                Showing your assigned classes: {assignedClasses.join(', ')}
              </p>
            )}
          </div>

          <div className="md:col-span-4">
            <label htmlFor="vc-meeting-url" className="block font-bold text-slate-700 mb-1 whitespace-nowrap">
              Teams / Online Call Link (HTTPS)
            </label>
            <div className="relative">
              <Link2 className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                id="vc-meeting-url"
                type="url"
                placeholder="https://teams.microsoft.com/..."
                value={meetingUrlDraft}
                onChange={(e) => {
                  setMeetingUrlDraft(e.target.value);
                  setMeetingUrlError(null);
                }}
                onBlur={() => {
                  if (!session?.active) return;
                  if (meetingUrlDraft.trim() && !sanitiseMeetingUrl(meetingUrlDraft)) {
                    setMeetingUrlError('Online meeting link must start with https:// (e.g. Microsoft Teams link).');
                    return;
                  }
                  patchLiveSessionMeta({
                    meetingUrl: sanitiseMeetingUrl(meetingUrlDraft) || undefined,
                  });
                }}
                className="studio-input w-full pl-8 py-1.5 px-3 text-xs font-semibold"
              />
            </div>
            {meetingUrlError && (
              <p className="mt-1 text-xs font-bold text-strand-media-deep">{meetingUrlError}</p>
            )}
          </div>
        </div>

        {notice && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900">
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-4 w-4 text-emerald-700" />
              {notice}
            </span>
            <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notice">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* ====================================================================
          2-COLUMN LIVE TEACHING CONSOLE: PUSH ACTIVITIES & LIVE ASSESSMENTS
          ==================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (7 cols): PUSH ACTIVITIES/SIMULATORS + LIVE WHITEBOARD */}
        <div className="xl:col-span-7 space-y-6">
          {/* 1-Click Activity, Simulator & Visual Aid Pusher */}
          <section className="studio-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-extrabold text-ink-primary inline-flex items-center gap-2">
                  <Send className="h-4 w-4 text-strand-systems" />
                  Send Activity or 3D Lab to Students
                </h3>
                <p className="text-xs text-ink-secondary">
                  Send any lesson slides, guide, check-in, or 3D lab straight to every student’s screen.
                </p>
              </div>
              {session?.pushedActivity && (
                <button
                  type="button"
                  onClick={() =>
                    dataService.updateVirtualClassroom((curr) =>
                      curr ? { ...curr, pushedActivity: null, updatedAt: new Date().toISOString() } : null
                    )
                  }
                  className="text-xs font-bold text-strand-media-deep hover:underline"
                >
                  Stop Sharing
                </button>
              )}
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Choose Unit (24 Units)</label>
                <PrismSelect
                  value={effectiveUnit?.id ?? ''}
                  onChange={(e) => {
                    setSelectedUnitId(e.target.value);
                    setSelectedLessonId('');
                  }}
                  className="studio-input w-full py-1.5 px-3 text-xs font-semibold"
                >
                  {activeUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.yearGroup} · {u.title}
                    </option>
                  ))}
                </PrismSelect>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Lesson (L1–L6)</label>
                <PrismSelect
                  value={effectiveLesson?.id ?? ''}
                  onChange={(e) => setSelectedLessonId(e.target.value)}
                  className="studio-input w-full py-1.5 px-3 text-xs font-semibold"
                >
                  {unitLessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      L{l.lessonNumber}: {l.title}
                    </option>
                  ))}
                </PrismSelect>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Choose 3D Lab Topic</label>
                <PrismSelect
                  value={selectedVisualAidId}
                  onChange={(e) => setSelectedVisualAidId(e.target.value as VisualAidId)}
                  className="studio-input w-full py-1.5 px-3 text-xs font-semibold"
                >
                  {INTERACTIVE_VISUAL_AIDS.map((aid) => (
                    <option key={aid.id} value={aid.id}>
                      {aid.shortLabel} — {aid.strandTag}
                    </option>
                  ))}
                </PrismSelect>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Message for Students (Optional)</label>
                <input aria-label="Test the Crumble motor at 80% speed then tap Ready!"
                  type="text"
                  value={pushInstruction}
                  onChange={(e) => setPushInstruction(e.target.value)}
                  placeholder="e.g. Swap two parts in the 3D lab and test what happens!"
                  className="studio-input w-full py-1.5 px-3 text-xs font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handlePushActivity('simulator')}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-strand-systems px-3 py-2 text-xs font-extrabold text-white hover:bg-strand-systems-deep"
              >
                <Cpu className="h-3.5 w-3.5 shrink-0" />
                Send Lesson Lab
              </button>
              <button
                type="button"
                onClick={() => handlePushActivity('slides')}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/60 px-3 py-2 text-xs font-extrabold text-strand-systems-deep dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/70"
              >
                <Presentation className="h-3.5 w-3.5 shrink-0" />
                Send Slides
              </button>
              <button
                type="button"
                onClick={() => handlePushActivity('guide')}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-2 text-xs font-extrabold text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/70"
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                Send Guide
              </button>
              <button
                type="button"
                onClick={() => handlePushActivity('checkin')}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 px-3 py-2 text-xs font-extrabold text-amber-950 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/70"
              >
                <ClipboardCheck className="h-3.5 w-3.5 shrink-0" />
                Send Check-In
              </button>
              <button
                type="button"
                onClick={() => handlePushActivity('visual-aid')}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-strand-systems/40 dark:border-blue-600 bg-strand-systems-tint dark:bg-blue-950/60 px-3 py-2 text-xs font-extrabold text-strand-systems-deep dark:text-blue-200 hover:bg-strand-systems/15 dark:hover:bg-blue-900/70"
              >
                <Eye className="h-3.5 w-3.5 shrink-0" />
                Send 3D Lab
              </button>
              <button
                type="button"
                onClick={() => handlePushActivity('studio')}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-red-300 dark:border-rose-700 bg-strand-media-tint dark:bg-rose-950/60 px-3 py-2 text-xs font-extrabold text-strand-media-deep dark:text-rose-200 hover:bg-red-100 dark:hover:bg-rose-900/70"
              >
                <Palette className="h-3.5 w-3.5 shrink-0" />
                Send Studio
              </button>
            </div>

            {session?.pushedActivity && (
              <div className="rounded-xl border border-blue-200 dark:border-blue-700 bg-blue-50/70 dark:bg-blue-950/45 px-3.5 py-2.5 text-xs">
                <div className="font-mono text-xs font-extrabold uppercase text-strand-systems dark:text-blue-300">
                  Shared on Student Screens
                </div>
                <div className="mt-0.5 font-extrabold text-slate-900 dark:text-slate-100">{session.pushedActivity.title}</div>
                <p className="mt-0.5 text-slate-600 dark:text-slate-300">{session.pushedActivity.instruction}</p>
              </div>
            )}
          </section>

          {/* Live Teaching Whiteboard & Step Checklist */}
          <section className="studio-card p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-extrabold text-ink-primary inline-flex items-center gap-2">
                <Layers className="h-4 w-4 text-strand-programming" />
                Live Whiteboard Note &amp; Step Checklist
              </h3>
              <button
                type="button"
                onClick={handleBroadcastWhiteboard}
                className="studio-btn-primary text-xs px-3 py-1.5"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Broadcast Board
              </button>
            </div>

            <textarea
              rows={2}
              value={whiteboardDraft}
              onChange={(e) => setWhiteboardDraft(e.target.value)}
              placeholder="Write a live instruction, worked example, or learning reminder…"
              className="studio-input w-full py-2 px-3 text-xs font-medium"
            />

            <div className="space-y-1.5">
              {checklistDraft.map((step, idx) => (
                <div
                  key={`${step}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-canvas px-3 py-1.5 text-xs"
                >
                  <span className="font-semibold text-slate-800">
                    {idx + 1}. {step}
                  </span>
                  <button
                    type="button"
                    onClick={() => setChecklistDraft((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-slate-400 hover:text-strand-media"
                    aria-label="Remove whiteboard step"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}

              <div className="flex gap-2">
                <input aria-label="Add a live step to the board"
                  type="text"
                  value={newStepInput}
                  onChange={(e) => setNewStepInput(e.target.value)}
                  placeholder="Add a live step to the board…"
                  className="studio-input flex-1 py-1.5 px-3 text-xs"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newStepInput.trim()) {
                      e.preventDefault();
                      setChecklistDraft((prev) => [...prev, newStepInput.trim()]);
                      setNewStepInput('');
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newStepInput.trim()) return;
                    setChecklistDraft((prev) => [...prev, newStepInput.trim()]);
                    setNewStepInput('');
                  }}
                  className="studio-btn-secondary text-xs px-3 py-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Step
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200">
              <LiveInkWhiteboard
                strokes={session?.whiteboardInkStrokes ?? []}
                onChangeStrokes={(next) => dataService.updateVirtualWhiteboardInk(next)}
              />
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN (5 cols): LIVE QUICK ASSESSMENT POLL + PUPIL PULSE */}
        <div className="xl:col-span-5 space-y-6">
          {/* Push Live Assessment Question & Real-Time Bar Chart */}
          <section className="studio-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-extrabold text-ink-primary dark:text-slate-100 inline-flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-strand-data-deep dark:text-amber-300" />
                Share Live Class Question
              </h3>
              <button
                type="button"
                onClick={handlePullLessonQuestion}
                className="min-h-[36px] rounded-lg border border-blue-200 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/60 px-2.5 py-1 text-xs font-bold text-strand-systems-deep dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/70"
              >
                Use Lesson Question
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <input aria-label="Type your live question"
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Type your live question…"
                className="studio-input w-full py-1.5 px-3 text-xs font-bold"
              />
              <div className="space-y-1.5">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPollCorrectIdx(pollCorrectIdx === idx ? null : idx)}
                      title="Mark as correct answer (optional for graded check)"
                      className={`h-7 w-7 rounded-lg border font-mono text-xs font-extrabold shrink-0 ${
                        pollCorrectIdx === idx
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-300'
                      }`}
                    >
                      {String.fromCharCode(65 + idx)}
                    </button>
                    <input aria-label="Answer option"
                      type="text"
                      value={opt}
                      onChange={(e) =>
                        setPollOptions((prev) =>
                          prev.map((item, i) => (i === idx ? e.target.value : item))
                        )
                      }
                      className="studio-input flex-1 py-1 px-2.5 text-xs"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={handlePushLivePoll}
                  className="studio-btn-primary min-h-[44px] text-xs px-3.5 py-2 flex-1"
                >
                  <Send className="h-3.5 w-3.5" />
                  Share Live Question
                </button>
                {session?.livePoll && (
                  <button
                    type="button"
                    onClick={() =>
                      dataService.updateVirtualClassroom((curr) =>
                        curr ? { ...curr, livePoll: null, updatedAt: new Date().toISOString() } : null
                      )
                    }
                    className="studio-btn-secondary min-h-[44px] text-xs px-3 py-2"
                  >
                    Clear Question
                  </button>
                )}
              </div>
            </div>

            {/* Real-Time Response Tally */}
            {session?.livePoll && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-950/45 p-3.5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-amber-950 dark:text-amber-200">
                    Live Responses ({liveResponses.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      dataService.updateVirtualClassroom((curr) =>
                        curr?.livePoll
                          ? {
                              ...curr,
                              livePoll: { ...curr.livePoll, closed: !curr.livePoll.closed },
                              updatedAt: new Date().toISOString(),
                            }
                          : curr
                      )
                    }
                    className="rounded-md bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-600 px-2 py-0.5 text-xs font-extrabold text-amber-900 dark:text-amber-200"
                  >
                    {session.livePoll.closed ? 'Reopen Answers' : 'Lock Answers'}
                  </button>
                </div>
                <p className="font-bold text-slate-900 dark:text-slate-100">{session.livePoll.question}</p>
                <div className="space-y-1.5">
                  {session.livePoll.options.map((opt, idx) => {
                    const count = liveResponses.filter((r) => r.optionIndex === idx).length;
                    const pct =
                      liveResponses.length > 0
                        ? Math.round((count / liveResponses.length) * 100)
                        : 0;
                    const isCorrect = session.livePoll?.correctIndex === idx;
                    return (
                      <div key={`${opt}-${idx}`} className="space-y-0.5">
                        <div className="flex justify-between text-xs font-bold">
                          <span className={isCorrect ? 'text-emerald-800 dark:text-emerald-300' : 'text-slate-700 dark:text-slate-200'}>
                            {String.fromCharCode(65 + idx)}. {opt} {isCorrect ? '✓' : ''}
                          </span>
                          <span className="font-mono dark:text-slate-200">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              isCorrect ? 'bg-emerald-500' : 'bg-strand-systems'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Live Online Pupil Pulse Roster */}
          <section className="studio-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-extrabold text-ink-primary dark:text-slate-100 inline-flex items-center gap-2">
                <Users className="h-4 w-4 text-strand-programming dark:text-emerald-400" />
                Student Ready &amp; Help Status
              </h3>
              <div className="flex items-center gap-1.5 font-mono text-xs font-extrabold">
                <span className="rounded-md bg-emerald-100 dark:bg-emerald-950/75 px-2 py-0.5 text-emerald-800 dark:text-emerald-200">
                  ✓ {readyCount} Ready
                </span>
                <span className="rounded-md bg-strand-media-tint dark:bg-rose-950/75 px-2 py-0.5 text-strand-media-deep dark:text-rose-200">
                  ✋ {hintCount} Need Help
                </span>
              </div>
            </div>

            {pupilStatuses.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-canvas dark:bg-slate-900 p-4 text-xs text-slate-600 dark:text-slate-300">
                When students are signed in during a live class, their <strong>I’m Ready</strong> and <strong>Need Help</strong> buttons show up here right away.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {pupilStatuses.map((ps) => (
                  <div
                    key={ps.studentCode}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                      ps.status === 'needs-hint'
                        ? 'border-red-300 dark:border-rose-700 bg-strand-media-tint dark:bg-rose-950/55'
                        : ps.status === 'ready'
                          ? 'border-emerald-200 dark:border-emerald-700 bg-emerald-50/60 dark:bg-emerald-950/50'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                    }`}
                  >
                    <div>
                      <span className="font-bold text-slate-900 dark:text-slate-100">{ps.displayName}</span>
                      <span className="ml-1.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                        {ps.className}
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-extrabold ${
                        ps.status === 'needs-hint'
                          ? 'bg-strand-media text-white'
                          : ps.status === 'ready'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {ps.status === 'needs-hint' ? (
                        <>
                          <Hand className="h-3 w-3" /> Need Help
                        </>
                      ) : ps.status === 'ready' ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" /> Ready
                        </>
                      ) : (
                        'Working'
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Live House Plenary Race, 4-House Computing Cup, Cover 1-Click Pack & Absentee Catch-Up Queue */}
      <PlenaryRaceAndCoverPanel />

      {/* Interactive Hardware & Visual Aids Previewer (Teacher Can Present Live) */}
      <InteractiveVisualAidsDeck
        initialAidId={selectedVisualAidId}
        unit={effectiveUnit ?? undefined}
        lesson={effectiveLesson ?? undefined}
        teacherMode
        onSelectAidId={setSelectedVisualAidId}
      />
    </div>
  );
}
