import type { SafeguardingAlert, Student, TeacherRole } from '../types/afl';
import { getStoredPupilSessionToken } from '../utils/pupilSessionGuard';
import { enqueueOfflineApiPost } from './storage/offlineSyncQueue';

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
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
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
      schoolWorkspaceId?: string | null;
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
    primarySchoolUid?: string;
    staffDirectory?: Array<{
      id: string;
      email: string;
      role: TeacherRole;
      active: boolean;
      assignedClasses?: string[];
      quickPin?: string;
      isPrimarySuperAdmin?: boolean;
    }>;
  }) {
    return postApiJson<{ ok: boolean; schoolWorkspaceId?: string | null; error?: string }>(
      '/api/auth/sync-pins',
      params
    );
  },

  exchangeFirebaseSession(params: { idToken: string; role: TeacherRole }) {
    return postApiJson<{
      ok: boolean;
      role?: TeacherRole;
      email?: string;
      uid?: string;
      schoolWorkspaceId?: string | null;
      needsVerification?: boolean;
      error?: string;
    }>('/api/auth/firebase-session', params);
  },

  async fetchStaffWorkspace(): Promise<
    ApiResult<{ ok: boolean; role: TeacherRole; email: string | null; schoolWorkspaceId: string | null }>
  > {
    const resp = await fetch('/api/staff/workspace', {
      method: 'GET',
      credentials: 'same-origin',
    });
    const payload = (await resp.json().catch(() => ({}))) as {
      ok: boolean;
      role: TeacherRole;
      email: string | null;
      schoolWorkspaceId: string | null;
      error?: string;
    };
    if (!resp.ok) {
      return { ok: false, status: resp.status, error: payload.error || `Request failed (${resp.status})` };
    }
    return { ok: true, status: resp.status, data: payload };
  },

  logoutStaffSession(deviceId?: string) {
    return postApiJson<{ ok: boolean }>('/api/auth/logout', deviceId ? { deviceId } : {});
  },

  logoutAllSessionsKeepalive(deviceId?: string) {
    if (typeof window === 'undefined') return;
    const payload = JSON.stringify(deviceId ? { deviceId } : {});
    try {
      void fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'same-origin',
        keepalive: true,
        body: payload,
      }).catch(() => {
        if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
          navigator.sendBeacon('/api/auth/logout', new Blob([payload], { type: 'application/json' }));
        }
      });
    } catch {
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        navigator.sendBeacon('/api/auth/logout', new Blob([payload], { type: 'application/json' }));
      }
    }
  },

  revokeStaffSession(params: { email?: string; uid?: string }) {
    return postApiJson<{ ok: boolean; error?: string }>('/api/staff/revoke-session', params);
  },

  async eraseStudentServer(code: string): Promise<ApiResult<{ ok: boolean; erasedCode?: string; error?: string }>> {
    const resp = await fetch(`/api/staff/students/${encodeURIComponent(code)}`, {
      method: 'DELETE',
      credentials: 'same-origin',
    });
    const payload = (await resp.json().catch(() => ({}))) as {
      ok: boolean;
      erasedCode?: string;
      error?: string;
    };
    if (!resp.ok) {
      return { ok: false, status: resp.status, error: payload.error || `Request failed (${resp.status})` };
    }
    return { ok: true, status: resp.status, data: payload };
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

  verifyFamilyCode(code: string, childName?: string) {
    return postApiJson<{
      ok: boolean;
      student?: Student;
      error?: string;
    }>('/api/parent/verify-code', { code, ...(childName ? { childName } : {}) });
  },

  async fetchParentSummary(studentCode?: string): Promise<
    ApiResult<{
      ok: boolean;
      student: {
        code: string;
        displayName: string;
        className: string;
        yearGroup: string;
      };
      summary: {
        greens: number;
        totalTracked: number;
        greenPct: number;
        quizPct: number;
        achievementCode?: 'M' | 'WD' | 'P' | 'C' | 'D' | 'Unassessed';
        achievementLabel?: string;
        effortCode?: 1 | 2 | 3 | 4 | 5;
        teacherFeedback?: Array<{
          id: string;
          lessonId?: string;
          text: string;
          createdAt: string;
        }>;
        recentLessons: Array<{
          lessonId: string;
          highestStep: number;
          rag?: 'red' | 'amber' | 'green';
          quizScore?: number;
          updatedAt: string;
        }>;
      };
      error?: string;
    }>
  > {
    const querySuffix = studentCode ? `?studentCode=${encodeURIComponent(studentCode)}` : '';
    const resp = await fetch(`/api/parent/summary${querySuffix}`, {
      method: 'GET',
      credentials: 'same-origin',
    });
    const payload = (await resp.json().catch(() => ({}))) as {
      ok: boolean;
      student: {
        code: string;
        displayName: string;
        className: string;
        yearGroup: string;
      };
      summary: {
        greens: number;
        totalTracked: number;
        greenPct: number;
        quizPct: number;
        achievementCode?: 'M' | 'WD' | 'P' | 'C' | 'D' | 'Unassessed';
        achievementLabel?: string;
        effortCode?: 1 | 2 | 3 | 4 | 5;
        teacherFeedback?: Array<{
          id: string;
          lessonId?: string;
          text: string;
          createdAt: string;
        }>;
        recentLessons: Array<{
          lessonId: string;
          highestStep: number;
          rag?: 'red' | 'amber' | 'green';
          quizScore?: number;
          updatedAt: string;
        }>;
      };
      error?: string;
    };
    if (!resp.ok) {
      return {
        ok: false,
        status: resp.status,
        error: payload.error || `Request failed (${resp.status})`,
      };
    }
    return { ok: true, status: resp.status, data: payload };
  },

  verifyPupilCode(
    params:
      | string
      | {
          code: string;
          deviceId?: string;
          lockMinutes?: number;
          enforceAntiSharing?: boolean;
        },
    options?: { signal?: AbortSignal }
  ) {
    const payload = typeof params === 'string' ? { code: params } : params;
    return postApiJson<{
      ok: boolean;
      student?: Student;
      sessionToken?: string;
      lockedUntil?: number;
      blockedReason?: 'device_locked' | 'code_active_elsewhere';
      remainingMinutes?: number;
      error?: string;
    }>('/api/pupil/verify-code', payload, options);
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
    visibleToPupils?: boolean;
  }) {
    return postApiJson<{
      ok: boolean;
      driveFileId?: string;
      webViewLink?: string;
      proxyUrl?: string;
      visibleToPupils?: boolean;
      error?: string;
    }>('/api/drive/upload-school', params);
  },

  async updateDriveResourceVisibility(
    driveFileId: string,
    visibleToPupils: boolean
  ): Promise<ApiResult<{ ok: boolean; error?: string }>> {
    const resp = await fetch(`/api/drive/proxy/${encodeURIComponent(driveFileId)}/visibility`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      credentials: 'same-origin',
      body: JSON.stringify({ visibleToPupils }),
    });
    const payload = (await resp.json().catch(() => ({}))) as { ok: boolean; error?: string };
    if (!resp.ok) {
      return { ok: false, status: resp.status, error: payload.error || `Request failed (${resp.status})` };
    }
    return { ok: true, status: resp.status, data: payload };
  },

  uploadPupilWorkFile(params: {
    studentCode: string;
    className: string;
    lessonId: string;
    fileName: string;
    mimeType: string;
    contentBase64: string;
    sessionToken?: string;
  }) {
    return postApiJson<{
      ok: boolean;
      storageBackend?: 'drive' | 'server';
      localFallback?: boolean;
      driveFileId?: string;
      webViewLink?: string;
      studentFolderName?: string;
      fileName?: string;
      sizeBytes?: number;
      error?: string;
    }>('/api/pupil/upload-work', params);
  },

  uploadServerResourceFile(params: {
    fileName: string;
    mimeType: string;
    contentBase64: string;
    visibleToPupils?: boolean;
  }) {
    return postApiJson<{
      ok: boolean;
      serverFileId?: string;
      url?: string;
      fileName?: string;
      mimeType?: string;
      sizeBytes?: number;
      visibleToPupils?: boolean;
      durable?: boolean;
      error?: string;
    }>('/api/resources/upload', params);
  },

  async updateServerResourceVisibility(
    serverFileId: string,
    visibleToPupils: boolean
  ): Promise<ApiResult<{ ok: boolean; error?: string }>> {
    const resp = await fetch(`/api/resources/files/${encodeURIComponent(serverFileId)}/visibility`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      credentials: 'same-origin',
      body: JSON.stringify({ visibleToPupils }),
    });
    const payload = (await resp.json().catch(() => ({}))) as { ok: boolean; error?: string };
    if (!resp.ok) {
      return { ok: false, status: resp.status, error: payload.error || `Request failed (${resp.status})` };
    }
    return { ok: true, status: resp.status, data: payload };
  },

  async deleteServerResourceFile(serverFileId: string): Promise<ApiResult<{ ok: boolean; error?: string }>> {
    const resp = await fetch(`/api/resources/files/${encodeURIComponent(serverFileId)}`, {
      method: 'DELETE',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
      credentials: 'same-origin',
    });
    const payload = (await resp.json().catch(() => ({}))) as { ok: boolean; error?: string };
    if (!resp.ok) {
      return { ok: false, status: resp.status, error: payload.error || `Request failed (${resp.status})` };
    }
    return { ok: true, status: resp.status, data: payload };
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

  broadcastClassroomSignal(params: {
    mode: 'eyes-front' | 'quiet-coding' | 'save-logoff' | 'wrap-up' | 'stretch-break' | 'clear';
    className?: string;
    pushedAt?: string;
    expiresAt?: string;
    allowAtHome?: boolean;
  }) {
    return postApiJson<{ ok: boolean; deliveredTo?: number; error?: string }>(
      '/api/classroom/signal',
      params
    );
  },

  broadcastSilentHand(params: {
    studentCode: string;
    studentName: string;
    className: string;
    lessonId: string;
    needsHelp: boolean;
  }) {
    return postApiJson<{ ok: boolean; deliveredTo?: number; error?: string }>(
      '/api/classroom/silent-hand',
      params
    );
  },

  broadcastExitPollVote(params: { studentCode: string; optionIndex: number }) {
    return postApiJson<{ ok: boolean; deliveredTo?: number; error?: string }>(
      '/api/classroom/poll-vote',
      params
    );
  },

  controlLiveQuizArena(params: {
    action: 'start' | 'launch-question' | 'reveal' | 'next' | 'podium' | 'end';
    title?: string;
    targetScope?: string;
    hostName?: string;
    questions?: Array<{
      id: string;
      prompt: string;
      options: string[];
      correctIndex: number;
      explanation?: string;
    }>;
  }) {
    return postApiJson<{ ok: boolean; arena?: import('../types/afl').LiveQuizArenaState | null; error?: string }>(
      '/api/classroom/quiz-arena',
      params
    );
  },

  submitLiveQuizAnswer(params: {
    arenaId: string;
    questionIndex: number;
    studentCode: string;
    studentName: string;
    className: string;
    optionIndex: number;
  }) {
    return postApiJson<{
      ok: boolean;
      accepted?: boolean;
      alreadyAnswered?: boolean;
      arena?: import('../types/afl').LiveQuizArenaState;
      error?: string;
    }>('/api/classroom/quiz-answer', params);
  },

  async submitPupilConcern(params: {
    id?: string;
    studentCode: string;
    studentName: string;
    className: string;
    categoryLabel: string;
    optionalNote?: string;
    source?: SafeguardingAlert['source'];
    severity?: SafeguardingAlert['severity'];
    reasons?: string[];
    redactedExcerpt?: string;
    createdAt?: string;
    sessionToken?: string;
  }) {
    const payload = {
      ...params,
      sessionToken: params.sessionToken ?? getStoredPupilSessionToken() ?? undefined,
    };
    try {
      const res = await postApiJson<{
        ok: boolean;
        concern?: SafeguardingAlert;
        deliveredToTeachers?: number;
        error?: string;
      }>('/api/pupil/concern', payload);
      if (!res.ok && res.status >= 500) {
        enqueueOfflineApiPost('/api/pupil/concern', payload as Record<string, unknown>);
      }
      return res;
    } catch {
      enqueueOfflineApiPost('/api/pupil/concern', payload as Record<string, unknown>);
      return { ok: false, status: 0, error: 'Offline — queued for delivery when online.' };
    }
  },

  async getTeacherConcerns(): Promise<
    ApiResult<{ ok: boolean; concerns: SafeguardingAlert[]; error?: string }>
  > {
    const resp = await fetch('/api/teacher/concerns', {
      method: 'GET',
      credentials: 'same-origin',
    });
    const payload = (await resp.json().catch(() => ({}))) as {
      ok: boolean;
      concerns: SafeguardingAlert[];
      error?: string;
    };
    if (!resp.ok) {
      return {
        ok: false,
        status: resp.status,
        error: payload.error || `Request failed (${resp.status})`,
      };
    }
    return {
      ok: true,
      status: resp.status,
      data: {
        ok: true,
        concerns: Array.isArray(payload.concerns) ? payload.concerns : [],
      },
    };
  },

  reviewTeacherConcern(alertId: string, dslNote?: string) {
    return postApiJson<{ ok: boolean; reviewedByDslAt?: string; found?: boolean; error?: string }>(
      `/api/teacher/concerns/${encodeURIComponent(alertId)}/review`,
      { ...(dslNote ? { dslNote } : {}) }
    );
  },

  async syncPupilProgress(params: {
    studentCode: string;
    studentName?: string;
    className?: string;
    lessonId: string;
    unitId?: string;
    highestStep?: number;
    rag?: 'red' | 'amber' | 'green';
    quizScore?: number;
    quizPassed?: boolean;
    gameScore?: { gameId: string; score: number; maxScore: number };
    sessionToken?: string;
  }) {
    const payload = {
      ...params,
      sessionToken: params.sessionToken ?? getStoredPupilSessionToken() ?? undefined,
    };
    try {
      const res = await postApiJson<{
        ok: boolean;
        progress?: ServerPupilProgressRecord;
        deliveredToTeachers?: number;
        error?: string;
      }>('/api/pupil/progress', payload);
      if (!res.ok && res.status >= 500) {
        enqueueOfflineApiPost('/api/pupil/progress', payload as Record<string, unknown>);
      }
      return res;
    } catch {
      enqueueOfflineApiPost('/api/pupil/progress', payload as Record<string, unknown>);
      return { ok: false, status: 0, error: 'Offline — progress queued.' };
    }
  },

  async getTeacherPupilProgress(params?: {
    className?: string;
    lessonId?: string;
  }): Promise<ApiResult<{ ok: boolean; records: ServerPupilProgressRecord[]; error?: string }>> {
    const qs = new URLSearchParams();
    if (params?.className) qs.set('className', params.className);
    if (params?.lessonId) qs.set('lessonId', params.lessonId);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    const resp = await fetch(`/api/teacher/pupil-progress${query}`, {
      method: 'GET',
      credentials: 'same-origin',
    });
    const payload = (await resp.json().catch(() => ({}))) as {
      ok: boolean;
      records?: ServerPupilProgressRecord[];
      error?: string;
    };
    if (!resp.ok) {
      return { ok: false, status: resp.status, error: payload.error || `Request failed (${resp.status})` };
    }
    return {
      ok: true,
      status: resp.status,
      data: { ok: true, records: Array.isArray(payload.records) ? payload.records : [] },
    };
  },

  async sendPupilMessageToServer(params: {
    id?: string;
    studentCode: string;
    studentName?: string;
    className?: string;
    lessonId?: string;
    text: string;
    createdAt?: string;
    sessionToken?: string;
  }) {
    const payload = {
      ...params,
      sessionToken: params.sessionToken ?? getStoredPupilSessionToken() ?? undefined,
    };
    try {
      const res = await postApiJson<{
        ok: boolean;
        message?: ServerDirectMessageRecord;
        deliveredToTeachers?: number;
        error?: string;
      }>('/api/pupil/messages', payload);
      if (!res.ok && res.status >= 500) {
        enqueueOfflineApiPost('/api/pupil/messages', payload as Record<string, unknown>);
      }
      return res;
    } catch {
      enqueueOfflineApiPost('/api/pupil/messages', payload as Record<string, unknown>);
      return { ok: false, status: 0, error: 'Offline — message queued.' };
    }
  },

  async getPupilMessagesFromServer(
    studentCode: string
  ): Promise<ApiResult<{ ok: boolean; messages: ServerDirectMessageRecord[]; error?: string }>> {
    const token = getStoredPupilSessionToken();
    const resp = await fetch(`/api/pupil/messages?studentCode=${encodeURIComponent(studentCode)}`, {
      method: 'GET',
      headers: token ? { 'x-pupil-session-token': token } : undefined,
      credentials: 'same-origin',
    });
    const payload = (await resp.json().catch(() => ({}))) as {
      ok: boolean;
      messages?: ServerDirectMessageRecord[];
      error?: string;
    };
    if (!resp.ok) {
      return { ok: false, status: resp.status, error: payload.error || `Request failed (${resp.status})` };
    }
    return {
      ok: true,
      status: resp.status,
      data: { ok: true, messages: Array.isArray(payload.messages) ? payload.messages : [] },
    };
  },

  async getTeacherMessagesFromServer(): Promise<
    ApiResult<{ ok: boolean; messages: ServerDirectMessageRecord[]; error?: string }>
  > {
    const resp = await fetch('/api/teacher/messages', {
      method: 'GET',
      credentials: 'same-origin',
    });
    const payload = (await resp.json().catch(() => ({}))) as {
      ok: boolean;
      messages?: ServerDirectMessageRecord[];
      error?: string;
    };
    if (!resp.ok) {
      return { ok: false, status: resp.status, error: payload.error || `Request failed (${resp.status})` };
    }
    return {
      ok: true,
      status: resp.status,
      data: { ok: true, messages: Array.isArray(payload.messages) ? payload.messages : [] },
    };
  },

  async sendTeacherReplyToServer(params: {
    id?: string;
    studentCode: string;
    studentName?: string;
    className?: string;
    lessonId?: string;
    text: string;
    createdAt?: string;
  }) {
    try {
      const res = await postApiJson<{
        ok: boolean;
        message?: ServerDirectMessageRecord;
        error?: string;
      }>('/api/teacher/messages/reply', params);
      if (!res.ok && res.status >= 500) {
        enqueueOfflineApiPost('/api/teacher/messages/reply', params as Record<string, unknown>);
      }
      return res;
    } catch {
      enqueueOfflineApiPost('/api/teacher/messages/reply', params as Record<string, unknown>);
      return { ok: false, status: 0, error: 'Offline — reply queued.' };
    }
  },

  markTeacherThreadReadOnServer(studentCode: string) {
    return postApiJson<{ ok: boolean; updated?: number; error?: string }>(
      '/api/teacher/messages/mark-read',
      { studentCode }
    );
  },

  async fetchAdminSecurityAuditLog(): Promise<
    ApiResult<{ ok: boolean; events: ServerSecurityAuditEventRecord[] }>
  > {
    const resp = await fetch('/api/admin/security-audit-log', {
      method: 'GET',
      credentials: 'same-origin',
    });
    const payload = (await resp.json().catch(() => ({ ok: false, events: [] }))) as {
      ok: boolean;
      events: ServerSecurityAuditEventRecord[];
      error?: string;
    };
    if (!resp.ok) {
      return {
        ok: false,
        status: resp.status,
        error: payload.error || `Request failed (${resp.status})`,
      };
    }
    return { ok: true, status: resp.status, data: payload };
  },

  reportClientErrorTelemetry(params: {
    message: string;
    stack?: string;
    route: string;
    viewport: string;
    role: string;
    source?: string;
  }) {
    return postApiJson<{ ok: boolean }>('/api/telemetry/client-error', params);
  },
};

export interface ServerSecurityAuditEventRecord {
  id: string;
  timestamp: string;
  qatarDate: string;
  eventType:
    | 'pin-lockout'
    | 'parent-lockout'
    | 'staff-session-revoked'
    | 'pupil-erased'
    | 'dsl-concern-reviewed'
    | 'client-error';
  actorRole: string;
  actorLabel: string;
  route: string;
  outcome: string;
  ipHash: string;
  detail: string;
}

export interface ServerPupilProgressRecord {
  key: string;
  studentCode: string;
  studentName: string;
  className: string;
  lessonId: string;
  unitId?: string;
  highestStep: number;
  rag?: 'red' | 'amber' | 'green';
  quizScore?: number;
  quizPassed?: boolean;
  gameScore?: {
    gameId: string;
    score: number;
    maxScore: number;
    updatedAt: string;
  };
  updatedAt: string;
}

export interface ServerDirectMessageRecord {
  id: string;
  studentCode: string;
  studentName: string;
  className: string;
  lessonId?: string;
  sender: 'student' | 'teacher';
  text: string;
  createdAt: string;
  readByTeacher?: boolean;
  readByStudent?: boolean;
}
