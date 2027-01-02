import {
  AlertTriangle,
  ArrowUpDown,
  ArrowUpRight,
  Award,
  BookOpen,
  CalendarClock,
  Check,
  Clock,
  Diamond,
  EyeOff,
  Gift,
  Hand,
  Lightbulb,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { SAMPLE_STUDENT_CODES } from '../../data/seedData';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { dataService, useAfLDatabase } from '../../services/dataService';
import { resolveLiveRoomTimetableState } from '../../utils/timetableLessonResolver';
import { magicSoundFx } from '../../utils/magicSoundFx';
import type {
  RagRating,
  RecentMarkingContext,
  RecentMarkingTabTarget,
  YearGroup,
} from '../../types/afl';
import {
  buildPlenaryInsights,
  buildSmartLabPairings,
  evaluateMisconception,
  getGameTypeLabel,
  isLabMentor,
} from '../../utils/aflHelpers';
import { BEHAVIOUR_LEVEL_META } from '../../utils/smartAutomationEngine';
import { computeUnitLearningGainDelta } from '../../utils/pedagogyUpgradesEngine';
import { LogicPrismLogo, SCHOOL_INFO } from '../shared/SchoolBrandMark';
import { type ClassroomTimerController, useClassroomTimer } from './LuxuryClassroomTimer';
import {
  ProjectorExitPollPanel,
  ProjectorFocusBanner,
  ProjectorHouseTallyPanel,
  ProjectorStepsAndVocabPanel,
} from './ProjectorClassroomTools';
import { ProjectorLessonResourcesPanel } from './ProjectorLessonResourcesPanel';
import { ProjectorSpotlightSection } from './ProjectorSpotlightSection';
import { PrismSelect } from '../shared/PrismSelect';
import { formatClassDisplayName, formatClassOptionLabel } from '../../utils/classHouseNames';
import type { LessonStageFilter } from './LiveLessonControlStrip';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { HouseStyleLoader } from '../shared/HouseStyleLoader';

const SpeedMarkingWorkbench = lazyWithRetry(() =>
  import('./SpeedMarkingWorkbench').then((m) => ({ default: m.SpeedMarkingWorkbench }))
);
const LiveLabCockpitPanel = lazyWithRetry(() =>
  import('./LiveLabCockpitAndMarking').then((m) => ({ default: m.LiveLabCockpitPanel }))
);
const MarkingGalleryAndGroupsPanel = lazyWithRetry(() =>
  import('./LiveLabCockpitAndMarking').then((m) => ({ default: m.MarkingGalleryAndGroupsPanel }))
);

const YEAR_GROUPS: Array<'All Years' | YearGroup> = [
  'All Years',
  'Year 3',
  'Year 4',
  'Year 5',
  'Year 6',
];

interface HeatmapTabProps {
  projectorMode: boolean;
  onToggleProjector: () => void;
  sharedTimer?: ClassroomTimerController;
  onOpenFullscreenTimer?: () => void;
  onOpenStudentProfile?: (studentCode: string, focusLessonId?: string) => void;
  teacherId?: string;
  isAdmin?: boolean;
  assignedClasses?: string[];
  onOpenTimetable?: () => void;
  jumpToClass?: {
    className?: string;
    unitId?: string;
    viewMode?: 'grid' | 'plenary' | 'speed-mark' | 'cockpit' | 'marking';
    nonce: number;
  } | null;
  syncedClass?: string;
  onSelectClass?: (className: string, isFollowingTimetable: boolean) => void;
  stepFilter?: LessonStageFilter | null;
  onStepFilterChange?: (filter: LessonStageFilter | null) => void;
  onRecordMarkingContext?: (snapshot: Omit<RecentMarkingContext, 'updatedAt'>) => void;
}

export function HeatmapTab({
  projectorMode,
  sharedTimer,
  onOpenFullscreenTimer,
  onOpenStudentProfile,
  teacherId = 'primary',
  isAdmin = true,
  assignedClasses = [],
  onOpenTimetable,
  jumpToClass = null,
  syncedClass,
  onSelectClass,
  stepFilter = null,
  onStepFilterChange,
  onRecordMarkingContext,
}: HeatmapTabProps) {
  const fallbackTimer = useClassroomTimer(5);
  const activeTimer = sharedTimer ?? fallbackTimer;
  const db = useAfLDatabase();
  const [selectedYear, setSelectedYear] = useState<'All Years' | YearGroup>('Year 3');
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [now, setNow] = useState<Date>(() => new Date());
  const [isFollowingTimetable, setIsFollowingTimetable] = useState<boolean>(true);
  const [noteTargetCode, setNoteTargetCode] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [showPairingDrawer, setShowPairingDrawer] = useState(false);
  const [anonymiseReflections, setAnonymiseReflections] = useState(false);
  const [sentAidCode, setSentAidCode] = useState<string | null>(null);
  const [sortByPriority, setSortByPriority] = useState(true);
  const [teacherViewMode, setTeacherViewMode] = useState<
    'grid' | 'plenary' | 'speed-mark' | 'cockpit' | 'marking'
  >('grid');
  const [projectorTool, setProjectorTool] = useState<
    'resources' | 'spotlight' | 'steps-vocab' | 'poll' | 'houses'
  >('resources');

  const classroomFocusLight = db.settings.schedule.classroomFocusLight ?? 'green';

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useLockBodyScroll(showPairingDrawer || Boolean(noteTargetCode));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showPairingDrawer) setShowPairingDrawer(false);
      if (noteTargetCode) setNoteTargetCode(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPairingDrawer, noteTargetCode]);

  const isScopedTeacher = !isAdmin && assignedClasses.length > 0;
  const assignedSet = useMemo(() => new Set(assignedClasses), [assignedClasses]);
  const hasRealStudents = useMemo(
    () => db.students.some((s) => s.active && !SAMPLE_STUDENT_CODES.has(s.code)),
    [db.students]
  );

  // Full roster of active classes (hides demo-only accounts when real school roster is loaded)
  const allRosterClasses = useMemo(() => {
    const classMap = new Map<string, YearGroup>();
    for (const s of db.students) {
      if (!s.active) continue;
      if (hasRealStudents && SAMPLE_STUDENT_CODES.has(s.code)) continue;
      if (isScopedTeacher && !assignedSet.has(s.className)) continue;
      classMap.set(s.className, s.yearGroup);
    }
    if (!hasRealStudents) {
      db.classStates.forEach((c) => {
        if (isScopedTeacher && !assignedSet.has(c.className)) return;
        if (!classMap.has(c.className)) classMap.set(c.className, c.yearGroup);
      });
    }
    const all = Array.from(classMap.entries())
      .map(([name, yr]) => ({ className: name, yearGroup: yr }))
      .sort((a, b) => a.className.localeCompare(b.className, undefined, { numeric: true }));

    if (!isAdmin && assignedClasses.length > 0) {
      const allowed = new Set(assignedClasses);
      const filtered = all.filter((c) => allowed.has(c.className));
      if (filtered.length > 0) return filtered;
    }
    return all;
  }, [db.classStates, db.students, hasRealStudents, isAdmin, assignedClasses]);

  // Available classes filtered by Year Group
  const availableClasses = useMemo(
    () =>
      allRosterClasses.filter(
        (c) => selectedYear === 'All Years' || c.yearGroup === selectedYear
      ),
    [allRosterClasses, selectedYear]
  );

  const timetableState = useMemo(
    () =>
      resolveLiveRoomTimetableState({
        db,
        teacherId,
        isAdmin,
        assignedClasses,
        selectedClass,
        now,
      }),
    [db, teacherId, isAdmin, assignedClasses, selectedClass, now]
  );

  // Respect explicit jump requests from the Weekly Timetable tab, Quick-Resume Pill, or Pinned Quick Links
  useEffect(() => {
    if (!jumpToClass) return;
    if (jumpToClass.viewMode) {
      setTeacherViewMode(jumpToClass.viewMode);
    }
    if (jumpToClass.className) {
      const match = allRosterClasses.find((c) => c.className === jumpToClass.className);
      if (match) {
        setSelectedYear((prev) => (prev === 'All Years' ? prev : match.yearGroup));
        setSelectedClass(match.className);
        const following = match.className === timetableState.timetableSuggestedClass;
        setIsFollowingTimetable(following);
        onSelectClass?.(match.className, following);

        if (jumpToClass.unitId) {
          const currentState = db.classStates.find((cs) => cs.className === match.className);
          if (currentState?.activeUnitId !== jumpToClass.unitId) {
            const firstUnitLesson = db.lessons
              .filter((l) => l.unitId === jumpToClass.unitId)
              .sort((a, b) => a.lessonNumber - b.lessonNumber)[0];
            if (firstUnitLesson) {
              dataService.setClassActiveLesson(match.className, jumpToClass.unitId, firstUnitLesson.id);
            }
          }
        }
      }
    }
  }, [jumpToClass?.nonce]);

  // Keep HeatmapTab synchronised with external LiveLessonControlStrip / TeacherTodayDashboard selections
  useEffect(() => {
    if (!syncedClass) return;
    const match = allRosterClasses.find((c) => c.className === syncedClass);
    if (!match) return;
    if (selectedYear !== 'All Years' && selectedYear !== match.yearGroup) {
      setSelectedYear(match.yearGroup);
    }
    if (selectedClass !== match.className) {
      setSelectedClass(match.className);
    }
    setIsFollowingTimetable(match.className === timetableState.timetableSuggestedClass);
  }, [syncedClass, allRosterClasses, timetableState.timetableSuggestedClass]);

  // Auto-follow the live timetable class unless the teacher manually switches class/year
  useEffect(() => {
    if (isFollowingTimetable && timetableState.timetableSuggestedClass) {
      const match = allRosterClasses.find(
        (c) => c.className === timetableState.timetableSuggestedClass
      );
      if (match) {
        if (selectedYear !== 'All Years' && selectedYear !== match.yearGroup) {
          setSelectedYear(match.yearGroup);
        }
        if (selectedClass !== match.className) {
          setSelectedClass(match.className);
        }
        return;
      }
    }
    if (availableClasses.length === 0) {
      if (selectedClass !== '') setSelectedClass('');
      return;
    }
    if (!availableClasses.some((c) => c.className === selectedClass)) {
      setSelectedClass(availableClasses[0].className);
    }
  }, [
    isFollowingTimetable,
    timetableState.timetableSuggestedClass,
    allRosterClasses,
    availableClasses,
    selectedYear,
    selectedClass,
  ]);

  const classState = useMemo(
    () => db.classStates.find((c) => c.className === selectedClass),
    [db.classStates, selectedClass]
  );

  const resolvedLessonInfo = timetableState.selectedClassLesson;
  const liveSlot = timetableState.liveClassSlot;
  const nextSlot = timetableState.nextClassSlot;
  const isViewingLiveTimetableClass = Boolean(
    liveSlot && liveSlot.slot.className === selectedClass
  );
  const isViewingDifferentFromTimetable = Boolean(
    timetableState.timetableSuggestedClass &&
      timetableState.timetableSuggestedClass !== selectedClass &&
      allRosterClasses.some((c) => c.className === timetableState.timetableSuggestedClass)
  );

  const activeUnit = useMemo(
    () => resolvedLessonInfo?.unit ?? db.units.find((u) => u.id === classState?.activeUnitId),
    [resolvedLessonInfo?.unit, db.units, classState]
  );

  const activeLesson = useMemo(
    () => resolvedLessonInfo?.lesson ?? db.lessons.find((l) => l.id === classState?.activeLessonId),
    [resolvedLessonInfo?.lesson, db.lessons, classState]
  );

  const classPupils = useMemo(
    () =>
      db.students
        .filter(
          (s) =>
            s.active &&
            s.className === selectedClass &&
            (!hasRealStudents || !SAMPLE_STUDENT_CODES.has(s.code))
        )
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [db.students, selectedClass, hasRealStudents]
  );

  const displayedPupils = useMemo(() => {
    let list = classPupils;
    if (stepFilter && activeLesson) {
      const gamMap = db.settings.schedule.pupilGamification ?? {};
      list = list.filter((st) => {
        const lessonSteps = gamMap[st.code]?.lessonStepsCompleted?.[activeLesson.id];
        const rawStep = lessonSteps?.currentJourneyStep ?? 1;
        const completed = Boolean(lessonSteps?.journeyCompletedAt);
        const hasObjectives = db.assessments.some(
          (a) => a.studentCode === st.code && a.lessonId === activeLesson.id && !a.absent
        );
        let stage: LessonStageFilter;
        if (completed || rawStep >= 4 || hasObjectives) stage = 'check';
        else if (rawStep === 3 || lessonSteps?.proofOfMakingBuilt) stage = 'build';
        else if (rawStep === 2 || lessonSteps?.slidesViewed) stage = 'explore';
        else stage = 'mission';
        return stage === stepFilter;
      });
    }
    if (!sortByPriority || !activeLesson) return list;
    const priorityRank = (studentCode: string): number => {
      const recs = db.assessments.filter(
        (a) => a.studentCode === studentCode && a.lessonId === activeLesson.id
      );
      if (recs.some((a) => a.absent)) return 5;
      if (recs.some((a) => a.needsHelp && !a.absent)) return 0;
      if (recs.some((a) => a.currentRating === 'red')) return 1;
      if (recs.some((a) => a.currentRating === 'amber')) return 2;
      if (recs.some((a) => a.currentRating === 'green')) return 3;
      return 4;
    };
    return [...list].sort((a, b) => {
      const diff = priorityRank(a.code) - priorityRank(b.code);
      return diff !== 0 ? diff : a.displayName.localeCompare(b.displayName);
    });
  }, [classPupils, sortByPriority, activeLesson, db.assessments, stepFilter, db.settings.schedule.pupilGamification]);

  const presentPupils = useMemo(() => {
    if (!activeLesson) return classPupils;
    return classPupils.filter(
      (p) =>
        !db.assessments.some(
          (a) => a.studentCode === p.code && a.lessonId === activeLesson.id && a.absent
        )
    );
  }, [classPupils, db.assessments, activeLesson]);

  // Silent Hand priority list for selected class + active lesson
  const silentHands = useMemo(() => {
    if (!activeLesson) return [];
    const results: Array<{ studentCode: string; displayName: string; objectiveNumbers: number[] }> =
      [];

    for (const pupil of classPupils) {
      const flagged = db.assessments.filter(
        (a) =>
          a.studentCode === pupil.code &&
          a.lessonId === activeLesson.id &&
          a.needsHelp &&
          !a.absent
      );
      if (flagged.length > 0) {
        const objectiveNumbers = flagged
          .map((f) => activeLesson.objectives.findIndex((o) => o.id === f.objectiveId) + 1)
          .filter((n) => n > 0)
          .sort((a, b) => a - b);
        results.push({
          studentCode: pupil.code,
          displayName: pupil.displayName,
          objectiveNumbers,
        });
      }
    }
    return results;
  }, [db.assessments, classPupils, activeLesson]);

  // Aggregate stats for Anonymous Projector Mode & summary strip
  const classAggregates = useMemo(() => {
    if (!activeLesson) {
      return {
        presentCount: 0,
        absentCount: 0,
        perObjective: [],
        overallGreenPct: 0,
        verifiedGreenSlots: 0,
      };
    }

    const presentPupils = classPupils.filter(
      (p) =>
        !db.assessments.some(
          (a) => a.studentCode === p.code && a.lessonId === activeLesson.id && a.absent
        )
    );
    const presentCount = presentPupils.length;
    const absentCount = classPupils.length - presentCount;

    let totalRatedGreen = 0;
    const totalPossibleSlots = presentCount * activeLesson.objectives.length;
    let verifiedGreenSlots = 0;

    const perObjective = activeLesson.objectives.map((obj, idx) => {
      let red = 0;
      let amber = 0;
      let green = 0;
      let unrated = 0;

      for (const p of presentPupils) {
        const rec = db.assessments.find(
          (a) => a.studentCode === p.code && a.objectiveId === obj.id && !a.absent
        );
        if (!rec) unrated += 1;
        else if (rec.currentRating === 'red') red += 1;
        else if (rec.currentRating === 'amber') amber += 1;
        else {
          green += 1;
          totalRatedGreen += 1;
          if (rec.verifiedGreen) verifiedGreenSlots += 1;
        }
      }

      const denom = Math.max(1, presentCount);
      return {
        id: obj.id,
        number: idx + 1,
        text: obj.text,
        red,
        amber,
        green,
        unrated,
        redPct: Math.round((red / denom) * 100),
        amberPct: Math.round((amber / denom) * 100),
        greenPct: Math.round((green / denom) * 100),
        unratedPct: Math.round((unrated / denom) * 100),
      };
    });

    const overallGreenPct =
      totalPossibleSlots > 0 ? Math.round((totalRatedGreen / totalPossibleSlots) * 100) : 0;

    return {
      presentCount,
      absentCount,
      perObjective,
      overallGreenPct,
      verifiedGreenSlots,
    };
  }, [db.assessments, classPupils, activeLesson]);

  // Live Plenary Misconception Insights & 2-Minute Talking Point
  const plenaryInsights = useMemo(() => {
    if (!activeLesson) return null;
    return buildPlenaryInsights({
      classPupils,
      lesson: activeLesson,
      assessments: db.assessments,
      gameScores: db.gameScores,
    });
  }, [classPupils, activeLesson, db.assessments, db.gameScores]);

  // Smart Lab Mentor Pairing Plan
  const pairingPlan = useMemo(() => {
    if (!activeLesson) return null;
    return buildSmartLabPairings({
      classPupils,
      lesson: activeLesson,
      assessments: db.assessments,
      gameScores: db.gameScores,
    });
  }, [classPupils, activeLesson, db.assessments, db.gameScores]);

  const openNoteModal = (studentCode: string) => {
    if (!activeUnit) return;
    const existing = db.teacherNotes.find(
      (n) => n.studentCode === studentCode && n.unitId === activeUnit.id
    );
    setNoteTargetCode(studentCode);
    setNoteDraft(existing?.note ?? '');
  };

  const emitMarkingContext = (targetMode: RecentMarkingTabTarget) => {
    if (!selectedClass || !activeUnit || !onRecordMarkingContext) return;
    const classMeta = allRosterClasses.find((c) => c.className === selectedClass);
    const resolvedYear = classMeta?.yearGroup ?? activeUnit.yearGroup;
    onRecordMarkingContext({
      className: selectedClass,
      yearGroup: resolvedYear,
      unitId: activeUnit.id,
      unitTitle: activeUnit.title,
      tabTarget: targetMode,
    });
  };

  const handleSaveNote = () => {
    if (!noteTargetCode || !activeUnit) return;
    dataService.saveTeacherNote(noteTargetCode, activeUnit.id, noteDraft);
    emitMarkingContext(
      teacherViewMode === 'speed-mark'
        ? 'speed-mark'
        : teacherViewMode === 'marking'
          ? 'marking'
          : 'heatmap'
    );
    setNoteTargetCode(null);
  };

  const handleQuickSendStarterAid = (studentCode: string, className: string) => {
    if (!activeLesson) return;
    const starterCard =
      activeLesson.teachingAids?.assignableCards.find((c) => c.category === 'starter-scaffold') ??
      activeLesson.teachingAids?.assignableCards[0];
    if (!starterCard) return;
    dataService.assignTeachingAid({
      lessonId: activeLesson.id,
      aidId: starterCard.id,
      aidTitle: starterCard.title,
      category: starterCard.category,
      targetType: 'pupil',
      targetId: studentCode,
      className,
      teacherNote: 'Sent from today’s lab — follow steps 1–3 calmly at your own pace!',
    });
    setSentAidCode(studentCode);
    window.setTimeout(() => {
      setSentAidCode((prev) => (prev === studentCode ? null : prev));
    }, 2400);
  };

  const noteTargetPupil = classPupils.find((p) => p.code === noteTargetCode);
  const noteTargetReflection =
    noteTargetCode && activeLesson
      ? db.assessments.find(
          (a) => a.studentCode === noteTargetCode && a.lessonId === activeLesson.id && a.reflection
        )?.reflection
      : undefined;

  return (
    <div className="space-y-3">
      {/* Compact Unified Live Classroom Command Bar */}
      <div
        className={`studio-card space-y-2.5 lg:space-y-0 lg:flex lg:items-center lg:justify-between lg:gap-3 ${
          projectorMode ? 'px-4 py-3 bg-white border-slate-300' : 'p-3.5 sm:p-4'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5 w-full lg:w-auto min-w-0">
          <div className="grid grid-cols-2 gap-2.5 w-full lg:w-auto">
            <PrismSelect
              id="heatmap-year-filter"
              aria-label="Year Group"
              value={selectedYear}
              onChange={(e) => {
                const nextYear = e.target.value as 'All Years' | YearGroup;
                setIsFollowingTimetable(false);
                setSelectedYear(nextYear);
                const nextClass =
                  allRosterClasses.find(
                    (c) => nextYear === 'All Years' || c.yearGroup === nextYear
                  )?.className ?? '';
                if (nextClass) {
                  setSelectedClass(nextClass);
                  onSelectClass?.(
                    nextClass,
                    nextClass === timetableState.timetableSuggestedClass
                  );
                }
              }}
              className="studio-input min-h-[42px] w-full lg:min-w-[148px] px-4 py-2 text-xs font-bold"
            >
              {YEAR_GROUPS.map((yg) => (
                <option key={yg} value={yg}>
                  {yg}
                </option>
              ))}
            </PrismSelect>

            <PrismSelect
              id="heatmap-class-filter"
              aria-label="Class"
              value={selectedClass}
              onChange={(e) => {
                const nextClass = e.target.value;
                const following = nextClass === timetableState.timetableSuggestedClass;
                setSelectedClass(nextClass);
                setIsFollowingTimetable(following);
                onSelectClass?.(nextClass, following);
              }}
              className="studio-input min-h-[42px] w-full lg:min-w-[168px] px-4 py-2 text-xs font-bold"
            >
              {availableClasses.map((c) => (
                <option key={c.className} value={c.className}>
                  {formatClassOptionLabel(c.className, c.yearGroup)}
                </option>
              ))}
            </PrismSelect>
          </div>

          {isScopedTeacher && (
            <span className="text-xs font-bold text-strand-systems-deep dark:text-blue-200 whitespace-nowrap">
              Assigned: {assignedClasses.join(', ')}
            </span>
          )}

          {/* Synced Classroom Focus Light Bar */}
          <div
            className="grid grid-cols-3 gap-1 w-full lg:w-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-800 p-1"
            role="group"
            aria-label="Classroom Focus Light"
          >
            {(
              [
                {
                  id: 'green',
                  label: 'Lab',
                  dot: 'bg-emerald-500',
                  active: 'bg-emerald-600 text-white shadow-xs',
                },
                {
                  id: 'amber',
                  label: 'Partner',
                  dot: 'bg-amber-400',
                  active: 'bg-amber-500 text-slate-950 shadow-xs',
                },
                {
                  id: 'red',
                  label: 'Eyes on Board',
                  dot: 'bg-strand-media',
                  active: 'bg-strand-media text-white shadow-xs',
                },
              ] as const
            ).map((opt) => {
              const isActive = classroomFocusLight === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    dataService.updateScheduleSettings({ classroomFocusLight: opt.id })
                  }
                  className={`inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                    isActive ? opt.active : 'text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700'
                  }`}
                >
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${isActive ? 'bg-white' : opt.dot}`}
                  />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:items-center gap-2.5 w-full lg:w-auto text-xs text-slate-600 tabular-nums shrink-0">
          {/* Live Teacher Class Points Quick Awarder */}
          {selectedClass && (
            <div className="inline-flex min-h-[42px] w-full lg:w-auto items-center justify-center gap-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 px-3.5 py-1.5">
              <Trophy className="h-3.5 w-3.5 shrink-0 text-strand-systems" />
              <span className="font-mono text-xs font-extrabold text-strand-systems-deep dark:text-blue-200 tabular-nums whitespace-nowrap">
                {selectedClass}: {db.settings.schedule.classPointsByClass?.[selectedClass] ?? 0} pts
              </span>
              {[1, 2].map((pts) => (
                <button
                  key={pts}
                  type="button"
                  onClick={() => {
                    dataService.awardClassPoints({
                      className: selectedClass,
                      points: pts,
                      reason: activeLesson
                        ? `Great teamwork during ${activeLesson.title}`
                        : 'Great Computing lesson focus',
                      lessonId: activeLesson?.id,
                      lessonTitle: activeLesson?.title,
                    });
                    magicSoundFx.playSpellMatch(2);
                  }}
                  className="inline-flex h-7 min-w-[30px] items-center justify-center rounded-lg bg-strand-systems px-2 text-xs font-extrabold text-white hover:bg-strand-systems-deep transition-colors"
                  title={`Award +${pts} Class ${pts === 1 ? 'Point' : 'Points'} to Class ${selectedClass}`}
                >
                  +{pts}
                </button>
              ))}
            </div>
          )}

          {!projectorMode && activeLesson && pairingPlan && (
            <button
              type="button"
              onClick={() => setShowPairingDrawer(true)}
              className="studio-btn-primary min-h-[42px] w-full lg:w-auto px-4 py-2 text-xs font-extrabold whitespace-nowrap"
            >
              <Users className="h-3.5 w-3.5 shrink-0" />
              <span>Pairing</span>
              {pairingPlan.mentorPairs.length > 0 && (
                <span className="rounded-md bg-white/20 px-1.5 py-0.5 font-mono text-xs">
                  {pairingPlan.mentorPairs.length}
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Timetable-Synced Current Lesson Banner (visible in Teacher Live Progress view) */}
      {!projectorMode && selectedClass && activeUnit && activeLesson && (
        <div
          className={`rounded-2xl border px-4 py-3 shadow-2xs transition-colors ${
            isViewingLiveTimetableClass
              ? 'border-emerald-200 bg-emerald-50/75'
              : liveSlot
                ? 'border-amber-200 bg-amber-50/75'
                : 'border-blue-200 bg-blue-50/60'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-2xs ${
                  isViewingLiveTimetableClass
                    ? 'bg-emerald-600'
                    : liveSlot
                      ? 'bg-amber-600'
                      : 'bg-strand-systems'
                }`}
              >
                {liveSlot || nextSlot ? (
                  <CalendarClock className="h-4 w-4" />
                ) : (
                  <BookOpen className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                      isViewingLiveTimetableClass
                        ? 'bg-emerald-600 text-white'
                        : liveSlot
                          ? 'bg-amber-600 text-white'
                          : 'bg-strand-systems text-white'
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    {isViewingLiveTimetableClass
                      ? 'Current Timetable Lesson'
                      : liveSlot
                        ? 'Manual Class View'
                        : nextSlot && nextSlot.slot.className === selectedClass
                          ? 'Next Timetable Lesson'
                          : 'Timetable Lesson'}
                  </span>

                  {isViewingLiveTimetableClass && liveSlot ? (
                    <span className="font-mono text-xs font-bold text-emerald-900 tabular-nums">
                      {liveSlot.period.label} ({liveSlot.period.startTime}–{liveSlot.period.endTime})
                      {liveSlot.slot.room ? ` · ${liveSlot.slot.room}` : ''} ·{' '}
                      {liveSlot.remainingMin}m left
                    </span>
                  ) : liveSlot ? (
                    <span className="font-mono text-xs font-bold text-amber-900 tabular-nums">
                      Live on timetable: Class {liveSlot.slot.className} · {liveSlot.period.label}{' '}
                      ({liveSlot.remainingMin}m left)
                    </span>
                  ) : nextSlot ? (
                    <span className="font-mono text-xs font-bold text-slate-700 tabular-nums">
                      {nextSlot.isToday ? 'Next today' : `Next ${nextSlot.day}`}: Class{' '}
                      {nextSlot.slot.className} · {nextSlot.period.label} ({nextSlot.period.startTime}–
                      {nextSlot.period.endTime})
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-slate-600">
                      Synced to academic calendar
                    </span>
                  )}
                </div>

                <h2 className="mt-1 font-display text-sm sm:text-base font-extrabold text-ink-primary break-words">
                  Class {selectedClass} — Unit {activeUnit.unitNumber} · Lesson{' '}
                  {activeLesson.lessonNumber}: {activeLesson.title}
                </h2>

                <p className="mt-0.5 text-xs font-medium text-ink-secondary break-words">
                  {activeUnit.title}
                  {resolvedLessonInfo?.term ? ` · ${resolvedLessonInfo.term}` : ''}
                  {resolvedLessonInfo?.weekLabel ? ` · ${resolvedLessonInfo.weekLabel}` : ''}
                  {resolvedLessonInfo?.dateRangeLabel
                    ? ` (${resolvedLessonInfo.dateRangeLabel})`
                    : ''}
                  {resolvedLessonInfo?.source === 'forced-class' ||
                  resolvedLessonInfo?.source === 'forced-year'
                    ? ' · Teacher override active'
                    : ''}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:flex md:w-auto items-center gap-2.5 w-full shrink-0">
              {isViewingDifferentFromTimetable && timetableState.timetableSuggestedClass && (
                <button
                  type="button"
                  onClick={() => {
                    const suggested = timetableState.timetableSuggestedClass;
                    if (!suggested) return;
                    const match = allRosterClasses.find((c) => c.className === suggested);
                    if (match && selectedYear !== 'All Years') {
                      setSelectedYear(match.yearGroup);
                    }
                    setSelectedClass(suggested);
                    setIsFollowingTimetable(true);
                    onSelectClass?.(suggested, true);
                  }}
                  className="inline-flex min-h-[42px] w-full md:w-auto items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-2xs hover:bg-emerald-700 active:scale-95 transition-all whitespace-nowrap"
                >
                  <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    Follow {liveSlot ? 'Live' : 'Timetable'} Class{' '}
                    {timetableState.timetableSuggestedClass}
                  </span>
                </button>
              )}

              {onOpenTimetable && (
                <button
                  type="button"
                  onClick={onOpenTimetable}
                  className="inline-flex min-h-[42px] w-full md:w-auto items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 active:scale-95 transition-all whitespace-nowrap"
                >
                  <CalendarClock className="h-3.5 w-3.5 shrink-0 text-strand-systems" />
                  <span className="truncate">
                    {timetableState.hasTimetableSlots ? 'Timetable' : 'Set Timetable'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Silent Hand Priority Banner with soft calm pulsing rose indicator (hidden in Projector Mode) */}
      {!projectorMode && silentHands.length > 0 && activeLesson && (
        <div className="rounded-2xl border border-red-300 bg-strand-media-tint p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-strand-media text-white shadow-xs">
                <Hand className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-sm font-bold text-strand-media-deep">
                  Silent Hand Priority Queue ({silentHands.length})
                </h2>
                <p className="text-xs text-strand-media-deep">
                  These pupils quietly requested support on today’s Computing lesson.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2.5">
            {silentHands.map((item) => (
              <div
                key={item.studentCode}
                className="flex items-center gap-3 rounded-xl border border-red-200 bg-white px-3.5 py-2 shadow-xs"
              >
                <span className="h-2.5 w-2.5 rounded-full bg-strand-media shrink-0" />
                <div className="text-sm">
                  <button
                    type="button"
                    onClick={() => onOpenStudentProfile?.(item.studentCode, activeLesson.id)}
                    className="font-semibold text-slate-900 hover:text-strand-systems hover:underline text-left"
                    title="Open pupil profile to inspect exact need"
                  >
                    {item.displayName}
                  </button>
                  <span className="ml-2 text-xs text-slate-500">
                    Obj {item.objectiveNumbers.join(', ')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleQuickSendStarterAid(item.studentCode, selectedClass)}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 active:scale-95 transition-all whitespace-nowrap"
                >
                  <Gift className="h-3.5 w-3.5" />
                  {sentAidCode === item.studentCode ? 'Aid Sent!' : 'Send Help Aid'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    dataService.clearPupilSilentHands(item.studentCode, activeLesson.id)
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 active:scale-95 transition-all whitespace-nowrap"
                >
                  <Check className="h-3.5 w-3.5" />
                  Mark Helped
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* No active lesson fallback */}
      {!activeLesson || !activeUnit ? (
        <div className="studio-card p-10 text-center text-sm text-slate-600">
          No active unit or lesson is assigned to this class yet. Open <strong>Lesson Control &amp; Units</strong> to assign one.
        </div>
      ) : projectorMode ? (
        /* ======================== PROJECTOR MODE (+25% SCALE & MAX CONTRAST) ======================== */
        <div className="projector-scale space-y-5">
          {/* Top Classroom Focus / Noise Signal Bar (Eyes Front · Quiet Coding · Save & Log Off) */}
          <ProjectorFocusBanner selectedClass={selectedClass} />

          {/* High-Contrast Class Mastery Meter */}
          <div
            className={`rounded-2xl border-2 p-7 shadow-sm ${
              classAggregates.overallGreenPct >= 80
                ? 'border-emerald-600 bg-emerald-50'
                : 'border-slate-900 bg-white'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                <LogicPrismLogo size="lg" className="h-14 w-14 sm:h-20 sm:w-20" />
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-strand-systems break-words">
                    {selectedClass} · Unit {activeUnit.unitNumber}: {activeUnit.title}
                    {isViewingLiveTimetableClass && liveSlot
                      ? ` · ${liveSlot.period.label} (${liveSlot.period.startTime}–${liveSlot.period.endTime})`
                      : ''}
                  </p>
                  <h2 className="mt-0.5 font-display text-xl sm:text-2xl font-extrabold text-ink-primary break-words">
                    Lesson {activeLesson.lessonNumber}: {activeLesson.title}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-ink-secondary break-words">
                    {SCHOOL_INFO.platformName} · {SCHOOL_INFO.schoolName}
                    {resolvedLessonInfo?.term ? ` · ${resolvedLessonInfo.term}` : ''}
                    {resolvedLessonInfo?.weekLabel ? ` · ${resolvedLessonInfo.weekLabel}` : ''}
                  </p>
                </div>
              </div>
              <div className="text-right tabular-nums">
                <div className="text-xs font-bold text-slate-600">
                  Class Target: 80% Green
                </div>
                <div className="font-mono text-4xl font-extrabold text-emerald-700">
                  {classAggregates.overallGreenPct}%
                </div>
              </div>
            </div>

            {/* Shared Mastery Meter Bar */}
            <div className="mt-6 space-y-2.5">
              <div className="relative h-7 w-full overflow-hidden rounded-full border border-slate-300 bg-slate-200">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${classAggregates.overallGreenPct}%` }}
                />
                {/* High-contrast 80% Target Marker */}
                <div
                  className="absolute top-0 bottom-0 w-1 bg-slate-950"
                  style={{ left: '80%' }}
                  title="80% Class Mastery Target"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-800 tabular-nums">
                <span>
                  {classAggregates.presentCount} pupils active · {classAggregates.verifiedGreenSlots}{' '}
                  Verified Green gold rings
                </span>
                {classAggregates.overallGreenPct >= 80 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1 text-white">
                    <Sparkles className="h-4 w-4 text-amber-300" />
                    Class Target Reached — Superb Computing Mastery!
                  </span>
                ) : (
                  <span className="text-slate-700">
                    {Math.max(0, 80 - classAggregates.overallGreenPct)}% more Green ratings to reach class target
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Clean 5-Tab Whiteboard Tool Switcher (Step-by-Step Lesson Resources + Classroom Tools) */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-300 bg-white p-1.5 shadow-xs">
            {(
              [
                { id: 'resources', label: 'Lesson Plan & Resources' },
                { id: 'spotlight', label: 'Q&A, Points & Timer' },
                { id: 'steps-vocab', label: 'Steps & Key Words' },
                { id: 'poll', label: 'Live Exit Poll' },
                { id: 'houses', label: 'House Points' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setProjectorTool(item.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-extrabold transition-colors whitespace-nowrap ${
                  projectorTool === item.id
                    ? 'bg-strand-systems-deep text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Active Projector Interactive Section */}
          {projectorTool === 'resources' && (
            <ProjectorLessonResourcesPanel
              selectedClass={selectedClass}
              activeUnit={activeUnit}
              activeLesson={activeLesson}
              onJumpToPoll={() => setProjectorTool('poll')}
            />
          )}

          {projectorTool === 'spotlight' && (
            <ProjectorSpotlightSection
              selectedClass={selectedClass}
              activeUnit={activeUnit}
              activeLesson={activeLesson}
              presentPupils={presentPupils}
              timer={activeTimer}
              onOpenFullscreenTimer={onOpenFullscreenTimer ?? (() => {})}
            />
          )}

          {projectorTool === 'steps-vocab' && (
            <ProjectorStepsAndVocabPanel activeUnit={activeUnit} activeLesson={activeLesson} />
          )}

          {projectorTool === 'poll' && (
            <ProjectorExitPollPanel
              selectedClass={selectedClass}
              activeLesson={activeLesson}
              activePoll={db.settings.schedule.activeExitPoll}
            />
          )}

          {projectorTool === 'houses' && (
            <ProjectorHouseTallyPanel
              selectedClass={selectedClass}
              classStudents={classPupils}
              allStudents={db.students}
            />
          )}

          {/* Per-Objective High-Contrast Aggregate RAG Bars */}
          <div className="space-y-4">
            {classAggregates.perObjective.map((obj) => (
              <div
                key={obj.id}
                className="rounded-2xl border-2 border-slate-300 bg-white p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h3 className="font-display text-lg font-extrabold text-slate-950">
                    {obj.number}. {obj.text}
                  </h3>
                  <div className="flex flex-wrap items-center gap-4 text-xs font-bold tabular-nums">
                    <span className="text-emerald-800">✓ Green {obj.greenPct}%</span>
                    <span className="text-amber-800">~ Amber {obj.amberPct}%</span>
                    <span className="text-strand-media-deep">? Red {obj.redPct}%</span>
                    {obj.unratedPct > 0 && (
                      <span className="text-slate-500">Unrated {obj.unratedPct}%</span>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex h-10 w-full overflow-hidden rounded-xl border border-slate-300 bg-slate-100 text-sm font-extrabold tabular-nums">
                  {obj.greenPct > 0 && (
                    <div
                      className="flex items-center justify-center bg-emerald-600 text-white transition-all duration-300"
                      style={{ width: `${obj.greenPct}%` }}
                    >
                      {obj.greenPct >= 10 ? `✓ ${obj.greenPct}%` : ''}
                    </div>
                  )}
                  {obj.amberPct > 0 && (
                    <div
                      className="flex items-center justify-center bg-amber-400 text-slate-950 transition-all duration-300"
                      style={{ width: `${obj.amberPct}%` }}
                    >
                      {obj.amberPct >= 10 ? `~ ${obj.amberPct}%` : ''}
                    </div>
                  )}
                  {obj.redPct > 0 && (
                    <div
                      className="flex items-center justify-center bg-strand-media text-white transition-all duration-300"
                      style={{ width: `${obj.redPct}%` }}
                    >
                      {obj.redPct >= 10 ? `? ${obj.redPct}%` : ''}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Anonymous Projector Mode — 2-Minute Plenary Talking Point & Anonymous Pupil Voices */}
          {plenaryInsights && (
            <div className="rounded-2xl border-2 border-strand-systems-deep bg-white p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-strand-systems text-white shrink-0">
                    <Lightbulb className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-strand-systems-deep">
                      Whole-Class Plenary Focus (Anonymous)
                    </p>
                    <h3 className="font-display text-lg font-extrabold text-slate-950">
                      2-Minute Computing Discussion
                    </h3>
                  </div>
                </div>
                {plenaryInsights.averageFirstPct !== null && plenaryInsights.averageBestPct !== null && (
                  <div className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-2 text-right tabular-nums">
                    <div className="text-xs font-bold text-slate-600">
                      Class First → Best Average
                    </div>
                    <div className="font-mono text-lg font-extrabold text-strand-systems-deep">
                      {plenaryInsights.averageFirstPct}% → {plenaryInsights.averageBestPct}%
                    </div>
                  </div>
                )}
              </div>

              <p className="rounded-xl border border-blue-200 bg-strand-systems-tint/70 px-5 py-4 text-base font-semibold leading-relaxed text-slate-900">
                {plenaryInsights.talkingPoint}
              </p>

              {plenaryInsights.reflections.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="text-xs font-bold text-slate-600">
                    Anonymous Pupil Reflections from Today’s Lab
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {plenaryInsights.reflections.slice(0, 4).map((ref, idx) => (
                      <blockquote
                        key={ref.studentCode}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-800"
                      >
                        “{ref.text}”
                        <footer className="mt-1.5 text-xs font-semibold text-slate-500">
                          — Pupil Voice #{idx + 1}
                        </footer>
                      </blockquote>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* ======================== LIVE TEACHER WORKSPACE (3-MODE SWITCHER) ======================== */
        <div className="space-y-4">
          {/* Clickable Section Buttons (Click a button to show its focused content cleanly) */}
          <div className="space-y-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 shadow-2xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5 w-full rounded-xl bg-slate-50/80 dark:bg-slate-800/60 p-1">
              {(
                [
                  { id: 'grid' as const, label: 'AfL Grid' },
                  { id: 'plenary' as const, label: 'Plenary Insights' },
                  { id: 'speed-mark' as const, label: 'Speed Marking' },
                  { id: 'cockpit' as const, label: 'Lab Cockpit' },
                  {
                    id: 'marking' as const,
                    label: `Marking (${
                      (db.settings.schedule.pupilSubmissions ?? []).filter(
                        (s) => s.className === selectedClass && !s.verifiedByTeacher
                      ).length
                    })`,
                  },
                ] as const
              ).map((m, idx) => {
                const active = teacherViewMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setTeacherViewMode(m.id);
                      if (m.id === 'speed-mark' || m.id === 'marking' || m.id === 'grid') {
                        emitMarkingContext(m.id === 'grid' ? 'heatmap' : m.id);
                      }
                    }}
                    className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition-all whitespace-nowrap ${
                      idx === 4 ? 'col-span-2 sm:col-span-1' : ''
                    } ${
                      active
                        ? 'bg-strand-systems text-white dark:bg-blue-600 dark:text-white shadow-xs'
                        : 'bg-transparent text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 hover:text-strand-systems-deep'
                    }`}
                  >
                    <span className="truncate">{m.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-end px-1">
              <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                {selectedClass} · {classAggregates.presentCount} present · {classAggregates.overallGreenPct}% Green
              </span>
            </div>
          </div>

          {activeUnit &&
            (() => {
              const baselines = db.settings.schedule.unitBaselines ?? {};
              const classBaselines = classPupils
                .map((p) => baselines[`${p.code}::${activeUnit.id}`])
                .filter((b): b is NonNullable<typeof b> => Boolean(b));
              if (classBaselines.length === 0) return null;
              const avgPre = Math.round(
                classBaselines.reduce((acc, b) => acc + b.preScorePct, 0) /
                  classBaselines.length
              );
              const gain = computeUnitLearningGainDelta(avgPre, classAggregates.overallGreenPct);
              return (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-strand-programming/25 bg-strand-programming-tint px-3.5 py-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2 font-semibold text-strand-programming-deep">
                    <span className="rounded-md bg-strand-programming px-2 py-0.5 font-mono text-xs font-extrabold text-white">
                      Pre → Post Gain
                    </span>
                    <span>
                      {activeUnit.title}: <strong>{gain.prePct}%</strong> baseline →{' '}
                      <strong>{gain.postPct}%</strong> current ({classBaselines.length} pupil
                      {classBaselines.length === 1 ? '' : 's'})
                    </span>
                  </div>
                  <span className="font-mono text-xs font-extrabold text-strand-systems-deep">
                    {gain.label}
                  </span>
                </div>
              );
            })()}

          {teacherViewMode === 'speed-mark' && (
            <Suspense fallback={<div className="p-8 text-center"><HouseStyleLoader variant="section" title="Loading Speed-Marking Workbench..." /></div>}>
              <SpeedMarkingWorkbench
                selectedClass={selectedClass}
                activeUnit={activeUnit}
                activeLesson={activeLesson}
                classPupils={displayedPupils}
                onOpenStudentProfile={onOpenStudentProfile}
                onMarkingActivity={() => emitMarkingContext('speed-mark')}
              />
            </Suspense>
          )}

          {teacherViewMode === 'cockpit' && (
            <Suspense fallback={<div className="p-8 text-center"><HouseStyleLoader variant="section" title="Loading Live Lab Cockpit..." /></div>}>
              <LiveLabCockpitPanel
                selectedClass={selectedClass}
                activeUnit={activeUnit}
                activeLesson={activeLesson}
                classPupils={displayedPupils}
                silentHandsCount={silentHands.length}
                timer={activeTimer}
                onQuickSendAid={(pupil) => handleQuickSendStarterAid(pupil.code, pupil.className)}
              />
            </Suspense>
          )}

          {teacherViewMode === 'marking' && (
            <Suspense fallback={<div className="p-8 text-center"><HouseStyleLoader variant="section" title="Loading Marking Gallery..." /></div>}>
              <MarkingGalleryAndGroupsPanel
                selectedClass={selectedClass}
                activeUnit={activeUnit}
                activeLesson={activeLesson}
              />
            </Suspense>
          )}

          {teacherViewMode === 'grid' && (
            <div className="space-y-2.5">
              {stepFilter && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-strand-systems/30 bg-strand-systems-tint/70 dark:bg-slate-800 px-4 py-2.5 text-xs font-bold text-strand-systems-deep dark:text-blue-200">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-strand-systems px-2 py-0.5 font-mono text-xs font-extrabold text-white">
                      Stage Filter
                    </span>
                    <span>
                      Filtered to pupils currently at Step{' '}
                      {stepFilter === 'mission'
                        ? '1 · Mission'
                        : stepFilter === 'explore'
                          ? '2 · Explore'
                          : stepFilter === 'build'
                            ? '3 · Build'
                            : '4 · Check/AfL'}{' '}
                      ({displayedPupils.length} pupil{displayedPupils.length === 1 ? '' : 's'})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStepFilterChange?.(null)}
                    className="inline-flex min-h-[32px] items-center rounded-xl border border-strand-systems/40 bg-white dark:bg-slate-900 px-3 py-1 text-xs font-extrabold text-strand-systems-deep dark:text-blue-200 hover:bg-strand-systems hover:text-white transition-colors"
                  >
                    Show All Pupils ({classPupils.length})
                  </button>
                </div>
              )}
              <div className="studio-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Live AfL Grid — {formatClassDisplayName(selectedClass)} · L{activeLesson.lessonNumber}: {activeLesson.title}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
              <button
                type="button"
                onClick={() => setSortByPriority((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  sortByPriority
                    ? 'border-red-300 bg-strand-media-tint text-strand-media-deep'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
                {sortByPriority ? 'Sort: Needs Help First' : 'Sort: Name A–Z'}
              </button>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-3 w-3 rounded-full bg-emerald-500 verified-gold-ring" />
                Verified Green (80%+)
              </span>
              <span className="inline-flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                Misconception Alert
              </span>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-strand-systems-deep" />
                Lab Mentor
              </span>
            </div>
          </div>

          {/* Mobile Interactive Pupil Cards (< 768px): Zero horizontal scroll, zero sticky-column overlap/blank fields */}
          <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
            {displayedPupils.map((pupil) => {
              const pupilLessonAssessments = db.assessments.filter(
                (a) => a.studentCode === pupil.code && a.lessonId === activeLesson.id
              );
              const score = db.gameScores.find(
                (s) => s.studentCode === pupil.code && s.lessonId === activeLesson.id
              );
              const isAbsent = pupilLessonAssessments.some((a) => a.absent);
              const misconception = evaluateMisconception(pupilLessonAssessments, score);
              const mentor = isLabMentor(pupilLessonAssessments, score);
              const hasSilentHand = pupilLessonAssessments.some((a) => a.needsHelp && !a.absent);
              const teacherNote = db.teacherNotes.find(
                (n) => n.studentCode === pupil.code && n.unitId === activeUnit.id
              );
              const reflection = pupilLessonAssessments.find((a) => a.reflection)?.reflection;
              const prog =
                db.settings.schedule.pupilGamification?.[pupil.code]?.lessonStepsCompleted?.[
                  activeLesson.id
                ];
              const step = prog?.currentJourneyStep;
              const isDone = Boolean(prog?.journeyCompletedAt) || step === 6;

              return (
                <article
                  key={`mobile-${pupil.code}`}
                  className={`p-3.5 space-y-2.5 transition-colors ${
                    isAbsent
                      ? 'bg-slate-50/90 dark:bg-slate-900/60 opacity-75'
                      : 'bg-white dark:bg-slate-900'
                  }`}
                >
                  {/* Row 1: Pupil Name, Code, Step & Status */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenStudentProfile?.(pupil.code, activeLesson.id)}
                          className="font-display text-sm font-extrabold text-ink-primary hover:text-strand-systems text-left truncate"
                        >
                          {pupil.displayName}
                        </button>
                        {hasSilentHand && (
                          <span
                            className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-strand-media dark:bg-red-700 text-white animate-pulse shrink-0"
                            title="Silent Hand raised"
                          >
                            <Hand className="h-3 w-3" />
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {pupil.code}
                        </span>
                        {(step || prog?.journeyCompletedAt) && (
                          <span
                            className={`inline-flex items-center rounded px-1.5 py-0.5 font-mono text-xs font-extrabold ${
                              isDone
                                ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200'
                                : 'bg-blue-50 text-strand-systems-deep dark:bg-blue-950 dark:text-blue-200'
                            }`}
                          >
                            {isDone ? 'Done ✓' : `Step ${step}/6`}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      {isAbsent ? (
                        <span className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                          Catch-Up
                        </span>
                      ) : misconception.flagged ? (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 text-xs font-bold text-amber-800 dark:text-amber-200">
                          <AlertTriangle className="h-3 w-3 shrink-0" />
                          Misconception
                        </span>
                      ) : mentor ? (
                        <span className="inline-flex items-center gap-1 rounded-lg exceeding-gradient px-2 py-0.5 text-xs font-bold">
                          <ShieldCheck className="h-3 w-3 shrink-0" />
                          Lab Mentor
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          {score ? 'On track' : 'In progress'}
                        </span>
                      )}

                      {!isAbsent && (
                        <span className="font-mono text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                          {score ? `Quiz ${score.firstScorePct}% / ${score.bestScorePct}%` : 'Quiz: Not played'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Row 2: Objectives RAG Pills */}
                  {!isAbsent && (
                    <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/60 p-2">
                      {activeLesson.objectives.map((obj, idx) => {
                        const rec = pupilLessonAssessments.find((a) => a.objectiveId === obj.id);
                        return (
                          <button
                            key={obj.id}
                            type="button"
                            onClick={() => onOpenStudentProfile?.(pupil.code, activeLesson.id)}
                            className="flex flex-col items-center gap-1 rounded-lg py-1 hover:bg-white dark:hover:bg-slate-700/60 transition-colors"
                            title={`Obj ${idx + 1}: ${obj.text}`}
                          >
                            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                              Obj {idx + 1}
                            </span>
                            <HeatmapRagCell
                              rating={rec?.currentRating}
                              verified={Boolean(rec?.verifiedGreen)}
                              levelledUp={Boolean(
                                rec && rec.initialRating !== 'green' && rec.currentRating === 'green'
                              )}
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Row 3: Quick Touch Actions */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {activeLesson.teachingAids ? (
                      <button
                        type="button"
                        onClick={() => handleQuickSendStarterAid(pupil.code, pupil.className)}
                        className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold transition-colors ${
                          sentAidCode === pupil.code
                            ? 'border-emerald-400 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                            : 'border-amber-300/80 bg-amber-50/70 text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200'
                        }`}
                      >
                        <Gift className="h-3.5 w-3.5" />
                        <span>{sentAidCode === pupil.code ? 'Sent!' : 'Aid'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenStudentProfile?.(pupil.code, activeLesson.id)}
                        className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 text-xs font-extrabold text-slate-700 dark:text-slate-200"
                      >
                        Profile
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        dataService.togglePupilLessonAbsent({
                          studentCode: pupil.code,
                          className: pupil.className,
                          unitId: activeUnit.id,
                          lesson: activeLesson,
                          absent: !isAbsent,
                        })
                      }
                      className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold transition-colors ${
                        isAbsent
                          ? 'border-amber-500 bg-amber-100 text-amber-950 dark:bg-amber-900/60 dark:text-amber-100'
                          : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <UserX className="h-3.5 w-3.5" />
                      <span>{isAbsent ? 'Present' : 'Absent'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openNoteModal(pupil.code)}
                      className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold transition-colors ${
                        teacherNote?.note || reflection
                          ? 'border-blue-500 bg-strand-systems-tint text-strand-systems-deep dark:bg-blue-950/60 dark:text-blue-200'
                          : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Note</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop & Tablet AfL Table (>= 768px) with solid dark-mode sticky backgrounds */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <th className="sticky left-0 z-10 bg-slate-100 dark:bg-slate-800 px-3.5 py-2.5 min-w-[155px] shadow-[2px_0_4px_-2px_rgba(15,23,42,0.1)]">
                    Pupil
                  </th>
                  {activeLesson.objectives.map((obj, idx) => (
                    <th key={obj.id} className="px-2 py-2.5 text-center w-[76px]" title={obj.text}>
                      <span className="inline-flex items-center justify-center rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-0.5 text-xs font-extrabold text-slate-700 dark:text-slate-200">
                        Obj {idx + 1}
                      </span>
                    </th>
                  ))}
                  <th className="px-2.5 py-2.5 text-center whitespace-nowrap">First / Best</th>
                  <th className="px-2.5 py-2.5 min-w-[130px]">AfL Status</th>
                  <th className="xl:sticky xl:right-0 z-10 bg-slate-100 dark:bg-slate-800 px-3 py-2.5 text-right whitespace-nowrap xl:shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.1)]">
                    Quick Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {displayedPupils.map((pupil) => {
                  const pupilLessonAssessments = db.assessments.filter(
                    (a) => a.studentCode === pupil.code && a.lessonId === activeLesson.id
                  );
                  const score = db.gameScores.find(
                    (s) => s.studentCode === pupil.code && s.lessonId === activeLesson.id
                  );
                  const isAbsent = pupilLessonAssessments.some((a) => a.absent);
                  const misconception = evaluateMisconception(pupilLessonAssessments, score);
                  const mentor = isLabMentor(pupilLessonAssessments, score);
                  const hasSilentHand = pupilLessonAssessments.some((a) => a.needsHelp && !a.absent);
                  const teacherNote = db.teacherNotes.find(
                    (n) => n.studentCode === pupil.code && n.unitId === activeUnit.id
                  );
                  const reflection = pupilLessonAssessments.find((a) => a.reflection)?.reflection;
                  const stickyCellBg = isAbsent
                    ? 'bg-slate-50 dark:bg-slate-800/90'
                    : 'bg-white dark:bg-slate-900';

                  return (
                    <tr
                      key={pupil.code}
                      className={`transition-colors ${
                        isAbsent
                          ? 'bg-slate-50 dark:bg-slate-800/60 text-slate-400'
                          : 'bg-white dark:bg-slate-900 hover:bg-slate-50/80 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <td
                        className={`sticky left-0 z-10 ${stickyCellBg} px-3.5 py-2.5 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.08)]`}
                      >
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenStudentProfile?.(pupil.code, activeLesson.id)}
                            className="font-semibold text-slate-900 hover:text-strand-systems hover:underline text-xs sm:text-sm whitespace-nowrap text-left"
                            title="Open complete Teacher Pupil Profile"
                          >
                            {pupil.displayName}
                          </button>
                          {hasSilentHand && (
                            <button
                              type="button"
                              onClick={() => onOpenStudentProfile?.(pupil.code, activeLesson.id)}
                              className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-strand-media text-white animate-pulse shrink-0 hover:bg-strand-media"
                              title="Silent Hand raised — click to open pupil profile"
                            >
                              <Hand className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs text-slate-400 tabular-nums">
                            {pupil.code}
                          </span>
                          {(() => {
                            const prog =
                              db.settings.schedule.pupilGamification?.[pupil.code]
                                ?.lessonStepsCompleted?.[activeLesson.id];
                            const step = prog?.currentJourneyStep;
                            if (!step && !prog?.journeyCompletedAt) return null;
                            const isDone = Boolean(prog?.journeyCompletedAt) || step === 6;
                            return (
                              <span
                                className={`inline-flex items-center rounded px-1.5 py-0.5 font-mono text-xs font-extrabold ${
                                  isDone
                                    ? 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                                    : 'bg-blue-50 text-strand-systems-deep border border-blue-200'
                                }`}
                                title={
                                  isDone
                                    ? 'Completed all 6 sequenced lesson steps'
                                    : `Currently on sequenced step ${step} of 6`
                                }
                              >
                                {isDone ? 'Done ✓' : `Step ${step}/6`}
                              </span>
                            );
                          })()}
                        </div>
                      </td>

                      {/* Today's 3 Objectives RAG cells */}
                      {activeLesson.objectives.map((obj) => {
                        const rec = pupilLessonAssessments.find((a) => a.objectiveId === obj.id);
                        return (
                          <td key={obj.id} className="px-2 py-2.5 text-center">
                            {isAbsent ? (
                              <span className="text-xs text-slate-400">Absent</span>
                            ) : (
                              <HeatmapRagCell
                                rating={rec?.currentRating}
                                verified={Boolean(rec?.verifiedGreen)}
                                levelledUp={Boolean(
                                  rec && rec.initialRating !== 'green' && rec.currentRating === 'green'
                                )}
                              />
                            )}
                          </td>
                        );
                      })}

                      {/* Mini-Game First% / Best% */}
                      <td className="px-2.5 py-2.5 text-center tabular-nums">
                        {isAbsent ? (
                          <span className="text-xs text-slate-400">—</span>
                        ) : score ? (
                          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                            <span>{score.firstScorePct}%</span>
                            <span className="text-slate-400">/</span>
                            <span
                              className={
                                score.bestScorePct >= 80
                                  ? 'text-emerald-700'
                                  : score.bestScorePct < 60
                                    ? 'text-strand-media-deep'
                                    : 'text-amber-800'
                              }
                            >
                              {score.bestScorePct}%
                            </span>
                            {score.exceedingComplete && (
                              <Diamond
                                className="h-3.5 w-3.5 text-strand-systems"
                                aria-label="Exceeding Boss Challenge complete"
                              />
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 whitespace-nowrap">Not played</span>
                        )}
                      </td>

                      {/* Auto-Flagged Status Badges */}
                      <td className="px-2.5 py-2.5">
                        <div className="flex flex-wrap items-center gap-1">
                          {isAbsent && (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                              Catch-Up
                            </span>
                          )}
                          {misconception.flagged && (
                            <span
                              title={misconception.label}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800"
                            >
                              <AlertTriangle className="h-3 w-3 text-amber-600 shrink-0" />
                              Misconception
                            </span>
                          )}
                          {mentor && (
                            <span
                              title="Verified Green + Exceeding Boss Challenge complete — ready to help peers"
                              className="inline-flex items-center gap-1 rounded-lg exceeding-gradient px-2 py-0.5 text-xs font-semibold shadow-xs"
                            >
                              <ShieldCheck className="h-3 w-3 shrink-0" />
                              Lab Mentor
                            </span>
                          )}
                          {(() => {
                            const latestBeh = (db.settings.schedule.behaviourRecords ?? []).find(
                              (b) => b.studentCode === pupil.code
                            );
                            if (!latestBeh) return null;
                            const bMeta = BEHAVIOUR_LEVEL_META[latestBeh.level];
                            return (
                              <span
                                title={`${bMeta.label}: ${latestBeh.category}`}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs font-bold ${bMeta.pillCls}`}
                              >
                                <span className={`h-1.5 w-1.5 rounded-full ${bMeta.dotCls}`} />
                                {bMeta.shortLabel}
                              </span>
                            );
                          })()}
                          {!isAbsent && !misconception.flagged && !mentor && (
                            <span className="text-xs text-slate-400 whitespace-nowrap">
                              {score ? 'On track' : 'In progress'}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Quick Actions: Send Help Aid, Absent Toggle & Quick Note */}
                      <td
                        className={`xl:sticky xl:right-0 z-10 ${stickyCellBg} px-3 py-2.5 text-right xl:shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.08)]`}
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          {activeLesson.teachingAids && (
                            <button
                              type="button"
                              onClick={() => handleQuickSendStarterAid(pupil.code, pupil.className)}
                              title="Send this lesson’s Starter Help Sheet straight to this pupil’s portal"
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                                sentAidCode === pupil.code
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                  : 'border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-100'
                              }`}
                            >
                              <Gift className="h-3 w-3" />
                              {sentAidCode === pupil.code ? 'Sent!' : 'Aid'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              dataService.togglePupilLessonAbsent({
                                studentCode: pupil.code,
                                className: pupil.className,
                                unitId: activeUnit.id,
                                lesson: activeLesson,
                                absent: !isAbsent,
                              })
                            }
                            title={isAbsent ? 'Mark pupil present' : 'Mark pupil absent (Catch-Up)'}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                              isAbsent
                                ? 'border-amber-500 bg-amber-100 text-amber-950 hover:bg-amber-200'
                                : 'border-slate-300 bg-slate-100 text-slate-800 hover:border-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            <UserX className="h-3 w-3" />
                            Absent
                          </button>

                          <button
                            type="button"
                            onClick={() => openNoteModal(pupil.code)}
                            title={
                              teacherNote?.note
                                ? `Teacher Note: ${teacherNote.note}`
                                : 'Add observation note'
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                              teacherNote?.note || reflection
                                ? 'border-blue-500 bg-strand-systems-tint text-strand-systems-deep hover:bg-blue-200'
                                : 'border-slate-300 bg-slate-100 text-slate-800 hover:border-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            <MessageSquare className="h-3 w-3" />
                            Note
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
          )}
        </div>
      )}

      {/* ======================== LIVE PLENARY INSIGHTS & MISCONCEPTION BREAKDOWN ======================== */}
      {!projectorMode && teacherViewMode === 'plenary' && activeLesson && activeUnit && plenaryInsights && (
        <section className="studio-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-strand-systems-tint text-strand-systems-deep shrink-0">
                <Lightbulb className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Live Plenary Insights &amp; Misconception Breakdown
                </h2>
                <p className="text-xs text-slate-500">
                  Auto-synthesised from {selectedClass}’s live ratings, {getGameTypeLabel(activeLesson.gameType)} scores, and exit reflections.
                </p>
              </div>
            </div>

            {plenaryInsights.reflections.length > 0 && (
              <button
                type="button"
                onClick={() => setAnonymiseReflections((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  anonymiseReflections
                    ? 'border-strand-systems-deep bg-strand-systems text-white hover:bg-strand-systems-deep'
                    : 'border-slate-400 bg-slate-100 text-slate-900 hover:border-slate-700 hover:bg-slate-200'
                }`}
              >
                <EyeOff className="h-3.5 w-3.5" />
                {anonymiseReflections ? 'Names Hidden (Board Safe)' : 'Anonymise Reflections'}
              </button>
            )}
          </div>

          <div className="p-6 space-y-5">
            {/* 2-Minute Plenary Talking Point */}
            <div className="rounded-xl border border-blue-200/80 bg-strand-systems-tint/50 p-4">
              <div className="text-xs font-bold text-strand-systems-deep">
                Suggested 2-Minute Plenary Talking Point
              </div>
              <p className="mt-1.5 text-sm font-medium leading-relaxed text-slate-900">
                {plenaryInsights.talkingPoint}
              </p>
            </div>

            {/* Diagnostic Metric Strip */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {/* Hardest Objective */}
              <div className="studio-panel p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <Target className="h-3.5 w-3.5 text-strand-media" />
                    Hardest Objective
                  </span>
                  {plenaryInsights.hardestObjective && (
                    <span className="font-mono font-bold text-strand-media-deep tabular-nums">
                      {plenaryInsights.hardestObjective.redAndAmberPct}% R/A
                    </span>
                  )}
                </div>
                {plenaryInsights.hardestObjective ? (
                  <>
                    <div className="text-sm font-semibold text-slate-900 leading-snug">
                      Obj {plenaryInsights.hardestObjective.number}:{' '}
                      {plenaryInsights.hardestObjective.text}
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {plenaryInsights.hardestObjective.redCount} Red ·{' '}
                      {plenaryInsights.hardestObjective.amberCount} Amber
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-slate-500">
                    Waiting for pupil objective ratings on this lesson.
                  </p>
                )}
              </div>

              {/* Confidence vs Reality Split */}
              <div className="studio-panel p-4 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  Confidence vs Reality Alerts
                </div>
                <div className="flex items-baseline gap-4 pt-1 tabular-nums">
                  <div>
                    <div className="font-mono text-2xl font-extrabold text-amber-800">
                      {plenaryInsights.overconfidentCount}
                    </div>
                    <div className="text-xs font-medium text-slate-500">
                      Overconfident (Green / &lt;60%)
                    </div>
                  </div>
                  <div className="h-8 w-px bg-slate-200" />
                  <div>
                    <div className="font-mono text-2xl font-extrabold text-strand-systems-deep">
                      {plenaryInsights.underconfidentCount}
                    </div>
                    <div className="text-xs font-medium text-slate-500">
                      Underconfident (Red / 85%+)
                    </div>
                  </div>
                </div>
              </div>

              {/* Class First -> Best Growth */}
              <div className="studio-panel p-4 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600" />
                  Diagnostic First → Best Growth
                </div>
                {plenaryInsights.averageFirstPct !== null && plenaryInsights.averageBestPct !== null ? (
                  <div className="pt-1 tabular-nums">
                    <div className="flex items-baseline gap-2 font-mono text-2xl font-extrabold text-slate-900">
                      <span>{plenaryInsights.averageFirstPct}%</span>
                      <span className="text-base text-slate-400">→</span>
                      <span className="text-emerald-700">{plenaryInsights.averageBestPct}%</span>
                    </div>
                    <div className="text-xs font-medium text-slate-500">
                      {plenaryInsights.averageBestPct - plenaryInsights.averageFirstPct >= 0
                        ? `+${plenaryInsights.averageBestPct - plenaryInsights.averageFirstPct}% average mastery lift after re-attempt`
                        : 'Initial diagnostic average'}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 pt-1">
                    No mini-game attempts submitted for this lesson yet.
                  </p>
                )}
              </div>
            </div>

            {/* Pupil Exit Reflections Feed */}
            {plenaryInsights.reflections.length > 0 && (
              <div className="space-y-2.5 border-t border-slate-100 pt-4">
                <div className="text-xs font-semibold text-slate-700">
                  Pupil Exit Reflections ({plenaryInsights.reflections.length})
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {plenaryInsights.reflections.map((ref, idx) => (
                    <div
                      key={ref.studentCode}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-xs text-slate-700"
                    >
                      <p className="leading-relaxed text-slate-800">“{ref.text}”</p>
                      <p className="mt-1.5 font-semibold text-slate-500">
                        — {anonymiseReflections ? `Pupil Voice #${idx + 1}` : ref.displayName}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}
      {!projectorMode && teacherViewMode === 'plenary' && (!activeLesson || !activeUnit || !plenaryInsights) && (
        <section className="studio-card p-5 space-y-1.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-strand-systems-tint text-strand-systems-deep shrink-0">
              <Lightbulb className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-ink-primary">
                Plenary Insights Waiting for Live Class Data
              </h2>
              <p className="text-xs text-ink-secondary">
                Select an active class and lesson or wait for pupils to submit ratings and exit reflections to synthesise your 2-minute plenary.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* ======================== SMART LAB MENTOR PAIRING DRAWER ======================== */}
      {showPairingDrawer && activeLesson && pairingPlan && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setShowPairingDrawer(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Smart Lab Pairing"
        >
          <div
            className="flex h-[100dvh] w-full max-w-xl flex-col bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 px-4 sm:px-6 py-3.5">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-strand-systems-deep">
                  <Users className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Smart Lab Pairing · {selectedClass}</span>
                </div>
                <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 truncate">
                  Lesson {activeLesson.lessonNumber}: {activeLesson.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowPairingDrawer(false)}
                aria-label="Close pairing drawer"
                className="studio-btn-secondary p-1.5 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 space-y-5">
              {/* 1:1 Lab Mentor Pairs */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-strand-systems-deep" />
                    1:1 Lab Mentor ↔ Peer Pairs
                  </h3>
                  <span className="font-mono text-xs font-semibold text-strand-systems-deep tabular-nums">
                    {pairingPlan.mentorPairs.length} pair{pairingPlan.mentorPairs.length === 1 ? '' : 's'}
                  </span>
                </div>

                {pairingPlan.mentorPairs.length === 0 ? (
                  <div className="studio-panel p-4 text-xs text-slate-600">
                    No Lab Mentors have completed the Exceeding Boss Challenge on this lesson yet. As soon as pupils earn Verified Green + Diamond, they appear here automatically for peer coaching.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {pairingPlan.mentorPairs.map(({ mentor, mentee, focusReason }) => (
                      <div
                        key={`${mentor.code}_${mentee.code}`}
                        className="rounded-xl border border-blue-200 bg-strand-systems-tint/40 p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-sm">
                            <span className="inline-flex items-center gap-1 rounded-lg exceeding-gradient px-2.5 py-0.5 text-xs font-semibold">
                              <ShieldCheck className="h-3 w-3" />
                              {mentor.displayName}
                            </span>
                            <span className="text-xs font-bold text-slate-400">↔</span>
                            <span className="font-bold text-slate-900">{mentee.displayName}</span>
                          </div>
                          <span className="font-mono text-xs text-slate-500">
                            {mentor.code} / {mentee.code}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          <strong className="text-slate-800">Coaching focus:</strong> {focusReason}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Teacher Guided Table */}
              <div className="space-y-3 border-t border-slate-100 pt-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Hand className="h-4 w-4 text-strand-media" />
                    {SCHOOL_INFO.teacherName}’s Guided Table
                  </h3>
                  <span className="font-mono text-xs font-semibold text-strand-media-deep tabular-nums">
                    {pairingPlan.guidedTable.length} pupil{pairingPlan.guidedTable.length === 1 ? '' : 's'}
                  </span>
                </div>

                {pairingPlan.guidedTable.length === 0 ? (
                  <div className="studio-panel p-4 text-xs text-slate-600">
                    No pupils are currently flagged for the Guided Table on this lesson.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {pairingPlan.guidedTable.map(({ student, reason }) => (
                      <div
                        key={student.code}
                        className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-strand-media-tint/60 px-4 py-3"
                      >
                        <div>
                          <div className="text-sm font-bold text-slate-900">{student.displayName}</div>
                          <div className="text-xs text-strand-media-deep">{reason}</div>
                        </div>
                        <span className="font-mono text-xs font-semibold text-slate-500 shrink-0">
                          {student.code}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Independent Stretch / Boss Challenge */}
              <div className="space-y-3 border-t border-slate-100 pt-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-emerald-600" />
                    Independent Stretch &amp; Computing Sprint
                  </h3>
                  <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                    {pairingPlan.independentStretch.length} pupil{pairingPlan.independentStretch.length === 1 ? '' : 's'}
                  </span>
                </div>

                {pairingPlan.independentStretch.length === 0 ? (
                  <div className="studio-panel p-4 text-xs text-slate-600">
                    All present pupils are currently placed in Mentor Pairs or the Guided Table.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {pairingPlan.independentStretch.map((pupil) => (
                      <span
                        key={pupil.code}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900"
                      >
                        <span>{pupil.displayName}</span>
                        <span className="font-mono text-xs text-emerald-700">{pupil.code}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="shrink-0 flex items-center justify-end border-t border-slate-200 bg-slate-50 px-4 sm:px-6 py-3">
              <button
                type="button"
                onClick={() => setShowPairingDrawer(false)}
                className="studio-btn-primary text-xs px-4 py-2"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Observation Note Modal */}
      {noteTargetPupil && activeUnit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-2 sm:p-4 backdrop-blur-xs"
          onClick={() => setNoteTargetCode(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Observation Note for ${noteTargetPupil.displayName}`}
        >
          <div
            className="studio-card flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden p-4 sm:p-6 overflow-y-auto overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                  Observation Note — {noteTargetPupil.displayName}
                </h3>
                <p className="text-xs text-slate-500 truncate">
                  {activeUnit.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNoteTargetCode(null)}
                aria-label="Close note modal"
                className="studio-btn-secondary p-1.5 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {noteTargetReflection && (
              <div className="studio-panel mt-4 px-4 py-3 text-xs text-slate-700">
                <span className="font-semibold text-slate-900">Pupil’s Exit Reflection: </span>“
                {noteTargetReflection}”
              </div>
            )}

            <div className="mt-4">
              <label htmlFor="quick-teacher-note" className="block text-xs font-semibold text-slate-700">
                Teacher Observation ({SCHOOL_INFO.teacherName})
              </label>
              <textarea
                id="quick-teacher-note"
                rows={4}
                placeholder="e.g., Debugged count-controlled loop independently and supported partner calmly…"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                className="studio-input mt-1.5 w-full bg-white"
              />
            </div>

            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setNoteTargetCode(null)}
                className="studio-btn-secondary"
              >
                Cancel
              </button>
              <button type="button" onClick={handleSaveNote} className="studio-btn-primary">
                Save Note
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function HeatmapRagCell({
  rating,
  verified,
  levelledUp,
}: {
  rating: RagRating | undefined;
  verified: boolean;
  levelledUp: boolean;
}) {
  if (!rating) {
    return (
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-300">
        —
      </span>
    );
  }

  const map = {
    red: { cls: 'bg-strand-media text-white', symbol: '?', title: 'Red — Needs help' },
    amber: { cls: 'bg-amber-400 text-slate-950', symbol: '~', title: 'Amber — Getting there' },
    green: { cls: 'bg-emerald-500 text-white', symbol: '✓', title: 'Green — Got it' },
  }[rating];

  return (
    <div className="inline-flex flex-col items-center gap-0.5">
      <span
        title={`${map.title}${verified ? ' (Verified Green 80%+)' : ''}${levelledUp ? ' · Levelled Up!' : ''}`}
        className={`inline-flex h-8 w-8 items-center justify-center rounded-full font-mono text-sm font-bold shadow-xs ${map.cls} ${
          verified ? 'verified-gold-ring' : ''
        }`}
      >
        {map.symbol}
      </span>
      {verified && (
        <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-800">
          <Award className="h-2.5 w-2.5 text-amber-500" />
          Verified
        </span>
      )}
    </div>
  );
}
