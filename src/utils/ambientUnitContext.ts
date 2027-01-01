import { useSyncExternalStore } from 'react';
import type { Unit } from '../types/afl';
import type { RosterCharacterId } from './rosterSpriteSlicer';

export type AmbientThemeKey = 'default' | 'coding' | 'systems' | 'media' | 'data' | 'safety';

export interface AmbientThemeDefinition {
  key: AmbientThemeKey;
  label: string;
  baseGradientLight: string;
  baseGradientDark: string;
  waveA: string;
  waveB: string;
  waveC: string;
  sparklePrimary: string;
  sparkleSecondary: string;
  tileTint: string;
  tileBorder: string;
  watermarkColor: string;
  watermarkKind: 'none' | 'coding' | 'systems' | 'media' | 'data' | 'safety';
  characterPool: readonly RosterCharacterId[];
}

export const AMBIENT_THEMES: Record<AmbientThemeKey, AmbientThemeDefinition> = {
  default: {
    key: 'default',
    label: 'Default Studio Theme',
    baseGradientLight:
      'linear-gradient(135deg, #E4F0FF 0%, #FFF4E6 34%, #FFEAE3 68%, #DCF0FF 100%)',
    baseGradientDark:
      'linear-gradient(135deg, #07122B 0%, #0D1E42 40%, #151D3D 72%, #081833 100%)',
    waveA: 'rgba(37, 84, 212, 0.28)',
    waveB: 'rgba(249, 115, 22, 0.24)',
    waveC: 'rgba(14, 165, 233, 0.30)',
    sparklePrimary: '#F59E0B',
    sparkleSecondary: '#FFFFFF',
    tileTint: 'rgba(255, 255, 255, 0.38)',
    tileBorder: 'rgba(37, 84, 212, 0.2)',
    watermarkColor: 'rgba(37, 84, 212, 0.11)',
    watermarkKind: 'none',
    characterPool: ['bitbot', 'novacoder', 'pixelina', 'sparkychip', 'datapanda', 'skydash'],
  },
  coding: {
    key: 'coding',
    label: 'Coding & Algorithms',
    baseGradientLight:
      'linear-gradient(135deg, #DEF4FF 0%, #D9F9EE 42%, #FFF3D6 76%, #DBEFFF 100%)',
    baseGradientDark:
      'linear-gradient(135deg, #061829 0%, #072A2E 45%, #172330 78%, #071B2E 100%)',
    waveA: 'rgba(15, 139, 109, 0.28)',
    waveB: 'rgba(14, 165, 233, 0.28)',
    waveC: 'rgba(245, 158, 11, 0.24)',
    sparklePrimary: '#0F8B6D',
    sparkleSecondary: '#F59E0B',
    tileTint: 'rgba(236, 253, 245, 0.44)',
    tileBorder: 'rgba(15, 139, 109, 0.24)',
    watermarkColor: 'rgba(15, 139, 109, 0.12)',
    watermarkKind: 'coding',
    characterPool: ['bitbot', 'bytefox', 'datapanda', 'glitchbug', 'turret', 'mazerover'],
  },
  systems: {
    key: 'systems',
    label: 'Computer Systems, Networks & Hardware',
    baseGradientLight:
      'linear-gradient(135deg, #DFEBFF 0%, #D8F5FC 40%, #EAE5FF 74%, #D9ECFF 100%)',
    baseGradientDark:
      'linear-gradient(135deg, #081428 0%, #0B253A 42%, #191B3A 76%, #07182B 100%)',
    waveA: 'rgba(37, 84, 212, 0.28)',
    waveB: 'rgba(6, 182, 212, 0.28)',
    waveC: 'rgba(124, 58, 237, 0.22)',
    sparklePrimary: '#38BDF8',
    sparkleSecondary: '#FFFFFF',
    tileTint: 'rgba(241, 245, 249, 0.46)',
    tileBorder: 'rgba(56, 189, 248, 0.26)',
    watermarkColor: 'rgba(37, 84, 212, 0.12)',
    watermarkKind: 'systems',
    characterPool: ['sparkychip', 'gearbot', 'novacoder', 'bytefox', 'mazerover'],
  },
  media: {
    key: 'media',
    label: 'Creating Media',
    baseGradientLight:
      'linear-gradient(135deg, #FFE5DD 0%, #FFF2C4 38%, #EDE3FF 74%, #FFE1D9 100%)',
    baseGradientDark:
      'linear-gradient(135deg, #21101C 0%, #261C12 42%, #1E1336 76%, #24121E 100%)',
    waveA: 'rgba(224, 78, 50, 0.28)',
    waveB: 'rgba(245, 158, 11, 0.26)',
    waveC: 'rgba(139, 92, 246, 0.24)',
    sparklePrimary: '#E04E32',
    sparkleSecondary: '#FACC15',
    tileTint: 'rgba(255, 247, 237, 0.46)',
    tileBorder: 'rgba(224, 78, 50, 0.24)',
    watermarkColor: 'rgba(224, 78, 50, 0.12)',
    watermarkKind: 'media',
    characterPool: ['pixelina', 'sketchfox', 'skydash', 'bitbot'],
  },
  data: {
    key: 'data',
    label: 'Data & Information',
    baseGradientLight:
      'linear-gradient(135deg, #DAF9EE 0%, #DCEEFF 42%, #FFF0D1 76%, #D7F7EC 100%)',
    baseGradientDark:
      'linear-gradient(135deg, #06211C 0%, #091F36 42%, #261D10 76%, #07201A 100%)',
    waveA: 'rgba(16, 185, 129, 0.28)',
    waveB: 'rgba(37, 99, 235, 0.25)',
    waveC: 'rgba(217, 138, 22, 0.26)',
    sparklePrimary: '#10B981',
    sparkleSecondary: '#F5A623',
    tileTint: 'rgba(236, 253, 245, 0.44)',
    tileBorder: 'rgba(16, 185, 129, 0.25)',
    watermarkColor: 'rgba(16, 185, 129, 0.12)',
    watermarkKind: 'data',
    characterPool: ['datapanda', 'bytefox', 'sparkychip', 'pixelina'],
  },
  safety: {
    key: 'safety',
    label: 'E-Safety, Revision & Mini-Games',
    baseGradientLight:
      'linear-gradient(135deg, #D9F7FC 0%, #FFF2C9 42%, #DDE8FF 76%, #D7F5FA 100%)',
    baseGradientDark:
      'linear-gradient(135deg, #07202B 0%, #241F0D 42%, #0C1A3D 76%, #07202B 100%)',
    waveA: 'rgba(13, 148, 136, 0.28)',
    waveB: 'rgba(245, 158, 11, 0.26)',
    waveC: 'rgba(37, 84, 212, 0.25)',
    sparklePrimary: '#F59E0B',
    sparkleSecondary: '#14B8A6',
    tileTint: 'rgba(240, 253, 250, 0.45)',
    tileBorder: 'rgba(20, 184, 166, 0.26)',
    watermarkColor: 'rgba(37, 84, 212, 0.12)',
    watermarkKind: 'safety',
    characterPool: ['studycoach', 'bitbot', 'datapanda', 'skydash', 'sparkychip'],
  },
};

export type ActiveUnitInput =
  | (Pick<Unit, 'id' | 'title' | 'strand'> & Partial<Pick<Unit, 'yearGroup'>>)
  | string
  | null
  | undefined;

const YEAR_KEY_PREFIX: Record<string, string> = {
  'Year 3': 'y3',
  'Year 4': 'y4',
  'Year 5': 'y5',
  'Year 6': 'y6',
};

const THEME_FALLBACK_UNIT_VISUAL: Record<AmbientThemeKey, string | null> = {
  default: null,
  coding: '/assets/unit-visuals/y4-u3.jpg',
  systems: '/assets/unit-visuals/y6-u1.jpg',
  media: '/assets/unit-visuals/y4-u2.jpg',
  data: '/assets/unit-visuals/y5-u4.jpg',
  safety: '/assets/unit-visuals/y3-u5.jpg',
};

/**
 * Resolves the real-world unit photograph path (`/assets/unit-visuals/yX-uY.jpg`)
 * used as a subtle frosted card backdrop for the current lesson.
 */
export function resolveUnitCardBackgroundImage(
  activeUnit?: ActiveUnitInput,
  themeKey: AmbientThemeKey = 'default'
): string | null {
  if (activeUnit && typeof activeUnit !== 'string') {
    const idMatch = (activeUnit.id ?? '').toLowerCase().match(/y([3-6])-u([1-6])/);
    if (idMatch) {
      return `/assets/unit-visuals/y${idMatch[1]}-u${idMatch[2]}.jpg`;
    }
    const yr = activeUnit.yearGroup ? YEAR_KEY_PREFIX[activeUnit.yearGroup] : undefined;
    const titleMatch = (activeUnit.title ?? '').toLowerCase().match(/unit\s*([1-6])/);
    if (yr && titleMatch) {
      return `/assets/unit-visuals/${yr}-u${titleMatch[1]}.jpg`;
    }
    if (yr) {
      return `/assets/unit-visuals/${yr}-u1.jpg`;
    }
  } else if (typeof activeUnit === 'string') {
    const idMatch = activeUnit.toLowerCase().match(/y([3-6])-u([1-6])/);
    if (idMatch) {
      return `/assets/unit-visuals/y${idMatch[1]}-u${idMatch[2]}.jpg`;
    }
  }
  return THEME_FALLBACK_UNIT_VISUAL[themeKey] ?? null;
}

export function resolveAmbientThemeKey(
  activeUnit?: ActiveUnitInput,
  contextHint?: string | null
): AmbientThemeKey {
  const hint = (contextHint ?? '').toLowerCase();
  if (
    hint.includes('game') ||
    hint.includes('safety') ||
    hint.includes('esafety') ||
    hint.includes('revision') ||
    hint.includes('quiz') ||
    hint.includes('arcade')
  ) {
    return 'safety';
  }

  if (!activeUnit) return 'default';

  const text =
    typeof activeUnit === 'string'
      ? activeUnit.toLowerCase()
      : `${activeUnit.strand ?? ''} ${activeUnit.title ?? ''} ${activeUnit.id ?? ''}`.toLowerCase();

  if (!text.trim()) return 'default';

  if (
    text.includes('safety') ||
    text.includes('e-safety') ||
    text.includes('online') ||
    text.includes('cyber') ||
    text.includes('revision') ||
    text.includes('game')
  ) {
    return 'safety';
  }

  if (
    text.includes('media') ||
    text.includes('animation') ||
    text.includes('stop-frame') ||
    text.includes('audio') ||
    text.includes('podcast') ||
    text.includes('video') ||
    text.includes('photo') ||
    text.includes('vector') ||
    text.includes('3d') ||
    text.includes('publish') ||
    text.includes('webpage')
  ) {
    return 'media';
  }

  if (
    text.includes('data') ||
    text.includes('spreadsheet') ||
    text.includes('database') ||
    text.includes('branching') ||
    text.includes('logger') ||
    text.includes('information') ||
    text.includes('pictogram') ||
    text.includes('graph')
  ) {
    return 'data';
  }

  if (
    text.includes('program') ||
    text.includes('coding') ||
    text.includes('algorithm') ||
    text.includes('sequenc') ||
    text.includes('repetit') ||
    text.includes('selection') ||
    text.includes('variab') ||
    text.includes('sens') ||
    text.includes('event') ||
    text.includes('scratch') ||
    text.includes('logo') ||
    text.includes('micro:bit') ||
    text.includes('crumble') ||
    text.includes('debug')
  ) {
    return 'coding';
  }

  if (
    text.includes('system') ||
    text.includes('network') ||
    text.includes('hardware') ||
    text.includes('internet') ||
    text.includes('communicat') ||
    text.includes('connect') ||
    text.includes('sharing') ||
    text.includes('computer')
  ) {
    return 'systems';
  }

  return 'default';
}

// Lightweight global store so any portal/tab can broadcast the active KS2 unit
// directly to the root <UnitAmbientBackground /> without prop drilling.
interface AmbientUnitSnapshot {
  activeUnit: ActiveUnitInput;
  contextHint: string | null;
  pageKey: string;
}

let currentSnapshot: AmbientUnitSnapshot = {
  activeUnit: null,
  contextHint: null,
  pageKey: 'initial',
};

const listeners = new Set<() => void>();

export function setGlobalAmbientUnit(
  activeUnit: ActiveUnitInput,
  contextHint: string | null = null,
  pageKey?: string | null
): void {
  const prevUnitKey =
    typeof currentSnapshot.activeUnit === 'string'
      ? currentSnapshot.activeUnit
      : currentSnapshot.activeUnit?.id ?? '';
  const nextUnitKey =
    typeof activeUnit === 'string' ? activeUnit : activeUnit?.id ?? '';
  const prevHint = currentSnapshot.contextHint ?? '';
  const nextHint = contextHint ?? '';
  const nextPageKey = pageKey ?? `${nextUnitKey}:${nextHint}`;
  if (
    prevUnitKey === nextUnitKey &&
    prevHint === nextHint &&
    currentSnapshot.pageKey === nextPageKey
  ) {
    return;
  }

  currentSnapshot = {
    activeUnit: activeUnit ?? null,
    contextHint: contextHint ?? null,
    pageKey: nextPageKey,
  };
  for (const listener of listeners) {
    listener();
  }
}

export function useGlobalAmbientUnit(): AmbientUnitSnapshot {
  return useSyncExternalStore(
    (onStoreChange) => {
      listeners.add(onStoreChange);
      return () => {
        listeners.delete(onStoreChange);
      };
    },
    () => currentSnapshot,
    () => currentSnapshot
  );
}
