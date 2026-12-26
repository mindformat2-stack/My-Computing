import { useEffect, useRef } from 'react';

/**
 * Declarative keyboard hook that invokes onEscape when the Escape key is pressed.
 * Stores callback in a ref so inline arrow handlers never detach/re-attach listeners on render.
 */
export function useEscapeKey(enabled: boolean, onEscape: () => void): void {
  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;

  useEffect(() => {
    if (!enabled) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onEscapeRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled]);
}
