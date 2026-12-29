import { Monitor, Moon, Sun } from 'lucide-react';
import { type ColorModePreference, useColorMode } from '../../utils/colorMode';
import { magicSoundFx } from '../../utils/magicSoundFx';

interface ColorModeToggleProps {
  compact?: boolean;
  tone?: 'light' | 'dark';
  className?: string;
}

const LABEL_MAP: Record<ColorModePreference, string> = {
  auto: 'Auto',
  dark: 'Dark',
  light: 'Light',
};

const NEXT_LABEL_MAP: Record<ColorModePreference, string> = {
  auto: 'Dark',
  dark: 'Light',
  light: 'Auto',
};

/**
 * Compact Auto / Dark / Light adaptive color-mode cycle control using uniform
 * studio button sizing (36px compact / 40px standard).
 */
export function ColorModeToggle({
  compact = false,
  tone = 'light',
  className = '',
}: ColorModeToggleProps) {
  const { preference, effectiveMode, cycleMode } = useColorMode();
  const Icon = preference === 'auto' ? Monitor : preference === 'dark' ? Moon : Sun;
  const label = LABEL_MAP[preference];
  const isDarkSurface = tone === 'dark' || effectiveMode === 'dark';

  return (
    <button
      type="button"
      onClick={() => {
        magicSoundFx.playTap();
        cycleMode();
      }}
      aria-label={`Appearance: ${label} (${effectiveMode}). Switch to ${NEXT_LABEL_MAP[preference]}`}
      title={`Appearance: ${label} · Click for ${NEXT_LABEL_MAP[preference]}`}
      className={`${
        compact
          ? 'h-10 w-10 px-0 sm:h-9 sm:w-auto sm:px-2.5'
          : 'studio-btn-md px-3'
      } inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs font-extrabold transition-all active:scale-[0.97] whitespace-nowrap shrink-0 ${
        isDarkSurface
          ? 'border-white/20 bg-white/10 text-slate-100 hover:bg-white/18'
          : 'border-slate-300/80 bg-white/80 text-ink-primary hover:bg-white backdrop-blur-md shadow-xs'
      } ${className}`}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
