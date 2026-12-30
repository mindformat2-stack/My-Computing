import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  Focus,
  GitBranch,
  Layers,
  Link2,
  Network,
  Power,
  RotateCcw,
  Sparkles,
  Unlink2,
  X,
  ArrowUp,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  createInitialBoardState,
  disconnectAllBoard,
  getSuggestedVisualAidForStrand,
  INTERACTIVE_VISUAL_AIDS,
  isEdgeActive,
  isItemEffectivelyConnected,
  removeConnectionById,
  resetBoardConnections,
  resolveVisualAidBoard,
  resolveVisualAidForContext,
  toggleConnectionEdge,
  toggleItemDisconnected,
  toggleItemIsolated,
  type VisualAidBoardDefinition,
  type VisualAidBoardState,
  type VisualAidId,
  type VisualAidItem,
} from '../../data/interactiveVisualAidsCatalog';
import type { Lesson, Unit, YearGroup } from '../../types/afl';
import { SpeechButton } from './SpeechButton';

export {
  INTERACTIVE_VISUAL_AIDS,
  getSuggestedVisualAidForStrand,
  type VisualAidId,
  type VisualAidBoardDefinition,
};

// Keep icon imports referenced for potential toolbar extensions
export const VISUAL_AID_ICONS = { Cpu, Network, Layers, GitBranch };

const YEAR_GROUPS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];

/**
 * Guarantees WCAG 2.1 AA (>= 4.5:1) contrast for small badge pills across all 4 strand accents:
 * - Marigold (#D98A16 / amber) receives #111827 dark ink
 * - Vermilion (#E04E32) deepens to #B2361F for white text
 * - Emerald (#0F8B6D) deepens to #0B6650 for white text
 */
function getAccessibleBadgeColors(accentHex: string): { backgroundColor: string; color: string } {
  const norm = accentHex.trim().toUpperCase();
  if (norm === '#D98A16' || norm === '#F59E0B' || norm === '#EAB308' || norm === '#D97706') {
    return { backgroundColor: '#D98A16', color: '#111827' };
  }
  if (norm === '#E04E32' || norm === '#EA580C' || norm === '#DC2626') {
    return { backgroundColor: '#B2361F', color: '#FFFFFF' };
  }
  if (norm === '#0F8B6D' || norm === '#10B981' || norm === '#059669') {
    return { backgroundColor: '#0B6650', color: '#FFFFFF' };
  }
  return { backgroundColor: accentHex, color: '#FFFFFF' };
}

interface InteractiveVisualAidsDeckProps {
  initialAidId?: VisualAidId;
  unit?: Unit;
  lesson?: Lesson;
  /** When set (pupil portal), restricts visual aids and unit switcher strictly to the pupil's own year group. */
  restrictYearGroup?: YearGroup;
  compact?: boolean;
  teacherMode?: boolean;
  onSelectAidId?: (id: VisualAidId) => void;
}

function RealPhotoCardMedia({
  item,
  failed,
  onError,
  heightClass,
}: {
  item: VisualAidItem;
  failed: boolean;
  onError: () => void;
  heightClass: string;
}) {
  return (
    <div className={`relative w-full overflow-hidden bg-slate-900 ${heightClass}`}>
      <img
        src={failed ? item.fallbackImageSrc : item.imageSrc}
        alt={item.name}
        loading="lazy"
        decoding="async"
        onError={onError}
        className="h-full w-full object-cover"
      />
    </div>
  );
}

export function InteractiveVisualAidsDeck({
  initialAidId = 'y3-u1',
  unit,
  lesson,
  restrictYearGroup,
  compact = false,
  teacherMode = false,
  onSelectAidId,
}: InteractiveVisualAidsDeckProps) {
  const lockedYearGroup: YearGroup | undefined = !teacherMode ? restrictYearGroup : undefined;

  const contextInfo = useMemo(() => {
    const safeUnit =
      lockedYearGroup && unit && unit.yearGroup !== lockedYearGroup ? undefined : unit;
    const safeLesson =
      lockedYearGroup && unit && unit.yearGroup !== lockedYearGroup ? undefined : lesson;

    let safeInitialAidId: VisualAidId = initialAidId;
    if (lockedYearGroup && !safeUnit) {
      const candidateBoard = resolveVisualAidBoard(initialAidId);
      if (candidateBoard.yearGroup !== lockedYearGroup) {
        const sameUnitNumber = INTERACTIVE_VISUAL_AIDS.find(
          (b) => b.yearGroup === lockedYearGroup && b.unitNumber === candidateBoard.unitNumber
        );
        const firstForYear = INTERACTIVE_VISUAL_AIDS.find((b) => b.yearGroup === lockedYearGroup);
        safeInitialAidId = (sameUnitNumber ?? firstForYear)?.id ?? initialAidId;
      }
    }

    return resolveVisualAidForContext({
      unit: safeUnit,
      lesson: safeLesson,
      initialAidId: safeInitialAidId,
    });
  }, [unit, lesson, initialAidId, lockedYearGroup]);

  const [selectedAidId, setSelectedAidId] = useState<VisualAidId>(contextInfo.board.id);
  const [browseYear, setBrowseYear] = useState<YearGroup>(
    lockedYearGroup ?? contextInfo.board.yearGroup
  );
  const [showUnitSwitcher, setShowUnitSwitcher] = useState<boolean>(!lesson);

  const boardGridRef = useRef<HTMLDivElement | null>(null);
  const detailPanelRef = useRef<HTMLDivElement | null>(null);
  const scrollRafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
    };
  }, []);

  const scrollToDetailPanel = () => {
    if (typeof window === 'undefined') return;
    if (scrollRafRef.current !== null) {
      window.cancelAnimationFrame(scrollRafRef.current);
    }
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const el = detailPanelRef.current;
      if (!el || typeof el.scrollIntoView !== 'function') return;
      const isNarrow = window.innerWidth < 640;
      el.scrollIntoView({
        behavior: 'smooth',
        block: isNarrow ? 'start' : 'nearest',
      });
    });
  };

  const activeBoard = useMemo(
    () => resolveVisualAidBoard(selectedAidId),
    [selectedAidId]
  );

  const [boardState, setBoardState] = useState<VisualAidBoardState>(() =>
    createInitialBoardState(contextInfo.board, contextInfo.lessonFocusItemId)
  );
  const [connectMode, setConnectMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [failedPhotos, setFailedPhotos] = useState<Record<string, boolean>>({});

  // Sync automatically whenever the caller changes unit / lesson / initialAidId / lockedYearGroup
  useEffect(() => {
    const nextBoard = contextInfo.board;
    setSelectedAidId(nextBoard.id);
    setBrowseYear(lockedYearGroup ?? nextBoard.yearGroup);
    setBoardState(createInitialBoardState(nextBoard, contextInfo.lessonFocusItemId));
    setConnectMode(false);
    setConnectSourceId(null);
    setStatusToast(null);
    setFailedPhotos({});
  }, [contextInfo.board.id, contextInfo.lessonFocusItemId, lesson?.id, lockedYearGroup]);

  useEffect(() => {
    if (!statusToast) return;
    const t = window.setTimeout(() => setStatusToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [statusToast]);

  const yearUnits = useMemo(
    () => INTERACTIVE_VISUAL_AIDS.filter((b) => b.yearGroup === browseYear),
    [browseYear]
  );

  const selectedItem =
    activeBoard.items.find((i) => i.id === boardState.selectedItemId) ??
    activeBoard.items[0];

  const isSelectedDisconnected = selectedItem
    ? boardState.disconnectedItemIds.includes(selectedItem.id)
    : false;
  const isSelectedIsolated = selectedItem
    ? boardState.isolatedItemId === selectedItem.id
    : false;
  const isSelectedConnected = selectedItem
    ? isItemEffectivelyConnected(boardState, selectedItem.id)
    : false;

  const isMatchedContextBoard = activeBoard.id === contextInfo.board.id;

  const handleSelectBoard = (nextId: VisualAidId) => {
    const nextBoard = resolveVisualAidBoard(nextId);
    setSelectedAidId(nextBoard.id);
    setBrowseYear(nextBoard.yearGroup);
    const focusId =
      nextBoard.id === contextInfo.board.id
        ? contextInfo.lessonFocusItemId
        : nextBoard.items[0]?.id;
    setBoardState(createInitialBoardState(nextBoard, focusId));
    setConnectMode(false);
    setConnectSourceId(null);
    setFailedPhotos({});
    setStatusToast(`Loaded ${nextBoard.shortLabel}`);
    onSelectAidId?.(nextBoard.id);
  };

  const handleItemActivate = (clicked: VisualAidItem) => {
    if (connectMode) {
      if (!connectSourceId) {
        setConnectSourceId(clicked.id);
        setBoardState((prev) => ({ ...prev, selectedItemId: clicked.id }));
        setStatusToast(`Select a second item to connect or disconnect with ${clicked.name}.`);
        return;
      }
      if (connectSourceId === clicked.id) {
        setConnectSourceId(null);
        setStatusToast('Connection selection cleared.');
        return;
      }
      const sourceItem = activeBoard.items.find((i) => i.id === connectSourceId);
      const alreadyLinked = boardState.connections.some(
        (c) =>
          (c.fromId === connectSourceId && c.toId === clicked.id) ||
          (c.fromId === clicked.id && c.toId === connectSourceId)
      );
      setBoardState((prev) => toggleConnectionEdge(prev, connectSourceId, clicked.id));
      setStatusToast(
        alreadyLinked
          ? `Disconnected ${sourceItem?.name ?? 'item'} ↔ ${clicked.name}`
          : `Connected ${sourceItem?.name ?? 'item'} ↔ ${clicked.name}`
      );
      setConnectSourceId(null);
      return;
    }

    setBoardState((prev) => ({ ...prev, selectedItemId: clicked.id }));
    scrollToDetailPanel();
  };

  const handleToggleIsolate = (itemId: string) => {
    const target = activeBoard.items.find((i) => i.id === itemId);
    const entering = boardState.isolatedItemId !== itemId;
    setConnectMode(false);
    setConnectSourceId(null);
    setBoardState((prev) => toggleItemIsolated(prev, itemId));
    setStatusToast(
      entering
        ? `Isolated ${target?.name ?? 'item'} — all other items paused for focused study.`
        : 'Exited isolation — full system restored.'
    );
  };

  const handleToggleDisconnect = (itemId: string) => {
    const target = activeBoard.items.find((i) => i.id === itemId);
    const turningOff = !boardState.disconnectedItemIds.includes(itemId);
    setBoardState((prev) => toggleItemDisconnected(prev, itemId));
    setStatusToast(
      turningOff
        ? `Disconnected ${target?.name ?? 'item'} — observe what stops working.`
        : `Reconnected ${target?.name ?? 'item'} to the system.`
    );
  };

  const handleDisconnectAll = () => {
    setConnectMode(false);
    setConnectSourceId(null);
    setBoardState((prev) => disconnectAllBoard(prev, activeBoard));
    setStatusToast('All cables disconnected — wire any 2 items live to build the system.');
  };

  const handleConnectAll = () => {
    setConnectMode(false);
    setConnectSourceId(null);
    setBoardState((prev) => resetBoardConnections(activeBoard, prev.selectedItemId));
    setStatusToast('All default connections restored.');
  };

  const connectedEdgesForSelected = useMemo(
    () =>
      selectedItem
        ? boardState.connections.filter(
            (c) => c.fromId === selectedItem.id || c.toId === selectedItem.id
          )
        : [],
    [boardState.connections, selectedItem]
  );

  const unconnectedItemsForSelected = useMemo(() => {
    if (!selectedItem) return [];
    const linkedIds = new Set(
      connectedEdgesForSelected.map((c) =>
        c.fromId === selectedItem.id ? c.toId : c.fromId
      )
    );
    return activeBoard.items.filter(
      (i) => i.id !== selectedItem.id && !linkedIds.has(i.id)
    );
  }, [activeBoard.items, connectedEdgesForSelected, selectedItem]);

  return (
    <section
      aria-label="Real-world interactive visual aid"
      className="rounded-2xl border-2 border-strand-systems/25 bg-surface p-3.5 sm:p-4 space-y-3.5 shadow-xs"
    >
      {/* Top Header + Unit Switcher Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-strand-systems text-white">
            <Eye className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-display text-sm font-extrabold text-ink-primary">
                Real-World Interactive Visual Aid
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-strand-systems-tint px-2 py-0.5 font-mono text-xs font-extrabold text-strand-systems-deep">
                <Sparkles className="h-3 w-3 shrink-0" />
                {activeBoard.strandTag}
              </span>
            </div>
            <p className="text-xs text-ink-secondary line-clamp-1">{activeBoard.title}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowUnitSwitcher((v) => !v)}
          className="studio-btn-sm min-h-[40px] rounded-xl border border-slate-300 bg-canvas px-3 text-xs font-bold text-ink-primary hover:border-strand-systems shrink-0"
        >
          <Layers className="h-3.5 w-3.5 shrink-0" />
          <span>
            {showUnitSwitcher
              ? 'Hide Units'
              : lockedYearGroup
                ? `${lockedYearGroup} Units (${yearUnits.length})`
                : 'Switch Unit (24)'}
          </span>
        </button>
      </div>

      {/* Lesson Spotlight Strip (Links All 144 Lessons to Their Exact Focus Item) */}
      {lesson && isMatchedContextBoard && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 rounded-xl border border-strand-systems/25 bg-strand-systems-tint/60 p-3 text-xs">
          <p className="text-ink-primary leading-relaxed min-w-0 flex-1">
            <span className="mr-1.5 inline-block rounded bg-strand-systems px-1.5 py-0.5 font-mono text-xs font-extrabold text-white">
              {contextInfo.lessonFocusBadge}
            </span>
            <span className="font-semibold">{contextInfo.lessonFocusNote}</span>
          </p>
          <button
            type="button"
            onClick={() => {
              setBoardState((prev) => ({
                ...prev,
                isolatedItemId: null,
                selectedItemId: contextInfo.lessonFocusItemId,
              }));
              scrollToDetailPanel();
            }}
            className="studio-btn-sm min-h-[40px] w-full sm:w-auto justify-center rounded-lg border border-strand-systems/40 bg-surface px-3 text-xs font-bold text-strand-systems-deep hover:bg-blue-50 shrink-0"
          >
            Jump to Focus Item
          </button>
        </div>
      )}

      {/* Year-Scoped or All-24-Units Switcher */}
      {showUnitSwitcher && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas p-2.5 space-y-2">
          {!lockedYearGroup && (
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5">
              {YEAR_GROUPS.map((yg) => (
                <button
                  key={yg}
                  type="button"
                  onClick={() => setBrowseYear(yg)}
                  className={`studio-btn-sm min-h-[38px] justify-center rounded-lg border px-2.5 text-xs font-extrabold transition-colors ${
                    browseYear === yg
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                      : 'border-slate-200 dark:border-slate-700 bg-surface text-ink-secondary hover:border-strand-systems'
                  }`}
                >
                  {yg}
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5">
            {yearUnits.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => handleSelectBoard(b.id)}
                className={`studio-btn-sm min-h-[40px] w-full justify-center rounded-lg border px-3 text-xs font-bold transition-colors ${
                  activeBoard.id === b.id
                    ? 'border-strand-systems bg-strand-systems text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-surface text-ink-primary hover:border-strand-systems'
                }`}
              >
                <span className="truncate">{b.shortLabel}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Control Toolbar (Full Teacher Controls + Interactive Explore Controls) */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas p-2">
        {teacherMode ? (
          <>
            <button
              type="button"
              onClick={() => {
                setConnectMode((prev) => {
                  const next = !prev;
                  setConnectSourceId(null);
                  setStatusToast(
                    next
                      ? 'Connect Mode ON: Click any 2 items to link or unlink them.'
                      : 'Connect Mode OFF.'
                  );
                  return next;
                });
              }}
              aria-pressed={connectMode}
              className={`studio-btn-sm rounded-lg border px-2.5 text-xs font-extrabold transition-colors ${
                connectMode
                  ? 'border-strand-systems bg-strand-systems text-white'
                  : 'border-slate-300 dark:border-slate-700 bg-surface text-ink-primary hover:border-strand-systems'
              }`}
            >
              <Link2 className="h-3.5 w-3.5 shrink-0" />
              <span>{connectMode ? 'Done Connecting' : 'Connect Items'}</span>
            </button>

            {selectedItem && (
              <>
                <button
                  type="button"
                  onClick={() => handleToggleIsolate(selectedItem.id)}
                  aria-pressed={isSelectedIsolated}
                  className={`studio-btn-sm rounded-lg border px-2.5 text-xs font-extrabold transition-colors ${
                    isSelectedIsolated
                      ? 'border-amber-600 bg-amber-500 text-white'
                      : 'border-slate-300 dark:border-slate-700 bg-surface text-ink-primary hover:border-amber-500'
                  }`}
                >
                  <Focus className="h-3.5 w-3.5 shrink-0" />
                  <span>{isSelectedIsolated ? 'Exit Isolation' : 'Isolate Item'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleDisconnect(selectedItem.id)}
                  aria-pressed={isSelectedDisconnected}
                  className={`studio-btn-sm rounded-lg border px-2.5 text-xs font-extrabold transition-colors ${
                    isSelectedDisconnected
                      ? 'border-emerald-700 bg-emerald-600 text-white'
                      : 'border-rose-300 dark:border-rose-800 bg-surface text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                  }`}
                >
                  <Power className="h-3.5 w-3.5 shrink-0" />
                  <span>{isSelectedDisconnected ? 'Reconnect Item' : 'Disconnect Item'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleDisconnectAll}
              className="studio-btn-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-surface px-2.5 text-xs font-bold text-ink-primary hover:border-rose-400"
            >
              <Unlink2 className="h-3.5 w-3.5 shrink-0" />
              <span>Disconnect All</span>
            </button>

            <button
              type="button"
              onClick={handleConnectAll}
              className="studio-btn-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-surface px-2.5 text-xs font-bold text-ink-primary hover:border-emerald-500"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span>Connect All</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setBoardState((prev) => ({ ...prev, hideLabels: !prev.hideLabels }))
              }
              aria-pressed={boardState.hideLabels}
              className={`studio-btn-sm rounded-lg border px-2.5 text-xs font-bold transition-colors sm:ml-auto ${
                boardState.hideLabels
                  ? 'border-amber-700 bg-strand-data text-slate-950'
                  : 'border-slate-300 dark:border-slate-700 bg-surface text-ink-primary hover:border-strand-data'
              }`}
            >
              {boardState.hideLabels ? (
                <Eye className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <EyeOff className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{boardState.hideLabels ? 'Show Names' : 'Hide Names'}</span>
            </button>
          </>
        ) : (
          <div className="flex w-full flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
            <span className="font-semibold text-ink-secondary leading-snug">
              Tap any real-world picture to view its details — or test disconnecting a part.
            </span>
            {selectedItem && (
              <div className="grid grid-cols-2 sm:inline-flex items-center gap-2 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleDisconnect(selectedItem.id)}
                  className={`studio-btn-sm min-h-[40px] w-full sm:w-auto justify-center rounded-lg border px-3 text-xs font-bold whitespace-nowrap ${
                    isSelectedDisconnected
                      ? 'border-emerald-700 bg-emerald-600 text-white'
                      : 'border-rose-300 bg-surface text-rose-700'
                  }`}
                >
                  <Power className="h-3.5 w-3.5 shrink-0" />
                  <span>{isSelectedDisconnected ? 'Reconnect' : 'Test Disconnect'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleConnectAll}
                  className="studio-btn-sm min-h-[40px] w-full sm:w-auto justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-surface px-3 text-xs font-bold text-ink-primary whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  <span>Reset</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Live Feedback Banner (Connect Mode / Isolation / Status Toast) */}
      {(connectMode || boardState.isolatedItemId !== null || statusToast) && (
        <div
          role="status"
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-bold ${
            connectMode
              ? 'border-strand-systems bg-strand-systems-tint text-strand-systems-deep'
              : boardState.isolatedItemId !== null
                ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200'
                : 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
          }`}
        >
          <span>
            {connectMode
              ? connectSourceId
                ? `Selected: ${activeBoard.items.find((i) => i.id === connectSourceId)?.name ?? 'Item'}. Click a second item to link or unlink.`
                : 'Connect Mode: Click any 2 items on the board to connect or disconnect them.'
              : statusToast
                ? statusToast
                : `Isolated Focus: Studying ${activeBoard.items.find((i) => i.id === boardState.isolatedItemId)?.name ?? 'item'} — all other connections paused.`}
          </span>
          {boardState.isolatedItemId !== null && (
            <button
              type="button"
              onClick={() => handleToggleIsolate(boardState.isolatedItemId!)}
              className="rounded-lg border border-amber-500 bg-surface px-2 py-0.5 text-xs font-extrabold text-amber-900 dark:text-amber-200"
            >
              Show Full System
            </button>
          )}
        </div>
      )}

      {/* ================= DESKTOP / TABLET INTERACTIVE WORKBENCH (sm+) ================= */}
      <div
        className={`hidden sm:block relative w-full overflow-hidden rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-950/5 dark:bg-slate-950 ${
          compact ? 'min-h-[340px]' : 'min-h-[410px]'
        }`}
      >
        {/* Subtle Real-World Unit Studio Backdrop */}
        <img
          src={activeBoard.backdropImage}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-15"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-canvas/85 via-canvas/70 to-canvas/85"
        />

        {/* Animated Curved Connection Cables SVG */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {boardState.connections.map((conn) => {
            const from = activeBoard.items.find((i) => i.id === conn.fromId);
            const to = activeBoard.items.find((i) => i.id === conn.toId);
            if (!from || !to) return null;
            const active = isEdgeActive(boardState, conn);
            const mx = (from.x + to.x) / 2;
            const my = (from.y + to.y) / 2;
            const curveLift = from.y === to.y ? -8 : from.x < to.x ? -5 : 5;
            const d = `M ${from.x} ${from.y} Q ${mx} ${my + curveLift} ${to.x} ${to.y}`;
            return (
              <g key={conn.id}>
                <path
                  d={d}
                  fill="none"
                  stroke={active ? from.accentColor : '#94A3B8'}
                  strokeWidth={active ? 0.9 : 0.55}
                  strokeOpacity={active ? 0.85 : 0.35}
                  strokeDasharray={active ? undefined : '1.8 1.5'}
                />
                {active && (
                  <path
                    d={d}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="0.38"
                    strokeDasharray="2.2 2.4"
                    className="arcade-fibre-flow"
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* Positioned Real-World Photo Item Cards */}
        {activeBoard.items.map((item) => {
          const isSelected = selectedItem?.id === item.id;
          const isIsolated = boardState.isolatedItemId === item.id;
          const isDisconnected = boardState.disconnectedItemIds.includes(item.id);
          const isDimmed =
            boardState.isolatedItemId !== null && boardState.isolatedItemId !== item.id;
          const isConnectSource = connectSourceId === item.id;
          const showRevealedName = !boardState.hideLabels || isSelected;
          const effectivelyConnected = isItemEffectivelyConnected(boardState, item.id);

          return (
            <div
              key={item.id}
              style={{ left: `${item.x}%`, top: `${item.y}%` }}
              className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 transition-all duration-200 ${
                compact ? 'w-[140px] md:w-[152px]' : 'w-[148px] lg:w-[172px]'
              } ${isDimmed ? 'opacity-30 scale-95 grayscale' : 'opacity-100'} ${
                isSelected ? 'z-30 scale-[1.04]' : ''
              }`}
            >
              <div
                role="button"
                tabIndex={0}
                aria-label={`${item.name} — ${isDisconnected ? 'Disconnected' : isIsolated ? 'Isolated' : effectivelyConnected ? 'Connected' : 'Unlinked'}`}
                aria-pressed={isSelected}
                onClick={() => handleItemActivate(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleItemActivate(item);
                  }
                }}
                style={{
                  borderColor: isConnectSource
                    ? '#2554D4'
                    : isSelected
                      ? item.accentColor
                      : isDisconnected
                        ? '#E11D48'
                        : undefined,
                }}
                className={`group overflow-hidden rounded-2xl border-2 bg-surface text-left shadow-md transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems ${
                  isSelected
                    ? 'shadow-lg'
                    : 'border-slate-200 dark:border-slate-700 hover:border-strand-systems'
                } ${isDisconnected ? 'grayscale opacity-75' : ''} ${
                  isConnectSource ? 'ring-4 ring-strand-systems/40' : ''
                }`}
              >
                <div className="relative">
                  <RealPhotoCardMedia
                    item={item}
                    failed={Boolean(failedPhotos[item.id])}
                    onError={() =>
                      setFailedPhotos((prev) => ({ ...prev, [item.id]: true }))
                    }
                    heightClass={compact ? 'h-[82px]' : 'h-[94px] lg:h-[104px]'}
                  />
                  {/* Badge Pill */}
                  <span
                    style={getAccessibleBadgeColors(item.accentColor)}
                    className="absolute left-1.5 top-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-md px-1 font-mono text-xs font-extrabold shadow-xs"
                  >
                    {item.badge}
                  </span>
                  {/* Connection Status Pill */}
                  <span
                    className={`absolute right-1.5 top-1.5 inline-flex h-3 w-3 rounded-full border-2 border-white shadow-xs ${
                      isDisconnected
                        ? 'bg-rose-500'
                        : isIsolated
                          ? 'bg-amber-400'
                          : effectivelyConnected
                            ? 'bg-emerald-500'
                            : 'bg-slate-400'
                    }`}
                    title={
                      isDisconnected
                        ? 'Disconnected'
                        : isIsolated
                          ? 'Isolated focus'
                          : effectivelyConnected
                            ? 'Connected'
                            : 'Not linked'
                    }
                  />
                </div>
                <div className="p-2">
                  <p className="font-display text-xs font-extrabold text-ink-primary leading-tight line-clamp-2">
                    {showRevealedName ? item.name : `Item ${item.badge} · Tap to Reveal`}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-ink-secondary truncate">
                    {isDisconnected
                      ? 'Disconnected'
                      : isIsolated
                        ? 'Isolated Focus'
                        : showRevealedName
                          ? item.roleTag
                          : 'Hidden for quiz'}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ================= MOBILE PORTRAIT GRID (<640px) ================= */}
      <div ref={boardGridRef} className="sm:hidden scroll-mt-20 space-y-2.5">
        <div className="grid grid-cols-2 gap-2.5">
          {activeBoard.items.map((item) => {
            const isSelected = selectedItem?.id === item.id;
            const isDisconnected = boardState.disconnectedItemIds.includes(item.id);
            const isIsolated = boardState.isolatedItemId === item.id;
            const isDimmed =
              boardState.isolatedItemId !== null && boardState.isolatedItemId !== item.id;
            const effectivelyConnected = isItemEffectivelyConnected(boardState, item.id);
            const showRevealedName = !boardState.hideLabels || isSelected;

            return (
              <div
                key={`mob-${item.id}`}
                role="button"
                tabIndex={0}
                aria-label={item.name}
                aria-pressed={isSelected}
                onClick={() => handleItemActivate(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleItemActivate(item);
                  }
                }}
                style={{ borderColor: isSelected ? item.accentColor : undefined }}
                className={`overflow-hidden rounded-2xl border-2 bg-surface text-left shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems ${
                  isDimmed ? 'opacity-35 grayscale' : ''
                } ${isDisconnected ? 'grayscale opacity-75 border-rose-400' : isSelected ? '' : 'border-slate-200 dark:border-slate-700'}`}
              >
                <div className="relative">
                  <RealPhotoCardMedia
                    item={item}
                    failed={Boolean(failedPhotos[item.id])}
                    onError={() =>
                      setFailedPhotos((prev) => ({ ...prev, [item.id]: true }))
                    }
                    heightClass="h-[92px]"
                  />
                  <span
                    style={getAccessibleBadgeColors(item.accentColor)}
                    className="absolute left-1.5 top-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-md px-1 font-mono text-xs font-extrabold"
                  >
                    {item.badge}
                  </span>
                  <span
                    className={`absolute right-1.5 top-1.5 inline-flex h-3 w-3 rounded-full border-2 border-white ${
                      isDisconnected
                        ? 'bg-rose-500'
                        : isIsolated
                          ? 'bg-amber-400'
                          : effectivelyConnected
                            ? 'bg-emerald-500'
                            : 'bg-slate-400'
                    }`}
                  />
                </div>
                <div className="p-2">
                  <p className="font-display text-xs font-extrabold text-ink-primary leading-tight line-clamp-2">
                    {showRevealedName ? item.name : `Item ${item.badge} · Reveal`}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-secondary truncate">
                    {isDisconnected
                      ? 'Disconnected'
                      : isIsolated
                        ? 'Isolated'
                        : item.roleTag}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ================= SHARED ACTIVE LINKS STRIP (DESKTOP & MOBILE) ================= */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas px-3 py-2">
        <span className="text-xs font-extrabold text-ink-secondary mr-1">Active Links:</span>
        {boardState.connections.length === 0 ? (
          <span className="text-xs font-semibold text-ink-secondary">
            {teacherMode
              ? 'No active links — use Connect Items or Connect All to link items.'
              : 'All links disconnected — click Reset to restore.'}
          </span>
        ) : (
          boardState.connections.map((conn) => {
            const from = activeBoard.items.find((i) => i.id === conn.fromId);
            const to = activeBoard.items.find((i) => i.id === conn.toId);
            if (!from || !to) return null;
            const active = isEdgeActive(boardState, conn);
            return (
              <button
                key={`link-pill-${conn.id}`}
                type="button"
                onClick={() => {
                  if (!teacherMode) {
                    setStatusToast(`${conn.label}: ${from.name} ↔ ${to.name}`);
                    return;
                  }
                  setBoardState((prev) => removeConnectionById(prev, conn.id));
                  setStatusToast(`Removed link "${conn.label}" (${from.name} ↔ ${to.name}).`);
                }}
                title={
                  teacherMode
                    ? `Click to disconnect: ${conn.label}`
                    : `${conn.label}: ${from.name} ↔ ${to.name}`
                }
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition-colors ${
                  active
                    ? 'border-strand-systems/40 bg-surface text-ink-primary hover:border-strand-systems'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 line-through'
                }`}
              >
                {active ? (
                  <Link2 className="h-3 w-3 text-strand-systems shrink-0" />
                ) : (
                  <Unlink2 className="h-3 w-3 text-rose-500 shrink-0" />
                )}
                <span>
                  {from.badge} ↔ {to.badge} · {conn.label}
                </span>
                {teacherMode && <X className="h-3 w-3 text-rose-500 shrink-0" />}
              </button>
            );
          })
        )}
      </div>

      {/* ================= CLICKED ITEM LABEL & FUNCTIONING PANEL ================= */}
      {selectedItem && (
        <div
          ref={detailPanelRef}
          style={{ borderColor: selectedItem.accentColor }}
          className="scroll-mt-20 rounded-2xl border-2 bg-canvas p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-start"
        >
          {/* Large Real-World Photo Thumbnail */}
          <div className="md:col-span-4 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-900">
            <img
              src={
                failedPhotos[selectedItem.id]
                  ? selectedItem.fallbackImageSrc
                  : selectedItem.imageSrc
              }
              alt={selectedItem.name}
              loading="lazy"
              decoding="async"
              onError={() =>
                setFailedPhotos((prev) => ({ ...prev, [selectedItem.id]: true }))
              }
              className="aspect-[4/3] w-full object-cover"
            />
          </div>

          {/* Item Name, Functioning & Connection Controls */}
          <div className="md:col-span-8 space-y-2.5 min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    style={getAccessibleBadgeColors(selectedItem.accentColor)}
                    className="inline-flex h-5 items-center rounded-md px-1.5 font-mono text-xs font-extrabold"
                  >
                    #{selectedItem.badge}
                  </span>
                  <span className="text-xs font-bold text-ink-secondary">
                    {selectedItem.roleTag}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-extrabold ${
                      isSelectedDisconnected
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                        : isSelectedIsolated
                          ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
                          : isSelectedConnected
                            ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {isSelectedDisconnected ? (
                      <>
                        <AlertTriangle className="h-3 w-3 shrink-0" /> Disconnected
                      </>
                    ) : isSelectedIsolated ? (
                      <>
                        <Focus className="h-3 w-3 shrink-0" /> Isolated Focus
                      </>
                    ) : isSelectedConnected ? (
                      <>
                        <CheckCircle2 className="h-3 w-3 shrink-0" /> Connected
                      </>
                    ) : (
                      <>
                        <Unlink2 className="h-3 w-3 shrink-0" /> Unlinked
                      </>
                    )}
                  </span>
                </div>
                <h4 className="mt-1 font-display text-base sm:text-lg font-extrabold text-ink-primary">
                  {selectedItem.name}
                </h4>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    boardGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="sm:hidden inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-surface px-2.5 text-xs font-bold text-ink-primary whitespace-nowrap"
                >
                  <ArrowUp className="h-3.5 w-3.5 shrink-0" />
                  <span>Pictures</span>
                </button>
                <SpeechButton
                  text={`${selectedItem.name}. ${selectedItem.roleTag}. ${selectedItem.functioning} ${isSelectedDisconnected ? `Because it is disconnected: ${selectedItem.disconnectImpact}` : ''}`}
                  label={`Read ${selectedItem.name} aloud`}
                  size="md"
                />
              </div>
            </div>

            <div className="space-y-1.5 text-xs sm:text-sm">
              <p className="text-ink-primary leading-relaxed">
                <strong className="text-strand-systems-deep dark:text-blue-300">
                  Functioning (What It Does):{' '}
                </strong>
                {selectedItem.functioning}
              </p>

              <div
                className={`rounded-xl border px-3 py-2 text-xs leading-relaxed ${
                  isSelectedDisconnected || isSelectedIsolated
                    ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/50 text-rose-950 dark:text-rose-100 font-semibold'
                    : 'border-amber-300/80 bg-amber-50/70 dark:bg-amber-950/35 text-amber-950 dark:text-amber-100'
                }`}
              >
                <strong>If Disconnected: </strong>
                {selectedItem.disconnectImpact}
              </div>
            </div>

            {/* 1-Tap Link / Unlink Controls for iPad & Classroom Touchscreens */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {connectedEdgesForSelected.map((conn) => {
                const otherId =
                  conn.fromId === selectedItem.id ? conn.toId : conn.fromId;
                const other = activeBoard.items.find((i) => i.id === otherId);
                if (!other) return null;
                return (
                  <button
                    key={`chip-${conn.id}`}
                    type="button"
                    onClick={() => {
                      if (!teacherMode) {
                        setBoardState((prev) => ({
                          ...prev,
                          selectedItemId: other.id,
                        }));
                        return;
                      }
                      setBoardState((prev) => removeConnectionById(prev, conn.id));
                      setStatusToast(`Disconnected ${selectedItem.name} ↔ ${other.name}`);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-surface px-2.5 py-1 text-xs font-bold text-ink-primary hover:border-rose-400"
                    title={
                      teacherMode
                        ? `Disconnect from ${other.name}`
                        : `Inspect ${other.name}`
                    }
                  >
                    <Link2 className="h-3 w-3 text-emerald-600 shrink-0" />
                    <span>{other.name}</span>
                    {teacherMode && <X className="h-3 w-3 text-rose-500 shrink-0" />}
                  </button>
                );
              })}

              {teacherMode &&
                unconnectedItemsForSelected.map((other) => (
                  <button
                    key={`add-${other.id}`}
                    type="button"
                    onClick={() => {
                      setBoardState((prev) =>
                        toggleConnectionEdge(prev, selectedItem.id, other.id)
                      );
                      setStatusToast(`Connected ${selectedItem.name} ↔ ${other.name}`);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-400 dark:border-slate-600 bg-surface px-2.5 py-1 text-xs font-semibold text-ink-secondary hover:border-strand-systems hover:text-strand-systems-deep"
                  >
                    <Link2 className="h-3 w-3 shrink-0" />
                    <span>Connect {other.name}</span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
