/**
 * Live Classroom Controls Engine
 * Pure, deterministic helpers for KS2 live lesson pacing and pupil interaction:
 *  1. Teacher Spotlight Lock (Stages 1-5) with 20-minute auto-expiry & 1-click Wrap-Up (Stage 4 AfL)
 *  2. Live Class Stage Progress headcounts (excluding stale presence > 45 minutes) & Help Queue sorting
 *  3. Per-pupil Nudge cooldown (30s) & PupilPortal 60s expiry guard
 *  4. "+10 XP" Star Award atomic increments, 15s cooldown badge, & 60s stale notification guard
 */

export type LessonStageNumber = 1 | 2 | 3 | 4 | 5;

export type GuidedStepPacingValue =
  | 'self-paced'
  | 'step-1'
  | 'step-2'
  | 'step-3'
  | 'step-4'
  | 'step-5';

export const SPOTLIGHT_LOCK_AUTO_EXPIRY_MS = 20 * 60 * 1000; // 20 minutes
export const WRAP_UP_TARGET_STAGE: LessonStageNumber = 4; // Stage 4 · Traffic Light AfL
export const PUPIL_PRESENCE_STALE_MS = 45 * 60 * 1000; // 45 minutes
export const NUDGE_COOLDOWN_MS = 30 * 1000; // 30 seconds
export const NUDGE_EXPIRY_MS = 60 * 1000; // 60 seconds
export const STAR_AWARD_XP_DELTA = 10;
export const STAR_AWARD_COOLDOWN_MS = 15 * 1000; // 15 seconds
export const STAR_AWARD_EXPIRY_MS = 60 * 1000; // 60 seconds

// ============================================================================
// 1. TEACHER SPOTLIGHT LOCK & AUTO-EXPIRY + 1-CLICK WRAP-UP SHORTCUT
// ============================================================================

export interface SpotlightLockState {
  className: string;
  lockedStage: LessonStageNumber;
  lockedAtMs: number;
  expiresAtMs: number;
  mode: 'spotlight' | 'wrap-up';
}

export interface ResolvedSpotlightLock {
  isLocked: boolean;
  enforcedStage: LessonStageNumber | null;
  freePacingAllowed: boolean;
  guidedStepPacing: GuidedStepPacingValue;
  remainingMs: number;
  expired: boolean;
  mode: 'spotlight' | 'wrap-up' | null;
}

export interface WrapUpShortcutResult {
  lock: SpotlightLockState;
  targetStage: 4;
  guidedStepPacing: 'step-4';
  focusMode: 'wrap-up';
}

/**
 * Locks a target class to a specific lesson stage (Stage 1-5) with an automatic
 * 20-minute safety expiry so classes are never left locked after a lesson finishes.
 */
export function createSpotlightLock(
  className: string,
  stage: LessonStageNumber,
  nowMs: number = Date.now(),
  mode: 'spotlight' | 'wrap-up' = 'spotlight'
): SpotlightLockState {
  return {
    className,
    lockedStage: stage,
    lockedAtMs: nowMs,
    expiresAtMs: nowMs + SPOTLIGHT_LOCK_AUTO_EXPIRY_MS,
    mode,
  };
}

/**
 * Releases an active Spotlight Lock immediately so pupils return to free pacing.
 */
export function unlockSpotlightLock(): null {
  return null;
}

/**
 * 1-click Wrap-Up shortcut: jumps the target class directly to Stage 4 (Traffic Light AfL)
 * and applies the standard 20-minute Spotlight Lock auto-expiry window.
 */
export function triggerWrapUpShortcut(
  className: string,
  nowMs: number = Date.now()
): WrapUpShortcutResult {
  const lock = createSpotlightLock(className, WRAP_UP_TARGET_STAGE, nowMs, 'wrap-up');
  return {
    lock,
    targetStage: 4,
    guidedStepPacing: 'step-4',
    focusMode: 'wrap-up',
  };
}

/**
 * Resolves the effective Spotlight Lock state for a class at `nowMs`.
 * Automatically expires the lock once `nowMs >= lock.expiresAtMs`, restoring free pacing.
 */
export function resolveSpotlightLockState(
  lock: SpotlightLockState | null | undefined,
  className: string,
  nowMs: number = Date.now()
): ResolvedSpotlightLock {
  if (!lock || lock.className !== className) {
    return {
      isLocked: false,
      enforcedStage: null,
      freePacingAllowed: true,
      guidedStepPacing: 'self-paced',
      remainingMs: 0,
      expired: false,
      mode: null,
    };
  }

  const remainingMs = lock.expiresAtMs - nowMs;
  if (remainingMs <= 0) {
    return {
      isLocked: false,
      enforcedStage: null,
      freePacingAllowed: true,
      guidedStepPacing: 'self-paced',
      remainingMs: 0,
      expired: true,
      mode: null,
    };
  }

  return {
    isLocked: true,
    enforcedStage: lock.lockedStage,
    freePacingAllowed: false,
    guidedStepPacing: `step-${lock.lockedStage}` as GuidedStepPacingValue,
    remainingMs,
    expired: false,
    mode: lock.mode,
  };
}

/**
 * Checks whether a pupil in `className` is permitted to navigate to `requestedStage`.
 * While a Spotlight Lock is active, only the enforced stage is allowed; when unlocked or
 * auto-expired, all stages (1-5) are freely navigable.
 */
export function canNavigateToLessonStage(
  lock: SpotlightLockState | null | undefined,
  className: string,
  requestedStage: LessonStageNumber,
  nowMs: number = Date.now()
): boolean {
  const resolved = resolveSpotlightLockState(lock, className, nowMs);
  if (resolved.freePacingAllowed || resolved.enforcedStage === null) {
    return true;
  }
  return requestedStage === resolved.enforcedStage;
}

/**
 * Schedules a timer callback that fires automatically once a Spotlight Lock hits its
 * 20-minute auto-expiry boundary. Returns a cleanup function to cancel the timer on unlock.
 */
export function scheduleSpotlightLockAutoExpiry(
  lock: SpotlightLockState,
  onExpire: (expiredLock: SpotlightLockState) => void,
  nowMs: number = Date.now()
): () => void {
  const delayMs = Math.max(0, lock.expiresAtMs - nowMs);
  const timerId = setTimeout(() => {
    onExpire(lock);
  }, delayMs);

  return () => {
    clearTimeout(timerId);
  };
}

// ============================================================================
// 2. LIVE CLASS STAGE PROGRESS & HELP QUEUE SORTING
// ============================================================================

export interface LivePupilPresenceRecord {
  studentCode: string;
  displayName: string;
  className: string;
  stage: LessonStageNumber;
  lastSeenAtMs: number;
  needsHelp: boolean;
  /** Epoch ms when the pupil raised their silent help hand (ascending = longest wait first) */
  helpRaisedAt?: number | null;
}

export interface LiveStageProgressSummary {
  activeHeadcount: number;
  excludedStaleCount: number;
  stageCounts: Record<LessonStageNumber, number>;
  helpQueueCount: number;
}

/**
 * Returns true if the pupil presence heartbeat is within the active 45-minute window.
 * Stale records strictly older than 45 minutes are excluded from active headcounts.
 */
export function isPupilPresenceActive(
  record: Pick<LivePupilPresenceRecord, 'lastSeenAtMs'>,
  nowMs: number = Date.now()
): boolean {
  if (!Number.isFinite(record.lastSeenAtMs)) return false;
  return nowMs - record.lastSeenAtMs <= PUPIL_PRESENCE_STALE_MS;
}

/**
 * Filters live pupil presence records to active pupils (<= 45 min old) in the target class.
 */
export function filterActivePupilPresence(
  records: readonly LivePupilPresenceRecord[],
  className: string,
  nowMs: number = Date.now()
): LivePupilPresenceRecord[] {
  return records.filter(
    (rec) => rec.className === className && isPupilPresenceActive(rec, nowMs)
  );
}

/**
 * Computes live stage progress headcounts for a class while excluding stale presence
 * records older than 45 minutes.
 */
export function computeLiveStageProgress(
  records: readonly LivePupilPresenceRecord[],
  className: string,
  nowMs: number = Date.now()
): LiveStageProgressSummary {
  const classRecords = records.filter((rec) => rec.className === className);
  const stageCounts: Record<LessonStageNumber, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };

  let activeHeadcount = 0;
  let excludedStaleCount = 0;
  let helpQueueCount = 0;

  for (const rec of classRecords) {
    if (!isPupilPresenceActive(rec, nowMs)) {
      excludedStaleCount += 1;
      continue;
    }
    activeHeadcount += 1;
    stageCounts[rec.stage] = (stageCounts[rec.stage] ?? 0) + 1;
    if (rec.needsHelp) {
      helpQueueCount += 1;
    }
  }

  return {
    activeHeadcount,
    excludedStaleCount,
    stageCounts,
    helpQueueCount,
  };
}

/**
 * Builds the sorted pupil list for a live stage popover:
 *  - Excludes stale presence records (> 45 minutes old)
 *  - Pins pupils with `needsHelp === true` to the top ordered by longest wait time (`helpRaisedAt` ascending)
 *  - Orders remaining pupils alphabetically by `displayName`
 */
export function sortStagePopoverPupils(
  records: readonly LivePupilPresenceRecord[],
  className: string,
  options?: { stage?: LessonStageNumber; nowMs?: number }
): LivePupilPresenceRecord[] {
  const nowMs = options?.nowMs ?? Date.now();
  const stage = options?.stage;

  return filterActivePupilPresence(records, className, nowMs)
    .filter((rec) => (stage === undefined ? true : rec.stage === stage))
    .sort((a, b) => {
      if (a.needsHelp !== b.needsHelp) {
        return a.needsHelp ? -1 : 1;
      }
      if (a.needsHelp && b.needsHelp) {
        const waitA =
          typeof a.helpRaisedAt === 'number' && Number.isFinite(a.helpRaisedAt)
            ? a.helpRaisedAt
            : Number.MAX_SAFE_INTEGER;
        const waitB =
          typeof b.helpRaisedAt === 'number' && Number.isFinite(b.helpRaisedAt)
            ? b.helpRaisedAt
            : Number.MAX_SAFE_INTEGER;
        if (waitA !== waitB) {
          return waitA - waitB;
        }
      }
      return a.displayName.localeCompare(b.displayName);
    });
}

/**
 * Clears a pupil's silent help flag cleanly (`needsHelp: false`, `helpRaisedAt: null`)
 * without mutating the original array.
 */
export function clearPupilNeedsHelp(
  records: readonly LivePupilPresenceRecord[],
  studentCode: string
): LivePupilPresenceRecord[] {
  return records.map((rec) =>
    rec.studentCode === studentCode
      ? { ...rec, needsHelp: false, helpRaisedAt: null }
      : rec
  );
}

// ============================================================================
// 3. NUDGE PUPIL COOLDOWN (30s) & PUPIL PORTAL EXPIRY (60s)
// ============================================================================

export interface PupilNudgeNotification {
  id: string;
  studentCode: string;
  message: string;
  sentAtMs: number;
  expiresAtMs: number;
}

export interface NudgeCooldownStatus {
  canSend: boolean;
  remainingMs: number;
  remainingSeconds: number;
}

export interface SendPupilNudgeResult {
  sent: boolean;
  blockedByCooldown: boolean;
  remainingMs: number;
  cooldownMap: Record<string, number>;
  notification: PupilNudgeNotification | null;
}

/**
 * Evaluates the 30-second per-pupil nudge cooldown status at `nowMs`.
 */
export function getNudgeCooldownStatus(
  cooldownMap: Readonly<Record<string, number>>,
  studentCode: string,
  nowMs: number = Date.now()
): NudgeCooldownStatus {
  const lastSentAt = cooldownMap[studentCode];
  if (typeof lastSentAt !== 'number' || !Number.isFinite(lastSentAt)) {
    return { canSend: true, remainingMs: 0, remainingSeconds: 0 };
  }

  const elapsed = nowMs - lastSentAt;
  const remainingMs = Math.max(0, NUDGE_COOLDOWN_MS - elapsed);
  return {
    canSend: remainingMs === 0,
    remainingMs,
    remainingSeconds: Math.ceil(remainingMs / 1000),
  };
}

/**
 * Attempts to send a gentle live nudge to an individual pupil.
 * Blocks duplicate sends to the same pupil within 30 seconds and re-enables once 30s elapse.
 */
export function sendPupilNudge(
  cooldownMap: Readonly<Record<string, number>>,
  studentCode: string,
  message: string,
  nowMs: number = Date.now()
): SendPupilNudgeResult {
  const status = getNudgeCooldownStatus(cooldownMap, studentCode, nowMs);
  if (!status.canSend) {
    return {
      sent: false,
      blockedByCooldown: true,
      remainingMs: status.remainingMs,
      cooldownMap: { ...cooldownMap },
      notification: null,
    };
  }

  const trimmed = message.trim() || 'Check your next lesson step when you are ready!';
  const notification: PupilNudgeNotification = {
    id: `nudge_${studentCode}_${nowMs}`,
    studentCode,
    message: trimmed,
    sentAtMs: nowMs,
    expiresAtMs: nowMs + NUDGE_EXPIRY_MS,
  };

  return {
    sent: true,
    blockedByCooldown: false,
    remainingMs: NUDGE_COOLDOWN_MS,
    cooldownMap: {
      ...cooldownMap,
      [studentCode]: nowMs,
    },
    notification,
  };
}

/**
 * Determines whether a pupil nudge notification is still fresh (<= 60 seconds old).
 * Nudges strictly older than 60 seconds are treated as expired so stale reminders never
 * re-trigger when a pupil logs in later.
 */
export function isNudgeActiveForPupil(
  nudge: (Pick<PupilNudgeNotification, 'sentAtMs'> & { expiresAtMs?: number }) | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!nudge || !Number.isFinite(nudge.sentAtMs)) return false;
  const ageMs = nowMs - nudge.sentAtMs;
  if (ageMs < 0 || ageMs > NUDGE_EXPIRY_MS) return false;
  if (typeof nudge.expiresAtMs === 'number' && Number.isFinite(nudge.expiresAtMs)) {
    return nowMs <= nudge.expiresAtMs;
  }
  return true;
}

/**
 * PupilPortal helper: returns the active nudge for `studentCode` only if it matches the pupil
 * and has not expired past the 60-second window.
 */
export function resolveVisiblePupilNudge(
  nudge: PupilNudgeNotification | null | undefined,
  studentCode: string,
  nowMs: number = Date.now()
): PupilNudgeNotification | null {
  if (!nudge || nudge.studentCode !== studentCode) return null;
  return isNudgeActiveForPupil(nudge, nowMs) ? nudge : null;
}

// ============================================================================
// 4. "+10 XP" STAR AWARD INCREMENTS, 15s COOLDOWN BADGE & 60s EXPIRY
// ============================================================================

export interface StarAwardStoreState {
  xpByStudent: Record<string, number>;
  lastAwardedAtByStudent: Record<string, number>;
}

export interface StarAwardNotification {
  id: string;
  studentCode: string;
  xpDelta: number;
  previousXp: number;
  newTotalXp: number;
  reason: string;
  awardedAtMs: number;
  expiresAtMs: number;
}

export interface StarAwardCooldownStatus {
  canAward: boolean;
  showCooldownBadge: boolean;
  remainingMs: number;
  remainingSeconds: number;
}

export interface AwardPupilStarXpResult {
  awarded: boolean;
  blockedByCooldown: boolean;
  showCooldownBadge: boolean;
  remainingMs: number;
  newTotalXp: number;
  state: StarAwardStoreState;
  notification: StarAwardNotification | null;
}

/**
 * Evaluates the 15-second per-pupil "+10 XP" Star Award cooldown status at `nowMs`.
 */
export function getStarAwardCooldownStatus(
  lastAwardedAtByStudent: Readonly<Record<string, number>>,
  studentCode: string,
  nowMs: number = Date.now()
): StarAwardCooldownStatus {
  const lastAwardedAt = lastAwardedAtByStudent[studentCode];
  if (typeof lastAwardedAt !== 'number' || !Number.isFinite(lastAwardedAt)) {
    return {
      canAward: true,
      showCooldownBadge: false,
      remainingMs: 0,
      remainingSeconds: 0,
    };
  }

  const elapsed = nowMs - lastAwardedAt;
  const remainingMs = Math.max(0, STAR_AWARD_COOLDOWN_MS - elapsed);
  const inCooldown = remainingMs > 0;
  return {
    canAward: !inCooldown,
    showCooldownBadge: inCooldown,
    remainingMs,
    remainingSeconds: Math.ceil(remainingMs / 1000),
  };
}

/**
 * Atomically increments a pupil's XP total by `+10` and enforces the 15-second cooldown badge.
 * Duplicate clicks within 15 seconds are blocked without altering the pupil's XP total.
 */
export function awardPupilStarXp(
  state: StarAwardStoreState,
  studentCode: string,
  reason = 'Brilliant Computing effort!',
  nowMs: number = Date.now()
): AwardPupilStarXpResult {
  const currentXp = state.xpByStudent[studentCode] ?? 0;
  const cooldown = getStarAwardCooldownStatus(state.lastAwardedAtByStudent, studentCode, nowMs);

  if (!cooldown.canAward) {
    return {
      awarded: false,
      blockedByCooldown: true,
      showCooldownBadge: true,
      remainingMs: cooldown.remainingMs,
      newTotalXp: currentXp,
      state: {
        xpByStudent: { ...state.xpByStudent },
        lastAwardedAtByStudent: { ...state.lastAwardedAtByStudent },
      },
      notification: null,
    };
  }

  const newTotalXp = currentXp + STAR_AWARD_XP_DELTA;
  const nextState: StarAwardStoreState = {
    xpByStudent: {
      ...state.xpByStudent,
      [studentCode]: newTotalXp,
    },
    lastAwardedAtByStudent: {
      ...state.lastAwardedAtByStudent,
      [studentCode]: nowMs,
    },
  };

  const notification: StarAwardNotification = {
    id: `star_xp_${studentCode}_${nowMs}`,
    studentCode,
    xpDelta: STAR_AWARD_XP_DELTA,
    previousXp: currentXp,
    newTotalXp,
    reason: reason.trim() || 'Brilliant Computing effort!',
    awardedAtMs: nowMs,
    expiresAtMs: nowMs + STAR_AWARD_EXPIRY_MS,
  };

  return {
    awarded: true,
    blockedByCooldown: false,
    showCooldownBadge: true,
    remainingMs: STAR_AWARD_COOLDOWN_MS,
    newTotalXp,
    state: nextState,
    notification,
  };
}

/**
 * Determines whether a "+10 XP" Star Award notification is still fresh (<= 60 seconds old).
 * Notifications strictly older than 60 seconds are ignored so stale popups never replay.
 */
export function isStarAwardNotificationActive(
  notification:
    | (Pick<StarAwardNotification, 'awardedAtMs'> & { expiresAtMs?: number })
    | null
    | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!notification || !Number.isFinite(notification.awardedAtMs)) return false;
  const ageMs = nowMs - notification.awardedAtMs;
  if (ageMs < 0 || ageMs > STAR_AWARD_EXPIRY_MS) return false;
  if (typeof notification.expiresAtMs === 'number' && Number.isFinite(notification.expiresAtMs)) {
    return nowMs <= notification.expiresAtMs;
  }
  return true;
}

/**
 * PupilPortal helper: returns the active Star Award toast for `studentCode` only if it
 * matches the pupil and is within the 60-second freshness window.
 */
export function resolveVisibleStarAwardNotification(
  notification: StarAwardNotification | null | undefined,
  studentCode: string,
  nowMs: number = Date.now()
): StarAwardNotification | null {
  if (!notification || notification.studentCode !== studentCode) return null;
  return isStarAwardNotificationActive(notification, nowMs) ? notification : null;
}
