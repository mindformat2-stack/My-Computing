import { Monitor, Moon, Sun } from 'lucide-react';
import { type ColorModePreference, useColorMode } from '../../utils/colorMode';
import { magicSoundFx } from '../../utils/magicSoundFx';

interface ColorModeToggleProps {
  compact?: boolean;
  tone?: 'light' | 'dark';
  className?: string;
  lang?: 'en' | 'ar';
  /** Keep compact icon-only footprint below 2xl to prevent top-bar crowding. */
  iconOnlyBelow2xl?: boolean;
}

const LABEL_MAP: Record<ColorModePreference, string> = {
  auto: 'Auto',
  dark: 'Dark',
  light: 'Light',
};

const LABEL_MAP_AR: Record<ColorModePreference, string> = {
  auto: 'تلقائي',
  dark: 'داكن',
  light: 'فاتح',
};

const NEXT_LABEL_MAP: Record<ColorModePreference, string> = {
  auto: 'Dark',
  dark: 'Light',
  light: 'Auto',
};

const NEXT_LABEL_MAP_AR: Record<ColorModePreference, string> = {
  auto: 'داكن',
  dark: 'فاتح',
  light: 'تلقائي',
};

/**
 * Compact Auto / Dark / Light adaptive color-mode cycle control using uniform
 * studio button sizing (36px compact / 40px standard).
 */
export function ColorModeToggle({
  compact = false,
  tone = 'light',
  className = '',
  lang = 'en',
  iconOnlyBelow2xl = false,
}: ColorModeToggleProps) {
  const { preference, effectiveMode, cycleMode } = useColorMode();
  const isAr = lang === 'ar';
  const Icon = preference === 'auto' ? Monitor : preference === 'dark' ? Moon : Sun;
  const label = isAr ? LABEL_MAP_AR[preference] : LABEL_MAP[preference];
  const nextLabel = isAr ? NEXT_LABEL_MAP_AR[preference] : NEXT_LABEL_MAP[preference];
  const effectiveLabel = isAr
    ? effectiveMode === 'dark'
      ? 'داكن'
      : 'فاتح'
    : effectiveMode;
  const isDarkSurface = tone === 'dark' || effectiveMode === 'dark';

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        magicSoundFx.playTap();
        cycleMode();
      }}
      aria-label={
        isAr
          ? `المظهر: ${label} (${effectiveLabel}). التبديل إلى ${nextLabel}`
          : `Appearance: ${label} (${effectiveMode}). Switch to ${nextLabel}`
      }
      title={
        isAr
          ? `المظهر: ${label} · اضغط للتبديل إلى ${nextLabel}`
          : `Appearance: ${label} · Click for ${nextLabel}`
      }
      className={`${
        compact
          ? iconOnlyBelow2xl
            ? 'min-h-[44px] min-w-[44px] px-0 2xl:w-auto 2xl:px-3'
            : 'min-h-[44px] min-w-[44px] px-0 sm:w-auto sm:px-2.5'
          : 'studio-btn-md px-3'
      } inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs font-extrabold transition-all active:scale-[0.97] whitespace-nowrap shrink-0 ${
        isDarkSurface
          ? 'border-white/20 bg-white/10 text-slate-100 hover:bg-white/18'
          : 'border-slate-300/80 bg-white/80 text-ink-primary hover:bg-white backdrop-blur-md shadow-xs'
      } ${className}`}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className={iconOnlyBelow2xl ? 'hidden 2xl:inline' : 'hidden sm:inline'}>{label}</span>
    </button>
  );
}
