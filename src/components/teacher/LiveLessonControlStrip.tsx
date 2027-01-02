import { Bell, Check, ChevronDown, ChevronUp, Clock, Eye, Hand, Lock, ShieldCheck, Star, Unlock, Users, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SAMPLE_STUDENT_CODES } from '../../data/seedData';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { TeacherPlatformControls } from '../../types/afl';
import { formatClassDisplayName } from '../../utils/classHouseNames';
import {
  createSpotlightLock,
  getNudgeCooldownStatus,
  getStarAwardCooldownStatus,
  isPupilPresenceActive,
  scheduleSpotlightLockAutoExpiry,
  sortStagePopoverPupils,
  triggerWrapUpShortcut,
  type LessonStageNumber,
  type LivePupilPresenceRecord,
  type SpotlightLockState,
} from '../../utils/liveClassroomControls';
import { magicSoundFx } from '../../utils/magicSoundFx';
import {
  resolveClassCurrentLesson,
  resolveLiveRoomTimetableState,
} from '../../utils/timetableLessonResolver';
import { PrismSelect } from '../shared/PrismSelect';

export type LessonStageFilter = 'mission' | 'explore' | 'build' | 'check';

const SPOTLIGHT_STORAGE_PREFIX = 'mycomputing_spotlight_lock_v1_';

const NUDGE_PRESETS = [
  'Check your hint',
  'Move to Quick Check',
  'Eyes on the board',
] as const;

function formatSpotlightCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function savePersistedSpotlightLock(lock: SpotlightLockState): void {
  try {
    window.localStorage.setItem(`${SPOTLIGHT_STORAGE_PREFIX}${lock.className}`, JSON.stringify(lock));
  } catch {
    // Ignore storage quota / privacy-mode errors
  }
}

function clearPersistedSpotlightLock(className: string): void {
  try {
    window.localStorage.removeItem(`${SPOTLIGHT_STORAGE_PREFIX}${className}`);
  } catch {
    // Ignore storage errors
  }
}

function loadPersistedSpotlightLock(className: string): SpotlightLockState | null {
  try {
    const raw = window.localStorage.getItem(`${SPOTLIGHT_STORAGE_PREFIX}${className}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SpotlightLockState>;
    if (
      parsed.className !== className ||
      typeof parsed.lockedStage !== 'number' ||
      typeof parsed.expiresAtMs !== 'number' ||
      typeof parsed.lockedAtMs !== 'number'
    ) {
      return null;
    }
    return {
      className: parsed.className,
      lockedStage: Math.max(1, Math.min(5, parsed.lockedStage)) as LessonStageNumber,
      lockedAtMs: parsed.lockedAtMs,
      expiresAtMs: parsed.expiresAtMs,
      mode: parsed.mode === 'wrap-up' ? 'wrap-up' : 'spotlight',
    };
  } catch {
    return null;
  }
}

interface LiveLessonControlStripProps {
  teacherId?: string;
  isAdmin: boolean;
  assignedClasses: string[];
  selectedClass?: string;
  stepFilter?: LessonStageFilter | null;
  spotlightFocusNonce?: number;
  onSelectClass?: (className: string, isFollowingTimetable: boolean) => void;
  onSelectStepFilter?: (filter: LessonStageFilter | null) => void;
  onJumpToHeatmap?: (className: string, filter?: LessonStageFilter | null) => void;
  onFlashToast?: (msg: string) => void;
}

type HoldStepOption = {
  id: NonNullable<TeacherPlatformControls['guidedStepPacing']>;
  label: string;
  mobileLabel: string;
  title: string;
};

const HOLD_OPTIONS: HoldStepOption[] = [
  {
    id: 'self-paced',
    label: 'Self-Paced',
    mobileLabel: 'Self-Paced (Free Navigation)',
    title: 'Self-Paced — Pupils can move freely through all 4 steps',
  },
  {
    id: 'step-1',
    label: 'Hold Mission',
    mobileLabel: 'Mission',
    title: 'Hold Step 1 · Mission & WALT',
  },
  {
    id: 'step-2',
    label: 'Hold Explore',
    mobileLabel: 'Explore',
    title: 'Hold Step 2 · Explore & Vocab',
  },
  {
    id: 'step-3',
    label: 'Hold Build',
    mobileLabel: 'Build',
    title: 'Hold Step 3 · Build & Practice',
  },
  {
    id: 'step-4',
    label: 'Hold Check',
    mobileLabel: 'Check',
    title: 'Hold Step 4 · Quick Check & AfL',
  },
];

export function LiveLessonControlStrip({
  teacherId = 'super_admin_primary',
  isAdmin,
  assignedClasses,
  selectedClass: syncedSelectedClass,
  stepFilter = null,
  spotlightFocusNonce = 0,
  onSelectClass,
  onSelectStepFilter,
  onJumpToHeatmap,
  onFlashToast,
}: LiveLessonControlStripProps) {
  const db = useAfLDatabase();
  const [now, setNow] = useState<Date>(() => new Date());
  const [isFollowingTimetable, setIsFollowingTimetable] = useState<boolean>(true);
  const [mobileExpanded, setMobileExpanded] = useState<boolean>(false);
  const [queueOpen, setQueueOpen] = useState<boolean>(false);
  const [selectedNudgePreset, setSelectedNudgePreset] = useState<string>(NUDGE_PRESETS[0]);
  const [nudgeCooldowns, setNudgeCooldowns] = useState<Record<string, number>>({});
  const [starCooldowns, setStarCooldowns] = useState<Record<string, number>>({});
  const effectiveNudgeCooldowns = useMemo(() => {
    const merged: Record<string, number> = { ...nudgeCooldowns };
    const persisted = db.settings.schedule.livePupilNudges ?? {};
    for (const [code, entry] of Object.entries(persisted)) {
      if (typeof entry?.sentAtMs === 'number') {
        merged[code] = Math.max(merged[code] ?? 0, entry.sentAtMs);
      }
    }
    return merged;
  }, [nudgeCooldowns, db.settings.schedule.livePupilNudges]);
  const effectiveStarCooldowns = useMemo(() => {
    const merged: Record<string, number> = { ...starCooldowns };
    const persisted = db.settings.schedule.liveStarAwards ?? {};
    for (const [code, entry] of Object.entries(persisted)) {
      if (typeof entry?.awardedAtMs === 'number') {
        merged[code] = Math.max(merged[code] ?? 0, entry.awardedAtMs);
      }
    }
    return merged;
  }, [starCooldowns, db.settings.schedule.liveStarAwards]);
  const [tickMs, setTickMs] = useState<number>(() => Date.now());
  const spotlightTimerCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      spotlightTimerCleanupRef.current?.();
      spotlightTimerCleanupRef.current = null;
    };
  }, []);

  const hasRealStudents = useMemo(
    () => db.students.some((s) => s.active && !SAMPLE_STUDENT_CODES.has(s.code)),
    [db.students]
  );

  const visibleStudents = useMemo(
    () =>
      db.students.filter(
        (s) => s.active && (!hasRealStudents || !SAMPLE_STUDENT_CODES.has(s.code))
      ),
    [db.students, hasRealStudents]
  );

  const availableClasses = useMemo(() => {
    const all = Array.from(new Set(visibleStudents.map((s) => s.className))).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true })
    );
    if (!isAdmin && assignedClasses.length > 0) {
      const scoped = all.filter((c) => assignedClasses.includes(c));
      return scoped.length > 0 ? scoped : [...assignedClasses].sort();
    }
    return all;
  }, [visibleStudents, isAdmin, assignedClasses]);

  const [internalSelectedClass, setInternalSelectedClass] = useState<string>(() => {
    if (syncedSelectedClass) return syncedSelectedClass;
    if (assignedClasses.length > 0) return assignedClasses[0];
    return availableClasses[0] ?? '3A';
  });

  const timetableState = useMemo(
    () =>
      resolveLiveRoomTimetableState({
        db,
        teacherId,
        isAdmin,
        assignedClasses,
        selectedClass: syncedSelectedClass || internalSelectedClass,
        now,
      }),
    [db, teacherId, isAdmin, assignedClasses, syncedSelectedClass, internalSelectedClass, now]
  );

  useEffect(() => {
    if (syncedSelectedClass && availableClasses.includes(syncedSelectedClass)) {
      if (internalSelectedClass !== syncedSelectedClass) {
        setInternalSelectedClass(syncedSelectedClass);
      }
      return;
    }
    const suggested = timetableState.timetableSuggestedClass;
    if (isFollowingTimetable && suggested && availableClasses.includes(suggested)) {
      if (internalSelectedClass !== suggested) {
        setInternalSelectedClass(suggested);
      }
      return;
    }
    if (availableClasses.length > 0 && !availableClasses.includes(internalSelectedClass)) {
      setInternalSelectedClass(availableClasses[0]);
    }
  }, [
    syncedSelectedClass,
    availableClasses,
    internalSelectedClass,
    isFollowingTimetable,
    timetableState.timetableSuggestedClass,
  ]);

  const selectedClass =
    syncedSelectedClass && availableClasses.includes(syncedSelectedClass)
      ? syncedSelectedClass
      : availableClasses.includes(internalSelectedClass)
        ? internalSelectedClass
        : availableClasses[0] ?? internalSelectedClass;

  const effectiveControls = useMemo(
    () => dataService.getEffectiveControlsForClass(selectedClass),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.settings.schedule.teacherControls, selectedClass]
  );

  const activePacing = effectiveControls.guidedStepPacing ?? 'self-paced';
  const pushedSignal = db.settings.schedule.pushedFocusSignal ?? null;
  const isWrapUpActive =
    pushedSignal?.mode === 'wrap-up' &&
    (!pushedSignal.className || pushedSignal.className === selectedClass);
  const isEyesFrontActive =
    pushedSignal?.mode === 'eyes-front' &&
    (!pushedSignal.className || pushedSignal.className === selectedClass);
  const isStretchBreakActive =
    pushedSignal?.mode === 'stretch-break' &&
    (!pushedSignal.className || pushedSignal.className === selectedClass) &&
    (!pushedSignal.expiresAt || Date.parse(pushedSignal.expiresAt) > Date.now());

  const syncedSpotlightLock = db.settings.schedule.liveSpotlightLocks?.[selectedClass] ?? null;
  const activeSpotlightLock: SpotlightLockState | null = useMemo(() => {
    if (syncedSpotlightLock) {
      return {
        className: syncedSpotlightLock.className,
        lockedStage: Math.max(1, Math.min(5, syncedSpotlightLock.lockedStage)) as LessonStageNumber,
        lockedAtMs: syncedSpotlightLock.lockedAtMs,
        expiresAtMs: syncedSpotlightLock.expiresAtMs,
        mode: syncedSpotlightLock.mode === 'wrap-up' ? 'wrap-up' : 'spotlight',
      };
    }
    return loadPersistedSpotlightLock(selectedClass);
  }, [syncedSpotlightLock, selectedClass]);

  const hasActiveCountdown = Boolean(
    activeSpotlightLock && (activePacing !== 'self-paced' || isWrapUpActive)
  );

  useEffect(() => {
    if (!queueOpen && !hasActiveCountdown) return;
    setTickMs(Date.now());
    const id = window.setInterval(() => setTickMs(Date.now()), 1_000);
    return () => window.clearInterval(id);
  }, [queueOpen, hasActiveCountdown]);

  const classMetrics = useMemo(() => {
    const classStudents = visibleStudents.filter((s) => s.className === selectedClass);
    const total = classStudents.length;
    const classState = db.classStates.find((c) => c.className === selectedClass);
    const resolvedLesson = resolveClassCurrentLesson(db, selectedClass, now);
    const activeLessonId = resolvedLesson?.lesson?.id ?? classState?.activeLessonId ?? null;

    let step1 = 0;
    let step2 = 0;
    let step3 = 0;
    let step4OrDone = 0;

    const gamMap = db.settings.schedule.pupilGamification ?? {};
    const nowMs = now.getTime();
    const presenceRecords: LivePupilPresenceRecord[] = [];
    for (const st of classStudents) {
      const lessonSteps = activeLessonId
        ? gamMap[st.code]?.lessonStepsCompleted?.[activeLessonId]
        : undefined;
      const rawStep = lessonSteps?.currentJourneyStep ?? 1;
      const clampedStage = Math.max(1, Math.min(5, rawStep)) as LessonStageNumber;
      const completed = Boolean(lessonSteps?.journeyCompletedAt);
      const pupilLessonAssessments = db.assessments.filter(
        (a) =>
          a.studentCode === st.code &&
          (!activeLessonId || a.lessonId === activeLessonId) &&
          !a.absent
      );
      const hasObjectives = pupilLessonAssessments.length > 0;
      const openHelpAssessments = db.assessments.filter(
        (a) => a.studentCode === st.code && a.needsHelp && !a.absent
      );
      const needsHelp = openHelpAssessments.length > 0;
      const helpRaisedAt = needsHelp
        ? Math.min(
            ...openHelpAssessments
              .map((a) => Date.parse(a.updatedAt || ''))
              .filter((ms) => Number.isFinite(ms))
          )
        : null;
      const lastUpdatedCandidates = [
        Date.parse(lessonSteps?.journeyCompletedAt || ''),
        ...pupilLessonAssessments.map((a) => Date.parse(a.updatedAt || '')),
        ...openHelpAssessments.map((a) => Date.parse(a.updatedAt || '')),
      ].filter((ms) => Number.isFinite(ms));
      const latestMs =
        lastUpdatedCandidates.length > 0 ? Math.max(...lastUpdatedCandidates) : NaN;
      const lastSeenAtMs = Number.isFinite(latestMs) ? latestMs : nowMs;
      const isRecentOrNoTimestamp =
        !Number.isFinite(latestMs) || isPupilPresenceActive({ lastSeenAtMs: latestMs }, nowMs);

      presenceRecords.push({
        studentCode: st.code,
        displayName: st.displayName,
        className: st.className,
        stage: clampedStage,
        lastSeenAtMs,
        needsHelp,
        helpRaisedAt: Number.isFinite(helpRaisedAt) ? helpRaisedAt : null,
      });

      if (!isRecentOrNoTimestamp) continue;

      if (completed || rawStep >= 4 || hasObjectives) {
        step4OrDone += 1;
      } else if (rawStep === 3 || lessonSteps?.proofOfMakingBuilt) {
        step3 += 1;
      } else if (rawStep === 2 || lessonSteps?.slidesViewed) {
        step2 += 1;
      } else {
        step1 += 1;
      }
    }

    const silentHands = presenceRecords.filter((p) => p.needsHelp).length;
    const sortedQueuePupils = sortStagePopoverPupils(
      presenceRecords.map((p) =>
        p.needsHelp ? { ...p, lastSeenAtMs: nowMs } : p
      ),
      selectedClass,
      { nowMs }
    );
    const activeHeadcount = step1 + step2 + step3 + step4OrDone;
    const activeOrStarted = step2 + step3 + step4OrDone;
    const completionPct = activeHeadcount > 0 ? Math.round((step4OrDone / activeHeadcount) * 100) : 0;

    return {
      total,
      activeHeadcount,
      step1,
      step2,
      step3,
      step4OrDone,
      activeOrStarted,
      completionPct,
      silentHands,
      sortedQueuePupils,
    };
  }, [db, visibleStudents, selectedClass, now]);

  // Rehydrate & resume any synced or persisted 20-minute Spotlight Lock countdown
  useEffect(() => {
    if (availableClasses.length === 0) return;
    const activeLock = syncedSpotlightLock ?? loadPersistedSpotlightLock(selectedClass);
    if (!activeLock) return;
    const normalizedLock: SpotlightLockState = {
      className: activeLock.className,
      lockedStage: Math.max(1, Math.min(5, activeLock.lockedStage)) as LessonStageNumber,
      lockedAtMs: activeLock.lockedAtMs,
      expiresAtMs: activeLock.expiresAtMs,
      mode: activeLock.mode === 'wrap-up' ? 'wrap-up' : 'spotlight',
    };
    if (Date.now() >= normalizedLock.expiresAtMs) {
      clearPersistedSpotlightLock(selectedClass);
      dataService.clearLiveSpotlightLock(selectedClass);
      if (activePacing !== 'self-paced') {
        dataService.updateTeacherControls({ guidedStepPacing: 'self-paced' }, selectedClass);
        if (normalizedLock.mode === 'wrap-up') {
          dataService.clearFocusSignal();
        }
        onFlashToast?.(
          `Previous Spotlight Lock expired while away — Class ${selectedClass} returned to Self-Paced mode.`
        );
      }
      return;
    }
    if (activePacing === 'self-paced' && !isWrapUpActive) {
      clearPersistedSpotlightLock(selectedClass);
      dataService.clearLiveSpotlightLock(selectedClass);
      return;
    }
    savePersistedSpotlightLock(normalizedLock);
    spotlightTimerCleanupRef.current?.();
    spotlightTimerCleanupRef.current = scheduleSpotlightLockAutoExpiry(normalizedLock, () => {
      clearPersistedSpotlightLock(normalizedLock.className);
      dataService.clearLiveSpotlightLock(normalizedLock.className);
      dataService.updateTeacherControls({ guidedStepPacing: 'self-paced' }, normalizedLock.className);
      if (normalizedLock.mode === 'wrap-up') {
        dataService.clearFocusSignal();
      }
      onFlashToast?.(
        `Spotlight Lock auto-expired after 20 minutes — Class ${normalizedLock.className} returned to Self-Paced mode.`
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    selectedClass,
    activePacing,
    isWrapUpActive,
    syncedSpotlightLock?.expiresAtMs,
    syncedSpotlightLock?.lockedStage,
    syncedSpotlightLock?.mode,
    availableClasses.length,
  ]);

  if (availableClasses.length === 0) return null;

  const armSpotlightAutoExpiry = (lock: SpotlightLockState) => {
    savePersistedSpotlightLock(lock);
    dataService.setLiveSpotlightLock(lock);
    setTickMs(Date.now());
    spotlightTimerCleanupRef.current?.();
    spotlightTimerCleanupRef.current = scheduleSpotlightLockAutoExpiry(lock, () => {
      clearPersistedSpotlightLock(lock.className);
      dataService.clearLiveSpotlightLock(lock.className);
      dataService.updateTeacherControls({ guidedStepPacing: 'self-paced' }, lock.className);
      if (lock.mode === 'wrap-up') {
        dataService.clearFocusSignal();
      }
      onFlashToast?.(
        `Spotlight Lock auto-expired after 20 minutes — Class ${lock.className} returned to Self-Paced mode.`
      );
    });
  };

  const handleHoldPacing = (next: HoldStepOption['id']) => {
    magicSoundFx.playToggle(next !== 'self-paced');
    dataService.updateTeacherControls({ guidedStepPacing: next }, selectedClass);
    if (next === 'self-paced') {
      clearPersistedSpotlightLock(selectedClass);
      dataService.clearLiveSpotlightLock(selectedClass);
      spotlightTimerCleanupRef.current?.();
      spotlightTimerCleanupRef.current = null;
    } else {
      const parsedStage = Math.max(
        1,
        Math.min(5, Number(next.replace('step-', '')) || 1)
      ) as LessonStageNumber;
      armSpotlightAutoExpiry(createSpotlightLock(selectedClass, parsedStage));
    }
    const chosen = HOLD_OPTIONS.find((o) => o.id === next);
    onFlashToast?.(
      next === 'self-paced'
        ? `Class ${selectedClass} unlocked to Self-Paced mode.`
        : `Class ${selectedClass} held on ${chosen?.title.replace('Hold ', '') ?? next} (auto-unlocks in 20m).`
    );
  };

  const handleWrapUpLock = () => {
    magicSoundFx.playToggle(!isWrapUpActive);
    if (isWrapUpActive) {
      clearPersistedSpotlightLock(selectedClass);
      dataService.clearLiveSpotlightLock(selectedClass);
      spotlightTimerCleanupRef.current?.();
      spotlightTimerCleanupRef.current = null;
      dataService.clearFocusSignal();
      dataService.updateTeacherControls({ guidedStepPacing: 'self-paced' }, selectedClass);
      onFlashToast?.(`Wrap-Up Lock released for Class ${selectedClass}.`);
      return;
    }
    const wrapUp = triggerWrapUpShortcut(selectedClass);
    dataService.updateTeacherControls({ guidedStepPacing: wrapUp.guidedStepPacing }, selectedClass);
    dataService.pushFocusSignal({
      mode: 'wrap-up',
      className: selectedClass,
      allowAtHome: false,
    });
    armSpotlightAutoExpiry(wrapUp.lock);
    onFlashToast?.(
      `Wrap-Up Lock active for ${selectedClass}: pupils jumped to Stage 4 Traffic Light AfL (auto-unlocks in 20m).`
    );
  };

  const handleTriggerClassStretch = () => {
    if (!magicSoundFx.isMuted()) {
      magicSoundFx.playToggle(!isStretchBreakActive);
    }
    if (isStretchBreakActive) {
      dataService.clearFocusSignal();
      onFlashToast?.(`Class Stretch ended early for ${selectedClass}.`);
      return;
    }
    const expiresAt = new Date(Date.now() + 30 * 1000).toISOString();
    dataService.pushFocusSignal({
      mode: 'stretch-break',
      className: selectedClass,
      expiresAt,
      allowAtHome: false,
    });
    onFlashToast?.(
      `20-20-20 Class Stretch launched for ${selectedClass}! Pupils earn +5 XP when complete.`
    );
  };

  const handleSendNudge = (studentCode: string, displayName: string) => {
    const message = selectedNudgePreset || NUDGE_PRESETS[0];
    const res = dataService.sendLivePupilNudge(
      studentCode,
      message,
      effectiveNudgeCooldowns
    );
    setNudgeCooldowns(res.cooldownMap);
    if (res.sent) {
      magicSoundFx.playToggle(true);
      onFlashToast?.(`Sent "${message}" nudge to ${displayName}.`);
    } else if (res.blockedByCooldown) {
      onFlashToast?.(
        `Please wait ${Math.ceil(res.remainingMs / 1000)}s before nudging ${displayName} again.`
      );
    }
  };

  const handleAwardStar = (studentCode: string, displayName: string) => {
    const res = dataService.awardLivePupilStarXp(
      studentCode,
      'Brilliant Computing effort!',
      effectiveStarCooldowns
    );
    setStarCooldowns(res.state.lastAwardedAtByStudent);
    if (res.awarded) {
      magicSoundFx.playSaveSuccess();
      onFlashToast?.(`Awarded +10 XP Star Award to ${displayName} (${res.newTotalXp} XP).`);
    } else if (res.blockedByCooldown) {
      onFlashToast?.(
        `Star Award cooldown: wait ${Math.ceil(res.remainingMs / 1000)}s for ${displayName}.`
      );
    }
  };

  const handleLowerHand = (studentCode: string, displayName: string) => {
    dataService.clearAllPupilSilentHandsForStudent(studentCode);
    magicSoundFx.playToggle(false);
    onFlashToast?.(`Marked ${displayName} as helped and lowered hand.`);
  };

  const handleToggleEyesFront = () => {
    magicSoundFx.playToggle(!isEyesFrontActive);
    if (isEyesFrontActive) {
      dataService.clearFocusSignal();
      onFlashToast?.(`Cleared "Eyes on the board" signal for Class ${selectedClass}.`);
      return;
    }
    dataService.pushFocusSignal({
      mode: 'eyes-front',
      className: selectedClass,
      allowAtHome: false,
    });
    onFlashToast?.(`Sent "Eyes on the board" focus signal to Class ${selectedClass}.`);
  };

  const s1Pct = classMetrics.total ? (classMetrics.step1 / classMetrics.total) * 100 : 0;
  const s2Pct = classMetrics.total ? (classMetrics.step2 / classMetrics.total) * 100 : 0;
  const s3Pct = classMetrics.total ? (classMetrics.step3 / classMetrics.total) * 100 : 0;
  const s4Pct = classMetrics.total ? (classMetrics.step4OrDone / classMetrics.total) * 100 : 0;

  const activeHoldChoice = HOLD_OPTIONS.find((o) => o.id === activePacing);
  const spotlightRemainingMs =
    hasActiveCountdown && activeSpotlightLock
      ? Math.max(0, activeSpotlightLock.expiresAtMs - tickMs)
      : 0;
  const countdownLabel =
    hasActiveCountdown && activeSpotlightLock
      ? formatSpotlightCountdown(spotlightRemainingMs)
      : null;

  const [spotlightHighlighted, setSpotlightHighlighted] = useState(false);

  useEffect(() => {
    if (!spotlightFocusNonce) return;
    setMobileExpanded(true);
    setSpotlightHighlighted(true);
    const timer = window.setTimeout(() => setSpotlightHighlighted(false), 2400);
    return () => window.clearTimeout(timer);
  }, [spotlightFocusNonce]);

  return (
    <section
      id="live-lesson-control-strip"
      aria-label="Live Lesson Control Strip"
      className={`border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 sm:px-6 lg:px-8 py-2.5 no-print transition-all ${
        spotlightHighlighted ? 'ring-2 ring-inset ring-amber-500 bg-blue-50 dark:bg-blue-950/60' : ''
      }`}
    >
      {/* Mobile-Only (< sm) Sleek Header Strip with Compact State Pill & Expand Toggle */}
      <div className="flex sm:hidden items-center justify-between gap-2 pb-2 border-b border-slate-200/60 dark:border-slate-700/60 mb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-extrabold text-xs text-ink-primary truncate">
            {formatClassDisplayName(selectedClass)}
          </span>
          {activePacing !== 'self-paced' && (
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-1.5 py-0.5 text-xs font-black text-white shrink-0">
              <Lock className="h-3 w-3" />
              <span>{activeHoldChoice?.mobileLabel ?? 'Held'}</span>
            </span>
          )}
          {countdownLabel && (
            <span
              className="inline-flex items-center gap-1 rounded-md bg-slate-900 dark:bg-amber-400 px-1.5 py-0.5 font-mono text-xs font-black text-white dark:text-slate-950 tabular-nums shrink-0"
              aria-label={`Spotlight Lock expires in ${countdownLabel}`}
            >
              <Clock className="h-3 w-3" />
              <span>{countdownLabel}</span>
            </span>
          )}
          {isEyesFrontActive && (
            <span className="inline-flex items-center gap-1 rounded-md bg-strand-systems-deep px-1.5 py-0.5 text-xs font-black text-white shrink-0">
              <Eye className="h-3 w-3" />
              <span>Board</span>
            </span>
          )}
          {isWrapUpActive && (
            <span className="inline-flex items-center gap-1 rounded-md bg-strand-media px-1.5 py-0.5 text-xs font-black text-white shrink-0">
              <Clock className="h-3 w-3" />
              <span>Wrap-Up</span>
            </span>
          )}
        </div>
        <button
          type="button"
          data-custom-sfx="true"
          onClick={() => {
            magicSoundFx.playToggle(!mobileExpanded);
            setMobileExpanded((prev) => !prev);
          }}
          aria-expanded={mobileExpanded}
          className="tactile-btn-secondary min-h-[48px] px-3.5 text-xs font-extrabold shrink-0"
        >
          <span>{mobileExpanded ? 'Hide' : 'Controls'}</span>
          {mobileExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Main Strip Body: Always visible on sm+, expandable on mobile */}
      <div className={`mx-auto max-w-[1600px] flex flex-col gap-2.5 ${mobileExpanded ? 'flex' : 'hidden sm:flex'}`}>
        {/* Row 1: KCSIE Class Selector + Full-Width Live Pupil Step Progress Bar */}
        <div className="flex flex-col md:flex-row md:items-center gap-2.5 w-full min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <span
              className="inline-flex items-center gap-1 rounded-lg border border-strand-programming/30 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-1 text-xs font-extrabold text-strand-programming-deep dark:text-emerald-300"
              title="KCSIE Class-Scoped Live View"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {!isAdmin && assignedClasses.length > 0 ? 'My Class Scope' : 'Live Class'}
              </span>
            </span>
            <label htmlFor="live-strip-class-select" className="sr-only">
              Select active class
            </label>
            <PrismSelect
              id="live-strip-class-select"
              value={selectedClass}
              onChange={(e) => {
                const nextClass = e.target.value;
                const following = Boolean(
                  timetableState.timetableSuggestedClass &&
                    nextClass === timetableState.timetableSuggestedClass
                );
                setIsFollowingTimetable(following);
                setInternalSelectedClass(nextClass);
                onSelectClass?.(nextClass, following);
              }}
              accent="emerald"
              aria-label="Select active class"
              className="min-h-[44px] min-w-[176px] font-mono text-xs font-extrabold"
            >
              {availableClasses.map((cls) => (
                <option key={cls} value={cls}>
                  Class {formatClassDisplayName(cls)}
                  {timetableState.liveClassSlot?.slot.className === cls ? ' · Live' : ''}
                </option>
              ))}
            </PrismSelect>
          </div>

          {/* Live 28-Pupil Step Progress Bar with Interactive Stage Filter Buttons */}
          <div
            className="surface-elevated flex min-h-[48px] flex-1 min-w-0 flex-col justify-center gap-1.5 rounded-2xl bg-white dark:bg-slate-950 px-3.5 py-2 text-start border border-slate-200 dark:border-slate-700"
          >
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-xs tabular-nums">
              <button
                type="button"
                onClick={() => onJumpToHeatmap?.(selectedClass, null)}
                className="inline-flex items-center gap-1.5 font-extrabold text-ink-primary dark:text-slate-100 hover:text-strand-systems dark:hover:text-blue-300 transition-colors text-start whitespace-nowrap shrink-0"
                title="Open full Live Progress Heatmap for this class"
              >
                <Users className="h-3.5 w-3.5 text-strand-systems dark:text-blue-300 shrink-0" />
                <span>
                  {classMetrics.total} Pupils · {classMetrics.step4OrDone}/{classMetrics.total} at Check/AfL ({classMetrics.completionPct}%)
                </span>
              </button>
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs font-bold text-ink-secondary">
                <button
                  type="button"
                  aria-pressed={stepFilter === 'mission'}
                  onClick={() => {
                    const next = stepFilter === 'mission' ? null : 'mission';
                    if (onSelectStepFilter) onSelectStepFilter(next);
                    else onJumpToHeatmap?.(selectedClass, next);
                  }}
                  className={`min-h-[44px] px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors ${
                    stepFilter === 'mission'
                      ? 'bg-slate-700 text-white border-slate-800 shadow-2xs'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                  title="Filter class to pupils on Step 1 (Mission)"
                >
                  Mission:{classMetrics.step1}
                </button>
                <button
                  type="button"
                  aria-pressed={stepFilter === 'explore'}
                  onClick={() => {
                    const next = stepFilter === 'explore' ? null : 'explore';
                    if (onSelectStepFilter) onSelectStepFilter(next);
                    else onJumpToHeatmap?.(selectedClass, next);
                  }}
                  className={`min-h-[44px] px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors ${
                    stepFilter === 'explore'
                      ? 'bg-amber-600 text-white border-amber-700 shadow-2xs'
                      : 'hover:bg-amber-50 dark:hover:bg-slate-700 text-amber-900 dark:text-amber-300'
                  }`}
                  title="Filter class to pupils on Step 2 (Explore)"
                >
                  Explore:{classMetrics.step2}
                </button>
                <button
                  type="button"
                  aria-pressed={stepFilter === 'build'}
                  onClick={() => {
                    const next = stepFilter === 'build' ? null : 'build';
                    if (onSelectStepFilter) onSelectStepFilter(next);
                    else onJumpToHeatmap?.(selectedClass, next);
                  }}
                  className={`min-h-[44px] px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors ${
                    stepFilter === 'build'
                      ? 'bg-strand-systems text-white border-strand-systems-deep shadow-2xs'
                      : 'hover:bg-blue-50 dark:hover:bg-slate-700 text-strand-systems-deep dark:text-blue-300'
                  }`}
                  title="Filter class to pupils on Step 3 (Build)"
                >
                  Build:{classMetrics.step3}
                </button>
                <button
                  type="button"
                  aria-pressed={stepFilter === 'check'}
                  onClick={() => {
                    const next = stepFilter === 'check' ? null : 'check';
                    if (onSelectStepFilter) onSelectStepFilter(next);
                    else onJumpToHeatmap?.(selectedClass, next);
                  }}
                  className={`min-h-[44px] px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors ${
                    stepFilter === 'check'
                      ? 'bg-strand-programming text-white border-strand-programming-deep shadow-2xs'
                      : 'hover:bg-emerald-50 dark:hover:bg-slate-700 text-strand-programming-deep dark:text-emerald-300'
                  }`}
                  title="Filter class to pupils on Step 4 (Check/AfL)"
                >
                  Check:{classMetrics.step4OrDone}
                </button>
                <button
                  type="button"
                  aria-expanded={queueOpen}
                  onClick={() => setQueueOpen((prev) => !prev)}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-2.5 py-1 transition-colors ${
                    classMetrics.silentHands > 0
                      ? 'border-red-700 bg-strand-media text-white hover:bg-red-700'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                  title="Open Live Class Queue (Help hands, Nudge, +10 XP Star Award)"
                >
                  <Hand className="h-3.5 w-3.5 shrink-0" />
                  <span>{classMetrics.silentHands > 0 ? `Help (${classMetrics.silentHands})` : 'Queue'}</span>
                </button>
              </div>
            </div>
            <div
              aria-hidden="true"
              className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
            >
              <div style={{ width: `${s1Pct}%` }} className="bg-slate-400 transition-all duration-300" />
              <div style={{ width: `${s2Pct}%` }} className="bg-amber-500 transition-all duration-300" />
              <div style={{ width: `${s3Pct}%` }} className="bg-strand-systems transition-all duration-300" />
              <div style={{ width: `${s4Pct}%` }} className="bg-strand-programming transition-all duration-300" />
            </div>
          </div>
        </div>

        {/* Row 2: 1-Click Step Hold Buttons + Wrap-Up Lock + Eyes on Board + Class Stretch */}
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <div
            role="group"
            aria-label="Hold class on step"
            className="surface-elevated grid grid-cols-4 sm:flex sm:flex-wrap items-center gap-1.5 rounded-2xl bg-white dark:bg-slate-950 p-1.5 w-full sm:w-auto"
          >
            {HOLD_OPTIONS.map((opt) => {
              const active = activePacing === opt.id;
              const isHold = opt.id !== 'self-paced';
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-custom-sfx="true"
                  aria-pressed={active}
                  onClick={() => handleHoldPacing(opt.id)}
                  className={`tactile-pill inline-flex min-h-[48px] items-center justify-center gap-1 rounded-xl px-2.5 text-xs font-extrabold transition-all duration-150 whitespace-nowrap ${
                    !isHold ? 'col-span-4 sm:col-span-1' : ''
                  } ${
                    active
                      ? isHold
                        ? 'border-amber-700 border-b-amber-900 bg-amber-600 text-white shadow-sm'
                        : 'border-strand-programming-deep border-b-emerald-950 bg-strand-programming text-white shadow-sm'
                      : 'border-slate-200 border-b-slate-300 dark:border-slate-700 dark:border-b-slate-950 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  title={opt.title}
                >
                  {isHold && active && <Lock className="h-3 w-3 shrink-0" />}
                  {!isHold && active && <Unlock className="h-3 w-3 shrink-0" />}
                  <span className="sm:hidden">{opt.mobileLabel}</span>
                  <span className="hidden sm:inline">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              data-custom-sfx="true"
              aria-pressed={isEyesFrontActive}
              onClick={handleToggleEyesFront}
              className={`tactile-pill inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition-all duration-150 whitespace-nowrap ${
                isEyesFrontActive
                  ? 'border-strand-systems-deep border-b-blue-950 bg-strand-systems-deep text-white shadow-sm'
                  : 'border-slate-300 border-b-slate-400 dark:border-slate-600 dark:border-b-slate-950 bg-white dark:bg-slate-900 text-ink-primary dark:text-slate-100 hover:border-strand-systems'
              }`}
            >
              <Eye className="h-3.5 w-3.5 shrink-0" />
              <span>{isEyesFrontActive ? 'Release Board' : 'Eyes on Board'}</span>
            </button>

            <button
              type="button"
              data-custom-sfx="true"
              aria-pressed={isWrapUpActive}
              onClick={handleWrapUpLock}
              className={`tactile-pill inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition-all duration-150 whitespace-nowrap ${
                isWrapUpActive
                  ? 'border-strand-media-deep border-b-rose-950 bg-strand-media text-white shadow-sm'
                  : 'border-amber-400 border-b-amber-600 dark:border-amber-700 dark:border-b-amber-950 bg-amber-50 dark:bg-amber-950/70 text-amber-950 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-amber-900/70'
              }`}
            >
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>{isWrapUpActive ? 'Unlock Wrap-Up' : 'Wrap-Up Lock (3m)'}</span>
            </button>

            <button
              type="button"
              data-custom-sfx="true"
              aria-pressed={isStretchBreakActive}
              onClick={handleTriggerClassStretch}
              title="Launch a synchronised 20-second eye & posture stretch break across the class"
              className={`col-span-2 sm:col-span-1 tactile-pill inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition-all duration-150 whitespace-nowrap ${
                isStretchBreakActive
                  ? 'border-emerald-800 border-b-emerald-950 bg-emerald-600 text-white shadow-sm'
                  : 'border-emerald-400 border-b-emerald-600 dark:border-emerald-700 dark:border-b-emerald-950 bg-emerald-50 dark:bg-emerald-950/70 text-emerald-950 dark:text-emerald-100 hover:bg-emerald-100 dark:hover:bg-emerald-900/70'
              }`}
            >
              <span aria-hidden="true">🧘</span>
              <span>{isStretchBreakActive ? 'End Stretch' : 'Class Stretch (20s)'}</span>
            </button>

            {countdownLabel && (
              <span
                role="status"
                aria-live="off"
                aria-label={`Spotlight Lock expires in ${countdownLabel}`}
                title="Synced across all teacher devices — auto-unlocks when timer reaches 00:00"
                className="col-span-2 inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border-2 border-amber-600 bg-slate-900 dark:bg-amber-400 px-3 font-mono text-xs font-black text-white dark:text-slate-950 tabular-nums whitespace-nowrap shadow-sm"
              >
                <Lock className="h-3.5 w-3.5 text-amber-400 dark:text-slate-950 shrink-0" />
                <span>{countdownLabel}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {queueOpen && (
        <div
          role="region"
          aria-label={`Live class queue for ${selectedClass}`}
          className="liquid-glass-card mx-auto mt-2.5 max-w-[1600px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-lg"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-ink-primary dark:text-slate-100">
              <Hand className="h-4 w-4 text-strand-media shrink-0" />
              <span>
                Live Class Queue · {formatClassDisplayName(selectedClass)} ({classMetrics.activeHeadcount} active)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setQueueOpen(false)}
              aria-label="Close live class queue"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div
            role="group"
            aria-label="Quick nudge message presets"
            className="mb-3 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/35 p-2"
          >
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold text-amber-950 dark:text-amber-200">
              <Bell className="h-3.5 w-3.5 shrink-0" />
              <span>Quick Nudge Message</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              {NUDGE_PRESETS.map((preset) => {
                const selected = selectedNudgePreset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedNudgePreset(preset)}
                    className={`inline-flex min-h-[44px] items-center justify-center rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                      selected
                        ? 'border-amber-700 bg-amber-600 text-white shadow-2xs'
                        : 'border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-amber-950 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>
          {classMetrics.sortedQueuePupils.length === 0 ? (
            <p className="py-2 text-xs font-semibold text-ink-secondary">
              No active pupils detected for this class in the last 45 minutes.
            </p>
          ) : (
            <ul className="grid max-h-72 grid-cols-1 md:grid-cols-2 gap-2 overflow-y-auto pr-1">
              {classMetrics.sortedQueuePupils.map((pupil) => {
                const nudgeCd = getNudgeCooldownStatus(effectiveNudgeCooldowns, pupil.studentCode, tickMs);
                const starCd = getStarAwardCooldownStatus(effectiveStarCooldowns, pupil.studentCode, tickMs);
                return (
                  <li
                    key={pupil.studentCode}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                      pupil.needsHelp
                        ? 'border-red-300 bg-red-50/90 dark:border-red-700/80 dark:bg-red-950/45'
                        : 'border-slate-200 bg-slate-50/80 dark:border-slate-700 dark:bg-slate-800/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-extrabold text-slate-900 dark:text-slate-100 truncate">
                        {pupil.needsHelp && <span className="mr-1" aria-hidden="true">✋</span>}
                        {pupil.displayName}
                      </p>
                      <p className="font-mono text-xs text-slate-600 dark:text-slate-300">
                        Stage {pupil.stage}
                        {pupil.needsHelp ? ' · Needs Help' : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {pupil.needsHelp && (
                        <button
                          type="button"
                          onClick={() => handleLowerHand(pupil.studentCode, pupil.displayName)}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-emerald-700 bg-emerald-600 px-2.5 text-xs font-extrabold text-white hover:bg-emerald-700"
                        >
                          <Check className="h-3.5 w-3.5 shrink-0" />
                          <span>Helped</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={!nudgeCd.canSend}
                        onClick={() => handleSendNudge(pupil.studentCode, pupil.displayName)}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-amber-500 bg-amber-50 dark:bg-amber-950/70 px-2.5 text-xs font-extrabold text-amber-950 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-amber-900/70 disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <Bell className="h-3.5 w-3.5 shrink-0" />
                        <span>{nudgeCd.canSend ? 'Nudge' : `${nudgeCd.remainingSeconds}s`}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!starCd.canAward}
                        onClick={() => handleAwardStar(pupil.studentCode, pupil.displayName)}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-emerald-600 bg-emerald-50 dark:bg-emerald-950/70 px-2.5 text-xs font-extrabold text-emerald-950 dark:text-emerald-100 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <Star className="h-3.5 w-3.5 shrink-0" />
                        <span>{starCd.canAward ? '+10 XP' : `${starCd.remainingSeconds}s`}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
