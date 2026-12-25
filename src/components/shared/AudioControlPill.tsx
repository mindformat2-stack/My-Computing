import { Minus, Plus, Power, ShieldAlert, Volume1, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { magicSoundFx } from '../../utils/magicSoundFx';

interface AudioControlPillProps {
  tone?: 'light' | 'dark';
  compact?: boolean;
  className?: string;
}

/**
 * Accessible Liquid Glass Audio Control Pill + Popover.
 * Provides 1-tap Mute/Unmute, Enable/Disable Sound toggle, Volume Up/Down (+/- 10%),
 * and a live 0-100% slider synced globally across platform UI and all 6 arcade games.
 */
export function AudioControlPill({
  tone = 'light',
  compact = false,
  className = '',
}: AudioControlPillProps) {
  const [open, setOpen] = useState(false);
  const [, setTick] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => magicSoundFx.subscribe(() => setTick((t) => t + 1)), []);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const enabled = magicSoundFx.isEnabled();
  const userMuted = magicSoundFx.isUserMuted();
  const teacherSilent = magicSoundFx.isTeacherSilentLab();
  const volume = magicSoundFx.getVolume();
  const volPct = Math.round(volume * 100);
  const isMuted = magicSoundFx.isMuted();

  const Icon = isMuted ? VolumeX : volume <= 0.5 ? Volume1 : Volume2;

  const isDark = tone === 'dark';

  return (
    <div ref={containerRef} className={`relative shrink-0 ${className}`} data-custom-sfx="true">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={`Sound controls: ${
          teacherSilent
            ? 'Silent Lab active'
            : !enabled
              ? 'Sound disabled'
              : userMuted
                ? 'Muted'
                : `Volume ${volPct}%`
        }`}
        title="Sound & Volume Controls"
        className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 transition-all whitespace-nowrap ${
          compact ? 'min-h-[34px] text-[11px]' : 'min-h-[38px] sm:min-h-[40px] text-xs'
        } font-extrabold ${
          isDark
            ? isMuted
              ? 'border-white/20 bg-white/10 text-slate-200 hover:bg-white/20'
              : 'border-emerald-300/60 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
            : isMuted
              ? 'border-slate-300/80 bg-white/65 text-slate-600 hover:bg-white/85 backdrop-blur-md'
              : 'border-[#2554D4]/30 bg-white/75 text-[#1E3A8A] hover:bg-white/90 backdrop-blur-md shadow-xs'
        }`}
      >
        <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
        <span className="hidden sm:inline font-mono tabular-nums">
          {teacherSilent ? 'Lab' : !enabled ? 'Off' : userMuted ? 'Mute' : `${volPct}%`}
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Sound and volume settings"
          className="absolute right-0 top-full z-[90] mt-2 w-64"
        >
          <div className="liquid-glass-pro rounded-2xl border-2 border-[#2554D4]/30 p-3.5 text-left text-[#111827] shadow-2xl space-y-3">
          <div className="relative z-10 flex items-center justify-between gap-2">
            <div>
              <p className="font-display text-xs font-extrabold text-[#111827]">
                Sound &amp; Volume
              </p>
              <p className="text-[10.5px] font-medium text-[#475467]">
                Platform buttons &amp; all 6 games
              </p>
            </div>
            <span className="font-mono text-xs font-black tabular-nums text-[#2554D4]">
              {isMuted ? '0%' : `${volPct}%`}
            </span>
          </div>

          {teacherSilent && (
            <div className="relative z-10 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50/90 px-2.5 py-2 text-[10.5px] font-semibold text-amber-950">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-700" />
              <span>Teacher Silent Lab Mode is active for this class.</span>
            </div>
          )}

          {/* Enable/Disable Sound + Mute/Unmute */}
          <div className="relative z-10 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                const next = magicSoundFx.toggleEnabled();
                if (next) magicSoundFx.playVolumePreview();
              }}
              className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-extrabold transition-colors ${
                enabled
                  ? 'border-emerald-400 bg-emerald-50/90 text-emerald-900'
                  : 'border-rose-300 bg-rose-50/90 text-rose-800'
              }`}
            >
              <Power className="h-3.5 w-3.5 shrink-0" />
              <span>{enabled ? 'Sound ON' : 'Sound OFF'}</span>
            </button>

            <button
              type="button"
              disabled={!enabled}
              onClick={() => {
                const nextMuted = magicSoundFx.toggleMuted();
                if (!nextMuted) magicSoundFx.playVolumePreview();
              }}
              className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-extrabold transition-colors disabled:opacity-45 ${
                userMuted
                  ? 'border-amber-400 bg-amber-50/90 text-amber-900'
                  : 'border-[#2554D4]/30 bg-white/80 text-[#1E3A8A]'
              }`}
            >
              {userMuted ? <Volume2 className="h-3.5 w-3.5 shrink-0" /> : <VolumeX className="h-3.5 w-3.5 shrink-0" />}
              <span>{userMuted ? 'Unmute' : 'Mute'}</span>
            </button>
          </div>

          {/* Volume Down / Slider / Volume Up */}
          <div className="relative z-10 space-y-1.5">
            <div className="flex items-center justify-between text-[10.5px] font-bold text-[#475467]">
              <span>Volume</span>
              <span className="font-mono tabular-nums">{volPct}%</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Volume down"
                onClick={() => {
                  magicSoundFx.volumeDown(0.1);
                  magicSoundFx.playVolumePreview();
                }}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white/85 text-slate-800 hover:bg-white"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={volPct}
                aria-label="Master volume"
                onChange={(e) => {
                  const pct = Number(e.target.value);
                  if (!enabled && pct > 0) magicSoundFx.setEnabled(true);
                  magicSoundFx.setVolume(pct / 100);
                }}
                onMouseUp={() => magicSoundFx.playVolumePreview()}
                onTouchEnd={() => magicSoundFx.playVolumePreview()}
                className="no-glass h-2 flex-1 cursor-pointer accent-[#2554D4]"
              />
              <button
                type="button"
                aria-label="Volume up"
                onClick={() => {
                  magicSoundFx.volumeUp(0.1);
                  magicSoundFx.playVolumePreview();
                }}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white/85 text-slate-800 hover:bg-white"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          </div>
        </div>
      )}
    </div>
  );
}
