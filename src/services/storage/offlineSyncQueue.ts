/**
 * Classroom Wi-Fi Resilience — Offline Mutation Retry Queue
 *
 * When a school Chromebook or tablet briefly loses internet mid-lesson,
 * pupil concerns, private messages, and lesson progress snapshots are queued
 * locally and flushed automatically as soon as connectivity returns.
 */

export interface QueuedApiRequest {
  id: string;
  url: string;
  body: Record<string, unknown>;
  createdAt: string;
  attempts: number;
}

const OFFLINE_QUEUE_STORAGE_KEY = 'mycomputing_offline_sync_queue_v1';
const MAX_QUEUED_REQUESTS = 60;
const MAX_RETRY_ATTEMPTS = 8;

const ALLOWED_QUEUE_PATHS = new Set([
  '/api/pupil/concern',
  '/api/pupil/messages',
  '/api/pupil/progress',
  '/api/teacher/messages/reply',
  '/api/teacher/messages/mark-read',
]);

let isFlushing = false;
let autoListenerAttached = false;

function readQueue(): QueuedApiRequest[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQueue(items: QueuedApiRequest[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(OFFLINE_QUEUE_STORAGE_KEY);
    } else {
      window.localStorage.setItem(
        OFFLINE_QUEUE_STORAGE_KEY,
        JSON.stringify(items.slice(-MAX_QUEUED_REQUESTS))
      );
    }
  } catch {
    // Ignore storage quota errors in restricted frames
  }
}

export function getOfflineQueueLength(): number {
  return readQueue().length;
}

export function enqueueOfflineApiPost(url: string, body: Record<string, unknown>): void {
  if (!ALLOWED_QUEUE_PATHS.has(url)) return;
  const current = readQueue();

  // Deduplicate repeated pupil progress updates for the same student + lesson
  if (url === '/api/pupil/progress') {
    const keyCode = String(body.studentCode ?? '');
    const keyLesson = String(body.lessonId ?? '');
    const existingIdx = current.findIndex(
      (item) =>
        item.url === url &&
        String(item.body.studentCode ?? '') === keyCode &&
        String(item.body.lessonId ?? '') === keyLesson
    );
    if (existingIdx >= 0) {
      current[existingIdx] = {
        ...current[existingIdx],
        body: { ...current[existingIdx].body, ...body },
        createdAt: new Date().toISOString(),
      };
      writeQueue(current);
      return;
    }
  }

  current.push({
    id: `oq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    url,
    body,
    createdAt: new Date().toISOString(),
    attempts: 0,
  });
  writeQueue(current);
}

export async function flushOfflineSyncQueue(): Promise<{ flushed: number; remaining: number }> {
  if (isFlushing || typeof window === 'undefined' || typeof fetch === 'undefined') {
    return { flushed: 0, remaining: readQueue().length };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { flushed: 0, remaining: readQueue().length };
  }

  const queue = readQueue();
  if (queue.length === 0) return { flushed: 0, remaining: 0 };

  isFlushing = true;
  let flushed = 0;
  const processedIds = new Set(queue.map((q) => q.id));
  const retryItems: QueuedApiRequest[] = [];

  try {
    for (const item of queue) {
      if (!ALLOWED_QUEUE_PATHS.has(item.url)) continue;
      try {
        const resp = await fetch(item.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          credentials: 'same-origin',
          body: JSON.stringify(item.body),
        });
        if (resp.ok) {
          flushed += 1;
          continue;
        }
        // Drop permanent 4xx errors (except 408/429) so bad items never block the queue
        if (resp.status >= 400 && resp.status < 500 && resp.status !== 408 && resp.status !== 429) {
          continue;
        }
        if (item.attempts + 1 < MAX_RETRY_ATTEMPTS) {
          retryItems.push({ ...item, attempts: item.attempts + 1 });
        }
      } catch {
        // Network still offline — keep item WITHOUT burning retry attempts
        retryItems.push(item);
      }
    }
    // Re-read queue so items enqueued while flushing are never overwritten
    const concurrentAdditions = readQueue().filter((item) => !processedIds.has(item.id));
    const finalQueue = [...retryItems, ...concurrentAdditions];
    writeQueue(finalQueue);
    return { flushed, remaining: finalQueue.length };
  } finally {
    isFlushing = false;
  }
}

export function initOfflineSyncQueueAutoFlush(): void {
  if (autoListenerAttached || typeof window === 'undefined') return;
  autoListenerAttached = true;

  const triggerFlush = () => {
    void flushOfflineSyncQueue();
  };

  window.addEventListener('online', triggerFlush);
  window.addEventListener('focus', triggerFlush);
  // Attempt one gentle flush shortly after app startup in case items were saved before refresh
  window.setTimeout(triggerFlush, 3500);
}
