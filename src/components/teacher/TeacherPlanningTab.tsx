import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Edit3,
  Gamepad2,
  GraduationCap,
  Layers,
  Lock,
  PlayCircle,
  Presentation,
  Radio,
  RotateCcw,
  Save,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  formatShortQatarDate,
  getEffectiveReferenceDate,
  getEffectiveTermContext,
  getScheduleKey,
  resolveTermSchedule,
} from '../../data/academicCalendar';
import { isScratchUnit } from '../../data/scratchVisualLibrary';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  AidCategory,
  Lesson,
  TermId,
  Unit,
  YearGroup,
} from '../../types/afl';
import {
  isBugQuestion,
  isMatchPair,
  isQuizQuestion,
  isSequenceQuestion,
} from '../../utils/aflHelpers';
import { sortUnitsForTerm } from '../../utils/classroomGovernance';
import { generateShortTermPlan } from '../../utils/shortTermPlanGenerator';
import { HomeLearningPackView } from '../pupil/HomeLearningPackView';
import { TeacherToolBoardCard } from '../shared/ComputingToolStudio';
import { LessonPresentationDeck } from '../shared/LessonPresentationDeck';
import { LessonVisualConceptBoard } from '../shared/LessonVisualConceptBoard';
import { TeacherScratchBoardStrip } from '../shared/ScratchVisualStudio';
import { LessonPlanAndExitTicketView } from './LessonPlanAndExitTicketView';
import {
  type ResourceQuickActionType,
  ShortTermPlanningSheet,
} from './ShortTermPlanningSheet';
import { PrismSelect } from '../shared/PrismSelect';

export type PlanningSubView = 'stp' | 'activities' | 'slides' | 'tickets';

export interface PlanningJumpTarget {
  yearGroup: YearGroup;
  term: TermId;
  lessonId: string;
  subView?: PlanningSubView;
  nonce: number;
}

interface TeacherPlanningTabProps {
  jumpTarget?: PlanningJumpTarget | null;
  onOpenResourcesLibrary?: (filter?: { yearGroup?: YearGroup; term?: TermId; query?: string }) => void;
}

const YEAR_GROUPS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];
const TERMS: Array<{ id: TermId; shortLabel: string; unitsLabel: string }> = [
  { id: 'Term 1', shortLabel: 'Term 1', unitsLabel: 'Units 1–2 (Aug–Dec)' },
  { id: 'Term 2', shortLabel: 'Term 2', unitsLabel: 'Units 3–4 (Jan–Mar)' },
  { id: 'Term 3', shortLabel: 'Term 3', unitsLabel: 'Units 5–6 (Apr–Jun)' },
];

const CALENDAR_PRESETS: Array<{ label: string; iso: string }> = [
  { label: 'T1 Wk 1 (30 Aug)', iso: '2026-08-30' },
  { label: 'T2 Wk 1 (4 Jan)', iso: '2027-01-04' },
  { label: 'T2 Wk 6 (7 Feb)', iso: '2027-02-07' },
  { label: 'T2 Wk 10 (14 Mar)', iso: '2027-03-14' },
  { label: 'T3 Wk 1 (4 Apr)', iso: '2027-04-04' },
  { label: 'T3 Wk 8 (30 May)', iso: '2027-05-30' },
];

const AID_CATEGORY_META: Record<
  AidCategory,
  { badge: string; accent: string; defaultNote: string }
> = {
  'starter-scaffold': {
    badge: 'Guided Support',
    accent: 'border-amber-300 bg-amber-50 text-amber-900',
    defaultNote: 'Use this step-by-step guided support sheet before retrying your check-in.',
  },
  'visual-walkthrough': {
    badge: 'Visual Walkthrough',
    accent: 'border-sky-300 bg-sky-50 text-sky-900',
    defaultNote: 'Follow this visual walkthrough to spot the key pattern in today’s task.',
  },
  'stretch-challenge': {
    badge: 'Greater Depth',
    accent: 'border-indigo-300 bg-indigo-50 text-indigo-900',
    defaultNote: 'You are secure on today’s WALT — try this Greater Depth extension challenge!',
  },
  'parent-home-guide': {
    badge: 'Home & Family Guide',
    accent: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    defaultNote: 'Home revision guide — 5 minutes of practice together.',
  },
};

export function TeacherPlanningTab({
  jumpTarget,
  onOpenResourcesLibrary,
}: TeacherPlanningTabProps) {
  const db = useAfLDatabase();
  const schedule = db.settings.schedule;

  // Start on the active calendar/teacher term while giving full unrestricted access to ALL 3 terms & ALL 4 years
  const [selectedYear, setSelectedYear] = useState<YearGroup>('Year 3');
  const [selectedTerm, setSelectedTerm] = useState<TermId>(
    () => getEffectiveTermContext(schedule).currentTerm
  );
  const [selectedLessonId, setSelectedLessonId] = useState<string>('');
  const [subView, setSubView] = useState<PlanningSubView>('stp');
  const [showStudyCardInTickets, setShowStudyCardInTickets] = useState(false);

  // Activity & Lesson Quick Editor state
  const [editTitle, setEditTitle] = useState('');
  const [editObjective, setEditObjective] = useState('');
  const [editObjectivesList, setEditObjectivesList] = useState<string[]>([]);
  const [editQuickTip, setEditQuickTip] = useState('');
  const [editExceedingPrompt, setEditExceedingPrompt] = useState('');
  const [editExceedingExplanation, setEditExceedingExplanation] = useState('');
  const [lessonSavedNotice, setLessonSavedNotice] = useState<string | null>(null);

  // Class activation & aid push state
  const [selectedClassName, setSelectedClassName] = useState<string>('');
  const [selectedPupilCode, setSelectedPupilCode] = useState<string>('');
  const [aidNoteDraft, setAidNoteDraft] = useState<string>('');
  const [actionToast, setActionToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setActionToast(msg);
    window.setTimeout(() => setActionToast(null), 3000);
  };

  // Apply external jumpTarget (e.g. from Resources Library)
  useEffect(() => {
    if (!jumpTarget) return;
    setSelectedYear(jumpTarget.yearGroup);
    setSelectedTerm(jumpTarget.term);
    setSelectedLessonId(jumpTarget.lessonId);
    if (jumpTarget.subView) setSubView(jumpTarget.subView);
  }, [jumpTarget]);

  const termUnits = useMemo(
    () => sortUnitsForTerm(db.units, selectedYear, selectedTerm),
    [db.units, selectedYear, selectedTerm]
  );

  const slots = useMemo(
    () =>
      resolveTermSchedule({
        yearGroup: selectedYear,
        term: selectedTerm,
        lessons: db.lessons,
        unitIdsForTerm: termUnits.map((u) => u.id),
        schedule,
      }),
    [selectedYear, selectedTerm, db.lessons, termUnits, schedule]
  );

  const teachingSlots = useMemo(
    () => slots.filter((s) => !s.week.isHoliday && s.lesson !== null),
    [slots]
  );

  const orderedLessonIds = useMemo(
    () => teachingSlots.map((s) => s.lesson!.id),
    [teachingSlots]
  );

  // Keep selectedLessonId valid when switching Year or Term
  useEffect(() => {
    if (teachingSlots.length === 0) return;
    const stillValid = teachingSlots.some((s) => s.lesson?.id === selectedLessonId);
    if (!stillValid) {
      setSelectedLessonId(teachingSlots[0].lesson!.id);
    }
  }, [teachingSlots, selectedLessonId]);

  const selectedSlot = useMemo(
    () =>
      teachingSlots.find((s) => s.lesson?.id === selectedLessonId) ??
      teachingSlots[0] ??
      null,
    [teachingSlots, selectedLessonId]
  );

  const selectedLesson: Lesson | null = selectedSlot?.lesson ?? null;
  const selectedUnit: Unit | null = useMemo(() => {
    if (!selectedLesson) return null;
    return db.units.find((u) => u.id === selectedLesson.unitId) ?? null;
  }, [db.units, selectedLesson]);

  // Precompute all 12 Short Term Plans for the selected Year + Term (for 1-click Full Term Print Pack!)
  const allTermShortTermPlans = useMemo(() => {
    return teachingSlots
      .map((slot) => {
        if (!slot.lesson) return null;
        const unit = db.units.find((u) => u.id === slot.lesson!.unitId);
        if (!unit) return null;
        return generateShortTermPlan({
          lesson: slot.lesson,
          unit,
          week: slot.week,
          override: schedule.shortTermPlans?.[slot.lesson.id] ?? null,
          db,
        });
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);
  }, [teachingSlots, db, schedule.shortTermPlans]);

  // Classes & students in the selected Year Group
  const yearClasses = useMemo(
    () =>
      db.classStates
        .filter((c) => c.yearGroup === selectedYear)
        .sort((a, b) => a.className.localeCompare(b.className)),
    [db.classStates, selectedYear]
  );

  useEffect(() => {
    if (yearClasses.length === 0) {
      setSelectedClassName('');
      return;
    }
    if (!yearClasses.some((c) => c.className === selectedClassName)) {
      setSelectedClassName(yearClasses[0].className);
    }
  }, [yearClasses, selectedClassName]);

  const classStudents = useMemo(
    () =>
      db.students
        .filter((s) => s.active && s.className === selectedClassName)
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [db.students, selectedClassName]
  );

  useEffect(() => {
    if (selectedPupilCode && !classStudents.some((s) => s.code === selectedPupilCode)) {
      setSelectedPupilCode('');
    }
  }, [classStudents, selectedPupilCode]);

  // Sync quick-edit draft whenever selectedLesson changes
  useEffect(() => {
    if (!selectedLesson) return;
    setEditTitle(selectedLesson.title);
    setEditObjective(selectedLesson.learningObjective);
    setEditObjectivesList(selectedLesson.objectives.map((o) => o.text));
    setEditQuickTip(selectedLesson.quickTip);
    setEditExceedingPrompt(selectedLesson.exceedingChallenge.prompt);
    setEditExceedingExplanation(selectedLesson.exceedingChallenge.explanation);
  }, [selectedLesson]);

  const refDate = getEffectiveReferenceDate(schedule);
  const scheduleKey = getScheduleKey(selectedYear, selectedTerm);
  const manualWeekCap = schedule.manualUnlockedWeekByTerm[scheduleKey] ?? 1;

  // Reorder handlers
  const handleMoveWeek = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= orderedLessonIds.length) return;
    const next = [...orderedLessonIds];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    dataService.reorderTermLessons(selectedYear, selectedTerm, next);
    showToast(`Moved lesson to Week ${target + 1}.`);
  };

  const handleJumpWeekIndex = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex || toIndex < 0 || toIndex >= orderedLessonIds.length) return;
    const next = [...orderedLessonIds];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    dataService.reorderTermLessons(selectedYear, selectedTerm, next);
    showToast(`Reassigned lesson to Week ${toIndex + 1}.`);
  };

  const handleCycleWeekOverride = (weekId: string, currentOverride: 'unlocked' | 'locked' | null) => {
    const nextOverride =
      currentOverride === null
        ? 'unlocked'
        : currentOverride === 'unlocked'
          ? 'locked'
          : null;
    dataService.setWeekOverride(selectedYear, weekId, nextOverride);
    showToast(
      nextOverride === 'unlocked'
        ? 'Week manually UNLOCKED for pupils.'
        : nextOverride === 'locked'
          ? 'Week manually LOCKED for pupils.'
          : 'Week returned to automatic schedule.'
    );
  };

  const handleActivateForClass = (className: string) => {
    if (!selectedLesson || !selectedUnit) return;
    dataService.setClassActiveLesson(className, selectedUnit.id, selectedLesson.id);
    showToast(`Class ${className} is now live on "${selectedLesson.title}".`);
  };

  const handleActivateForAllYearClasses = () => {
    if (!selectedLesson || !selectedUnit) return;
    yearClasses.forEach((c) => {
      dataService.setClassActiveLesson(c.className, selectedUnit.id, selectedLesson.id);
    });
    showToast(`All ${yearClasses.length} ${selectedYear} classes are now live on "${selectedLesson.title}".`);
  };

  const handleSaveLessonEdits = () => {
    if (!selectedLesson) return;
    const updatedLesson: Lesson = {
      ...selectedLesson,
      title: editTitle.trim() || selectedLesson.title,
      learningObjective: editObjective.trim() || selectedLesson.learningObjective,
      objectives: selectedLesson.objectives.map((obj, idx) => ({
        ...obj,
        text: (editObjectivesList[idx] ?? obj.text).trim() || obj.text,
      })),
      quickTip: editQuickTip.trim() || selectedLesson.quickTip,
      exceedingChallenge: {
        ...selectedLesson.exceedingChallenge,
        prompt: editExceedingPrompt.trim() || selectedLesson.exceedingChallenge.prompt,
        explanation:
          editExceedingExplanation.trim() || selectedLesson.exceedingChallenge.explanation,
      },
    };
    dataService.saveLesson(updatedLesson);
    setLessonSavedNotice('Lesson activities & objectives updated and synced.');
    window.setTimeout(() => setLessonSavedNotice(null), 2600);
  };

  const handlePushAid = (
    aidId: string,
    aidTitle: string,
    category: AidCategory,
    mode: 'class' | 'struggling' | 'pupil'
  ) => {
    if (!selectedLesson || !selectedClassName) return;
    const note = aidNoteDraft.trim() || AID_CATEGORY_META[category].defaultNote;

    if (mode === 'class') {
      dataService.assignTeachingAid({
        lessonId: selectedLesson.id,
        aidId,
        aidTitle,
        category,
        targetType: 'class',
        targetId: selectedClassName,
        className: selectedClassName,
        teacherNote: note,
      });
      showToast(`Sent "${aidTitle}" to all of Class ${selectedClassName}.`);
      return;
    }

    if (mode === 'pupil') {
      if (!selectedPupilCode) {
        showToast('Select a pupil first to send an individual help pack.');
        return;
      }
      dataService.assignTeachingAid({
        lessonId: selectedLesson.id,
        aidId,
        aidTitle,
        category,
        targetType: 'pupil',
        targetId: selectedPupilCode,
        className: selectedClassName,
        teacherNote: note,
      });
      const st = classStudents.find((s) => s.code === selectedPupilCode);
      showToast(`Sent "${aidTitle}" to ${st?.displayName ?? selectedPupilCode}.`);
      return;
    }

    // Struggling (Red / Amber) pupils in selected class
    const strugglingCodes = new Set<string>();
    db.assessments
      .filter(
        (a) =>
          a.className === selectedClassName &&
          a.lessonId === selectedLesson.id &&
          !a.absent &&
          (a.currentRating === 'red' || a.currentRating === 'amber' || a.needsHelp)
      )
      .forEach((a) => strugglingCodes.add(a.studentCode));

    if (strugglingCodes.size === 0) {
      showToast(`No Red/Amber pupils logged in ${selectedClassName} for this lesson yet.`);
      return;
    }
    strugglingCodes.forEach((code) => {
      dataService.assignTeachingAid({
        lessonId: selectedLesson.id,
        aidId,
        aidTitle,
        category,
        targetType: 'pupil',
        targetId: code,
        className: selectedClassName,
        teacherNote: note,
      });
    });
    showToast(`Sent "${aidTitle}" to ${strugglingCodes.size} Red/Amber pupils in ${selectedClassName}.`);
  };

  const activeAssignedAidsForLesson = useMemo(() => {
    if (!selectedLesson) return [];
    return db.assignedAids.filter((a) => a.lessonId === selectedLesson.id);
  }, [db.assignedAids, selectedLesson]);

  const handleLaunchResourceFromPlan = (actionType: ResourceQuickActionType) => {
    if (actionType === 'slides' || actionType === 'visual-board' || actionType === 'scratch-atlas' || actionType === 'tool-atlas') {
      setSubView('slides');
    } else if (actionType === 'exit-tickets') {
      setShowStudyCardInTickets(false);
      setSubView('tickets');
    } else if (actionType === 'study-card') {
      setShowStudyCardInTickets(true);
      setSubView('tickets');
    } else if (actionType === 'help-packs' || actionType === 'activity') {
      setSubView('activities');
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Executive Header: Year + All Terms + Teaching Weeks Release Mode */}
      <section className="studio-card overflow-hidden p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-800 break-words">
              Teacher Planning &amp; Teaching Weeks Control · Full Year Overview
            </p>
            <h1 className="mt-0.5 font-display text-xl sm:text-2xl font-extrabold text-slate-900 break-words">
              NIS West Bay Short Term Planning ({selectedYear} · {selectedTerm})
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Full teacher control across all 3 terms, 4 year groups, 36 teaching weeks, and 144 lessons. Every week’s generated resources are mapped straight into the official school template.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenResourcesLibrary && (
              <button
                type="button"
                onClick={() =>
                  onOpenResourcesLibrary({ yearGroup: selectedYear, term: selectedTerm })
                }
                className="studio-btn-secondary text-xs px-3.5 py-2"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Open Resources Library
              </button>
            )}
          </div>
        </div>

        {/* Year Group + Term Selector Row */}
        <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-3 items-center pt-1 border-t border-slate-200">
          {/* Year Groups */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-500 mr-1">Year:</span>
            {YEAR_GROUPS.map((yg) => (
              <button
                key={yg}
                type="button"
                onClick={() => setSelectedYear(yg)}
                className={`rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition-colors ${
                  selectedYear === yg
                    ? 'border-indigo-950 bg-indigo-800 text-white'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-indigo-400 hover:bg-indigo-50'
                }`}
              >
                {yg}
              </button>
            ))}
          </div>

          {/* All 3 Terms (Full Teacher Visibility) */}
          <div className="flex flex-wrap items-center gap-1.5 lg:justify-end">
            <span className="text-xs font-bold text-slate-500 mr-1">Term:</span>
            {TERMS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTerm(t.id)}
                className={`rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition-colors ${
                  selectedTerm === t.id
                    ? 'border-indigo-950 bg-indigo-800 text-white'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-indigo-400 hover:bg-indigo-50'
                }`}
              >
                <span>{t.shortLabel}</span>
                <span className="ml-1.5 font-normal opacity-80 hidden sm:inline">
                  {t.unitsLabel}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Pupil Week Release Control Bar (Calendar Auto vs Manual Cap) */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 whitespace-nowrap shrink-0">
              <CalendarDays className="h-4 w-4 text-indigo-800 shrink-0" />
              Pupil Release Control
            </span>
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-300 bg-white p-1 w-full sm:w-auto sm:min-w-[280px]">
              <button
                type="button"
                onClick={() => dataService.updateScheduleSettings({ unlockMode: 'calendar-auto' })}
                className={`h-8 w-full rounded-md px-2.5 text-xs font-bold transition-colors whitespace-nowrap truncate ${
                  schedule.unlockMode === 'calendar-auto'
                    ? 'bg-indigo-800 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Auto Calendar
              </button>
              <button
                type="button"
                onClick={() =>
                  dataService.updateScheduleSettings({
                    unlockMode: 'manual',
                    activeTerm: selectedTerm,
                  })
                }
                className={`h-8 w-full rounded-md px-2.5 text-xs font-bold transition-colors whitespace-nowrap truncate ${
                  schedule.unlockMode === 'manual'
                    ? 'bg-indigo-800 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Manual Control
              </button>
            </div>
          </div>

          {schedule.unlockMode === 'calendar-auto' ? (
            <div className="space-y-2.5 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium whitespace-nowrap">
                  <Clock className="h-3.5 w-3.5 text-indigo-700 shrink-0" />
                  <span>
                    Active Date: <strong>{formatShortQatarDate(refDate.isoDate)}</strong>
                    {refDate.isSimulated ? ' (Preview)' : ` (${refDate.localTimeLabel})`}
                  </span>
                </span>
                <div className={`grid gap-2 w-full sm:w-auto ${schedule.simulatedDate ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  <input
                    type="date"
                    value={schedule.simulatedDate ?? refDate.isoDate}
                    onChange={(e) =>
                      dataService.updateScheduleSettings({
                        simulatedDate: e.target.value || null,
                      })
                    }
                    aria-label="Simulate calendar date"
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800"
                  />
                  {schedule.simulatedDate && (
                    <button
                      type="button"
                      onClick={() => dataService.updateScheduleSettings({ simulatedDate: null })}
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                    >
                      Use Live Clock
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 w-full">
                {CALENDAR_PRESETS.map((preset) => (
                  <button
                    key={preset.iso}
                    type="button"
                    onClick={() =>
                      dataService.updateScheduleSettings({ simulatedDate: preset.iso })
                    }
                    className={`h-8 w-full rounded-lg border px-2 text-[11px] font-semibold transition-colors whitespace-nowrap truncate ${
                      schedule.simulatedDate === preset.iso
                        ? 'border-indigo-800 bg-indigo-800 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-indigo-50'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs items-center">
              <label className="flex items-center justify-between sm:justify-start gap-2 font-semibold text-slate-800">
                <span className="whitespace-nowrap">Pupils’ Active Term:</span>
                <PrismSelect
                  value={schedule.activeTerm}
                  onChange={(e) =>
                    dataService.updateScheduleSettings({ activeTerm: e.target.value as TermId })
                  }
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-900"
                >
                  <option value="Term 1">Term 1</option>
                  <option value="Term 2">Term 2</option>
                  <option value="Term 3">Term 3</option>
                </PrismSelect>
              </label>
              <label className="flex items-center justify-between sm:justify-end gap-2 font-semibold text-slate-800">
                <span className="whitespace-nowrap">
                  Unlocked: <strong className="text-indigo-800 tabular-nums">Wk {manualWeekCap}</strong> / 12
                </span>
                <input
                  type="range"
                  min={1}
                  max={12}
                  value={manualWeekCap}
                  onChange={(e) =>
                    dataService.setManualUnlockedWeek(
                      selectedYear,
                      selectedTerm,
                      Number(e.target.value)
                    )
                  }
                  className="w-28 accent-indigo-800"
                />
              </label>
            </div>
          )}
        </div>
      </section>

      {actionToast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>{actionToast}</span>
        </div>
      )}

      {/* Main Split Workspace: Left 12-Week Control Column + Right Official Short Term Plan & Activity Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-[330px_1fr] gap-5 items-start">
        {/* LEFT COLUMN: 12-Week Interactive Schedule & Lesson Order Controls */}
        <aside className="studio-card p-4 space-y-3 xl:sticky xl:top-24">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div className="min-w-0">
              <h2 className="font-display text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-indigo-800 shrink-0" />
                <span className="truncate">
                  {selectedYear} · {selectedTerm} Weeks
                </span>
              </h2>
              <p className="text-[11px] text-slate-500">
                Click a week to plan · Reorder or lock/unlock anytime
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                dataService.resetTermLessonOrder(selectedYear, selectedTerm);
                showToast(`Restored default lesson order for ${selectedYear} ${selectedTerm}.`);
              }}
              className="h-8 shrink-0 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
              title="Reset week order to curriculum default"
            >
              <RotateCcw className="h-3 w-3 shrink-0" />
              <span>Reset</span>
            </button>
          </div>

          <div className="space-y-2 max-h-[72vh] overflow-y-auto pr-1">
            {slots.map((slot) => {
              if (slot.week.isHoliday) {
                return (
                  <div
                    key={slot.week.id}
                    className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900"
                  >
                    <div className="font-bold">{slot.week.label}</div>
                    <div className="text-amber-800">{slot.week.dateRangeLabel}</div>
                  </div>
                );
              }

              const lesson = slot.lesson;
              if (!lesson) return null;
              const unit = db.units.find((u) => u.id === lesson.unitId);
              const teachingIdx = teachingSlots.findIndex((t) => t.lesson?.id === lesson.id);
              const isSelected = selectedLesson?.id === lesson.id;
              const isEdited = Boolean(schedule.shortTermPlans?.[lesson.id]);
              const isLiveForAnyClass = yearClasses.some((c) => c.activeLessonId === lesson.id);

              return (
                <div
                  key={slot.week.id}
                  className={`rounded-xl border-2 p-2.5 transition-all ${
                    isSelected
                      ? 'border-indigo-800 bg-indigo-50/80 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-indigo-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedLessonId(lesson.id)}
                    className="w-full text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-indigo-900">
                        {slot.week.label} · {slot.week.dateRangeLabel}
                      </span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          slot.status === 'current'
                            ? 'bg-emerald-100 text-emerald-900'
                            : slot.status === 'unlocked'
                              ? 'bg-sky-100 text-sky-900'
                              : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {slot.status === 'current'
                          ? 'Current'
                          : slot.status === 'unlocked'
                            ? 'Unlocked'
                            : 'Locked'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-bold text-slate-900 leading-snug">
                      Lesson {lesson.lessonNumber}: {lesson.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                      {unit?.title?.startsWith('Unit ')
                        ? unit.title
                        : `Unit ${unit?.unitNumber ?? ''}: ${unit?.title ?? ''}`}
                      {isEdited ? ' · Edited' : ''}
                      {isLiveForAnyClass ? ' · Live' : ''}
                    </p>
                  </button>

                  {/* Week Order & Lock Controls */}
                  <div className="mt-2 flex items-center justify-between gap-1 border-t border-slate-200/80 pt-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={teachingIdx <= 0}
                        onClick={() => handleMoveWeek(teachingIdx, -1)}
                        title="Move earlier by 1 week"
                        className="rounded-md border border-slate-300 bg-white p-1 text-slate-700 hover:bg-slate-100 disabled:opacity-35"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={teachingIdx >= teachingSlots.length - 1}
                        onClick={() => handleMoveWeek(teachingIdx, 1)}
                        title="Move later by 1 week"
                        className="rounded-md border border-slate-300 bg-white p-1 text-slate-700 hover:bg-slate-100 disabled:opacity-35"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <PrismSelect
                        aria-label={`Jump ${lesson.title} to week`}
                        value={teachingIdx}
                        onChange={(e) => handleJumpWeekIndex(teachingIdx, Number(e.target.value))}
                        className="rounded-md border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-700"
                      >
                        {teachingSlots.map((ts, i) => (
                          <option key={ts.week.id} value={i}>
                            Wk {i + 1}
                          </option>
                        ))}
                      </PrismSelect>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCycleWeekOverride(slot.week.id, slot.overrideApplied)}
                      title="Click to cycle pupil unlock override (Auto -> Unlock -> Lock)"
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold transition-colors ${
                        slot.overrideApplied === 'unlocked'
                          ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                          : slot.overrideApplied === 'locked'
                            ? 'border-rose-400 bg-rose-50 text-rose-900'
                            : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {slot.overrideApplied === 'locked' ? (
                        <Lock className="h-3 w-3" />
                      ) : (
                        <Unlock className="h-3 w-3" />
                      )}
                      <span>
                        {slot.overrideApplied === 'unlocked'
                          ? 'Force Open'
                          : slot.overrideApplied === 'locked'
                            ? 'Force Lock'
                            : 'Auto'}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* RIGHT WORKSPACE: Selected Week Control + Short Term Plan + Activities + Slides + Exit Tickets */}
        <div className="space-y-4 min-w-0">
          {selectedLesson && selectedUnit && selectedSlot ? (
            <>
              {/* Live Class Control & Sub-View Navigation Strip */}
              <div className="studio-card p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-bold text-indigo-800">
                        {selectedYear} · {selectedTerm} · {selectedSlot.week.label}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedSlot.week.dateRangeLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {selectedUnit.title.startsWith('Unit ')
                          ? selectedUnit.title
                          : `Unit ${selectedUnit.unitNumber}: ${selectedUnit.title}`}
                      </span>
                    </div>
                    <h2 className="mt-0.5 font-display text-lg font-extrabold text-slate-900">
                      Lesson {selectedLesson.lessonNumber}: {selectedLesson.title}
                    </h2>
                  </div>

                  {/* Activate Live for Any Class in Year Group */}
                  {yearClasses.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 mr-1 whitespace-nowrap">
                        <Radio className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        Set Live:
                      </span>
                      {yearClasses.map((cs) => {
                        const isLiveHere = cs.activeLessonId === selectedLesson.id;
                        return (
                          <button
                            key={cs.className}
                            type="button"
                            onClick={() => handleActivateForClass(cs.className)}
                            className={`h-8 min-w-[48px] rounded-lg border px-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                              isLiveHere
                                ? 'border-emerald-700 bg-emerald-600 text-white'
                                : 'border-slate-300 bg-white text-slate-800 hover:border-indigo-500 hover:bg-indigo-50'
                            }`}
                            title={
                              isLiveHere
                                ? `Class ${cs.className} is currently live on this lesson`
                                : `Switch Class ${cs.className} Live Heatmap & Lab to this lesson`
                            }
                          >
                            {cs.className} {isLiveHere ? '✓' : ''}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={handleActivateForAllYearClasses}
                        className="h-8 rounded-lg border border-indigo-300 bg-indigo-50 px-2.5 text-xs font-bold text-indigo-900 hover:bg-indigo-100 whitespace-nowrap"
                      >
                        All {selectedYear}
                      </button>
                    </div>
                  )}
                </div>

                {/* 4 Clean Sub-View Tabs (Symmetrical Equal-Size Grid) */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 border-t border-slate-200 pt-3">
                  {(
                    [
                      { id: 'stp', label: 'Short Term Plan', icon: ClipboardList },
                      { id: 'activities', label: 'Activities & Aids', icon: Gamepad2 },
                      { id: 'slides', label: 'Slides & Board', icon: Presentation },
                      { id: 'tickets', label: 'Exit Tickets', icon: Layers },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = subView === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSubView(item.id)}
                        className={`${active ? 'studio-tab-active' : 'studio-tab-inactive'} h-10 w-full justify-center px-2.5 text-xs`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* SUB-VIEW 1: OFFICIAL NIS WEST BAY SHORT TERM PLANNING TEMPLATE */}
              {subView === 'stp' && (
                <ShortTermPlanningSheet
                  lesson={selectedLesson}
                  unit={selectedUnit}
                  week={selectedSlot.week}
                  allTermPlansForPrint={allTermShortTermPlans}
                  termPackLabel={`NIS West Bay Short Term Plans — ${selectedYear} ${selectedTerm} (12 Weeks)`}
                  onLaunchResource={handleLaunchResourceFromPlan}
                />
              )}

              {/* SUB-VIEW 2: ACTIVITIES CONTROL, QUICK LESSON EDITOR & DIFFERENTIATED HELP PACKS */}
              {subView === 'activities' && (
                <div className="space-y-5">
                  {/* A. Lesson Objectives & Activity Quick Editor */}
                  <section className="studio-card lesson-frame-cobalt p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                      <div>
                        <h3 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
                          <Edit3 className="h-4 w-4 text-indigo-800" />
                          <span>Edit Week’s Lesson, WALT/WILF &amp; Exceeding Challenge</span>
                        </h3>
                        <p className="text-xs text-slate-500">
                          Changes update pupils’ portal, Short Term Plan, and Exit Tickets immediately.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleSaveLessonEdits}
                        className="studio-btn-primary text-xs px-3.5 py-2"
                      >
                        <Save className="h-3.5 w-3.5" />
                        Save Lesson Changes
                      </button>
                    </div>

                    {lessonSavedNotice && (
                      <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900">
                        <Check className="h-4 w-4 text-emerald-700" />
                        <span>{lessonSavedNotice}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <label className="space-y-1 text-xs">
                        <span className="font-bold text-slate-700">Lesson Title</span>
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="studio-input w-full text-sm"
                        />
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="font-bold text-slate-700">Learning Objective (WALT)</span>
                        <input
                          type="text"
                          value={editObjective}
                          onChange={(e) => setEditObjective(e.target.value)}
                          className="studio-input w-full text-sm"
                        />
                      </label>
                    </div>

                    <div className="space-y-2">
                      <span className="text-xs font-bold text-slate-700">
                        Success Criteria (WILF — 3 Statements Checked by Pupils)
                      </span>
                      <div className="grid grid-cols-1 gap-2">
                        {editObjectivesList.map((txt, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-extrabold text-indigo-900">
                              {idx + 1}
                            </span>
                            <input
                              type="text"
                              value={txt}
                              onChange={(e) => {
                                const copy = [...editObjectivesList];
                                copy[idx] = e.target.value;
                                setEditObjectivesList(copy);
                              }}
                              className="studio-input w-full text-xs"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <label className="space-y-1 text-xs">
                        <span className="font-bold text-slate-700">
                          Greater Depth Exceeding Challenge Prompt
                        </span>
                        <textarea
                          rows={3}
                          value={editExceedingPrompt}
                          onChange={(e) => setEditExceedingPrompt(e.target.value)}
                          className="studio-input w-full text-xs"
                        />
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="font-bold text-slate-700">
                          Quick Tip / Key Strategy Reminder
                        </span>
                        <textarea
                          rows={3}
                          value={editQuickTip}
                          onChange={(e) => setEditQuickTip(e.target.value)}
                          className="studio-input w-full text-xs"
                        />
                      </label>
                    </div>
                  </section>

                  {/* B. Interactive Activity Inspector (Quiz / Match / Sequence / Bug Hunt) */}
                  <section className="studio-card lesson-frame-emerald p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
                          <PlayCircle className="h-4 w-4 text-indigo-800" />
                          <span>
                            Interactive Verification Activity ({selectedLesson.gameType.toUpperCase()} · {selectedLesson.gameData.length} items)
                          </span>
                        </h3>
                        <p className="text-xs text-slate-500">
                          Teacher answer-key preview of every interactive question pupils complete for this week.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch">
                      {selectedLesson.gameData.map((item, idx) => (
                        <div
                          key={item.id}
                          className="flex flex-col h-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-2"
                        >
                          <div className="font-bold text-indigo-900">Item {idx + 1}</div>
                          {isQuizQuestion(item) && (
                            <>
                              <p className="font-semibold text-slate-900">{item.prompt}</p>
                              <ul className="space-y-1">
                                {item.options.map((opt, oIdx) => (
                                  <li
                                    key={oIdx}
                                    className={`rounded-md px-2 py-1 ${
                                      oIdx === item.correctIndex
                                        ? 'bg-emerald-100 font-bold text-emerald-950'
                                        : 'bg-white text-slate-700'
                                    }`}
                                  >
                                    {oIdx === item.correctIndex ? '✓ ' : '• '}
                                    {opt}
                                  </li>
                                ))}
                              </ul>
                              <p className="text-[11px] text-slate-600 italic">{item.explanation}</p>
                            </>
                          )}
                          {isMatchPair(item) && (
                            <div className="flex flex-1 flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-3 rounded-lg bg-white p-3 border border-slate-200">
                              <span className="font-bold text-slate-900 sm:shrink-0 sm:max-w-[44%] leading-snug">
                                {item.left}
                              </span>
                              <span className="hidden sm:inline shrink-0 text-indigo-700 font-bold" aria-hidden="true">
                                →
                              </span>
                              <span className="text-slate-700 sm:text-right leading-snug border-t border-slate-100 pt-1.5 sm:border-t-0 sm:pt-0">
                                {item.right}
                              </span>
                            </div>
                          )}
                          {isSequenceQuestion(item) && (
                            <>
                              <p className="font-semibold text-slate-900">{item.prompt}</p>
                              <ol className="list-decimal list-inside space-y-1 text-slate-800">
                                {item.steps.map((st, sIdx) => (
                                  <li key={sIdx}>{st}</li>
                                ))}
                              </ol>
                            </>
                          )}
                          {isBugQuestion(item) && (
                            <>
                              <p className="font-semibold text-slate-900">{item.prompt}</p>
                              <pre className="rounded-lg bg-slate-900 p-2.5 text-[11px] text-slate-100 overflow-x-auto">
                                {item.codeLines
                                  .map(
                                    (line, lIdx) =>
                                      `${lIdx + 1}${lIdx === item.bugLineIndex ? ' ← BUG' : ''}  ${line}`
                                  )
                                  .join('\n')}
                              </pre>
                              <p className="text-[11px] font-semibold text-emerald-800">
                                Fix: {item.reasonOptions[item.correctReasonIndex]}
                              </p>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* C. Differentiated Teaching Aids & Help Packs Push Panel */}
                  {selectedLesson.teachingAids && (
                    <section className="studio-card lesson-frame-marigold p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
                        <div>
                          <h3 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
                            <Sparkles className="h-4 w-4 text-indigo-800" />
                            <span>Assign Differentiated Help Packs to Class or Pupils</span>
                          </h3>
                          <p className="text-xs text-slate-500">
                            Push Support, Visual Walkthrough, Greater Depth, or Home guides straight to pupils’ screens.
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <PrismSelect
                            value={selectedClassName}
                            onChange={(e) => {
                              setSelectedClassName(e.target.value);
                              setSelectedPupilCode('');
                            }}
                            aria-label="Target class for help pack"
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold text-slate-900"
                          >
                            {yearClasses.map((cs) => (
                              <option key={cs.className} value={cs.className}>
                                Class {cs.className}
                              </option>
                            ))}
                          </PrismSelect>
                          <PrismSelect
                            value={selectedPupilCode}
                            onChange={(e) => setSelectedPupilCode(e.target.value)}
                            aria-label="Optional individual pupil"
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-slate-800"
                          >
                            <option value="">Individual Pupil (optional)…</option>
                            {classStudents.map((st) => (
                              <option key={st.code} value={st.code}>
                                {st.displayName} ({st.code})
                              </option>
                            ))}
                          </PrismSelect>
                        </div>
                      </div>

                      <input
                        type="text"
                        placeholder="Optional custom note from Mr. Mohammed Omar (leave blank to use default tip)…"
                        value={aidNoteDraft}
                        onChange={(e) => setAidNoteDraft(e.target.value)}
                        className="studio-input w-full text-xs"
                      />

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {selectedLesson.teachingAids.assignableCards.map((card) => {
                          const meta = AID_CATEGORY_META[card.category];
                          return (
                            <div
                              key={card.id}
                              className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5 flex flex-col justify-between"
                            >
                              <div className="space-y-1.5">
                                <span
                                  className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-bold ${meta.accent}`}
                                >
                                  {meta.badge}
                                </span>
                                <h4 className="font-display text-sm font-extrabold text-slate-900">
                                  {card.title}
                                </h4>
                                <p className="text-xs text-slate-600 leading-relaxed">
                                  {card.summary}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handlePushAid(card.id, card.title, card.category, 'class')
                                  }
                                  className="studio-btn-primary text-[11px] px-2.5 py-1.5"
                                >
                                  <Users className="h-3 w-3" />
                                  Push to {selectedClassName || 'Class'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handlePushAid(card.id, card.title, card.category, 'struggling')
                                  }
                                  className="studio-btn-secondary text-[11px] px-2.5 py-1.5"
                                >
                                  <ShieldAlert className="h-3 w-3 text-amber-600" />
                                  Red/Amber Only
                                </button>
                                {selectedPupilCode && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handlePushAid(card.id, card.title, card.category, 'pupil')
                                    }
                                    className="studio-btn-accent text-[11px] px-2.5 py-1.5"
                                  >
                                    <Send className="h-3 w-3" />
                                    Send to Pupil
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {activeAssignedAidsForLesson.length > 0 && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                          <h4 className="text-xs font-bold text-slate-800">
                            Active Assigned Help Packs for This Week ({activeAssignedAidsForLesson.length})
                          </h4>
                          <div className="space-y-1.5">
                            {activeAssignedAidsForLesson.map((a) => (
                              <div
                                key={a.id}
                                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                              >
                                <span className="truncate text-slate-800">
                                  <strong>{a.aidTitle}</strong> →{' '}
                                  {a.targetType === 'class'
                                    ? `Class ${a.targetId}`
                                    : `Pupil ${a.targetId}`}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => dataService.removeAssignedAid(a.id)}
                                  className="rounded-md p-1 text-rose-600 hover:bg-rose-50"
                                  title="Remove assigned pack"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </section>
                  )}
                </div>
              )}

              {/* SUB-VIEW 3: INTERACTIVE PRESENTATION SLIDES & VISUAL CONCEPT BOARD */}
              {subView === 'slides' && (
                <div className="space-y-5">
                  <LessonPresentationDeck
                    lesson={selectedLesson}
                    unit={selectedUnit}
                    weekLabel={`${selectedSlot.week.label} · ${selectedSlot.week.dateRangeLabel}`}
                  />
                  <LessonVisualConceptBoard lesson={selectedLesson} unit={selectedUnit} />
                  {isScratchUnit(selectedUnit) ? (
                    <TeacherScratchBoardStrip lesson={selectedLesson} unit={selectedUnit} />
                  ) : (
                    <TeacherToolBoardCard lesson={selectedLesson} unit={selectedUnit} />
                  )}
                </div>
              )}

              {/* SUB-VIEW 4: EXIT TICKETS, 50-MIN PACING & PRINTABLE STUDY CARD */}
              {subView === 'tickets' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowStudyCardInTickets(false)}
                      className={!showStudyCardInTickets ? 'studio-tab-active' : 'studio-tab-inactive'}
                    >
                      <ClipboardList className="h-3.5 w-3.5" />
                      50-Min Plan &amp; 4-Up Exit Tickets
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowStudyCardInTickets(true)}
                      className={showStudyCardInTickets ? 'studio-tab-active' : 'studio-tab-inactive'}
                    >
                      <GraduationCap className="h-3.5 w-3.5" />
                      Printable Study Card &amp; Home Pack
                    </button>
                  </div>

                  {!showStudyCardInTickets ? (
                    <div className="studio-card p-5">
                      <LessonPlanAndExitTicketView lesson={selectedLesson} unit={selectedUnit} />
                    </div>
                  ) : (
                    <div className="studio-card p-5">
                      <HomeLearningPackView
                        lesson={selectedLesson}
                        unit={selectedUnit}
                        weekLabel={selectedSlot.week.label}
                        dateRangeLabel={selectedSlot.week.dateRangeLabel}
                        onStartCheckIn={() => setSubView('activities')}
                      />
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="studio-card p-10 text-center text-sm text-slate-500">
              No lessons found for {selectedYear} {selectedTerm}.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
