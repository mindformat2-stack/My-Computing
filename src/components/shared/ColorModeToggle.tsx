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
        compact ? 'studio-btn-sm' : 'studio-btn-md'
      } inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold transition-all whitespace-nowrap shrink-0 ${
        isDarkSurface
          ? 'border-white/20 bg-white/10 text-slate-100 hover:bg-white/18'
          : 'border-slate-300/80 bg-white/75 text-ink-primary hover:bg-white/95 backdrop-blur-md shadow-xs'
      } ${className}`}
    >
      <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
