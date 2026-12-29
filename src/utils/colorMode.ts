import { useEffect, useState } from 'react';

export type ColorModePreference = 'auto' | 'light' | 'dark';
export type ResolvedColorMode = 'light' | 'dark';

const STORAGE_KEY = 'mycomputing_color_mode_v1';
const EVENT_NAME = 'mycomputing:color-mode-change';

export function getColorModePreference(): ColorModePreference {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'auto') return raw;
  } catch {
    // Ignore storage access errors (private browsing)
  }
  return 'auto';
}

export function resolveColorMode(pref: ColorModePreference): ResolvedColorMode {
  if (pref === 'light' || pref === 'dark') return pref;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

function applyDocumentColorMode(resolved: ResolvedColorMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.colorMode = resolved;
}

export function setColorModePreference(pref: ColorModePreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, pref);
  } catch {
    // Ignore storage access errors
  }
  applyDocumentColorMode(resolveColorMode(pref));
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: pref }));
}

export function cycleColorModePreference(current: ColorModePreference): ColorModePreference {
  if (current === 'auto') return 'dark';
  if (current === 'dark') return 'light';
  return 'auto';
}

/**
 * React hook exposing the active Light / Dark / Auto color mode preference
 * and the resolved `'light' | 'dark'` mode, kept synced with `document.documentElement.dataset.colorMode`
 * and OS `prefers-color-scheme` changes.
 */
export function useColorMode(): {
  preference: ColorModePreference;
  resolvedColorMode: ResolvedColorMode;
  setPreference: (pref: ColorModePreference) => void;
  cyclePreference: () => void;
} {
  const [preference, setPrefState] = useState<ColorModePreference>(() =>
    getColorModePreference()
  );
  const [resolvedColorMode, setResolved] = useState<ResolvedColorMode>(() =>
    resolveColorMode(getColorModePreference())
  );

  useEffect(() => {
    const sync = (nextPref?: ColorModePreference) => {
      const pref = nextPref ?? getColorModePreference();
      const resolved = resolveColorMode(pref);
      setPrefState(pref);
      setResolved(resolved);
      applyDocumentColorMode(resolved);
    };

    sync();

    const onCustom = (ev: Event) => {
      const detail = (ev as CustomEvent<ColorModePreference>).detail;
      sync(detail);
    };

    const mql =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
    const onMedia = () => sync();

    window.addEventListener(EVENT_NAME, onCustom);
    window.addEventListener('storage', onMedia);
    if (mql) {
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', onMedia);
      } else {
        mql.addListener(onMedia);
      }
    }

    return () => {
      window.removeEventListener(EVENT_NAME, onCustom);
      window.removeEventListener('storage', onMedia);
      if (mql) {
        if (typeof mql.removeEventListener === 'function') {
          mql.removeEventListener('change', onMedia);
        } else {
          mql.removeListener(onMedia);
        }
      }
    };
  }, []);

  return {
    preference,
    resolvedColorMode,
    setPreference: setColorModePreference,
    cyclePreference: () => setColorModePreference(cycleColorModePreference(preference)),
  };
}
