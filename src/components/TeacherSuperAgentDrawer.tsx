import { collection, doc, limit, onSnapshot, orderBy, query, updateDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from '../firebase';
import { type ExecutedToolOutput, commandSuperAgent } from '../utils/superAgentClient';
import { FROSTED_SCENE_LIST, FrostedSceneOverlay } from './shared/FrostedSceneOverlay';
import { HouseStyleReportView } from './shared/HouseStyleReportView';

interface TeamPreset {
  id: string;
  label: string;
  prompt: string;
}

interface AdminNotificationRecord {
  id: string;
  type?: string;
  severity?: string;
  subject?: string;
  body?: string;
  read?: boolean;
  [key: string]: unknown;
}

type DrawerTab = 'console' | 'alerts' | 'teams';

export interface TeacherSuperAgentDrawerProps {
  open?: boolean;
  isOpen?: boolean;
  onClose?: () => void;
  teacherName?: string;
  isAdmin?: boolean;
}

const TEAM_PRESETS: TeamPreset[] = [
  {
    id: '01',
    label: '01 Pedagogy & RAG',
    prompt:
      'Analyse current Year 3–6 RAG check-ins, flag objectives with >25% Red, and generate a 10-minute unplugged starter.',
  },
  {
    id: '02',
    label: '02 Pupil Engagement',
    prompt:
      'Review pupil hint-step telemetry and suggest adjustments to mini-game difficulty and house-colour unit accents.',
  },
  {
    id: '03',
    label: '03 UI & Symmetry QA',
    prompt:
      'Audit responsive button heights, mobile/tablet/desktop grid alignment, RTL readiness, and light-mode WCAG contrast.',
  },
  {
    id: '04',
    label: '04 Firebase Health',
    prompt:
      'Check Firestore read/write patterns for 30-pupil concurrent lesson logins and verify server response latency.',
  },
  {
    id: '05',
    label: '05 Safeguarding Audit',
    prompt:
      'Verify App Check enforcement, pupil PII minimisation, and role-based Firestore security rules.',
  },
  {
    id: '06',
    label: '06 SIMS 7 CSV Export',
    prompt:
      'Generate a SIMS 7-compatible CSV export of RAG, Mastery (M/WD/P/C/D), and Effort (1–5) grades for my active class.',
  },
  {
    id: '07',
    label: '07 Error Watchdog',
    prompt:
      'Inspect all open runtime errors in /system_errors, summarise root causes, and list staged code patches.',
  },
  {
    id: '08',
    label: '08 CPD & Roadmap',
    prompt:
      'Draft a 1-page A4 staff quick-start guide for our latest My Computing unit and propose next term’s roadmap.',
  },
];

export function TeacherSuperAgentDrawer({
  open = false,
  isOpen = false,
  onClose,
  teacherName = '',
  isAdmin = true,
}: TeacherSuperAgentDrawerProps) {
  const visible = Boolean(open || isOpen);
  const [activeTab, setActiveTab] = useState<DrawerTab>('console');
  const [commandInput, setCommandInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [previewScene, setPreviewScene] = useState(false);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [agentReply, setAgentReply] = useState('');
  const [toolOutputs, setToolOutputs] = useState<ExecutedToolOutput[]>([]);
  const [notifications, setNotifications] = useState<AdminNotificationRecord[]>([]);
  const [alertsError, setAlertsError] = useState('');

  useEffect(() => {
    if (!visible) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onClose]);

  useEffect(() => {
    if (!visible || !isAdmin) {
      setNotifications([]);
      setAlertsError('');
      return undefined;
    }
    const q = query(
      collection(db, 'admin_notifications'),
      orderBy('createdAt', 'desc'),
      limit(15)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setNotifications(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }))
        );
        setAlertsError('');
      },
      () => {
        setNotifications([]);
        setAlertsError('Watchdog alerts require an active verified admin session.');
      }
    );
    return () => unsub();
  }, [visible, isAdmin]);

  if (!visible) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleRunCommand = async (textToRun?: string) => {
    const prompt = (textToRun || commandInput).trim();
    if (!prompt) return;
    setLoading(true);
    setAgentReply('');
    setToolOutputs([]);
    try {
      const res = await commandSuperAgent(prompt);
      setAgentReply(res.reply || res.summary || 'Completed.');
      setToolOutputs(res.executedTools || res.outputs || []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unexpected error';
      setAgentReply(`Agent execution error: ${message}`);
    } finally {
      setLoading(false);
    }
  };

  const markNotificationRead = async (id: string) => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'admin_notifications', id), { read: true });
    } catch {
      setAlertsError('Could not update alert status. Please check your admin session.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Teacher Super Agent Control Centre"
    >
      <aside className="flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
        <header className="flex items-center justify-between gap-3 border-b border-blue-800/40 bg-blue-900 px-5 py-4 text-white">
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-tight">My Computing Super Agent</h2>
            <p className="truncate text-xs text-blue-100">
              {teacherName ? `${teacherName} · ` : ''}8-Team Operations, Diagnostics &amp; SIMS Control
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] shrink-0 rounded-lg border border-blue-700 bg-blue-800 px-4 text-sm font-semibold text-white transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Close
          </button>
        </header>

        <nav
          aria-label="Super Agent sections"
          className="grid grid-cols-3 gap-2 border-b border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/80"
        >
          {(
            [
              { id: 'console', label: 'Command Console' },
              { id: 'alerts', label: `Watchdog Alerts (${unreadCount})` },
              { id: 'teams', label: '8-Team Launcher' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] rounded-lg px-3 text-xs sm:text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                activeTab === tab.id
                  ? 'bg-blue-800 text-white shadow-xs dark:bg-blue-600'
                  : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {activeTab === 'console' && (
            <>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="super-agent-prompt"
                    className="block text-sm font-bold text-slate-800 dark:text-slate-100"
                  >
                    Instruct Your Platform Agent
                  </label>
                  <button
                    type="button"
                    aria-pressed={previewScene}
                    onClick={() => {
                      if (previewScene) {
                        setSceneIndex((i) => (i + 1) % FROSTED_SCENE_LIST.length);
                      } else {
                        setPreviewScene(true);
                      }
                    }}
                    className="min-h-[44px] rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-900 transition hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200"
                  >
                    {previewScene
                      ? `Next: ${FROSTED_SCENE_LIST[(sceneIndex + 1) % FROSTED_SCENE_LIST.length].label}`
                      : 'Preview Animation'}
                  </button>
                </div>
                <div className="relative overflow-hidden rounded-2xl">
                  <textarea
                    id="super-agent-prompt"
                    rows={4}
                    value={commandInput}
                    onChange={(e) => setCommandInput(e.target.value)}
                    placeholder="e.g. Show Year 4 RAG stats, preview unlocking Unit 3 for 4 Gold, or export SIMS 7 CSV..."
                    className="block min-h-[124px] w-full rounded-2xl border border-slate-300 bg-white p-3.5 text-sm text-slate-900 placeholder:text-slate-500 focus:border-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30 dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400"
                  />
                  <FrostedSceneOverlay
                    active={loading || previewScene}
                    scene={FROSTED_SCENE_LIST[sceneIndex].id}
                    label="Running your agent command..."
                    onDismiss={previewScene && !loading ? () => setPreviewScene(false) : undefined}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleRunCommand()}
                    className="min-h-[44px] rounded-lg bg-blue-800 px-4 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    {loading ? 'Running Agent...' : 'Execute Command'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCommandInput('');
                      setAgentReply('');
                      setToolOutputs([]);
                    }}
                    className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  >
                    Clear Output
                  </button>
                </div>
              </div>

              {agentReply && (
                <section className="space-y-3">
                  <HouseStyleReportView
                    content={agentReply}
                    prompt={commandInput}
                    teacherName={teacherName}
                  />
                  {toolOutputs.map((t, idx) => (
                    <details
                      key={idx}
                      className="rounded-xl border border-slate-300 bg-white p-3 dark:border-slate-600 dark:bg-slate-900"
                    >
                      <summary className="cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-200">
                        Executed Tool: {String(t.tool ?? `Tool ${idx + 1}`)}
                      </summary>
                      <pre className="mt-2 overflow-x-auto text-xs text-slate-800 dark:text-slate-100">
                        {JSON.stringify(t.result ?? t, null, 2)}
                      </pre>
                    </details>
                  ))}
                </section>
              )}
            </>
          )}

          {activeTab === 'alerts' && (
            <div className="space-y-3">
              {!isAdmin && (
                <p className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm font-medium text-blue-900 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200">
                  Watchdog alerts are restricted to verified School Admin accounts.
                </p>
              )}
              {alertsError && (
                <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200">
                  {alertsError}
                </p>
              )}
              {isAdmin && !alertsError && notifications.length === 0 ? (
                <p className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  No watchdog alerts or weekly diagnostics logged yet.
                </p>
              ) : (
                notifications.map((n) => (
                  <article
                    key={n.id}
                    className={`space-y-2 rounded-xl border p-4 ${
                      n.read
                        ? 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800'
                        : 'border-amber-400 bg-amber-50 dark:border-amber-600 dark:bg-amber-950/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wide text-blue-900 dark:text-blue-300">
                        {String(n.type ?? 'ALERT')} {n.severity ? `• ${String(n.severity)}` : ''}
                      </span>
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => markNotificationRead(n.id)}
                          className="min-h-[44px] rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-700"
                        >
                          Mark Reviewed
                        </button>
                      )}
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {String(n.subject ?? 'Watchdog Alert')}
                    </h4>
                    <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
                      {String(n.body ?? '')}
                    </pre>
                  </article>
                ))
              )}
            </div>
          )}

          {activeTab === 'teams' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {TEAM_PRESETS.map((team) => (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => {
                    setCommandInput(team.prompt);
                    setActiveTab('console');
                    void handleRunCommand(team.prompt);
                  }}
                  className="flex min-h-[56px] flex-col justify-center rounded-xl border border-slate-300 bg-white p-3 text-left transition hover:border-blue-700 hover:bg-blue-50 dark:border-slate-600 dark:bg-slate-800 dark:hover:border-blue-400 dark:hover:bg-slate-700"
                >
                  <span className="text-sm font-bold text-blue-900 dark:text-blue-300">
                    {team.label}
                  </span>
                  <span className="mt-0.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                    {team.prompt}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

export default TeacherSuperAgentDrawer;
