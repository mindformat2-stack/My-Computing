import type { Student, TeacherRole } from '../types/afl';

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
      data: payload,
      error: payload?.error || `Request failed (${resp.status})`,
    };
  }
  return { ok: true, status: resp.status, data: payload };
}

export const apiClient = {
  verifyTeacherPin(pin: string, role: TeacherRole) {
    const pinRole = role === 'super_admin' || role === 'teacher' ? 'admin' : role;
    return postApiJson<{
      ok: boolean;
      role?: TeacherRole;
      staffId?: string;
      email?: string;
      error?: string;
    }>(
      '/api/auth/verify-pin',
      { pin, role: pinRole }
    );
  },

  syncServerPins(params: {
    adminPin?: string;
    coverPin?: string;
    sltPin?: string;
    staffDirectory?: Array<{
      id: string;
      email: string;
      role: TeacherRole;
      active: boolean;
      quickPin?: string;
      isPrimarySuperAdmin?: boolean;
    }>;
  }) {
    return postApiJson<{ ok: boolean; error?: string }>('/api/auth/sync-pins', params);
  },

  exchangeFirebaseSession(params: { idToken: string; role: TeacherRole }) {
    return postApiJson<{ ok: boolean; role?: TeacherRole; email?: string; uid?: string; error?: string }>(
      '/api/auth/firebase-session',
      params
    );
  },

  logoutStaffSession() {
    return postApiJson<{ ok: boolean }>('/api/auth/logout', {});
  },

  syncSessionPolicy(params: {
    enforceAntiSharing: boolean;
    deviceLockMode: 'auto' | '30' | '45' | '60' | 'until_unlock' | 'off';
  }) {
    return postApiJson<{
      ok: boolean;
      enforceAntiSharing?: boolean;
      deviceLockMode?: string;
      error?: string;
    }>('/api/staff/session-policy', params);
  },

  async fetchStaffRoster(): Promise<ApiResult<{ ok: boolean; students: Student[]; count: number }>> {
    const resp = await fetch('/api/staff/roster', {
      method: 'GET',
      credentials: 'same-origin',
    });
    const payload = (await resp.json().catch(() => ({}))) as {
      ok: boolean;
      students: Student[];
      count: number;
      error?: string;
    };
    if (!resp.ok) {
      return { ok: false, status: resp.status, error: payload.error || `Request failed (${resp.status})` };
    }
    return { ok: true, status: resp.status, data: payload };
  },

  saveStaffRoster(students: Student[]) {
    return postApiJson<{ ok: boolean; count: number; error?: string }>('/api/staff/roster', {
      students,
    });
  },

  verifyPupilCode(params: string | {
    code: string;
    deviceId?: string;
    lockMinutes?: number;
    enforceAntiSharing?: boolean;
  }) {
    const payload = typeof params === 'string' ? { code: params } : params;
    return postApiJson<{
      ok: boolean;
      student?: Student;
      sessionToken?: string;
      lockedUntil?: number;
      blockedReason?: 'device_locked' | 'code_active_elsewhere';
      remainingMinutes?: number;
      error?: string;
    }>('/api/pupil/verify-code', payload);
  },

  pupilSessionHeartbeat(params: { code: string; deviceId: string; sessionToken?: string }) {
    return postApiJson<{ ok: boolean; valid?: boolean }>('/api/pupil/session/heartbeat', params);
  },

  unlockPupilDevice(params: { deviceId?: string; code?: string; pin?: string }) {
    return postApiJson<{ ok: boolean; error?: string }>('/api/pupil/session/unlock', params);
  },

  async fetchStaffSessions(): Promise<
    ApiResult<{
      ok: boolean;
      activeDevices: number;
      blockedAttempts: Array<{ at: string; reason: string; codeHash: string }>;
      error?: string;
    }>
  > {
    const resp = await fetch('/api/staff/sessions', {
      method: 'GET',
      credentials: 'same-origin',
    });
    const payload = (await resp.json().catch(() => ({}))) as {
      ok: boolean;
      activeDevices: number;
      blockedAttempts: Array<{ at: string; reason: string; codeHash: string }>;
      error?: string;
    };
    if (!resp.ok) {
      return { ok: false, status: resp.status, error: payload.error || `Request failed (${resp.status})` };
    }
    return { ok: true, status: resp.status, data: payload };
  },

  resetStaffSessions(params: { code?: string; deviceId?: string; all?: boolean }) {
    return postApiJson<{ ok: boolean; cleared?: number; error?: string }>(
      '/api/staff/sessions/reset',
      params
    );
  },

  async getSchoolDriveStatus(): Promise<
    ApiResult<{ configured: boolean; serviceAccountEmail: string | null; environment: string }>
  > {
    const resp = await fetch('/api/drive/school-status', {
      method: 'GET',
      credentials: 'same-origin',
    });
    const payload = (await resp.json().catch(() => ({}))) as {
      configured: boolean;
      serviceAccountEmail: string | null;
      environment: string;
      error?: string;
    };
    if (!resp.ok) {
      return { ok: false, status: resp.status, error: payload.error || `Request failed (${resp.status})` };
    }
    return { ok: true, status: resp.status, data: payload };
  },

  uploadToSchoolDrive(params: {
    folderId: string;
    subfolder: string;
    fileName: string;
    mimeType: string;
    content: string;
    encoding?: 'utf8' | 'base64';
  }) {
    return postApiJson<{ ok: boolean; driveFileId?: string; webViewLink?: string; error?: string }>(
      '/api/drive/upload-school',
      params
    );
  },

  uploadPupilWorkFile(params: {
    studentCode: string;
    className: string;
    lessonId: string;
    fileName: string;
    mimeType: string;
    contentBase64: string;
  }) {
    return postApiJson<{
      ok: boolean;
      localFallback?: boolean;
      driveFileId?: string;
      webViewLink?: string;
      fileName?: string;
      sizeBytes?: number;
      error?: string;
    }>('/api/pupil/upload-work', params);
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
