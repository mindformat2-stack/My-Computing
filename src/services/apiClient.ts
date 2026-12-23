import type { TeacherRole } from '../types/afl';

/**
 * High-level typed HTTP client for MyComputing backend API routes.
 * Centralises JSON headers, same-origin credentials, error parsing, and typed responses.
 */

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

export async function postApiJson<TResponse, TBody = Record<string, unknown>>(
  url: string,
  body: TBody,
  options?: { signal?: AbortSignal }
): Promise<ApiResult<TResponse>> {
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(body),
    signal: options?.signal,
  });

  const payload = (await resp.json().catch(() => ({}))) as TResponse & { error?: string };
  if (!resp.ok) {
    return {
      ok: false,
      status: resp.status,
      error: payload?.error || `Request failed (${resp.status})`,
    };
  }
  return { ok: true, status: resp.status, data: payload };
}

export const apiClient = {
  verifyTeacherPin(pin: string, role: TeacherRole) {
    return postApiJson<{ ok: boolean; role?: TeacherRole; error?: string }>(
      '/api/auth/verify-pin',
      { pin, role }
    );
  },

  generateSmartReply(params: {
    studentName: string;
    yearGroup: string;
    unitTitle: string;
    lessonTitle: string;
    ragSnapshot?: string;
    pupilMessage: string;
    fallbackDraft: string;
  }) {
    return postApiJson<{ reply: string; source: 'gemini' | 'rule-engine' }>(
      '/api/ai/smart-reply',
      params
    );
  },
};
