import {
  Activity,
  Bot,
  Check,
  CheckCircle2,
  ClipboardCopy,
  History,
  Play,
  Send,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import {
  executeApprovedAgentAction,
  interpretTeacherAgentPrompt,
  type PlatformHealthReport,
  type ProposedAgentAction,
  runPlatformHealthSweep,
} from '../../utils/teacherAgentEngine';

interface TeacherAgentDrawerProps {
  open: boolean;
  onClose: () => void;
  teacherName: string;
  isAdmin: boolean;
}

interface ChatMessage {
  id: string;
  sender: 'teacher' | 'assistant';
  text: string;
  proposedAction?: ProposedAgentAction;
  actionState?: 'pending' | 'executed' | 'dismissed';
  actionResult?: string;
  copyableOutput?: { title: string; content: string };
}

const QUICK_PROMPTS = [
  'Run a platform health check',
  'Assign support packs to Red pupils',
  'Generate a Year 4 Combined Exam',
  'Draft Friday parent digest',
  'Create an Action Plan for our lowest KPI',
  'Preview Home Practice Mode & E-Safety',
];

export function TeacherAgentDrawer({
  open,
  onClose,
  teacherName,
  isAdmin,
}: TeacherAgentDrawerProps) {
  const db = useAfLDatabase();
  const [subTab, setSubTab] = useState<'chat' | 'agents' | 'log'>('chat');
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: `Hello ${teacherName}! Tell me what you need — I can generate exams, assign support packs to Red pupils, switch Normal/Ramadan timetables, draft Friday parent summaries, create KPI Action Plans, or run a full platform health check. Every change asks for your 1-click confirmation first.`,
    },
  ]);
  const [healthReport, setHealthReport] = useState<PlatformHealthReport | null>(null);
  const [executedFixIds, setExecutedFixIds] = useState<Record<string, string>>({});

  const agentLogs = db.settings.schedule.agentActionLogs ?? [];

  const liveSweep = useMemo(
    () => (open ? healthReport ?? runPlatformHealthSweep(db) : null),
    [open, healthReport, db]
  );

  if (!open) return null;

  const handleSend = (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    const response = interpretTeacherAgentPrompt(trimmed, db, teacherName);
    setMessages((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, sender: 'teacher', text: trimmed },
      {
        id: `a_${Date.now() + 1}`,
        sender: 'assistant',
        text: response.replyText,
        proposedAction: response.proposedAction,
        actionState: response.proposedAction ? 'pending' : undefined,
        copyableOutput: response.copyableOutput,
      },
    ]);
    setInput('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleSend(input);
  };

  const handleApproveMessageAction = (msg: ChatMessage) => {
    if (!msg.proposedAction) return;
    if (msg.proposedAction.requiresAdmin && !isAdmin) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id
            ? { ...m, actionState: 'dismissed', actionResult: 'Admin privileges required for this action.' }
            : m
        )
      );
      return;
    }
    const result = executeApprovedAgentAction(msg.proposedAction, db, teacherName, msg.text);
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msg.id
          ? { ...m, actionState: 'executed', actionResult: result.message }
          : m
      )
    );
  };

  const handleDismissMessageAction = (msg: ChatMessage) => {
    if (!msg.proposedAction) return;
    dataService.recordAgentActionLog({
      requestedBy: teacherName,
      prompt: msg.text,
      actionType: msg.proposedAction.kind,
      summary: `Dismissed proposed action: ${msg.proposedAction.title}`,
      status: 'dismissed',
    });
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msg.id ? { ...m, actionState: 'dismissed', actionResult: 'Cancelled by teacher.' } : m
      )
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-xs no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Teacher Assistant & Maintenance Agents"
    >
      <aside
        className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl border-l border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-canvas px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-strand-systems text-white">
              <Bot className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm font-black text-ink-primary truncate">
                Staff Assistant &amp; Maintenance Agents
              </h2>
              <p className="text-xs font-semibold text-slate-600 truncate">
                Confirm-before-apply · Staff-only · Full audit log
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
            aria-label="Close Staff Assistant"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="grid grid-cols-3 gap-1 border-b border-slate-200 bg-white p-2 text-xs">
          <button
            type="button"
            onClick={() => setSubTab('chat')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-extrabold transition-colors ${
              subTab === 'chat'
                ? 'bg-strand-systems text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Chat &amp; Tasks
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('agents');
              setHealthReport(runPlatformHealthSweep(db));
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-extrabold transition-colors ${
              subTab === 'agents'
                ? 'bg-strand-programming text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            Agents ({liveSweep?.findings.length ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('log')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-extrabold transition-colors ${
              subTab === 'log'
                ? 'bg-ink-primary text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Log ({agentLogs.length})
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-3">
          {subTab === 'chat' && (
            <>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleSend(q)}
                    className="rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1 text-xs font-bold text-strand-systems-deep hover:bg-blue-100 transition-colors text-left"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <div className="space-y-3 pt-1">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-2xl p-3.5 text-xs space-y-2.5 ${
                      msg.sender === 'teacher'
                        ? 'ml-8 bg-strand-systems text-white'
                        : 'mr-4 border border-slate-200 bg-canvas text-ink-primary'
                    }`}
                  >
                    <p className="whitespace-pre-line leading-relaxed font-medium">{msg.text}</p>

                    {msg.copyableOutput && (
                      <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-2 text-ink-primary">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-xs text-strand-systems-deep">
                            {msg.copyableOutput.title}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(msg.copyableOutput!.content);
                              setCopiedId(msg.id);
                              window.setTimeout(() => setCopiedId(null), 2000);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2 py-1 text-xs font-bold text-white"
                          >
                            {copiedId === msg.id ? <Check className="h-3 w-3" /> : <ClipboardCopy className="h-3 w-3" />}
                            {copiedId === msg.id ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap font-sans text-xs text-slate-700 bg-slate-50 p-2 rounded-lg">
                          {msg.copyableOutput.content}
                        </pre>
                      </div>
                    )}

                    {msg.proposedAction && (
                      <div className="rounded-xl border-2 border-strand-systems/30 bg-white p-3 space-y-2 text-ink-primary">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 font-extrabold text-strand-systems-deep">
                            <ShieldCheck className="h-3.5 w-3.5 text-strand-systems" />
                            Proposed Task: {msg.proposedAction.title}
                          </span>
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-xs font-bold text-strand-systems-deep">
                            {msg.proposedAction.impactLabel}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">{msg.proposedAction.description}</p>
                        {msg.actionState === 'pending' ? (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleApproveMessageAction(msg)}
                              className="inline-flex items-center gap-1 rounded-lg bg-strand-programming px-3 py-1.5 text-xs font-extrabold text-white hover:bg-strand-programming-deep"
                            >
                              <Play className="h-3 w-3" />
                              Approve &amp; Run
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDismissMessageAction(msg)}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div
                            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold ${
                              msg.actionState === 'executed'
                                ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {msg.actionResult}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          {subTab === 'agents' && liveSweep && (
            <div className="space-y-3 text-xs">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-emerald-700" />
                    <span className="font-extrabold text-emerald-950">
                      Platform Health Score: {liveSweep.healthScore}/100
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHealthReport(runPlatformHealthSweep(db))}
                    className="rounded-lg bg-white border border-emerald-300 px-2.5 py-1 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100"
                  >
                    Re-Run Sweep
                  </button>
                </div>
                <p className="text-xs text-emerald-900">{liveSweep.summary}</p>
              </div>

              {liveSweep.findings.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-slate-600 font-semibold">
                  Everything is in top shape — zero maintenance tasks pending.
                </div>
              ) : (
                liveSweep.findings.map((finding) => {
                  const doneMsg = executedFixIds[finding.id];
                  return (
                    <div
                      key={finding.id}
                      className={`rounded-xl border p-3.5 space-y-2 ${
                        finding.severity === 'urgent'
                          ? 'border-red-300 bg-strand-media-tint/60'
                          : finding.severity === 'attention'
                            ? 'border-amber-300 bg-amber-50/60'
                            : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-extrabold text-ink-primary">{finding.title}</h3>
                        <span className="rounded px-1.5 py-0.5 text-xs font-extrabold uppercase bg-white border border-slate-200">
                          {finding.severity}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700">{finding.detail}</p>
                      {finding.proposedFix && (
                        doneMsg ? (
                          <div className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-900">
                            <Check className="h-3.5 w-3.5" />
                            {doneMsg}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const res = executeApprovedAgentAction(
                                finding.proposedFix!,
                                db,
                                teacherName,
                                `Maintenance Agent auto-fix: ${finding.title}`
                              );
                              setExecutedFixIds((prev) => ({ ...prev, [finding.id]: res.message }));
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-strand-systems px-3 py-1.5 text-xs font-extrabold text-white hover:bg-strand-systems-deep"
                          >
                            <Play className="h-3 w-3" />
                            Run Agent Fix: {finding.proposedFix.title}
                          </button>
                        )
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {subTab === 'log' && (
            <div className="space-y-2 text-xs">
              {agentLogs.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-slate-500">
                  No agent actions executed yet. Approved tasks appear here with timestamps.
                </div>
              ) : (
                agentLogs.map((entry) => (
                  <div key={entry.id} className="rounded-xl border border-slate-200 bg-white p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-ink-primary">{entry.actionType}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-xs font-bold uppercase ${
                          entry.status === 'executed'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {entry.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">{entry.summary}</p>
                    <p className="font-mono text-xs text-slate-500">
                      {entry.requestedBy} · {new Date(entry.executedAt).toLocaleString()}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Chat Input Bar */}
        {subTab === 'chat' && (
          <form onSubmit={handleSubmit} className="border-t border-slate-200 bg-white p-3 flex gap-2">
            <input aria-label="Ask the Staff Assistant to run a task"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask the Staff Assistant to run a task..."
              className="studio-input flex-1 px-3 py-2 text-xs"
            />
            <button type="submit" className="studio-btn-primary px-3.5 py-2 text-xs">
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </form>
        )}
      </aside>
    </div>
  );
}
