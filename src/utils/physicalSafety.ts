export type SafetyTipCategory = 'eye-rule' | 'posture' | 'stretch' | 'glare';

export type SafetyMascotId =
  | 'bitbot'
  | 'bytefox'
  | 'robot-inventor'
  | 'pixelina'
  | 'sparkychip';

export interface PhysicalSafetyTip {
  id: string;
  category: SafetyTipCategory;
  categoryLabel: string;
  shortTitle: string;
  mascotId: SafetyMascotId;
  mascotName: string;
  mascotRole: string;
  tipText: string;
  actionStep: string;
  illustrationKind: 'eye-window' | 'posture-90' | 'wrist-shoulder' | 'distance-glare';
  durationSeconds: number;
}

export interface WellnessStats {
  totalBreaksCompleted: number;
  streakDays: number;
  lastCompletedDate: string | null; // YYYY-MM-DD
  lastCompletedAt: string | null; // ISO timestamp
  todayCount: number;
}

export const WELLNESS_SESSION_INTERVAL_MS = 20 * 60 * 1000; // 20 minutes
export const WELLNESS_SNOOZE_MS = 2 * 60 * 1000; // 2 minutes
export const WELLNESS_BREAK_SECONDS = 20;
export const WELLNESS_BONUS_XP = 5;
export const WELLNESS_XP_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes

export function canClaimWellnessXp(
  lastCompletedAtIso?: string | null,
  nowMs = Date.now()
): { eligible: boolean; remainingMs: number } {
  if (!lastCompletedAtIso) return { eligible: true, remainingMs: 0 };
  const lastMs = Date.parse(lastCompletedAtIso);
  if (!Number.isFinite(lastMs)) return { eligible: true, remainingMs: 0 };
  const elapsed = nowMs - lastMs;
  if (elapsed >= WELLNESS_XP_COOLDOWN_MS) {
    return { eligible: true, remainingMs: 0 };
  }
  return { eligible: false, remainingMs: Math.max(0, WELLNESS_XP_COOLDOWN_MS - elapsed) };
}

export const SAFETY_MASCOT_NAMES: Record<SafetyMascotId, string> = {
  bitbot: 'BitBot',
  bytefox: 'ByteFox',
  'robot-inventor': 'GearBot',
  pixelina: 'Pixelina',
  sparkychip: 'SparkyChip',
};

/**
 * Structured KS2 Physical Safety & Healthy Screen Habits library voiced by
 * our house-style 3D Computing mascots (British English).
 */
export const PHYSICAL_SAFETY_TIPS: readonly PhysicalSafetyTip[] = [
  {
    id: 'eye-20-20-20-bytefox',
    category: 'eye-rule',
    categoryLabel: '20-20-20 Eye Rule',
    shortTitle: 'Look Far & Blink Slowly',
    mascotId: 'bytefox',
    mascotName: 'ByteFox',
    mascotRole: 'Eye-Care Scout',
    tipText:
      'Every 20 minutes, look at something 20 feet away — like trees outside the window — for 20 seconds and blink slowly.',
    actionStep: 'Spot the furthest object across the room or outside, then blink 5 gentle times.',
    illustrationKind: 'eye-window',
    durationSeconds: 20,
  },
  {
    id: 'eye-blink-bitbot',
    category: 'eye-rule',
    categoryLabel: '20-20-20 Eye Rule',
    shortTitle: 'Give Your Eyes a Breather',
    mascotId: 'bitbot',
    mascotName: 'BitBot',
    mascotRole: 'Lab Coach',
    tipText:
      'When we stare at screens we forget to blink! Look 20 feet away for 20 seconds to keep your eyes fresh and sharp.',
    actionStep: 'Rest your hands off the keyboard and let your eyes focus on something far away.',
    illustrationKind: 'eye-window',
    durationSeconds: 20,
  },
  {
    id: 'posture-90-bitbot',
    category: 'posture',
    categoryLabel: '90-90-90 Posture Check',
    shortTitle: 'Sit Tall Like a Smart Coder',
    mascotId: 'bitbot',
    mascotName: 'BitBot',
    mascotRole: 'Lab Coach',
    tipText:
      'Check your 90-90-90 posture: feet flat on the floor, straight back against your chair, elbows relaxed, and screen at eye level.',
    actionStep: 'Slide your hips back into your chair and plant both feet flat on the floor.',
    illustrationKind: 'posture-90',
    durationSeconds: 20,
  },
  {
    id: 'posture-gearbot',
    category: 'posture',
    categoryLabel: '90-90-90 Posture Check',
    shortTitle: 'Align Your Robot Joints',
    mascotId: 'robot-inventor',
    mascotName: 'GearBot',
    mascotRole: 'Ergonomics Engineer',
    tipText:
      'Keep your ankles, knees, and elbows near 90° right angles — strong alignment helps you build longer without tired shoulders!',
    actionStep: 'Drop your shoulders down away from your ears and tuck your chair slightly in.',
    illustrationKind: 'posture-90',
    durationSeconds: 20,
  },
  {
    id: 'stretch-wrists-pixelina',
    category: 'stretch',
    categoryLabel: 'Wrist, Finger & Shoulder Stretch',
    shortTitle: 'Roll & Shake Out',
    mascotId: 'pixelina',
    mascotName: 'Pixelina',
    mascotRole: 'Creative Studio Guide',
    tipText:
      'Roll your shoulders slowly backwards 3 times, then gently shake out your hands and wrists like drying off warm water.',
    actionStep: 'Circle shoulders back 3 times, open your fingers wide like a star, and shake loosely.',
    illustrationKind: 'wrist-shoulder',
    durationSeconds: 20,
  },
  {
    id: 'stretch-fingers-sparkychip',
    category: 'stretch',
    categoryLabel: 'Wrist, Finger & Shoulder Stretch',
    shortTitle: 'Sparky Hand Reset',
    mascotId: 'sparkychip',
    mascotName: 'SparkyChip',
    mascotRole: 'Focus Booster',
    tipText:
      'Hands getting busy from typing? Stretch your arms gently up, wiggle all ten fingers, and roll your wrists in smooth circles.',
    actionStep: 'Make slow circles with both wrists — 5 forward and 5 back — then relax.',
    illustrationKind: 'wrist-shoulder',
    durationSeconds: 20,
  },
  {
    id: 'glare-distance-sparkychip',
    category: 'glare',
    categoryLabel: 'Screen Distance & Glare Check',
    shortTitle: 'Arm’s Length & No Glare',
    mascotId: 'sparkychip',
    mascotName: 'SparkyChip',
    mascotRole: 'Focus Booster',
    tipText:
      'Sit an arm’s length from your screen and tilt the monitor slightly so overhead ceiling lights do not bounce glare into your eyes.',
    actionStep: 'Reach your hand gently forward — your fingertips should just reach near the screen.',
    illustrationKind: 'distance-glare',
    durationSeconds: 20,
  },
  {
    id: 'glare-bytefox',
    category: 'glare',
    categoryLabel: 'Screen Distance & Glare Check',
    shortTitle: 'Spot & Tilt Away Glare',
    mascotId: 'bytefox',
    mascotName: 'ByteFox',
    mascotRole: 'Eye-Care Scout',
    tipText:
      'See bright light reflections on your monitor? Slightly tilt your screen or tell your teacher so your eyes never have to squint.',
    actionStep: 'Check your screen brightness matches the classroom light and sit comfortably back.',
    illustrationKind: 'distance-glare',
    durationSeconds: 20,
  },
];

export function resolveSafetyMascotId(candidate?: string | null): SafetyMascotId {
  const raw = (candidate ?? '').toLowerCase();
  if (raw.includes('fox') || raw === 'bytefox') return 'bytefox';
  if (raw.includes('gear') || raw.includes('robot')) return 'robot-inventor';
  if (raw.includes('pixel')) return 'pixelina';
  if (raw.includes('sparky') || raw.includes('chip')) return 'sparkychip';
  return 'bitbot';
}

export function getSafetyTipByIndex(index: number): PhysicalSafetyTip {
  const len = PHYSICAL_SAFETY_TIPS.length;
  return PHYSICAL_SAFETY_TIPS[((index % len) + len) % len];
}

export function getSafetyTipForMascot(
  mascotId?: string | null,
  rotationOffset = 0
): PhysicalSafetyTip {
  const resolved = resolveSafetyMascotId(mascotId);
  const matching = PHYSICAL_SAFETY_TIPS.filter((t) => t.mascotId === resolved);
  const pool = matching.length > 0 ? matching : PHYSICAL_SAFETY_TIPS;
  return pool[((rotationOffset % pool.length) + pool.length) % pool.length];
}

export function toRigCharacterId(
  mascotId: SafetyMascotId
): 'bitbot' | 'bytefox' | 'datapanda' | 'pixelina' | 'sparkychip' | 'cyberrover' {
  if (mascotId === 'robot-inventor') return 'cyberrover';
  return mascotId;
}

export function getMascotDisplayMeta(mascotId: SafetyMascotId): {
  id: SafetyMascotId;
  rigId: 'bitbot' | 'bytefox' | 'datapanda' | 'pixelina' | 'sparkychip' | 'cyberrover';
  name: string;
} {
  return {
    id: mascotId,
    rigId: toRigCharacterId(mascotId),
    name: SAFETY_MASCOT_NAMES[mascotId] ?? 'BitBot',
  };
}

// ============================================================================
// PER-PUPIL WELLNESS STREAK & BREAK TRACKING (localStorage, SSR-safe)
// ============================================================================
const WELLNESS_STORAGE_PREFIX = 'mycomputing_wellness_stats_v1_';
const WELLNESS_EVENT_NAME = 'mycomputing:wellness-updated';

function getTodayDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayDateKey(now = new Date()): string {
  const prev = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  return getTodayDateKey(prev);
}

export function getEmptyWellnessStats(): WellnessStats {
  return {
    totalBreaksCompleted: 0,
    streakDays: 0,
    lastCompletedDate: null,
    lastCompletedAt: null,
    todayCount: 0,
  };
}

export function getWellnessStats(studentCode?: string | null): WellnessStats {
  if (!studentCode || typeof window === 'undefined') return getEmptyWellnessStats();
  try {
    const raw = window.localStorage.getItem(`${WELLNESS_STORAGE_PREFIX}${studentCode}`);
    if (!raw) return getEmptyWellnessStats();
    const parsed = JSON.parse(raw) as Partial<WellnessStats>;
    const todayKey = getTodayDateKey();
    const isToday = parsed.lastCompletedDate === todayKey;
    return {
      totalBreaksCompleted: Math.max(0, Math.floor(Number(parsed.totalBreaksCompleted ?? 0))),
      streakDays: Math.max(0, Math.floor(Number(parsed.streakDays ?? 0))),
      lastCompletedDate: typeof parsed.lastCompletedDate === 'string' ? parsed.lastCompletedDate : null,
      lastCompletedAt: typeof parsed.lastCompletedAt === 'string' ? parsed.lastCompletedAt : null,
      todayCount: isToday ? Math.max(0, Math.floor(Number(parsed.todayCount ?? 0))) : 0,
    };
  } catch {
    return getEmptyWellnessStats();
  }
}

export function recordWellnessBreakComplete(
  studentCode?: string | null,
  now = new Date()
): WellnessStats {
  const current = getWellnessStats(studentCode);
  const todayKey = getTodayDateKey(now);
  const yesterdayKey = getYesterdayDateKey(now);

  let nextStreak = current.streakDays;
  let nextTodayCount = current.todayCount;
  if (current.lastCompletedDate === todayKey) {
    nextTodayCount = current.todayCount + 1;
    nextStreak = Math.max(1, current.streakDays);
  } else if (current.lastCompletedDate === yesterdayKey) {
    nextTodayCount = 1;
    nextStreak = current.streakDays + 1;
  } else {
    nextTodayCount = 1;
    nextStreak = 1;
  }

  const next: WellnessStats = {
    totalBreaksCompleted: current.totalBreaksCompleted + 1,
    streakDays: nextStreak,
    lastCompletedDate: todayKey,
    lastCompletedAt: now.toISOString(),
    todayCount: nextTodayCount,
  };

  if (studentCode && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(`${WELLNESS_STORAGE_PREFIX}${studentCode}`, JSON.stringify(next));
      window.dispatchEvent(
        new CustomEvent(WELLNESS_EVENT_NAME, { detail: { studentCode, stats: next } })
      );
    } catch {
      // Ignore storage quota / privacy errors
    }
  }
  return next;
}

export function subscribeWellnessUpdates(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => listener();
  const storageHandler = (e: StorageEvent) => {
    if (!e.key || e.key.startsWith(WELLNESS_STORAGE_PREFIX)) {
      listener();
    }
  };
  window.addEventListener(WELLNESS_EVENT_NAME, handler);
  window.addEventListener('storage', storageHandler);
  return () => {
    window.removeEventListener(WELLNESS_EVENT_NAME, handler);
    window.removeEventListener('storage', storageHandler);
  };
}

/**
 * Merges device-local wellness stats with cloud-synced "Healthy Coder Bonus" reward logs
 * so pupils keep their Screen-Smart badge tier when switching lab PCs or iPads.
 */
export function mergeWellnessStatsWithCloud(
  localStats: WellnessStats,
  cloudRewards?: ReadonlyArray<{ label?: string; createdAt?: string }> | null,
  now = new Date()
): WellnessStats {
  const wellnessRewards = Array.isArray(cloudRewards)
    ? cloudRewards.filter((r) => typeof r?.label === 'string' && /healthy coder/i.test(r.label))
    : [];
  if (wellnessRewards.length === 0) return localStats;

  const todayKey = getTodayDateKey(now);
  const cloudTodayCount = wellnessRewards.filter(
    (r) => typeof r.createdAt === 'string' && r.createdAt.slice(0, 10) === todayKey
  ).length;
  const latestCloudIso = wellnessRewards
    .map((r) => r.createdAt)
    .filter((ts): ts is string => typeof ts === 'string' && ts.length >= 10)
    .sort()
    .pop() ?? null;

  const totalBreaksCompleted = Math.max(localStats.totalBreaksCompleted, wellnessRewards.length);
  const streakDays = Math.max(localStats.streakDays, totalBreaksCompleted > 0 ? 1 : 0);
  const lastCompletedAt =
    localStats.lastCompletedAt && latestCloudIso
      ? localStats.lastCompletedAt >= latestCloudIso
        ? localStats.lastCompletedAt
        : latestCloudIso
      : localStats.lastCompletedAt ?? latestCloudIso;

  return {
    totalBreaksCompleted,
    streakDays,
    lastCompletedDate: lastCompletedAt ? lastCompletedAt.slice(0, 10) : localStats.lastCompletedDate,
    lastCompletedAt,
    todayCount: Math.max(localStats.todayCount, cloudTodayCount),
  };
}

export function getScreenSmartBadgeTier(totalBreaks: number): {
  tier: 'Starter' | 'Eye-Care Pro' | 'Healthy Coder' | 'Wellness Legend';
  nextTarget: number | null;
  progressPct: number;
} {
  if (totalBreaks >= 15) {
    return { tier: 'Wellness Legend', nextTarget: null, progressPct: 100 };
  }
  if (totalBreaks >= 8) {
    return {
      tier: 'Healthy Coder',
      nextTarget: 15,
      progressPct: Math.min(100, Math.round((totalBreaks / 15) * 100)),
    };
  }
  if (totalBreaks >= 3) {
    return {
      tier: 'Eye-Care Pro',
      nextTarget: 8,
      progressPct: Math.min(100, Math.round((totalBreaks / 8) * 100)),
    };
  }
  return {
    tier: 'Starter',
    nextTarget: 3,
    progressPct: Math.min(100, Math.round((totalBreaks / 3) * 100)),
  };
}
