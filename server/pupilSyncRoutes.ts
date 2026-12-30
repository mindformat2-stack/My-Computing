import crypto from 'crypto';
import type { Express, Request, Response } from 'express';

export interface ServerPupilProgressSnapshot {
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

export interface ServerDirectMessage {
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

export type StaffSessionLike = { role: string; uid?: string; email?: string };

export interface PupilSyncRouteDeps {
  verifyStaffSessionCookie: (req: Request) => StaffSessionLike | null;
  verifyPupilSessionCookie: (
    req: Request
  ) => { code: string; deviceId?: string; isDemo?: boolean } | null;
  hasActivePupilToken: (studentCode: string, sessionToken: string) => boolean;
  getMergedServerRosterAsync: () => Promise<
    Array<{
      code: string;
      displayName: string;
      className: string;
      yearGroup: string;
      active: boolean;
    }>
  >;
  getStaffAllowedClasses?: (staff: StaffSessionLike) => Set<string> | null;
  checkRateLimit: (req: Request, res: Response, isTts?: boolean) => boolean;
  ensureServerPrivateHydrated: (force?: boolean) => Promise<void>;
  broadcastStaffSseEvent: (eventName: string, payload: unknown, targetClassName?: string) => void;
  getStaffSseCount: () => number;
  getGcpFirestoreToken: () => Promise<string | null>;
  firestoreProjectId: string;
  firestoreDatabaseId: string;
}

const MAX_PROGRESS_RECORDS = 2500;
const MAX_DIRECT_MESSAGES = 350;
const CODE_RE = /^[A-Z0-9_-]{3,24}$/;
const LESSON_ID_RE = /^[a-zA-Z0-9_.:-]{2,80}$/;

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim()
    .slice(0, maxLen);
}

/**
 * Registers cross-device pupil progress and private 1-to-1 pupil↔teacher
 * messaging routes backed by Firestore `serverPrivate` documents and real-time
 * staff-only SSE broadcasts.
 */
export function registerPupilSyncRoutes(
  app: Express,
  deps: PupilSyncRouteDeps
): {
  hydrateFromFirestore: (token: string) => Promise<void>;
  eraseStudentFromSyncStores: (
    rawCode: string
  ) => Promise<{ progressRemoved: number; messagesRemoved: number }>;
  getProgressForStudent: (studentCode: string) => ServerPupilProgressSnapshot[];
  getTeacherMessagesForStudent: (studentCode: string) => ServerDirectMessage[];
} {
  const isClassAllowed = (allowed: Set<string> | null, className?: string): boolean => {
    if (!allowed) return true;
    const norm = String(className ?? '').trim().toUpperCase();
    return Boolean(norm) && allowed.has(norm);
  };
  const resolveAllowedClasses = (staff: StaffSessionLike): Set<string> | null =>
    deps.getStaffAllowedClasses ? deps.getStaffAllowedClasses(staff) : null;
  const progressByKey = new Map<string, ServerPupilProgressSnapshot>();
  const directMessages: ServerDirectMessage[] = [];

  const FIRESTORE_PROGRESS_DOC_URL = `https://firestore.googleapis.com/v1/projects/${deps.firestoreProjectId}/databases/${deps.firestoreDatabaseId}/documents/serverPrivate/pupilProgress`;
  const FIRESTORE_PROGRESS_SHARDS_BASE = `https://firestore.googleapis.com/v1/projects/${deps.firestoreProjectId}/databases/${deps.firestoreDatabaseId}/documents/serverPrivatePupilProgress`;
  const FIRESTORE_MESSAGES_DOC_URL = `https://firestore.googleapis.com/v1/projects/${deps.firestoreProjectId}/databases/${deps.firestoreDatabaseId}/documents/serverPrivate/pupilMessages`;
  const pendingShardTimers = new Map<string, ReturnType<typeof setTimeout>>();

  function normalizeClassShardKey(className?: string): string {
    const clean = String(className || 'KS2')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '_')
      .slice(0, 32);
    return clean || 'KS2';
  }

  function upsertProgress(snapshot: ServerPupilProgressSnapshot): ServerPupilProgressSnapshot {
    const existing = progressByKey.get(snapshot.key);
    const merged: ServerPupilProgressSnapshot = existing
      ? {
          ...existing,
          ...snapshot,
          highestStep: Math.max(existing.highestStep, snapshot.highestStep),
          rag: snapshot.rag ?? existing.rag,
          quizScore:
            typeof snapshot.quizScore === 'number'
              ? Math.max(existing.quizScore ?? 0, snapshot.quizScore)
              : existing.quizScore,
          quizPassed: Boolean(existing.quizPassed || snapshot.quizPassed),
          gameScore: snapshot.gameScore ?? existing.gameScore,
          updatedAt:
            snapshot.updatedAt > existing.updatedAt ? snapshot.updatedAt : existing.updatedAt,
        }
      : snapshot;

    progressByKey.set(merged.key, merged);
    if (progressByKey.size > MAX_PROGRESS_RECORDS) {
      const oldest = Array.from(progressByKey.values())
        .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))
        .slice(0, progressByKey.size - MAX_PROGRESS_RECORDS);
      for (const item of oldest) {
        progressByKey.delete(item.key);
      }
    }
    return merged;
  }

  function upsertDirectMessage(
    msg: ServerDirectMessage,
    opts?: { enforceStudentOwnership?: boolean }
  ): ServerDirectMessage {
    const idx = directMessages.findIndex((m) => m.id === msg.id);
    if (idx >= 0) {
      const prev = directMessages[idx];
      if (
        opts?.enforceStudentOwnership &&
        (prev.studentCode !== msg.studentCode || prev.sender !== 'student')
      ) {
        const safeMsg: ServerDirectMessage = {
          ...msg,
          id: `msg_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
        };
        directMessages.unshift(safeMsg);
        directMessages.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        if (directMessages.length > MAX_DIRECT_MESSAGES) {
          directMessages.length = MAX_DIRECT_MESSAGES;
        }
        return safeMsg;
      }
      directMessages[idx] = {
        ...prev,
        ...msg,
        readByTeacher: Boolean(prev.readByTeacher || msg.readByTeacher),
        readByStudent: Boolean(prev.readByStudent || msg.readByStudent),
      };
      return directMessages[idx];
    }
    directMessages.unshift(msg);
    directMessages.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    if (directMessages.length > MAX_DIRECT_MESSAGES) {
      directMessages.length = MAX_DIRECT_MESSAGES;
    }
    return msg;
  }

  async function persistClassShardBestEffort(className: string): Promise<void> {
    try {
      const token = await deps.getGcpFirestoreToken();
      if (!token) return;
      const shardKey = normalizeClassShardKey(className);
      const shardRecords = Array.from(progressByKey.values())
        .filter((r) => normalizeClassShardKey(r.className) === shardKey)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 450);
      await fetch(`${FIRESTORE_PROGRESS_SHARDS_BASE}/${encodeURIComponent(shardKey)}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-goog-user-project': deps.firestoreProjectId,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fields: {
            classKey: { stringValue: shardKey },
            updatedAt: { stringValue: new Date().toISOString() },
            progressJson: { stringValue: JSON.stringify(shardRecords) },
          },
        }),
        signal: AbortSignal.timeout(4500),
      });
    } catch {
      // Non-fatal: in-memory progress remains available
    }
  }

  function scheduleClassShardPersist(className: string): void {
    const shardKey = normalizeClassShardKey(className);
    const existingTimer = pendingShardTimers.get(shardKey);
    if (existingTimer) clearTimeout(existingTimer);
    const timer = setTimeout(() => {
      pendingShardTimers.delete(shardKey);
      void persistClassShardBestEffort(shardKey);
    }, 350);
    if (typeof timer.unref === 'function') timer.unref();
    pendingShardTimers.set(shardKey, timer);
  }

  async function persistProgressBestEffort(targetClassNames?: string[]): Promise<void> {
    const shardKeys =
      targetClassNames && targetClassNames.length > 0
        ? Array.from(new Set(targetClassNames.map((c) => normalizeClassShardKey(c))))
        : Array.from(
            new Set(Array.from(progressByKey.values()).map((r) => normalizeClassShardKey(r.className)))
          );
    if (shardKeys.length === 0) return;
    await Promise.all(shardKeys.map((k) => persistClassShardBestEffort(k)));
  }

  async function persistMessagesBestEffort(): Promise<void> {
    try {
      const token = await deps.getGcpFirestoreToken();
      if (!token) return;
      await fetch(FIRESTORE_MESSAGES_DOC_URL, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-goog-user-project': deps.firestoreProjectId,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fields: {
            updatedAt: { stringValue: new Date().toISOString() },
            messagesJson: { stringValue: JSON.stringify(directMessages.slice(0, MAX_DIRECT_MESSAGES)) },
          },
        }),
        signal: AbortSignal.timeout(4500),
      });
    } catch {
      // Non-fatal: in-memory message store remains available
    }
  }

  async function hydrateFromFirestore(token: string): Promise<void> {
    const headers = {
      Authorization: `Bearer ${token}`,
      'x-goog-user-project': deps.firestoreProjectId,
    };

    // 1. Hydrate from sharded per-class documents (prevents 1 MiB overflow and cross-class overwrite races)
    try {
      const shardResp = await fetch(`${FIRESTORE_PROGRESS_SHARDS_BASE}?pageSize=100`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(4000),
      });
      if (shardResp.ok) {
        const listJson = (await shardResp.json()) as {
          documents?: Array<{
            fields?: { progressJson?: { stringValue?: string } };
          }>;
        };
        if (Array.isArray(listJson.documents)) {
          for (const docItem of listJson.documents) {
            const raw = docItem.fields?.progressJson?.stringValue;
            if (!raw) continue;
            try {
              const list = JSON.parse(raw) as ServerPupilProgressSnapshot[];
              if (Array.isArray(list)) {
                for (const item of list) {
                  if (item && typeof item.key === 'string' && typeof item.studentCode === 'string') {
                    upsertProgress(item);
                  }
                }
              }
            } catch {
              // Skip malformed shard
            }
          }
        }
      }
    } catch {
      // Non-fatal on local dev
    }

    // 2. Backward-compatible fallback: hydrate legacy monolithic serverPrivate/pupilProgress doc
    try {
      const resp = await fetch(FIRESTORE_PROGRESS_DOC_URL, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(3500),
      });
      if (resp.ok) {
        const docJson = (await resp.json()) as {
          fields?: { progressJson?: { stringValue?: string } };
        };
        const raw = docJson.fields?.progressJson?.stringValue;
        if (raw) {
          const list = JSON.parse(raw) as ServerPupilProgressSnapshot[];
          if (Array.isArray(list)) {
            for (const item of list) {
              if (item && typeof item.key === 'string' && typeof item.studentCode === 'string') {
                upsertProgress(item);
              }
            }
          }
        }
      }
    } catch {
      // Non-fatal on local dev
    }

    try {
      const resp = await fetch(FIRESTORE_MESSAGES_DOC_URL, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(3500),
      });
      if (resp.ok) {
        const docJson = (await resp.json()) as {
          fields?: { messagesJson?: { stringValue?: string } };
        };
        const raw = docJson.fields?.messagesJson?.stringValue;
        if (raw) {
          const list = JSON.parse(raw) as ServerDirectMessage[];
          if (Array.isArray(list)) {
            for (const item of list) {
              if (item && typeof item.id === 'string' && typeof item.studentCode === 'string') {
                upsertDirectMessage(item);
              }
            }
          }
        }
      }
    } catch {
      // Non-fatal on local dev
    }
  }

  function authorizePupilRequest(
    req: Request,
    studentCode: string,
    sessionToken?: string
  ): boolean {
    if (deps.verifyStaffSessionCookie(req)) return true;
    const pupilCookie = deps.verifyPupilSessionCookie(req);
    if (pupilCookie?.code === studentCode) return true;
    const token = (sessionToken || String(req.headers['x-pupil-session-token'] || '')).trim();
    if (token && deps.hasActivePupilToken(studentCode, token)) return true;
    return false;
  }

  // -------------------------------------------------------------------------
  // 1. CROSS-DEVICE PUPIL PROGRESS SYNC
  // -------------------------------------------------------------------------
  app.post('/api/pupil/progress', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!deps.checkRateLimit(req, res)) return;

    const body = (req.body ?? {}) as Record<string, unknown>;
    const safeCode = sanitizeText(body.studentCode, 24).toUpperCase();
    const safeLessonId = sanitizeText(body.lessonId, 80);
    if (!CODE_RE.test(safeCode) || !LESSON_ID_RE.test(safeLessonId)) {
      res.status(400).json({ ok: false, error: 'Valid studentCode and lessonId are required.' });
      return;
    }

    const staff = deps.verifyStaffSessionCookie(req);
    const pupilCookie = deps.verifyPupilSessionCookie(req);
    const sessionToken = typeof body.sessionToken === 'string' ? body.sessionToken : undefined;
    if (!authorizePupilRequest(req, safeCode, sessionToken)) {
      res.status(401).json({
        ok: false,
        error: 'Please sign in with your pupil code before syncing lesson progress.',
      });
      return;
    }

    if (!staff && pupilCookie?.isDemo) {
      res.status(200).json({ ok: true, sandbox: true, deliveredToTeachers: 0 });
      return;
    }

    await deps.ensureServerPrivateHydrated();

    const roster = await deps.getMergedServerRosterAsync();
    const matchedStudent = roster.find((s) => s.active && s.code === safeCode);
    if (!staff && !matchedStudent) {
      res.status(403).json({
        ok: false,
        error: 'Student code is not recognised on the active school roster.',
      });
      return;
    }
    const rawStep = Number(body.highestStep);
    const highestStep = Number.isFinite(rawStep) ? Math.max(0, Math.min(6, Math.round(rawStep))) : 0;
    const rawRag = body.rag;
    const rag: 'red' | 'amber' | 'green' | undefined =
      rawRag === 'red' || rawRag === 'amber' || rawRag === 'green' ? rawRag : undefined;
    const rawQuizScore = Number(body.quizScore);
    const quizScore =
      body.quizScore !== undefined && Number.isFinite(rawQuizScore)
        ? Math.max(0, Math.min(100, Math.round(rawQuizScore)))
        : undefined;
    const quizPassed = typeof body.quizPassed === 'boolean' ? body.quizPassed : undefined;

    let gameScore: ServerPupilProgressSnapshot['gameScore'];
    if (body.gameScore && typeof body.gameScore === 'object') {
      const gs = body.gameScore as Record<string, unknown>;
      const gameId = sanitizeText(gs.gameId, 48);
      const score = Number(gs.score);
      const maxScore = Number(gs.maxScore);
      if (gameId && Number.isFinite(score) && Number.isFinite(maxScore) && maxScore > 0) {
        gameScore = {
          gameId,
          score: Math.max(0, Math.min(10000, Math.round(score))),
          maxScore: Math.max(1, Math.min(10000, Math.round(maxScore))),
          updatedAt: new Date().toISOString(),
        };
      }
    }

    const snapshot = upsertProgress({
      key: `${safeCode}::${safeLessonId}`,
      studentCode: safeCode,
      studentName:
        matchedStudent?.displayName || (staff ? sanitizeText(body.studentName, 80) : '') || safeCode,
      className:
        matchedStudent?.className || (staff ? sanitizeText(body.className, 24) : '') || 'KS2',
      lessonId: safeLessonId,
      ...(typeof body.unitId === 'string' && body.unitId.trim()
        ? { unitId: sanitizeText(body.unitId, 64) }
        : {}),
      highestStep,
      ...(rag ? { rag } : {}),
      ...(quizScore !== undefined ? { quizScore } : {}),
      ...(quizPassed !== undefined ? { quizPassed } : {}),
      ...(gameScore ? { gameScore } : {}),
      updatedAt: new Date().toISOString(),
    });

    scheduleClassShardPersist(snapshot.className);
    deps.broadcastStaffSseEvent('pupil-progress', snapshot, snapshot.className);

    res.status(200).json({
      ok: true,
      progress: snapshot,
      deliveredToTeachers: deps.getStaffSseCount(),
    });
  });

  app.get('/api/teacher/pupil-progress', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const staff = deps.verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff session required.' });
      return;
    }
    await deps.ensureServerPrivateHydrated();

    const classFilter = sanitizeText(req.query.className, 24).toUpperCase();
    const lessonFilter = sanitizeText(req.query.lessonId, 80);
    const allowedClasses = resolveAllowedClasses(staff);

    let records = Array.from(progressByKey.values()).filter((r) =>
      isClassAllowed(allowedClasses, r.className)
    );
    if (classFilter) {
      records = records.filter((r) => r.className.toUpperCase() === classFilter);
    }
    if (lessonFilter) {
      records = records.filter((r) => r.lessonId === lessonFilter);
    }
    records.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    res.status(200).json({
      ok: true,
      records: records.slice(0, 1000),
    });
  });

  // -------------------------------------------------------------------------
  // 2. CROSS-DEVICE PRIVATE PUPIL ↔ TEACHER DIRECT MESSAGES
  // -------------------------------------------------------------------------
  app.post('/api/pupil/messages', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!deps.checkRateLimit(req, res)) return;

    const body = (req.body ?? {}) as Record<string, unknown>;
    const safeCode = sanitizeText(body.studentCode, 24).toUpperCase();
    const text = sanitizeText(body.text, 500);
    if (!CODE_RE.test(safeCode) || text.length === 0) {
      res.status(400).json({ ok: false, error: 'Valid studentCode and message text are required.' });
      return;
    }

    const staff = deps.verifyStaffSessionCookie(req);
    const pupilCookie = deps.verifyPupilSessionCookie(req);
    const sessionToken = typeof body.sessionToken === 'string' ? body.sessionToken : undefined;
    if (!authorizePupilRequest(req, safeCode, sessionToken)) {
      res.status(401).json({
        ok: false,
        error: 'Please sign in with your pupil code before messaging your teacher.',
      });
      return;
    }

    if (!staff && pupilCookie?.isDemo) {
      res.status(200).json({ ok: true, sandbox: true, deliveredToTeachers: 0 });
      return;
    }

    await deps.ensureServerPrivateHydrated();

    const roster = await deps.getMergedServerRosterAsync();
    const matchedStudent = roster.find((s) => s.active && s.code === safeCode);
    if (!staff && !matchedStudent) {
      res.status(403).json({
        ok: false,
        error: 'Student code is not recognised on the active school roster.',
      });
      return;
    }
    const rawId = sanitizeText(body.id, 80).replace(/[^a-zA-Z0-9_-]/g, '');
    const existingById = rawId.length >= 6 ? directMessages.find((m) => m.id === rawId) : undefined;
    const canReuseId =
      rawId.length >= 6 &&
      (!existingById ||
        Boolean(staff) ||
        (existingById.studentCode === safeCode && existingById.sender === 'student'));
    const id = canReuseId ? rawId : `msg_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const lessonId = sanitizeText(body.lessonId, 80);

    const record = upsertDirectMessage(
      {
        id,
        studentCode: safeCode,
        studentName:
          matchedStudent?.displayName || (staff ? sanitizeText(body.studentName, 80) : '') || safeCode,
        className:
          matchedStudent?.className || (staff ? sanitizeText(body.className, 24) : '') || 'KS2',
        ...(lessonId ? { lessonId } : {}),
        sender: 'student',
        text,
        createdAt:
          typeof body.createdAt === 'string' && body.createdAt.trim()
            ? sanitizeText(body.createdAt, 40)
            : new Date().toISOString(),
        readByTeacher: false,
        readByStudent: true,
      },
      { enforceStudentOwnership: !staff }
    );

    void persistMessagesBestEffort();
    deps.broadcastStaffSseEvent('pupil-message', record, record.className);

    res.status(200).json({
      ok: true,
      message: record,
      deliveredToTeachers: deps.getStaffSseCount(),
    });
  });

  app.get('/api/pupil/messages', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');

    const staff = deps.verifyStaffSessionCookie(req);
    const pupilCookie = deps.verifyPupilSessionCookie(req);
    const requestedCode = sanitizeText(req.query.studentCode, 24).toUpperCase();
    const effectiveCode = requestedCode || pupilCookie?.code || '';

    if (!CODE_RE.test(effectiveCode)) {
      res.status(400).json({ ok: false, error: 'Valid studentCode is required.' });
      return;
    }

    if (!staff && !authorizePupilRequest(req, effectiveCode)) {
      res.status(401).json({ ok: false, error: 'Pupil sign-in required to view your messages.' });
      return;
    }

    if (!staff && pupilCookie?.isDemo) {
      res.status(200).json({ ok: true, sandbox: true, messages: [] });
      return;
    }

    await deps.ensureServerPrivateHydrated();

    if (staff) {
      const allowedClasses = resolveAllowedClasses(staff);
      if (allowedClasses) {
        const roster = await deps.getMergedServerRosterAsync();
        const studentRecord = roster.find((s) => s.code === effectiveCode);
        const existingMsg = directMessages.find((m) => m.studentCode === effectiveCode);
        const targetClass = studentRecord?.className || existingMsg?.className || '';
        if (!isClassAllowed(allowedClasses, targetClass)) {
          res.status(403).json({
            ok: false,
            error: 'This pupil is outside your assigned classes.',
          });
          return;
        }
      }
    }

    const thread = directMessages
      .filter((m) => m.studentCode === effectiveCode)
      .slice(0, 80);

    res.status(200).json({ ok: true, messages: thread });
  });

  app.get('/api/teacher/messages', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const staff = deps.verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff session required.' });
      return;
    }
    if (staff.role !== 'super_admin' && staff.role !== 'admin' && staff.role !== 'teacher') {
      res.status(403).json({ ok: false, error: 'Teacher or Admin session required.' });
      return;
    }
    await deps.ensureServerPrivateHydrated();
    const allowedClasses = resolveAllowedClasses(staff);
    const scopedMessages = allowedClasses
      ? directMessages.filter((m) => isClassAllowed(allowedClasses, m.className))
      : directMessages;

    res.status(200).json({
      ok: true,
      messages: scopedMessages.slice(0, MAX_DIRECT_MESSAGES),
    });
  });

  app.post('/api/teacher/messages/reply', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!deps.checkRateLimit(req, res)) return;
    const staff = deps.verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff session required.' });
      return;
    }
    if (staff.role !== 'super_admin' && staff.role !== 'admin' && staff.role !== 'teacher') {
      res.status(403).json({ ok: false, error: 'Teacher or Admin session required.' });
      return;
    }
    await deps.ensureServerPrivateHydrated();

    const body = (req.body ?? {}) as Record<string, unknown>;
    const safeCode = sanitizeText(body.studentCode, 24).toUpperCase();
    const text = sanitizeText(body.text, 500);
    if (!CODE_RE.test(safeCode) || text.length === 0) {
      res.status(400).json({ ok: false, error: 'Valid studentCode and reply text are required.' });
      return;
    }

    const roster = await deps.getMergedServerRosterAsync();
    const matchedStudent = roster.find((s) => s.active && s.code === safeCode);
    const resolvedClass =
      matchedStudent?.className || sanitizeText(body.className, 24) || 'KS2';
    const allowedClasses = resolveAllowedClasses(staff);
    if (!isClassAllowed(allowedClasses, resolvedClass)) {
      res.status(403).json({
        ok: false,
        error: 'You can only reply to pupils in your assigned classes.',
      });
      return;
    }

    const rawId = sanitizeText(body.id, 80).replace(/[^a-zA-Z0-9_-]/g, '');
    const id = rawId.length >= 6 ? rawId : `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const lessonId = sanitizeText(body.lessonId, 80);

    // Mark prior unread pupil messages in this thread as read by teacher
    for (const msg of directMessages) {
      if (msg.studentCode === safeCode && msg.sender === 'student') {
        msg.readByTeacher = true;
      }
    }

    const record = upsertDirectMessage({
      id,
      studentCode: safeCode,
      studentName: matchedStudent?.displayName || sanitizeText(body.studentName, 80) || safeCode,
      className: resolvedClass,
      ...(lessonId ? { lessonId } : {}),
      sender: 'teacher',
      text,
      createdAt:
        typeof body.createdAt === 'string' && body.createdAt.trim()
          ? sanitizeText(body.createdAt, 40)
          : new Date().toISOString(),
      readByTeacher: true,
      readByStudent: false,
    });

    void persistMessagesBestEffort();
    deps.broadcastStaffSseEvent('pupil-message', record, record.className);

    res.status(200).json({ ok: true, message: record });
  });

  app.post('/api/teacher/messages/mark-read', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const staff = deps.verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff session required.' });
      return;
    }
    if (staff.role !== 'super_admin' && staff.role !== 'admin' && staff.role !== 'teacher') {
      res.status(403).json({ ok: false, error: 'Teacher or Admin session required.' });
      return;
    }
    await deps.ensureServerPrivateHydrated();

    const body = (req.body ?? {}) as Record<string, unknown>;
    const safeCode = sanitizeText(body.studentCode, 24).toUpperCase();
    if (!CODE_RE.test(safeCode)) {
      res.status(400).json({ ok: false, error: 'Valid studentCode is required.' });
      return;
    }

    const allowedClasses = resolveAllowedClasses(staff);
    if (allowedClasses) {
      const roster = await deps.getMergedServerRosterAsync();
      const matchedStudent = roster.find((s) => s.code === safeCode);
      const existingMsg = directMessages.find((m) => m.studentCode === safeCode);
      const targetClass = matchedStudent?.className || existingMsg?.className || '';
      if (!isClassAllowed(allowedClasses, targetClass)) {
        res.status(403).json({
          ok: false,
          error: 'This pupil is outside your assigned classes.',
        });
        return;
      }
    }

    let updated = 0;
    for (const msg of directMessages) {
      if (
        msg.studentCode === safeCode &&
        msg.sender === 'student' &&
        !msg.readByTeacher &&
        isClassAllowed(allowedClasses, msg.className)
      ) {
        msg.readByTeacher = true;
        updated += 1;
      }
    }
    if (updated > 0) {
      void persistMessagesBestEffort();
    }
    res.status(200).json({ ok: true, updated });
  });

  async function eraseStudentFromSyncStores(
    rawCode: string
  ): Promise<{ progressRemoved: number; messagesRemoved: number }> {
    const safeCode = sanitizeText(rawCode, 24).toUpperCase();
    if (!safeCode) return { progressRemoved: 0, messagesRemoved: 0 };
    await deps.ensureServerPrivateHydrated();
    const affectedClasses = new Set<string>();
    let progressRemoved = 0;
    for (const [key, rec] of progressByKey.entries()) {
      if (rec.studentCode.toUpperCase() === safeCode) {
        affectedClasses.add(rec.className);
        progressByKey.delete(key);
        progressRemoved += 1;
      }
    }
    let messagesRemoved = 0;
    for (let i = directMessages.length - 1; i >= 0; i -= 1) {
      if (directMessages[i].studentCode.toUpperCase() === safeCode) {
        directMessages.splice(i, 1);
        messagesRemoved += 1;
      }
    }
    await Promise.all([
      persistProgressBestEffort(Array.from(affectedClasses)),
      persistMessagesBestEffort(),
    ]);
    return { progressRemoved, messagesRemoved };
  }

  function getProgressForStudent(studentCode: string): ServerPupilProgressSnapshot[] {
    const safeCode = sanitizeText(studentCode, 24).toUpperCase();
    if (!safeCode) return [];
    return Array.from(progressByKey.values())
      .filter((r) => r.studentCode.toUpperCase() === safeCode)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  function getTeacherMessagesForStudent(studentCode: string): ServerDirectMessage[] {
    const safeCode = sanitizeText(studentCode, 24).toUpperCase();
    if (!safeCode) return [];
    return directMessages
      .filter((m) => m.studentCode.toUpperCase() === safeCode && m.sender === 'teacher')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 6);
  }

  return {
    hydrateFromFirestore,
    eraseStudentFromSyncStores,
    getProgressForStudent,
    getTeacherMessagesForStudent,
  };
}
