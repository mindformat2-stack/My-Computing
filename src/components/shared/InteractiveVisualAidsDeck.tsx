import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUp,
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  Focus,
  GitBranch,
  Layers,
  Link2,
  Maximize2,
  Minimize2,
  Network,
  Play,
  Power,
  RotateCcw,
  Shuffle,
  Unlink2,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  createInitialBoardState,
  disconnectAllBoard,
  getPlacedItemForSlot,
  getSlotIdForItem,
  getSuggestedVisualAidForStrand,
  INTERACTIVE_VISUAL_AIDS,
  isEdgeActive,
  isItemEffectivelyConnected,
  removeConnectionById,
  resetBoardConnections,
  resolveVisualAidBoard,
  resolveVisualAidForContext,
  scrambleBoardSlots,
  simulateSystemFlow,
  swapItemSlots,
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
import { VisualAid3DSimulator } from './VisualAid3DSimulator';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { dispatchCompanionCheer } from '../../utils/companionPrefs';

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
 * Guarantees WCAG 2.1 AA (>= 4.5:1) contrast for small badge markers across all 4 strand accents:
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

type InteractionMode = 'inspect' | 'swap' | 'connect';

interface InteractiveVisualAidsDeckProps {
  initialAidId?: VisualAidId;
  unit?: Unit;
  lesson?: Lesson;
  /** When set (pupil portal), restricts visual aids strictly to the pupil's own year group. */
  restrictYearGroup?: YearGroup;
  /** True when the board is shown because the teacher pushed it live to the class. */
  teacherPushed?: boolean;
  compact?: boolean;
  teacherMode?: boolean;
  onSelectAidId?: (id: VisualAidId) => void;
}

export function InteractiveVisualAidsDeck({
  initialAidId = 'y3-u1',
  unit,
  lesson,
  restrictYearGroup,
  teacherPushed = false,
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
  const [showUnitSwitcher, setShowUnitSwitcher] = useState<boolean>(false);

  const sectionRef = useRef<HTMLElement | null>(null);
  const boardGridRef = useRef<HTMLDivElement | null>(null);
  const detailPanelRef = useRef<HTMLDivElement | null>(null);
  const scrollRafRef = useRef<number | null>(null);
  const simTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
      if (simTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearInterval(simTimerRef.current);
        simTimerRef.current = null;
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
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('inspect');
  const [pendingSourceSlotId, setPendingSourceSlotId] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [simRunning, setSimRunning] = useState(false);
  const [simStepIndex, setSimStepIndex] = useState<number | null>(null);
  const [resetToken, setResetToken] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [brokenLinkMission, setBrokenLinkMission] = useState<{
    active: boolean;
    hint: string;
    solved: boolean;
    faultLabel: string;
  } | null>(null);

  const toggleFullscreen = () => {
    setIsFullscreen((prev) => {
      const next = !prev;
      if (typeof document !== 'undefined') {
        if (next) {
          const target = sectionRef.current;
          if (target && typeof target.requestFullscreen === 'function') {
            void target.requestFullscreen().catch(() => {
              // Fallback to CSS fixed full-viewport mode when browser/iframe blocks native Fullscreen API
            });
          }
        } else if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
          void document.exitFullscreen().catch(() => {});
        }
      }
      return next;
    });
  };

  useEffect(() => {
    if (!isFullscreen || typeof window === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
        if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
          void document.exitFullscreen().catch(() => {});
        }
      }
    };
    const onFsChange = () => {
      if (!document.fullscreenElement && isFullscreen) {
        // Keep CSS fullscreen active if user didn't explicitly exit, or sync exit cleanly
        setIsFullscreen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [isFullscreen]);

  const stopSimulationAnimation = () => {
    if (simTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
    setSimRunning(false);
    setSimStepIndex(null);
  };

  // Sync automatically whenever the caller changes unit / lesson / initialAidId / lockedYearGroup
  useEffect(() => {
    const nextBoard = contextInfo.board;
    stopSimulationAnimation();
    setSelectedAidId(nextBoard.id);
    setBrowseYear(lockedYearGroup ?? nextBoard.yearGroup);
    setBoardState(createInitialBoardState(nextBoard, contextInfo.lessonFocusItemId));
    setInteractionMode('inspect');
    setPendingSourceSlotId(null);
    setStatusToast(null);
    setBrokenLinkMission(null);
    setResetToken((n) => n + 1);
  }, [contextInfo.board.id, contextInfo.lessonFocusItemId, lesson?.id, lockedYearGroup]);

  useEffect(() => {
    if (!statusToast) return;
    const t = window.setTimeout(() => setStatusToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [statusToast]);

  const yearUnits = useMemo(
    () => INTERACTIVE_VISUAL_AIDS.filter((b) => b.yearGroup === browseYear),
    [browseYear]
  );

  // Live simulation report updates automatically on every swap, connect, or disconnect!
  const simulation = useMemo(
    () => simulateSystemFlow(activeBoard, boardState),
    [activeBoard, boardState]
  );

  // Auto-celebrate when the pupil repairs the broken link mystery mission!
  useEffect(() => {
    if (!brokenLinkMission || !brokenLinkMission.active || brokenLinkMission.solved) return;
    if (simulation.status === 'healthy') {
      setBrokenLinkMission((prev) =>
        prev ? { ...prev, active: false, solved: true } : null
      );
      setStatusToast('Signal restored! Brilliant debugging — every part is working again.');
      magicSoundFx.playSuccess();
      dispatchCompanionCheer({
        message: 'Signal restored! Brilliant debugging!',
        kind: 'broken-link',
      });
    }
  }, [brokenLinkMission, simulation.status]);

  const stepBySlotId = useMemo(() => {
    const map = new Map<string, (typeof simulation.steps)[number]>();
    for (const step of simulation.steps) {
      map.set(step.slotId, step);
    }
    return map;
  }, [simulation.steps]);

  const selectedSlot =
    activeBoard.items.find((i) => i.id === boardState.selectedItemId) ??
    activeBoard.items[0];
  const selectedPlacedItem = selectedSlot
    ? getPlacedItemForSlot(activeBoard, boardState, selectedSlot.id) ?? selectedSlot
    : undefined;
  const selectedSlotStep = selectedSlot ? stepBySlotId.get(selectedSlot.id) : undefined;
  const isSelectedMisplaced = Boolean(
    selectedSlot && selectedPlacedItem && selectedPlacedItem.id !== selectedSlot.id
  );

  const isSelectedDisconnected = selectedSlot
    ? boardState.disconnectedItemIds.includes(selectedSlot.id)
    : false;
  const isSelectedIsolated = selectedSlot
    ? boardState.isolatedItemId === selectedSlot.id
    : false;
  const isSelectedConnected = selectedSlot
    ? isItemEffectivelyConnected(boardState, selectedSlot.id)
    : false;

  const isMatchedContextBoard = activeBoard.id === contextInfo.board.id;

  const handleSelectBoard = (nextId: VisualAidId) => {
    if (!teacherMode) return;
    const nextBoard = resolveVisualAidBoard(nextId);
    stopSimulationAnimation();
    setSelectedAidId(nextBoard.id);
    setBrowseYear(nextBoard.yearGroup);
    const focusId =
      nextBoard.id === contextInfo.board.id
        ? contextInfo.lessonFocusItemId
        : nextBoard.items[0]?.id;
    setBoardState(createInitialBoardState(nextBoard, focusId));
    setInteractionMode('inspect');
    setPendingSourceSlotId(null);
    setResetToken((n) => n + 1);
    setStatusToast(`Loaded ${nextBoard.shortLabel}`);
    onSelectAidId?.(nextBoard.id);
  };

  const performSlotSwap = (slotIdA: string, slotIdB: string) => {
    if (slotIdA === slotIdB) return;
    stopSimulationAnimation();
    const placedA = getPlacedItemForSlot(activeBoard, boardState, slotIdA);
    const placedB = getPlacedItemForSlot(activeBoard, boardState, slotIdB);
    const nextState = swapItemSlots(boardState, activeBoard, slotIdA, slotIdB);
    setBoardState({ ...nextState, selectedItemId: slotIdB });
    setPendingSourceSlotId(null);
    setStatusToast(
      `Swapped ${placedA?.name ?? 'Part A'} and ${placedB?.name ?? 'Part B'} — look below to see what changed.`
    );
  };

  const handleSlotActivate = (slot: VisualAidItem) => {
    const placedItem = getPlacedItemForSlot(activeBoard, boardState, slot.id) ?? slot;

    if (interactionMode === 'swap') {
      if (!pendingSourceSlotId) {
        setPendingSourceSlotId(slot.id);
        setBoardState((prev) => ({ ...prev, selectedItemId: slot.id }));
        setStatusToast(`Picked ${placedItem.name}. Now tap a second part to swap places.`);
        return;
      }
      if (pendingSourceSlotId === slot.id) {
        setPendingSourceSlotId(null);
        setStatusToast('Swap cancelled.');
        return;
      }
      performSlotSwap(pendingSourceSlotId, slot.id);
      return;
    }

    if (interactionMode === 'connect') {
      if (!pendingSourceSlotId) {
        setPendingSourceSlotId(slot.id);
        setBoardState((prev) => ({ ...prev, selectedItemId: slot.id }));
        setStatusToast(`Picked Place #${slot.badge} (${placedItem.name}). Tap a second part to connect or unplug a wire.`);
        return;
      }
      if (pendingSourceSlotId === slot.id) {
        setPendingSourceSlotId(null);
        setStatusToast('Wire selection cleared.');
        return;
      }
      stopSimulationAnimation();
      const sourcePlaced = getPlacedItemForSlot(activeBoard, boardState, pendingSourceSlotId);
      const alreadyLinked = boardState.connections.some(
        (c) =>
          (c.fromId === pendingSourceSlotId && c.toId === slot.id) ||
          (c.fromId === slot.id && c.toId === pendingSourceSlotId)
      );
      setBoardState((prev) => toggleConnectionEdge(prev, pendingSourceSlotId, slot.id));
      setStatusToast(
        alreadyLinked
          ? `Unplugged wire between ${sourcePlaced?.name ?? 'part'} and ${placedItem.name}.`
          : `Connected wire between ${sourcePlaced?.name ?? 'part'} and ${placedItem.name}.`
      );
      setPendingSourceSlotId(null);
      return;
    }

    setBoardState((prev) => ({ ...prev, selectedItemId: slot.id }));
    scrollToDetailPanel();
  };

  const handleRunSimulation = () => {
    stopSimulationAnimation();
    setInteractionMode('inspect');
    setPendingSourceSlotId(null);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || activeBoard.items.length === 0) {
      setSimStepIndex(activeBoard.items.length - 1);
      setStatusToast(simulation.headline);
      return;
    }

    setSimRunning(true);
    setSimStepIndex(0);
    let idx = 0;
    simTimerRef.current = window.setInterval(() => {
      idx += 1;
      if (idx >= activeBoard.items.length) {
        if (simTimerRef.current !== null) {
          window.clearInterval(simTimerRef.current);
          simTimerRef.current = null;
        }
        setSimRunning(false);
        setStatusToast(simulation.headline);
        return;
      }
      setSimStepIndex(idx);
    }, 420);
  };

  const handleScrambleChallenge = () => {
    stopSimulationAnimation();
    setBrokenLinkMission(null);
    setInteractionMode('swap');
    setPendingSourceSlotId(null);
    setResetToken((n) => n + 1);
    setBoardState((prev) => scrambleBoardSlots(prev, activeBoard));
    setStatusToast(
      'Parts mixed up! Drag one part onto another circle to put them back in the right place, then press Test System.'
    );
  };

  const handleStartBrokenLinkMission = () => {
    stopSimulationAnimation();
    const baseState = resetBoardConnections(activeBoard, activeBoard.items[0]?.id);
    const edges = baseState.connections;
    if (edges.length > 0 && Math.random() < 0.65) {
      const targetEdge = edges[Math.floor(Math.random() * edges.length)];
      const fromItem = activeBoard.items.find((i) => i.id === targetEdge.fromId);
      const toItem = activeBoard.items.find((i) => i.id === targetEdge.toId);
      const brokenState = removeConnectionById(baseState, targetEdge.id);
      if (simulateSystemFlow(activeBoard, brokenState).status !== 'healthy') {
        setBoardState(brokenState);
        setInteractionMode('connect');
        setPendingSourceSlotId(null);
        setBrokenLinkMission({
          active: true,
          solved: false,
          faultLabel: 'Missing Wire',
          hint: `Hint: Tap Connect Wires and re-link ${fromItem?.name ?? 'one part'} to ${toItem?.name ?? 'its neighbour'} to restore the full signal flow.`,
        });
        setStatusToast(
          'Mystery Mission: One wire has snapped! Find the gap and reconnect it to restore the signal.'
        );
        magicSoundFx.playTryAgain();
        return;
      }
    }
    if (activeBoard.items.length >= 2) {
      const idx = 1 + Math.floor(Math.random() * (activeBoard.items.length - 1));
      const targetItem = activeBoard.items[idx];
      const brokenState = toggleItemDisconnected(baseState, targetItem.id);
      setBoardState({ ...brokenState, selectedItemId: targetItem.id });
      setInteractionMode('inspect');
      setPendingSourceSlotId(null);
      setBrokenLinkMission({
        active: true,
        solved: false,
        faultLabel: 'Unplugged Part',
        hint: `Hint: Look for the offline part (${targetItem.name}) and press Plug In Part to power it back up.`,
      });
      setStatusToast(
        'Mystery Mission: A part has lost power! Inspect the board and plug it back in.'
      );
      magicSoundFx.playTryAgain();
    }
  };

  const handleToggleIsolate = (slotId: string) => {
    stopSimulationAnimation();
    const target = getPlacedItemForSlot(activeBoard, boardState, slotId);
    const entering = boardState.isolatedItemId !== slotId;
    setInteractionMode('inspect');
    setPendingSourceSlotId(null);
    setBoardState((prev) => toggleItemIsolated(prev, slotId));
    setStatusToast(
      entering
        ? `Focusing on ${target?.name ?? 'this part'} — other parts are paused.`
        : 'Showing all parts again.'
    );
  };

  const handleToggleDisconnect = (slotId: string) => {
    stopSimulationAnimation();
    const target = getPlacedItemForSlot(activeBoard, boardState, slotId);
    const turningOff = !boardState.disconnectedItemIds.includes(slotId);
    setBoardState((prev) => toggleItemDisconnected(prev, slotId));
    setStatusToast(
      turningOff
        ? `Unplugged ${target?.name ?? 'part'} — see what stops working.`
        : `Plugged ${target?.name ?? 'part'} back in.`
    );
  };

  const handleDisconnectAll = () => {
    stopSimulationAnimation();
    setInteractionMode('connect');
    setPendingSourceSlotId(null);
    setBoardState((prev) => disconnectAllBoard(prev, activeBoard));
    setStatusToast('All wires unplugged — tap any two parts to wire them back together.');
  };

  const handleResetAll = () => {
    stopSimulationAnimation();
    setBrokenLinkMission(null);
    setInteractionMode('inspect');
    setPendingSourceSlotId(null);
    setResetToken((n) => n + 1);
    setBoardState((prev) => resetBoardConnections(activeBoard, prev.selectedItemId));
    setStatusToast('Reset complete — all parts are back in place and wired up.');
  };

  const handleSwapSelectedHome = () => {
    if (!selectedSlot || !selectedPlacedItem || selectedPlacedItem.id === selectedSlot.id) return;
    const homeSlotOfSelectedItem = getSlotIdForItem(activeBoard, boardState, selectedSlot.id);
    if (homeSlotOfSelectedItem && homeSlotOfSelectedItem !== selectedSlot.id) {
      performSlotSwap(selectedSlot.id, homeSlotOfSelectedItem);
    }
  };

  const connectedEdgesForSelected = useMemo(
    () =>
      selectedSlot
        ? boardState.connections.filter(
            (c) => c.fromId === selectedSlot.id || c.toId === selectedSlot.id
          )
        : [],
    [boardState.connections, selectedSlot]
  );

  const unconnectedSlotsForSelected = useMemo(() => {
    if (!selectedSlot) return [];
    const linkedIds = new Set(
      connectedEdgesForSelected.map((c) =>
        c.fromId === selectedSlot.id ? c.toId : c.fromId
      )
    );
    return activeBoard.items.filter(
      (i) => i.id !== selectedSlot.id && !linkedIds.has(i.id)
    );
  }, [activeBoard.items, connectedEdgesForSelected, selectedSlot]);

  const activeSimSlotId =
    simStepIndex !== null && activeBoard.items[simStepIndex]
      ? activeBoard.items[simStepIndex].id
      : null;

  return (
    <section
      ref={sectionRef}
      aria-label="Real-world interactive system simulator"
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 flex flex-col gap-2.5 bg-slate-950 text-slate-100 p-3 sm:p-4 overflow-hidden'
          : 'studio-card surface-elevated rounded-2xl p-5 space-y-4'
      }
    >
      {/* Top Header (Unit switcher strictly Teacher-Only — Pupils only use the teacher-pushed unit) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-strand-systems text-white">
            <Cpu className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div
              className={`flex flex-wrap items-center gap-2 text-xs font-semibold ${
                isFullscreen ? 'text-blue-300' : 'text-ink-secondary'
              }`}
            >
              <span>{activeBoard.strandTag}</span>
              <span aria-hidden="true">·</span>
              <span>{teacherPushed && !teacherMode ? 'Shared by Teacher' : '3D Interactive Lab'}</span>
            </div>
            <h3
              className={`font-display text-base sm:text-lg font-extrabold leading-snug truncate ${
                isFullscreen ? 'text-white' : 'text-ink-primary'
              }`}
            >
              {activeBoard.title}
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-pressed={isFullscreen}
            className={`studio-btn-sm min-h-[44px] rounded-xl border px-3.5 text-xs font-extrabold transition-colors shrink-0 whitespace-nowrap ${
              isFullscreen
                ? 'border-blue-400 bg-strand-systems text-white hover:bg-blue-700'
                : 'border-blue-500/50 bg-slate-900 text-blue-200 hover:bg-slate-800 dark:border-blue-400/50'
            }`}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-4 w-4 shrink-0" />
                <span>Exit Full Screen</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-4 w-4 shrink-0" />
                <span>Full Screen</span>
              </>
            )}
          </button>

          {teacherMode && (
            <button
              type="button"
              onClick={() => setShowUnitSwitcher((v) => !v)}
              className="studio-btn-sm min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-canvas px-3.5 text-xs font-bold text-ink-primary hover:border-strand-systems shrink-0 whitespace-nowrap"
            >
              <Layers className="h-4 w-4 shrink-0" />
              <span>{showUnitSwitcher ? 'Hide Topics' : 'Change Topic (24)'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Lesson Spotlight Strip */}
      {!isFullscreen && lesson && isMatchedContextBoard && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 rounded-xl border border-strand-systems/25 dark:border-blue-700/60 bg-strand-systems-tint/60 dark:bg-blue-950/45 p-3 text-xs">
          <p className="text-ink-primary leading-relaxed min-w-0 flex-1">
            <span className="mr-2 font-mono font-extrabold text-strand-systems-deep dark:text-blue-300">
              {contextInfo.lessonFocusBadge} ·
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
            className="studio-btn-sm min-h-[44px] w-full sm:w-auto justify-center rounded-lg border border-strand-systems/40 dark:border-blue-600/60 bg-surface px-3.5 text-xs font-bold text-strand-systems-deep dark:text-blue-200 hover:bg-blue-50 dark:hover:bg-blue-950/70 shrink-0 whitespace-nowrap"
          >
            Show Today’s Part
          </button>
        </div>
      )}

      {/* Teacher-Only 24-Unit Switcher */}
      {teacherMode && showUnitSwitcher && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas p-3 space-y-2.5">
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            {YEAR_GROUPS.map((yg) => (
              <button
                key={yg}
                type="button"
                onClick={() => setBrowseYear(yg)}
                className={`studio-btn-sm min-h-[44px] justify-center rounded-lg border px-3 text-xs font-extrabold transition-colors whitespace-nowrap ${
                  browseYear === yg
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                    : 'border-slate-200 dark:border-slate-700 bg-surface text-ink-secondary hover:border-strand-systems'
                }`}
              >
                {yg}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {yearUnits.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => handleSelectBoard(b.id)}
                className={`studio-btn-sm min-h-[44px] w-full justify-center rounded-lg border px-3 text-xs font-bold transition-colors ${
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

      {/* Interactive Simulator Toolbar — Available to Both Pupils and Teachers */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas p-2.5">
        <button
          type="button"
          onClick={handleRunSimulation}
          disabled={simRunning}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-strand-systems px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-strand-systems-deep disabled:opacity-60 transition-colors whitespace-nowrap"
        >
          <Play className="h-3.5 w-3.5 shrink-0" />
          <span>{simRunning ? 'Testing…' : 'Test System'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setPendingSourceSlotId(null);
            setInteractionMode((prev) => {
              const next: InteractionMode = prev === 'swap' ? 'inspect' : 'swap';
              setStatusToast(
                next === 'swap'
                  ? 'Swap Mode ON: Tap any 2 parts (or drag one onto another) to swap places.'
                  : 'Swap Mode OFF.'
              );
              return next;
            });
          }}
          aria-pressed={interactionMode === 'swap'}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors whitespace-nowrap ${
            interactionMode === 'swap'
              ? 'border-amber-600 bg-strand-data text-slate-950'
              : 'border-slate-300 dark:border-slate-700 bg-surface text-ink-primary hover:border-amber-500'
          }`}
        >
          <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" />
          <span>{interactionMode === 'swap' ? 'Finish Swap' : 'Swap Parts'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setPendingSourceSlotId(null);
            setInteractionMode((prev) => {
              const next: InteractionMode = prev === 'connect' ? 'inspect' : 'connect';
              setStatusToast(
                next === 'connect'
                  ? 'Wire Mode ON: Tap any 2 parts to connect or unplug a wire.'
                  : 'Wire Mode OFF.'
              );
              return next;
            });
          }}
          aria-pressed={interactionMode === 'connect'}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors whitespace-nowrap ${
            interactionMode === 'connect'
              ? 'border-strand-systems bg-strand-systems text-white'
              : 'border-slate-300 dark:border-slate-700 bg-surface text-ink-primary hover:border-strand-systems'
          }`}
        >
          <Link2 className="h-3.5 w-3.5 shrink-0" />
          <span>{interactionMode === 'connect' ? 'Finish Wires' : 'Connect Wires'}</span>
        </button>

        {selectedSlot && (
          <button
            type="button"
            onClick={() => handleToggleDisconnect(selectedSlot.id)}
            aria-pressed={isSelectedDisconnected}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors whitespace-nowrap ${
              isSelectedDisconnected
                ? 'border-emerald-700 bg-emerald-600 text-white'
                : 'border-red-300 dark:border-red-800 bg-surface text-strand-media-deep dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40'
            }`}
          >
            <Power className="h-3.5 w-3.5 shrink-0" />
            <span>{isSelectedDisconnected ? 'Plug In Part' : 'Unplug Part'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleStartBrokenLinkMission}
          aria-pressed={Boolean(brokenLinkMission?.active)}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors whitespace-nowrap ${
            brokenLinkMission?.active
              ? 'border-red-600 bg-strand-media text-white shadow-xs'
              : 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100 hover:bg-amber-100'
          }`}
        >
          <Wrench className="h-3.5 w-3.5 shrink-0" />
          <span>Fix the Broken Link</span>
        </button>

        <button
          type="button"
          onClick={handleScrambleChallenge}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-surface px-3.5 py-2 text-xs font-bold text-ink-primary hover:border-strand-systems transition-colors whitespace-nowrap"
        >
          <Shuffle className="h-3.5 w-3.5 shrink-0" />
          <span>Mix Up</span>
        </button>

        <button
          type="button"
          onClick={handleResetAll}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-surface px-3.5 py-2 text-xs font-bold text-ink-primary hover:border-emerald-500 transition-colors whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
          <span>Reset All</span>
        </button>

        {/* Teacher-Only Whiteboard Controls */}
        {teacherMode && (
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            {selectedSlot && (
              <button
                type="button"
                onClick={() => handleToggleIsolate(selectedSlot.id)}
                aria-pressed={isSelectedIsolated}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition-colors whitespace-nowrap ${
                  isSelectedIsolated
                    ? 'border-amber-600 bg-amber-500 text-slate-950'
                    : 'border-slate-300 dark:border-slate-700 bg-surface text-ink-primary hover:border-amber-500'
                }`}
              >
                <Focus className="h-3.5 w-3.5 shrink-0" />
                <span>{isSelectedIsolated ? 'Show All Parts' : 'Focus One Part'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDisconnectAll}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-surface px-3 py-2 text-xs font-bold text-ink-primary hover:border-red-400 transition-colors whitespace-nowrap"
            >
              <Unlink2 className="h-3.5 w-3.5 shrink-0" />
              <span>Unplug All Wires</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setBoardState((prev) => ({ ...prev, hideLabels: !prev.hideLabels }))
              }
              aria-pressed={boardState.hideLabels}
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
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
          </div>
        )}
      </div>

      {/* Mystery Mission Banner (Fix the Broken Link) */}
      {brokenLinkMission && (
        <div
          role="status"
          className={`flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
            brokenLinkMission.solved
              ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/45 text-emerald-950 dark:text-emerald-100'
              : 'border-red-400 bg-strand-media-tint dark:bg-red-950/45 text-strand-media-deep dark:text-red-100'
          }`}
        >
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="inline-flex items-center gap-1.5 font-extrabold">
              {brokenLinkMission.solved ? (
                <>
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" />
                  <span>Mission Complete! Signal Restored!</span>
                </>
              ) : (
                <>
                  <Wrench className="h-4 w-4 shrink-0 text-strand-media-deep dark:text-red-300" />
                  <span>Debug Mission ({brokenLinkMission.faultLabel})</span>
                </>
              )}
            </p>
            <p className="font-semibold leading-snug">
              {brokenLinkMission.solved
                ? 'Super debugging! Every connection is flowing smoothly again. Try another mystery or explore Signal Flow styles!'
                : brokenLinkMission.hint}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              brokenLinkMission.solved
                ? handleStartBrokenLinkMission()
                : setBrokenLinkMission(null)
            }
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-current/30 bg-surface px-3 text-xs font-extrabold whitespace-nowrap hover:opacity-90"
          >
            {brokenLinkMission.solved ? 'New Mystery' : 'Close Mission'}
          </button>
        </div>
      )}

      {/* Mode Instruction / Toast Strip */}
      {(interactionMode !== 'inspect' || boardState.isolatedItemId !== null || statusToast) && (
        <div
          role="status"
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
            interactionMode === 'swap'
              ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100'
              : interactionMode === 'connect'
                ? 'border-strand-systems bg-strand-systems-tint text-strand-systems-deep'
                : boardState.isolatedItemId !== null
                  ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100'
                  : 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
          }`}
        >
          <span>
            {interactionMode === 'swap'
              ? pendingSourceSlotId
                ? `Picked ${getPlacedItemForSlot(activeBoard, boardState, pendingSourceSlotId)?.name ?? 'part'}. Tap a second part to swap places.`
                : 'Swap Mode: Tap any 2 parts (or drag one onto another) to swap places.'
              : interactionMode === 'connect'
                ? pendingSourceSlotId
                  ? `Picked Place #${activeBoard.items.find((i) => i.id === pendingSourceSlotId)?.badge ?? ''}. Tap a second part to connect or unplug a wire.`
                  : 'Wire Mode: Tap any 2 parts to connect or unplug a wire.'
                : statusToast
                  ? statusToast
                  : `Focus Mode: Looking closely at ${getPlacedItemForSlot(activeBoard, boardState, boardState.isolatedItemId!)?.name ?? 'this part'} — other parts are paused.`}
          </span>
          {boardState.isolatedItemId !== null && (
            <button
              type="button"
              onClick={() => handleToggleIsolate(boardState.isolatedItemId!)}
              className="rounded-lg border border-amber-500 bg-surface px-2.5 py-1 text-xs font-extrabold text-amber-900 dark:text-amber-200 whitespace-nowrap"
            >
              Show All Parts
            </button>
          )}
        </div>
      )}

      {/* ================= REAL 3D INTERACTIVE SIMULATION WORKBENCH ================= */}
      <div
        ref={boardGridRef}
        className={isFullscreen ? 'flex flex-col flex-1 min-h-0 gap-2.5' : 'scroll-mt-20 space-y-3'}
      >
        <VisualAid3DSimulator
          board={activeBoard}
          boardState={boardState}
          simulation={simulation}
          interactionMode={interactionMode}
          pendingSourceSlotId={pendingSourceSlotId}
          activeSimSlotId={activeSimSlotId}
          compact={compact}
          isFullscreen={isFullscreen}
          resetToken={resetToken}
          onToggleFullscreen={toggleFullscreen}
          onSlotActivate={handleSlotActivate}
          onSwapSlots={performSlotSwap}
          onFreeMoveNotice={(movedName) =>
            setStatusToast(
              `Moved ${movedName} — drop onto another circle to swap places, or press Snap Back.`
            )
          }
        />

        {/* Compact Full Screen Live Telemetry Strip */}
        {isFullscreen && (
          <div
            role="region"
            aria-label="Full screen simulation status"
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold shrink-0 ${
              simulation.status === 'healthy'
                ? 'border-emerald-500/50 bg-emerald-950/80 text-emerald-100'
                : simulation.status === 'misrouted'
                  ? 'border-amber-500/50 bg-amber-950/80 text-amber-100'
                  : 'border-red-500/50 bg-red-950/80 text-red-100'
            }`}
          >
            <span className="min-w-0 flex-1 truncate">
              {simulation.headline} — {simulation.explanation}
            </span>
            <SpeechButton
              text={`${simulation.headline}. ${simulation.explanation}`}
              label="Read simulation result aloud"
              size="md"
            />
          </div>
        )}

        {/* Keyboard & Quick-Focus Slot Bar (accessible mirror of the 3D docking pads) */}
        {!isFullscreen && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {activeBoard.items.map((slot) => {
            const placedItem = getPlacedItemForSlot(activeBoard, boardState, slot.id) ?? slot;
            const stepInfo = stepBySlotId.get(slot.id);
            const isSelected = selectedSlot?.id === slot.id;
            const isDisconnected = boardState.disconnectedItemIds.includes(slot.id);
            const isIsolated = boardState.isolatedItemId === slot.id;
            const isMisplaced = placedItem.id !== slot.id;
            const isDimmed =
              boardState.isolatedItemId !== null && boardState.isolatedItemId !== slot.id;
            const isPendingSource = pendingSourceSlotId === slot.id;
            const isSimSpotlight = activeSimSlotId === slot.id;
            const showRevealedName = !boardState.hideLabels || isSelected;
            const effectivelyConnected = isItemEffectivelyConnected(boardState, slot.id);

            const statusLabel = isDisconnected
              ? 'Unplugged'
              : isMisplaced
                ? 'Wrong Place'
                : isIsolated
                  ? 'Focus Mode'
                  : stepInfo?.outcome === 'unreachable'
                    ? 'No Power'
                    : effectivelyConnected
                      ? 'Working'
                      : 'Not Wired';

            return (
              <div
                key={`dock-${slot.id}`}
                role="button"
                tabIndex={0}
                aria-label={`Place ${slot.badge} (${slot.roleTag}): holding ${placedItem.name} — ${statusLabel}`}
                aria-pressed={isSelected}
                onClick={() => handleSlotActivate(slot)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSlotActivate(slot);
                  }
                }}
                style={{
                  borderColor: isPendingSource
                    ? '#2554D4'
                    : isDisconnected
                      ? '#E11D48'
                      : isMisplaced
                        ? '#D97706'
                        : isSelected
                          ? placedItem.accentColor
                          : undefined,
                }}
                className={`rounded-2xl border bg-slate-50/85 dark:bg-slate-800/55 px-3.5 py-3 text-left transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems min-h-[64px] ${
                  isSelected || isSimSpotlight
                    ? 'shadow-xs ring-2 ring-strand-systems/25'
                    : 'border-slate-200/75 dark:border-white/10 hover:border-strand-systems'
                } ${isDimmed ? 'opacity-40 grayscale' : ''} ${
                  isDisconnected ? 'opacity-80' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 text-xs font-bold text-ink-secondary">
                  <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                    <span
                      style={getAccessibleBadgeColors(slot.accentColor)}
                      className="inline-flex h-5 min-w-[20px] items-center justify-center rounded px-1 font-mono text-xs font-extrabold shrink-0"
                    >
                      {slot.badge}
                    </span>
                    <span className="truncate">
                      {boardState.hideLabels ? `Place ${slot.badge}` : slot.roleTag}
                    </span>
                  </span>
                </div>
                <p className="mt-1 font-display text-xs font-extrabold text-ink-primary truncate">
                  {showRevealedName ? placedItem.name : 'Tap to Reveal'}
                </p>
                <p
                  className={`mt-0.5 flex items-center gap-1 text-xs font-bold truncate ${
                    isDisconnected
                      ? 'text-strand-media-deep dark:text-red-300'
                      : isMisplaced
                        ? 'text-amber-800 dark:text-amber-300'
                        : stepInfo?.outcome === 'unreachable'
                          ? 'text-slate-500 dark:text-slate-400'
                          : 'text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {isDisconnected || isMisplaced ? (
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                  ) : stepInfo?.outcome === 'pass' ? (
                    <CheckCircle2 className="h-3 w-3 shrink-0" />
                  ) : (
                    <Unlink2 className="h-3 w-3 shrink-0" />
                  )}
                  <span className="truncate">{statusLabel}</span>
                </p>
              </div>
            );
          })}
        </div>
        )}
      </div>

      {/* ================= LIVE SIMULATION OUTCOME CONSOLE ================= */}
      {!isFullscreen && (
      <>
      <div
        role="region"
        aria-label="Live simulation result"
        className={`rounded-2xl border p-3.5 sm:p-4 space-y-3 ${
          simulation.status === 'healthy'
            ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30'
            : simulation.status === 'misrouted'
              ? 'border-amber-300 bg-amber-50/80 dark:border-amber-800 dark:bg-amber-950/30'
              : 'border-red-300 bg-red-50/80 dark:border-red-800 dark:bg-red-950/30'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex items-center gap-2">
              {simulation.status === 'healthy' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" />
              ) : (
                <AlertTriangle
                  className={`h-4 w-4 shrink-0 ${
                    simulation.status === 'misrouted'
                      ? 'text-amber-800 dark:text-amber-300'
                      : 'text-strand-media-deep dark:text-red-300'
                  }`}
                />
              )}
              <h4 className="font-display text-sm sm:text-base font-extrabold text-ink-primary">
                {simulation.headline}
              </h4>
            </div>
            <p className="text-xs sm:text-sm text-ink-primary leading-relaxed">
              {simulation.explanation}
            </p>
          </div>

          <SpeechButton
            text={`${simulation.headline}. ${simulation.explanation}`}
            label="Read simulation result aloud"
            size="md"
          />
        </div>

        {/* Clickable Stage-by-Stage Signal Trace */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {simulation.steps.map((step) => {
            const isActiveSlot = selectedSlot?.id === step.slotId;
            return (
              <button
                key={`trace-${step.slotId}`}
                type="button"
                onClick={() => {
                  setBoardState((prev) => ({ ...prev, selectedItemId: step.slotId }));
                  scrollToDetailPanel();
                }}
                className={`flex items-start gap-2 rounded-xl border bg-surface px-3 py-2 text-left text-xs transition-colors min-h-[44px] ${
                  isActiveSlot
                    ? 'border-strand-systems ring-2 ring-strand-systems/25'
                    : 'border-slate-200 dark:border-slate-700 hover:border-strand-systems'
                }`}
              >
                <span className="font-mono font-extrabold text-ink-secondary shrink-0">
                  #{step.slotBadge}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-ink-primary truncate">{step.placedName}</p>
                  <p
                    className={`font-semibold truncate ${
                      step.outcome === 'pass'
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : step.outcome === 'misplaced'
                          ? 'text-amber-800 dark:text-amber-300'
                          : 'text-strand-media-deep dark:text-red-300'
                    }`}
                  >
                    {step.outcome === 'pass'
                      ? 'Working'
                      : step.outcome === 'misplaced'
                        ? `Needs ${step.expectedRoleTag}`
                        : step.outcome === 'disconnected'
                          ? 'Unplugged'
                          : 'No Power'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ================= SHARED ACTIVE CABLES BAR (Click any cable to unplug/inspect) ================= */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas px-3 py-2.5">
        <span className="text-xs font-extrabold text-ink-secondary">
          Connected Wires ({boardState.connections.length}):
        </span>
        {boardState.connections.length === 0 ? (
          <span className="text-xs font-semibold text-ink-secondary">
            No wires connected — tap Connect Wires to join two parts, or press Reset All.
          </span>
        ) : (
          boardState.connections.map((conn) => {
            const fromSlot = activeBoard.items.find((i) => i.id === conn.fromId);
            const toSlot = activeBoard.items.find((i) => i.id === conn.toId);
            if (!fromSlot || !toSlot) return null;
            const active =
              isEdgeActive(boardState, conn) &&
              simulation.activePathEdgeIds.includes(conn.id);
            return (
              <button
                key={`link-pill-${conn.id}`}
                type="button"
                onClick={() => {
                  stopSimulationAnimation();
                  setBoardState((prev) => removeConnectionById(prev, conn.id));
                  setStatusToast(
                    `Unplugged wire "${conn.label}" (Place #${fromSlot.badge} ↔ Place #${toSlot.badge}).`
                  );
                }}
                title={`Click to unplug wire: ${conn.label}`}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'border-strand-systems/40 bg-surface text-ink-primary hover:border-red-400'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 line-through'
                }`}
              >
                {active ? (
                  <Link2 className="h-3.5 w-3.5 text-strand-systems shrink-0" />
                ) : (
                  <Unlink2 className="h-3.5 w-3.5 text-red-500 shrink-0" />
                )}
                <span>
                  #{fromSlot.badge} ↔ #{toSlot.badge} · {conn.label}
                </span>
                <X className="h-3 w-3 text-red-500 shrink-0" aria-hidden="true" />
              </button>
            );
          })
        )}
      </div>

      {/* ================= SELECTED 3D HARDWARE INSPECTOR ================= */}
      {selectedSlot && selectedPlacedItem && (
        <div
          ref={detailPanelRef}
          style={{ boxShadow: `inset 0 2px 0 ${selectedPlacedItem.accentColor}` }}
          className="scroll-mt-20 rounded-2xl border border-slate-200/75 dark:border-white/10 bg-slate-50/80 dark:bg-slate-800/55 p-4 space-y-3"
        >
          {/* Object Name, Real-World Role, Swap Diagnosis & Cable Controls */}
          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-ink-secondary">
                  <span
                    style={getAccessibleBadgeColors(selectedSlot.accentColor)}
                    className="inline-flex h-5 items-center rounded px-1.5 font-mono text-xs font-extrabold"
                  >
                    Place #{selectedSlot.badge}
                  </span>
                  <span>{selectedPlacedItem.roleTag}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      isSelectedDisconnected
                        ? 'text-strand-media-deep dark:text-red-300'
                        : isSelectedMisplaced
                          ? 'text-amber-800 dark:text-amber-300'
                          : isSelectedConnected
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-slate-500'
                    }
                  >
                    {isSelectedDisconnected
                      ? 'Unplugged'
                      : isSelectedMisplaced
                        ? `Wrong Place (needs ${selectedSlot.roleTag})`
                        : isSelectedIsolated
                          ? 'Focus Mode'
                          : isSelectedConnected
                            ? 'Working'
                            : 'Not Wired'}
                  </span>
                </div>
                <h4 className="mt-1 font-display text-base sm:text-lg font-extrabold text-ink-primary">
                  {selectedPlacedItem.name}
                </h4>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    boardGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="sm:hidden inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-surface px-3 text-xs font-bold text-ink-primary whitespace-nowrap"
                >
                  <ArrowUp className="h-3.5 w-3.5 shrink-0" />
                  <span>Back to 3D Lab</span>
                </button>
                <SpeechButton
                  text={`${selectedPlacedItem.name}. ${selectedPlacedItem.roleTag}. ${selectedPlacedItem.functioning} ${selectedSlotStep ? selectedSlotStep.message : ''}`}
                  label={`Read ${selectedPlacedItem.name} aloud`}
                  size="md"
                />
              </div>
            </div>

            <div className="space-y-2 text-xs sm:text-sm">
              <p className="text-ink-primary leading-relaxed">
                <strong className="text-strand-systems-deep dark:text-blue-300">
                  What this part does:{' '}
                </strong>
                {selectedPlacedItem.functioning}
              </p>

              {isSelectedMisplaced ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400 bg-amber-50 dark:bg-amber-950/45 px-3 py-2.5 text-xs text-amber-950 dark:text-amber-100">
                  <p className="leading-relaxed font-semibold flex-1 min-w-[200px]">
                    <strong>Why it stopped working: </strong>
                    {selectedSlotStep?.message}
                  </p>
                  <button
                    type="button"
                    onClick={handleSwapSelectedHome}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-strand-data px-3 py-1.5 text-xs font-extrabold text-slate-950 whitespace-nowrap"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" />
                    <span>Put Back in Right Place</span>
                  </button>
                </div>
              ) : (
                <div
                  className={`rounded-xl border px-3 py-2.5 text-xs leading-relaxed ${
                    isSelectedDisconnected || isSelectedIsolated
                      ? 'border-red-400 bg-strand-media-tint dark:bg-red-950/50 text-strand-media-deep dark:text-red-100 font-semibold'
                      : 'border-amber-300/80 bg-amber-50/70 dark:bg-amber-950/35 text-amber-950 dark:text-amber-100'
                  }`}
                >
                  <strong>If you unplug it: </strong>
                  {selectedPlacedItem.disconnectImpact}
                </div>
              )}
            </div>

            {/* 1-Tap Plug / Unplug Controls for Both Pupils & Teachers (iPad & Classroom Friendly) */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {connectedEdgesForSelected.map((conn) => {
                const otherSlotId =
                  conn.fromId === selectedSlot.id ? conn.toId : conn.fromId;
                const otherPlaced = getPlacedItemForSlot(activeBoard, boardState, otherSlotId);
                if (!otherPlaced) return null;
                return (
                  <button
                    key={`chip-${conn.id}`}
                    type="button"
                    onClick={() => {
                      stopSimulationAnimation();
                      setBoardState((prev) => removeConnectionById(prev, conn.id));
                      setStatusToast(
                        `Unplugged wire between ${selectedPlacedItem.name} and ${otherPlaced.name}.`
                      );
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-surface px-3 py-1.5 text-xs font-bold text-ink-primary hover:border-red-400 whitespace-nowrap"
                    title={`Unplug wire to ${otherPlaced.name}`}
                  >
                    <Link2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    <span>{otherPlaced.name}</span>
                    <X className="h-3.5 w-3.5 text-red-500 shrink-0" />
                  </button>
                );
              })}

              {unconnectedSlotsForSelected.map((otherSlot) => {
                const otherPlaced =
                  getPlacedItemForSlot(activeBoard, boardState, otherSlot.id) ?? otherSlot;
                return (
                  <button
                    key={`add-${otherSlot.id}`}
                    type="button"
                    onClick={() => {
                      stopSimulationAnimation();
                      setBoardState((prev) =>
                        toggleConnectionEdge(prev, selectedSlot.id, otherSlot.id)
                      );
                      setStatusToast(
                        `Connected wire between ${selectedPlacedItem.name} and ${otherPlaced.name}.`
                      );
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-dashed border-slate-400 dark:border-slate-600 bg-surface px-3 py-1.5 text-xs font-semibold text-ink-secondary hover:border-strand-systems hover:text-strand-systems-deep whitespace-nowrap"
                  >
                    <Link2 className="h-3.5 w-3.5 shrink-0" />
                    <span>Connect {otherPlaced.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
      </>
      )}
    </section>
  );
}
