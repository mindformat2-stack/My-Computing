import { useEffect, useMemo, useRef, useState } from 'react';
import { X, Play, Sparkles, Film } from 'lucide-react';
import {
  BITBOT_FRAME_COUNT,
  bitBotFullSrc,
  bitBotSeqSrc,
  pickBitBotPraise,
  type BitBotSequenceId,
} from './BitBotBottomWalker';

type StudioTab = 'demo' | 'walk' | 'grapple' | 'jetpack' | 'peek' | 'gifs';
type BackdropMode = 'transparent' | 'cream' | 'dark';

const SEQ_META: Record<
  BitBotSequenceId,
  { title: string; subtitle: string; baseMs: number; gif: string }
> = {
  walk: {
    title: 'Walk (24)',
    subtitle: 'Calm 24-frame alternating stride cycle',
    baseMs: 82,
    gif: '/assets/animated-frames/bitbot-full/bitbot-walk-preview.gif',
  },
  grapple: {
    title: 'Wire Hook (24)',
    subtitle: 'Spider-Man metal wire & silver hook swing',
    baseMs: 90,
    gif: '/assets/animated-frames/bitbot-full/bitbot-grapple-preview.gif',
  },
  jetpack: {
    title: 'Jetpack (24)',
    subtitle: 'Boost up top edge → glide → descend other side',
    baseMs: 92,
    gif: '/assets/animated-frames/bitbot-full/bitbot-jetpack-preview.gif',
  },
  peek: {
    title: 'Hide / Show (24)',
    subtitle: 'Calmly appear, wave hello, and fade away',
    baseMs: 110,
    gif: '/assets/animated-frames/bitbot-full/bitbot-peek-preview.gif',
  },
};

export interface BitBotPreviewModalProps {
  studentName?: string;
}

/**
 * Mobile-friendly showcase studio where the user can inspect ALL four 24-frame
 * BitBot movements (Walk, Wire-Hook Swing, Jetpack Flight, Appear/Hide) plus a
 * live miniature page-edge Demo Reel before deciding where & when to deploy each.
 */
export function BitBotPreviewModal({ studentName }: BitBotPreviewModalProps = {}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<StudioTab>('demo');
  const [backdrop, setBackdrop] = useState<BackdropMode>('transparent');
  const [speedMult, setSpeedMult] = useState<number>(1);
  const [singleIdx, setSingleIdx] = useState<number | null>(null);
  const [frameIdx, setFrameIdx] = useState(0);
  const [demoSeq, setDemoSeq] = useState<BitBotSequenceId>('walk');
  const [demoPraise, setDemoPraise] = useState(() => pickBitBotPraise(studentName));
  const stepRef = useRef(0);

  useEffect(() => {
    setDemoPraise(pickBitBotPraise(studentName));
  }, [studentName]);

  // Preload all 96 frames (4 x 24) when studio opens
  useEffect(() => {
    if (!open) return;
    (['walk', 'grapple', 'jetpack', 'peek'] as const).forEach((seq) => {
      for (let i = 0; i < BITBOT_FRAME_COUNT; i += 1) {
        const pre = new Image();
        pre.src = bitBotSeqSrc(seq, i);
      }
    });
  }, [open]);

  // Playback loop for both Demo Reel (all 4 x 24 frames back-to-back) and individual movement tabs
  useEffect(() => {
    if (!open || tab === 'gifs' || singleIdx !== null) return undefined;
    let timer = 0;
    const order: BitBotSequenceId[] = ['walk', 'grapple', 'jetpack', 'peek'];
    stepRef.current = 0;

    const tick = () => {
      if (tab === 'demo') {
        const total = order.length * BITBOT_FRAME_COUNT;
        const pos = stepRef.current % total;
        const seqPos = Math.floor(pos / BITBOT_FRAME_COUNT);
        const fPos = pos % BITBOT_FRAME_COUNT;
        const seqId = order[seqPos];
        setDemoSeq(seqId);
        setFrameIdx(fPos);
        if (seqId === 'peek' && fPos === 6) {
          setDemoPraise((prev) => pickBitBotPraise(studentName, prev));
        }
        stepRef.current += 1;
        timer = window.setTimeout(tick, Math.max(45, Math.round(SEQ_META[seqId].baseMs * speedMult)));
      } else {
        const fPos = stepRef.current % BITBOT_FRAME_COUNT;
        setFrameIdx(fPos);
        stepRef.current += 1;
        timer = window.setTimeout(tick, Math.max(45, Math.round(SEQ_META[tab].baseMs * speedMult)));
      }
    };
    tick();
    return () => window.clearTimeout(timer);
  }, [open, tab, speedMult, singleIdx, studentName]);

  const activeSeq: BitBotSequenceId = tab === 'demo' || tab === 'gifs' ? demoSeq : tab;
  const shownIdx = singleIdx ?? frameIdx;
  const shownSrc = bitBotSeqSrc(activeSeq, shownIdx);

  const stageBgClass = useMemo(() => {
    if (backdrop === 'cream') return 'bg-[#f7eedd] border-[#e7d5b5]';
    if (backdrop === 'dark') {
      return 'bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 border-slate-700';
    }
    return 'bg-gradient-to-br from-blue-100 via-white to-amber-50 border-blue-200 dark:from-slate-900 dark:via-slate-950 dark:to-blue-950 dark:border-slate-700';
  }, [backdrop]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Preview all BitBot movements"
        className="no-print fixed bottom-20 right-3 lg:bottom-4 lg:right-4 z-40 flex min-h-[44px] items-center gap-2 rounded-full border border-blue-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 pl-1.5 pr-4 py-1 text-sm font-extrabold text-slate-900 dark:text-slate-100 shadow-[0_10px_28px_rgba(29,78,216,0.22)] backdrop-blur-md active:scale-95 transition-transform"
      >
        <img
          src={bitBotFullSrc('wave')}
          alt="BitBot"
          loading="lazy"
          decoding="async"
          className="h-9 w-9 rounded-full bg-blue-100 object-contain"
        />
        <span>BitBot</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="BitBot 24-Frame Movement Studio"
          className="no-print fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h2 className="text-base font-black text-slate-900">BitBot Movement Studio</h2>
                <p className="text-xs font-medium text-slate-600">
                  4 movements × 24 frames each · Preview before choosing schedule
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close studio"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pb-6 pt-3.5">
              {/* Navigation tabs for all 4 movements + Demo Reel + GIFs */}
              <div className="mb-3 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                {(
                  [
                    ['demo', 'Demo All', Film],
                    ['walk', 'Walk', Play],
                    ['grapple', 'Wire Hook', Play],
                    ['jetpack', 'Jetpack', Play],
                    ['peek', 'Hide/Show', Play],
                    ['gifs', 'GIFs', Sparkles],
                  ] as const
                ).map(([key, label, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setSingleIdx(null);
                      setFrameIdx(0);
                      stepRef.current = 0;
                      setTab(key);
                    }}
                    className={`flex min-h-[44px] items-center justify-center gap-1 rounded-xl border px-1.5 text-xs font-bold transition ${
                      tab === key
                        ? 'border-blue-700 bg-blue-700 text-white'
                        : 'border-slate-200 bg-white text-slate-800'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {tab === 'gifs' ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(['walk', 'grapple', 'jetpack', 'peek'] as const).map((seq) => (
                    <div
                      key={seq}
                      className="rounded-2xl border border-slate-200 bg-gradient-to-br from-blue-50 to-amber-50 p-2.5 text-center"
                    >
                      <p className="mb-1.5 text-xs font-black text-slate-900">
                        {SEQ_META[seq].title}
                      </p>
                      <img
                        src={SEQ_META[seq].gif}
                        alt={SEQ_META[seq].title}
                        loading="lazy"
                        decoding="async"
                        className="mx-auto aspect-square w-full max-w-[210px] rounded-xl object-contain"
                      />
                      <p className="mt-1.5 text-xs font-medium text-slate-600">
                        {SEQ_META[seq].subtitle}
                      </p>
                    </div>
                  ))}
                  <p className="sm:col-span-2 text-center text-xs font-semibold text-slate-600">
                    Long-press any GIF on your phone to save or share.
                  </p>
                </div>
              ) : (
                <>
                  {/* Main Preview Stage showing a miniature mock "page card" behind/over BitBot! */}
                  <div
                    className={`relative flex min-h-[290px] flex-col items-center justify-center overflow-hidden rounded-2xl border-2 p-4 transition-colors duration-300 ${stageBgClass}`}
                  >
                    <span className="absolute left-3 top-3 z-20 rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1 text-xs font-extrabold text-slate-900">
                      {SEQ_META[activeSeq].title} · Frame {shownIdx + 1}/{BITBOT_FRAME_COUNT}
                    </span>

                    {/* Faint mockup lesson card illustrating how BitBot stays out of content's way */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-10 top-14 bottom-12 z-0 rounded-xl border border-dashed border-slate-300/70 bg-white/40 p-3 text-center"
                    >
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Lesson content area (never blocked)
                      </p>
                    </div>

                    {tab === 'demo' && activeSeq === 'peek' && shownIdx >= 6 && shownIdx <= 17 && (
                      <div
                        dir="auto"
                        className="absolute top-12 right-3 z-20 flex max-w-[210px] items-center gap-1.5 rounded-2xl border-2 border-blue-200 bg-white/95 px-3 py-1.5 text-xs font-extrabold text-slate-900 shadow-md"
                      >
                        <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                        <span>{demoPraise}</span>
                      </div>
                    )}

                    <img
                      src={shownSrc}
                      alt={`${SEQ_META[activeSeq].title} frame ${shownIdx + 1}`}
                      decoding="async"
                      className="relative z-10 h-64 w-64 object-contain"
                    />
                  </div>

                  {/* All 24 frames scrollable strip */}
                  <div className="mb-1.5 mt-4 flex items-center justify-between">
                    <p className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
                      {SEQ_META[activeSeq].title} — tap any frame to inspect
                    </p>
                    {singleIdx !== null && (
                      <button
                        type="button"
                        onClick={() => setSingleIdx(null)}
                        className="min-h-[44px] rounded-lg border border-blue-200 bg-blue-50 px-2.5 text-xs font-bold text-blue-800"
                      >
                        Resume Play
                      </button>
                    )}
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto pb-2">
                    {Array.from({ length: BITBOT_FRAME_COUNT }, (_, i) => {
                      const selected = shownIdx === i;
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setSingleIdx(i)}
                          className={`flex w-14 shrink-0 flex-col items-center rounded-xl border-2 p-1 transition ${
                            selected ? 'border-blue-700 bg-blue-50' : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="aspect-square w-full overflow-hidden rounded-lg bg-gradient-to-br from-blue-100 to-amber-50">
                            <img
                              src={bitBotSeqSrc(activeSeq, i)}
                              alt={`Frame ${i + 1}`}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-contain"
                            />
                          </div>
                          <span className="mt-0.5 text-xs font-bold text-slate-900">
                            #{i + 1}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Speed & Backdrop */}
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <p className="mb-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-600">
                        Speed
                      </p>
                      <div className="grid grid-cols-3 gap-1">
                        {(
                          [
                            [1.35, 'Calm'],
                            [1, 'Slow'],
                            [0.65, 'Std'],
                          ] as const
                        ).map(([val, label]) => (
                          <button
                            key={label}
                            type="button"
                            onClick={() => setSpeedMult(val)}
                            className={`min-h-[44px] rounded-lg border text-xs font-bold ${
                              speedMult === val
                                ? 'border-blue-700 bg-blue-700 text-white'
                                : 'border-slate-200 bg-white text-slate-800'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="mb-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-600">
                        Backdrop
                      </p>
                      <div className="grid grid-cols-3 gap-1">
                        {(
                          [
                            ['transparent', 'Clear'],
                            ['cream', 'Cream'],
                            ['dark', 'Dark'],
                          ] as const
                        ).map(([key, label]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setBackdrop(key)}
                            className={`min-h-[44px] rounded-lg border text-xs font-bold ${
                              backdrop === key
                                ? 'border-blue-700 bg-blue-700 text-white'
                                : 'border-slate-200 bg-white text-slate-800'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div className="mt-3.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-blue-950">
                <strong>Live page settings:</strong> BitBot now strolls calmly <strong>behind</strong>{' '}
                lesson content, gently disappears between visits, and only shows praise callouts at
                random intervals of <strong>5–9 minutes</strong>. Review all 4 movements above and
                let me know how you want each one scheduled to appear and hide!
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default BitBotPreviewModal;
