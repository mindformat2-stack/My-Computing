import { useCallback, useEffect, useRef, useState } from 'react';

interface UseInactivityTimerOptions {
  durationSeconds: number;
  onExpire: () => void;
}

export interface InactivityTimerState {
  secondsLeft: number;
  formatted: string;
  isUrgent: boolean;
  resetTimer: () => void;
}

/**
 * Declarative inactivity countdown hook shared by Pupil and Teacher auto-lock guards.
 * Resets automatically on pointer, keyboard, scroll, or touch activity.
 */
export function useInactivityTimer({
  durationSeconds,
  onExpire,
}: UseInactivityTimerOptions): InactivityTimerState {
  const [secondsLeft, setSecondsLeft] = useState(durationSeconds);
  const lastActivityRef = useRef<number>(Date.now());
  const expiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  const resetTimer = useCallback(() => {
    lastActivityRef.current = Date.now();
    expiredRef.current = false;
    setSecondsLeft(durationSeconds);
  }, [durationSeconds]);

  useEffect(() => {
    resetTimer();
  }, [resetTimer]);

  useEffect(() => {
    const handleActivity = () => {
      lastActivityRef.current = Date.now();
      expiredRef.current = false;
    };

    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'mousemove',
      'scroll',
      'touchstart',
    ];
    events.forEach((evt) => window.addEventListener(evt, handleActivity, { passive: true }));

    const interval = window.setInterval(() => {
      const elapsedSec = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      const remaining = Math.max(0, durationSeconds - elapsedSec);
      setSecondsLeft(remaining);

      if (remaining === 0 && !expiredRef.current) {
        expiredRef.current = true;
        onExpireRef.current();
      }
    }, 1000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, handleActivity));
      window.clearInterval(interval);
    };
  }, [durationSeconds]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  return {
    secondsLeft,
    formatted: `${mins}:${secs.toString().padStart(2, '0')}`,
    isUrgent: secondsLeft <= 120,
    resetTimer,
  };
}
