import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  NUDGE_COOLDOWN_MS,
  NUDGE_EXPIRY_MS,
  PUPIL_PRESENCE_STALE_MS,
  SPOTLIGHT_LOCK_AUTO_EXPIRY_MS,
  STAR_AWARD_COOLDOWN_MS,
  STAR_AWARD_EXPIRY_MS,
  STAR_AWARD_XP_DELTA,
  WRAP_UP_TARGET_STAGE,
  awardPupilStarXp,
  canNavigateToLessonStage,
  clearPupilNeedsHelp,
  computeLiveStageProgress,
  createSpotlightLock,
  filterActivePupilPresence,
  getNudgeCooldownStatus,
  getStarAwardCooldownStatus,
  isNudgeActiveForPupil,
  isStarAwardNotificationActive,
  resolveSpotlightLockState,
  resolveVisiblePupilNudge,
  resolveVisibleStarAwardNotification,
  scheduleSpotlightLockAutoExpiry,
  sendPupilNudge,
  sortStagePopoverPupils,
  triggerWrapUpShortcut,
  unlockSpotlightLock,
  type LessonStageNumber,
  type LivePupilPresenceRecord,
  type StarAwardStoreState,
} from '../liveClassroomControls';
import {
  flushPupilOfflineQueue,
  persistPupilAutoSaveAction,
  readPupilAutoSaveRecord,
} from '../pupilAutoSaveState';
import { buildPupilQuickSearchIndex, searchPupilPortalItems } from '../pupilQuickSearch';
import { getMaxAllowedStepIndex } from '../sequencedLearningEngine';

const ALL_STAGES: readonly LessonStageNumber[] = [1, 2, 3, 4, 5];

describe('1. Teacher Spotlight Lock & Auto-Expiry', () => {
  it('enforces locked stages (Stage 1 to Stage 5), disables free-pacing navigation, and restores free pacing immediately on unlock', () => {
    const baseMs = Date.UTC(2026, 9, 12, 8, 30, 0);

    for (const targetStage of ALL_STAGES) {
      const lock = createSpotlightLock('4A', targetStage, baseMs);
      const resolved = resolveSpotlightLockState(lock, '4A', baseMs);

      assert.equal(resolved.isLocked, true);
      assert.equal(resolved.enforcedStage, targetStage);
      assert.equal(resolved.freePacingAllowed, false);
      assert.equal(resolved.guidedStepPacing, `step-${targetStage}`);
      assert.equal(resolved.expired, false);
      assert.equal(resolved.remainingMs, SPOTLIGHT_LOCK_AUTO_EXPIRY_MS);

      for (const candidateStage of ALL_STAGES) {
        assert.equal(
          canNavigateToLessonStage(lock, '4A', candidateStage, baseMs),
          candidateStage === targetStage,
          `Stage ${candidateStage} navigation should only be allowed when matching locked Stage ${targetStage}`
        );
      }

      // Another class remains unaffected and freely paced
      assert.equal(resolveSpotlightLockState(lock, '4B', baseMs).freePacingAllowed, true);
      assert.equal(canNavigateToLessonStage(lock, '4B', 5, baseMs), true);
    }

    // Unlocking immediately restores free pacing across all 5 stages
    const unlocked = unlockSpotlightLock();
    const resolvedUnlocked = resolveSpotlightLockState(unlocked, '4A', baseMs);
    assert.equal(resolvedUnlocked.isLocked, false);
    assert.equal(resolvedUnlocked.enforcedStage, null);
    assert.equal(resolvedUnlocked.freePacingAllowed, true);
    assert.equal(resolvedUnlocked.guidedStepPacing, 'self-paced');
    for (const stage of ALL_STAGES) {
      assert.equal(canNavigateToLessonStage(unlocked, '4A', stage, baseMs), true);
    }
  });

  it('automatically expires an active Spotlight Lock after 20 minutes using fake timers so classes are never left locked', (t) => {
    const startMs = Date.UTC(2026, 9, 12, 9, 0, 0);
    t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: startMs });

    let activeLock = createSpotlightLock('5B', 3);
    let expiryCallbackCount = 0;

    const cancelTimer = scheduleSpotlightLockAutoExpiry(activeLock, () => {
      expiryCallbackCount += 1;
      activeLock = unlockSpotlightLock() as unknown as typeof activeLock;
    });

    // At 19 minutes 59 seconds: still locked to Stage 3
    t.mock.timers.tick(SPOTLIGHT_LOCK_AUTO_EXPIRY_MS - 1_000);
    assert.equal(expiryCallbackCount, 0);
    const beforeExpiry = resolveSpotlightLockState(activeLock, '5B');
    assert.equal(beforeExpiry.isLocked, true);
    assert.equal(beforeExpiry.enforcedStage, 3);
    assert.equal(beforeExpiry.freePacingAllowed, false);
    assert.equal(canNavigateToLessonStage(activeLock, '5B', 4), false);

    // Advance the final 1 second to hit exactly 20 minutes
    const lockSnapshotBeforeClear = activeLock;
    t.mock.timers.tick(1_000);

    // Both the scheduled timer callback AND pure state resolution auto-expire at 20 minutes
    assert.equal(expiryCallbackCount, 1);
    const resolvedAfterExpiry = resolveSpotlightLockState(lockSnapshotBeforeClear, '5B');
    assert.equal(resolvedAfterExpiry.isLocked, false);
    assert.equal(resolvedAfterExpiry.expired, true);
    assert.equal(resolvedAfterExpiry.enforcedStage, null);
    assert.equal(resolvedAfterExpiry.freePacingAllowed, true);
    assert.equal(resolvedAfterExpiry.guidedStepPacing, 'self-paced');
    assert.equal(canNavigateToLessonStage(lockSnapshotBeforeClear, '5B', 4), true);

    cancelTimer();
  });

  it('jumps the target class directly to Stage 4 (Traffic Light AfL) via the 1-click Wrap-Up shortcut', () => {
    const nowMs = Date.UTC(2026, 9, 12, 9, 35, 0);
    const wrapUp = triggerWrapUpShortcut('6A', nowMs);

    assert.equal(wrapUp.targetStage, WRAP_UP_TARGET_STAGE);
    assert.equal(wrapUp.targetStage, 4);
    assert.equal(wrapUp.guidedStepPacing, 'step-4');
    assert.equal(wrapUp.focusMode, 'wrap-up');
    assert.equal(wrapUp.lock.className, '6A');
    assert.equal(wrapUp.lock.lockedStage, 4);
    assert.equal(wrapUp.lock.mode, 'wrap-up');
    assert.equal(wrapUp.lock.expiresAtMs - wrapUp.lock.lockedAtMs, SPOTLIGHT_LOCK_AUTO_EXPIRY_MS);

    const resolved = resolveSpotlightLockState(wrapUp.lock, '6A', nowMs);
    assert.equal(resolved.isLocked, true);
    assert.equal(resolved.enforcedStage, 4);
    assert.equal(resolved.mode, 'wrap-up');
    assert.equal(canNavigateToLessonStage(wrapUp.lock, '6A', 4, nowMs), true);
    assert.equal(canNavigateToLessonStage(wrapUp.lock, '6A', 2, nowMs), false);
  });
});

describe('2. Live Class Stage Progress & Help Queue Sorting', () => {
  it('excludes stale pupil presence records older than 45 minutes from active headcounts', () => {
    const nowMs = Date.UTC(2026, 9, 12, 10, 0, 0);
    const records: LivePupilPresenceRecord[] = [
      {
        studentCode: 'W04001',
        displayName: 'Amina Ali',
        className: '4A',
        stage: 2,
        lastSeenAtMs: nowMs - 2 * 60 * 1000, // 2 min ago -> active
        needsHelp: false,
      },
      {
        studentCode: 'W04002',
        displayName: 'Bilal Khan',
        className: '4A',
        stage: 3,
        lastSeenAtMs: nowMs - PUPIL_PRESENCE_STALE_MS, // exactly 45 min ago -> still active
        needsHelp: true,
        helpRaisedAt: nowMs - 5 * 60 * 1000,
      },
      {
        studentCode: 'W04003',
        displayName: 'Chloe Patel',
        className: '4A',
        stage: 3,
        lastSeenAtMs: nowMs - (PUPIL_PRESENCE_STALE_MS + 1), // 45 min + 1 ms -> stale
        needsHelp: true,
        helpRaisedAt: nowMs - 46 * 60 * 1000,
      },
      {
        studentCode: 'W04004',
        displayName: 'Daniel Reed',
        className: '4A',
        stage: 1,
        lastSeenAtMs: nowMs - 90 * 60 * 1000, // 90 min ago -> stale
        needsHelp: false,
      },
      {
        studentCode: 'W05001',
        displayName: 'Layla Noor',
        className: '5A',
        stage: 4,
        lastSeenAtMs: nowMs - 60 * 1000, // different class
        needsHelp: false,
      },
    ];

    const active = filterActivePupilPresence(records, '4A', nowMs);
    assert.deepEqual(
      active.map((r) => r.studentCode),
      ['W04001', 'W04002']
    );

    const progress = computeLiveStageProgress(records, '4A', nowMs);
    assert.equal(progress.activeHeadcount, 2);
    assert.equal(progress.excludedStaleCount, 2);
    assert.equal(progress.helpQueueCount, 1);
    assert.deepEqual(progress.stageCounts, { 1: 0, 2: 1, 3: 1, 4: 0, 5: 0 });
  });

  it('pins needsHelp pupils to the top ordered by longest wait time (helpRaisedAt ascending) and lowers hands cleanly', () => {
    const nowMs = Date.UTC(2026, 9, 12, 10, 15, 0);
    const records: LivePupilPresenceRecord[] = [
      {
        studentCode: 'W03001',
        displayName: 'Zara Ahmed',
        className: '3A',
        stage: 3,
        lastSeenAtMs: nowMs - 30_000,
        needsHelp: false,
      },
      {
        studentCode: 'W03002',
        displayName: 'Omar Hassan',
        className: '3A',
        stage: 3,
        lastSeenAtMs: nowMs - 20_000,
        needsHelp: true,
        helpRaisedAt: nowMs - 2 * 60 * 1000, // waiting 2 mins (2nd longest)
      },
      {
        studentCode: 'W03003',
        displayName: 'Adam Evans',
        className: '3A',
        stage: 3,
        lastSeenAtMs: nowMs - 10_000,
        needsHelp: false,
      },
      {
        studentCode: 'W03004',
        displayName: 'Maya Singh',
        className: '3A',
        stage: 3,
        lastSeenAtMs: nowMs - 15_000,
        needsHelp: true,
        helpRaisedAt: nowMs - 6 * 60 * 1000, // waiting 6 mins (longest wait -> pinned 1st)
      },
      {
        studentCode: 'W03005',
        displayName: 'Noah Brooks',
        className: '3A',
        stage: 3,
        lastSeenAtMs: nowMs - 5_000,
        needsHelp: true,
        helpRaisedAt: nowMs - 30_000, // waiting 30s (3rd in help queue)
      },
    ];

    const sorted = sortStagePopoverPupils(records, '3A', { stage: 3, nowMs });
    assert.deepEqual(
      sorted.map((p) => p.studentCode),
      ['W03004', 'W03002', 'W03005', 'W03003', 'W03001']
    );

    // Clear Maya Singh's needsHelp flag -> hand lowers cleanly and she sorts alphabetically among non-help pupils
    const afterLoweringHand = clearPupilNeedsHelp(records, 'W03004');
    const updatedMaya = afterLoweringHand.find((p) => p.studentCode === 'W03004');
    assert.equal(updatedMaya?.needsHelp, false);
    assert.equal(updatedMaya?.helpRaisedAt, null);

    // Original records array remains unmutated
    assert.equal(records.find((p) => p.studentCode === 'W03004')?.needsHelp, true);

    const reSorted = sortStagePopoverPupils(afterLoweringHand, '3A', { stage: 3, nowMs });
    assert.deepEqual(
      reSorted.map((p) => p.studentCode),
      ['W03002', 'W03005', 'W03003', 'W03004', 'W03001']
    );
  });
});

describe('3. Nudge Pupil Cooldown & Expiry', () => {
  it('enforces a 30-second per-pupil nudge cooldown and re-enables sends after 30 seconds', (t) => {
    const startMs = Date.UTC(2026, 9, 12, 11, 0, 0);
    t.mock.timers.enable({ apis: ['Date'], now: startMs });

    let cooldowns: Record<string, number> = {};

    // First send succeeds
    const first = sendPupilNudge(cooldowns, 'W04010', 'Have a go at Stage 3 now!');
    assert.equal(first.sent, true);
    assert.equal(first.blockedByCooldown, false);
    assert.equal(first.notification?.studentCode, 'W04010');
    assert.equal(first.notification?.expiresAtMs, startMs + NUDGE_EXPIRY_MS);
    cooldowns = first.cooldownMap;

    // Duplicate send after 15 seconds is blocked for W04010
    t.mock.timers.tick(15_000);
    const duplicate = sendPupilNudge(cooldowns, 'W04010', 'Second reminder');
    assert.equal(duplicate.sent, false);
    assert.equal(duplicate.blockedByCooldown, true);
    assert.equal(duplicate.remainingMs, 15_000);
    assert.equal(duplicate.notification, null);

    // Per-pupil isolation: another pupil can still be nudged immediately
    const otherPupil = sendPupilNudge(cooldowns, 'W04011', 'Great progress — try the Stretch task!');
    assert.equal(otherPupil.sent, true);
    cooldowns = otherPupil.cooldownMap;

    // At 29.999 seconds, W04010 is still on cooldown
    t.mock.timers.tick(14_999);
    assert.equal(getNudgeCooldownStatus(cooldowns, 'W04010').canSend, false);
    assert.equal(getNudgeCooldownStatus(cooldowns, 'W04010').remainingMs, 1);

    // At exactly 30 seconds, W04010 is re-enabled
    t.mock.timers.tick(1);
    assert.equal(getNudgeCooldownStatus(cooldowns, 'W04010').canSend, true);
    const afterCooldown = sendPupilNudge(cooldowns, 'W04010', 'Ready for Stage 4 AfL!');
    assert.equal(afterCooldown.sent, true);
    assert.equal(afterCooldown.blockedByCooldown, false);
    assert.equal(afterCooldown.remainingMs, NUDGE_COOLDOWN_MS);
  });

  it('treats nudges older than 60 seconds as expired in PupilPortal so stale reminders never re-trigger on login', (t) => {
    const startMs = Date.UTC(2026, 9, 12, 11, 10, 0);
    t.mock.timers.enable({ apis: ['Date'], now: startMs });

    const { notification } = sendPupilNudge({}, 'W04010', 'Remember to test your Scratch algorithm!');
    assert.ok(notification);

    // Fresh at 0s and 60s
    assert.equal(isNudgeActiveForPupil(notification), true);
    assert.equal(resolveVisiblePupilNudge(notification, 'W04010')?.id, notification.id);

    // Wrong pupil never sees another pupil's nudge
    assert.equal(resolveVisiblePupilNudge(notification, 'W04099'), null);

    t.mock.timers.tick(NUDGE_EXPIRY_MS);
    assert.equal(isNudgeActiveForPupil(notification), true);
    assert.equal(resolveVisiblePupilNudge(notification, 'W04010')?.id, notification.id);

    // At 60s + 1ms (pupil logs in later): treated as expired so stale reminders do not re-trigger
    t.mock.timers.tick(1);
    assert.equal(isNudgeActiveForPupil(notification), false);
    assert.equal(resolveVisiblePupilNudge(notification, 'W04010'), null);
  });
});

describe('4. "+10 XP" Star Award Increments & Cooldown', () => {
  it('atomically increments XP by +10, enforces the 15-second cooldown badge, and re-enables after 15 seconds', (t) => {
    const startMs = Date.UTC(2026, 9, 12, 11, 30, 0);
    t.mock.timers.enable({ apis: ['Date'], now: startMs });

    let store: StarAwardStoreState = {
      xpByStudent: { W05007: 120 },
      lastAwardedAtByStudent: {},
    };

    // Initial state has no cooldown badge
    const initialCooldown = getStarAwardCooldownStatus(store.lastAwardedAtByStudent, 'W05007');
    assert.equal(initialCooldown.canAward, true);
    assert.equal(initialCooldown.showCooldownBadge, false);

    // Award +10 XP -> atomic increment from 120 to 130
    const firstAward = awardPupilStarXp(store, 'W05007', 'Clear debugging explanation!');
    assert.equal(firstAward.awarded, true);
    assert.equal(firstAward.blockedByCooldown, false);
    assert.equal(firstAward.showCooldownBadge, true);
    assert.equal(firstAward.remainingMs, STAR_AWARD_COOLDOWN_MS);
    assert.equal(firstAward.newTotalXp, 130);
    assert.equal(firstAward.notification?.xpDelta, STAR_AWARD_XP_DELTA);
    assert.equal(firstAward.notification?.previousXp, 120);
    assert.equal(firstAward.notification?.newTotalXp, 130);
    store = firstAward.state;

    // Duplicate click 7 seconds later is blocked, keeps cooldown badge active, and does not alter XP
    t.mock.timers.tick(7_000);
    const midCooldown = getStarAwardCooldownStatus(store.lastAwardedAtByStudent, 'W05007');
    assert.equal(midCooldown.canAward, false);
    assert.equal(midCooldown.showCooldownBadge, true);
    assert.equal(midCooldown.remainingSeconds, 8);

    const blockedAttempt = awardPupilStarXp(store, 'W05007', 'Duplicate click');
    assert.equal(blockedAttempt.awarded, false);
    assert.equal(blockedAttempt.blockedByCooldown, true);
    assert.equal(blockedAttempt.showCooldownBadge, true);
    assert.equal(blockedAttempt.newTotalXp, 130);
    assert.equal(blockedAttempt.notification, null);

    // Advance remaining 8 seconds (total 15s) -> cooldown badge clears and next +10 XP increments to 140
    t.mock.timers.tick(8_000);
    const clearedCooldown = getStarAwardCooldownStatus(store.lastAwardedAtByStudent, 'W05007');
    assert.equal(clearedCooldown.canAward, true);
    assert.equal(clearedCooldown.showCooldownBadge, false);

    const secondAward = awardPupilStarXp(store, 'W05007', 'Super teamwork during debugging!');
    assert.equal(secondAward.awarded, true);
    assert.equal(secondAward.newTotalXp, 140);
    assert.equal(secondAward.notification?.xpDelta, 10);
  });

  it('ignores stale "+10 XP" Star Award notifications older than 60 seconds', (t) => {
    const startMs = Date.UTC(2026, 9, 12, 11, 45, 0);
    t.mock.timers.enable({ apis: ['Date'], now: startMs });

    const { notification } = awardPupilStarXp(
      { xpByStudent: { W06002: 40 }, lastAwardedAtByStudent: {} },
      'W06002',
      'Excellent BBC micro:bit prototype!'
    );
    assert.ok(notification);

    // Visible within 60 seconds
    assert.equal(isStarAwardNotificationActive(notification), true);
    assert.equal(resolveVisibleStarAwardNotification(notification, 'W06002')?.newTotalXp, 50);

    t.mock.timers.tick(STAR_AWARD_EXPIRY_MS);
    assert.equal(isStarAwardNotificationActive(notification), true);
    assert.equal(resolveVisibleStarAwardNotification(notification, 'W06002')?.id, notification.id);

    // Ignored once older than 60 seconds
    t.mock.timers.tick(1);
    assert.equal(isStarAwardNotificationActive(notification), false);
    assert.equal(resolveVisibleStarAwardNotification(notification, 'W06002'), null);
  });
});

describe('5. Sequence Unlocking & Action-Level Auto-Save Persistence', () => {
  it('enforces governed stage progression and unlocks subsequent stages cleanly as steps complete', () => {
    const startCap = getMaxAllowedStepIndex({
      guidedStepPacing: 'self-paced',
      isHomeMode: false,
      completedSteps: [],
      requireStepOrder: true,
      quizCompleted: false,
      quizBestPct: undefined,
      teacherCheckInFlagged: false,
    });
    assert.equal(startCap, 1);

    const midCap = getMaxAllowedStepIndex({
      guidedStepPacing: 'self-paced',
      isHomeMode: false,
      completedSteps: [1, 2],
      requireStepOrder: true,
      quizCompleted: false,
      quizBestPct: undefined,
      teacherCheckInFlagged: false,
    });
    assert.equal(midCap, 3);

    const quizMasteredCap = getMaxAllowedStepIndex({
      guidedStepPacing: 'self-paced',
      isHomeMode: false,
      completedSteps: [1, 2, 3, 4, 5],
      requireStepOrder: true,
      quizCompleted: true,
      quizBestPct: 85,
      teacherCheckInFlagged: false,
    });
    assert.equal(quizMasteredCap, 6);
  });

  it('persists action-level pupil checkpoints to storage immediately and queues offline retries until reconnected', () => {
    const store = new Map<string, string>();
    const memoryStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };

    const onlineSave = persistPupilAutoSaveAction(memoryStorage, {
      studentCode: 'W04008',
      lessonId: 'y4-u1-l2',
      action: 'rag-rating',
      stage: 4,
      isOnline: true,
      nowIso: '2026-10-12T08:15:00.000Z',
    });
    assert.equal(onlineSave.pill.label, '☁️ Saved');
    assert.equal(onlineSave.pill.tone, 'cloud');
    assert.equal(onlineSave.record.pendingCloudSync, false);

    const offlineSave = persistPupilAutoSaveAction(memoryStorage, {
      studentCode: 'W04008',
      lessonId: 'y4-u1-l2',
      action: 'quiz-answer',
      stage: 5,
      isOnline: false,
      nowIso: '2026-10-12T08:17:00.000Z',
    });
    assert.equal(offlineSave.pill.label, '📴 Saved Offline');
    assert.equal(offlineSave.pill.tone, 'offline');
    assert.equal(offlineSave.pill.pendingCount, 1);

    const restored = readPupilAutoSaveRecord(memoryStorage, 'W04008', 'y4-u1-l2');
    assert.equal(restored?.lastAction, 'quiz-answer');
    assert.equal(restored?.stage, 5);

    const flushed = flushPupilOfflineQueue(memoryStorage, 'W04008');
    assert.equal(flushed.length, 1);
    assert.equal(flushed[0]?.lastAction, 'quiz-answer');
    assert.equal(flushPupilOfflineQueue(memoryStorage, 'W04008').length, 0);
  });
});

describe('6. Role-Scoped Global Quick-Search (Pupil Portal)', () => {
  it('scopes pupil quick search strictly to their own year group lessons, vocabulary, mini-games, and badges', () => {
    const index = buildPupilQuickSearchIndex({
      yearGroup: 'Year 4',
      units: [
        {
          id: 'u-y4',
          title: 'The Internet',
          yearGroup: 'Year 4',
          term: 'Term 1',
          strand: 'Computing Systems & Networks',
          wordWall: [{ term: 'Router', definition: 'Directs packets across networks' }],
        } as never,
        {
          id: 'u-y6',
          title: 'Year 6 Secret Spreadsheets',
          yearGroup: 'Year 6',
          term: 'Term 2',
          strand: 'Data & Information',
          wordWall: [{ term: 'Formula', definition: 'Spreadsheet calculation' }],
        } as never,
      ],
      lessons: [
        {
          id: 'l-y4-1',
          unitId: 'u-y4',
          lessonNumber: 1,
          title: 'Connecting Networks Safely',
          learningObjective: 'Explain how routers connect networks',
          objectives: [],
        } as never,
        {
          id: 'l-y6-1',
          unitId: 'u-y6',
          lessonNumber: 1,
          title: 'Year 6 Financial Modelling',
          learningObjective: 'Build spreadsheet formulas',
          objectives: [],
        } as never,
      ],
      earnedBadgeTitles: ['Screen-Smart Explorer'],
    });

    const routerHits = searchPupilPortalItems(index, 'router');
    assert.ok(routerHits.some((item) => item.category === 'vocabulary' && item.title === 'Router'));

    const badgeHits = searchPupilPortalItems(index, 'screen-smart');
    assert.ok(badgeHits.some((item) => item.category === 'badge' && item.subtitle.includes('Earned ✓')));

    // Strictly zero leakage from other year groups
    const y6Hits = searchPupilPortalItems(index, 'Year 6');
    assert.equal(y6Hits.length, 0);
  });

  it('Wave 1-6 gap closure: MascotSpotlightStage, 15m wellness cooldown, RGB lab, server-only PINs, PDPPL consent, KCSIE SEND rules, and 15m auto-lock', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const read = (p: string) => fs.readFileSync(path.resolve(process.cwd(), p), 'utf8');

    const { canClaimWellnessXp, WELLNESS_XP_COOLDOWN_MS } = await import('../physicalSafety');
    assert.equal(WELLNESS_XP_COOLDOWN_MS, 15 * 60 * 1000);
    const now = Date.parse('2027-01-01T12:00:00.000Z');
    assert.equal(canClaimWellnessXp(null, now).eligible, true);
    assert.equal(canClaimWellnessXp('2027-01-01T11:50:00.000Z', now).eligible, false);
    assert.equal(canClaimWellnessXp('2027-01-01T11:44:00.000Z', now).eligible, true);

    const mascotSrc = read('src/components/shared/MascotSpotlightStage.tsx');
    assert.match(mascotSrc, /rounded-full/);
    assert.match(mascotSrc, /resolveMascotPresetId/);

    const mediaSimsSrc = read('src/components/shared/Ks2MediaAndCodingSimulators.tsx');
    assert.match(mediaSimsSrc, /export function InteractiveBitmapRgbZoomerLab/);
    assert.match(mediaSimsSrc, /Eyedropper/);
    const boardSrc = read('src/components/shared/LessonVisualConceptBoard.tsx');
    assert.match(boardSrc, /<InteractiveBitmapRgbZoomerLab \/>/);

    const loginSrc = read('src/components/auth/LoginScreen.tsx');
    assert.doesNotMatch(loginSrc, /'2468'|'7890'|'2361'/);
    assert.match(loginSrc, /familyConsentChecked/);
    assert.match(loginSrc, /saveGuardianPdpplConsentToStorage/);

    const settingsSrc = read('src/components/teacher/TeacherSettingsModal.tsx');
    assert.doesNotMatch(settingsSrc, /'2468'|'7890'/);
    assert.match(settingsSrc, /server-managed/);

    const tccSrc = read('src/components/teacher/TeacherCommandCentre.tsx');
    const logsSrc = read('src/components/teacher/TeacherControlsAndLogsTab.tsx');
    assert.match(logsSrc, /teacherAutoLockMinutes \?\? 15/);
    assert.match(tccSrc, /db\.settings\.schedule\.teacherAutoLockMinutes === 10[\s\S]{0,60}: 15/);

    const rules = read('firestore.rules');
    assert.match(rules, /data\.teacherPin is string && data\.teacherPin == 'server-managed'/);
    assert.match(rules, /match \/sendPassports\/\{studentCode\}[\s\S]{0,260}canAccessStudentByCode/);
  });

  it('Post-audit fixes: dark liquid glass, 48px buttons, KCSIE sendPassports admin/SLT, offline queue preservation, persistent cooldowns, mute sync, and strand-aware hints', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const read = (p: string) => fs.readFileSync(path.resolve(process.cwd(), p), 'utf8');

    // 1. Dark liquid glass gradient override & symmetric 48px studio buttons
    const css = read('src/index.css');
    assert.match(
      css,
      /\[data-color-mode='dark'\]\s+\.liquid-glass,[\s\S]{0,1600}background-image:\s*linear-gradient\(155deg,\s*rgba\(15,\s*23,\s*42,\s*0\.88\)/
    );
    assert.match(
      css,
      /\[data-color-mode='dark'\]\s+\[data-design-theme='modern'\]\s+\.liquid-glass-pro,[\s\S]{0,1600}background-image:\s*linear-gradient\(155deg,\s*rgba\(15,\s*23,\s*42,\s*0\.88\)/
    );
    assert.match(css, /\.studio-btn-primary\s*\{\s*min-height:\s*48px;/);
    assert.match(css, /\.studio-btn-secondary\s*\{\s*min-height:\s*48px;/);

    // 2. KCSIE sendPassports restricted strictly to admin/SLT on schoolExtendedDocs
    const rules = read('firestore.rules');
    assert.match(
      rules,
      /docKey == 'sendPassports'\s*\?\s*\(isSchoolAdmin\(schoolId\)\s*\|\|\s*\(isSchoolStaff\(schoolId\) && staffRole\(schoolId\) == 'slt'\)\)/
    );
    assert.doesNotMatch(rules, /teacherPin \(string 4\.\.6\)/);
    const ds = read('src/services/dataService.ts');
    assert.match(ds, /canWriteSchoolExtendedSendPassports/);
    assert.doesNotMatch(ds, /staffRole === 'teacher'\s*\?\s*\[\.\.\.BASE_EXTENDED_DOC_KEYS,\s*'sendPassports'\]/);

    // 3. SharedLabSafetyBanner stays mounted during Extra Time with hideCountdown
    const portal = read('src/components/pupil/PupilPortal.tsx');
    assert.match(portal, /\{!isHomeMode && \(\s*<SharedLabSafetyBanner\s+hideCountdown=/);
    const rag = read('src/components/pupil/RagControls.tsx');
    assert.match(rag, /hideCountdown = false/);

    // 4. Offline auto-save queue preserves failed records instead of dropping them
    const {
      persistPupilAutoSaveAction,
      flushPupilOfflineQueue,
      buildPupilOfflineQueueKey,
    } = await import('../pupilAutoSaveState');
    const store = new Map<string, string>();
    const storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => {
        store.set(k, v);
      },
      removeItem: (k) => {
        store.delete(k);
      },
    };
    persistPupilAutoSaveAction(storage, {
      studentCode: 'DEMO1',
      lessonId: 'l1',
      action: 'rag-rating',
      stage: 3,
      isOnline: false,
    });
    persistPupilAutoSaveAction(storage, {
      studentCode: 'DEMO1',
      lessonId: 'l1',
      action: 'quiz-answer',
      stage: 4,
      isOnline: false,
    });
    const succeeded = flushPupilOfflineQueue(storage, 'DEMO1', (item) => {
      if (item.lastAction === 'quiz-answer') throw new Error('Network still flaky');
      return true;
    });
    assert.equal(succeeded.length, 1);
    assert.equal(succeeded[0].lastAction, 'rag-rating');
    const remaining = JSON.parse(store.get(buildPupilOfflineQueueKey('DEMO1')) || '[]');
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].lastAction, 'quiz-answer');

    // 5. RTL arrow key inversion in SequencedLessonJourney
    const journey = read('src/components/pupil/SequencedLessonJourney.tsx');
    assert.match(journey, /const isRtl = .*document\.documentElement\.dir === 'rtl'/);

    // 6. Mute sync & lab Web Audio cues
    assert.match(read('src/components/shared/LessonPresentationDeck.tsx'), /magicSoundFx\.subscribe/);
    assert.match(read('src/components/shared/InteractiveVocabularyExplorer.tsx'), /magicSoundFx\.subscribe/);
    assert.match(read('src/components/shared/Ks2HardwareAndDataSimulators.tsx'), /magicSoundFx\.play/);
    assert.match(read('src/components/pupil/BinaryAndCyberLabs.tsx'), /magicSoundFx\.play/);

    // 7. Persistent Nudge/Star cooldowns derived from schedule timestamps
    const strip = read('src/components/teacher/LiveLessonControlStrip.tsx');
    assert.match(strip, /effectiveNudgeCooldowns/);
    assert.match(strip, /effectiveStarCooldowns/);
    assert.match(ds, /persistedNudges = db\.settings\.schedule\.livePupilNudges/);
    assert.match(ds, /persistedAwards = db\.settings\.schedule\.liveStarAwards/);

    // 8. Strand-aware offline hint fallback
    const hintDrawer = read('src/components/PupilHintDrawer.tsx');
    assert.match(hintDrawer, /function getOfflineHintFallback/);
    assert.match(hintDrawer, /device, router, or connection/);
  });
});
