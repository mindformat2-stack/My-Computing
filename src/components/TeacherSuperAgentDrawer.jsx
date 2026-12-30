import React, { useState, useEffect } from "react";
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
    const db = getFirestore("ai-studio-computecheckks2-d3c055ca-558a-4a4e-9a40-5a65774c2364");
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
      setAgentReply(`Agent execution error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const markNotificationRead = async (id) => {
    const db = getFirestore("ai-studio-computecheckks2-d3c055ca-558a-4a4e-9a40-5a65774c2364");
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
            { id: "alerts", label: `Watchdog Alerts (${unreadCount})` },
            { id: "teams", label: "8-Team Launcher" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] rounded-lg px-3 text-sm font-semibold transition ${
                activeTab === tab.id
                  ? "bg-blue-800 text-white shadow-xs"
                  : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
              }`}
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
                    className={`rounded-xl border p-4 space-y-2 ${
                      n.read ? "border-slate-200 bg-white" : "border-amber-400 bg-amber-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wide text-blue-900">
                        {n.type} {n.severity ? `• ${n.severity}` : ""}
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
