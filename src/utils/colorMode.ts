import { useCallback, useEffect, useState } from 'react';

export type ColorModePreference = 'auto' | 'dark' | 'light';
export type EffectiveColorMode = 'light' | 'dark';

const STORAGE_KEY = 'mycomputing.colorMode.v1';
const CHANGE_EVENT = 'mycomputing:color-mode-change';

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function getColorModePreference(): ColorModePreference {
  if (typeof window === 'undefined') return 'auto';
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'dark' || stored === 'light' || stored === 'auto') {
      return stored;
    }
  } catch {
    // Ignore restricted storage environments
  }
  return 'auto';
}

export function resolveEffectiveColorMode(pref: ColorModePreference): EffectiveColorMode {
  if (pref === 'dark') return 'dark';
  if (pref === 'light') return 'light';
  return getSystemPrefersDark() ? 'dark' : 'light';
}

export function applyColorModeToDocument(pref: ColorModePreference): EffectiveColorMode {
  const effective = resolveEffectiveColorMode(pref);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.colorMode = effective;
    root.dataset.colorModePref = pref;
    root.classList.toggle('dark', effective === 'dark');
    root.style.colorScheme = effective;
  }
  return effective;
}

export function setColorModePreference(pref: ColorModePreference): EffectiveColorMode {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, pref);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }
  const effective = applyColorModeToDocument(pref);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { pref, effective } }));
  }
  return effective;
}

export function cycleColorModePreference(current: ColorModePreference): ColorModePreference {
  if (current === 'auto') return 'dark';
  if (current === 'dark') return 'light';
  return 'auto';
}

export function initColorMode(): EffectiveColorMode {
  return applyColorModeToDocument(getColorModePreference());
}

export function useColorMode(): {
  preference: ColorModePreference;
  effectiveMode: EffectiveColorMode;
  isDark: boolean;
  setPreference: (pref: ColorModePreference) => void;
  cycleMode: () => void;
} {
  const [preference, setPreferenceState] = useState<ColorModePreference>(() =>
    getColorModePreference()
  );
  const [effectiveMode, setEffectiveMode] = useState<EffectiveColorMode>(() =>
    applyColorModeToDocument(getColorModePreference())
  );

  useEffect(() => {
    const sync = () => {
      const pref = getColorModePreference();
      setPreferenceState(pref);
      setEffectiveMode(applyColorModeToDocument(pref));
    };

    const media =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

    const handleMediaChange = () => {
      if (getColorModePreference() === 'auto') {
        setEffectiveMode(applyColorModeToDocument('auto'));
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key !== null && e.key !== STORAGE_KEY) return;
      sync();
    };

    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener('storage', handleStorage);
    if (media) {
      if (typeof media.addEventListener === 'function') {
        media.addEventListener('change', handleMediaChange);
      } else if (typeof media.addListener === 'function') {
        media.addListener(handleMediaChange);
      }
    }

    sync();

    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener('storage', handleStorage);
      if (media) {
        if (typeof media.removeEventListener === 'function') {
          media.removeEventListener('change', handleMediaChange);
        } else if (typeof media.removeListener === 'function') {
          media.removeListener(handleMediaChange);
        }
      }
    };
  }, []);

  const setPreference = useCallback((pref: ColorModePreference) => {
    setPreferenceState(pref);
    setEffectiveMode(setColorModePreference(pref));
  }, []);

  const cycleMode = useCallback(() => {
    const next = cycleColorModePreference(getColorModePreference());
    setPreference(next);
  }, [setPreference]);

  return {
    preference,
    effectiveMode,
    isDark: effectiveMode === 'dark',
    setPreference,
    cycleMode,
  };
}
