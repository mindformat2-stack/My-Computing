import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { Express, Request, Response } from 'express';

<<<<<<< HEAD
const DEFAULT_PROJECT_ID = 'peppy-physics-v7jcg';
const DEFAULT_DB_ID = 'ai-studio-computecheckks2-d3c055ca-558a-4a4e-9a40-5a65774c2364';
const MODEL_ID = 'gemini-2.5-flash';
=======
const DB_ID = "ai-studio-computecheckks2-d3c055ca-558a-4a4e-9a40-5a65774c2364";
const MODEL_ID = "gemini-3.5-flash-lite";
>>>>>>> 080066d (fix(agent): update Super Agent model ID to gemini-3.5-flash-lite)

export interface SuperAgentRouteDeps {
  verifyStaffSessionCookie?: (req: Request) => { role: string; uid?: string; email?: string } | null;
  requireAuthenticatedAppSession?: (
    req: Request,
    res: Response,
    options?: { disallowDemoPupil?: boolean }
  ) => unknown | null;
  ensureServerPrivateHydrated?: () => Promise<void>;
  checkRateLimit?: (req: Request, res: Response) => boolean;
  getGcpFirestoreToken?: () => Promise<string | null>;
  firestoreProjectId?: string;
  firestoreDatabaseId?: string;
}

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { timestampValue: string };

interface FirestoreDoc {
  name?: string;
  fields?: Record<string, FirestoreValue>;
}

function decodeFirestoreFields(fields?: Record<string, FirestoreValue>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    if ('stringValue' in v) out[k] = v.stringValue;
    else if ('integerValue' in v) out[k] = Number(v.integerValue);
    else if ('doubleValue' in v) out[k] = v.doubleValue;
    else if ('booleanValue' in v) out[k] = v.booleanValue;
    else if ('nullValue' in v) out[k] = null;
    else if ('timestampValue' in v) out[k] = v.timestampValue;
  }
  return out;
}

function escapeSafeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmedStart = raw.trimStart();
  const neutralised = /^[=+\-@\t\r]/.test(trimmedStart) ? `'${raw}` : raw;
  return `"${neutralised.replace(/"/g, '""')}"`;
}

async function runStructuredQuery(
  deps: SuperAgentRouteDeps | undefined,
  collectionId: string,
  filters: Array<{ field: string; value: string }>,
  limit = 500
): Promise<Array<Record<string, unknown>> | null> {
  const token = await deps?.getGcpFirestoreToken?.().catch(() => null);
  if (!token) return null;

  const projectId = deps?.firestoreProjectId || DEFAULT_PROJECT_ID;
  const databaseId = deps?.firestoreDatabaseId || DEFAULT_DB_ID;
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents:runQuery`;

  const fieldFilters = filters.map((f) => ({
    fieldFilter: {
      field: { fieldPath: f.field },
      op: 'EQUAL',
      value: { stringValue: f.value },
    },
  }));

  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId }],
    limit,
  };
  if (fieldFilters.length === 1) {
    structuredQuery.where = fieldFilters[0];
  } else if (fieldFilters.length > 1) {
    structuredQuery.where = {
      compositeFilter: {
        op: 'AND',
        filters: fieldFilters,
      },
    };
  }

  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ structuredQuery }),
    });
    if (!resp.ok) return null;
    const rows = (await resp.json()) as Array<{ document?: FirestoreDoc }>;
    return rows
      .filter((r): r is { document: FirestoreDoc } => Boolean(r.document?.fields))
      .map((r) => decodeFirestoreFields(r.document.fields));
  } catch {
    return null;
  }
}

async function createFirestoreDoc(
  deps: SuperAgentRouteDeps | undefined,
  collectionId: string,
  fields: Record<string, FirestoreValue>
): Promise<boolean> {
  const token = await deps?.getGcpFirestoreToken?.().catch(() => null);
  if (!token) return false;

  const projectId = deps?.firestoreProjectId || DEFAULT_PROJECT_ID;
  const databaseId = deps?.firestoreDatabaseId || DEFAULT_DB_ID;
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents/${collectionId}`;

  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ fields }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

const adminToolsDeclaration = [
  {
    name: 'getClassStatistics',
    description:
      'Fetch RAG distribution, mastery grades (M/WD/P/C/D), Effort (1-5), and open error counts for a year group or class.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        yearGroup: {
          type: Type.STRING,
          description: 'e.g., Year 3, Year 4, Year 5, Year 6, or ALL',
        },
        unitId: { type: Type.STRING, description: 'Optional unit ID filter' },
      },
      required: ['yearGroup'],
    },
  },
  {
    name: 'previewBulkUpdate',
    description:
      'Preview a safe dry-run bulk update to student records or unit unlocks without writing yet.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        classId: { type: Type.STRING },
        field: { type: Type.STRING },
        newValue: { type: Type.STRING },
      },
      required: ['classId', 'field', 'newValue'],
    },
  },
  {
    name: 'generateSimsCsv',
    description:
      'Generate a SIMS 7-compatible CSV string of student mastery and effort grades for a class.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        classId: { type: Type.STRING },
        unitId: { type: Type.STRING },
      },
      required: ['classId', 'unitId'],
    },
  },
];

async function executeAdminTool(
  deps: SuperAgentRouteDeps | undefined,
  name: string,
  args: Record<string, string>
): Promise<Record<string, unknown>> {
  if (name === 'getClassStatistics') {
    const filters: Array<{ field: string; value: string }> = [];
    if (args.yearGroup && args.yearGroup !== 'ALL') {
      filters.push({ field: 'yearGroup', value: args.yearGroup });
    }
    if (args.unitId) {
      filters.push({ field: 'unitId', value: args.unitId });
    }

    const docs = await runStructuredQuery(deps, 'assessments', filters, 500);
    const errorDocs = await runStructuredQuery(
      deps,
      'system_errors',
      [{ field: 'status', value: 'open' }],
      100
    );

    if (docs === null) {
      return {
        dryRun: true,
        totalRecords: 0,
        ragBreakdown: { Red: 0, Amber: 0, Green: 0 },
        masteryBreakdown: { M: 0, WD: 0, P: 0, C: 0, D: 0 },
        averageEffort: 'N/A',
        openSystemErrors: errorDocs?.length ?? 0,
        note: 'Firestore REST token unavailable in this environment; returned empty preview.',
      };
    }

    const rag: Record<string, number> = { Red: 0, Amber: 0, Green: 0 };
    const mastery: Record<string, number> = { M: 0, WD: 0, P: 0, C: 0, D: 0 };
    let effortSum = 0;
    let effortCount = 0;

    for (const d of docs) {
      const ragKey = typeof d.rag === 'string' ? d.rag : '';
      const masteryKey = typeof d.mastery === 'string' ? d.mastery : '';
      if (rag[ragKey] !== undefined) rag[ragKey] += 1;
      if (mastery[masteryKey] !== undefined) mastery[masteryKey] += 1;
      if (typeof d.effort === 'number' && Number.isFinite(d.effort)) {
        effortSum += d.effort;
        effortCount += 1;
      }
    }

    return {
      totalRecords: docs.length,
      ragBreakdown: rag,
      masteryBreakdown: mastery,
      averageEffort: effortCount ? (effortSum / effortCount).toFixed(2) : 'N/A',
      openSystemErrors: errorDocs?.length ?? 0,
    };
  }

  if (name === 'previewBulkUpdate') {
    const allowedFields = ['unlockedUnit', 'supportGroup', 'houseTheme'];
    if (!allowedFields.includes(args.field)) {
      return { error: `Field '${args.field}' is blocked from bulk modification.` };
    }
    const pupilDocs = await runStructuredQuery(
      deps,
      'pupils',
      [{ field: 'classId', value: args.classId || '' }],
      500
    );
    return {
      dryRun: true,
      affectedPupilCount: pupilDocs?.length ?? 0,
      proposedChange: { classId: args.classId, field: args.field, newValue: args.newValue },
      note:
        pupilDocs === null
          ? 'Firestore REST token unavailable; staged as dry-run preview without modifying records.'
          : 'Stage confirmed batch write only after explicit teacher review.',
    };
  }

  if (name === 'generateSimsCsv') {
    const classId = String(args.classId || '').trim();
    const unitId = String(args.unitId || '').trim();
    const docs = await runStructuredQuery(
      deps,
      'assessments',
      [
        { field: 'classId', value: classId },
        { field: 'unitId', value: unitId },
      ],
      500
    );

    const rows = ['AdmissionNumber,PupilName,Class,Unit,RAG,MasteryGrade,Effort'];
    for (const d of docs ?? []) {
      rows.push(
        [
          escapeSafeCsvCell(d.admissionNumber),
          escapeSafeCsvCell(d.pupilName),
          escapeSafeCsvCell(classId),
          escapeSafeCsvCell(unitId),
          escapeSafeCsvCell(d.rag),
          escapeSafeCsvCell(d.mastery),
          escapeSafeCsvCell(d.effort),
        ].join(',')
      );
    }
    return {
      dryRun: docs === null,
      rowCount: docs?.length ?? 0,
      csv: rows.join('\n'),
    };
  }

  return { error: 'Unknown tool requested.' };
}

export function registerSuperAgentRoutes(app: Express, deps?: SuperAgentRouteDeps) {
  app.post('/api/super-agent/pupil-hint', async (req: Request, res: Response) => {
    try {
      if (deps?.checkRateLimit && !deps.checkRateLimit(req, res)) return;
      await deps?.ensureServerPrivateHydrated?.();
      if (
        deps?.requireAuthenticatedAppSession &&
        !deps.requireAuthenticatedAppSession(req, res, { disallowDemoPupil: true })
      ) {
        return;
      }

      const { yearGroup, unitTitle, lessonObjective, pupilQuestion, hintStep = 1 } =
        req.body || {};
      if (!pupilQuestion || typeof pupilQuestion !== 'string' || pupilQuestion.length > 400) {
        return res.status(400).json({ error: 'Question must be 1–400 characters.' });
      }

      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      if (!apiKey) {
        return res.status(503).json({ error: 'Gemini API key is not configured on the server.' });
      }

      const safeStep = Math.min(Math.max(Number(hintStep) || 1, 1), 3);
      const ai = new GoogleGenAI({ apiKey });
      const systemInstruction = `
You are a friendly, encouraging UK Key Stage 2 Computing helper for Year ${yearGroup || '3–6'} pupils (ages 7–11).
Use British English spelling (colour, programme, debug, organisation).
CRITICAL SAFEGUARDING & PEDAGOGY RULES:
1. NEVER write complete Scratch scripts, full code solutions, or direct final answers.
2. Give ONLY Hint Step ${safeStep}:
   - Step 1: Remind the pupil of the core computing concept in 1–2 simple sentences.
   - Step 2: Name the Scratch block category or tool menu to look inside.
   - Step 3: Ask one guiding debugging question to help them spot the mistake themselves.
3. Keep output under 65 words, warm, clear, and free of external URLs.
Current Unit: ${String(unitTitle || 'KS2 Computing').slice(0, 120)}
Lesson Objective: ${String(lessonObjective || 'General Computing').slice(0, 240)}
`.trim();

      const response = await ai.models.generateContent({
        model: MODEL_ID,
        contents: pupilQuestion,
        config: {
          systemInstruction,
          temperature: 0.4,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      // Anonymous hint-step telemetry only (never log pupil PII or question text)
      void createFirestoreDoc(deps, 'telemetry_hints', {
        yearGroup: { stringValue: String(yearGroup || 'unknown').slice(0, 20) },
        unitTitle: { stringValue: String(unitTitle || 'unknown').slice(0, 120) },
        hintStep: { integerValue: String(safeStep) },
        createdAt: { timestampValue: new Date().toISOString() },
      });

      return res.json({ hint: response.text });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to generate hint.';
      return res.status(500).json({ error: msg });
    }
  });

  app.post('/api/super-agent/command', async (req: Request, res: Response) => {
    try {
      if (deps?.checkRateLimit && !deps.checkRateLimit(req, res)) return;
      await deps?.ensureServerPrivateHydrated?.();
      if (deps?.verifyStaffSessionCookie && !deps.verifyStaffSessionCookie(req)) {
        return res.status(401).json({ error: 'Teacher authentication required for Super Agent.' });
      }

      const { command } = req.body || {};
      if (!command || typeof command !== 'string') {
        return res.status(400).json({ error: 'Command prompt is required.' });
      }

      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      if (!apiKey) {
        return res.status(503).json({ error: 'Gemini API key is not configured on the server.' });
      }

      const ai = new GoogleGenAI({ apiKey });
      const chat = ai.chats.create({
        model: MODEL_ID,
        config: {
          systemInstruction:
            'You are the My Computing Platform Operations Agent. Use your tools to fetch live Firestore stats, stage dry-run bulk updates, generate SIMS 7 CSV exports, and diagnose platform health. Present results clearly in British English.',
          tools: [{ functionDeclarations: adminToolsDeclaration }],
        },
      });

      let response = await chat.sendMessage({ message: command });
      const toolOutputs: Array<{ tool: string; result: Record<string, unknown> }> = [];

      for (let i = 0; i < 4 && response.functionCalls?.length; i += 1) {
        const parts = [];
        for (const call of response.functionCalls) {
          const result = await executeAdminTool(
            deps,
            call.name!,
            (call.args as Record<string, string>) || {}
          );
          toolOutputs.push({ tool: call.name!, result });
          parts.push({
            functionResponse: { name: call.name!, response: result },
          });
        }
        response = await chat.sendMessage({ message: parts });
      }

      return res.json({
        reply: response.text,
        executedTools: toolOutputs,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Super Agent execution failed.';
      return res.status(500).json({ error: msg });
    }
  });
}
