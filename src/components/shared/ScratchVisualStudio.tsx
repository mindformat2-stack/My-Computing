import {
  AlertTriangle,
  Blocks,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  ExternalLink,
  Info,
  Maximize2,
  MousePointerClick,
  Presentation,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  getScratchGuideForLesson,
  SCRATCH_CATEGORIES,
  SCRATCH_CURATED_RESOURCES,
  SCRATCH_EDITOR_URL,
  SCRATCH_HOME_URL,
  SCRATCH_VISUAL_CARDS,
  type ScratchBlockRecipe,
  type ScratchBlockTone,
  type ScratchCategoryId,
  type ScratchRecipeBlock,
  type ScratchVisualCard,
} from '../../data/scratchVisualLibrary';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import type { Lesson, Unit, YearGroup } from '../../types/afl';
import { SpeechButton } from './SpeechButton';

const YEAR_SCRATCH_CATEGORIES: Record<YearGroup, ScratchCategoryId[]> = {
  'Year 3': ['workspace', 'motion', 'looks', 'sound', 'events', 'control'],
  'Year 4': [
    'workspace',
    'motion',
    'looks',
    'sound',
    'events',
    'control',
    'sensing',
  ],
  'Year 5': [
    'workspace',
    'motion',
    'looks',
    'sound',
    'events',
    'control',
    'sensing',
    'operators',
  ],
  'Year 6': [
    'workspace',
    'motion',
    'looks',
    'sound',
    'events',
    'control',
    'sensing',
    'operators',
    'variables',
    'my-blocks',
  ],
};

function isEmbeddedInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function ScratchCopyLinkButton({
  url = SCRATCH_EDITOR_URL,
  label = 'Copy Scratch Link',
  compact = false,
}: {
  url?: string;
  label?: string;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Copy ${url} to paste in a fresh browser tab`}
      className={`studio-btn-secondary whitespace-nowrap ${
        compact ? 'text-xs px-3 py-1.5' : 'text-xs px-3.5 py-2'
      }`}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-600" />
          <span className="text-emerald-700 font-semibold">Copied! Paste in new tab</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

export function ScratchWebGLHintBanner() {
  const inIframe = isEmbeddedInIframe();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/75 px-4 py-2.5 text-xs text-amber-950 no-print">
      <div className="flex items-start gap-2 leading-relaxed">
        <Info className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
        <span>
          <strong className="font-semibold">
            {inIframe ? 'Opening Scratch from a preview window? ' : 'Seeing a “WebGL” message in Scratch? '}
          </strong>
          {inIframe
            ? 'Preview windows can block Scratch’s 3D graphics (WebGL) when launching links. Click “Copy Scratch Link” and paste it into a brand-new browser tab (or open this app in its own full tab).'
            : 'Open a brand-new browser tab and paste scratch.mit.edu directly. In Microsoft Edge, also check that “Enhance your security on the web” is turned off for scratch.mit.edu.'}
        </span>
      </div>
      <ScratchCopyLinkButton url={SCRATCH_HOME_URL} label="Copy scratch.mit.edu" compact />
    </div>
  );
}

function getCategoryMeta(categoryId: ScratchCategoryId) {
  return SCRATCH_CATEGORIES.find((c) => c.id === categoryId) ?? SCRATCH_CATEGORIES[0];
}

// ============================================================================
// AUTHENTIC SCRATCH 3.0 COLOUR-CODED BLOCK STACK RENDERER
// ============================================================================
const BLOCK_TONE_STYLES: Record<
  ScratchBlockTone,
  { bg: string; border: string; text: string; inputBg: string; inputText: string }
> = {
  events: {
    bg: '#FFBF00',
    border: '#CC9900',
    text: '#451A03',
    inputBg: 'rgba(255,255,255,0.92)',
    inputText: '#451A03',
  },
  motion: {
    bg: '#4C97FF',
    border: '#3373CC',
    text: '#FFFFFF',
    inputBg: 'rgba(255,255,255,0.95)',
    inputText: '#1E293B',
  },
  looks: {
    bg: '#9966FF',
    border: '#774DCB',
    text: '#FFFFFF',
    inputBg: 'rgba(255,255,255,0.95)',
    inputText: '#1E293B',
  },
  sound: {
    bg: '#CF63CF',
    border: '#A64CA6',
    text: '#FFFFFF',
    inputBg: 'rgba(255,255,255,0.95)',
    inputText: '#1E293B',
  },
  control: {
    bg: '#FFAB19',
    border: '#CF8B17',
    text: '#451A03',
    inputBg: 'rgba(255,255,255,0.94)',
    inputText: '#451A03',
  },
  sensing: {
    bg: '#5CB1D6',
    border: '#2E8EB8',
    text: '#FFFFFF',
    inputBg: 'rgba(255,255,255,0.95)',
    inputText: '#0F172A',
  },
  operators: {
    bg: '#59C059',
    border: '#389438',
    text: '#FFFFFF',
    inputBg: 'rgba(255,255,255,0.95)',
    inputText: '#0F172A',
  },
  variables: {
    bg: '#FF8C1A',
    border: '#DB6E00',
    text: '#FFFFFF',
    inputBg: 'rgba(255,255,255,0.95)',
    inputText: '#431407',
  },
  'my-blocks': {
    bg: '#FF6680',
    border: '#E0435F',
    text: '#FFFFFF',
    inputBg: 'rgba(255,255,255,0.95)',
    inputText: '#4C0519',
  },
  pen: {
    bg: '#0FBD8C',
    border: '#0B8E69',
    text: '#FFFFFF',
    inputBg: 'rgba(255,255,255,0.95)',
    inputText: '#064E3B',
  },
};

interface BlockTextSegment {
  kind: 'plain' | 'oval' | 'dropdown' | 'diamond';
  value: string;
}

function parseScratchBlockText(raw: string): BlockTextSegment[] {
  const segments: BlockTextSegment[] = [];
  const openers: Record<string, { close: string; kind: BlockTextSegment['kind'] }> = {
    '(': { close: ')', kind: 'oval' },
    '[': { close: ']', kind: 'dropdown' },
    '<': { close: '>', kind: 'diamond' },
  };

  let i = 0;
  let plainBuffer = '';

  const flushPlain = () => {
    if (plainBuffer) {
      segments.push({ kind: 'plain', value: plainBuffer });
      plainBuffer = '';
    }
  };

  while (i < raw.length) {
    const ch = raw[i];
    const spec = openers[ch];
    if (spec) {
      let depth = 1;
      let j = i + 1;
      while (j < raw.length && depth > 0) {
        if (raw[j] === ch) depth++;
        else if (raw[j] === spec.close) depth--;
        j++;
      }
      if (depth === 0) {
        flushPlain();
        segments.push({ kind: spec.kind, value: raw.slice(i + 1, j - 1) });
        i = j;
        continue;
      }
    }
    plainBuffer += ch;
    i++;
  }

  flushPlain();
  return segments;
}

function ScratchBlockLabel({ text, tone }: { text: string; tone: ScratchBlockTone }) {
  const style = BLOCK_TONE_STYLES[tone];
  const segments = parseScratchBlockText(text);

  return (
    <span className="inline-flex flex-wrap items-center gap-1 leading-snug">
      {segments.map((seg, idx) => {
        if (seg.kind === 'plain') {
          return <span key={idx}>{seg.value}</span>;
        }
        if (seg.kind === 'diamond') {
          return (
            <span
              key={idx}
              className="inline-flex items-center rounded-md border border-emerald-700/40 bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white shadow-2xs"
            >
              {seg.value}
            </span>
          );
        }
        if (seg.kind === 'dropdown') {
          return (
            <span
              key={idx}
              className="inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-bold shadow-2xs"
              style={{ backgroundColor: style.inputBg, color: style.inputText }}
            >
              {seg.value}
            </span>
          );
        }
        return (
          <span
            key={idx}
            className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold shadow-2xs"
            style={{ backgroundColor: style.inputBg, color: style.inputText }}
          >
            {seg.value}
          </span>
        );
      })}
    </span>
  );
}

function ScratchBlockNode({
  block,
  compact = false,
}: {
  block: ScratchRecipeBlock;
  compact?: boolean;
}) {
  const tone = BLOCK_TONE_STYLES[block.tone];
  const textSize = compact ? 'text-xs' : 'text-xs';

  if (block.shape === 'c-block') {
    return (
      <div className="w-fit max-w-full">
        {/* Top bar of C-block */}
        <div
          className={`inline-flex items-center px-3 py-1.5 font-bold ${textSize} rounded-t-md rounded-br-md border shadow-2xs`}
          style={{
            backgroundColor: tone.bg,
            borderColor: tone.border,
            color: tone.text,
          }}
        >
          <ScratchBlockLabel text={block.text} tone={block.tone} />
        </div>

        {/* Nested inner blocks along coloured C-spine */}
        <div
          className="ml-0 pl-3 py-1.5 space-y-1 border-l-[10px]"
          style={{ borderLeftColor: tone.bg }}
        >
          {(block.children ?? []).map((child, idx) => (
            <ScratchBlockNode key={idx} block={child} compact={compact} />
          ))}
        </div>

        {/* Optional ELSE bar + elseChildren */}
        {block.elseChildren && block.elseChildren.length > 0 && (
          <>
            <div
              className={`inline-flex items-center px-3 py-1 font-bold ${textSize} rounded-r-md border shadow-2xs`}
              style={{
                backgroundColor: tone.bg,
                borderColor: tone.border,
                color: tone.text,
              }}
            >
              else
            </div>
            <div
              className="ml-0 pl-3 py-1.5 space-y-1 border-l-[10px]"
              style={{ borderLeftColor: tone.bg }}
            >
              {block.elseChildren.map((child, idx) => (
                <ScratchBlockNode key={idx} block={child} compact={compact} />
              ))}
            </div>
          </>
        )}

        {/* Bottom lip of C-block */}
        <div
          className="h-3 w-28 rounded-b-md rounded-tr-sm border-x border-b"
          style={{ backgroundColor: tone.bg, borderColor: tone.border }}
        />
      </div>
    );
  }

  const shapeClass =
    block.shape === 'hat'
      ? 'rounded-t-[18px] rounded-b-md pt-2 pb-1.5'
      : block.shape === 'cap'
        ? 'rounded-t-md rounded-b-xs py-1.5'
        : 'rounded-md py-1.5';

  return (
    <div
      className={`w-fit max-w-full inline-flex items-center px-3 font-bold ${textSize} ${shapeClass} border shadow-2xs`}
      style={{
        backgroundColor: tone.bg,
        borderColor: tone.border,
        color: tone.text,
      }}
    >
      <ScratchBlockLabel text={block.text} tone={block.tone} />
    </div>
  );
}

export function ScratchBlockStackPreview({
  recipe,
  compact = false,
}: {
  recipe: ScratchBlockRecipe;
  compact?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border border-blue-200/80 dark:border-blue-700/60 bg-gradient-to-br from-slate-50 via-white to-strand-systems-tint/40 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/55 ${
        compact ? 'p-3.5 space-y-3' : 'p-4 sm:p-5 space-y-4'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-strand-systems-deep dark:text-blue-300">
            <Code2 className="h-3.5 w-3.5 shrink-0" />
            <span>Exact Scratch Block Stack to Build</span>
          </div>
          <h3
            className={`font-display font-extrabold text-slate-900 dark:text-slate-100 ${
              compact ? 'text-sm' : 'text-base'
            }`}
          >
            {recipe.title}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300">{recipe.subtitle}</p>
        </div>

        {!compact && (
          <SpeechButton
            text={`${recipe.title}. ${recipe.subtitle}. ${recipe.readAloud}`}
            label="Read this Scratch block recipe aloud"
          />
        )}
      </div>

      <div
        className={`grid grid-cols-1 gap-3 ${
          recipe.scripts.length > 1 && !compact ? 'md:grid-cols-2' : ''
        }`}
      >
        {recipe.scripts.map((script, sIdx) => (
          <div
            key={sIdx}
            className="rounded-xl border border-slate-200/90 dark:border-slate-700 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] dark:bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:14px_14px] bg-white dark:bg-slate-900 p-3.5 overflow-x-auto"
          >
            {script.label && (
              <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {script.label}
              </p>
            )}
            <div className="flex flex-col items-start gap-0.5">
              {script.blocks.map((block, bIdx) => (
                <ScratchBlockNode key={bIdx} block={block} compact={compact} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 1. FULL-SCREEN ZOOMABLE LIGHTBOX (PUPIL STUDY + TEACHER WHITEBOARD PROJECTION)
// ============================================================================
interface ScratchLightboxProps {
  cards: ScratchVisualCard[];
  initialIndex: number;
  teacherMode?: boolean;
  onClose: () => void;
}

export function ScratchVisualLightbox({
  cards,
  initialIndex,
  teacherMode = false,
  onClose,
}: ScratchLightboxProps) {
  const [index, setIndex] = useState(initialIndex);
  useLockBodyScroll(true);
  const safeIndex = Math.max(0, Math.min(index, cards.length - 1));
  const card = cards[safeIndex];
  const cat = getCategoryMeta(card.category);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && cards.length > 1) {
        setIndex((i) => (i + 1) % cards.length);
      }
      if (e.key === 'ArrowLeft' && cards.length > 1) {
        setIndex((i) => (i - 1 + cards.length) % cards.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cards.length, onClose]);

  if (!card) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-2 sm:p-5 backdrop-blur-xs no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={card.title}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 sm:px-5 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white dark:ring-slate-700 shadow-xs"
              style={{ backgroundColor: cat.dotColor }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span className="text-strand-systems-deep dark:text-blue-300">{cat.label}</span>
                {cards.length > 1 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {safeIndex + 1} / {cards.length}
                    </span>
                  </>
                )}
              </div>
              <h2 className="font-display text-sm sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 truncate">
                {card.title}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <SpeechButton
              text={`${card.title}. ${card.beginnerSummary} Where to click: ${card.whereToClick}`}
              label="Read this Scratch guide aloud"
            />
            <span className="hidden sm:inline-flex">
              <ScratchCopyLinkButton url={SCRATCH_EDITOR_URL} label="Copy Link" compact />
            </span>
            <a
              href={SCRATCH_EDITOR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="studio-btn-secondary text-xs px-2.5 sm:px-3 py-1.5 whitespace-nowrap"
            >
              Open Scratch
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Scratch visual zoom"
              className="studio-btn-secondary p-1.5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body: Uncropped High-Clarity Screenshot + Plain-English Block Guide */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto overscroll-contain lg:grid-cols-12">
          {/* Left: Official Scratch Screenshot (Never Cropped) */}
          <div className="lg:col-span-7 flex flex-col items-center justify-center bg-slate-100/90 dark:bg-slate-950/70 p-4 sm:p-6 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-700">
            <div className="flex w-full items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-xs">
              <img
                src={card.imageUrl}
                alt={card.title}
                loading="lazy"
                decoding="async"
                className="max-h-[66vh] w-auto max-w-full object-contain rounded-lg"
              />
            </div>

            {cards.length > 1 && (
              <div className="mt-4 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setIndex((i) => (i - 1 + cards.length) % cards.length)}
                  className="studio-btn-secondary text-xs px-3.5 py-2 whitespace-nowrap"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous Picture
                </button>
                <button
                  type="button"
                  onClick={() => setIndex((i) => (i + 1) % cards.length)}
                  className="studio-btn-secondary text-xs px-3.5 py-2 whitespace-nowrap"
                >
                  Next Picture
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {/* Right: Beginner Explanation & Key Blocks */}
          <div className="lg:col-span-5 p-5 sm:p-6 space-y-5 overflow-y-auto">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-strand-systems-deep dark:text-blue-300">
                What You Are Looking At
              </p>
              <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-300">
                {card.beginnerSummary}
              </p>
            </div>

            <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-strand-systems-tint/70 dark:bg-blue-950/50 p-3.5 text-xs sm:text-sm text-strand-systems-deep dark:text-blue-200">
              <div className="flex items-center gap-1.5 font-bold text-strand-systems-deep dark:text-blue-200 mb-1">
                <MousePointerClick className="h-4 w-4 shrink-0" />
                <span>Where to Click in Scratch</span>
              </div>
              <p className="leading-relaxed">{card.whereToClick}</p>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Key Blocks &amp; Controls Explained
              </p>
              <ul className="space-y-2">
                {card.keyBlocks.map((kb, idx) => (
                  <li
                    key={idx}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800 p-3 text-xs sm:text-sm"
                  >
                    <p className="font-mono font-bold text-slate-900 dark:text-slate-100">{kb.blockText}</p>
                    <p className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">{kb.meaning}</p>
                  </li>
                ))}
              </ul>
            </div>

            {teacherMode && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/50 p-3.5 text-xs sm:text-sm text-amber-950 dark:text-amber-200">
                <div className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-300 mb-1">
                  <Presentation className="h-4 w-4 shrink-0" />
                  <span>Whiteboard Demo Tip (Teacher Only)</span>
                </div>
                <p className="leading-relaxed">{card.teacherDemoTip}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. CONTEXTUAL LESSON SPOTLIGHT (EMBEDDED IN HOME LEARNING PACK VIEW)
// ============================================================================
interface ScratchLessonSpotlightProps {
  lesson: Lesson;
  unit: Unit;
  onOpenFullGuide?: () => void;
}

export function ScratchLessonSpotlight({
  lesson,
  unit,
  onOpenFullGuide,
}: ScratchLessonSpotlightProps) {
  const guide = useMemo(() => getScratchGuideForLesson(lesson, unit), [lesson, unit]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    setActiveIdx(0);
  }, [lesson.id]);

  if (!guide.isScratchLesson || guide.visuals.length === 0) {
    return null;
  }

  const safeIdx = Math.min(activeIdx, guide.visuals.length - 1);
  const currentCard = guide.visuals[safeIdx];
  const cat = getCategoryMeta(currentCard.category);

  return (
    <>
      <section className="studio-card lesson-frame-vermilion p-6 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="space-y-1 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-strand-systems-deep dark:text-blue-300">
              <Blocks className="h-4 w-4 shrink-0" />
              <span>Scratch 3.0 Complete Learning Studio · Block Recipe, Real Pictures &amp; Fixes</span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 dark:text-slate-100">
              Build This Lesson in Scratch Step-by-Step
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{guide.focusNote}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print shrink-0">
            <a
              href={SCRATCH_EDITOR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="studio-btn-primary text-xs px-3.5 py-2 whitespace-nowrap"
            >
              Open Scratch Editor
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <ScratchCopyLinkButton url={SCRATCH_EDITOR_URL} label="Copy Link" />
            {onOpenFullGuide && (
              <button
                type="button"
                onClick={onOpenFullGuide}
                className="studio-btn-secondary text-xs px-3.5 py-2 whitespace-nowrap"
              >
                All 19 Scratch Pictures
              </button>
            )}
          </div>
        </div>

        <ScratchWebGLHintBanner />

        {/* 1. Authentic Colour-Coded Visual Block Stack Recipe for THIS Exact Lesson */}
        {guide.blockRecipe && <ScratchBlockStackPreview recipe={guide.blockRecipe} />}

        {/* 2. Real Official Scratch 3.0 Screenshots Matched to This Lesson */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Real Scratch 3.0 Windows &amp; Block Palettes for This Lesson
            </p>
            <div className="flex flex-wrap gap-2 no-print">
              {guide.visuals.map((v, idx) => {
                const vCat = getCategoryMeta(v.category);
                const active = idx === safeIdx;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`inline-flex items-center gap-2 rounded-xl border-2 px-3.5 py-1.5 text-xs font-bold transition-all whitespace-nowrap ${
                      active
                        ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                        : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:border-blue-500 hover:bg-strand-systems-tint dark:hover:bg-slate-700'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/10"
                      style={{ backgroundColor: vCat.dotColor }}
                      aria-hidden="true"
                    />
                    <span>
                      {idx + 1}. {vCat.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
              {/* Screenshot Card */}
              <div className="lg:col-span-6 flex flex-col">
                <div className="group relative flex flex-1 flex-col items-center justify-center rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 p-3">
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(safeIdx)}
                    className="w-full flex items-center justify-center focus:outline-hidden cursor-zoom-in"
                    title="Click to enlarge this Scratch screenshot"
                  >
                    <img
                      src={currentCard.imageUrl}
                      alt={currentCard.title}
                      loading="lazy"
                      decoding="async"
                      className="max-h-[360px] w-auto max-w-full object-contain rounded-lg shadow-xs"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => setLightboxIdx(safeIdx)}
                    className="mt-3 studio-btn-accent text-xs px-3.5 py-1.5 no-print"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    Zoom Full Screen ({safeIdx + 1} of {guide.visuals.length})
                  </button>
                </div>
              </div>

              {/* Beginner Guide Panel */}
              <div className="lg:col-span-6 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-xs font-bold ${cat.badgeClasses}`}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: cat.dotColor }}
                          aria-hidden="true"
                        />
                        {cat.label}
                      </span>
                      <h3 className="mt-2 font-display text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                        {currentCard.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{currentCard.subtitle}</p>
                    </div>
                    <SpeechButton
                      text={`${currentCard.title}. ${currentCard.beginnerSummary} Where to click: ${currentCard.whereToClick}`}
                      label="Read Scratch visual guide aloud"
                    />
                  </div>

                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {currentCard.beginnerSummary}
                  </p>
                </div>

                <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-strand-systems-tint/70 dark:bg-blue-950/50 px-4 py-3 text-xs sm:text-sm text-strand-systems-deep dark:text-blue-200">
                  <strong className="font-semibold">Where to Click: </strong>
                  {currentCard.whereToClick}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Blocks to Look For in This Picture
              </p>
              <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {currentCard.keyBlocks.map((kb, idx) => (
                  <li
                    key={idx}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/80 px-3.5 py-2.5 text-xs sm:text-sm"
                  >
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">{kb.blockText}</span>
                    <span className="text-slate-400 dark:text-slate-500"> — </span>
                    <span className="text-slate-700 dark:text-slate-300">{kb.meaning}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* 3. Per-Lesson Common Beginner Traps & Quick Fixes */}
        {guide.commonTraps.length > 0 && (
          <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-5">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Watch Out: Common Scratch Mistakes &amp; Quick Fixes</span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {guide.commonTraps.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-amber-200/90 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/40 p-4 space-y-1.5"
                >
                  <p className="text-xs sm:text-sm font-bold text-amber-950 dark:text-amber-200">
                    “{item.trap}”
                  </p>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    <strong className="font-semibold text-emerald-800 dark:text-emerald-300">Quick Fix: </strong>
                    {item.fix}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. Curated Official Free Scratch Tutorials & Home Practice Packs */}
        {guide.curatedResources.length > 0 && (
          <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-5 no-print">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-strand-systems-deep dark:text-blue-300">
              <BookOpen className="h-4 w-4 shrink-0" />
              <span>Extra Free Scratch Tutorials &amp; Coding Cards for Home Practice</span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {guide.curatedResources.map((res) => (
                <div
                  key={res.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 p-4 space-y-3"
                >
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-strand-systems-deep dark:text-blue-300">{res.source}</p>
                    <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">{res.title}</h4>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{res.note}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="studio-btn-secondary text-xs px-3 py-1.5 whitespace-nowrap"
                    >
                      Open Guide
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <ScratchCopyLinkButton url={res.url} label="Copy" compact />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {lightboxIdx !== null && (
        <ScratchVisualLightbox
          cards={guide.visuals}
          initialIndex={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </>
  );
}

// ============================================================================
// 3. COMPLETE INTERACTIVE SCRATCH 3.0 VISUAL EXPLORER (SCOPED BY LESSON & YEAR)
// ============================================================================
interface ScratchFullExplorerProps {
  teacherMode?: boolean;
  yearGroup?: YearGroup;
  activeLesson?: Lesson | null;
  activeUnit?: Unit | null;
}

export function ScratchFullExplorer({
  teacherMode = false,
  yearGroup,
  activeLesson,
  activeUnit,
}: ScratchFullExplorerProps) {
  const lessonGuide = useMemo(
    () => (activeLesson && activeUnit ? getScratchGuideForLesson(activeLesson, activeUnit) : null),
    [activeLesson, activeUnit]
  );
  const hasLessonSpotlight = Boolean(
    lessonGuide?.isScratchLesson && lessonGuide.visuals.length > 0
  );

  const [selectedCategory, setSelectedCategory] = useState<
    'this-lesson' | ScratchCategoryId | 'all'
  >(hasLessonSpotlight ? 'this-lesson' : 'workspace');
  const [query, setQuery] = useState('');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    setSelectedCategory(hasLessonSpotlight ? 'this-lesson' : 'workspace');
  }, [activeLesson?.id, hasLessonSpotlight]);

  // Pupils only see Scratch block categories appropriate to their Year Group (unless they click Show All)
  const scopedCategories = useMemo(() => {
    if (teacherMode || !yearGroup) return SCRATCH_CATEGORIES;
    const allowed = new Set(YEAR_SCRATCH_CATEGORIES[yearGroup]);
    return SCRATCH_CATEGORIES.filter((c) => allowed.has(c.id));
  }, [teacherMode, yearGroup]);

  const yearScopedCards = useMemo(() => {
    if (teacherMode || !yearGroup) return SCRATCH_VISUAL_CARDS;
    const allowed = new Set(YEAR_SCRATCH_CATEGORIES[yearGroup]);
    return SCRATCH_VISUAL_CARDS.filter((c) => allowed.has(c.category));
  }, [teacherMode, yearGroup]);

  const visibleCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    const searchPool = teacherMode ? SCRATCH_VISUAL_CARDS : yearScopedCards;
    if (q) {
      return searchPool.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.beginnerSummary.toLowerCase().includes(q) ||
          c.whereToClick.toLowerCase().includes(q) ||
          c.searchKeywords.some((k) => k.toLowerCase().includes(q)) ||
          c.keyBlocks.some(
            (kb) =>
              kb.blockText.toLowerCase().includes(q) || kb.meaning.toLowerCase().includes(q)
          )
      );
    }
    if (selectedCategory === 'this-lesson' && hasLessonSpotlight && lessonGuide) {
      return lessonGuide.visuals;
    }
    if (selectedCategory === 'all') return searchPool;
    return SCRATCH_VISUAL_CARDS.filter((c) => c.category === selectedCategory);
  }, [selectedCategory, query, hasLessonSpotlight, lessonGuide, teacherMode, yearScopedCards]);

  const activeCategoryMeta =
    selectedCategory === 'all' || selectedCategory === 'this-lesson'
      ? null
      : getCategoryMeta(selectedCategory);

  // Filter curated tutorials to match the pupil's / selected year group
  const filteredCuratedResources = useMemo(() => {
    if (!yearGroup) return SCRATCH_CURATED_RESOURCES;
    const isLowerKs2 = yearGroup === 'Year 3' || yearGroup === 'Year 4';
    return SCRATCH_CURATED_RESOURCES.filter((res) => {
      const bf = res.bestFor.toLowerCase();
      if (bf.includes('all ks2') || bf.includes('years 3–6')) return true;
      if (isLowerKs2) return bf.includes('year 3') || bf.includes('year 4') || bf.includes('years 3–4');
      return bf.includes('year 5') || bf.includes('year 6') || bf.includes('years 5–6');
    });
  }, [yearGroup]);

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <section className="studio-card p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-strand-systems-deep dark:text-blue-300">
              <Blocks className="h-4 w-4" />
              <span>
                {yearGroup && !teacherMode
                  ? `Scratch 3.0 Visual Guide · Organised for ${yearGroup}`
                  : yearGroup
                    ? `Scratch 3.0 Whiteboard Visual Atlas · ${yearGroup}`
                    : 'Official Scratch 3.0 Visual Atlas · All 19 Windows, Tabs & Block Palettes'}
              </span>
            </div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
              {hasLessonSpotlight && activeLesson && selectedCategory === 'this-lesson'
                ? `This Lesson’s Scratch Blocks · L${activeLesson.lessonNumber}: ${activeLesson.title}`
                : 'Scratch Visual Guide & Block Explorer'}
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {yearGroup && !teacherMode
                ? `Showing only the Scratch block colours and tutorials relevant to ${yearGroup}${hasLessonSpotlight ? ' — starting with the exact pictures for your current lesson' : ''}.`
                : 'Pick any colour circle just like in Scratch, or search for a block name (like score, bounce, ask, or forever) to see the real picture and what it does.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <ScratchCopyLinkButton url={SCRATCH_HOME_URL} label="Copy scratch.mit.edu" />
            <a
              href={SCRATCH_HOME_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="studio-btn-secondary text-xs px-3.5 py-2 whitespace-nowrap"
            >
              scratch.mit.edu
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href={SCRATCH_EDITOR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="studio-btn-primary text-xs px-4 py-2 whitespace-nowrap"
            >
              Start Creating in Scratch
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <ScratchWebGLHintBanner />

        {/* Search Input + Real Scratch Colour Category Selector */}
        <div className="space-y-3 border-t border-slate-200 dark:border-slate-700 pt-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
            <input aria-label="Search any Scratch block or window (e.g. move, say, sound, repeat)"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any Scratch block or window (e.g. move, say, sound, repeat)…"
              className="studio-input w-full pl-10 pr-9 py-2 text-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 p-1 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2">
            {hasLessonSpotlight && lessonGuide && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSelectedCategory('this-lesson');
                }}
                title={`This Lesson (${lessonGuide.visuals.length})`}
                className={`inline-flex h-10 w-full items-center justify-center gap-1.5 overflow-hidden rounded-xl border-2 px-2.5 text-xs font-bold transition-all whitespace-nowrap ${
                  !query.trim() && selectedCategory === 'this-lesson'
                    ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                    : 'border-blue-400 dark:border-blue-700 bg-strand-systems-tint dark:bg-blue-950/60 text-strand-systems-deep dark:text-blue-200 hover:border-strand-systems-deep'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">This Lesson ({lessonGuide.visuals.length})</span>
              </button>
            )}

            {scopedCategories.map((cat) => {
              const active = !query.trim() && selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSelectedCategory(cat.id);
                  }}
                  title={cat.shortLabel}
                  className={`inline-flex h-10 w-full items-center justify-center gap-1.5 overflow-hidden rounded-xl border-2 px-2.5 text-xs font-bold transition-all whitespace-nowrap ${
                    active
                      ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                      : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:border-blue-500 hover:bg-strand-systems-tint dark:hover:bg-slate-700'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/15"
                    style={{ backgroundColor: cat.dotColor }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{cat.shortLabel}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedCategory('all');
              }}
              title={
                teacherMode
                  ? `All Pictures (${SCRATCH_VISUAL_CARDS.length})`
                  : `All ${yearGroup ?? 'Computing'} Pictures (${yearScopedCards.length})`
              }
              className={`inline-flex h-10 w-full items-center justify-center gap-1.5 overflow-hidden rounded-xl border-2 px-2.5 text-xs font-bold transition-all whitespace-nowrap ${
                !query.trim() && selectedCategory === 'all'
                  ? 'border-slate-950 dark:border-blue-400 bg-slate-900 dark:bg-blue-600 text-white shadow-xs'
                  : 'border-slate-400 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {teacherMode
                  ? `All (${SCRATCH_VISUAL_CARDS.length})`
                  : `All ${yearGroup ?? 'Unit'} (${yearScopedCards.length})`}
              </span>
            </button>
          </div>

          {activeCategoryMeta && !query.trim() && (
            <p className="text-xs text-slate-600 dark:text-slate-300">
              <strong className="text-slate-900 dark:text-slate-100">{activeCategoryMeta.label}:</strong>{' '}
              {activeCategoryMeta.description}
            </p>
          )}
        </div>
      </section>

      {/* When viewing This Lesson, show the exact colour-coded block stack recipe right above the pictures */}
      {!query.trim() &&
        selectedCategory === 'this-lesson' &&
        hasLessonSpotlight &&
        lessonGuide?.blockRecipe && (
          <ScratchBlockStackPreview recipe={lessonGuide.blockRecipe} />
        )}

      {/* Cards Grid */}
      {visibleCards.length === 0 ? (
        <section className="studio-card p-10 text-center space-y-2">
          <p className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            No Scratch pictures matched “{query}”
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Try searching for words like “move”, “say”, “sound”, “repeat”, “ask”, or “score”.
          </p>
        </section>
      ) : (
        <div className="space-y-6">
          {visibleCards.map((card, idx) => {
            const cat = getCategoryMeta(card.category);
            return (
              <article key={card.id} className="studio-card p-5 sm:p-6 space-y-5">
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
                  {/* Uncropped Official Screenshot */}
                  <div className="lg:col-span-5 flex flex-col">
                    <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 p-3">
                      <button
                        type="button"
                        onClick={() => setLightboxIndex(idx)}
                        className="w-full flex items-center justify-center cursor-zoom-in focus:outline-hidden"
                        title="Click to zoom full screen"
                      >
                        <img
                          src={card.imageUrl}
                          alt={card.title}
                          loading="lazy"
                          decoding="async"
                          className="max-h-[340px] w-auto max-w-full object-contain rounded-lg shadow-xs"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => setLightboxIndex(idx)}
                        className="mt-3 studio-btn-accent text-xs px-3.5 py-1.5"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                        {teacherMode ? 'Project Full Screen on Board' : 'Zoom Full Screen'}
                      </button>
                    </div>
                  </div>

                  {/* Plain-English Breakdown */}
                  <div className="lg:col-span-7 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-xs font-bold ${cat.badgeClasses}`}
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: cat.dotColor }}
                              aria-hidden="true"
                            />
                            {cat.label}
                          </span>
                          <h2 className="mt-2 font-display text-lg font-extrabold text-slate-900 dark:text-slate-100">
                            {card.title}
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{card.subtitle}</p>
                        </div>
                        <SpeechButton
                          text={`${card.title}. ${card.beginnerSummary} Where to click: ${card.whereToClick}`}
                          label={`Read ${card.title} aloud`}
                        />
                      </div>

                      <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-300">
                        {card.beginnerSummary}
                      </p>
                    </div>

                    <div className="space-y-3">
                      <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-strand-systems-tint/70 dark:bg-blue-950/50 px-4 py-3 text-xs sm:text-sm text-strand-systems-deep dark:text-blue-200">
                        <strong className="font-semibold">Where to Click: </strong>
                        {card.whereToClick}
                      </div>

                      {teacherMode && (
                        <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/50 px-4 py-3 text-xs text-amber-950 dark:text-amber-200">
                          <strong className="font-semibold">Teacher Whiteboard Tip: </strong>
                          {card.teacherDemoTip}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {card.keyBlocks.map((kb, bIdx) => (
                    <div
                      key={bIdx}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 p-3 text-xs"
                    >
                      <p className="font-mono font-bold text-slate-900 dark:text-slate-100">{kb.blockText}</p>
                      <p className="mt-1 text-slate-600 dark:text-slate-300 leading-relaxed">{kb.meaning}</p>
                    </div>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Official Free Scratch Learning Libraries (Year-Group Filtered) */}
      <section className="studio-card p-6 space-y-4">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-strand-systems-deep dark:text-blue-300">
            <BookOpen className="h-4 w-4" />
            <span>
              Official Free Scratch Tutorials {yearGroup ? `for ${yearGroup}` : 'for Years 3–6'}
            </span>
          </div>
          <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-slate-100">
            Practise More Scratch Projects at Home
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            Hand-picked free resources from the MIT Scratch Team, Scratch Foundation, and Raspberry Pi Foundation matched to {yearGroup ?? 'MyComputing'}.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {filteredCuratedResources.map((res) => (
            <div
              key={res.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 p-4 space-y-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                  <span className="text-strand-systems-deep dark:text-blue-300">{res.source}</span>
                  <span className="text-slate-500 dark:text-slate-400">{res.bestFor}</span>
                </div>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">{res.title}</h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{res.note}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={res.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="studio-btn-secondary text-xs px-3 py-1.5 whitespace-nowrap"
                >
                  Open Resource
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <ScratchCopyLinkButton url={res.url} label="Copy Link" compact />
              </div>
            </div>
          ))}
        </div>
      </section>

      {lightboxIndex !== null && (
        <ScratchVisualLightbox
          cards={visibleCards}
          initialIndex={lightboxIndex}
          teacherMode={teacherMode}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </div>
  );
}

// ============================================================================
// 4. TEACHER DELIVERY COMPANION STRIP (1-CLICK WHITEBOARD PROJECTION PER LESSON)
// ============================================================================
interface TeacherScratchBoardStripProps {
  lesson: Lesson;
  unit: Unit;
}

export function TeacherScratchBoardStrip({ lesson, unit }: TeacherScratchBoardStripProps) {
  const guide = useMemo(() => getScratchGuideForLesson(lesson, unit), [lesson, unit]);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  if (!guide.isScratchLesson || guide.visuals.length === 0) {
    return null;
  }

  return (
    <>
      <div className="rounded-xl border border-blue-200 bg-strand-systems-tint/60 p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-strand-systems-deep">
            <Presentation className="h-4 w-4 text-strand-systems-deep" />
            <span>Scratch 3.0 Whiteboard Demo &amp; Visuals ({guide.visuals.length} matched)</span>
          </div>
          <div className="flex items-center gap-2">
            <ScratchCopyLinkButton url={SCRATCH_EDITOR_URL} label="Copy" compact />
            <a
              href={SCRATCH_EDITOR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-strand-systems-deep hover:underline whitespace-nowrap"
            >
              Launch Scratch
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-slate-700">{guide.focusNote}</p>

        {/* Exact Lesson Block Stack for Live Modelling */}
        {guide.blockRecipe && <ScratchBlockStackPreview recipe={guide.blockRecipe} compact />}

        {/* Clickable Official Scratch Screenshots for 1-Click Projection */}
        <div className="grid grid-cols-2 gap-2.5">
          {guide.visuals.map((v, idx) => {
            const cat = getCategoryMeta(v.category);
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => setLightboxIdx(idx)}
                className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left hover:border-blue-400 transition-all shadow-2xs"
              >
                <div className="flex h-24 w-full items-center justify-center bg-slate-50 p-1.5">
                  <img
                    src={v.imageUrl}
                    alt={v.title}
                    loading="lazy"
                    decoding="async"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="border-t border-slate-100 p-2 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: cat.dotColor }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{cat.shortLabel}</span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 line-clamp-1 group-hover:text-strand-systems-deep">
                    {v.title}
                  </p>
                  <p className="text-xs font-semibold text-strand-systems-deep">
                    Click to project →
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Lesson-Specific Teacher Whiteboard Demo Cue */}
        <div className="rounded-lg border border-amber-200 bg-amber-50/90 px-3 py-2.5 text-xs leading-relaxed text-amber-950">
          <strong className="font-semibold">Live Whiteboard Demo Cue: </strong>
          {guide.teacherBoardDemo || guide.visuals[0].teacherDemoTip}
        </div>
      </div>

      {lightboxIdx !== null && (
        <ScratchVisualLightbox
          cards={guide.visuals}
          initialIndex={lightboxIdx}
          teacherMode
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </>
  );
}

