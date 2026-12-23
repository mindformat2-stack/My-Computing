import { useEffect } from 'react';

/**
 * Declarative keyboard hook that invokes onEscape when the Escape key is pressed.
 * Replaces repeated low-level window.addEventListener('keydown', ...) boilerplate.
 */
export function useEscapeKey(enabled: boolean, onEscape: () => void): void {
  useEffect(() => {
    if (!enabled) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onEscape();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, onEscape]);
}
