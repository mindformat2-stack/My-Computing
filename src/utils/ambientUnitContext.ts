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
      'linear-gradient(135deg, #EEF6FF 0%, #FFF9F0 36%, #FFF1EB 68%, #E6F0FF 100%)',
    baseGradientDark:
      'linear-gradient(135deg, #071022 0%, #0C1A38 40%, #101A33 72%, #09152B 100%)',
    waveA: 'rgba(29, 78, 216, 0.16)',
    waveB: 'rgba(253, 186, 116, 0.18)',
    waveC: 'rgba(125, 211, 252, 0.22)',
    sparklePrimary: '#F59E0B',
    sparkleSecondary: '#FFFFFF',
    tileTint: 'rgba(255, 255, 255, 0.34)',
    tileBorder: 'rgba(29, 78, 216, 0.14)',
    watermarkColor: 'rgba(29, 78, 216, 0.08)',
    watermarkKind: 'none',
    characterPool: ['bitbot', 'novacoder', 'pixelina', 'sparkychip', 'datapanda', 'skydash'],
  },
  coding: {
    key: 'coding',
    label: 'Coding & Algorithms',
    baseGradientLight:
      'linear-gradient(135deg, #E8F5FF 0%, #E7FBF5 42%, #FFF8E8 76%, #E5F4FF 100%)',
    baseGradientDark:
      'linear-gradient(135deg, #061321 0%, #072026 45%, #161F2A 78%, #071525 100%)',
    waveA: 'rgba(15, 139, 109, 0.18)',
    waveB: 'rgba(56, 189, 248, 0.2)',
    waveC: 'rgba(245, 158, 11, 0.16)',
    sparklePrimary: '#0F8B6D',
    sparkleSecondary: '#F59E0B',
    tileTint: 'rgba(236, 253, 245, 0.38)',
    tileBorder: 'rgba(15, 139, 109, 0.18)',
    watermarkColor: 'rgba(15, 139, 109, 0.1)',
    watermarkKind: 'coding',
    characterPool: ['bitbot', 'bytefox', 'datapanda', 'glitchbug', 'turret', 'mazerover'],
  },
  systems: {
    key: 'systems',
    label: 'Computer Systems, Networks & Hardware',
    baseGradientLight:
      'linear-gradient(135deg, #EAF1F8 0%, #E4F8FC 40%, #F0EEF9 74%, #E6EFFA 100%)',
    baseGradientDark:
      'linear-gradient(135deg, #07101E 0%, #0B1F30 42%, #13182E 76%, #071321 100%)',
    waveA: 'rgba(37, 84, 212, 0.16)',
    waveB: 'rgba(6, 182, 212, 0.18)',
    waveC: 'rgba(167, 139, 250, 0.16)',
    sparklePrimary: '#38BDF8',
    sparkleSecondary: '#FFFFFF',
    tileTint: 'rgba(241, 245, 249, 0.42)',
    tileBorder: 'rgba(56, 189, 248, 0.22)',
    watermarkColor: 'rgba(37, 84, 212, 0.09)',
    watermarkKind: 'systems',
    characterPool: ['sparkychip', 'gearbot', 'novacoder', 'bytefox', 'mazerover'],
  },
  media: {
    key: 'media',
    label: 'Creating Media',
    baseGradientLight:
      'linear-gradient(135deg, #FFF1EC 0%, #FFF9DC 38%, #F4EEFF 74%, #FFECE6 100%)',
    baseGradientDark:
      'linear-gradient(135deg, #1A0F18 0%, #1F1912 42%, #181129 76%, #1B1019 100%)',
    waveA: 'rgba(244, 107, 83, 0.18)',
    waveB: 'rgba(250, 204, 21, 0.18)',
    waveC: 'rgba(167, 139, 250, 0.18)',
    sparklePrimary: '#F46B53',
    sparkleSecondary: '#FACC15',
    tileTint: 'rgba(255, 247, 237, 0.42)',
    tileBorder: 'rgba(244, 107, 83, 0.18)',
    watermarkColor: 'rgba(244, 107, 83, 0.1)',
    watermarkKind: 'media',
    characterPool: ['pixelina', 'sketchfox', 'skydash', 'bitbot'],
  },
  data: {
    key: 'data',
    label: 'Data & Information',
    baseGradientLight:
      'linear-gradient(135deg, #E8FBF4 0%, #EAF4FF 42%, #FDF5E6 76%, #E7F9F2 100%)',
    baseGradientDark:
      'linear-gradient(135deg, #061A16 0%, #091829 42%, #1E1911 76%, #071915 100%)',
    waveA: 'rgba(16, 185, 129, 0.18)',
    waveB: 'rgba(59, 130, 246, 0.16)',
    waveC: 'rgba(245, 166, 35, 0.18)',
    sparklePrimary: '#10B981',
    sparkleSecondary: '#F5A623',
    tileTint: 'rgba(236, 253, 245, 0.4)',
    tileBorder: 'rgba(16, 185, 129, 0.2)',
    watermarkColor: 'rgba(16, 185, 129, 0.1)',
    watermarkKind: 'data',
    characterPool: ['datapanda', 'bytefox', 'sparkychip', 'pixelina'],
  },
  safety: {
    key: 'safety',
    label: 'E-Safety, Revision & Mini-Games',
    baseGradientLight:
      'linear-gradient(135deg, #E6FAFC 0%, #FFF8E1 42%, #E8F0FF 76%, #E4F8FA 100%)',
    baseGradientDark:
      'linear-gradient(135deg, #061820 0%, #1C1A0E 42%, #0B1633 76%, #061821 100%)',
    waveA: 'rgba(20, 184, 166, 0.18)',
    waveB: 'rgba(245, 158, 11, 0.18)',
    waveC: 'rgba(29, 78, 216, 0.16)',
    sparklePrimary: '#F59E0B',
    sparkleSecondary: '#14B8A6',
    tileTint: 'rgba(240, 253, 250, 0.4)',
    tileBorder: 'rgba(20, 184, 166, 0.2)',
    watermarkColor: 'rgba(29, 78, 216, 0.09)',
    watermarkKind: 'safety',
    characterPool: ['studycoach', 'bitbot', 'datapanda', 'skydash', 'sparkychip'],
  },
};

export type ActiveUnitInput = Pick<Unit, 'id' | 'title' | 'strand'> | string | null | undefined;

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
