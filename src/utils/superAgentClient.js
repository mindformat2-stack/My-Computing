import { getFirestore, collection, addDoc, serverTimestamp } from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";

const db = getFirestore("ai-studio-computecheckks2-d3c055ca-558a-4a4e-9a40-5a65774c2364");
const functions = getFunctions();

export function installErrorWatchdog(getCurrentContext) {
  const recentHashes = new Set();

  const reportError = async (message, stack) => {
    const hash = `${message}|${(stack || "").slice(0, 120)}`;
    if (recentHashes.has(hash)) return;
    recentHashes.add(hash);

    try {
      const ctx = getCurrentContext ? getCurrentContext() : {};
      await addDoc(collection(db, "system_errors"), {
        message: String(message).slice(0, 500),
        stack: String(stack || "").slice(0, 2000),
        route: window.location.pathname,
        viewport: `${window.innerWidth}x${window.innerHeight}`,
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
