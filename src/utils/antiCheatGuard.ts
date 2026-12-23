import type { PupilGamificationState } from '../types/afl';

/**
 * Anti-Cheat & Gamification Integrity Protection
 * Prevents DevTools / localStorage tampering of student coins, gems, stars, XP, and birds,
 * enforces per-reward caps, and blocks rapid scripted replay loops.
 *
 * Exclusive Intellectual Property of Mohammed Omar (© 2026–2027).
 */

export const ANTI_CHEAT_LIMITS = {
  MAX_SINGLE_REWARD_COINS: 120,
  MAX_SINGLE_REWARD_GEMS: 6,
  MAX_SINGLE_REWARD_XP: 150,
  MAX_TOTAL_COINS: 25_000,
  MAX_TOTAL_GEMS: 600,
  MAX_EGG_FRAGMENTS: 12,
  MAX_HATCHED_BIRDS: 60,
  MAX_DAILY_REWARDS: 45,
  MIN_SCRIPT_COOLDOWN_MS: 650,
} as const;

const INTEGRITY_SALT = 'MC_NISWB_MO_2026_KS2_GUARD_V1';

function fnv1aHex(input: string, seed = 0x811c9dc5): string {
  let h = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function safeNonNegInt(value: unknown, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(max, Math.round(value)));
}

/**
 * Computes a deterministic salted dual-hash over all sensitive gamification balances & birds.
 */
export function computeGamificationIntegrityHash(
  studentCode: string,
  state: Pick<
    PupilGamificationState,
    | 'coins'
    | 'gems'
    | 'eggStage'
    | 'eggFragments'
    | 'totalCorrectAnswers'
    | 'hatchedBirds'
    | 'activityXpBonus'
    | 'gameHighScores'
  >
): string {
  const birdDigest = (Array.isArray(state.hatchedBirds) ? state.hatchedBirds : [])
    .slice(0, ANTI_CHEAT_LIMITS.MAX_HATCHED_BIRDS)
    .map((b) => `${b.id}:${b.rarity}:${b.name}`)
    .join('|');
  const scores = state.gameHighScores ?? {};
  const scoreDigest = Object.keys(scores)
    .sort()
    .map((k) => `${k}=${safeNonNegInt((scores as unknown as Record<string, unknown>)[k], 100_000)}`)
    .join(',');

  const payload = [
    INTEGRITY_SALT,
    studentCode.trim().toUpperCase(),
    safeNonNegInt(state.coins, ANTI_CHEAT_LIMITS.MAX_TOTAL_COINS),
    safeNonNegInt(state.gems, ANTI_CHEAT_LIMITS.MAX_TOTAL_GEMS),
    safeNonNegInt(state.eggStage, 4),
    safeNonNegInt(state.eggFragments, ANTI_CHEAT_LIMITS.MAX_EGG_FRAGMENTS),
    safeNonNegInt(state.totalCorrectAnswers, 50_000),
    safeNonNegInt(state.activityXpBonus ?? 0, 200_000),
    birdDigest,
    scoreDigest,
  ].join('::');

  const h1 = fnv1aHex(payload, 0x811c9dc5);
  const h2 = fnv1aHex(`${payload}::REV`, 0x9e3779b9);
  return `mc1_${h1}${h2}`;
}

/**
 * Signs a legitimate gamification state after an authorised mutation inside dataService.
 */
export function signGamificationState(
  studentCode: string,
  state: PupilGamificationState
): PupilGamificationState {
  const clamped: PupilGamificationState = {
    ...state,
    coins: safeNonNegInt(state.coins, ANTI_CHEAT_LIMITS.MAX_TOTAL_COINS),
    gems: safeNonNegInt(state.gems, ANTI_CHEAT_LIMITS.MAX_TOTAL_GEMS),
    eggStage: safeNonNegInt(state.eggStage, 4) as 0 | 1 | 2 | 3 | 4,
    eggFragments: safeNonNegInt(state.eggFragments, ANTI_CHEAT_LIMITS.MAX_EGG_FRAGMENTS),
    totalCorrectAnswers: safeNonNegInt(state.totalCorrectAnswers, 50_000),
    activityXpBonus: safeNonNegInt(state.activityXpBonus ?? 0, 200_000),
    hatchedBirds: (Array.isArray(state.hatchedBirds) ? state.hatchedBirds : []).slice(
      0,
      ANTI_CHEAT_LIMITS.MAX_HATCHED_BIRDS
    ),
  };
  return {
    ...clamped,
    integrityHash: computeGamificationIntegrityHash(studentCode, clamped),
  };
}

/**
 * Verifies a loaded gamification state against its integrity signature.
 * - Legacy unsigned records (pre-upgrade) are bounded cleanly and accepted once until next save.
 * - Signed records that were modified outside dataService (e.g. DevTools localStorage edit)
 *   are detected as tampered and safely rolled back to verifiable ledger totals.
 */
export function verifyAndSanitiseGamificationState(
  studentCode: string,
  state: PupilGamificationState
): { state: PupilGamificationState; tampered: boolean } {
  const hasExtremeOverflow =
    !Number.isFinite(state.coins) ||
    !Number.isFinite(state.gems) ||
    state.coins < 0 ||
    state.gems < 0 ||
    state.coins > ANTI_CHEAT_LIMITS.MAX_TOTAL_COINS ||
    state.gems > ANTI_CHEAT_LIMITS.MAX_TOTAL_GEMS ||
    state.eggFragments > ANTI_CHEAT_LIMITS.MAX_EGG_FRAGMENTS;

  const expectedHash = computeGamificationIntegrityHash(studentCode, state);
  const hashMismatch = Boolean(state.integrityHash && state.integrityHash !== expectedHash);

  if (!hashMismatch && !hasExtremeOverflow) {
    return { state, tampered: false };
  }

  // Reconstruct safe verifiable baseline from recent genuine ledger entries (bounded conservatively)
  const validLedgerCoins = (Array.isArray(state.recentRewards) ? state.recentRewards : []).reduce(
    (sum, r) => sum + safeNonNegInt(r?.coins, ANTI_CHEAT_LIMITS.MAX_SINGLE_REWARD_COINS),
    0
  );
  const validLedgerGems = (Array.isArray(state.recentRewards) ? state.recentRewards : []).reduce(
    (sum, r) => sum + safeNonNegInt(r?.gems, ANTI_CHEAT_LIMITS.MAX_SINGLE_REWARD_GEMS),
    0
  );

  // Legitimate pupils cannot have more birds than earned hatches/trades + 2 starter margin
  const maxPlausibleBirds = Math.min(
    ANTI_CHEAT_LIMITS.MAX_HATCHED_BIRDS,
    Math.max(1, Math.floor(safeNonNegInt(state.totalCorrectAnswers, 5000) / 4) + (state.tradesCompleted ?? 0) + 2)
  );
  const safeBirds = (Array.isArray(state.hatchedBirds) ? state.hatchedBirds : []).slice(
    0,
    maxPlausibleBirds
  );

  const sanitised = signGamificationState(studentCode, {
    ...state,
    coins: Math.min(safeNonNegInt(state.coins, validLedgerCoins), validLedgerCoins),
    gems: Math.min(safeNonNegInt(state.gems, validLedgerGems), validLedgerGems),
    eggStage: Math.min(4, Math.max(0, safeNonNegInt(state.eggStage, 4))) as 0 | 1 | 2 | 3 | 4,
    eggFragments: Math.min(3, safeNonNegInt(state.eggFragments, 3)),
    hatchedBirds: safeBirds,
    tamperResetCount: (state.tamperResetCount ?? 0) + 1,
  });

  return { state: sanitised, tampered: true };
}

/**
 * Clamps any single reward grant so scripted or malformed calls cannot inject arbitrary coins/gems/XP.
 */
export function clampSingleRewardDelta(coins: number, gems = 0, xp = 0): {
  coins: number;
  gems: number;
  xp: number;
} {
  return {
    coins: safeNonNegInt(coins, ANTI_CHEAT_LIMITS.MAX_SINGLE_REWARD_COINS),
    gems: safeNonNegInt(gems, ANTI_CHEAT_LIMITS.MAX_SINGLE_REWARD_GEMS),
    xp: safeNonNegInt(xp, ANTI_CHEAT_LIMITS.MAX_SINGLE_REWARD_XP),
  };
}

/**
 * Enforces daily reward quotas and anti-script cooldown on repeatable rewards.
 */
export function evaluateRewardRateLimit(
  prev: PupilGamificationState,
  opts: { isRepeatable: boolean; nowMs?: number }
): { allowed: boolean; nextDailyDate: string; nextDailyCount: number; nowMs: number } {
  const nowMs = opts.nowMs ?? Date.now();
  const todayKey = new Date(nowMs).toISOString().slice(0, 10);
  const currentCount = prev.dailyRewardDate === todayKey ? (prev.dailyRewardCount ?? 0) : 0;

  if (opts.isRepeatable) {
    if (currentCount >= ANTI_CHEAT_LIMITS.MAX_DAILY_REWARDS) {
      return { allowed: false, nextDailyDate: todayKey, nextDailyCount: currentCount, nowMs };
    }
    const lastMs = prev.lastRewardAtMs ?? 0;
    if (lastMs > 0 && nowMs - lastMs < ANTI_CHEAT_LIMITS.MIN_SCRIPT_COOLDOWN_MS) {
      return { allowed: false, nextDailyDate: todayKey, nextDailyCount: currentCount, nowMs };
    }
  }

  return {
    allowed: true,
    nextDailyDate: todayKey,
    nextDailyCount: currentCount + 1,
    nowMs,
  };
}
