/**
 * Companion preferences, XP-unlocked celebration moves, and live cheer event bridge.
 *
 * Stored in localStorage scoped strictly per pupil code (`mycomputing_companion_prefs_v1_${code}`)
 * so personalising companions and celebrations adds zero extra Firestore write quota
 * across 30+ simultaneous classroom logins.
 */

export type CompanionMoveId =
  | 'standard'
  | 'victory-hop'
  | 'turbo-sprint'
  | 'rainbow-sparkle'
  | 'super-celebration';

export interface CompanionMoveUnlock {
  id: CompanionMoveId;
  label: string;
  shortDesc: string;
  requiredXp: number;
  /** CSS glow ring accent shown during cheer bursts. */
  accentHex: string;
  /** Vertical bounce multiplier applied during a live cheer. */
  hopBoost: number;
}

export const COMPANION_MOVE_UNLOCKS: readonly CompanionMoveUnlock[] = [
  {
    id: 'standard',
    label: 'Friendly Wave',
    shortDesc: 'Classic cheerful peek and wave',
    requiredXp: 0,
    accentHex: '#2563EB',
    hopBoost: 1.0,
  },
  {
    id: 'victory-hop',
    label: 'Victory Hop',
    shortDesc: 'Extra bouncy jump with sparkle ring',
    requiredXp: 50,
    accentHex: '#0F8B6D',
    hopBoost: 1.35,
  },
  {
    id: 'turbo-sprint',
    label: 'Turbo Sprint',
    shortDesc: 'Fast celebratory zoom across the dock',
    requiredXp: 120,
    accentHex: '#D98A16',
    hopBoost: 1.5,
  },
  {
    id: 'rainbow-sparkle',
    label: 'Prism Sparkle',
    shortDesc: 'Dazzling multi-colour aura celebration',
    requiredXp: 220,
    accentHex: '#7C3AED',
    hopBoost: 1.65,
  },
  {
    id: 'super-celebration',
    label: 'Super Celebration',
    shortDesc: 'Grand championship leap and shimmer',
    requiredXp: 350,
    accentHex: '#E04E32',
    hopBoost: 1.85,
  },
] as const;

export interface CompanionPrefs {
  /** 'auto' rotates through all companions randomly; otherwise pins a favourite companion id. */
  favouriteCharacterId: string;
  /** Equipped celebration move unlocked via earned XP. */
  celebrationMoveId: CompanionMoveId;
}

export const DEFAULT_COMPANION_PREFS: CompanionPrefs = {
  favouriteCharacterId: 'auto',
  celebrationMoveId: 'standard',
};

export const COMPANION_CHEER_EVENT = 'mycomputing:companion-cheer';
export const COMPANION_PREFS_CHANGED_EVENT = 'mycomputing:companion-prefs-changed';
export const COMPANION_PREFS_KEY_PREFIX = 'mycomputing_companion_prefs_v1_';

export type CompanionCheerKind = 'xp' | 'green' | 'broken-link' | 'preview';

export interface CompanionCheerDetail {
  message: string;
  kind: CompanionCheerKind;
  /** Optional explicit character id to preview immediately. */
  characterId?: string;
}

export function isCompanionMoveUnlocked(moveId: CompanionMoveId, xp: number): boolean {
  const safeXp = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  const spec = COMPANION_MOVE_UNLOCKS.find((m) => m.id === moveId);
  return spec ? safeXp >= spec.requiredXp : false;
}

export function getUnlockedCompanionMoves(xp: number): CompanionMoveUnlock[] {
  const safeXp = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  return COMPANION_MOVE_UNLOCKS.filter((m) => safeXp >= m.requiredXp);
}

export function getCompanionMoveMeta(moveId: CompanionMoveId): CompanionMoveUnlock {
  return COMPANION_MOVE_UNLOCKS.find((m) => m.id === moveId) ?? COMPANION_MOVE_UNLOCKS[0];
}

export function companionPrefsStorageKey(studentCode: string): string {
  const safe = (studentCode || 'guest').trim().toUpperCase();
  return `${COMPANION_PREFS_KEY_PREFIX}${safe}`;
}

export function getCompanionPrefs(studentCode?: string | null): CompanionPrefs {
  if (!studentCode || typeof window === 'undefined') return DEFAULT_COMPANION_PREFS;
  try {
    const raw = window.localStorage.getItem(companionPrefsStorageKey(studentCode));
    if (!raw) return DEFAULT_COMPANION_PREFS;
    const parsed = JSON.parse(raw) as Partial<CompanionPrefs>;
    const fav =
      typeof parsed.favouriteCharacterId === 'string' && parsed.favouriteCharacterId.trim()
        ? parsed.favouriteCharacterId.trim()
        : 'auto';
    const validMove = COMPANION_MOVE_UNLOCKS.some((m) => m.id === parsed.celebrationMoveId)
      ? (parsed.celebrationMoveId as CompanionMoveId)
      : 'standard';
    return {
      favouriteCharacterId: fav,
      celebrationMoveId: validMove,
    };
  } catch {
    return DEFAULT_COMPANION_PREFS;
  }
}

export function saveCompanionPrefs(
  studentCode: string,
  prefs: CompanionPrefs
): CompanionPrefs {
  const normalised: CompanionPrefs = {
    favouriteCharacterId: prefs.favouriteCharacterId?.trim() || 'auto',
    celebrationMoveId: COMPANION_MOVE_UNLOCKS.some((m) => m.id === prefs.celebrationMoveId)
      ? prefs.celebrationMoveId
      : 'standard',
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        companionPrefsStorageKey(studentCode),
        JSON.stringify(normalised)
      );
      window.dispatchEvent(
        new CustomEvent(COMPANION_PREFS_CHANGED_EVENT, {
          detail: { studentCode, prefs: normalised },
        })
      );
    } catch {
      // Non-fatal in private browsing frames or quota pressure
    }
  }
  return normalised;
}

export function dispatchCompanionCheer(detail: CompanionCheerDetail): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent<CompanionCheerDetail>(COMPANION_CHEER_EVENT, { detail }));
  } catch {
    // Non-fatal in headless or legacy frames
  }
}
