import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Sequential staggered reward presentation queue.
 * Ensures badges, certificates, unlocks, and milestone celebrations appear one at a time
 * in a calm, professional rhythm instead of popping up all at once.
 */
export function useRewardQueue<T extends { id: string }>(gapMs = 1200) {
  const [queue, setQueue] = useState<T[]>([]);
  const [active, setActive] = useState<T | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const timerRef = useRef<number | null>(null);

  const enqueue = useCallback((items: T | T[]) => {
    const list = Array.isArray(items) ? items : [items];
    const fresh = list.filter((item) => {
      if (!item?.id || seenIdsRef.current.has(item.id)) return false;
      seenIdsRef.current.add(item.id);
      return true;
    });
    if (fresh.length === 0) return;
    setQueue((prev) => [...prev, ...fresh]);
  }, []);

  const dismissCurrent = useCallback(() => {
    setActive(null);
  }, []);

  const clearAll = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setActive(null);
    setQueue([]);
  }, []);

  useEffect(() => {
    if (active !== null || queue.length === 0) return;
    const delay = seenIdsRef.current.size <= 1 ? 250 : gapMs;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setQueue((prev) => {
        if (prev.length === 0) return prev;
        const [next, ...rest] = prev;
        setActive(next);
        return rest;
      });
    }, delay);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [active, queue.length, gapMs]);

  return {
    activeReward: active,
    pendingCount: queue.length,
    enqueueReward: enqueue,
    dismissReward: dismissCurrent,
    clearRewards: clearAll,
  };
}
