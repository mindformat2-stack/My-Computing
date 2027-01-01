import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Hand,
  Keyboard,
  MessageSquarePlus,
  Search,
  Sparkles,
  Star,
  UserCheck,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Lesson, RagRating, SchoolEffortCode, Student, TermId, Unit } from '../../types/afl';
import { magicSoundFx } from '../../utils/magicSoundFx';
import {
  resolvePupilTermAchievement,
  resolvePupilTermEffort,
  SCHOOL_EFFORT_SCALE,
} from '../../utils/schoolGradingSystem';
import { toSafeResourceHref } from '../../utils/urlSafety';
import { getSendShortBadge, SEND_STRATEGY_CATALOG } from '../../utils/finalEightFeaturesEngine';
import { AchievementGradeBadge } from '../shared/SchoolGradingKeyTable';
import { VoiceNoteRecorder } from '../shared/VoiceNoteRecorder';

interface SpeedMarkingWorkbenchProps {
  selectedClass: string;
  activeUnit: Unit;
  activeLesson: Lesson;
  classPupils: Student[];
  onOpenStudentProfile?: (studentCode: string, focusLessonId?: string) => void;
  onMarkingActivity?: () => void;
}

type QueueFilter = 'all' | 'unmarked' | 'needs-help' | 'submitted';

const WWW_PRESETS = [
  'Clear logical thinking and accurate debugging steps.',
  'Great independent work using key Computing vocabulary.',
  'Well-structured project that meets every lesson objective.',
  'Strong resilience — spotted and fixed errors systematically.',
];

const EBI_PRESETS = [
  'Test each step one at a time and check your sequence carefully.',
  'Explain how your algorithm works using today’s key terms.',
  'Try the stretch challenge to extend your work to Greater Depth.',
  'Double-check your saved evidence before marking green.',
];

function getSummaryRag(ratings: Array<RagRating | undefined>): RagRating | 'unrated' {
  const present = ratings.filter((r): r is RagRating => Boolean(r));
  if (present.length === 0) return 'unrated';
  if (present.includes('red')) return 'red';
  if (present.includes('amber')) return 'amber';
  return 'green';
}

export function SpeedMarkingWorkbench({
  selectedClass,
  activeUnit,
  activeLesson,
  classPupils,
  onOpenStudentProfile,
  onMarkingActivity,
}: SpeedMarkingWorkbenchProps) {
  const db = useAfLDatabase();

  // Automatically record Recent Class context whenever SpeedMarking opens for a class & unit
  useEffect(() => {
    if (selectedClass && activeUnit?.id) {
      onMarkingActivity?.();
    }
  }, [selectedClass, activeUnit?.id]);
  const [filter, setFilter] = useState<QueueFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCode, setSelectedCode] = useState<string>('');
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [wwwDraft, setWwwDraft] = useState('');
  const [ebiDraft, setEbiDraft] = useState('');
  const [showcaseAnonymous, setShowcaseAnonymous] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  const lessonAssessmentsByStudent = useMemo(() => {
    const map = new Map<string, Map<string, RagRating>>();
    const helpSet = new Set<string>();
    for (const a of db.assessments) {
      if (a.lessonId !== activeLesson.id) continue;
      let studentMap = map.get(a.studentCode);
      if (!studentMap) {
        studentMap = new Map<string, RagRating>();
        map.set(a.studentCode, studentMap);
      }
      if (a.currentRating) {
        studentMap.set(a.objectiveId, a.currentRating);
      }
      if (a.needsHelp && !a.absent) {
        helpSet.add(a.studentCode);
      }
    }
    return { map, helpSet };
  }, [db.assessments, activeLesson.id]);

  const submissionsByStudent = useMemo(() => {
    const map = new Map<string, typeof db.settings.schedule.pupilSubmissions>();
    for (const sub of db.settings.schedule.pupilSubmissions ?? []) {
      if (sub.lessonId !== activeLesson.id) continue;
      const list = map.get(sub.studentCode) ?? [];
      list.push(sub);
      map.set(sub.studentCode, list);
    }
    return map;
  }, [db.settings.schedule.pupilSubmissions, activeLesson.id]);

  const quizByStudent = useMemo(() => {
    const map = new Map<string, number>();
    for (const score of db.gameScores) {
      if (score.lessonId !== activeLesson.id) continue;
      map.set(score.studentCode, score.bestScorePct);
    }
    return map;
  }, [db.gameScores, activeLesson.id]);

  const enrichedQueue = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return classPupils
      .map((student) => {
        const objMap = lessonAssessmentsByStudent.map.get(student.code);
        const ratings = activeLesson.objectives.map((o) => objMap?.get(o.id));
        const summaryRag = getSummaryRag(ratings);
        const needsHelp = lessonAssessmentsByStudent.helpSet.has(student.code);
        const subs = submissionsByStudent.get(student.code) ?? [];
        const unverifiedSubs = subs.filter((s) => !s.verifiedByTeacher).length;
        const quizPct = quizByStudent.get(student.code) ?? null;
        return {
          student,
          objMap,
          summaryRag,
          needsHelp,
          subs,
          unverifiedSubs,
          quizPct,
        };
      })
      .filter((row) => {
        if (q && !row.student.displayName.toLowerCase().includes(q) && !row.student.code.toLowerCase().includes(q)) {
          return false;
        }
        if (filter === 'unmarked') return row.summaryRag === 'unrated';
        if (filter === 'needs-help') {
          return row.needsHelp || row.summaryRag === 'red' || row.summaryRag === 'amber';
        }
        if (filter === 'submitted') return row.subs.length > 0;
        return true;
      });
  }, [
    classPupils,
    lessonAssessmentsByStudent,
    activeLesson.objectives,
    submissionsByStudent,
    quizByStudent,
    searchQuery,
    filter,
  ]);

  const totalMarkedCount = useMemo(() => {
    let marked = 0;
    for (const s of classPupils) {
      const objMap = lessonAssessmentsByStudent.map.get(s.code);
      if (objMap && objMap.size > 0) marked += 1;
    }
    return marked;
  }, [classPupils, lessonAssessmentsByStudent]);

  useEffect(() => {
    if (enrichedQueue.length === 0) {
      setSelectedCode('');
      return;
    }
    if (!enrichedQueue.some((r) => r.student.code === selectedCode)) {
      setSelectedCode(enrichedQueue[0].student.code);
    }
  }, [enrichedQueue, selectedCode]);

  const activeIndex = useMemo(
    () => enrichedQueue.findIndex((r) => r.student.code === selectedCode),
    [enrichedQueue, selectedCode]
  );

  const activeRow = activeIndex >= 0 ? enrichedQueue[activeIndex] : null;

  // Reset WWW/EBI drafts when switching pupils
  useEffect(() => {
    setWwwDraft('');
    setEbiDraft('');
  }, [selectedCode, activeLesson.id]);

  const moveSelection = useCallback(
    (delta: number) => {
      if (enrichedQueue.length === 0) return;
      const nextIdx = Math.min(
        enrichedQueue.length - 1,
        Math.max(0, (activeIndex < 0 ? 0 : activeIndex) + delta)
      );
      setSelectedCode(enrichedQueue[nextIdx].student.code);
    },
    [enrichedQueue, activeIndex]
  );

  const handleRateAllObjectives = useCallback(
    (rating: RagRating) => {
      if (!activeRow) return;
      for (const obj of activeLesson.objectives) {
        dataService.saveObjectiveRating({
          studentCode: activeRow.student.code,
          className: selectedClass,
          unitId: activeUnit.id,
          lessonId: activeLesson.id,
          objectiveId: obj.id,
          rating,
        });
      }
      magicSoundFx.playSaveSuccess();
      onMarkingActivity?.();
      const label = rating === 'green' ? 'Green' : rating === 'amber' ? 'Amber' : 'Red';
      showToast(`Marked ${activeRow.student.displayName} as ${label}`);
      if (autoAdvance && activeIndex < enrichedQueue.length - 1) {
        setSelectedCode(enrichedQueue[activeIndex + 1].student.code);
      }
    },
    [
      activeRow,
      activeLesson.objectives,
      activeLesson.id,
      activeUnit.id,
      selectedClass,
      autoAdvance,
      activeIndex,
      enrichedQueue,
      showToast,
      onMarkingActivity,
    ]
  );

  const handleRateSingleObjective = useCallback(
    (objectiveId: string, rating: RagRating) => {
      if (!activeRow) return;
      dataService.saveObjectiveRating({
        studentCode: activeRow.student.code,
        className: selectedClass,
        unitId: activeUnit.id,
        lessonId: activeLesson.id,
        objectiveId,
        rating,
      });
      magicSoundFx.playSaveSuccess();
      onMarkingActivity?.();
    },
    [activeRow, selectedClass, activeUnit.id, activeLesson.id, onMarkingActivity]
  );

  const handleVerifySubmission = useCallback(
    (submissionId: string, action: 'verify' | 'star') => {
      dataService.reviewPupilSubmission(submissionId, action);
      magicSoundFx.playSaveSuccess();
      onMarkingActivity?.();
      showToast(action === 'verify' ? 'Submission verified ✓' : 'Star awarded ★');
    },
    [showToast, onMarkingActivity]
  );

  const handleSaveFeedback = useCallback(() => {
    if (!activeRow) return;
    if (!wwwDraft.trim() && !ebiDraft.trim()) return;
    dataService.saveLessonFeedback({
      student: activeRow.student,
      unitId: activeUnit.id,
      lessonId: activeLesson.id,
      lessonTitle: activeLesson.title,
      www: wwwDraft,
      ebi: ebiDraft,
    });
    magicSoundFx.playSaveSuccess();
    onMarkingActivity?.();
    showToast(`Sent WWW/EBI feedback to ${activeRow.student.displayName}`);
    setWwwDraft('');
    setEbiDraft('');
  }, [activeRow, activeUnit.id, activeLesson.id, activeLesson.title, wwwDraft, ebiDraft, showToast, onMarkingActivity]);

  // Keyboard shortcuts for high-velocity classroom marking (J/K or Arrows, 1/2/3 RAG, V Verify)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        moveSelection(1);
      } else if (key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        moveSelection(-1);
      } else if (key === '1') {
        e.preventDefault();
        handleRateAllObjectives('red');
      } else if (key === '2') {
        e.preventDefault();
        handleRateAllObjectives('amber');
      } else if (key === '3') {
        e.preventDefault();
        handleRateAllObjectives('green');
      } else if (key === 'v' && activeRow) {
        const firstUnverified = activeRow.subs.find((s) => !s.verifiedByTeacher);
        if (firstUnverified) {
          e.preventDefault();
          handleVerifySubmission(firstUnverified.id, 'verify');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moveSelection, handleRateAllObjectives, handleVerifySubmission, activeRow]);

  const progressPct =
    classPupils.length > 0 ? Math.round((totalMarkedCount / classPupils.length) * 100) : 0;

  const recentFeedback = useMemo(() => {
    if (!activeRow) return [];
    return (db.settings.schedule.lessonFeedback ?? [])
      .filter((f) => f.studentCode === activeRow.student.code && f.lessonId === activeLesson.id)
      .slice(0, 2);
  }, [db.settings.schedule.lessonFeedback, activeRow, activeLesson.id]);

  return (
    <section
      aria-label="Split-Pane Speed-Marking Workbench"
      className="space-y-3"
    >
      {/* Top Progress & Keyboard Shortcut Ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-strand-systems text-white">
            <Zap className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-sm sm:text-base font-extrabold text-ink-primary">
                Speed-Marking Workbench — {selectedClass}
              </h2>
              <span className="rounded-lg border border-slate-200 bg-canvas px-2 py-0.5 font-mono text-xs font-bold text-strand-systems-deep tabular-nums">
                {totalMarkedCount} / {classPupils.length} marked ({progressPct}%)
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-48 sm:w-64 overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-strand-programming transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-canvas px-3 py-1.5 text-xs font-bold text-slate-700">
            <input
              type="checkbox"
              checked={autoAdvance}
              onChange={(e) => setAutoAdvance(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-strand-systems"
            />
            <span>Auto-next pupil</span>
          </label>

          <div
            className="hidden xl:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600"
            title="Keyboard shortcuts active when not typing in a text box"
          >
            <Keyboard className="h-3.5 w-3.5 text-strand-systems" />
            <span className="font-mono font-bold text-slate-800">J/K</span> Next/Prev ·
            <span className="font-mono font-bold text-strand-media-deep">1</span> Red ·
            <span className="font-mono font-bold text-strand-data-deep">2</span> Amber ·
            <span className="font-mono font-bold text-strand-programming-deep">3</span> Green ·
            <span className="font-mono font-bold text-strand-systems-deep">V</span> Verify
          </div>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-900"
        >
          {toast}
        </div>
      )}

      {/* Split-Pane Main Area */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* LEFT PANE: Class Marking Queue */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col">
          <div className="border-b border-slate-200 p-3 space-y-2.5 bg-canvas/70">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input aria-label="search input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search pupil name or code…"
                className="w-full rounded-xl border border-slate-300 bg-white pl-8 pr-3 py-2 text-xs font-medium text-ink-primary focus:border-strand-systems focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  { id: 'all' as const, label: 'All' },
                  { id: 'unmarked' as const, label: 'Unmarked' },
                  { id: 'needs-help' as const, label: 'Support' },
                  { id: 'submitted' as const, label: 'Evidence' },
                ] as const
              ).map((tab) => {
                const isActive = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`rounded-lg px-2 py-1.5 text-xs font-extrabold transition-colors ${
                      isActive
                        ? 'bg-strand-systems text-white'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-100">
            {enrichedQueue.length === 0 ? (
              <div className="p-6 text-center text-xs font-semibold text-slate-500">
                No pupils match this queue filter.
              </div>
            ) : (
              enrichedQueue.map((row) => {
                const selected = row.student.code === selectedCode;
                const ragMeta =
                  row.summaryRag === 'green'
                    ? { label: '✓ Green', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' }
                    : row.summaryRag === 'amber'
                      ? { label: '~ Amber', cls: 'bg-amber-50 text-amber-900 border-amber-200' }
                      : row.summaryRag === 'red'
                        ? { label: '? Red', cls: 'bg-strand-media-tint text-strand-media-deep border-red-200' }
                        : { label: '— New', cls: 'bg-slate-50 text-slate-600 border-slate-200' };

                return (
                  <button
                    key={row.student.code}
                    type="button"
                    onClick={() => setSelectedCode(row.student.code)}
                    className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors ${
                      selected
                        ? 'bg-strand-systems-tint ring-1 ring-inset ring-strand-systems/25'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display text-xs sm:text-sm font-extrabold text-ink-primary truncate">
                          {row.student.displayName}
                        </span>
                        {row.needsHelp && (
                          <Hand
                            className="h-3.5 w-3.5 shrink-0 text-strand-media"
                            aria-label="Silent hand raised"
                          />
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                        {row.quizPct !== null && <span>Quiz {row.quizPct}%</span>}
                        {row.subs.length > 0 && (
                          <span className="font-bold text-strand-systems">
                            {row.subs.length} {row.subs.length === 1 ? 'file' : 'files'}
                            {row.unverifiedSubs > 0 ? ` (${row.unverifiedSubs} new)` : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-lg border px-2 py-0.5 text-xs font-extrabold ${ragMeta.cls}`}
                    >
                      {ragMeta.label}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT PANE: Selected Pupil Marking Studio */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-5">
          {!activeRow ? (
            <div className="flex flex-col items-center justify-center py-16 text-center text-slate-500">
              <UserCheck className="h-8 w-8 text-slate-300 mb-2" />
              <p className="text-sm font-bold text-slate-700">Select a pupil from the queue to start speed-marking.</p>
            </div>
          ) : (
            <>
              {/* Pupil Header & Prev/Next Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-lg sm:text-xl font-black text-ink-primary">
                      {activeRow.student.displayName}
                    </h3>
                    <span className="rounded-lg border border-slate-200 bg-canvas px-2 py-0.5 font-mono text-xs font-bold text-slate-700">
                      {activeRow.student.className}
                    </span>
                    {activeRow.quizPct !== null && (
                      <span className="rounded-lg border border-blue-200 bg-strand-systems-tint px-2 py-0.5 font-mono text-xs font-bold text-strand-systems-deep tabular-nums">
                        Quiz Best: {activeRow.quizPct}%
                      </span>
                    )}
                    {activeRow.needsHelp && (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-strand-media-tint px-2 py-0.5 text-xs font-extrabold text-strand-media-deep">
                        <Hand className="h-3.5 w-3.5" />
                        Needs Help
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs font-semibold text-slate-500">
                    Lesson {activeLesson.lessonNumber}: {activeLesson.title} · Pupil{' '}
                    <span className="font-mono tabular-nums">
                      {activeIndex + 1} / {enrichedQueue.length}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {onOpenStudentProfile && (
                    <button
                      type="button"
                      onClick={() => onOpenStudentProfile(activeRow.student.code, activeLesson.id)}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Full Profile
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => moveSelection(-1)}
                    disabled={activeIndex <= 0}
                    aria-label="Previous pupil"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSelection(1)}
                    disabled={activeIndex >= enrichedQueue.length - 1}
                    aria-label="Next pupil"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Staff-Only SEND / EAL Classroom Adjustment Cue */}
              {db.settings.schedule.sendPassports?.[activeRow.student.code] && (() => {
                const pass = db.settings.schedule.sendPassports![activeRow.student.code];
                return (
                  <div className="rounded-xl border border-amber-300 bg-amber-50/85 px-3.5 py-2.5 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-extrabold text-amber-950">
                        Staff-Only Provision · {getSendShortBadge(pass.category)} ({pass.category})
                      </span>
                      <span className="font-semibold text-amber-900">
                        {pass.strategies
                          .map((k) => SEND_STRATEGY_CATALOG.find((c) => c.key === k)?.shortTag ?? k)
                          .join(' · ')}
                      </span>
                    </div>
                    {pass.keyAdjustmentNote && (
                      <p className="text-xs text-amber-950/90">{pass.keyAdjustmentNote}</p>
                    )}
                  </div>
                );
              })()}

              {/* 1-Click Whole-Lesson RAG Strip */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-500">
                    Quick Whole-Lesson Rating (Keys 1 · 2 · 3)
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleRateAllObjectives('red')}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-strand-media/40 bg-strand-media-tint px-3 py-2.5 text-sm font-extrabold text-strand-media-deep transition-colors hover:bg-strand-media hover:text-white"
                  >
                    <span className="font-mono text-xs opacity-75">[1]</span>
                    <span>? Red — Needs Support</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRateAllObjectives('amber')}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-strand-data/45 bg-strand-data-tint px-3 py-2.5 text-sm font-extrabold text-strand-data-deep transition-colors hover:bg-strand-data hover:text-slate-950"
                  >
                    <span className="font-mono text-xs opacity-75">[2]</span>
                    <span>~ Amber — Developing</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRateAllObjectives('green')}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-strand-programming/45 bg-strand-programming-tint px-3 py-2.5 text-sm font-extrabold text-strand-programming-deep transition-colors hover:bg-strand-programming hover:text-white"
                  >
                    <span className="font-mono text-xs opacity-75">[3]</span>
                    <span>✓ Green — Secure</span>
                  </button>
                </div>
              </div>

              {/* Quick Official Effort (1-5) & Live Achievement Badge */}
              {(() => {
                const unitTerm: TermId =
                  activeUnit.term === 'Term 1' ||
                  activeUnit.term === 'Term 2' ||
                  activeUnit.term === 'Term 3'
                    ? activeUnit.term
                    : db.settings.schedule.activeTerm;
                const ach = resolvePupilTermAchievement({
                  db,
                  studentCode: activeRow.student.code,
                  term: unitTerm,
                });
                const eff = resolvePupilTermEffort({
                  db,
                  studentCode: activeRow.student.code,
                  term: unitTerm,
                });
                return (
                  <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/30 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-ink-secondary">
                        {unitTerm} Grade:
                      </span>
                      <AchievementGradeBadge code={ach.code} />
                    </div>
                    <div
                      className="flex flex-wrap items-center gap-1"
                      role="group"
                      aria-label={`Effort grade for ${activeRow.student.displayName}`}
                    >
                      <span className="text-xs font-extrabold text-ink-secondary mr-1">
                        Effort:
                      </span>
                      {SCHOOL_EFFORT_SCALE.map((e) => {
                        const active = eff.code === e.code;
                        return (
                          <button
                            key={e.code}
                            type="button"
                            title={`${e.code} · ${e.label}`}
                            aria-pressed={active}
                            onClick={() => {
                              dataService.savePupilTermEffort(
                                activeRow.student.code,
                                unitTerm,
                                e.code as SchoolEffortCode
                              );
                              magicSoundFx.playSaveSuccess();
                              onMarkingActivity?.();
                              showToast(
                                `Effort ${e.code} (${e.label}) saved for ${activeRow.student.displayName}`
                              );
                            }}
                            className={`min-h-[34px] min-w-[34px] rounded-lg border px-2 text-xs font-extrabold transition-colors tabular-nums ${
                              active
                                ? e.code <= 2
                                  ? 'border-emerald-700 bg-emerald-700 text-white'
                                  : e.code === 3
                                    ? 'border-blue-700 bg-blue-700 text-white'
                                    : 'border-amber-700 bg-amber-600 text-white'
                                : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                            }`}
                          >
                            {e.code}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Per-Objective Granular Ratings */}
              <div className="space-y-2">
                <span className="text-xs font-extrabold text-slate-500">
                  Lesson Objectives Breakdown
                </span>
                <div className="space-y-2">
                  {activeLesson.objectives.map((obj, idx) => {
                    const current = activeRow.objMap?.get(obj.id);
                    return (
                      <div
                        key={obj.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-canvas/70 px-3.5 py-2.5"
                      >
                        <span className="text-xs sm:text-sm font-semibold text-ink-primary flex-1 min-w-[200px]">
                          <strong className="font-mono text-strand-systems mr-1.5">LO{idx + 1}.</strong>
                          {obj.text}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {(['red', 'amber', 'green'] as const).map((r) => {
                            const selected = current === r;
                            const styles =
                              r === 'red'
                                ? selected
                                  ? 'bg-strand-media text-white border-strand-media'
                                  : 'bg-white text-strand-media-deep border-red-200 hover:bg-strand-media-tint'
                                : r === 'amber'
                                  ? selected
                                    ? 'bg-strand-data text-slate-950 border-strand-data'
                                    : 'bg-white text-strand-data-deep border-amber-200 hover:bg-amber-50'
                                  : selected
                                    ? 'bg-strand-programming text-white border-strand-programming'
                                    : 'bg-white text-strand-programming-deep border-emerald-200 hover:bg-emerald-50';
                            return (
                              <button
                                key={r}
                                type="button"
                                onClick={() => handleRateSingleObjective(obj.id, r)}
                                className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-extrabold capitalize transition-colors ${styles}`}
                              >
                                {r === 'green' ? '✓ Green' : r === 'amber' ? '~ Amber' : '? Red'}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Submitted Pupil Evidence & Work Snapshots */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-500">
                    Submitted Work & Evidence ({activeRow.subs.length})
                  </span>
                </div>
                {activeRow.subs.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3.5 py-3 text-xs font-medium text-slate-500">
                    No digital evidence uploaded for this lesson yet. You can still record live lab observation RAG and WWW/EBI feedback below.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {activeRow.subs.map((sub) => {
                      const safeUrl = sub.fileDriveUrl ? toSafeResourceHref(sub.fileDriveUrl) : null;
                      return (
                        <div
                          key={sub.id}
                          className="rounded-xl border border-slate-200 bg-white p-3 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-extrabold text-ink-primary truncate">
                                {sub.fileName || sub.toolName || 'Lesson Evidence'}
                              </p>
                              <p className="text-xs text-slate-500">
                                {sub.toolName} · {new Date(sub.submittedAt).toLocaleDateString()}
                              </p>
                            </div>
                            {sub.verifiedByTeacher && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-extrabold text-emerald-800 border border-emerald-200">
                                <CheckCircle2 className="h-3 w-3" />
                                Verified
                              </span>
                            )}
                          </div>
                          {sub.snapshotDataUrl && (
                            <img
                              src={sub.snapshotDataUrl}
                              alt={sub.fileName || sub.toolName || 'Pupil evidence snapshot'}
                              loading="lazy"
                              decoding="async"
                              className="h-32 w-full rounded-lg border border-slate-200 object-cover bg-slate-50"
                            />
                          )}
                          {sub.reflection && (
                            <p className="text-xs text-slate-700 bg-canvas rounded-lg px-2.5 py-1.5">
                              “{sub.reflection}”
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            {!sub.verifiedByTeacher && (
                              <button
                                type="button"
                                onClick={() => handleVerifySubmission(sub.id, 'verify')}
                                className="inline-flex items-center gap-1 rounded-lg bg-strand-programming px-2.5 py-1.5 text-xs font-extrabold text-white hover:bg-strand-programming-deep"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Verify [V]
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleVerifySubmission(sub.id, 'star')}
                              disabled={Boolean(sub.teacherStarAwarded)}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-extrabold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                            >
                              <Star className="h-3.5 w-3.5" />
                              {sub.teacherStarAwarded ? 'Starred' : 'Award Star'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                dataService.publishToClassShowcase({
                                  submission: sub,
                                  studentCode: activeRow.student.code,
                                  studentFirstName: activeRow.student.firstName || activeRow.student.displayName.split(' ')[0] || 'Star Coder',
                                  anonymous: showcaseAnonymous,
                                  className: activeRow.student.className,
                                  yearGroup: activeRow.student.yearGroup,
                                  unitId: activeUnit.id,
                                  lessonId: activeLesson.id,
                                  title: sub.fileName || `${sub.toolName} Project`,
                                  toolName: sub.toolName,
                                  snapshotDataUrl: sub.snapshotDataUrl,
                                  reflection: wwwDraft.trim() || sub.reflection || 'Brilliant KS2 Computing work!',
                                  publishedBy: 'Teacher',
                                });
                                magicSoundFx.playSaveSuccess();
                                showToast(
                                  showcaseAnonymous
                                    ? 'Pinned anonymously to Class Star Showcase ★'
                                    : `Pinned ${activeRow.student.firstName || activeRow.student.displayName}'s work to Class Star Showcase ★`
                                );
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-blue-50 px-2.5 py-1.5 text-xs font-extrabold text-blue-900 hover:bg-blue-100"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Star Showcase
                            </button>
                            <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 cursor-pointer ml-1">
                              <input
                                type="checkbox"
                                checked={showcaseAnonymous}
                                onChange={(e) => setShowcaseAnonymous(e.target.checked)}
                                className="h-3.5 w-3.5 rounded accent-strand-systems"
                              />
                              Anon
                            </label>
                            {safeUrl && (
                              <a
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-extrabold text-strand-systems-deep hover:bg-blue-100"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                Open Link
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Instant WWW / EBI Feedback Panel */}
              <div className="rounded-xl border border-slate-200 bg-canvas/70 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-strand-systems-deep">
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    WWW / EBI Feedback Note
                  </span>
                  {recentFeedback.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-strand-programming-deep">
                      <Sparkles className="h-3 w-3" />
                      {recentFeedback.length} sent this lesson
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-extrabold text-strand-programming-deep">
                      What Went Well (WWW)
                    </label>
                    <textarea
                      rows={2}
                      value={wwwDraft}
                      onChange={(e) => setWwwDraft(e.target.value)}
                      placeholder="Celebrate a specific Computing skill…"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-ink-primary focus:border-strand-programming focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-1">
                      {WWW_PRESETS.slice(0, 2).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setWwwDraft(preset)}
                          className="rounded-lg border border-emerald-200 bg-white px-2 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 text-left"
                        >
                          + {preset.slice(0, 36)}…
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-extrabold text-strand-systems-deep">
                      Even Better If (EBI)
                    </label>
                    <textarea
                      rows={2}
                      value={ebiDraft}
                      onChange={(e) => setEbiDraft(e.target.value)}
                      placeholder="Write one clear next step for the pupil…"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-ink-primary focus:border-strand-systems focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-1">
                      {EBI_PRESETS.slice(0, 2).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setEbiDraft(preset)}
                          className="rounded-lg border border-blue-200 bg-white px-2 py-1 text-xs font-semibold text-strand-systems-deep hover:bg-blue-50 text-left"
                        >
                          + {preset.slice(0, 36)}…
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleSaveFeedback}
                    disabled={!wwwDraft.trim() && !ebiDraft.trim()}
                    className="rounded-xl bg-strand-systems px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-strand-systems-deep disabled:opacity-40"
                  >
                    Send Feedback to {activeRow.student.displayName.split(' ')[0]}
                  </button>
                </div>
              </div>

              {/* 15-Second Spoken Voice Praise & Pupil Audio Reflection Playback */}
              <VoiceNoteRecorder
                studentCode={activeRow.student.code}
                className={activeRow.student.className}
                lessonId={activeLesson.id}
                authorRole="teacher"
                authorName={db.settings.teacherProfile?.displayName || 'Teacher'}
                heading={`15-Second Voice Feedback for ${activeRow.student.displayName.split(' ')[0]}`}
              />
            </>
          )}
        </div>
      </div>
    </section>
  );
}
