import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Eraser,
  FileSpreadsheet,
  LayoutGrid,
  Play,
  ShieldAlert,
  Sparkles,
  Terminal,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import superAgentConfig from '../config/superAgentTools.json';
import { auth, db } from '../firebase';
import { commandSuperAgent } from '../utils/superAgentClient';

const TEAM_PRESETS = [
  {
    id: 'pedagogy-rag',
    label: 'Pedagogy / RAG',
    subtitle: '3-tier differentiation & >25% Red flags',
    icon: BookOpen,
    prompt:
      'Run getClassStatistics for the active class, flag every objective with more than 25% Red, and recommend Support, Core, and Stretch tasks.',
  },
  {
    id: 'pupil-engagement',
    label: 'Pupil Engagement',
    subtitle: '3-step hint usage & house-colour pacing',
    icon: Sparkles,
    prompt:
      'Review KS2 pupil engagement across Computing lessons and suggest 3-step progressive hint prompts aligned to house-colour themes without giving full answers.',
  },
  {
    id: 'ui-symmetry-qa',
    label: 'UI Symmetry QA',
    subtitle: 'WCAG contrast, RTL & A4 print checks',
    icon: LayoutGrid,
    prompt:
      'Audit button symmetry (min-height 44px), WCAG 4.5:1 contrast, Arabic RTL layout mirroring, and A4 print layout readiness across Teacher and Pupil views.',
  },
  {
    id: 'firebase-health',
    label: 'Firebase Health',
    subtitle: '30+ concurrent logins & offline resilience',
    icon: Database,
    prompt:
      'Inspect Firestore query efficiency, document bounds, and offline cache resilience for 30+ simultaneous KS2 pupil logins.',
  },
  {
    id: 'safeguarding-audit',
    label: 'Safeguarding Audit',
    subtitle: 'Role-scoped rules & zero raw chat logs',
    icon: ShieldAlert,
    prompt:
      'Verify role-scoped Firestore security rules, zero ad trackers, zero client-side pupil PII leaks, and confirm raw pupil chat text is never logged.',
  },
  {
    id: 'sims-csv-export',
    label: 'SIMS 7 CSV Export',
    subtitle: 'Generate BOM CSV & dry-run bulk check',
    icon: FileSpreadsheet,
    prompt:
      'Use generateSimsCsv to prepare a SIMS 7 export with columns AdmissionNumber,PupilName,Class,Unit,RAG,MasteryGrade,Effort and validate formula-injection safety.',
  },
  {
    id: 'error-watchdog',
    label: 'Error Watchdog',
    subtitle: 'Triage open system_errors & patch queue',
    icon: AlertTriangle,
    prompt:
      'Summarise open deduplicated errors from system_errors, identify root causes, and draft staged review patches for teacher approval.',
  },
  {
    id: 'staff-cpd',
    label: 'Staff CPD',
    subtitle: '1-page A4 guide & micro:bit / ClassVR links',
    icon: Users,
    prompt:
      'Draft a concise 1-page A4 British English staff CPD guide covering Scratch, Microsoft 365, Canva, BBC micro:bit, and multi-campus readiness.',
  },
];

function getSeverityStyle(severity) {
  const key = String(severity ?? 'info').toLowerCase();
  if (key === 'critical' || key === 'high' || key === 'urgent' || key === 'error') {
    return 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200';
  }
  if (key === 'medium' || key === 'warning' || key === 'warn') {
    return 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200';
  }
  return 'border-blue-300 bg-blue-50 text-blue-900 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200';
}

function isAlertUnread(alert) {
  if (alert?.status === 'reviewed' || alert?.status === 'resolved') return false;
  if (alert?.read === true) return false;
  return true;
}

function toTimestampMs(value) {
  if (!value) return 0;
  if (typeof value?.toMillis === 'function') return value.toMillis();
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export function TeacherSuperAgentDrawer({ open, onClose, isAdmin = false, teacherName = 'Teacher' }) {
  const [activeTab, setActiveTab] = useState('console');
  const [prompt, setPrompt] = useState('');
  const [running, setRunning] = useState(false);
  const [consoleResult, setConsoleResult] = useState(null);
  const [commandHistory, setCommandHistory] = useState([]);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [alertsState, setAlertsState] = useState('idle');
  const [markingId, setMarkingId] = useState(null);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsubscribeAuth;
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !authReady) return undefined;
    if (!firebaseUser || !isAdmin) {
      setAlerts([]);
      setAlertsState(isAdmin ? 'auth-required' : 'admin-only');
      return undefined;
    }

    setAlertsState('loading');
    const alertsQuery = query(collection(db, 'admin_notifications'), limit(15));
    const unsubscribe = onSnapshot(
      alertsQuery,
      (snapshot) => {
        const items = snapshot.docs
          .map((snap) => ({
            id: snap.id,
            ...snap.data(),
          }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setAlerts(items);
        setAlertsState('ready');
      },
      () => {
        setAlertsState('unavailable');
      }
    );

    return () => unsubscribe();
  }, [open, authReady, firebaseUser, isAdmin]);

  const unreadCount = useMemo(
    () => alerts.filter((alert) => isAlertUnread(alert)).length,
    [alerts]
  );

  if (!open) return null;

  const executeCommand = async (rawCommand) => {
    const text = String(rawCommand ?? prompt).trim();
    if (!text || running) return;
    setPrompt(text);
    setRunning(true);
    try {
      const result = await commandSuperAgent(text);
      setConsoleResult(result);
      setCommandHistory((prev) => [
        {
          id: `cmd_${Date.now()}`,
          command: text,
          status: result.status,
          summary: result.summary,
          at: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
        },
        ...prev.slice(0, 5),
      ]);
    } finally {
      setRunning(false);
    }
  };

  const handleClear = () => {
    setPrompt('');
    setConsoleResult(null);
  };

  const handleLaunchPreset = (preset) => {
    setActiveTab('console');
    setPrompt(preset.prompt);
    void executeCommand(preset.prompt);
  };

  const handleMarkReviewed = async (alertId) => {
    if (!firebaseUser || !isAdmin) return;
    setMarkingId(alertId);
    try {
      await updateDoc(doc(db, 'admin_notifications', alertId), {
        status: 'reviewed',
        read: true,
        reviewedAt: serverTimestamp(),
        reviewedBy: String(teacherName || firebaseUser.email || 'Admin').slice(0, 120),
      });
    } catch {
      // Keep UI responsive without throwing unhandled exceptions when rules/network block updates.
    } finally {
      setMarkingId(null);
    }
  };

  const tabs = [
    { id: 'console', label: 'Command Console', icon: Terminal },
    { id: 'alerts', label: 'Watchdog Alerts', icon: AlertTriangle, badge: unreadCount },
    { id: 'teams', label: '8-Team Launcher', icon: LayoutGrid },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs no-print"
      role="dialog"
      aria-modal="true"
      aria-label="My Computing Super Agent"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-strand-systems text-white shadow-xs">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-base font-black text-slate-900 dark:text-white truncate">
                  {superAgentConfig.agent.name}
                </h2>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                  KS2 Years 3–6 · RAG + M/WD/P/C/D + Effort 1–5
                </p>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Super Agent drawer"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 3 Symmetric Tabs (min-h-[44px]) */}
        <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 px-3 py-2.5 sm:px-5">
          <div
            role="tablist"
            aria-label="Super Agent sections"
            className="grid grid-cols-3 gap-2"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-extrabold transition-colors ${
                    isSelected
                      ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-strand-systems'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                  {tab.badge > 0 && (
                    <span
                      className={`inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full px-1 font-mono text-xs font-extrabold ${
                        isSelected
                          ? 'bg-white text-strand-systems-deep'
                          : 'bg-red-600 text-white'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5 space-y-4">
          {activeTab === 'console' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="super-agent-command-input"
                  className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200"
                >
                  Super Agent Command Prompt
                </label>
                <textarea
                  id="super-agent-command-input"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  rows={4}
                  maxLength={1500}
                  placeholder="Example: Run getClassStatistics for 5A, preview a dry-run Effort update, or generate a SIMS 7 CSV export…"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-strand-systems focus:outline-none focus:ring-2 focus:ring-strand-systems/25"
                />
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <span>
                    Tools: {superAgentConfig.tools.map((t) => t.name).join(' · ')}
                  </span>
                  <span className="font-mono tabular-nums">{prompt.length}/1500</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={running || !prompt.trim()}
                  onClick={() => void executeCommand(prompt)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-strand-systems-deep bg-strand-systems px-4 py-2 text-sm font-extrabold text-white shadow-xs transition-colors hover:bg-strand-systems-deep disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <Play className="h-4 w-4 shrink-0" />
                  <span>{running ? 'Executing…' : 'Execute'}</span>
                </button>
                <button
                  type="button"
                  disabled={running && !prompt}
                  onClick={handleClear}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-extrabold text-slate-800 dark:text-slate-100 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Eraser className="h-4 w-4 shrink-0" />
                  <span>Clear</span>
                </button>
              </div>

              {consoleResult && (
                <section className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                      Tool Output
                    </span>
                    <span
                      className={`rounded-md border px-2 py-0.5 font-mono text-xs font-bold ${
                        consoleResult.status === 'live'
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                          : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200'
                      }`}
                    >
                      {consoleResult.status === 'live' ? 'Live Cloud Result' : 'Safe Fallback Mode'}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                    {consoleResult.summary}
                  </p>
                  {Array.isArray(consoleResult.outputs) && consoleResult.outputs.length > 0 && (
                    <div className="space-y-2">
                      {consoleResult.outputs.map((out, idx) => (
                        <div
                          key={`${out?.tool ?? 'tool'}_${idx}`}
                          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 space-y-1.5"
                        >
                          <p className="font-mono text-xs font-extrabold text-strand-systems-deep dark:text-blue-300">
                            {out?.tool ?? `Output ${idx + 1}`}
                          </p>
                          <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-lg bg-slate-900 p-2.5 font-mono text-xs text-slate-100">
                            {JSON.stringify(out, null, 2)}
                          </pre>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {commandHistory.length > 0 && (
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Recent Session Commands
                    </h3>
                    <button
                      type="button"
                      onClick={() => setCommandHistory([])}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Clear History</span>
                    </button>
                  </div>
                  <div className="space-y-2">
                    {commandHistory.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setPrompt(item.command)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-left transition-colors hover:border-strand-systems"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
                          <span>{item.status}</span>
                          <span>{item.at}</span>
                        </div>
                        <p className="mt-1 text-xs font-bold text-slate-800 dark:text-slate-100 line-clamp-2">
                          {item.command}
                        </p>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {activeTab === 'alerts' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Live feed: <span className="font-mono">admin_notifications</span> (latest 15)
                </div>
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-200 dark:bg-slate-800 px-2 py-0.5 font-mono text-xs font-extrabold text-slate-900 dark:text-slate-100">
                  {unreadCount} unread
                </span>
              </div>

              {alertsState === 'admin-only' && (
                <div className="rounded-2xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 p-4 text-sm text-blue-950 dark:text-blue-200">
                  Watchdog Alerts are scoped to platform administrators to protect operational logs.
                </div>
              )}

              {alertsState === 'auth-required' && (
                <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 text-sm text-amber-950 dark:text-amber-200">
                  Sign in with your verified Google administrator account to stream live Watchdog Alerts.
                </div>
              )}

              {alertsState === 'loading' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 text-sm font-semibold text-slate-600 dark:text-slate-300">
                  Loading live Watchdog Alerts…
                </div>
              )}

              {alertsState === 'unavailable' && (
                <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 text-sm text-amber-950 dark:text-amber-200">
                  Unable to stream <span className="font-mono">admin_notifications</span> right now. Verify Firestore rules are deployed and your connection is online.
                </div>
              )}

              {alertsState === 'ready' && alerts.length === 0 && (
                <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-5 text-center space-y-1.5">
                  <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-700 dark:text-emerald-300" />
                  <p className="text-sm font-extrabold text-emerald-950 dark:text-emerald-100">
                    All Clear — Zero Watchdog Alerts
                  </p>
                  <p className="text-xs text-emerald-900 dark:text-emerald-200">
                    Deduplicated runtime errors and staged patches will appear here automatically.
                  </p>
                </div>
              )}

              {alerts.map((alert) => {
                const unread = isAlertUnread(alert);
                const severity = alert.severity || 'info';
                const patchText = alert.codePatch || alert.patch || alert.suggestedPatch || '';
                const rootCause = alert.rootCause || alert.diagnosis || alert.message || alert.summary || '';
                return (
                  <article
                    key={alert.id}
                    className={`rounded-2xl border p-4 space-y-3 ${
                      unread
                        ? 'border-strand-systems/40 bg-white dark:bg-slate-900 shadow-xs'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50 opacity-85'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-md border px-2 py-0.5 font-mono text-xs font-extrabold uppercase ${getSeverityStyle(severity)}`}
                        >
                          {severity}
                        </span>
                        {unread && (
                          <span className="rounded-md bg-strand-systems px-2 py-0.5 text-xs font-bold text-white">
                            Unread
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {alert.status || (unread ? 'open' : 'reviewed')}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {alert.title || 'Watchdog Diagnostic Alert'}
                      </h3>
                      {rootCause && (
                        <p className="text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                          {rootCause}
                        </p>
                      )}
                    </div>

                    {patchText && (
                      <div className="space-y-1">
                        <p className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                          Root-Cause / Staged Code Patch
                        </p>
                        <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-emerald-200">
                          {String(patchText)}
                        </pre>
                      </div>
                    )}

                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        disabled={!unread || markingId === alert.id}
                        onClick={() => void handleMarkReviewed(alert.id)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-2 text-xs font-extrabold text-slate-900 dark:text-slate-100 transition-colors hover:border-strand-programming hover:bg-emerald-50 dark:hover:bg-emerald-950/40 disabled:cursor-not-allowed disabled:opacity-55"
                      >
                        <ClipboardCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
                        <span>
                          {!unread
                            ? 'Reviewed'
                            : markingId === alert.id
                              ? 'Saving…'
                              : 'Mark Reviewed'}
                        </span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {activeTab === 'teams' && (
            <div className="space-y-3">
              <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Launch any of the 8 specialist Computing modes straight into the Command Console with a single tap.
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {TEAM_PRESETS.map((preset) => {
                  const Icon = preset.icon;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleLaunchPreset(preset)}
                      className="flex min-h-[68px] w-full flex-col items-start justify-between gap-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 text-left shadow-xs transition-colors hover:border-strand-systems hover:bg-blue-50/50 dark:hover:bg-slate-800"
                    >
                      <div className="flex w-full items-center gap-2">
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-strand-systems-tint dark:bg-blue-950/70 text-strand-systems-deep dark:text-blue-200">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                          {preset.label}
                        </span>
                      </div>
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300 leading-snug">
                        {preset.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
