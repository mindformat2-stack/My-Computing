import { useEffect, useRef, useState } from 'react';
import type { LiveQuizArenaState, PushedFocusSignal } from '../types/afl';

interface RawClassroomSignalEvent {
  mode?: string;
  className?: string;
  pushedAt?: string;
  expiresAt?: string;
  allowAtHome?: boolean;
}

/**
 * Subscribes to /api/classroom/events via Server-Sent Events (SSE) for sub-second
 * delivery of teacher Eyes-Front / Quiet-Coding / Save-Logoff focus signals across lab PCs.
 *
 * Returns:
 * - `undefined` when no SSE event has been received yet (fall back to store snapshot)
 * - `null` when the teacher explicitly cleared the focus signal over SSE
 * - `PushedFocusSignal` when an active live focus signal was pushed
 */
export function useLiveClassroomStream(enabled: boolean): PushedFocusSignal | null | undefined {
  const [liveSignal, setLiveSignal] = useState<PushedFocusSignal | null | undefined>(undefined);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof EventSource === 'undefined') {
      return;
    }

    let source: EventSource | null = null;
    try {
      source = new EventSource('/api/classroom/events', { withCredentials: true });
    } catch {
      return;
    }

    const handleSignal = (event: MessageEvent) => {
      try {
        const parsed = JSON.parse(String(event.data || '{}')) as RawClassroomSignalEvent;
        if (parsed.mode === 'clear') {
          setLiveSignal(null);
          return;
        }
        if (
          parsed.mode === 'eyes-front' ||
          parsed.mode === 'quiet-coding' ||
          parsed.mode === 'save-logoff'
        ) {
          setLiveSignal({
            mode: parsed.mode,
            ...(parsed.className ? { className: parsed.className } : {}),
            pushedAt: parsed.pushedAt || new Date().toISOString(),
            ...(parsed.expiresAt ? { expiresAt: parsed.expiresAt } : {}),
            allowAtHome: Boolean(parsed.allowAtHome),
          });
        }
      } catch {
        // Ignore malformed SSE packets
      }
    };

    source.addEventListener('classroom-signal', handleSignal as EventListener);

    return () => {
      source?.removeEventListener('classroom-signal', handleSignal as EventListener);
      source?.close();
    };
  }, [enabled]);

  return liveSignal;
}

export interface LiveSilentHandAlert {
  studentCode: string;
  studentName: string;
  className: string;
  lessonId: string;
  needsHelp: boolean;
  at: string;
}

export interface LivePollVoteAlert {
  studentCode: string;
  optionIndex: number;
  at: string;
}

/**
 * Teacher-side real-time SSE subscriber for instant Silent Hand help requests
 * and Live Class Exit Poll vote updates. Deduplicates repeat packets cleanly.
 */
export function useTeacherClassroomLiveAlerts(
  enabled: boolean,
  callbacks: {
    onSilentHand?: (alert: LiveSilentHandAlert) => void;
    onPollVote?: (vote: LivePollVoteAlert) => void;
  }
): void {
  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof EventSource === 'undefined') {
      return;
    }

    let source: EventSource | null = null;
    try {
      source = new EventSource('/api/classroom/events', { withCredentials: true });
    } catch {
      return;
    }

    const recentHandKeys = new Set<string>();

    const handleSilentHand = (event: MessageEvent) => {
      try {
        const parsed = JSON.parse(String(event.data || '{}')) as LiveSilentHandAlert;
        if (!parsed.studentCode || !parsed.needsHelp) return;
        const dedupeKey = `${parsed.studentCode}::${parsed.at}`;
        if (recentHandKeys.has(dedupeKey)) return;
        recentHandKeys.add(dedupeKey);
        if (recentHandKeys.size > 100) recentHandKeys.clear();
        callbacksRef.current.onSilentHand?.(parsed);
      } catch {
        // Ignore malformed packet
      }
    };

    const handlePollVote = (event: MessageEvent) => {
      try {
        const parsed = JSON.parse(String(event.data || '{}')) as LivePollVoteAlert;
        if (!parsed.studentCode || typeof parsed.optionIndex !== 'number') return;
        callbacksRef.current.onPollVote?.(parsed);
      } catch {
        // Ignore malformed packet
      }
    };

    source.addEventListener('silent-hand', handleSilentHand as EventListener);
    source.addEventListener('exit-poll-vote', handlePollVote as EventListener);

    return () => {
      source?.removeEventListener('silent-hand', handleSilentHand as EventListener);
      source?.removeEventListener('exit-poll-vote', handlePollVote as EventListener);
      source?.close();
    };
  }, [enabled]);
}

/**
 * Real-time SSE subscriber for the Synced Whole-Class Live Quiz Arena (Host + 25 Lab PCs).
 */
export function useLiveQuizArenaStream(enabled: boolean): LiveQuizArenaState | null {
  const [arena, setArena] = useState<LiveQuizArenaState | null>(null);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof EventSource === 'undefined') {
      return;
    }

    let source: EventSource | null = null;
    try {
      source = new EventSource('/api/classroom/events', { withCredentials: true });
    } catch {
      return;
    }

    const handleArena = (event: MessageEvent) => {
      try {
        const parsed = JSON.parse(String(event.data || '{}')) as LiveQuizArenaState & {
          ended?: boolean;
        };
        if (parsed.ended) {
          setArena(null);
          return;
        }
        if (parsed.arenaId) {
          setArena(parsed);
        }
      } catch {
        // Ignore malformed SSE packet
      }
    };

    source.addEventListener('live-quiz-arena', handleArena as EventListener);
    return () => {
      source?.removeEventListener('live-quiz-arena', handleArena as EventListener);
      source?.close();
    };
  }, [enabled]);

  return arena;
}
