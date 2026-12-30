import type { Express, Request, Response } from "express";
import admin from "firebase-admin";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { GoogleGenAI, Type } from "@google/genai";

const DB_ID = "ai-studio-computecheckks2-d3c055ca-558a-4a4e-9a40-5a65774c2364";
const MODEL_ID = "gemini-2.5-flash";

function getDb() {
  const app = admin.apps.length ? admin.app() : admin.initializeApp();
  return getFirestore(app, DB_ID);
}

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

async function executeAdminTool(db: FirebaseFirestore.Firestore, name: string, args: Record<string, string>) {
  if (name === "getClassStatistics") {
    let query: FirebaseFirestore.Query = db.collection("assessments");
    if (args.yearGroup && args.yearGroup !== "ALL") {
      query = query.where("yearGroup", "==", args.yearGroup);
    }
    if (args.unitId) {
      query = query.where("unitId", "==", args.unitId);
    }
    const snap = await query.limit(500).get();
    const rag: Record<string, number> = { Red: 0, Amber: 0, Green: 0 };
    const mastery: Record<string, number> = { M: 0, WD: 0, P: 0, C: 0, D: 0 };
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
      return { error: `Field '${args.field}' is blocked from bulk modification.` };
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
        `"${d.admissionNumber || ""}","${(d.pupilName || "").replace(/"/g, '""')}","${args.classId}","${args.unitId}","${d.rag || ""}","${d.mastery || ""}","${d.effort || ""}"`
      );
    });
    return { rowCount: snap.size, csv: rows.join("\n") };
  }

  return { error: "Unknown tool requested." };
}

export function registerSuperAgentRoutes(app: Express) {
  app.post("/api/super-agent/pupil-hint", async (req: Request, res: Response) => {
    try {
      const { yearGroup, unitTitle, lessonObjective, pupilQuestion, hintStep = 1 } = req.body || {};
      if (!pupilQuestion || typeof pupilQuestion !== "string" || pupilQuestion.length > 400) {
        return res.status(400).json({ error: "Question must be 1–400 characters." });
      }

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const systemInstruction = `
You are a friendly, encouraging UK Key Stage 2 Computing helper for Year ${yearGroup || "3–6"} pupils (ages 7–11).
Use British English spelling (colour, programme, debug).
CRITICAL SAFEGUARDING & PEDAGOGY RULES:
1. NEVER write complete Scratch scripts, full code solutions, or direct final answers.
2. Give ONLY Hint Step ${Math.min(Math.max(Number(hintStep), 1), 3)}:
   - Step 1: Remind the pupil of the core computing concept in 1–2 simple sentences.
   - Step 2: Name the Scratch block category or tool menu to look inside.
   - Step 3: Ask one guiding debugging question to help them spot the mistake themselves.
3. Keep output under 65 words, warm, clear, and free of external URLs.
Current Unit: ${unitTitle || "KS2 Computing"}
Lesson Objective: ${lessonObjective || "General Computing"}
`.trim();

      const response = await ai.models.generateContent({
        model: MODEL_ID,
        contents: pupilQuestion,
        config: {
          systemInstruction,
          temperature: 0.4,
          thinkingConfig: { thinkingLevel: "LOW" },
        },
      });

      const db = getDb();
      await db.collection("telemetry_hints").add({
        yearGroup: yearGroup || "unknown",
        unitTitle: unitTitle || "unknown",
        hintStep: Number(hintStep) || 1,
        createdAt: FieldValue.serverTimestamp(),
      });

      return res.json({ hint: response.text });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || "Failed to generate hint." });
    }
  });

  app.post("/api/super-agent/command", async (req: Request, res: Response) => {
    try {
      const { command } = req.body || {};
      if (!command || typeof command !== "string") {
        return res.status(400).json({ error: "Command prompt is required." });
      }

      const db = getDb();
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const chat = ai.chats.create({
        model: MODEL_ID,
        config: {
          systemInstruction:
            "You are the My Computing Platform Operations Agent. Use your tools to fetch live Firestore stats, stage dry-run bulk updates, generate SIMS 7 CSV exports, and diagnose platform health. Present results clearly in British English.",
          tools: [{ functionDeclarations: adminToolsDeclaration }],
        },
      });

      let response = await chat.sendMessage({ message: command });
      const toolOutputs: Array<{ tool: string; result: unknown }> = [];

      for (let i = 0; i < 4 && response.functionCalls?.length; i++) {
        const parts = [];
        for (const call of response.functionCalls) {
          const result = await executeAdminTool(db, call.name!, (call.args as Record<string, string>) || {});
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
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || "Super Agent execution failed." });
    }
  });
}
