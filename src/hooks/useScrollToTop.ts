import { useEffect } from 'react';

/**
 * Smoothly scrolls the window (and optional container ref) back to top whenever
 * a navigation key changes — ensuring users always see the top of a new section.
 */
export function useScrollToTop(
  deps: readonly unknown[],
  containerEl?: HTMLElement | null
): void {
  useEffect(() => {
    try {
      if (containerEl && typeof containerEl.scrollTo === 'function') {
        containerEl.scrollTo({ top: 0, behavior: 'smooth' });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      window.scrollTo(0, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
