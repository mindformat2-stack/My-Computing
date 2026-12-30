#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const files = {
  // 1. Root Workspace Brain
  "AGENTS.md": `# AGENTS.md — My Computing Platform Super Agent

## Platform Identity
- **App:** My Computing (\`mycomputing.ai.studio\`)
- **Audience:** Key Stage 2 pupils (Years 3–6, ages 7–11) and Primary Computing teachers following the English National Curriculum.
- **Stack:** Google AI Studio, Firebase (Auth, Firestore, Cloud Functions v2, App Check, Hosting), \`@google/genai\`.

## Non-Negotiable Standards
- **Language & Spelling:** Use British English (\`colour\`, \`programme\`, \`debug\`, \`organisation\`) with full RTL/Arabic layout compatibility.
- **Assessment Codes:** Pupil traffic-light self-assessment via Red / Amber / Green (**RAG**); Teacher grading via **M / WD / P / C / D** + **Effort (1–5)**.
- **Visual Identity:** Clean, high-contrast light UI (\`>= 4.5:1\` contrast), unit theming driven strictly by house-style icon colours with subtle per-lesson variations (no bird mascots or bird references anywhere), and symmetric button geometry (\`min-height: 44px\`) across mobile, tablet, and desktop.
- **Child Safeguarding:** Never log raw pupil chat histories or expose pupil PII in client console logs. Enforce App Check and role-scoped Firestore rules.

## Modular Skills Index (Load on Demand)
1. \`skills/01-ks2-pedagogy/SKILL.md\` — National Curriculum alignment, 3-tier differentiation, RAG & SEN/EAL scaffolding.
2. \`skills/02-student-engagement/SKILL.md\` — Mini-game balance, 3-step progressive hints, house-style unit theming.
3. \`skills/03-ui-symmetry-qa/SKILL.md\` — Cross-device button symmetry, light-mode contrast, RTL/Arabic & \`@media print\` QA.
4. \`skills/04-firebase-architecture/SKILL.md\` — 30-pupil concurrent Firestore optimization, Cloud Functions v2, offline resilience.
5. \`skills/05-safeguarding-security/SKILL.md\` — Pupil data minimization, RBAC Firestore rules, App Check & CSP hardening.
6. \`skills/06-sims-teacher-ops/SKILL.md\` — SIMS 7 CSV interoperability, bulk teacher workflows, timetable/cover & SLT reports.
7. \`skills/07-watchdog-healer/SKILL.md\` — Runtime error capture, Gemini root-cause diagnosis, safe data repair & patch staging.
8. \`skills/08-product-innovation/SKILL.md\` — Termly roadmap, multi-campus competition mode, micro:bit/ClassVR links & A4 CPD guides.

## Execution Protocol
1. **Diagnose Before Editing:** State which skills/modules apply before modifying code or schemas.
2. **Safe Mutations:** Run a \`dryRun\` preview before bulk Firestore updates and stage code/rule changes as diffs for approval.
3. **Complete Output:** Deliver production-ready code and rubrics without placeholders.
`,

  // 2. All 8 Modular Skills
  "skills/01-ks2-pedagogy/SKILL.md": `---
name: 01-ks2-pedagogy
description: Enforces English National Curriculum KS2 Computing alignment, British English, 3-tier differentiation, and RAG/mastery mapping.
---
- Align every objective to Years 3–6 across Computer Science, Information Technology, and Digital Literacy (Scratch, Microsoft 365, Canva, BBC micro:bit).
- Use British English spelling exclusively (\`colour\`, \`programme\`, \`debug\`, \`organisation\`).
- Provide 3-tier differentiation (**Support**, **Core**, **Stretch**), max 5 child-friendly key terms, and Red/Amber/Green ("I can...") statements.
- Map teacher grading strictly to \`M\` (Mastery), \`WD\` (Working at Depth), \`P\` (Proficient/Secure), \`C\` (Consolidating), \`D\` (Developing), and Effort \`1\` (Highest) to \`5\` (Lowest).
`,

  "skills/02-student-engagement/SKILL.md": `---
name: 02-student-engagement
description: Governs mini-game pedagogy, 3-step progressive pupil hints, and house-style unit colour theming.
---
- Ensure mini-games test lesson logic rather than pure button-mashing.
- Configure the Pupil Hint Tutor to give strictly one step per click (Step 1: Concept reminder -> Step 2: Scratch block category/menu -> Step 3: Debugging question) and never reveal full code solutions.
- Apply house-style icon colours with subtle per-lesson shade variations; strip any bird mascots or bird references from UI copy, themes, and icons.
`,

  "skills/03-ui-symmetry-qa/SKILL.md": `---
name: 03-ui-symmetry-qa
description: Audits cross-device button symmetry, high-contrast light UI, RTL/Arabic readiness, and print/multimedia quality.
---
- Enforce uniform \`min-height: 44px\`, matching padding, and symmetric CSS Grid/Flexbox tracks across mobile, tablet, and desktop viewports for all filter bars, action buttons, and roster cards.
- Maintain \`>= 4.5:1\` WCAG text contrast on crisp light backgrounds for interactive whiteboards.
- Verify RTL/Arabic mirroring, clean \`@media print\` A4 layouts, and zero broken SVGs or clipped modals.
`,

  "skills/04-firebase-architecture/SKILL.md": `---
name: 04-firebase-architecture
description: Optimizes Firestore schemas, Cloud Functions v2, and offline resilience for 30+ simultaneous classroom logins.
---
- Design composite indexes and bounded queries so whole-class logins (30+ pupils) never trigger quota spikes or UI lag.
- Keep \`@google/genai\` calls server-side in 2nd-Gen Cloud Functions using Firebase Secrets (\`GEMINI_API_KEY\`) and \`thinkingLevel: "LOW"\`.
- Queue pupil RAG check-ins locally during brief Wi-Fi drops and sync cleanly when reconnected.
`,

  "skills/05-safeguarding-security/SKILL.md": `---
name: 05-safeguarding-security
description: Enforces child safeguarding, pupil data minimization, RBAC Firestore rules, and App Check protection.
---
- Never store raw pupil chat transcripts or log admission numbers/PII in browser console output.
- Enforce Firebase App Check on callable functions and strict role separation (\`Pupil\`, \`Class Teacher\`, \`SLT/Observer\`, \`Admin\`) in \`firestore.rules\`.
- Block third-party ad trackers and enforce strict Content Security Policy headers.
`,

  "skills/06-sims-teacher-ops/SKILL.md": `---
name: 06-sims-teacher-ops
description: Standardizes SIMS 7 CSV exports, bulk class actions, timetable/cover notes, and SLT/parent reports.
---
- Format CSV exports with exact SIMS 7 headers (\`AdmissionNumber,PupilName,Class,Unit,RAG,MasteryGrade,Effort\`) and proper quote escaping.
- Require \`dryRun\` previews before bulk-updating class unlocks, house themes, or support groups.
- Flag any objective where >25% of pupils mark **Red** or >40% mark **Red + Amber**, generating a 10-minute unplugged recap plan and SLT summary.
`,

  "skills/07-watchdog-healer/SKILL.md": `---
name: 07-watchdog-healer
description: Manages runtime error capture, Gemini root-cause diagnosis, safe default repairs, and patch staging.
---
- Capture unhandled frontend exceptions and promise rejections into \`/system_errors\` with route, viewport, and role metadata (deduplicated per session).
- Analyze stack traces with Gemini to classify severity (\`low\` to \`critical\`), repair safe missing Firestore defaults, and stage unified code diffs in \`/admin_notifications\` for teacher approval.
`,

  "skills/08-product-innovation/SKILL.md": `---
name: 08-product-innovation
description: Guides multi-campus competition modes, micro:bit/ClassVR integration, and A4 staff CPD quick-start guides.
---
- Keep unit structures modular so challenges can scale to inter-campus computing competitions and judging rubrics.
- Link browser lessons cleanly to BBC micro:bit circuit activities and ClassVR session guides.
- Generate concise, print-ready A4 quick-start guides whenever new teacher features ship.
`,

  // 3. Backend Cloud Functions v2
  "functions/index.js": `const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");
const { GoogleGenAI, Type } = require("@google/genai");

admin.initializeApp();
const db = admin.firestore();
const geminiApiKey = defineSecret("GEMINI_API_KEY");

const MODEL_ID = "gemini-2.5-flash";

async function assertTeacher(auth) {
  if (!auth) {
    throw new HttpsError("unauthenticated", "Sign in required.");
  }
  if (auth.token.teacher === true) return;
  const staffDoc = await db.collection("staff").doc(auth.uid).get();
  if (!staffDoc.exists || staffDoc.data().active !== true) {
    throw new HttpsError("permission-denied", "Teacher privileges required.");
  }
}

// 1. SAFE KS2 PUPIL HINT BOT
exports.askPupilTutor = onCall(
  { secrets: [geminiApiKey], enforceAppCheck: true, cors: true },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Pupil sign-in required.");
    }

    const { yearGroup, unitTitle, lessonObjective, pupilQuestion, hintStep = 1 } = request.data;
    if (!pupilQuestion || typeof pupilQuestion !== "string" || pupilQuestion.length > 400) {
      throw new HttpsError("invalid-argument", "Question must be 1–400 characters.");
    }

    const ai = new GoogleGenAI({ apiKey: geminiApiKey.value() });

    const systemInstruction = \`
You are a friendly, encouraging UK Key Stage 2 Computing helper for Year \${yearGroup || "3–6"} pupils (ages 7–11).
Use British English spelling (colour, programme, debug).
CRITICAL SAFEGUARDING & PEDAGOGY RULES:
1. NEVER write complete Scratch scripts, full code solutions, or direct final answers.
2. Give ONLY Hint Step \${Math.min(Math.max(Number(hintStep), 1), 3)}:
   - Step 1: Remind the pupil of the core computing concept in 1–2 simple sentences.
   - Step 2: Name the Scratch block category or tool menu to look inside.
   - Step 3: Ask one guiding debugging question to help them spot the mistake themselves.
3. Keep output under 65 words, warm, clear, and free of external URLs.
Current Unit: \${unitTitle || "KS2 Computing"}
Lesson Objective: \${lessonObjective || "General Computing"}
\`.trim();

    const response = await ai.models.generateContent({
      model: MODEL_ID,
      contents: pupilQuestion,
      config: {
        systemInstruction,
        temperature: 0.4,
        thinkingConfig: { thinkingLevel: "LOW" },
      },
    });

    await db.collection("telemetry_hints").add({
      yearGroup: yearGroup || "unknown",
      unitTitle: unitTitle || "unknown",
      hintStep: Number(hintStep) || 1,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { hint: response.text };
  }
);

// 2. TEACHER SUPER AGENT: DATA, STATS, BULK DRY-RUN & SIMS 7 CSV EXPORT
const adminToolsDeclaration = [
  {
    name: "getClassStatistics",
    description: "Fetch RAG distribution, mastery grades (M/WD/P/C/D), Effort (1-5), and open error counts for a year group or class.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        yearGroup: { type: Type.STRING, description: "e.g., Year 3, Year 4, Year 5, Year 6, or ALL" },
        unitId: { type: Type.STRING, description: "Optional unit ID filter" },
      },
      required: ["yearGroup"],
    },
  },
  {
    name: "previewBulkUpdate",
    description: "Preview a safe bulk update to student records or unit unlocks without writing yet.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        classId: { type: Type.STRING },
        field: { type: Type.STRING },
        newValue: { type: Type.STRING },
      },
      required: ["classId", "field", "newValue"],
    },
  },
  {
    name: "generateSimsCsv",
    description: "Generate a SIMS 7-compatible CSV string of student mastery and effort grades for a class.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        classId: { type: Type.STRING },
        unitId: { type: Type.STRING },
      },
      required: ["classId", "unitId"],
    },
  },
];

async function executeAdminTool(name, args) {
  if (name === "getClassStatistics") {
    let query = db.collection("assessments");
    if (args.yearGroup && args.yearGroup !== "ALL") {
      query = query.where("yearGroup", "==", args.yearGroup);
    }
    if (args.unitId) {
      query = query.where("unitId", "==", args.unitId);
    }
    const snap = await query.limit(500).get();
    const rag = { Red: 0, Amber: 0, Green: 0 };
    const mastery = { M: 0, WD: 0, P: 0, C: 0, D: 0 };
    let effortSum = 0;
    let effortCount = 0;

    snap.forEach((doc) => {
      const d = doc.data();
      if (rag[d.rag] !== undefined) rag[d.rag]++;
      if (mastery[d.mastery] !== undefined) mastery[d.mastery]++;
      if (typeof d.effort === "number") {
        effortSum += d.effort;
        effortCount++;
      }
    });

    const errorSnap = await db.collection("system_errors").where("status", "==", "open").get();
    return {
      totalRecords: snap.size,
      ragBreakdown: rag,
      masteryBreakdown: mastery,
      averageEffort: effortCount ? (effortSum / effortCount).toFixed(2) : "N/A",
      openSystemErrors: errorSnap.size,
    };
  }

  if (name === "previewBulkUpdate") {
    const allowedFields = ["unlockedUnit", "supportGroup", "houseTheme"];
    if (!allowedFields.includes(args.field)) {
      return { error: \`Field '\${args.field}' is blocked from bulk modification.\` };
    }
    const snap = await db.collection("pupils").where("classId", "==", args.classId).get();
    return {
      dryRun: true,
      affectedPupilCount: snap.size,
      proposedChange: { classId: args.classId, field: args.field, newValue: args.newValue },
      note: "Stage confirmed batch write only after explicit teacher review.",
    };
  }

  if (name === "generateSimsCsv") {
    const snap = await db
      .collection("assessments")
      .where("classId", "==", args.classId)
      .where("unitId", "==", args.unitId)
      .get();

    const rows = ["AdmissionNumber,PupilName,Class,Unit,RAG,MasteryGrade,Effort"];
    snap.forEach((doc) => {
      const d = doc.data();
      rows.push(
        \`"\${d.admissionNumber || ""}","\${(d.pupilName || "").replace(/"/g, '""')}","\${args.classId}","\${args.unitId}","\${d.rag || ""}","\${d.mastery || ""}","\${d.effort || ""}"\`
      );
    });
    return { rowCount: snap.size, csv: rows.join("\\n") };
  }

  return { error: "Unknown tool requested." };
}

exports.runTeacherSuperAgent = onCall(
  { secrets: [geminiApiKey], enforceAppCheck: true, cors: true },
  async (request) => {
    await assertTeacher(request.auth);
    const { command } = request.data;
    if (!command) throw new HttpsError("invalid-argument", "Command prompt is required.");

    const ai = new GoogleGenAI({ apiKey: geminiApiKey.value() });
    const chat = ai.chats.create({
      model: MODEL_ID,
      config: {
        systemInstruction:
          "You are the My Computing Platform Operations Agent. Use your tools to fetch live Firestore stats, stage dry-run bulk updates, generate SIMS 7 CSV exports, and diagnose platform health. Present results clearly in British English.",
        tools: [{ functionDeclarations: adminToolsDeclaration }],
      },
    });

    let response = await chat.sendMessage({ message: command });
    const toolOutputs = [];

    for (let i = 0; i < 4 && response.functionCalls?.length; i++) {
      const parts = [];
      for (const call of response.functionCalls) {
        const result = await executeAdminTool(call.name, call.args);
        toolOutputs.push({ tool: call.name, result });
        parts.push({
          functionResponse: { name: call.name, response: result },
        });
      }
      response = await chat.sendMessage({ message: parts });
    }

    return {
      reply: response.text,
      executedTools: toolOutputs,
    };
  }
);

// 3. AUTOMATIC ERROR WATCHDOG & PATCH GENERATOR
exports.onSystemErrorLogged = onDocumentCreated(
  { document: "system_errors/{errorId}", secrets: [geminiApiKey] },
  async (event) => {
    const snap = event.data;
    if (!snap) return;
    const err = snap.data();

    const ai = new GoogleGenAI({ apiKey: geminiApiKey.value() });
    const prompt = \`
Diagnose this runtime error from My Computing (mycomputing.ai.studio) and output JSON:
- Error Message: \${err.message}
- Component/Route: \${err.route || "unknown"}
- Viewport: \${err.viewport || "unknown"}
- Stack Trace: \${(err.stack || "").slice(0, 1500)}

Return JSON with keys:
"severity" ("low" | "medium" | "high" | "critical"),
"rootCause" (concise explanation),
"autoSafeDataFix" (null or description if a missing Firestore default can be repaired safely),
"proposedCodePatch" (unified diff or exact code fix to review and apply).
\`.trim();

    const diagnosisRes = await ai.models.generateContent({
      model: MODEL_ID,
      contents: prompt,
      config: { responseMimeType: "application/json" },
    });

    let diagnosis;
    try {
      diagnosis = JSON.parse(diagnosisRes.text);
    } catch {
      diagnosis = { severity: "medium", rootCause: diagnosisRes.text, proposedCodePatch: "" };
    }

    await snap.ref.update({
      status: "diagnosed",
      diagnosedAt: admin.firestore.FieldValue.serverTimestamp(),
      diagnosis,
    });

    await db.collection("admin_notifications").add({
      type: "ERROR_ALERT",
      errorId: snap.id,
      severity: diagnosis.severity,
      subject: \`[My Computing Alert - \${diagnosis.severity.toUpperCase()}] \${err.message.slice(0, 60)}\`,
      body: \`Route: \${err.route}\\nRoot Cause: \${diagnosis.rootCause}\\n\\nProposed Fix:\\n\${diagnosis.proposedCodePatch}\`,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      read: false,
    });
  }
);

// 4. WEEKLY SCHEDULED PLATFORM HEALTH & PEDAGOGY AUDIT
exports.weeklyPlatformAudit = onSchedule(
  { schedule: "every sunday 07:00", timeZone: "Asia/Qatar", secrets: [geminiApiKey] },
  async () => {
    const errorsSnap = await db.collection("system_errors").limit(50).get();
    const hintsSnap = await db.collection("telemetry_hints").limit(200).get();

    const ai = new GoogleGenAI({ apiKey: geminiApiKey.value() });
    const summary = await ai.models.generateContent({
      model: MODEL_ID,
      contents: \`Summarize weekly health for My Computing: \${errorsSnap.size} logged errors and \${hintsSnap.size} pupil hint requests. Suggest 3 concrete technical or pedagogical improvements in British English.\`,
    });

    await db.collection("admin_notifications").add({
      type: "WEEKLY_DIAGNOSTIC",
      subject: "My Computing Weekly Diagnostic & Improvement Report",
      body: summary.text,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      read: false,
    });
  }
);
`,

  // 4. Hardened Firestore Security Rules
  "firestore.rules": `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null;
    }

    function isTeacher() {
      return isSignedIn() && (
        request.auth.token.teacher == true ||
        get(/databases/$(database)/documents/staff/$(request.auth.uid)).data.active == true
      );
    }

    match /pupils/{pupilId} {
      allow read, write: if isSignedIn() && (request.auth.uid == pupilId || isTeacher());
    }

    match /assessments/{docId} {
      allow read: if isTeacher() || (isSignedIn() && resource.data.pupilUid == request.auth.uid);
      allow create: if isSignedIn() && request.resource.data.pupilUid == request.auth.uid;
      allow update, delete: if isTeacher();
    }

    match /system_errors/{errorId} {
      allow create: if isSignedIn() && request.resource.data.keys().hasOnly([
        'message', 'stack', 'route', 'viewport', 'role', 'status', 'createdAt'
      ]);
      allow read, update, delete: if isTeacher();
    }

    match /admin_notifications/{notifId} {
      allow read, update: if isTeacher();
      allow create, delete: if false;
    }

    match /staff/{uid} {
      allow read: if isSignedIn() && request.auth.uid == uid;
      allow write: if false;
    }
  }
}
`,

  // 5. Frontend Watchdog & Callable Client
  "src/utils/superAgentClient.js": `import { getFirestore, collection, addDoc, serverTimestamp } from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";

const db = getFirestore();
const functions = getFunctions();

export function installErrorWatchdog(getCurrentContext) {
  const recentHashes = new Set();

  const reportError = async (message, stack) => {
    const hash = \`\${message}|\${(stack || "").slice(0, 120)}\`;
    if (recentHashes.has(hash)) return;
    recentHashes.add(hash);

    try {
      const ctx = getCurrentContext ? getCurrentContext() : {};
      await addDoc(collection(db, "system_errors"), {
        message: String(message).slice(0, 500),
        stack: String(stack || "").slice(0, 2000),
        route: window.location.pathname,
        viewport: \`\${window.innerWidth}x\${window.innerHeight}\`,
        role: ctx.role || "unknown",
        status: "open",
        createdAt: serverTimestamp(),
      });
    } catch (_) {
      // Fail silently to avoid error loops
    }
  };

  window.addEventListener("error", (event) => {
    reportError(event.message, event.error?.stack);
  });

  window.addEventListener("unhandledrejection", (event) => {
    reportError(event.reason?.message || String(event.reason), event.reason?.stack);
  });
}

export async function getPupilHint({ yearGroup, unitTitle, lessonObjective, pupilQuestion, hintStep }) {
  const fn = httpsCallable(functions, "askPupilTutor");
  const res = await fn({ yearGroup, unitTitle, lessonObjective, pupilQuestion, hintStep });
  return res.data.hint;
}

export async function commandSuperAgent(command) {
  const fn = httpsCallable(functions, "runTeacherSuperAgent");
  const res = await fn({ command });
  return res.data;
}
`,

  // 6. Teacher Super Agent Command & Alerts Drawer UI
  "src/components/TeacherSuperAgentDrawer.jsx": `import React, { useState, useEffect } from "react";
import { getFirestore, collection, query, orderBy, limit, onSnapshot, doc, updateDoc } from "firebase/firestore";
import { commandSuperAgent } from "../utils/superAgentClient";

const TEAM_PRESETS = [
  { id: "01", label: "01 Pedagogy & RAG", prompt: "Analyse current Year 3–6 RAG check-ins, flag objectives with >25% Red, and generate a 10-minute unplugged starter." },
  { id: "02", label: "02 Pupil Engagement", prompt: "Review pupil hint-step telemetry and suggest adjustments to mini-game difficulty and house-colour unit accents." },
  { id: "03", label: "03 UI & Symmetry QA", prompt: "Audit responsive button heights, mobile/tablet/desktop grid alignment, RTL readiness, and light-mode WCAG contrast." },
  { id: "04", label: "04 Firebase Health", prompt: "Check Firestore read/write patterns for 30-pupil concurrent lesson logins and verify Cloud Function latency." },
  { id: "05", label: "05 Safeguarding Audit", prompt: "Verify App Check enforcement, pupil PII minimization, and role-based Firestore security rules." },
  { id: "06", label: "06 SIMS 7 CSV Export", prompt: "Generate a SIMS 7-compatible CSV export of RAG, Mastery (M/WD/P/C/D), and Effort (1–5) grades for my active class." },
  { id: "07", label: "07 Error Watchdog", prompt: "Inspect all open runtime errors in /system_errors, summarize root causes, and list staged code patches." },
  { id: "08", label: "08 CPD & Roadmap", prompt: "Draft a 1-page A4 staff quick-start guide for our latest My Computing unit and propose next term's roadmap." },
];

export default function TeacherSuperAgentDrawer({ isOpen, onClose }) {
  const [activeTab, setActiveTab] = useState("console");
  const [commandInput, setCommandInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [agentReply, setAgentReply] = useState("");
  const [toolOutputs, setToolOutputs] = useState([]);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    if (!isOpen) return;
    const db = getFirestore();
    const q = query(collection(db, "admin_notifications"), orderBy("createdAt", "desc"), limit(15));
    const unsub = onSnapshot(q, (snap) => {
      setNotifications(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, [isOpen]);

  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleRunCommand = async (textToRun) => {
    const prompt = (textToRun || commandInput).trim();
    if (!prompt) return;
    setLoading(true);
    setAgentReply("");
    setToolOutputs([]);
    try {
      const res = await commandSuperAgent(prompt);
      setAgentReply(res.reply || "Completed.");
      setToolOutputs(res.executedTools || []);
    } catch (err) {
      setAgentReply(\`Agent execution error: \${err.message}\`);
    } finally {
      setLoading(false);
    }
  };

  const markNotificationRead = async (id) => {
    const db = getFirestore();
    await updateDoc(doc(db, "admin_notifications", id), { read: true });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
      <aside
        aria-label="Teacher Super Agent Control Centre"
        className="flex h-full w-full max-w-2xl flex-col bg-white text-slate-900 shadow-2xl border-l border-slate-200"
      >
        <header className="flex items-center justify-between border-b border-slate-200 bg-blue-900 px-5 py-4 text-white">
          <div>
            <h2 className="text-lg font-bold tracking-tight">My Computing Super Agent</h2>
            <p className="text-xs text-blue-100">8-Team Autonomous Operations, Diagnostics &amp; SIMS Control</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-lg border border-blue-700 bg-blue-800 px-4 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Close
          </button>
        </header>

        <nav className="grid grid-cols-3 gap-2 border-b border-slate-200 bg-slate-50 p-3">
          {[
            { id: "console", label: "Command Console" },
            { id: "alerts", label: \`Watchdog Alerts (\${unreadCount})\` },
            { id: "teams", label: "8-Team Launcher" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={\`min-h-[44px] rounded-lg px-3 text-sm font-semibold transition \${
                activeTab === tab.id
                  ? "bg-blue-800 text-white shadow-xs"
                  : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
              }\`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {activeTab === "console" && (
            <>
              <div className="space-y-2">
                <label htmlFor="super-agent-prompt" className="block text-sm font-bold text-slate-800">
                  Instruct Your Platform Agent
                </label>
                <textarea
                  id="super-agent-prompt"
                  rows={3}
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  placeholder="e.g. Show Year 4 RAG stats, preview unlocking Unit 3 for 4 Gold, or export SIMS 7 CSV..."
                  className="w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleRunCommand()}
                    className="min-h-[44px] rounded-lg bg-blue-800 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {loading ? "Running Agent..." : "Execute Command"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCommandInput("");
                      setAgentReply("");
                      setToolOutputs([]);
                    }}
                    className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-100"
                  >
                    Clear Output
                  </button>
                </div>
              </div>

              {agentReply && (
                <section className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <h3 className="text-sm font-bold text-blue-900">Agent Response</h3>
                  <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{agentReply}</div>
                  {toolOutputs.map((t, idx) => (
                    <details key={idx} className="rounded-lg border border-slate-300 bg-white p-3">
                      <summary className="cursor-pointer text-xs font-bold text-slate-700">
                        Executed Tool: {t.tool}
                      </summary>
                      <pre className="mt-2 overflow-x-auto text-xs text-slate-800">
                        {JSON.stringify(t.result, null, 2)}
                      </pre>
                    </details>
                  ))}
                </section>
              )}
            </>
          )}

          {activeTab === "alerts" && (
            <div className="space-y-3">
              {notifications.length === 0 ? (
                <p className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                  No watchdog alerts or weekly diagnostics logged yet.
                </p>
              ) : (
                notifications.map((n) => (
                  <article
                    key={n.id}
                    className={\`rounded-xl border p-4 space-y-2 \${
                      n.read ? "border-slate-200 bg-white" : "border-amber-400 bg-amber-50"
                    }\`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wide text-blue-900">
                        {n.type} {n.severity ? \`• \${n.severity}\` : ""}
                      </span>
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => markNotificationRead(n.id)}
                          className="min-h-[36px] rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                        >
                          Mark Reviewed
                        </button>
                      )}
                    </div>
                    <h4 className="text-sm font-bold text-slate-900">{n.subject}</h4>
                    <pre className="whitespace-pre-wrap rounded-lg bg-slate-900 p-3 text-xs text-slate-100 overflow-x-auto">
                      {n.body}
                    </pre>
                  </article>
                ))
              )}
            </div>
          )}

          {activeTab === "teams" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {TEAM_PRESETS.map((team) => (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => {
                    setCommandInput(team.prompt);
                    setActiveTab("console");
                    handleRunCommand(team.prompt);
                  }}
                  className="min-h-[56px] flex flex-col justify-center rounded-xl border border-slate-300 bg-white p-3 text-left hover:border-blue-700 hover:bg-blue-50 transition"
                >
                  <span className="text-sm font-bold text-blue-900">{team.label}</span>
                  <span className="line-clamp-2 text-xs text-slate-600 mt-0.5">{team.prompt}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
`,

  // 7. KS2 Pupil Progressive Hint Drawer UI
  "src/components/PupilHintDrawer.jsx": `import React, { useState } from "react";
import { getPupilHint } from "../utils/superAgentClient";

const HINT_STEPS = [
  { step: 1, title: "Step 1: Concept Clue" },
  { step: 2, title: "Step 2: Where to Look" },
  { step: 3, title: "Step 3: Debug Check" },
];

export default function PupilHintDrawer({
  isOpen,
  onClose,
  yearGroup = "Year 4",
  unitTitle = "Repetition in Games",
  lessonObjective = "Use a count-controlled loop to repeat actions",
  unitAccentClass = "bg-blue-800",
}) {
  const [question, setQuestion] = useState("");
  const [currentStep, setCurrentStep] = useState(1);
  const [hintText, setHintText] = useState("");
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const requestStepHint = async (stepNumber) => {
    const cleanQ = question.trim();
    if (!cleanQ) return;
    setCurrentStep(stepNumber);
    setLoading(true);
    try {
      const hint = await getPupilHint({
        yearGroup,
        unitTitle,
        lessonObjective,
        pupilQuestion: cleanQ,
        hintStep: stepNumber,
      });
      setHintText(hint);
    } catch (_) {
      setHintText("Check your blocks carefully and test one step at a time, or raise your hand for your teacher.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 p-4">
      <section
        aria-label="Computing Lesson Hint Helper"
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl overflow-hidden"
      >
        <header className={\`flex items-center justify-between px-5 py-4 text-white \${unitAccentClass}\`}>
          <div>
            <h2 className="text-base font-bold">Lesson Hint Helper</h2>
            <p className="text-xs opacity-90">
              {yearGroup} • {unitTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-lg bg-white/15 px-4 text-sm font-bold text-white hover:bg-white/25"
          >
            Done
          </button>
        </header>

        <div className="p-5 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className="block text-xs font-bold uppercase text-slate-500">Today&apos;s Goal</span>
            <p className="text-sm font-semibold text-slate-900 mt-0.5">{lessonObjective}</p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pupil-question-input" className="block text-sm font-bold text-slate-800">
              What are you stuck on?
            </label>
            <textarea
              id="pupil-question-input"
              rows={2}
              maxLength={400}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g. My sprite keeps moving off the screen and won't turn around..."
              className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            {HINT_STEPS.map((item) => (
              <button
                key={item.step}
                type="button"
                disabled={loading || !question.trim()}
                onClick={() => requestStepHint(item.step)}
                className={\`min-h-[48px] rounded-xl px-2 text-xs font-bold transition disabled:opacity-40 \${
                  currentStep === item.step && hintText
                    ? \`\${unitAccentClass} text-white shadow-xs\`
                    : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
                }\`}
              >
                {item.title}
              </button>
            ))}
          </div>

          <div className="min-h-[96px] rounded-xl border border-blue-200 bg-blue-50 p-4 flex items-center">
            {loading ? (
              <p className="text-sm font-semibold text-blue-900">Thinking of a helpful clue...</p>
            ) : hintText ? (
              <p className="text-sm leading-relaxed font-medium text-slate-900">{hintText}</p>
            ) : (
              <p className="text-xs text-slate-600">
                Type what you are trying to make happen above, then tap <strong>Step 1: Concept Clue</strong> to get started.
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
`,
};

for (const [relPath, content] of Object.entries(files)) {
  const fullPath = path.resolve(process.cwd(), relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, "utf8");
  console.log(`Created: ${relPath}`);
}

console.log("\nAll 14 My Computing Super Agent files generated successfully.");
console.log("Next steps:");
console.log("1. cd functions && npm install firebase-admin firebase-functions @google/genai");
console.log("2. firebase functions:secrets:set GEMINI_API_KEY");
console.log("3. firebase deploy --only functions,firestore:rules");
