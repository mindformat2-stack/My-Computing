import { Monitor, Moon, Sun } from 'lucide-react';
import { useColorMode } from '../../utils/colorMode';

interface ColorModeToggleProps {
  size?: 'sm' | 'md';
  compactLabel?: boolean;
  className?: string;
}

/**
 * Compact uniform-height Light / Dark / Auto color mode switcher.
 */
export function ColorModeToggle({
  size = 'md',
  compactLabel = false,
  className = '',
}: ColorModeToggleProps) {
  const { preference, resolvedColorMode, cyclePreference } = useColorMode();

  const label =
    preference === 'auto' ? 'Auto' : preference === 'dark' ? 'Dark' : 'Light';
  const nextLabel =
    preference === 'auto' ? 'Dark' : preference === 'dark' ? 'Light' : 'Auto';

  const Icon =
    preference === 'auto' ? Monitor : resolvedColorMode === 'dark' ? Moon : Sun;

  const sizeCls = size === 'sm' ? 'studio-btn-sm' : 'studio-btn-md';

  return (
    <button
      type="button"
      onClick={cyclePreference}
      className={`studio-btn-secondary ${sizeCls} ${className}`}
      aria-label={`Color mode: ${label} (${resolvedColorMode}). Switch to ${nextLabel}.`}
      title={`Color mode: ${label} (currently ${resolvedColorMode}) — click for ${nextLabel}`}
      data-testid="color-mode-toggle"
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className={compactLabel ? 'hidden sm:inline' : ''}>{label}</span>
    </button>
  );
}
