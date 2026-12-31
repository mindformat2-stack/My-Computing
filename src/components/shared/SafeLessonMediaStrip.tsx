import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  PlayCircle,
  Plus,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  type LessonPictureItem,
  resolveLessonMediaBundle,
} from '../../data/lessonMediaCatalog';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { useAfLDatabase } from '../../services/dataService';
import type { Lesson, Unit } from '../../types/afl';
import { LessonExplainerVideoPlayer } from './LessonExplainerVideoPlayer';

interface SafeLessonMediaStripProps {
  unit: Unit;
  lesson: Lesson;
  mode?: 'compact' | 'full';
  pupilOnly?: boolean;
  defaultTab?: 'pictures' | 'video';
  initialVideoChapter?: number;
  reducedMotion?: boolean;
  showArabicGlossary?: boolean;
  onAddMediaClick?: () => void;
}

/**
 * Fullscreen high-contrast Picture & Diagram Lightbox with Esc / Left / Right keyboard support.
 */
export function LessonPictureLightbox({
  pictures,
  activeIndex,
  onChangeIndex,
  onClose,
}: {
  pictures: LessonPictureItem[];
  activeIndex: number;
  onChangeIndex: (idx: number) => void;
  onClose: () => void;
}) {
  useLockBodyScroll(true);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [activeIndex, pictures]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onChangeIndex((activeIndex + 1) % pictures.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onChangeIndex((activeIndex - 1 + pictures.length) % pictures.length);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [activeIndex, onChangeIndex, onClose, pictures.length]);

  const current = pictures[activeIndex] ?? pictures[0];
  if (!current) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={current.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-3 sm:p-6 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border-2 border-white/20 bg-slate-950 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div className="min-w-0">
            <p className="font-mono text-xs font-bold text-amber-300">
              {current.badge} · Picture {activeIndex + 1} of {pictures.length}
            </p>
            <h3 className="font-display text-sm sm:text-base font-extrabold text-white truncate">
              {current.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close picture viewer"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Image Stage */}
        <div className="relative flex min-h-0 flex-1 items-center justify-center bg-slate-900 p-3 sm:p-5">
          {imgError ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-800/80 px-6 py-10 text-center text-slate-200">
              <ImageIcon className="h-8 w-8 text-amber-300" />
              <p className="text-sm font-bold">This picture could not be loaded right now.</p>
              <p className="text-xs text-slate-400">{current.alt}</p>
            </div>
          ) : (
            <img
              src={current.src}
              alt={current.alt}
              decoding="async"
              onError={() => setImgError(true)}
              className="max-h-[65vh] w-auto max-w-full rounded-xl object-contain shadow-lg"
            />
          )}

          {pictures.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous picture"
                onClick={() =>
                  onChangeIndex((activeIndex - 1 + pictures.length) % pictures.length)
                }
                className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-slate-950/75 text-white hover:bg-strand-systems"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next picture"
                onClick={() => onChangeIndex((activeIndex + 1) % pictures.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-slate-950/75 text-white hover:bg-strand-systems"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>

        {/* Footer Caption */}
        <div className="border-t border-white/10 bg-slate-950 px-4 py-3 text-xs sm:text-sm text-slate-200 leading-relaxed">
          {current.caption}
        </div>
      </div>
    </div>
  );
}

/**
 * Reusable Safe Inline Video Theater + Zoomable Picture & Diagram Gallery.
 * Supports Built-In 1-Min Animated Explainer, YouTube-NoCookie, Google Drive previews,
 * and native HTML5 MP4/WebM streams.
 *
 * © 2026–2027 Mohammed Omar. All Rights Reserved.
 */
export function SafeLessonMediaStrip({
  unit,
  lesson,
  mode = 'full',
  pupilOnly = false,
  defaultTab = 'pictures',
  initialVideoChapter = 0,
  reducedMotion = false,
  showArabicGlossary = false,
  onAddMediaClick,
}: SafeLessonMediaStripProps) {
  const db = useAfLDatabase();
  const bundle = useMemo(
    () => resolveLessonMediaBundle(unit, lesson, db, { pupilOnly }),
    [unit, lesson, db, pupilOnly]
  );

  const [activeTab, setActiveTab] = useState<'pictures' | 'video'>(defaultTab);
  const [selectedVideoId, setSelectedVideoId] = useState<string>('builtin');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [iframeTimedOut, setIframeTimedOut] = useState(false);
  const [failedImgIds, setFailedImgIds] = useState<Record<string, boolean>>({});
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    setActiveTab(defaultTab);
    setSelectedVideoId('builtin');
    setLightboxIdx(null);
    setFailedImgIds({});
    setVideoFailed(false);
  }, [lesson.id, defaultTab]);

  useEffect(() => {
    setVideoFailed(false);
  }, [selectedVideoId]);

  const activeAttachedVideo =
    selectedVideoId === 'builtin'
      ? null
      : bundle.attachedVideos.find((v) => v.id === selectedVideoId) ?? null;

  useEffect(() => {
    setIframeLoaded(false);
    setIframeTimedOut(false);
    if (!activeAttachedVideo?.source.embedUrl) return;
    const t = window.setTimeout(() => setIframeTimedOut(true), 6000);
    return () => window.clearTimeout(t);
  }, [activeAttachedVideo]);

  const compact = mode === 'compact';

  return (
    <section
      aria-label="Lesson pictures and videos"
      className="studio-card surface-elevated lesson-frame-cobalt p-4 sm:p-5 space-y-3.5"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('pictures')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
              activeTab === 'pictures'
                ? 'bg-strand-systems text-white shadow-2xs'
                : 'text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700'
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5 shrink-0" />
            <span>Pictures &amp; Diagrams ({bundle.pictures.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('video')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
              activeTab === 'video'
                ? 'bg-strand-programming text-white shadow-2xs'
                : 'text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700'
            }`}
          >
            <Film className="h-3.5 w-3.5 shrink-0" />
            <span>
              Lesson Video{bundle.attachedVideos.length > 0 ? ` (${bundle.attachedVideos.length + 1})` : ''}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {bundle.attachedVideos.length > 0 && activeTab === 'pictures' && (
            <button
              type="button"
              onClick={() => setActiveTab('video')}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-300 px-2.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100 whitespace-nowrap"
            >
              <PlayCircle className="h-3.5 w-3.5" />
              <span>Play Video</span>
            </button>
          )}
          {onAddMediaClick && (
            <button
              type="button"
              onClick={onAddMediaClick}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-strand-systems/40 bg-strand-systems-tint/70 px-2.5 text-xs font-extrabold text-strand-systems-deep hover:bg-strand-systems-tint whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Video / Picture</span>
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: PICTURE & DIAGRAM GALLERY */}
      {activeTab === 'pictures' && (
        <div className="space-y-2.5">
          <div
            className={`grid gap-2.5 ${
              compact
                ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {bundle.pictures.map((pic, idx) => (
              <button
                key={pic.id}
                type="button"
                onClick={() => setLightboxIdx(idx)}
                className="group flex flex-col overflow-hidden rounded-xl border-2 border-slate-200 bg-canvas text-left transition-all hover:border-strand-systems hover:shadow-sm"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-slate-900/5 border-b border-slate-100">
                  {failedImgIds[pic.id] ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-slate-100 text-slate-500 p-2 text-center">
                      <ImageIcon className="h-5 w-5" />
                      <span className="text-xs font-semibold">Preview unavailable</span>
                    </div>
                  ) : (
                    <img
                      src={pic.src}
                      alt={pic.alt}
                      loading="lazy"
                      decoding="async"
                      onError={() =>
                        setFailedImgIds((prev) => ({ ...prev, [pic.id]: true }))
                      }
                      className={`h-full w-full transition-transform duration-300 group-hover:scale-105 ${
                        pic.kind === 'blueprint' || pic.kind === 'scratch'
                          ? 'object-contain bg-white p-1'
                          : 'object-cover'
                      }`}
                    />
                  )}
                  <span className="absolute right-2 bottom-2 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-950/70 text-white opacity-0 transition-opacity group-hover:opacity-100">
                    <Maximize2 className="h-3.5 w-3.5" />
                  </span>
                </div>
                <div className="p-2.5 space-y-1">
                  <span className="inline-block rounded-md bg-strand-systems-tint px-2 py-0.5 font-mono text-xs font-bold text-strand-systems-deep">
                    {pic.badge}
                  </span>
                  <p className="font-display text-xs font-extrabold text-ink-primary line-clamp-1">
                    {pic.title}
                  </p>
                  {!compact && (
                    <p className="text-xs text-ink-secondary line-clamp-2 leading-snug">
                      {pic.caption}
                    </p>
                  )}
                </div>
              </button>
            ))}
          </div>
          <p className="text-xs font-medium text-ink-secondary">
            Tap any picture or diagram to zoom in full screen.{' '}
            {showArabicGlossary && bundle.captionAr && (
              <span dir="rtl" lang="ar" className="font-arabic text-strand-systems-deep font-semibold">
                {bundle.captionAr}
              </span>
            )}
          </p>
        </div>
      )}

      {/* TAB 2: INLINE SAFE VIDEO THEATER */}
      {activeTab === 'video' && (
        <div className="space-y-3">
          {bundle.attachedVideos.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedVideoId('builtin')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors ${
                  selectedVideoId === 'builtin'
                    ? 'border-strand-programming bg-strand-programming text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-strand-programming'
                }`}
              >
                <PlayCircle className="h-3.5 w-3.5" />
                <span>1-Min Lesson Explainer</span>
              </button>
              {bundle.attachedVideos.map((vid) => (
                <button
                  key={vid.id}
                  type="button"
                  onClick={() => setSelectedVideoId(vid.id)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors ${
                    selectedVideoId === vid.id
                      ? 'border-strand-systems bg-strand-systems text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-strand-systems'
                  }`}
                >
                  <Film className="h-3.5 w-3.5" />
                  <span className="max-w-[200px] truncate">{vid.title}</span>
                </button>
              ))}
            </div>
          )}

          {selectedVideoId === 'builtin' || !activeAttachedVideo ? (
            <LessonExplainerVideoPlayer
              unit={unit}
              lesson={lesson}
              bundle={bundle}
              initialChapterIndex={initialVideoChapter}
              compact={compact}
              reducedMotion={reducedMotion}
            />
          ) : activeAttachedVideo.source.kind === 'html5-video' && activeAttachedVideo.source.src ? (
            <div className="overflow-hidden rounded-2xl border-2 border-slate-800 bg-slate-950 text-white">
              {videoFailed ? (
                <div
                  role="status"
                  className="flex aspect-video w-full flex-col items-center justify-center gap-2 bg-slate-900 p-6 text-center text-slate-200"
                >
                  <AlertTriangle className="h-7 w-7 text-amber-300" />
                  <p className="text-sm font-bold">This video clip could not load right now.</p>
                  <p className="text-xs text-slate-400">
                    Switch back to the 1-Min Lesson Explainer tab above to keep learning.
                  </p>
                </div>
              ) : (
                <video
                  key={activeAttachedVideo.source.src}
                  src={activeAttachedVideo.source.src}
                  poster={bundle.pictures[0]?.src}
                  controls
                  playsInline
                  preload="metadata"
                  onError={() => setVideoFailed(true)}
                  className="aspect-video w-full bg-black"
                >
                  Your browser cannot play this video clip inline.
                </video>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                <div>
                  <p className="font-bold text-white">{activeAttachedVideo.title}</p>
                  <p className="text-slate-400">
                    {activeAttachedVideo.source.providerLabel}
                    {activeAttachedVideo.note ? ` · ${activeAttachedVideo.note}` : ''}
                  </p>
                </div>
                {!pupilOnly && activeAttachedVideo.source.safeHref && (
                  <a
                    href={activeAttachedVideo.source.safeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-white/25 px-2.5 py-1 text-xs font-bold text-white hover:bg-white/10"
                  >
                    Open Clip <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          ) : activeAttachedVideo.source.embedUrl ? (
            <div className="overflow-hidden rounded-2xl border-2 border-slate-800 bg-slate-950 text-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2 text-xs">
                <span className="font-bold truncate">
                  {activeAttachedVideo.title} ·{' '}
                  <span className="text-amber-300">{activeAttachedVideo.source.providerLabel}</span>
                </span>
                {!pupilOnly && activeAttachedVideo.source.safeHref && (
                  <a
                    href={activeAttachedVideo.source.safeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-white/25 px-2.5 py-1 text-xs font-bold text-white hover:bg-white/10"
                  >
                    Open in New Tab <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              {iframeTimedOut && !iframeLoaded && (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-950"
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
                    {pupilOnly
                      ? 'School Wi-Fi blocking this video preview? Switch to our Built-In Explainer tab above!'
                      : 'School Wi-Fi blocking this video embed? Watch our Built-In Explainer or open the link directly.'}
                  </span>
                  {!pupilOnly && activeAttachedVideo.source.safeHref && (
                    <a
                      href={activeAttachedVideo.source.safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg bg-strand-systems px-2.5 py-1 font-bold text-white"
                    >
                      Open Video
                    </a>
                  )}
                </div>
              )}

              <div className="relative aspect-video w-full bg-black">
                {!iframeLoaded && !iframeTimedOut && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 text-xs font-semibold text-slate-300">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Loading safe video preview…</span>
                  </div>
                )}
                <iframe
                  src={activeAttachedVideo.source.embedUrl}
                  title={activeAttachedVideo.title}
                  className="relative z-10 h-full w-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  onLoad={() => {
                    setIframeLoaded(true);
                    setIframeTimedOut(false);
                  }}
                  sandbox={
                    pupilOnly
                      ? 'allow-scripts allow-same-origin allow-presentation'
                      : 'allow-scripts allow-same-origin allow-presentation allow-popups'
                  }
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div>
                <p className="font-bold text-slate-900">{activeAttachedVideo.title}</p>
                <p className="text-slate-600">
                  {activeAttachedVideo.note ||
                    `Opens on ${activeAttachedVideo.source.providerLabel}`}
                </p>
              </div>
              {!pupilOnly && activeAttachedVideo.source.safeHref && (
                <a
                  href={activeAttachedVideo.source.safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="studio-btn-primary text-xs px-3 py-2"
                >
                  Open Video <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          )}
        </div>
      )}

      {/* Fullscreen Lightbox */}
      {lightboxIdx !== null && (
        <LessonPictureLightbox
          pictures={bundle.pictures}
          activeIndex={lightboxIdx}
          onChangeIndex={setLightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </section>
  );
}
