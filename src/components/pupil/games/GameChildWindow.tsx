import {
  Gamepad2,
  Maximize2,
  Minimize2,
  Minus,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useLockBodyScroll } from '../../../hooks/useLockBodyScroll';
import { exitSafeFullscreen, requestSafeFullscreen } from '../../../utils/gameTopicFilter';
import { AudioControlPill } from '../../shared/AudioControlPill';
import { GameTelemetryBar } from './GameTelemetryBar';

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
  }
> = {
  blue: {
    headerBg: 'bg-gradient-to-r from-[#13296B] via-[#1D46B8] to-[#13296B]',
    border: 'border-strand-systems',
    dockBorder: 'border-strand-systems',
  },
  green: {
    headerBg: 'bg-gradient-to-r from-[#064536] via-strand-programming to-[#064536]',
    border: 'border-strand-programming',
    dockBorder: 'border-strand-programming',
  },
  yellow: {
    headerBg: 'bg-gradient-to-r from-[#6B3E07] via-[#B46E0F] to-[#6B3E07]',
    border: 'border-strand-data',
    dockBorder: 'border-strand-data',
  },
  red: {
    headerBg: 'bg-gradient-to-r from-[#6E1712] via-[#C63D24] to-[#6E1712]',
    border: 'border-strand-media',
    dockBorder: 'border-strand-media',
  },
};

/**
 * Full-Viewport Dark Arcade Game Window with a single compact 52px chrome bar,
 * non-interactive GameTelemetryBar stats (separated cleanly from window controls),
 * Minimise (keeps live game mounted), Full Screen / Windowed toggle, and Close.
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
  const [maximised, setMaximised] = useState(true);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    requestSafeFullscreen(containerRef.current ?? document.documentElement);
    return () => {
      exitSafeFullscreen();
    };
  }, []);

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
      {minimised && (
        <div
          className={`fixed bottom-4 right-4 z-[65] flex items-center gap-2 rounded-2xl border-2 ${theme.dockBorder} bg-[#0D1528] px-3 py-2 text-white shadow-2xl no-print`}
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
            className="flex items-center gap-2 text-left hover:opacity-85 transition-opacity"
            title="Restore game window"
          >
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white ${theme.headerBg}`}
            >
              <Gamepad2 className="h-5 w-5" />
            </span>
            <div className="min-w-0 pr-1">
              <p className="font-display text-xs sm:text-sm font-extrabold text-white truncate max-w-[170px]">
                {title}
              </p>
              <p className="font-mono text-xs font-bold text-slate-300">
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
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20 transition-colors"
            title="Return to full screen"
            aria-label="Return to full screen"
          >
            <Maximize2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-400/40 bg-strand-media/80 text-white hover:bg-strand-media transition-colors"
            title="Close game window"
            aria-label="Close game window"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div
        ref={containerRef}
        className={`fixed inset-0 z-[60] flex items-center justify-center bg-[#03060E]/85 backdrop-blur-sm no-print transition-all ${
          minimised ? 'hidden' : ''
        } ${maximised ? 'p-0' : 'p-2 sm:p-4'}`}
        role="dialog"
        aria-modal={!minimised}
        aria-label={title}
      >
        <div
          className={`flex flex-col overflow-hidden bg-[#060B18] text-white shadow-2xl transition-all duration-200 ${
            maximised
              ? 'h-dvh w-screen rounded-none border-0'
              : `h-[94dvh] max-h-[94dvh] w-full max-w-7xl rounded-2xl border-2 ${theme.border}`
          }`}
        >
          {/* Single Compact Full-Viewport Arcade Header */}
          <header
            className={`shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-4 text-white border-b border-white/15 ${theme.headerBg}`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/18 border border-white/25">
                <Gamepad2 className="h-4 w-4 text-white" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-sm font-extrabold leading-tight truncate">
                  {title}
                </h2>
                {subtitle && (
                  <p className="hidden lg:block text-xs font-medium text-white/85 truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Plain non-interactive telemetry readouts (clearly distinct from buttons) */}
              <GameTelemetryBar
                tone="dark"
                compact
                className="hidden md:inline-flex mr-1"
                items={[
                  {
                    label: 'Best',
                    value: gameBestScore,
                    accent: 'amber',
                    icon: <Trophy className="h-3 w-3 text-amber-300" />,
                  },
                  {
                    label: `Total · Lv ${rankLevel}`,
                    value: mainTotalScore,
                    accent: 'blue',
                    icon: <Star className="h-3 w-3 text-amber-300 fill-amber-300" />,
                  },
                ]}
              />

              <AudioControlPill tone="dark" compact />

              <div className="flex items-center gap-1.5 pl-1 border-l border-white/20">
                <button
                  type="button"
                  onClick={handleMinimise}
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-white/28 bg-white/14 px-2.5 text-xs font-bold text-white hover:bg-white/26 transition-colors whitespace-nowrap"
                  title="Minimise game window (keeps your game running)"
                  aria-label="Minimise game window"
                >
                  <Minus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline text-xs">Minimise</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleMaximise}
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-white/28 bg-white/14 px-2.5 text-xs font-bold text-white hover:bg-white/26 transition-colors whitespace-nowrap"
                  title={maximised ? 'Exit full screen' : 'Full screen'}
                  aria-label={maximised ? 'Exit full screen' : 'Full screen'}
                >
                  {maximised ? (
                    <>
                      <Minimize2 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline text-xs">Window</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline text-xs">Full Screen</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleClose}
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-rose-300/45 bg-[#D93F26] px-2.5 text-xs font-bold text-white hover:bg-[#B8321C] transition-colors whitespace-nowrap"
                  title="Close game window"
                  aria-label="Close game window"
                >
                  <X className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline text-xs">Close</span>
                </button>
              </div>
            </div>
          </header>

          {/* Full-Bleed Responsive Dark Arcade Playing Area */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 sm:p-3">
            <div className="mx-auto w-full max-w-7xl min-h-full flex flex-col justify-start">
              {children}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
