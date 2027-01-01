import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Layers,
  Maximize2,
  MousePointerClick,
  Presentation,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  COMPUTING_TOOL_GROUPS,
  getComputingToolForLesson,
  getToolSafetyMeta,
  KS2_TOOL_GUIDES,
  type ComputingToolGroup,
  type ComputingToolGuide,
  type ComputingToolId,
} from '../../data/ks2ToolsLibrary';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import type { Lesson, Unit, YearGroup } from '../../types/afl';
import { SpeechButton } from './SpeechButton';

const ALL_YEAR_GROUPS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];

function ToolCopyButton({
  url,
  label = 'Copy Link',
  compact = false,
}: {
  url: string;
  label?: string;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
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
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Copy ${url} to open in a fresh browser tab`}
      className={`studio-btn-secondary whitespace-nowrap ${
        compact ? 'text-xs px-2.5 py-1.5' : 'text-xs px-3 py-2'
      }`}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-600" />
          <span className="text-emerald-700 font-semibold">Copied!</span>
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

function InteractiveShortcutsGrid({
  items,
}: {
  items: ComputingToolGuide['essentialTools'];
}) {
  const [expandedIdx, setExpandedIdx] = useState<number | null>(0);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const handleCopyShortcut = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedIdx(idx);
    window.setTimeout(() => setCopiedIdx((cur) => (cur === idx ? null : cur)), 1800);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
            <MousePointerClick className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-sm sm:text-base font-extrabold text-ink-primary">
              Essential Buttons, Commands &amp; Shortcuts
            </p>
            <p className="text-xs text-ink-secondary">
              Tap any card to open a quick classroom tip, listen aloud, or copy the shortcut.
            </p>
          </div>
        </div>
        <span className="rounded-lg border border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950/60 px-2.5 py-1 font-mono text-xs font-extrabold text-blue-800 dark:text-blue-200">
          {items.length} Tools
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {items.map((et, idx) => {
          const isOpen = expandedIdx === idx;
          const shortcutParts = (et.shortcutOrSyntax ?? '')
            .split(/\s*\+\s*|\s*\/\s*/)
            .map((p) => p.trim())
            .filter(Boolean);
          const isCopied = copiedIdx === idx;

          return (
            <div
              key={`${et.label}-${idx}`}
              className={`rounded-2xl border-2 transition-all overflow-hidden ${
                isOpen
                  ? 'border-blue-600 bg-blue-50/75 dark:border-blue-400 dark:bg-blue-950/45 shadow-sm'
                  : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900/90 hover:border-blue-400'
              }`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setExpandedIdx(isOpen ? null : idx)}
                className="w-full min-h-[44px] px-3.5 py-3 text-left flex flex-wrap items-center justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-extrabold ${
                      isOpen
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className="font-display text-sm font-extrabold text-ink-primary">
                    {et.label}
                  </span>
                </div>
                {et.shortcutOrSyntax && (
                  <span className="inline-flex flex-wrap items-center gap-1 shrink-0">
                    {shortcutParts.length <= 4 ? (
                      shortcutParts.map((part, pIdx) => (
                        <kbd
                          key={`${part}-${pIdx}`}
                          className="inline-flex items-center rounded-md border border-b-2 border-slate-400 bg-slate-100 dark:border-slate-500 dark:bg-slate-800 px-2 py-0.5 font-mono text-xs font-extrabold text-slate-950 dark:text-slate-50 shadow-2xs"
                        >
                          {part}
                        </kbd>
                      ))
                    ) : (
                      <kbd className="inline-flex items-center rounded-md border border-b-2 border-slate-400 bg-slate-100 dark:border-slate-500 dark:bg-slate-800 px-2 py-0.5 font-mono text-xs font-extrabold text-slate-950 dark:text-slate-50">
                        {et.shortcutOrSyntax}
                      </kbd>
                    )}
                  </span>
                )}
              </button>

              <div className="px-3.5 pb-3 space-y-2.5 border-t border-slate-200/70 dark:border-slate-700/70 pt-2.5">
                <p className="text-xs sm:text-sm leading-relaxed text-ink-primary/90">
                  {et.meaning}
                </p>
                {isOpen && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-white dark:border-blue-800 dark:bg-slate-950/70 px-3 py-2">
                    <span className="text-xs font-semibold text-blue-900 dark:text-blue-200">
                      Try it: practise using <strong>{et.label}</strong> on a test copy first.
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {et.shortcutOrSyntax && (
                        <button
                          type="button"
                          onClick={() => void handleCopyShortcut(et.shortcutOrSyntax!, idx)}
                          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 dark:border-slate-600 dark:bg-slate-800 px-3 text-xs font-extrabold text-slate-900 dark:text-slate-100 hover:border-blue-500"
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                              <span className="text-emerald-700 dark:text-emerald-300">Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      )}
                      <SpeechButton
                        text={`${et.label}. ${et.shortcutOrSyntax ? `Shortcut: ${et.shortcutOrSyntax}. ` : ''}${et.meaning}`}
                        label={`Read ${et.label} aloud`}
                        size="sm"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ToolSafetyStrip({ toolId }: { toolId: ComputingToolId }) {
  const safety = getToolSafetyMeta(toolId);
  const needsSupervision =
    safety.accountPolicy === 'age-13-teacher-led' || safety.adStatus === 'ad-supported-supervise';

  return (
    <div
      className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border px-3 py-2 text-xs ${
        needsSupervision
          ? 'border-amber-300 bg-amber-50/85 text-amber-950'
          : safety.accountPolicy === 'school-managed'
            ? 'border-blue-200 bg-strand-systems-tint/60 text-strand-systems-deep'
            : 'border-emerald-200 bg-emerald-50/75 text-emerald-950'
      }`}
    >
      <span className="inline-flex items-center gap-1.5 font-bold">
        {needsSupervision ? (
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
        ) : (
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
        )}
        <span>{safety.accountBadgeLabel}</span>
      </span>
      <span aria-hidden="true" className="opacity-45">·</span>
      <span className="font-semibold">{safety.adBadgeLabel}</span>
      <span aria-hidden="true" className="hidden sm:inline opacity-45">—</span>
      <span className="text-xs opacity-90">{safety.safetySummary}</span>
    </div>
  );
}

// ============================================================================
// CUSTOM INTERACTIVE WORKSPACE ANATOMY DIAGRAMS FOR EACH OF THE 11 KS2 TOOLS
// ============================================================================
export function ToolWorkspaceDiagram({ toolId }: { toolId: ComputingToolId }) {
  switch (toolId) {
    case 'j2data-branch':
      return (
        <div className="rounded-xl border border-amber-200 bg-strand-data-tint/50 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-amber-200/80 pb-2">
            <span className="font-display font-bold text-strand-data-deep">J2Data Branch · Binary Tree View</span>
            <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white">
              ▶ Play Mode
            </span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className="rounded-lg border-2 border-amber-500 bg-white px-3.5 py-2 font-semibold text-slate-900 shadow-2xs text-center">
              Q1: Does it have wings?
            </div>
            <div className="grid w-full grid-cols-2 gap-3 pt-1">
              <div className="flex flex-col items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50/70 p-2.5">
                <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white">
                  ✓ YES
                </span>
                <div className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800">
                  Has stripes?
                </div>
                <div className="flex gap-2 text-xs font-medium text-slate-700">
                  <span className="rounded bg-white px-2 py-0.5 border border-emerald-200">Bee</span>
                  <span className="rounded bg-white px-2 py-0.5 border border-red-200">Ladybird</span>
                </div>
              </div>
              <div className="flex flex-col items-center gap-1.5 rounded-lg border border-red-300 bg-strand-media-tint/70 p-2.5">
                <span className="rounded-full bg-strand-media px-2 py-0.5 text-xs font-bold text-white">
                  ✕ NO
                </span>
                <div className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800">
                  Has a shell?
                </div>
                <div className="flex gap-2 text-xs font-medium text-slate-700">
                  <span className="rounded bg-white px-2 py-0.5 border border-emerald-200">Snail</span>
                  <span className="rounded bg-white px-2 py-0.5 border border-red-200">Spider</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      );

    case 'canva-slides':
      return (
        <div className="rounded-xl border border-red-200 bg-strand-media-tint/50 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-red-200/80 pb-2">
            <span className="font-display font-bold text-strand-media-deep">Desktop Publishing Page Anatomy</span>
            <span className="font-mono text-xs font-bold text-strand-media-deep">Portrait A4 (21 × 29.7 cm)</span>
          </div>
          <div className="grid grid-cols-12 gap-3 items-stretch">
            <div className="col-span-4 rounded-lg border border-slate-200 bg-white p-2.5 space-y-1.5 text-xs">
              <div className="font-bold text-slate-800">Left Panel</div>
              <div className="rounded bg-strand-media-tint px-2 py-1 font-semibold text-strand-media-deep">1. Templates</div>
              <div className="rounded bg-slate-100 px-2 py-1 text-slate-700">2. Elements / Photos</div>
              <div className="rounded bg-slate-100 px-2 py-1 text-slate-700">3. Text Boxes</div>
            </div>
            <div className="col-span-8 rounded-lg border-2 border-slate-300 bg-white p-3 space-y-2 shadow-xs">
              <div className="rounded bg-strand-systems-deep px-2.5 py-1.5 text-center font-display text-sm font-extrabold tracking-wide text-white">
                SPACE EXPLORER (Masthead)
              </div>
              <div className="relative rounded-md border-2 border-dashed border-red-400 bg-strand-media-tint/60 p-3 text-center">
                <span className="text-xs font-semibold text-strand-media-deep">Main Photo Placeholder</span>
                <span className="block text-xs text-strand-media-deep">Drag CORNER dots only!</span>
                <span className="absolute -top-1.5 -left-1.5 h-3 w-3 rounded-full bg-strand-media ring-2 ring-white" />
                <span className="absolute -top-1.5 -right-1.5 h-3 w-3 rounded-full bg-strand-media ring-2 ring-white" />
                <span className="absolute -bottom-1.5 -left-1.5 h-3 w-3 rounded-full bg-strand-media ring-2 ring-white" />
                <span className="absolute -bottom-1.5 -right-1.5 h-3 w-3 rounded-full bg-strand-media ring-2 ring-white" />
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-xs text-slate-600">
                <div className="rounded bg-slate-100 p-1.5">Short sub-heading &amp; readable facts</div>
                <div className="rounded bg-slate-100 p-1.5">High-contrast caption box</div>
              </div>
            </div>
          </div>
        </div>
      );

    case 'turtle-logo':
      return (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-emerald-200/80 pb-2">
            <span className="font-display font-bold text-emerald-950">Turtle Academy · Logo Playground</span>
            <span className="font-mono text-xs font-bold text-emerald-800">Rule of 360°</span>
          </div>
          <div className="grid grid-cols-12 gap-3 items-center">
            <div className="col-span-5 flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white p-3">
              <svg viewBox="0 0 110 110" className="h-24 w-24" aria-label="Logo turtle square diagram">
                <rect x="20" y="20" width="70" height="70" fill="none" stroke="#059669" strokeWidth="3.5" rx="2" />
                <polygon points="20,12 27,26 13,26" fill="#0f766e" />
                <text x="55" y="14" textAnchor="middle" fontSize="9" fill="#334155" fontWeight="bold">FD 100</text>
                <text x="96" y="24" textAnchor="start" fontSize="8" fill="#059669" fontWeight="bold">90°</text>
              </svg>
              <code className="mt-1 rounded bg-slate-900 px-2 py-1 font-mono text-xs font-bold text-emerald-300">
                REPEAT 4 [FD 100 RT 90]
              </code>
            </div>
            <div className="col-span-7 rounded-lg border border-slate-200 bg-white p-2.5 space-y-1.5">
              <div className="font-bold text-slate-800 text-xs">360° Polygon Cheat Table</div>
              <div className="grid grid-cols-3 gap-1 font-mono text-xs text-slate-700">
                <span className="font-bold text-slate-500">Shape</span>
                <span className="font-bold text-slate-500">Sides</span>
                <span className="font-bold text-slate-500">Turn (360÷n)</span>
                <span>Triangle</span><span>3</span><span className="font-bold text-emerald-700">RT 120</span>
                <span>Square</span><span>4</span><span className="font-bold text-emerald-700">RT 90</span>
                <span>Pentagon</span><span>5</span><span className="font-bold text-emerald-700">RT 72</span>
                <span>Hexagon</span><span>6</span><span className="font-bold text-emerald-700">RT 60</span>
                <span>Octagon</span><span>8</span><span className="font-bold text-emerald-700">RT 45</span>
              </div>
            </div>
          </div>
        </div>
      );

    case 'data-logger':
      return (
        <div className="rounded-xl border border-amber-200 bg-strand-data-tint/50 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-amber-200/80 pb-2">
            <span className="font-display font-bold text-strand-data-deep">Data Logger · Live Sensors &amp; Trend Graph</span>
            <span className="rounded-full bg-strand-media px-2 py-0.5 text-xs font-bold text-white">
              ● REC (1s interval)
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border border-amber-200 bg-white p-2">
              <div className="text-xs font-semibold text-amber-700">Light Sensor</div>
              <div className="font-mono text-sm font-extrabold text-slate-900">420 lux</div>
            </div>
            <div className="rounded-lg border border-amber-200 bg-white p-2">
              <div className="text-xs font-semibold text-strand-data-deep">Sound Sensor</div>
              <div className="font-mono text-sm font-extrabold text-slate-900">68 dB</div>
            </div>
            <div className="rounded-lg border border-red-200 bg-white p-2">
              <div className="text-xs font-semibold text-strand-media-deep">Temperature</div>
              <div className="font-mono text-sm font-extrabold text-slate-900">24.5 °C</div>
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-2.5">
            <svg viewBox="0 0 260 66" className="w-full h-16" aria-label="Sensor line graph with spike">
              <line x1="12" y1="54" x2="250" y2="54" stroke="#cbd5e1" strokeWidth="1" />
              <polyline
                fill="none"
                stroke="#0284c7"
                strokeWidth="2.5"
                points="16,46 56,44 96,42 136,14 176,40 216,43 246,45"
              />
              <circle cx="136" cy="14" r="4" fill="#e11d48" />
              <text x="144" y="16" fontSize="9" fill="#be123c" fontWeight="bold">Spike (Bell rang!)</text>
              <text x="18" y="38" fontSize="8" fill="#64748b">Steady baseline</text>
            </svg>
          </div>
        </div>
      );

    case 'photopea-paintnet':
      return (
        <div className="rounded-xl border border-red-200 bg-strand-media-tint/50 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-red-200/80 pb-2">
            <span className="font-display font-bold text-strand-media-deep">Photopea / Paint.NET Workspace Map</span>
            <span className="font-mono text-xs font-bold text-strand-media-deep">Ctrl+D = Deselect</span>
          </div>
          <div className="grid grid-cols-12 gap-2.5">
            <div className="col-span-4 rounded-lg border border-slate-200 bg-slate-900 p-2 space-y-1 text-xs text-slate-200 font-mono">
              <div className="text-red-300 font-bold mb-1">Toolbar</div>
              <div>[V] Move</div>
              <div>[L] Lasso Select</div>
              <div>[W] Magic Wand</div>
              <div className="text-amber-300 font-bold">[C] Crop</div>
              <div className="text-emerald-300 font-bold">[S] Clone Stamp</div>
            </div>
            <div className="col-span-5 flex flex-col justify-between rounded-lg border-2 border-dashed border-red-400 bg-white p-2.5 text-center">
              <span className="text-xs font-bold text-strand-media-deep">Canvas (Crop Frame)</span>
              <div className="my-2 rounded-md bg-gradient-to-br from-blue-200 via-amber-100 to-emerald-200 py-4 text-xs font-semibold text-slate-800">
                Alt+Click to sample
                <br />
                Clone Stamp source
              </div>
              <span className="text-xs text-slate-600">Image → Adjustments → Hue/Sat</span>
            </div>
            <div className="col-span-3 rounded-lg border border-slate-200 bg-white p-2 space-y-1 text-xs">
              <div className="font-bold text-slate-800">Layers</div>
              <div className="rounded bg-strand-media-tint px-1.5 py-1 font-semibold text-strand-media-deep">2. Cut-out</div>
              <div className="rounded bg-slate-100 px-1.5 py-1 text-slate-700">1. Scene</div>
            </div>
          </div>
        </div>
      );

    case 'crumble-selection':
      return (
        <div className="rounded-xl border border-emerald-200 bg-strand-programming-tint/50 p-3.5 sm:p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-emerald-200/80 pb-2">
            <span className="font-display font-bold text-strand-programming-deep">Crumble Circuit + Selection Flow</span>
            <span className="font-mono text-xs font-bold text-strand-programming-deep">Input → Process → Output</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center items-stretch">
            <div className="rounded-lg border border-blue-300 bg-white p-2.5 min-w-0">
              <div className="text-xs font-bold text-strand-systems-deep uppercase tracking-wide">Input</div>
              <div className="mt-1 font-semibold text-slate-900">Push Switch</div>
              <div className="font-mono text-xs text-slate-500">Pad A = HI / LO</div>
            </div>
            <div className="rounded-lg border-2 border-emerald-400 bg-strand-programming-tint/70 p-2.5 min-w-0">
              <div className="text-xs font-bold text-strand-programming-deep uppercase tracking-wide">Controller</div>
              <div className="mt-1 font-extrabold text-slate-900">Crumble</div>
              <div className="font-mono text-xs text-strand-programming-deep">if A is HI then…</div>
            </div>
            <div className="rounded-lg border border-emerald-300 bg-white p-2.5 min-w-0">
              <div className="text-xs font-bold text-emerald-700 uppercase tracking-wide">Outputs</div>
              <div className="mt-1 font-semibold text-slate-900">Sparkle + Motor</div>
              <div className="font-mono text-xs text-slate-500">Pad D &amp; Motor 1</div>
            </div>
          </div>
          <div className="rounded-lg bg-slate-900 px-3 py-2 font-mono text-xs text-amber-300 break-words">
            do forever → <span className="text-blue-300">if A is HI then</span>{' '}
            <span className="text-emerald-300">set sparkle 0 to green + motor 1 75%</span>
          </div>
        </div>
      );

    case 'j2data-database':
      return (
        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200/80 pb-2">
            <span className="font-display font-bold text-blue-950">J2Data Flat-File Table Anatomy</span>
            <div className="flex gap-1 text-xs font-bold">
              <span className="rounded bg-white px-1.5 py-0.5 text-slate-600 border border-slate-200">Form</span>
              <span className="rounded bg-blue-700 px-1.5 py-0.5 text-white">Table</span>
              <span className="rounded bg-white px-1.5 py-0.5 text-slate-600 border border-slate-200">Search</span>
              <span className="rounded bg-white px-1.5 py-0.5 text-slate-600 border border-slate-200">Chart</span>
            </div>
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="bg-emerald-50 border-b border-emerald-200 text-emerald-900">
                <tr>
                  <th className="px-2.5 py-1.5 font-bold">Field: Animal</th>
                  <th className="px-2.5 py-1.5 font-bold">Field: Diet</th>
                  <th className="px-2.5 py-1.5 font-bold">Field: Habitat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className="bg-strand-systems-tint/80 font-semibold text-strand-systems-deep">
                  <td className="px-2.5 py-1.5">Oryx (1 Record →)</td>
                  <td className="px-2.5 py-1.5">Herbivore</td>
                  <td className="px-2.5 py-1.5">Desert</td>
                </tr>
                <tr>
                  <td className="px-2.5 py-1.5">Sand Fox</td>
                  <td className="px-2.5 py-1.5">Carnivore</td>
                  <td className="px-2.5 py-1.5">Desert</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded bg-strand-systems-tint px-2 py-0.5 text-strand-systems-deep">Row = Record (R = R!)</span>
            <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-900">Column = Field</span>
            <span className="rounded bg-white border border-blue-200 px-2 py-0.5 text-blue-900">Filter: Habitat = Desert AND Diet = Carnivore</span>
          </div>
        </div>
      );

    case 'google-drawings':
      return (
        <div className="rounded-xl border border-red-200 bg-strand-media-tint/50 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-red-200/80 pb-2">
            <span className="font-display font-bold text-strand-media-deep">Google Drawings · Layered Vector Canvas</span>
            <span className="font-mono text-xs font-bold text-strand-media-deep">Ctrl+D Duplicate · Ctrl+Alt+G Group</span>
          </div>
          <div className="relative flex items-center justify-center rounded-lg border border-slate-200 bg-white py-5 px-4">
            {/* Red dashed vertical centre alignment guide */}
            <div className="pointer-events-none absolute inset-y-2 left-1/2 border-l-2 border-dashed border-red-400" />
            <div className="relative flex items-center gap-4">
              <div className="h-14 w-14 rounded-xl bg-blue-200 border-2 border-blue-500 flex items-center justify-center text-xs font-bold text-strand-systems-deep">
                Back
              </div>
              <div className="-ml-8 mt-3 h-14 w-14 rounded-full bg-amber-300 border-2 border-amber-600 flex items-center justify-center text-xs font-bold text-amber-950 shadow-xs">
                Middle
              </div>
              <div className="-ml-8 -mt-2 h-12 w-12 rounded-lg bg-strand-systems border-2 border-strand-systems-deep flex items-center justify-center text-xs font-bold text-white shadow-sm">
                Front
              </div>
            </div>
            <span className="absolute bottom-1.5 right-2.5 text-xs font-semibold text-strand-media">
              Red dashed line = Centred!
            </span>
          </div>
        </div>
      );

    case 'sheets-excel':
      return (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2.5 text-xs">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs">
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-bold text-slate-700">D2</span>
            <span className="font-bold text-emerald-700">fx</span>
            <span className="font-bold text-slate-900">=B2*C2</span>
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full border-collapse text-xs font-mono">
              <thead className="bg-slate-100 text-slate-600">
                <tr>
                  <th className="border border-slate-200 px-2 py-1 text-center w-8" />
                  <th className="border border-slate-200 px-2 py-1 text-center">A (Item)</th>
                  <th className="border border-slate-200 px-2 py-1 text-center">B (Price)</th>
                  <th className="border border-slate-200 px-2 py-1 text-center">C (Qty)</th>
                  <th className="border border-slate-200 px-2 py-1 text-center">D (Total)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-slate-200 bg-slate-50 px-2 py-1 text-center text-slate-500">2</td>
                  <td className="border border-slate-200 px-2 py-1 font-sans">Juice</td>
                  <td className="border border-slate-200 px-2 py-1 text-right">5</td>
                  <td className="border border-slate-200 px-2 py-1 text-right">4</td>
                  <td className="relative border-2 border-strand-systems bg-strand-systems-tint/60 px-2 py-1 text-right font-bold text-strand-systems-deep">
                    20
                    <span
                      title="Fill Handle"
                      className="absolute -bottom-1 -right-1 h-2.5 w-2.5 bg-strand-systems ring-1 ring-white"
                    />
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-200 bg-slate-50 px-2 py-1 text-center text-slate-500">3</td>
                  <td className="border border-slate-200 px-2 py-1 font-sans">Snacks</td>
                  <td className="border border-slate-200 px-2 py-1 text-right">10</td>
                  <td className="border border-slate-200 px-2 py-1 text-right">3</td>
                  <td className="border border-slate-200 px-2 py-1 text-right text-slate-700">30</td>
                </tr>
                <tr className="bg-emerald-50/80 font-bold">
                  <td className="border border-slate-200 bg-slate-50 px-2 py-1 text-center text-slate-500">4</td>
                  <td colSpan={3} className="border border-slate-200 px-2 py-1 font-sans text-right text-emerald-900">
                    Grand Total → =SUM(D2:D3)
                  </td>
                  <td className="border border-slate-200 px-2 py-1 text-right text-emerald-900">50</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      );

    case 'tinkercad-3d':
      return (
        <div className="rounded-xl border border-emerald-200 bg-strand-programming-tint/50 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-emerald-200/80 pb-2">
            <span className="font-display font-bold text-strand-programming-deep">Tinkercad 3D Workspace Anatomy</span>
            <span className="font-mono text-xs font-bold text-strand-programming-deep">L = Align · Ctrl+G = Group · D = Drop</span>
          </div>
          <div className="grid grid-cols-12 gap-2.5 items-center">
            <div className="col-span-3 flex flex-col items-center gap-1.5 rounded-lg border border-slate-200 bg-white p-2 text-center">
              <div className="h-11 w-11 rounded-md border-2 border-slate-400 bg-slate-100 flex items-center justify-center font-bold text-xs text-slate-700 shadow-xs">
                TOP
              </div>
              <span className="text-xs font-bold text-slate-700">ViewCube</span>
              <span className="text-xs text-slate-600">Orbit 360°</span>
            </div>
            <div className="col-span-6 flex flex-col items-center justify-center rounded-lg border-2 border-blue-300 bg-strand-systems-tint/60 p-3 text-center">
              <span className="text-xs font-bold text-slate-900">▲ Black Lift Cone</span>
              <div className="mt-1 flex items-end gap-2">
                <div className="h-12 w-14 rounded-md bg-strand-data border-2 border-strand-data-deep flex items-center justify-center text-xs font-bold text-slate-950">
                  Solid
                </div>
                <span className="font-extrabold text-slate-700">+</span>
                <div className="h-10 w-10 rounded-md border-2 border-dashed border-slate-600 bg-slate-300/60 flex items-center justify-center text-xs font-bold text-slate-800">
                  Hole
                </div>
              </div>
              <span className="mt-1.5 text-xs font-semibold text-strand-systems-deep">
                Blue Workplane Grid (mm) → Ctrl+G carves hollow!
              </span>
            </div>
            <div className="col-span-3 rounded-lg border border-slate-200 bg-white p-2 space-y-1 text-xs">
              <div className="font-bold text-slate-800">Shapes</div>
              <div className="rounded bg-strand-media-tint px-1.5 py-0.5 text-strand-media-deep font-semibold">Box</div>
              <div className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900 font-semibold">Cylinder</div>
              <div className="rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-900 font-semibold">Roof</div>
            </div>
          </div>
        </div>
      );

    case 'makecode-microbit':
      return (
        <div className="rounded-xl border border-blue-200 bg-strand-systems-tint/50 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-blue-200/80 pb-2">
            <span className="font-display font-bold text-strand-systems-deep">MakeCode micro:bit · Simulator + Blocks</span>
            <span className="font-mono text-xs font-bold text-strand-systems-deep">No hardware needed at home!</span>
          </div>
          <div className="grid grid-cols-12 gap-2.5 items-stretch">
            <div className="col-span-5 flex flex-col items-center justify-between rounded-xl bg-slate-900 p-2.5 text-white">
              <div className="flex w-full items-center justify-between text-xs">
                <span className="rounded bg-slate-700 px-1.5 py-0.5 font-bold">A</span>
                <span className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-amber-300">SHAKE</span>
                <span className="rounded bg-slate-700 px-1.5 py-0.5 font-bold">B</span>
              </div>
              <div className="my-2 grid grid-cols-5 gap-1">
                {Array.from({ length: 25 }).map((_, i) => {
                  const lit = [2, 6, 7, 8, 10, 12, 14, 17, 22].includes(i);
                  return (
                    <span
                      key={i}
                      className={`h-2 w-2 rounded-xs ${lit ? 'bg-strand-media' : 'bg-slate-700'}`}
                    />
                  );
                })}
              </div>
              <span className="text-xs text-slate-300">Live 5×5 LED Simulator</span>
            </div>
            <div className="col-span-7 flex flex-col justify-between gap-1.5 font-mono text-xs">
              <div className="rounded-lg bg-strand-systems px-2.5 py-1.5 text-white font-semibold">
                on start → <span className="rounded bg-strand-media px-1.5 py-0.5">set steps to 0</span>
              </div>
              <div className="rounded-lg bg-strand-media px-2.5 py-1.5 text-white font-semibold">
                on shake → <span className="rounded bg-strand-media px-1.5 py-0.5">change steps by 1</span>
              </div>
              <div className="rounded-lg bg-strand-programming px-2.5 py-1.5 text-white font-semibold">
                forever → show number (steps)
              </div>
            </div>
          </div>
        </div>
      );

    case 'network-explorer':
      return (
        <div className="rounded-xl border border-blue-200 bg-strand-systems-tint/50 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-blue-200/80 pb-2">
            <span className="font-display font-bold text-strand-systems-deep">School Network &amp; Internet Flow</span>
            <span className="font-mono text-xs font-bold text-strand-systems-deep">IPO · Switch · WAP · Router</span>
          </div>
          <div className="grid grid-cols-12 gap-2 items-center text-center">
            <div className="col-span-3 rounded-lg border-2 border-blue-300 bg-white p-2">
              <div className="font-bold text-slate-900">Devices</div>
              <div className="text-xs text-slate-600 mt-0.5">PC · Tablet · Printer</div>
              <div className="mt-1 rounded bg-strand-systems-tint px-1 py-0.5 text-xs font-bold text-strand-systems-deep">Input ↔ Output</div>
            </div>
            <div className="col-span-1 font-bold text-strand-systems-deep">⇄</div>
            <div className="col-span-4 rounded-lg border-2 border-blue-300 bg-strand-systems-tint p-2">
              <div className="font-bold text-strand-systems-deep">Switch + Wi-Fi WAP</div>
              <div className="text-xs text-strand-systems-deep mt-0.5">School File Server</div>
              <div className="mt-1 rounded bg-white px-1 py-0.5 text-xs font-semibold text-strand-systems-deep">Local School Network</div>
            </div>
            <div className="col-span-1 font-bold text-strand-systems-deep">⇄</div>
            <div className="col-span-3 rounded-lg border-2 border-emerald-400 bg-emerald-50 p-2">
              <div className="font-bold text-emerald-950">Router &amp; WWW</div>
              <div className="text-xs text-emerald-800 mt-0.5">Firewall + Web Servers</div>
              <div className="mt-1 rounded bg-white px-1 py-0.5 text-xs font-semibold text-emerald-900">Global Internet</div>
            </div>
          </div>
        </div>
      );

    case 'stop-motion':
      return (
        <div className="rounded-xl border border-red-200 bg-strand-media-tint/50 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-red-200/80 pb-2">
            <span className="font-display font-bold text-strand-media-deep">Stop-Frame Animator · Onion Skinning</span>
            <span className="rounded bg-strand-media-deep px-2 py-0.5 font-mono text-xs font-bold text-white">6 FPS · ONION ON</span>
          </div>
          <div className="rounded-lg border-2 border-slate-300 bg-white p-3 flex items-center justify-around">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-full border-2 border-dashed border-red-300 bg-strand-media-tint flex items-center justify-center text-xs font-bold text-red-500">
                F4
              </div>
              <span className="text-red-400 font-bold">→</span>
              <div className="h-9 w-9 rounded-full border-2 border-strand-media-deep bg-strand-media flex items-center justify-center text-xs font-bold text-white shadow-xs">
                F5
              </div>
            </div>
            <div className="text-xs text-slate-600 max-w-[160px]">
              <strong className="text-slate-900">Ghost F4</strong> helps you move <strong className="text-strand-media-deep">F5</strong> a tiny smooth step!
            </div>
          </div>
          <div className="grid grid-cols-6 gap-1 text-center font-mono text-xs">
            {['Title', 'F2', 'F3', 'F4', 'F5 ★', '+ Add'].map((lbl, idx) => (
              <div
                key={lbl}
                className={`rounded border px-1 py-1 font-bold ${
                  idx === 4
                    ? 'border-strand-media bg-strand-media-tint text-strand-media-deep'
                    : idx === 5
                      ? 'border-dashed border-slate-400 bg-white text-slate-700'
                      : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                {lbl}
              </div>
            ))}
          </div>
        </div>
      );

    case 'audacity-audio':
      return (
        <div className="rounded-xl border border-slate-700 bg-slate-950 text-slate-100 p-3.5 sm:p-4 space-y-2.5 text-xs shadow-md overflow-hidden">
          {/* Realistic DAW Transport & Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-blue-600 text-xs font-extrabold text-white">
                ♫
              </span>
              <span className="font-display font-extrabold text-white text-xs sm:text-sm">
                Multi-Track Audio Studio · Podcast Mix
              </span>
            </div>
            <div className="flex items-center gap-1.5 font-mono text-xs">
              <span className="rounded bg-slate-800 border border-slate-700 px-2 py-0.5 text-emerald-300 font-bold tabular-nums">
                00:14.2
              </span>
              <span className="rounded bg-amber-400 px-2 py-0.5 font-extrabold text-slate-950">
                STOP before editing!
              </span>
            </div>
          </div>

          {/* Transport buttons + dB meter */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1.5">
            <div className="flex items-center gap-1.5 font-mono text-xs font-bold">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-slate-800 text-slate-200 border border-slate-700" title="Rewind">⏮</span>
              <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-emerald-600 text-white" title="Play">▶</span>
              <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-slate-800 text-amber-300 border border-slate-700" title="Pause">⏸</span>
              <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-slate-800 text-slate-100 border border-slate-700" title="Stop">■</span>
              <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-rose-600 text-white" title="Record">●</span>
            </div>
            <div className="flex items-center gap-2 font-mono text-xs text-slate-300">
              <span>Output:</span>
              <div className="w-24 sm:w-32 h-2.5 rounded-full bg-slate-800 overflow-hidden border border-slate-700">
                <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-emerald-500 via-amber-400 to-rose-500" />
              </div>
              <span className="text-emerald-300 font-bold">-3 dB</span>
            </div>
          </div>

          {/* Timecode Ruler + Stereo Oscillating SVG Waveforms */}
          <div className="rounded-lg border border-slate-700/80 bg-slate-900/90 overflow-hidden">
            <svg viewBox="0 0 600 164" className="w-full h-auto block" role="img" aria-label="Realistic multi-track podcast audio waveform showing voice narration over faded backing music">
              {/* Timecode ruler */}
              <rect x="0" y="0" width="600" height="22" fill="#1e293b" />
              {[110, 180, 250, 320, 390, 460, 530].map((tx, idx) => (
                <g key={tx}>
                  <line x1={tx} y1="14" x2={tx} y2="22" stroke="#64748b" strokeWidth="1" />
                  <text x={tx} y="12" textAnchor="middle" fontSize="9" fill="#cbd5e1" fontFamily="monospace">
                    0:0{idx * 5}
                  </text>
                </g>
              ))}
              {/* Track 1: Voice */}
              <rect x="0" y="24" width="102" height="66" fill="#1e3a8a" />
              <rect x="8" y="32" width="86" height="22" rx="4" fill="#1d4ed8" />
              <text x="51" y="47" textAnchor="middle" fontSize="10" fontWeight="bold" fill="#ffffff" fontFamily="sans-serif">
                T1 · Voice
              </text>
              <rect x="8" y="60" width="38" height="18" rx="3" fill="#0f172a" />
              <text x="27" y="72" textAnchor="middle" fontSize="8.5" fontWeight="bold" fill="#93c5fd" fontFamily="monospace">
                Mute
              </text>
              <rect x="52" y="60" width="42" height="18" rx="3" fill="#0f172a" />
              <text x="73" y="72" textAnchor="middle" fontSize="8.5" fontWeight="bold" fill="#fcd34d" fontFamily="monospace">
                Solo
              </text>
              <rect x="102" y="24" width="498" height="66" fill="#0f172a" />
              <line x1="102" y1="57" x2="600" y2="57" stroke="#334155" strokeWidth="1" />
              <path
                d="M110,57 L122,56 L130,52 L138,61 L146,40 L154,73 L162,32 L170,82 L178,45 L186,69 L194,36 L202,77 L210,49 L218,65 L226,57 L240,56 L248,43 L256,71 L264,34 L272,80 L280,41 L288,73 L296,48 L304,66 L312,56 L326,57 L334,42 L342,72 L350,29 L358,84 L366,37 L374,77 L382,46 L390,68 L398,55 L412,57 L420,44 L428,70 L436,33 L444,81 L452,47 L460,67 L468,53 L476,61 L486,57 L502,57 L510,52 L518,62 L528,57 L592,57"
                fill="none"
                stroke="#60a5fa"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d="M110,57 L138,54 L146,42 L154,72 L162,35 L170,79 L178,48 L186,66 L194,39 L202,74 L218,62 L248,45 L256,69 L264,37 L272,77 L280,44 L288,70 L304,63 L334,45 L342,69 L350,33 L358,80 L366,40 L374,74 L390,64 L420,47 L428,67 L436,36 L444,78 L460,64 L592,57"
                fill="rgba(59,130,246,0.22)"
                stroke="none"
              />
              <text x="588" y="40" textAnchor="end" fontSize="9.5" fontWeight="bold" fill="#93c5fd" fontFamily="monospace">
                0 dB (Clear)
              </text>

              {/* Track 2: Backing Music with Fade Envelope */}
              <rect x="0" y="94" width="102" height="66" fill="#78350f" />
              <rect x="8" y="102" width="86" height="22" rx="4" fill="#d97706" />
              <text x="51" y="117" textAnchor="middle" fontSize="10" fontWeight="bold" fill="#ffffff" fontFamily="sans-serif">
                T2 · Music
              </text>
              <rect x="8" y="130" width="86" height="18" rx="3" fill="#0f172a" />
              <text x="51" y="142" textAnchor="middle" fontSize="8.5" fontWeight="bold" fill="#fcd34d" fontFamily="monospace">
                Auto-Duck ON
              </text>
              <rect x="102" y="94" width="498" height="66" fill="#0c111d" />
              <line x1="102" y1="127" x2="600" y2="127" stroke="#334155" strokeWidth="1" />
              <path
                d="M110,127 L118,103 L126,151 L134,105 L142,149 L150,111 L158,143 L166,118 L174,136 L182,122 L190,132 L198,123 L206,131 L214,123 L222,131 L230,122 L238,132 L246,123 L254,131 L262,123 L270,131 L278,123 L286,131 L294,122 L302,132 L310,123 L318,131 L326,123 L334,131 L342,123 L350,131 L358,122 L366,132 L374,123 L382,131 L390,123 L398,131 L406,123 L414,131 L422,123 L430,131 L438,123 L446,131 L454,122 L462,132 L470,121 L478,133 L486,117 L494,137 L502,109 L510,145 L518,103 L526,151 L534,107 L542,147 L550,115 L558,139 L566,121 L574,133 L582,125 L592,127"
                fill="none"
                stroke="#fbbf24"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {/* Volume ducking envelope line */}
              <polyline
                points="110,104 148,104 180,122 465,122 505,104 548,104 590,127"
                fill="none"
                stroke="#34d399"
                strokeWidth="1.6"
                strokeDasharray="5 3"
              />
              <text x="588" y="110" textAnchor="end" fontSize="9.5" fontWeight="bold" fill="#fde68a" fontFamily="monospace">
                −15 dB Fade
              </text>

              {/* Active Playhead Line */}
              <polygon points="274,14 286,14 280,23" fill="#f43f5e" />
              <line x1="280" y1="22" x2="280" y2="162" stroke="#f43f5e" strokeWidth="2.2" />
            </svg>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span><strong className="text-emerald-300">Green dashed line:</strong> music fades quieter under your voice.</span>
            <span className="font-mono text-rose-300 font-bold">Red line = Playhead</span>
          </div>
        </div>
      );

    case 'search-systems':
      return (
        <div className="rounded-xl border border-blue-200 bg-strand-systems-tint/50 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-blue-200/80 pb-2">
            <span className="font-display font-bold text-strand-systems-deep">Search Index, DNS &amp; Data Packets</span>
            <span className="font-mono text-xs font-bold text-strand-systems-deep">Y5 Crawlers · Y6 Packets</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-blue-300 bg-white p-2.5 space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-strand-systems-deep">Search Pipeline</div>
              <div className="font-mono text-xs text-slate-800">Crawler → Index → Rank Score</div>
              <div className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-xs font-semibold text-amber-900">
                Watch out for “Sponsored” Ads!
              </div>
            </div>
            <div className="rounded-lg border border-blue-300 bg-white p-2.5 space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-strand-systems-deep">Data Packet (2 of 4)</div>
              <div className="flex rounded overflow-hidden border border-blue-400 font-mono text-xs">
                <span className="bg-strand-systems text-white px-1.5 py-1 font-bold">HEADER: IP · 2/4</span>
                <span className="bg-strand-systems-tint text-strand-systems-deep px-1.5 py-1 flex-1 font-semibold">PAYLOAD</span>
              </div>
            </div>
          </div>
        </div>
      );

    case 'video-editor':
      return (
        <div className="rounded-xl border border-red-200 bg-strand-media-tint/60 p-3.5 sm:p-4 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-red-200/80 pb-2">
            <span className="font-display font-bold text-strand-media-deep">Clipchamp / iMovie · 16:9 Timeline</span>
            <span className="font-mono text-xs font-bold text-strand-media-deep">Press S = Split · Export MP4</span>
          </div>
          <div className="overflow-x-auto pb-1">
            <div className="min-w-[290px] space-y-1.5 font-mono text-xs">
              <div className="flex items-center gap-1.5">
                <span className="w-12 sm:w-16 shrink-0 font-bold text-slate-700">Titles</span>
                <div className="rounded border border-amber-400 bg-strand-data-tint px-2 py-1 font-bold text-strand-data-deep whitespace-nowrap">
                  Opening Title
                </div>
                <div className="flex-1" />
                <div className="rounded border border-amber-400 bg-strand-data-tint px-2 py-1 font-bold text-strand-data-deep whitespace-nowrap">
                  Credits
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-12 sm:w-16 shrink-0 font-bold text-slate-700">Video</span>
                <div className="flex-1 rounded border-2 border-strand-media-deep bg-strand-media px-2 py-1 text-white font-bold text-center">
                  1. Mid-Shot
                </div>
                <div className="flex-1 rounded border-2 border-strand-media-deep bg-strand-media-deep px-2 py-1 text-white font-bold text-center">
                  2. Close-Up
                </div>
                <div className="flex-1 rounded border-2 border-strand-media-deep bg-strand-media px-2 py-1 text-white font-bold text-center">
                  3. Summary
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-12 sm:w-16 shrink-0 font-bold text-slate-700">Music</span>
                <div className="flex-1 rounded border border-emerald-400 bg-emerald-100 px-2 py-1 font-semibold text-emerald-950">
                  Royalty-Free Track · Volume 12% · Fade Out
                </div>
              </div>
            </div>
          </div>
        </div>
      );

    case 'google-sites':
      return (
        <div className="rounded-xl border border-blue-200 bg-strand-systems-tint/50 p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between border-b border-blue-200/80 pb-2">
            <span className="font-display font-bold text-strand-systems-deep">Google Sites · Wireframe &amp; Breadcrumbs</span>
            <span className="font-mono text-xs font-bold text-strand-systems-deep">Desktop · Tablet · Phone</span>
          </div>
          <div className="rounded-lg border-2 border-slate-300 bg-white overflow-hidden">
            <div className="flex items-center justify-between bg-strand-systems-deep px-3 py-1.5 text-xs text-white">
              <span className="font-bold">World Nature Hub</span>
              <span className="flex gap-2 font-semibold text-blue-200">
                <span className="underline text-white">Home</span>
                <span>Habitats ▾</span>
                <span>Eco Tips</span>
              </span>
            </div>
            <div className="p-2.5 space-y-2">
              <div className="text-xs font-mono text-strand-systems-deep">Home &gt; Habitats &gt; Sea Turtles</div>
              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-7 rounded bg-slate-100 p-2 text-xs text-slate-700">
                  <strong className="text-slate-900 block">Heading (&lt;h1&gt;)</strong>
                  Original Y6 text + verified external link.
                </div>
                <div className="col-span-5 rounded border border-dashed border-blue-300 bg-strand-systems-tint/70 p-2 text-center text-xs font-bold text-strand-systems-deep">
                  CC Photo + Alt Text
                </div>
              </div>
            </div>
            <div className="border-t border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-600">
              Footer: Year 6 · NIS West Bay · Image Credits (CC BY)
            </div>
          </div>
        </div>
      );

    case 'scratch-3':
      return (
        <div className="rounded-xl border border-emerald-200 bg-strand-programming-tint/50 p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between border-b border-emerald-200/80 pb-2">
            <span className="font-display font-bold text-strand-programming-deep">
              Scratch 3.0 · 3-Zone Coding Workspace
            </span>
            <span className="font-mono text-xs font-bold text-strand-programming-deep">
              Blocks · Code Area · Stage
            </span>
          </div>
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-3 rounded-lg border border-slate-200 bg-white p-2 space-y-1">
              <div className="font-bold text-slate-800">Palette</div>
              <div className="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-900">Events</div>
              <div className="rounded bg-blue-100 px-1.5 py-0.5 font-semibold text-blue-900">Motion</div>
              <div className="rounded bg-orange-100 px-1.5 py-0.5 font-semibold text-orange-900">Control</div>
              <div className="rounded bg-rose-100 px-1.5 py-0.5 font-semibold text-rose-900">Variables</div>
            </div>
            <div className="col-span-5 rounded-lg border border-slate-200 bg-white p-2 space-y-1 font-mono">
              <div className="font-sans font-bold text-slate-800">Code Area</div>
              <div className="rounded bg-amber-400 px-2 py-1 font-bold text-slate-950">
                when green flag clicked
              </div>
              <div className="rounded bg-orange-500 px-2 py-1 font-bold text-white">
                set [score v] to (0)
              </div>
              <div className="rounded bg-blue-600 px-2 py-1 font-bold text-white">
                go to x: (0) y: (0)
              </div>
            </div>
            <div className="col-span-4 rounded-lg border border-emerald-300 bg-white p-2 flex flex-col justify-between">
              <div className="flex items-center justify-between border-b border-slate-100 pb-1">
                <span className="font-bold text-slate-800">Stage</span>
                <span className="rounded bg-emerald-600 px-1.5 py-0.5 font-bold text-white">Go</span>
              </div>
              <div className="my-2 rounded-md border border-dashed border-emerald-300 bg-emerald-50/70 py-3 text-center font-mono font-bold text-strand-programming-deep">
                X: 0 · Y: 0
              </div>
              <div className="rounded bg-slate-100 px-2 py-1 text-center font-semibold text-slate-700">
                Active Sprite: Cat
              </div>
            </div>
          </div>
        </div>
      );
  }
}

// ============================================================================
// FULL-SCREEN PROJECTION MODAL FOR ANY KS2 COMPUTING TOOL
// ============================================================================
export function ComputingToolLightbox({
  tool,
  teacherMode = false,
  onClose,
}: {
  tool: ComputingToolGuide;
  teacherMode?: boolean;
  onClose: () => void;
}) {
  useLockBodyScroll(true);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-2 sm:p-5 backdrop-blur-xs no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={tool.name}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 sm:px-5 py-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-strand-systems-deep">
              <span>{tool.yearGroups.join(' · ')}</span>
            </div>
            <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 truncate">
              {tool.name}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 max-w-full">
            <SpeechButton
              text={`${tool.name}. ${tool.beginnerOverview} How to start: ${tool.whereToStart}`}
              label={`Read ${tool.shortName} guide aloud`}
            />
            <span className="hidden sm:inline-flex">
              <ToolCopyButton url={tool.primaryUrl} label="Copy Link" compact />
            </span>
            <a
              href={tool.primaryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="studio-btn-primary text-xs px-3 py-1.5 max-w-full whitespace-normal text-left leading-snug"
            >
              <span>{tool.primaryUrlLabel}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close tool guide"
              className="studio-btn-secondary p-1.5 shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
          <ToolSafetyStrip toolId={tool.id} />

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <ToolWorkspaceDiagram toolId={tool.id} />
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between gap-4">
              <p className="text-sm sm:text-base leading-relaxed text-slate-700">
                {tool.beginnerOverview}
              </p>

              <div className="rounded-xl border border-blue-200 bg-strand-systems-tint/70 p-4 text-xs sm:text-sm text-strand-systems-deep">
                <div className="flex items-center gap-1.5 font-bold text-strand-systems-deep mb-1">
                  <MousePointerClick className="h-4 w-4 shrink-0" />
                  <span>Where to Start</span>
                </div>
                <p className="leading-relaxed">{tool.whereToStart}</p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Workspace Tour (Where Everything Lives)
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {tool.workspaceCallouts.map((c) => (
                <div
                  key={c.badge}
                  className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs sm:text-sm"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-strand-systems font-mono text-xs font-bold text-white">
                    {c.badge}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900">{c.area}</p>
                    <p className="text-slate-600 leading-relaxed">{c.explanation}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {tool.essentialTools.map((et, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs sm:text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-bold text-slate-900">{et.label}</span>
                  {et.shortcutOrSyntax && (
                    <code className="rounded bg-white border border-slate-200 px-2 py-0.5 font-mono text-xs font-bold text-strand-systems-deep">
                      {et.shortcutOrSyntax}
                    </code>
                  )}
                </div>
                <p className="mt-1.5 text-slate-600 leading-relaxed">{et.meaning}</p>
              </div>
            ))}
          </div>

          {teacherMode && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs sm:text-sm text-amber-950">
              <div className="flex items-center gap-1.5 font-bold text-amber-900 mb-1">
                <Presentation className="h-4 w-4 shrink-0" />
                <span>Teacher Whiteboard Demo Tip</span>
              </div>
              <p className="leading-relaxed">{tool.teacherBoardTip}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// CONTEXTUAL LESSON SPOTLIGHT (AUTO-SHOWN FOR ALL 66 NON-SCRATCH LESSONS!)
// ============================================================================
export function ComputingToolSpotlight({
  lesson,
  unit,
  onOpenAllTools,
}: {
  lesson: Lesson;
  unit: Unit;
  onOpenAllTools?: () => void;
}) {
  const tool = useMemo(() => getComputingToolForLesson(lesson, unit), [lesson, unit]);
  const [showModal, setShowModal] = useState(false);

  if (!tool) return null;

  return (
    <>
      <section className="studio-card lesson-frame-vermilion p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-1 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-strand-systems-deep">
              <Wrench className="h-4 w-4 shrink-0" />
              <span>Interactive Software Visual Guide · {tool.shortName}</span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
              {tool.name} — Quick-Start Cheat Sheet
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">{tool.tagline}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print max-w-full">
            <a
              href={tool.primaryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="studio-btn-primary text-xs px-3.5 py-2 max-w-full whitespace-normal text-left leading-snug"
            >
              <span>{tool.primaryUrlLabel}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            </a>
            <ToolCopyButton url={tool.primaryUrl} label="Copy Link" />
            {tool.secondaryUrl && tool.secondaryUrlLabel && (
              <a
                href={tool.secondaryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="studio-btn-secondary text-xs px-3 py-2 max-w-full whitespace-normal text-left leading-snug"
              >
                <span>{tool.secondaryUrlLabel}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
            )}
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="studio-btn-secondary text-xs px-3 py-2 whitespace-nowrap"
            >
              <Maximize2 className="h-3.5 w-3.5 shrink-0" />
              Zoom Guide
            </button>
            {onOpenAllTools && (
              <button
                type="button"
                onClick={onOpenAllTools}
                className="studio-btn-secondary text-xs px-3 py-2 whitespace-nowrap"
              >
                All Computing Tools
              </button>
            )}
          </div>
        </div>

        {/* External EdTech Privacy & Supervision Notice */}
        <ToolSafetyStrip toolId={tool.id} />

        {/* Balanced Interactive Workspace Diagram + Overview / Where to Start */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <ToolWorkspaceDiagram toolId={tool.id} />
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between gap-3">
            <p className="text-sm leading-relaxed text-slate-700">{tool.beginnerOverview}</p>

            <div className="rounded-xl border border-blue-200 bg-strand-systems-tint/70 px-4 py-3 text-xs sm:text-sm text-strand-systems-deep">
              <div className="flex items-center justify-between gap-2 mb-1">
                <strong className="font-semibold text-strand-systems-deep">How to Get Started:</strong>
                <SpeechButton
                  text={`${tool.name}. ${tool.beginnerOverview} ${tool.whereToStart}`}
                  label={`Read ${tool.shortName} overview aloud`}
                />
              </div>
              <p className="leading-relaxed">{tool.whereToStart}</p>
            </div>
          </div>
        </div>

        {/* Full-Width Interactive Essential Buttons, Commands & Shortcuts */}
        <InteractiveShortcutsGrid items={tool.essentialTools} />

        {/* Common Beginner Traps */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-slate-100 pt-4">
          {tool.commonTraps.map((t, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 text-xs sm:text-sm space-y-1"
            >
              <div className="flex items-center gap-1.5 font-bold text-amber-900">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>Watch out: {t.trap}</span>
              </div>
              <p className="text-slate-700 leading-relaxed">
                <strong className="text-emerald-800">Quick Fix:</strong> {t.fix}
              </p>
            </div>
          ))}
        </div>
      </section>

      {showModal && (
        <ComputingToolLightbox tool={tool} onClose={() => setShowModal(false)} />
      )}
    </>
  );
}

// ============================================================================
// FULL INTERACTIVE KS2 COMPUTING TOOLS ATLAS (SCOPED BY YEAR GROUP & LESSON)
// ============================================================================
interface ComputingToolsFullAtlasProps {
  teacherMode?: boolean;
  /** In pupil mode, strictly restricts displayed tools to this Year Group */
  yearGroup?: YearGroup;
  /** In teacher mode, initial Year Group filter tab */
  initialYearGroup?: 'all' | YearGroup;
  /** Current lesson & unit to highlight "This Week's Tool" first */
  activeLesson?: Lesson | null;
  activeUnit?: Unit | null;
  /** Optional teacher cap on how many tool guides pupils can see at once */
  maxResources?: number | null;
}

export function ComputingToolsFullAtlas({
  teacherMode = false,
  yearGroup,
  initialYearGroup,
  activeLesson,
  activeUnit,
  maxResources = null,
}: ComputingToolsFullAtlasProps) {
  const [selectedYearTab, setSelectedYearTab] = useState<'all' | YearGroup>(
    teacherMode ? (initialYearGroup ?? 'all') : (yearGroup ?? 'all')
  );
  const [groupFilter, setGroupFilter] = useState<'all' | ComputingToolGroup>('all');
  const [query, setQuery] = useState('');
  const [modalTool, setModalTool] = useState<ComputingToolGuide | null>(null);

  useEffect(() => {
    if (teacherMode && initialYearGroup) {
      setSelectedYearTab(initialYearGroup);
    } else if (!teacherMode && yearGroup) {
      setSelectedYearTab(yearGroup);
    }
  }, [teacherMode, initialYearGroup, yearGroup]);

  const currentLessonTool = useMemo(
    () => (activeLesson && activeUnit ? getComputingToolForLesson(activeLesson, activeUnit) : null),
    [activeLesson, activeUnit]
  );

  // Base pool: Pupils strictly see their own Year Group's tools; Teachers filter cleanly by Year Group tab
  const yearScopedTools = useMemo(() => {
    const activeYr = !teacherMode && yearGroup ? yearGroup : selectedYearTab;
    const base =
      activeYr === 'all'
        ? KS2_TOOL_GUIDES
        : KS2_TOOL_GUIDES.filter((t) => t.yearGroups.includes(activeYr));

    const sorted = !currentLessonTool
      ? base
      : [...base].sort((a, b) => {
          if (a.id === currentLessonTool.id) return -1;
          if (b.id === currentLessonTool.id) return 1;
          return 0;
        });

    if (!teacherMode && typeof maxResources === 'number') {
      return sorted.slice(0, Math.max(0, maxResources));
    }
    return sorted;
  }, [teacherMode, yearGroup, selectedYearTab, currentLessonTool, maxResources]);

  const availableGroups = useMemo(
    () =>
      COMPUTING_TOOL_GROUPS.filter((grp) => yearScopedTools.some((t) => t.group === grp.id)),
    [yearScopedTools]
  );

  const effectiveGroupFilter =
    groupFilter === 'all' || availableGroups.some((g) => g.id === groupFilter)
      ? groupFilter
      : 'all';

  const visibleTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    return yearScopedTools.filter((t) => {
      if (effectiveGroupFilter !== 'all' && t.group !== effectiveGroupFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.tagline.toLowerCase().includes(q) ||
        t.beginnerOverview.toLowerCase().includes(q) ||
        t.searchKeywords.some((k) => k.toLowerCase().includes(q)) ||
        t.essentialTools.some(
          (e) =>
            e.label.toLowerCase().includes(q) ||
            (e.shortcutOrSyntax ?? '').toLowerCase().includes(q) ||
            e.meaning.toLowerCase().includes(q)
        )
      );
    });
  }, [yearScopedTools, effectiveGroupFilter, query]);

  const isPupilScoped = !teacherMode && Boolean(yearGroup);

  return (
    <div className="space-y-6">
      <section className="studio-card p-6 space-y-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-strand-systems-deep">
            <Layers className="h-4 w-4" />
            <span>
              {isPupilScoped
                ? `${yearGroup} Computing Software Guides · Organised for Your Class`
                : `Computing Tools Atlas · ${selectedYearTab === 'all' ? 'All Years 3–6' : selectedYearTab}`}
            </span>
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
            {isPupilScoped
              ? `My ${yearGroup} Computing Tools`
              : 'Computing Software Visual Guides'}
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            {isPupilScoped
              ? `Showing only the ${yearScopedTools.length} software guides used in ${yearGroup} Computing — with workspace diagrams, exact buttons, and quick fixes.`
              : 'Browse software guides by Year Group and tool category — with workspace diagrams, shortcuts, and whiteboard teaching tips.'}
          </p>
        </div>

        {/* Teacher Year-Group Category Tabs — Equal-Width Symmetrical Grid */}
        {teacherMode && (
          <div className="border-t border-ink-primary/12 pt-4 space-y-2">
            <span className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Year Group Filter
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {([...ALL_YEAR_GROUPS, 'all'] as const).map((yr) => {
                const active = selectedYearTab === yr;
                const count =
                  yr === 'all'
                    ? KS2_TOOL_GUIDES.length
                    : KS2_TOOL_GUIDES.filter((t) => t.yearGroups.includes(yr)).length;
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setSelectedYearTab(yr)}
                    className={`${
                      active ? 'studio-tab-active' : 'studio-tab-inactive'
                    } h-9 w-full text-xs px-2`}
                  >
                    <span className="truncate">
                      {yr === 'all' ? `All Years (${count})` : `${yr} (${count})`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input aria-label="Search query"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${isPupilScoped ? `${yearGroup} ` : ''}tools, buttons, or shortcuts…`}
              className="studio-input w-full pl-10 pr-8 py-2 text-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg border border-slate-300 bg-slate-100 p-1 text-slate-700 hover:bg-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {availableGroups.length > 1 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setGroupFilter('all')}
                className={
                  effectiveGroupFilter === 'all'
                    ? 'studio-tab-active text-xs px-3 py-1.5'
                    : 'studio-tab-inactive text-xs px-3 py-1.5'
                }
              >
                <Sparkles className="h-3.5 w-3.5" />
                All ({yearScopedTools.length})
              </button>
              {availableGroups.map((grp) => (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => setGroupFilter(grp.id)}
                  className={
                    effectiveGroupFilter === grp.id
                      ? 'studio-tab-active text-xs px-3 py-1.5'
                      : 'studio-tab-inactive text-xs px-3 py-1.5'
                  }
                >
                  {grp.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {visibleTools.length === 0 ? (
        <div className="studio-card p-10 text-center text-sm text-slate-600">
          No Computing tools matched “{query}”. Clear your search to see all {yearScopedTools.length} tools.
        </div>
      ) : (
        <div className="space-y-6">
          {visibleTools.map((tool) => {
            const isCurrentTool = currentLessonTool?.id === tool.id;
            return (
              <article
                key={tool.id}
                className={`studio-card p-5 sm:p-6 space-y-5 ${
                  isCurrentTool ? 'border-2 border-blue-400 ring-2 ring-blue-100' : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {isCurrentTool && (
                        <span className="inline-flex items-center gap-1 rounded-lg border-2 border-strand-systems-deep bg-strand-systems px-2.5 py-0.5 text-xs font-bold text-white">
                          This Lesson’s Tool
                        </span>
                      )}
                      <span
                        className={`inline-flex rounded-lg border px-2.5 py-0.5 text-xs font-bold ${tool.badgeClasses}`}
                      >
                        {tool.yearGroups.join(' · ')}
                      </span>
                      <span className="text-xs font-semibold text-slate-600">{tool.shortName}</span>
                    </div>
                    <h2 className="mt-1.5 font-display text-lg font-extrabold text-slate-900">
                      {tool.name}
                    </h2>
                    <p className="text-xs text-slate-600">{tool.tagline}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 max-w-full">
                    <SpeechButton
                      text={`${tool.name}. ${tool.beginnerOverview}`}
                      label={`Read ${tool.shortName} overview aloud`}
                    />
                    <ToolCopyButton url={tool.primaryUrl} label="Copy Link" compact />
                    <a
                      href={tool.primaryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="studio-btn-primary text-xs px-3 py-1.5 max-w-full whitespace-normal text-left leading-snug"
                    >
                      <span>{tool.primaryUrlLabel}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setModalTool(tool)}
                      className="studio-btn-secondary text-xs px-3 py-1.5 whitespace-nowrap"
                    >
                      <Maximize2 className="h-3.5 w-3.5 shrink-0" />
                      {teacherMode ? 'Project Full Screen' : 'Zoom Guide'}
                    </button>
                  </div>
                </div>

                <ToolSafetyStrip toolId={tool.id} />

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
                <div className="lg:col-span-7 flex flex-col justify-center">
                  <ToolWorkspaceDiagram toolId={tool.id} />
                </div>
                <div className="lg:col-span-5 flex flex-col justify-between gap-3">
                  <p className="text-sm leading-relaxed text-slate-700">{tool.beginnerOverview}</p>
                  <div className="rounded-xl border border-blue-200 bg-strand-systems-tint/70 px-3.5 py-2.5 text-xs text-strand-systems-deep">
                    <strong className="font-semibold text-strand-systems-deep">Where to Start: </strong>
                    {tool.whereToStart}
                  </div>
                  {teacherMode && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950">
                      <strong className="font-semibold">Teacher Whiteboard Tip: </strong>
                      {tool.teacherBoardTip}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {tool.essentialTools.map((et, i) => (
                  <div key={i} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
                    <p className="font-bold text-slate-900">{et.label}</p>
                    {et.shortcutOrSyntax && (
                      <code className="mt-0.5 inline-block rounded bg-white border border-slate-200 px-1.5 py-0.5 font-mono text-xs font-bold text-strand-systems-deep">
                        {et.shortcutOrSyntax}
                      </code>
                    )}
                    <p className="mt-1 text-slate-600 leading-relaxed">{et.meaning}</p>
                  </div>
                ))}
              </div>
              </article>
            );
          })}
        </div>
      )}

      {modalTool && (
        <ComputingToolLightbox
          tool={modalTool}
          teacherMode={teacherMode}
          onClose={() => setModalTool(null)}
        />
      )}
    </div>
  );
}

// ============================================================================
// TEACHER DELIVERY COMPANION CARD FOR NON-SCRATCH LESSONS
// ============================================================================
export function TeacherToolBoardCard({ lesson, unit }: { lesson: Lesson; unit: Unit }) {
  const tool = useMemo(() => getComputingToolForLesson(lesson, unit), [lesson, unit]);
  const [showModal, setShowModal] = useState(false);

  if (!tool) return null;

  return (
    <>
      <div className="rounded-xl border border-blue-200 bg-strand-systems-tint/60 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-strand-systems-deep">
            <Presentation className="h-4 w-4 text-strand-systems-deep" />
            <span>Whiteboard Tool Guide · {tool.shortName}</span>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={tool.primaryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-strand-systems-deep hover:underline whitespace-nowrap"
            >
              Open Tool
              <ExternalLink className="h-3 w-3" />
            </a>
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-strand-systems px-2.5 py-1 text-xs font-semibold text-white hover:bg-strand-systems-deep whitespace-nowrap"
            >
              <Maximize2 className="h-3 w-3" />
              Project Guide
            </button>
          </div>
        </div>

        <ToolSafetyStrip toolId={tool.id} />

        <ToolWorkspaceDiagram toolId={tool.id} />

        <div className="rounded-lg border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs text-amber-950">
          <strong className="font-semibold">Teacher Demo Tip: </strong>
          {tool.teacherBoardTip}
        </div>
      </div>

      {showModal && (
        <ComputingToolLightbox tool={tool} teacherMode onClose={() => setShowModal(false)} />
      )}
    </>
  );
}
