import {
  Activity,
  ArrowRight,
  BarChart3,
  CalendarClock,
  Check,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Cloud,
  CloudSun,
  CornerUpLeft,
  FileCheck,
  FileSpreadsheet,
  Lock,
  Monitor,
  Pin,
  PinOff,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  CloudSyncStatus,
  RecentMarkingContext,
  TeacherQuickToolId,
} from '../../types/afl';
import { formatClassDisplayName } from '../../utils/classHouseNames';
import {
  filterRecentHistoryForStaff,
  formatCompactUnitLabel,
  formatRelativeMarkingTime,
  formatResumePillLabel,
  getQuickToolsByHub,
  MAX_PINNED_QUICK_LINKS,
  resolveFirstAssignedClass,
  TEACHER_QUICK_TOOL_MAP,
  togglePinnedQuickLink,
  type TeacherQuickToolIconKey,
} from '../../utils/teacherQuickLinks';

export function QuickToolIcon({
  iconKey,
  className = 'h-3.5 w-3.5 shrink-0',
}: {
  iconKey: TeacherQuickToolIconKey;
  className?: string;
}) {
  switch (iconKey) {
    case 'lock':
      return <Lock className={className} aria-hidden="true" />;
    case 'activity':
      return <Activity className={className} aria-hidden="true" />;
    case 'monitor':
      return <Monitor className={className} aria-hidden="true" />;
    case 'wand':
      return <Wand2 className={className} aria-hidden="true" />;
    case 'zap':
      return <Zap className={className} aria-hidden="true" />;
    case 'clipboard-check':
      return <ClipboardCheck className={className} aria-hidden="true" />;
    case 'users':
      return <Users className={className} aria-hidden="true" />;
    case 'file-check':
      return <FileCheck className={className} aria-hidden="true" />;
    case 'cloud-sun':
      return <CloudSun className={className} aria-hidden="true" />;
    case 'calendar-clock':
      return <CalendarClock className={className} aria-hidden="true" />;
    case 'clipboard-list':
      return <ClipboardList className={className} aria-hidden="true" />;
    case 'bar-chart-3':
      return <BarChart3 className={className} aria-hidden="true" />;
    case 'file-spreadsheet':
      return <FileSpreadsheet className={className} aria-hidden="true" />;
    case 'shield-check':
      return <ShieldCheck className={className} aria-hidden="true" />;
    case 'settings':
      return <Settings className={className} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
  }
}

function getTabTargetBadgeLabel(target: RecentMarkingContext['tabTarget']): string {
  if (target === 'speed-mark') return 'SpeedMark';
  if (target === 'marking') return 'Marking Gallery';
  return 'AfL Grid';
}

interface TeacherQuickAccessBarProps {
  isAdmin: boolean;
  assignedClasses: string[];
  allRosterClassNames: string[];
  pinnedQuickLinks: TeacherQuickToolId[];
  recentMarkingHistory: RecentMarkingContext[];
  saveState: 'idle' | 'saving' | 'saved' | 'local-only';
  cloudSync: CloudSyncStatus;
  onOpenSearch: () => void;
  onResumeMarking: (ctx: RecentMarkingContext) => void;
  onStartMarkingFirstClass: (className: string) => void;
  onRunQuickTool: (toolId: TeacherQuickToolId) => void;
  onChangePinnedQuickLinks: (nextPins: TeacherQuickToolId[]) => void;
  onResetPinnedQuickLinks: () => void;
}

export function TeacherQuickAccessBar({
  isAdmin,
  assignedClasses,
  allRosterClassNames,
  pinnedQuickLinks,
  recentMarkingHistory,
  saveState,
  cloudSync,
  onOpenSearch,
  onResumeMarking,
  onStartMarkingFirstClass,
  onRunQuickTool,
  onChangePinnedQuickLinks,
  onResetPinnedQuickLinks,
}: TeacherQuickAccessBarProps) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [customiseOpen, setCustomiseOpen] = useState(false);
  const [maxPinWarning, setMaxPinWarning] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const historyRef = useRef<HTMLDivElement | null>(null);
  const customiseRef = useRef<HTMLDivElement | null>(null);

  // Refresh relative timestamps every 60s
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Dismiss popovers on outside click or Escape
  useEffect(() => {
    if (!historyOpen && !customiseOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (historyOpen && historyRef.current && target && !historyRef.current.contains(target)) {
        setHistoryOpen(false);
      }
      if (customiseOpen && customiseRef.current && target && !customiseRef.current.contains(target)) {
        setCustomiseOpen(false);
        setMaxPinWarning(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setHistoryOpen(false);
        setCustomiseOpen(false);
        setMaxPinWarning(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [historyOpen, customiseOpen]);

  const validClassSet = useMemo(() => new Set(allRosterClassNames), [allRosterClassNames]);

  const scopedHistory = useMemo(
    () =>
      filterRecentHistoryForStaff(recentMarkingHistory, {
        isAdmin,
        assignedClasses,
        validClassNames: validClassSet.size > 0 ? validClassSet : undefined,
      }),
    [recentMarkingHistory, isAdmin, assignedClasses, validClassSet]
  );

  const latestRecent = scopedHistory[0] ?? null;

  const firstAssignedClass = useMemo(
    () =>
      resolveFirstAssignedClass({
        isAdmin,
        assignedClasses,
        allClassNames: allRosterClassNames,
      }),
    [isAdmin, assignedClasses, allRosterClassNames]
  );

  const hubGroups = useMemo(() => getQuickToolsByHub(isAdmin), [isAdmin]);

  const activePinnedTools = useMemo(
    () =>
      pinnedQuickLinks
        .map((id) => TEACHER_QUICK_TOOL_MAP[id])
        .filter((tool): tool is NonNullable<typeof tool> => Boolean(tool) && (isAdmin || !tool.adminOnly))
        .slice(0, MAX_PINNED_QUICK_LINKS),
    [pinnedQuickLinks, isAdmin]
  );

  const handleTogglePin = (toolId: TeacherQuickToolId) => {
    const result = togglePinnedQuickLink(pinnedQuickLinks, toolId, isAdmin);
    if (result.status === 'max-reached') {
      setMaxPinWarning(true);
      return;
    }
    setMaxPinWarning(false);
    if (result.status === 'pinned' || result.status === 'unpinned') {
      onChangePinnedQuickLinks(result.next);
    }
  };

  const syncStatusLabel =
    saveState === 'saving'
      ? 'Saving…'
      : saveState === 'saved' || (cloudSync.connected && Boolean(cloudSync.lastSyncedAt))
        ? 'Saved'
        : saveState === 'local-only'
          ? 'Saved locally'
          : null;

  return (
    <div
      className="border-t border-slate-200/70 dark:border-slate-800/80 bg-white dark:bg-slate-950 px-3 sm:px-6 lg:px-8 py-2"
      aria-label="Teacher Quick Access Bar"
    >
      <div className="mx-auto max-w-[1600px] flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        {/* Row 1 (Mobile) / Left Cluster (Desktop): Global Quick-Search + Live Recent Class Resume */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
          {/* Global Quick-Search Trigger (Ctrl+K / /) */}
          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex min-h-[44px] flex-1 sm:flex-none sm:min-w-[200px] md:min-w-[228px] items-center justify-between gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900 px-3 text-start text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-strand-systems hover:bg-white dark:hover:border-blue-400 hover:text-ink-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems/40"
            aria-label="Open Global Quick Search (Ctrl+K or slash)"
            title="Quick Search tools, classes, units & pupils (Ctrl+K or /)"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Search className="h-3.5 w-3.5 shrink-0 text-strand-systems dark:text-blue-300" aria-hidden="true" />
              <span className="truncate">Quick search…</span>
            </span>
            <span className="hidden sm:inline font-mono text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
              ⌘K /
            </span>
          </button>

          {/* Live "Recent Class" Quick-Resume Split Control */}
          {latestRecent ? (
            <div ref={historyRef} className="relative inline-flex items-stretch shrink-0 max-w-full">
              <div className="inline-flex min-h-[44px] max-w-full items-stretch rounded-xl border border-strand-systems/25 dark:border-blue-400/30 bg-blue-50/75 dark:bg-blue-950/55 overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setHistoryOpen(false);
                    onResumeMarking(latestRecent);
                  }}
                  title={formatRelativeMarkingTime(latestRecent.updatedAt, nowMs)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-bold text-strand-systems-deep dark:text-blue-100 hover:bg-blue-100/70 dark:hover:bg-blue-900/50 transition-colors min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-strand-systems/50"
                >
                  <CornerUpLeft className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                  <span className="truncate max-w-[190px] sm:max-w-[235px] xl:max-w-[270px]">
                    <span className="text-strand-systems dark:text-amber-300">Resume:</span>{' '}
                    {formatResumePillLabel(latestRecent)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCustomiseOpen(false);
                    setHistoryOpen((prev) => !prev);
                  }}
                  aria-haspopup="menu"
                  aria-expanded={historyOpen}
                  aria-label="Recent marked classes"
                  title="Show last 3 recently marked classes"
                  className="inline-flex items-center justify-center border-l border-strand-systems/25 dark:border-blue-400/30 px-2.5 text-strand-systems-deep dark:text-blue-200 hover:bg-blue-100/90 dark:hover:bg-blue-900/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-strand-systems/50"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-150 ${historyOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              {/* Last 3 Recently Marked Classes Dropdown */}
              {historyOpen && (
                <div
                  role="menu"
                  aria-label="Last 3 recently marked classes"
                  className="liquid-glass-card absolute left-0 top-full mt-2 z-50 w-[min(320px,calc(100vw-1.5rem))] rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-white/98 dark:bg-slate-900/98 p-2 shadow-xl"
                >
                  <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-slate-200/70 dark:border-slate-800 mb-1">
                    <span className="text-xs font-semibold text-strand-systems dark:text-blue-300">
                      Recent marking history
                    </span>
                    <span className="font-mono text-xs font-bold tabular-nums text-slate-500 dark:text-slate-400">
                      {scopedHistory.length}/3
                    </span>
                  </div>
                  <div className="space-y-1">
                    {scopedHistory.map((item, idx) => {
                      const relative = formatRelativeMarkingTime(item.updatedAt, nowMs);
                      return (
                        <button
                          key={`${item.className}::${item.unitId}`}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setHistoryOpen(false);
                            onResumeMarking(item);
                          }}
                          className={`flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems/40 ${
                            idx === 0
                              ? 'bg-blue-50/90 dark:bg-blue-950/60 border border-strand-systems/30 dark:border-blue-400/30'
                              : 'hover:bg-slate-100/90 dark:hover:bg-slate-800/90 border border-transparent'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-extrabold text-ink-primary truncate">
                                {formatClassDisplayName(item.className)}
                              </span>
                              <span className="rounded-md bg-amber-100 dark:bg-amber-900/50 border border-amber-300/80 dark:border-amber-700/80 px-1.5 py-0.5 text-xs font-extrabold text-amber-900 dark:text-amber-200 whitespace-nowrap">
                                {getTabTargetBadgeLabel(item.tabTarget)}
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate mt-0.5">
                              {formatCompactUnitLabel(item.unitTitle)}
                            </p>
                          </div>
                          <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {relative.replace(/^Last marked\s+/i, '')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : firstAssignedClass ? (
            <button
              type="button"
              onClick={() => onStartMarkingFirstClass(firstAssignedClass)}
              title={`Start marking ${formatClassDisplayName(firstAssignedClass)}`}
              className="liquid-glass inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border border-strand-systems/30 dark:border-blue-400/35 bg-blue-50/75 dark:bg-blue-950/50 px-3 text-xs font-extrabold text-strand-systems-deep dark:text-blue-100 hover:border-amber-500/70 hover:bg-blue-100/80 dark:hover:bg-blue-900/60 transition-colors whitespace-nowrap shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems/40"
            >
              <span>Start Marking</span>
              <span className="hidden sm:inline font-semibold text-slate-600 dark:text-blue-200">
                · {formatClassDisplayName(firstAssignedClass)}
              </span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {/* Row 2 (Mobile Symmetric Grid) / Right Cluster (Desktop): Up to 3 Pinned Quick Links + Customise Popover */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap lg:flex-nowrap items-center gap-1.5 sm:gap-2 min-w-0">
          {activePinnedTools.map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => onRunQuickTool(tool.id)}
              title={`${tool.label} — ${tool.description}`}
              className="liquid-glass inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center sm:justify-start gap-1.5 rounded-xl border border-slate-300/80 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 px-3 text-xs font-extrabold text-ink-primary hover:border-amber-500/80 dark:hover:border-amber-400/70 hover:bg-blue-50/60 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems/40"
            >
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-blue-50 dark:bg-blue-950/70 border border-strand-systems/20 dark:border-blue-400/30 text-strand-systems dark:text-blue-300">
                <QuickToolIcon iconKey={tool.icon} className="h-3 w-3 shrink-0" />
              </span>
              <span className="truncate">{tool.shortLabel}</span>
            </button>
          ))}

          {/* Customise (3/3) Popover Trigger + Subtle Saved Status */}
          <div
            ref={customiseRef}
            className={`relative flex items-center gap-1.5 ${
              activePinnedTools.length % 2 === 0 ? 'col-span-2 sm:col-span-1' : 'col-span-1'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                setHistoryOpen(false);
                setCustomiseOpen((prev) => !prev);
                setMaxPinWarning(false);
              }}
              aria-haspopup="dialog"
              aria-expanded={customiseOpen}
              aria-label={`Customise Pinned Quick Links (${activePinnedTools.length} of ${MAX_PINNED_QUICK_LINKS})`}
              className={`inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold whitespace-nowrap transition-colors shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems/40 ${
                customiseOpen
                  ? 'border-strand-systems bg-strand-systems text-white'
                  : 'border-amber-400/70 dark:border-amber-500/50 bg-amber-50/90 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200 hover:border-amber-500 hover:bg-amber-100/90 dark:hover:bg-amber-900/50'
              }`}
            >
              <Pin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Customise</span>
              <span className="font-mono tabular-nums text-xs opacity-90">
                ({activePinnedTools.length}/{MAX_PINNED_QUICK_LINKS})
              </span>
            </button>

            {syncStatusLabel && (
              <span
                className="hidden xl:inline-flex items-center gap-1 rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/80 px-2 py-1 text-xs font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap"
                title={
                  cloudSync.connected
                    ? 'Pinned Quick Links & Recent Class synced to your staff account'
                    : 'Saved locally on this browser'
                }
              >
                {saveState === 'saving' ? (
                  <Cloud className="h-3 w-3 text-strand-systems dark:text-blue-300 animate-pulse" aria-hidden="true" />
                ) : (
                  <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                )}
                <span>{syncStatusLabel}</span>
              </span>
            )}

            {/* Liquid Glass Customise Pinned Quick Links Popover */}
            {customiseOpen && (
              <div
                role="dialog"
                aria-label="Customise Pinned Quick Links"
                className="liquid-glass-card absolute right-0 top-full mt-2 z-50 w-[min(390px,calc(100vw-1.5rem))] max-h-[75vh] overflow-y-auto rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-white/98 dark:bg-slate-900/98 p-3.5 shadow-2xl"
              >
                <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-200/80 dark:border-slate-800">
                  <div>
                    <h2 className="text-sm font-extrabold tracking-tight text-ink-primary">
                      Pinned Quick Links
                    </h2>
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-0.5">
                      Choose up to <span className="font-mono font-bold tabular-nums">3</span> daily tools for your top bar.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomiseOpen(false);
                      setMaxPinWarning(false);
                    }}
                    aria-label="Close Customise Quick Links"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems/40"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Max 3 Pins Notice */}
                {(maxPinWarning || activePinnedTools.length >= MAX_PINNED_QUICK_LINKS) && (
                  <div
                    role="status"
                    className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-amber-300/90 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/50 px-3 py-2 text-xs font-bold text-amber-950 dark:text-amber-200"
                  >
                    <span>
                      {maxPinWarning
                        ? 'Max 3 pins — unpin one first'
                        : '3 of 3 pins active — unpin any tool to swap'}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      {activePinnedTools.length}/{MAX_PINNED_QUICK_LINKS}
                    </span>
                  </div>
                )}

                {/* Role-Filtered Tool Hubs */}
                <div className="mt-3 space-y-3">
                  {hubGroups.map(({ hub, tools }) => (
                    <div key={hub}>
                      <h3 className="px-1 text-xs font-semibold text-strand-systems dark:text-blue-300 mb-1.5">
                        {hub}
                      </h3>
                      <div className="space-y-1">
                        {tools.map((tool) => {
                          const isPinned = pinnedQuickLinks.includes(tool.id);
                          const isFullAndUnpinned =
                            !isPinned && activePinnedTools.length >= MAX_PINNED_QUICK_LINKS;
                          return (
                            <button
                              key={tool.id}
                              type="button"
                              aria-pressed={isPinned}
                              onClick={() => handleTogglePin(tool.id)}
                              className={`flex w-full min-h-[44px] items-center justify-between gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems/40 ${
                                isPinned
                                  ? 'border-strand-systems/45 dark:border-blue-400/50 bg-blue-50/90 dark:bg-blue-950/60'
                                  : isFullAndUnpinned
                                    ? 'border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 opacity-75 hover:opacity-100'
                                    : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-strand-systems/40 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                                    isPinned
                                      ? 'border-strand-systems/30 bg-strand-systems text-white'
                                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-strand-systems dark:text-blue-300'
                                  }`}
                                >
                                  <QuickToolIcon iconKey={tool.icon} className="h-4 w-4 shrink-0" />
                                </span>
                                <div className="min-w-0">
                                  <p className="text-xs font-extrabold text-ink-primary truncate">
                                    {tool.label}
                                  </p>
                                  <p className="text-xs font-medium text-slate-600 dark:text-slate-400 truncate">
                                    {tool.description}
                                  </p>
                                </div>
                              </div>
                              <span
                                className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-extrabold ${
                                  isPinned
                                    ? 'bg-amber-400/25 dark:bg-amber-400/20 text-amber-950 dark:text-amber-200 border border-amber-500/40'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {isPinned ? (
                                  <>
                                    <PinOff className="h-3 w-3" aria-hidden="true" />
                                    <span>Pinned</span>
                                  </>
                                ) : (
                                  <>
                                    <Pin className="h-3 w-3" aria-hidden="true" />
                                    <span>Pin</span>
                                  </>
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Footer: Reset to Default */}
                <div className="mt-3.5 pt-2.5 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMaxPinWarning(false);
                      onResetPinnedQuickLinks();
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300/80 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-extrabold text-slate-700 dark:text-slate-200 hover:border-strand-systems hover:text-strand-systems dark:hover:text-blue-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems/40"
                  >
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Reset to Default</span>
                  </button>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {isAdmin ? 'Admin defaults' : 'Teacher defaults'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
