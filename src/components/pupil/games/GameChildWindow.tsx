import {
  Gamepad2,
  Maximize2,
  Minimize2,
  Minus,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { AudioControlPill } from '../../shared/AudioControlPill';
import { GameTelemetryBar } from './GameTelemetryBar';

export type GameWindowAccent = 'green' | 'blue' | 'yellow' | 'red';

interface GameChildWindowProps {
  title: string;
  subtitle?: string;
  accent?: GameWindowAccent;
  gameBestScore: number;
  mainTotalScore: number;
  rankLevel: number;
  onClose: () => void;
  children: ReactNode;
}

const ACCENT_TOP_BAR: Record<GameWindowAccent, string> = {
  green: 'border-b-emerald-500/45',
  blue: 'border-b-sky-500/45',
  yellow: 'border-b-amber-400/45',
  red: 'border-b-rose-500/45',
};

const ACCENT_ICON_BG: Record<GameWindowAccent, string> = {
  green: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  blue: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
  yellow: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
  red: 'bg-rose-500/20 text-rose-300 border-rose-400/40',
};

/**
 * Full-viewport #060B18 dark arcade stage (max-w-7xl) with compact single
 * header bar, non-interactive <dl> telemetry, and uniform 36px window controls.
 */
export function GameChildWindow({
  title,
  subtitle,
  accent = 'blue',
  gameBestScore,
  mainTotalScore,
  rankLevel,
  onClose,
  children,
}: GameChildWindowProps) {
  const [minimised, setMinimised] = useState(false);
  const [fullViewport, setFullViewport] = useState(true);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    if (!minimised) {
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [minimised]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && e.shiftKey) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const toggleFullscreenMode = () => {
    const next = !fullViewport;
    setFullViewport(next);
    if (next) {
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          void document.documentElement.requestFullscreen().catch(() => {});
        }
      } catch {
        // Ignore restricted iframe fullscreen rejections
      }
    } else if (document.fullscreenElement && document.exitFullscreen) {
      void document.exitFullscreen().catch(() => {});
    }
  };

  if (minimised) {
    return (
      <div className="fixed bottom-4 right-4 z-[85] max-w-[92vw]">
        <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-[#060B18]/95 px-3.5 py-2.5 text-white shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${ACCENT_ICON_BG[accent]}`}
            >
              <Gamepad2 className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-extrabold text-white truncate">{title}</p>
              <p className="font-mono text-xs text-slate-400">Paused in dock</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMinimised(false)}
              className="studio-btn-sm inline-flex items-center gap-1.5 rounded-xl bg-strand-systems px-3 text-xs font-extrabold text-white hover:bg-strand-systems-deep"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Resume</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close game window"
              className="studio-btn-sm inline-flex w-9 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-slate-200 hover:bg-rose-500/25 hover:text-rose-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} arcade window`}
      className={`fixed inset-0 z-[80] flex flex-col bg-[#060B18] text-white ${
        fullViewport ? 'p-0' : 'p-2 sm:p-4 bg-[#060B18]/90 backdrop-blur-md'
      }`}
    >
      <div
        className={`flex h-full w-full flex-col overflow-hidden bg-[#060B18] ${
          fullViewport
            ? ''
            : 'mx-auto max-w-7xl rounded-3xl border border-white/15 shadow-[0_24px_80px_rgba(2,6,23,0.9)]'
        }`}
      >
        {/* Compact Single Header Bar with Non-Interactive <dl> Telemetry & Uniform 36px Controls */}
        <header
          className={`shrink-0 border-b ${ACCENT_TOP_BAR[accent]} bg-[#091124]/95 px-3 sm:px-5 py-2.5 backdrop-blur-md`}
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${ACCENT_ICON_BG[accent]}`}
                aria-hidden="true"
              >
                <Gamepad2 className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-sm sm:text-base font-black text-white truncate">
                  {title}
                </h2>
                {subtitle && (
                  <p className="hidden md:block text-xs text-slate-400 truncate max-w-md">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 sm:gap-4">
              <GameTelemetryBar
                compact
                items={[
                  {
                    label: 'Best',
                    value: gameBestScore,
                    tone: 'emerald',
                    icon: <Trophy className="h-3.5 w-3.5 text-amber-300" />,
                  },
                  {
                    label: 'Total',
                    value: `${mainTotalScore} · Lv ${rankLevel}`,
                    tone: 'blue',
                    icon: <Star className="h-3.5 w-3.5 text-sky-300 fill-sky-300" />,
                    hideBelowSm: true,
                  },
                ]}
              />

              <div className="flex items-center gap-1.5 shrink-0">
                <AudioControlPill compact />
                <button
                  type="button"
                  onClick={() => setMinimised(true)}
                  aria-label="Minimise game window"
                  title="Minimise to corner dock"
                  className="studio-btn-sm inline-flex w-9 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-slate-200 hover:bg-white/16 hover:text-white"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={toggleFullscreenMode}
                  aria-label={fullViewport ? 'Switch to windowed stage' : 'Expand full screen'}
                  title={fullViewport ? 'Windowed stage' : 'Full viewport stage'}
                  className="studio-btn-sm hidden sm:inline-flex w-9 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-slate-200 hover:bg-white/16 hover:text-white"
                >
                  {fullViewport ? (
                    <Minimize2 className="h-4 w-4" />
                  ) : (
                    <Maximize2 className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close game and return to hub"
                  className="studio-btn-sm inline-flex items-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/18 px-3 text-xs font-extrabold text-rose-100 hover:bg-rose-500/30"
                >
                  <X className="h-4 w-4" />
                  <span className="hidden sm:inline">Close</span>
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Full-Viewport Dark Arcade Stage Container */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 bg-[radial-gradient(circle_at_20%_0%,rgba(37,84,212,0.16),transparent_42%),radial-gradient(circle_at_85%_10%,rgba(15,139,109,0.14),transparent_42%),#060B18]">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </div>
      </div>
    </div>
  );
}
