import type { ReactNode } from 'react';

export type GameTelemetryAccent = 'blue' | 'emerald' | 'amber' | 'rose' | 'neutral';

export interface GameTelemetryItem {
  id?: string;
  label: string;
  value: ReactNode;
  accent?: GameTelemetryAccent;
  icon?: ReactNode;
  hideOnMobile?: boolean;
}

interface GameTelemetryBarProps {
  items: GameTelemetryItem[];
  tone?: 'dark' | 'light';
  compact?: boolean;
  className?: string;
}

const DARK_ACCENT: Record<GameTelemetryAccent, string> = {
  blue: 'text-sky-300',
  emerald: 'text-emerald-300',
  amber: 'text-amber-300',
  rose: 'text-rose-300',
  neutral: 'text-white',
};

const LIGHT_ACCENT: Record<GameTelemetryAccent, string> = {
  blue: 'text-[#1E3A8A]',
  emerald: 'text-strand-programming-deep',
  amber: 'text-strand-data-deep',
  rose: 'text-strand-media-deep',
  neutral: 'text-ink-primary',
};

/**
 * Strictly non-interactive telemetry readout strip for games and arcade headers.
 * Uses clean stacked micro-label + tabular value typography separated by subtle
 * hairlines (no button borders, shadows, or hover states) so pupils instantly
 * distinguish read-only stats from clickable action buttons.
 */
export function GameTelemetryBar({
  items,
  tone = 'dark',
  compact = false,
  className = '',
}: GameTelemetryBarProps) {
  const isDark = tone === 'dark';

  return (
    <dl
      className={`pointer-events-none select-none inline-flex flex-wrap items-center rounded-xl ${
        isDark
          ? 'bg-slate-950/60 divide-x divide-white/12'
          : 'bg-slate-100/80 divide-x divide-slate-300/70'
      } ${compact ? 'px-1.5 py-0.5' : 'px-2 py-1'} ${className}`}
    >
      {items.map((item, idx) => {
        const valueColor = isDark
          ? DARK_ACCENT[item.accent ?? 'neutral']
          : LIGHT_ACCENT[item.accent ?? 'neutral'];

        return (
          <div
            key={item.id ?? `${item.label}-${idx}`}
            className={`${item.hideOnMobile ? 'hidden sm:flex' : 'flex'} flex-col justify-center leading-none ${
              compact ? 'px-2.5 py-0.5' : 'px-3 py-0.5'
            }`}
          >
            <dt
              className={`font-mono text-xs font-bold uppercase tracking-[0.08em] ${
                isDark ? 'text-slate-300/85' : 'text-slate-600'
              }`}
            >
              {item.label}
            </dt>
            <dd
              className={`mt-0.5 inline-flex items-center gap-1 font-mono font-extrabold tabular-nums ${
                compact ? 'text-xs' : 'text-[13px] sm:text-sm'
              } ${valueColor}`}
            >
              {item.icon}
              <span>{item.value}</span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export interface FloatingScorePopupItem {
  id: number;
  text: string;
  xPct: number;
  yPct: number;
  tone?: 'emerald' | 'amber' | 'rose' | 'sky';
}

const POPUP_COLORS: Record<NonNullable<FloatingScorePopupItem['tone']>, string> = {
  emerald: 'text-emerald-300 drop-shadow-[0_2px_10px_rgba(16,185,129,0.75)]',
  amber: 'text-amber-300 drop-shadow-[0_2px_10px_rgba(245,158,11,0.75)]',
  rose: 'text-rose-300 drop-shadow-[0_2px_10px_rgba(244,63,94,0.75)]',
  sky: 'text-sky-300 drop-shadow-[0_2px_10px_rgba(56,189,248,0.75)]',
};

/**
 * Lightweight animated floating score/feedback popups inside arcade arenas.
 */
export function FloatingScorePopups({ items }: { items: FloatingScorePopupItem[] }) {
  if (items.length === 0) return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 z-30 overflow-hidden"
    >
      {items.map((p) => (
        <span
          key={p.id}
          style={{ left: `${p.xPct}%`, top: `${p.yPct}%` }}
          className={`absolute -translate-x-1/2 -translate-y-1/2 font-display text-sm sm:text-base font-black tracking-tight animate-bounce ${
            POPUP_COLORS[p.tone ?? 'amber']
          }`}
        >
          {p.text}
        </span>
      ))}
    </div>
  );
}

interface GameOverlayCardProps {
  badge?: string;
  title: string;
  description: string;
  icon?: ReactNode;
  accent?: 'emerald' | 'blue' | 'amber' | 'rose';
  stats?: Array<{ label: string; value: string | number; accent?: GameTelemetryAccent }>;
  primaryLabel: string;
  primaryIcon?: ReactNode;
  onPrimary: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

const OVERLAY_BORDER: Record<NonNullable<GameOverlayCardProps['accent']>, string> = {
  emerald: 'border-emerald-400/75',
  blue: 'border-sky-400/75',
  amber: 'border-amber-300/75',
  rose: 'border-rose-400/80',
};

/**
 * Unified high-contrast Start Briefing / Paused / End-of-Round overlay card for all 6 games.
 */
export function GameOverlayCard({
  badge,
  title,
  description,
  icon,
  accent = 'emerald',
  stats,
  primaryLabel,
  primaryIcon,
  onPrimary,
  secondaryLabel,
  onSecondary,
}: GameOverlayCardProps) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#040812]/80 backdrop-blur-sm p-3 sm:p-5">
      <div
        className={`w-full max-w-md rounded-2xl border-2 ${OVERLAY_BORDER[accent]} bg-[#0D1528]/96 p-5 sm:p-6 text-center space-y-3.5 text-white shadow-[0_24px_64px_rgba(0,0,0,0.65)]`}
      >
        {icon && (
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-white/10">
            {icon}
          </div>
        )}
        <div className="space-y-1">
          {badge && (
            <p className="font-mono text-xs font-extrabold uppercase tracking-[0.14em] text-amber-300">
              {badge}
            </p>
          )}
          <h3 className="font-display text-xl sm:text-2xl font-black text-white leading-tight">
            {title}
          </h3>
        </div>

        {stats && stats.length > 0 && (
          <div className="flex justify-center">
            <GameTelemetryBar
              tone="dark"
              items={stats.map((s) => ({
                label: s.label,
                value: s.value,
                accent: s.accent ?? 'emerald',
              }))}
              className="border border-white/10"
            />
          </div>
        )}

        <p className="text-xs sm:text-[13px] text-slate-200 leading-relaxed">{description}</p>

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onPrimary}
            className="aaa-bevel-btn aaa-btn-green px-5 text-sm"
          >
            {primaryIcon}
            <span>{primaryLabel}</span>
          </button>
          {secondaryLabel && onSecondary && (
            <button
              type="button"
              onClick={onSecondary}
              className="studio-btn-secondary studio-btn-lg border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
