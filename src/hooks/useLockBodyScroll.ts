import { useEffect } from 'react';

let activeLockCount = 0;

function lockBodyScroll(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (activeLockCount === 0) {
    const html = document.documentElement;
    const body = document.body;

    // Avoid `body { position: fixed }`, which breaks mobile virtual keyboards
    // and causes iOS Safari / Android Chrome to jump or dismiss focused modal inputs.
    html.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';

    body.style.overflow = 'hidden';
    body.style.overscrollBehavior = 'none';
  }
  activeLockCount += 1;
}

function unlockBodyScroll(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  activeLockCount = Math.max(0, activeLockCount - 1);
  if (activeLockCount === 0) {
    const html = document.documentElement;
    const body = document.body;

    html.style.overflow = '';
    html.style.overscrollBehavior = '';

    body.style.overflow = '';
    body.style.overscrollBehavior = '';
  }
}

/**
 * Reference-counted scroll lock that freezes parent window scrolling without
 * mutating `body.style.position = 'fixed'`, keeping mobile on-screen keyboards
 * stable when typing inside modals and drawers.
 */
export function useLockBodyScroll(locked: boolean): void {
  useEffect(() => {
    if (!locked) return;
    lockBodyScroll();
    return () => {
      unlockBodyScroll();
    };
  }, [locked]);
}
