import { AnimatePresence, motion } from 'motion/react';
import { Minus, Plus, Power, ShieldAlert, Sparkles, Volume1, Volume2, VolumeX, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { magicSoundFx } from '../../utils/magicSoundFx';

interface AudioControlPillProps {
  tone?: 'light' | 'dark';
  compact?: boolean;
  className?: string;
  lang?: 'en' | 'ar';
}

interface PopoverCoords {
  left: number;
  top: number;
  width: number;
  caretLeft: number;
  placedAbove: boolean;
}

const VIEWPORT_MARGIN = 12;
const DESKTOP_POPOVER_WIDTH = 276;
const ESTIMATED_POPOVER_HEIGHT = 256;

/**
 * Accessible Liquid Glass Audio Control Pill + Viewport-Clamped Portaled Popover.
 * Portals into `document.fullscreenElement ?? document.body` at `position: fixed; z-index: 9999`
 * so it is NEVER clipped by `overflow-hidden`, `overflow-x-hidden`, or `sticky z-30` headers
 * on Mobile (320px–430px), Tablet (768px), Desktop (1440px+), or Fullscreen Arcade Games.
 */
export function AudioControlPill({
  tone = 'light',
  compact = false,
  className = '',
  lang = 'en',
}: AudioControlPillProps) {
  const isAr = lang === 'ar';
  const [open, setOpen] = useState(false);
  const [, setTick] = useState(0);
  const [coords, setCoords] = useState<PopoverCoords>({
    left: VIEWPORT_MARGIN,
    top: 72,
    width: DESKTOP_POPOVER_WIDTH,
    caretLeft: 200,
    placedAbove: false,
  });

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => magicSoundFx.subscribe(() => setTick((t) => t + 1)), []);

  const closePopover = useCallback((playCue = false) => {
    setOpen((prev) => {
      if (prev && playCue) {
        magicSoundFx.playHoloCollapse();
      }
      return false;
    });
  }, []);

  const togglePopover = useCallback(() => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        magicSoundFx.playHoloExpand();
      } else {
        magicSoundFx.playHoloCollapse();
      }
      return next;
    });
  }, []);

  const updateCoords = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === 'undefined') return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(DESKTOP_POPOVER_WIDTH, Math.max(220, vw - VIEWPORT_MARGIN * 2));
    const measuredH = popoverRef.current?.offsetHeight || ESTIMATED_POPOVER_HEIGHT;

    const idealLeft = rect.right - width;
    const left = Math.max(VIEWPORT_MARGIN, Math.min(idealLeft, vw - width - VIEWPORT_MARGIN));

    let top = rect.bottom + 10;
    let placedAbove = false;
    if (top + measuredH > vh - VIEWPORT_MARGIN && rect.top - measuredH - 10 >= VIEWPORT_MARGIN) {
      top = rect.top - measuredH - 10;
      placedAbove = true;
    } else {
      top = Math.max(VIEWPORT_MARGIN, Math.min(top, vh - measuredH - VIEWPORT_MARGIN));
    }

    const triggerCenterX = rect.left + rect.width / 2;
    const caretLeft = Math.max(20, Math.min(width - 20, triggerCenterX - left));

    setCoords({ left, top, width, caretLeft, placedAbove });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updateCoords();
    const raf = window.requestAnimationFrame(updateCoords);
    window.addEventListener('resize', updateCoords);
    window.addEventListener('scroll', updateCoords, true);
    document.addEventListener('fullscreenchange', updateCoords);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', updateCoords);
      window.removeEventListener('scroll', updateCoords, true);
      document.removeEventListener('fullscreenchange', updateCoords);
    };
  }, [open, updateCoords]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      closePopover(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closePopover(true);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, closePopover]);

  const enabled = magicSoundFx.isEnabled();
  const userMuted = magicSoundFx.isUserMuted();
  const teacherSilent = magicSoundFx.isTeacherSilentLab();
  const volume = magicSoundFx.getVolume();
  const volPct = Math.round(volume * 100);
  const isMuted = magicSoundFx.isMuted();
  const Icon = isMuted ? VolumeX : volume <= 0.5 ? Volume1 : Volume2;
  const isDark = tone === 'dark';

  const labels = isAr
    ? {
        title: 'الصوت ومستوى الصوت',
        subtitle: 'نغمات هادئة وجميع الألعاب الست',
        triggerTitle: 'التحكم بالصوت ومستوى الصوت',
        dialogAria: 'إعدادات الصوت ومستوى الصوت',
        closeAria: 'إغلاق إعدادات الصوت',
        silentLabBanner: 'وضع المختبر الصامت مفعّل لهذا الصف من المعلم.',
        soundOn: 'الصوت مفعّل',
        soundOff: 'الصوت متوقف',
        mute: 'كتم',
        unmute: 'إلغاء الكتم',
        masterVolume: 'مستوى الصوت الرئيسي',
        volumeDown: 'خفض مستوى الصوت',
        volumeUp: 'رفع مستوى الصوت',
        previewChime: 'معاينة نغمة هادئة',
        pillLab: 'صامت',
        pillOff: 'مغلق',
        pillMute: 'كتم',
        statusText: teacherSilent
          ? 'المختبر الصامت مفعّل'
          : !enabled
            ? 'الصوت متوقف'
            : userMuted
              ? 'مكتوم'
              : `مستوى الصوت ${volPct}%`,
      }
    : {
        title: 'Sound & Volume',
        subtitle: 'Calm spatial chimes & all 6 games',
        triggerTitle: 'Sound & Volume Controls',
        dialogAria: 'Sound and volume settings',
        closeAria: 'Close sound controls',
        silentLabBanner: 'Teacher Silent Lab Mode is active for this class.',
        soundOn: 'Sound ON',
        soundOff: 'Sound OFF',
        mute: 'Mute',
        unmute: 'Unmute',
        masterVolume: 'Master Volume',
        volumeDown: 'Volume down',
        volumeUp: 'Volume up',
        previewChime: 'Preview Calm Chime',
        pillLab: 'Lab',
        pillOff: 'Off',
        pillMute: 'Mute',
        statusText: teacherSilent
          ? 'Silent Lab active'
          : !enabled
            ? 'Sound disabled'
            : userMuted
              ? 'Muted'
              : `Volume ${volPct}%`,
      };

  const portalRoot =
    typeof document !== 'undefined'
      ? ((document.fullscreenElement as HTMLElement | null) ?? document.body)
      : null;

  return (
    <div className={`relative shrink-0 ${className}`} data-custom-sfx="true">
      <button
        ref={triggerRef}
        type="button"
        onClick={togglePopover}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`${labels.triggerTitle}: ${labels.statusText}`}
        title={labels.triggerTitle}
        className={`${
          compact
            ? 'h-10 w-10 px-0 sm:h-9 sm:w-auto sm:px-2.5'
            : 'studio-btn-md px-3'
        } inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs transition-all active:scale-[0.97] whitespace-nowrap font-extrabold shrink-0 ${
          isDark
            ? isMuted
              ? 'border-white/25 bg-white/10 text-slate-200 hover:bg-white/20'
              : 'border-emerald-300/60 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
            : isMuted
              ? 'border-slate-300/80 dark:border-slate-700 bg-white/70 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 backdrop-blur-md'
              : 'border-strand-systems/30 dark:border-blue-700/60 bg-white/80 dark:bg-slate-800/85 text-strand-systems-deep dark:text-blue-200 hover:bg-white dark:hover:bg-slate-700 backdrop-blur-md shadow-xs'
        }`}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span className="hidden sm:inline font-mono tabular-nums">
          {teacherSilent
            ? labels.pillLab
            : !enabled
              ? labels.pillOff
              : userMuted
                ? labels.pillMute
                : <span dir="ltr">{`${volPct}%`}</span>}
        </span>
      </button>

      {portalRoot &&
        createPortal(
          <AnimatePresence>
            {open && (
              <div
                ref={popoverRef}
                role="dialog"
                dir={isAr ? 'rtl' : 'ltr'}
                lang={lang}
                aria-label={labels.dialogAria}
                data-custom-sfx="true"
                style={{
                  position: 'fixed',
                  left: coords.left,
                  top: coords.top,
                  width: coords.width,
                  zIndex: 9999,
                  maxHeight: `calc(100dvh - ${VIEWPORT_MARGIN * 2}px)`,
                }}
                className="overflow-visible"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: coords.placedAbove ? 8 : -8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: coords.placedAbove ? 6 : -6 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="relative"
                >
                  {/* Anchored Pointer Caret tracking the Sound button center */}
                  <span
                    aria-hidden="true"
                    style={{ left: coords.caretLeft }}
                    className={`pointer-events-none absolute -translate-x-1/2 h-3 w-3 rotate-45 border-strand-systems/35 bg-white dark:bg-slate-900 ${
                      coords.placedAbove
                        ? '-bottom-[6px] border-r-2 border-b-2'
                        : '-top-[6px] border-l-2 border-t-2'
                    }`}
                  />

                  {/* Inner Opaque Popover Card (theme-aware light & dark surface, zero hero bleed-through on mobile) */}
                  <div
                    className={`overflow-y-auto max-h-[calc(100dvh-24px)] rounded-2xl border-2 border-strand-systems/30 bg-white/[0.98] dark:bg-slate-900/[0.98] backdrop-blur-2xl p-3.5 ${
                      isAr ? 'text-right' : 'text-left'
                    } text-ink-primary shadow-[0_24px_60px_rgba(15,23,42,0.34)] space-y-3`}
                  >
                    <div className="relative z-10 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-display text-sm font-extrabold text-ink-primary leading-tight">
                          {labels.title}
                        </p>
                        <p className="text-xs font-medium text-ink-secondary">
                          {labels.subtitle}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono text-xs font-black tabular-nums text-strand-systems" dir="ltr">
                          {isMuted ? '0%' : `${volPct}%`}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            closePopover(true);
                            triggerRef.current?.focus();
                          }}
                          aria-label={labels.closeAria}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white/75 dark:bg-slate-800/80 text-slate-500 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 hover:text-ink-primary dark:hover:text-white transition-colors"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {teacherSilent && (
                      <div className="relative z-10 flex items-start gap-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/90 dark:bg-amber-950/50 px-2.5 py-2 text-xs font-semibold text-amber-950 dark:text-amber-100">
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" />
                        <span>{labels.silentLabBanner}</span>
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
                        className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
                          enabled
                            ? 'border-emerald-400 dark:border-emerald-700 bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                            : 'border-red-300 dark:border-red-800 bg-strand-media-tint/90 dark:bg-red-950/40 text-strand-media-deep dark:text-red-200'
                        }`}
                      >
                        <Power className="h-3.5 w-3.5 shrink-0" />
                        <span>{enabled ? labels.soundOn : labels.soundOff}</span>
                      </button>

                      <button
                        type="button"
                        disabled={!enabled}
                        onClick={() => {
                          const nextMuted = magicSoundFx.toggleMuted();
                          if (!nextMuted) magicSoundFx.playVolumePreview();
                        }}
                        className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition-colors disabled:opacity-45 ${
                          userMuted
                            ? 'border-amber-400 dark:border-amber-700 bg-amber-50/90 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
                            : 'border-strand-systems/30 dark:border-blue-700/70 bg-white/80 dark:bg-slate-800/85 text-strand-systems-deep dark:text-blue-200'
                        }`}
                      >
                        {userMuted ? (
                          <Volume2 className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <VolumeX className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>{userMuted ? labels.unmute : labels.mute}</span>
                      </button>
                    </div>

                    {/* Volume Down / Slider / Volume Up */}
                    <div className="relative z-10 space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold text-ink-secondary">
                        <span>{labels.masterVolume}</span>
                        <span className="font-mono tabular-nums" dir="ltr">{volPct}%</span>
                      </div>
                      <div className="flex items-center gap-1.5" dir="ltr">
                        <button
                          type="button"
                          aria-label={labels.volumeDown}
                          onClick={() => {
                            magicSoundFx.volumeDown(0.1);
                            magicSoundFx.playVolumePreview();
                          }}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white/85 dark:bg-slate-800/85 text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-700 transition-colors"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={volPct}
                          aria-label={labels.masterVolume}
                          onChange={(e) => {
                            const pct = Number(e.target.value);
                            if (!enabled && pct > 0) magicSoundFx.setEnabled(true);
                            magicSoundFx.setVolume(pct / 100);
                          }}
                          onMouseUp={() => magicSoundFx.playVolumePreview()}
                          onTouchEnd={() => magicSoundFx.playVolumePreview()}
                          className="no-glass h-2 flex-1 cursor-pointer accent-strand-systems"
                        />
                        <button
                          type="button"
                          aria-label={labels.volumeUp}
                          onClick={() => {
                            magicSoundFx.volumeUp(0.1);
                            magicSoundFx.playVolumePreview();
                          }}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white/85 dark:bg-slate-800/85 text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-700 transition-colors"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* One-tap Futuristic & Calm Chime Audition */}
                    <button
                      type="button"
                      disabled={isMuted}
                      onClick={() => magicSoundFx.playVolumePreview()}
                      className="studio-btn-md relative z-10 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-strand-systems/25 dark:border-blue-700/70 bg-blue-50/80 dark:bg-blue-950/50 px-3 text-xs font-extrabold text-strand-systems-deep dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors disabled:opacity-45"
                    >
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-strand-systems dark:text-blue-300" />
                      <span>{labels.previewChime}</span>
                    </button>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          portalRoot
        )}
    </div>
  );
}
