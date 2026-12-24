import {
  Gamepad2,
  Maximize2,
  Minimize2,
  Minus,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useLockBodyScroll } from '../../../hooks/useLockBodyScroll';
import { exitSafeFullscreen, requestSafeFullscreen } from '../../../utils/gameTopicFilter';
import { magicSoundFx } from '../../../utils/magicSoundFx';

export type GameWindowAccent = 'blue' | 'green' | 'yellow' | 'red';

interface GameChildWindowProps {
  title: string;
  subtitle?: string;
  accent: GameWindowAccent;
  gameBestScore: number;
  mainTotalScore: number;
  rankLevel: number;
  onClose: () => void;
  children: ReactNode;
}

const ACCENT_STYLES: Record<
  GameWindowAccent,
  {
    headerBg: string;
    border: string;
    dockBorder: string;
    badge: string;
  }
> = {
  blue: {
    headerBg: 'bg-gradient-to-r from-[#1B3FA8] via-[#2554D4] to-[#1D4ED8]',
    border: 'border-[#2554D4]',
    dockBorder: 'border-[#2554D4]',
    badge: 'bg-white/15 text-sky-100 border-white/30',
  },
  green: {
    headerBg: 'bg-gradient-to-r from-[#065F46] via-[#0F8B6D] to-[#047857]',
    border: 'border-[#0F8B6D]',
    dockBorder: 'border-[#0F8B6D]',
    badge: 'bg-white/15 text-emerald-100 border-white/30',
  },
  yellow: {
    headerBg: 'bg-gradient-to-r from-[#92400E] via-[#D98A16] to-[#B45309]',
    border: 'border-[#D98A16]',
    dockBorder: 'border-[#D98A16]',
    badge: 'bg-white/15 text-amber-100 border-white/30',
  },
  red: {
    headerBg: 'bg-gradient-to-r from-[#991B1B] via-[#E04E32] to-[#B91C1C]',
    border: 'border-[#E04E32]',
    dockBorder: 'border-[#E04E32]',
    badge: 'bg-white/15 text-rose-100 border-white/30',
  },
};

/**
 * Interactive Full-Screen Game Window with working internal scrollbar,
 * Minimise (docks live game to bottom-right taskbar without losing progress),
 * Full Screen / Windowed toggle, and Close controls.
 */
export function GameChildWindow({
  title,
  subtitle,
  accent,
  gameBestScore,
  mainTotalScore,
  rankLevel,
  onClose,
  children,
}: GameChildWindowProps) {
  const [minimised, setMinimised] = useState(false);
  // Always start games in full-screen mode by default
  const [maximised, setMaximised] = useState(true);
  const [soundMuted, setSoundMuted] = useState(() => magicSoundFx.isMuted());
  const [teacherSilentLab, setTeacherSilentLab] = useState(() => magicSoundFx.isTeacherSilentLab());
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return magicSoundFx.subscribe(() => {
      setSoundMuted(magicSoundFx.isMuted());
      setTeacherSilentLab(magicSoundFx.isTeacherSilentLab());
    });
  }, []);

  // Attempt native browser full screen on mount (falls back smoothly to 100% viewport full screen)
  useEffect(() => {
    requestSafeFullscreen(containerRef.current ?? document.documentElement);
    return () => {
      exitSafeFullscreen();
    };
  }, []);

  // Lock background page scroll only while the child window is open & visible
  useLockBodyScroll(!minimised);

  const handleToggleMaximise = () => {
    setMaximised((prev) => {
      const next = !prev;
      if (next) {
        requestSafeFullscreen(containerRef.current ?? document.documentElement);
      } else {
        exitSafeFullscreen();
      }
      return next;
    });
  };

  const handleMinimise = () => {
    exitSafeFullscreen();
    setMinimised(true);
  };

  const handleClose = () => {
    exitSafeFullscreen();
    onClose();
  };

  const theme = ACCENT_STYLES[accent];

  return (
    <>
      {/* Minimised Floating Taskbar Pill (keeps game mounted & live in the background!) */}
      {minimised && (
        <div
          className={`fixed bottom-4 right-4 z-[65] flex items-center gap-2.5 rounded-2xl border-[3px] ${theme.dockBorder} bg-white px-3.5 py-2.5 shadow-2xl no-print`}
          role="region"
          aria-label={`${title} minimised game window`}
        >
          <button
            type="button"
            onClick={() => {
              setMinimised(false);
              setMaximised(true);
              requestSafeFullscreen(containerRef.current ?? document.documentElement);
            }}
            className="flex items-center gap-2.5 text-left hover:opacity-85 transition-opacity"
            title="Restore game window"
          >
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white ${theme.headerBg}`}
            >
              <Gamepad2 className="h-5 w-5" />
            </span>
            <div className="min-w-0 pr-1">
              <p className="font-display text-xs sm:text-sm font-extrabold text-[#111827] truncate max-w-[170px]">
                {title}
              </p>
              <p className="font-mono text-[10px] font-bold text-[#475467]">
                Minimised · Tap to Restore
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setMinimised(false);
              setMaximised(true);
              requestSafeFullscreen(containerRef.current ?? document.documentElement);
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-800 hover:bg-blue-50 hover:text-[#2554D4] transition-colors"
            title="Return to full screen"
            aria-label="Return to full screen"
          >
            <Maximize2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white transition-colors"
            title="Close game window"
            aria-label="Close game window"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Active Full-Screen Game Window Overlay (kept mounted with hidden when minimised so score/progress stays intact) */}
      <div
        ref={containerRef}
        className={`fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/65 backdrop-blur-xs no-print transition-all ${
          minimised ? 'hidden' : ''
        } ${maximised ? 'p-0' : 'p-2 sm:p-5'}`}
        role="dialog"
        aria-modal={!minimised}
        aria-label={title}
      >
        <div
          className={`flex flex-col overflow-hidden bg-[#F7F6F2] shadow-2xl transition-all duration-200 ${
            maximised
              ? 'h-dvh w-screen rounded-none border-0'
              : `h-[92dvh] max-h-[92dvh] w-full max-w-6xl rounded-3xl border-[3px] ${theme.border}`
          }`}
        >
          {/* Child Window Title Bar with Minimise, Full Screen/Windowed & Close */}
          <header
            className={`shrink-0 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 sm:px-5 text-white ${theme.headerBg}`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/20 border border-white/30">
                <Gamepad2 className="h-4 w-4 text-white" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-sm sm:text-base font-extrabold leading-tight truncate">
                  {title}
                </h2>
                {subtitle && (
                  <p className="hidden sm:block text-[11px] font-semibold text-white/85 truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Live Game Best & Main Dashboard Total Score in Title Bar */}
              <div className="hidden md:flex items-center gap-1.5 font-mono text-[11px] font-extrabold tabular-nums mr-1">
                <span
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 ${theme.badge}`}
                  title="Your highest score in this game"
                >
                  <Trophy className="h-3.5 w-3.5 text-amber-300" />
                  Best: {gameBestScore}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 ${theme.badge}`}
                  title="Your overall Computing score"
                >
                  <Star className="h-3.5 w-3.5 text-amber-300 fill-amber-300" />
                  Total Score: {mainTotalScore} (Lv {rankLevel})
                </span>
              </div>

              {/* Global Audio Mute Toggle */}
              <button
                type="button"
                disabled={teacherSilentLab}
                onClick={() => magicSoundFx.toggleMuted()}
                className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-extrabold transition-colors ${
                  soundMuted
                    ? 'border-amber-300/70 bg-amber-500/25 text-amber-100'
                    : 'border-white/30 bg-white/15 text-white hover:bg-white/30'
                }`}
                title={
                  teacherSilentLab
                    ? 'Teacher Silent Lab Mode is active — audio muted across the room'
                    : soundMuted
                      ? 'Unmute game sound effects'
                      : 'Mute game sound effects'
                }
                aria-label={soundMuted ? 'Unmute game sound effects' : 'Mute game sound effects'}
              >
                {soundMuted ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline text-[11px]">
                  {teacherSilentLab ? 'Lab Muted' : soundMuted ? 'Muted' : 'Sound'}
                </span>
              </button>

              {/* Minimise Button */}
              <button
                type="button"
                onClick={handleMinimise}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/30 bg-white/15 px-2.5 text-xs font-extrabold text-white hover:bg-white/30 transition-colors"
                title="Minimise game window (keeps your game running)"
                aria-label="Minimise game window"
              >
                <Minus className="h-4 w-4" />
                <span className="hidden sm:inline text-[11px]">Minimise</span>
              </button>

              {/* Full Screen / Windowed Button */}
              <button
                type="button"
                onClick={handleToggleMaximise}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/30 bg-white/15 px-2.5 text-xs font-extrabold text-white hover:bg-white/30 transition-colors"
                title={maximised ? 'Exit full screen' : 'Full screen'}
                aria-label={maximised ? 'Exit full screen' : 'Full screen'}
              >
                {maximised ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline text-[11px]">Window</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline text-[11px]">Full Screen</span>
                  </>
                )}
              </button>

              {/* Close Button */}
              <button
                type="button"
                onClick={handleClose}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/40 bg-rose-600/90 px-2.5 text-xs font-extrabold text-white hover:bg-rose-500 transition-colors"
                title="Close game window"
                aria-label="Close game window"
              >
                <X className="h-4 w-4" />
                <span className="hidden sm:inline text-[11px]">Close</span>
              </button>
            </div>
          </header>

          {/* Scrollable Child Window Content Area with Guaranteed Working Scrollbar */}
          <div
            className="min-h-0 flex-1 overflow-y-scroll overscroll-contain p-3 sm:p-5"
            style={{ scrollbarGutter: 'stable' }}
          >
            <div className="mx-auto max-w-5xl pb-6">{children}</div>
          </div>
        </div>
      </div>
    </>
  );
}
