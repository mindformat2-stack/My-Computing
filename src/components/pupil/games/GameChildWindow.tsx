import { Maximize2, Minimize2, Sparkles, Star, Trophy, X } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useEscapeKey } from '../../../hooks/useEscapeKey';
import { AudioControlPill } from '../../shared/AudioControlPill';
import { ErrorBoundary } from '../../shared/ErrorBoundary';
import { GameTelemetryBar } from './GameTelemetryBar';

export type GameWindowAccent = 'blue' | 'green' | 'yellow' | 'red';

const ACCENT_STYLE: Record<
  GameWindowAccent,
  { border: string; stripe: string; badgeBg: string; dot: string }
> = {
  blue: {
    border: 'border-blue-400/40',
    stripe: 'bg-strand-systems',
    badgeBg: 'text-blue-300',
    dot: 'bg-blue-400',
  },
  green: {
    border: 'border-emerald-400/40',
    stripe: 'bg-strand-programming',
    badgeBg: 'text-emerald-300',
    dot: 'bg-emerald-400',
  },
  yellow: {
    border: 'border-amber-400/40',
    stripe: 'bg-strand-data',
    badgeBg: 'text-amber-300',
    dot: 'bg-amber-400',
  },
  red: {
    border: 'border-rose-400/40',
    stripe: 'bg-strand-media',
    badgeBg: 'text-rose-300',
    dot: 'bg-rose-400',
  },
};

/**
 * Full-Viewport Arcade Stage for all 6 Computing Games.
 * Slim header chrome gives maximum screen space to the interactive playing area
 * on both desktop monitors and classroom tablets/phones.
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
}: {
  title: string;
  subtitle?: string;
  accent: GameWindowAccent;
  gameBestScore: number;
  mainTotalScore: number;
  rankLevel: number;
  onClose: () => void;
  children: ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [isNativeFs, setIsNativeFs] = useState(false);

  const style = ACCENT_STYLE[accent];
  useEscapeKey(true, onClose);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onFsChange = () => {
      setIsNativeFs(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('fullscreenchange', onFsChange);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) {
      setIsFullscreen((v) => !v);
      return;
    }
    try {
      if (!document.fullscreenElement && el.requestFullscreen) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      } else {
        setIsFullscreen((v) => !v);
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} Game Window`}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#060B18]/95 ${
        isFullscreen || isNativeFs ? 'p-0' : 'p-2 sm:p-4'
      }`}
    >
      <div
        ref={containerRef}
        className={`relative flex flex-col overflow-hidden bg-[#060B18] shadow-[0_32px_90px_rgba(2,6,23,0.9)] transition-all ${
          isFullscreen || isNativeFs
            ? 'h-full w-full rounded-none border-0'
            : `h-[96vh] w-full max-w-7xl rounded-2xl border-2 ${style.border}`
        }`}
      >
        {/* Top Accent Rail */}
        <div className={`h-1 w-full shrink-0 ${style.stripe}`} />

        {/* Slim Single Arcade Stage Header Bar — maximizes viewport height for the game */}
        <header className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0B1224] px-3 sm:px-4 py-1.5 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot} shadow-[0_0_10px_currentColor]`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="font-display text-sm sm:text-base font-black text-white truncate">
                  {title}
                </h2>
                <span
                  className={`hidden md:inline-flex items-center gap-1 font-mono text-xs font-bold uppercase tracking-wider ${style.badgeBg} shrink-0`}
                >
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Arcade
                </span>
              </div>
              {subtitle && (
                <p className="hidden xl:block text-xs font-medium text-slate-400 truncate max-w-xl">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <GameTelemetryBar
              compact
              items={[
                {
                  label: 'Best',
                  value: gameBestScore,
                  tone: 'amber',
                  icon: <Trophy className="h-3.5 w-3.5 text-amber-300" />,
                },
                {
                  label: 'Total',
                  value: `${mainTotalScore} · Lv${rankLevel}`,
                  tone: 'blue',
                  icon: <Star className="h-3.5 w-3.5 text-blue-300 fill-blue-300" />,
                  hideBelowSm: true,
                },
              ]}
            />

            <div className="flex items-center gap-1.5">
              <AudioControlPill compact />

              <button
                type="button"
                onClick={toggleFullscreen}
                title={isFullscreen || isNativeFs ? 'Windowed Stage' : 'Full Screen Stage'}
                aria-label={isFullscreen || isNativeFs ? 'Exit Full Screen' : 'Enter Full Screen'}
                className="studio-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 text-xs font-bold text-slate-100 hover:bg-white/20"
              >
                {isFullscreen || isNativeFs ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
                <span className="hidden lg:inline">
                  {isFullscreen || isNativeFs ? 'Window' : 'Full'}
                </span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="studio-btn-sm inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 text-xs font-extrabold text-white hover:bg-rose-500 shadow-sm"
              >
                <X className="h-3.5 w-3.5" />
                <span>Close</span>
              </button>
            </div>
          </div>
        </header>

        {/* Full-Viewport Game Stage Canvas */}
        <div className="flex-1 min-h-0 overflow-y-auto bg-[#060B18] px-2 sm:px-3.5 py-2 sm:py-2.5">
          <div className="mx-auto flex min-h-full w-full max-w-[1560px] flex-col">
            <ErrorBoundary>{children}</ErrorBoundary>
          </div>
        </div>
      </div>
    </div>
  );
}
