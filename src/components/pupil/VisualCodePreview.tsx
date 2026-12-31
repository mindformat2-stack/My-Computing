import {
  ArrowRight,
  Code2,
  Cpu,
  Database,
  Film,
  Globe,
  HardDrive,
  Monitor,
  Network,
  Radio,
  Table2,
  Terminal,
} from 'lucide-react';
import type { VisualPreview } from '../../types/afl';

interface VisualCodePreviewProps {
  preview: VisualPreview;
}

export function VisualCodePreview({ preview }: VisualCodePreviewProps) {
  return (
    <div className="rounded-xl border border-slate-200/90 bg-slate-50/90 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
          {preview.kind === 'logo' && <Terminal className="h-4 w-4 text-strand-systems-deep" />}
          {preview.kind === 'scratch' && <Cpu className="h-4 w-4 text-strand-systems-deep" />}
          {preview.kind === 'spreadsheet' && <Table2 className="h-4 w-4 text-strand-systems-deep" />}
          {preview.kind === 'network' && <Network className="h-4 w-4 text-strand-systems-deep" />}
          {preview.kind === 'html' && <Code2 className="h-4 w-4 text-strand-systems-deep" />}
          {preview.kind === 'microbit' && <Cpu className="h-4 w-4 text-strand-programming-deep" />}
          {preview.kind === 'database' && <Database className="h-4 w-4 text-strand-data-deep" />}
          {preview.kind === 'media' && <Film className="h-4 w-4 text-strand-media-deep" />}
          <span>Visual Stage Preview — {preview.title}</span>
        </div>
        <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 font-mono text-xs font-semibold uppercase tracking-wide text-slate-500">
          {preview.kind}
        </span>
      </div>

      {preview.kind === 'logo' && <LogoCanvasPreview preview={preview} />}
      {preview.kind === 'scratch' && <ScratchBlocksPreview preview={preview} />}
      {preview.kind === 'spreadsheet' && <SpreadsheetGridPreview preview={preview} />}
      {preview.kind === 'network' && <NetworkFlowPreview preview={preview} />}
      {preview.kind === 'html' && <HtmlSplitPreview preview={preview} />}
      {preview.kind === 'microbit' && <MicrobitBoardPreview preview={preview} />}
      {preview.kind === 'database' && <DatabaseQueryPreview preview={preview} />}
      {preview.kind === 'media' && <MediaStudioPreview preview={preview} />}

      {preview.caption && (
        <p className="text-xs leading-relaxed text-slate-600">{preview.caption}</p>
      )}
    </div>
  );
}

function LogoCanvasPreview({
  preview,
}: {
  preview: Extract<VisualPreview, { kind: 'logo' }>;
}) {
  const step = preview.stepLength ?? 48;
  // Trace turtle coordinates starting centred-left facing UP (-90deg)
  const points: Array<{ x: number; y: number }> = [{ x: 0, y: 0 }];
  let x = 0;
  let y = 0;
  let angleDeg = -90;

  for (let i = 0; i < preview.repeatCount; i++) {
    const rad = (angleDeg * Math.PI) / 180;
    x += Math.cos(rad) * step;
    y += Math.sin(rad) * step;
    points.push({ x, y });
    angleDeg += preview.actualAngle;
  }

  // Normalise bounding box to fit nicely in 260x150 SVG
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  const scale = Math.min(180 / width, 100 / height, 1.35);
  const offsetX = 140 - ((minX + maxX) / 2) * scale;
  const offsetY = 76 - ((minY + maxY) / 2) * scale;

  const mapped = points.map((p) => ({
    x: p.x * scale + offsetX,
    y: p.y * scale + offsetY,
  }));

  const pathD = mapped
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const startPt = mapped[0];
  const endPt = mapped[mapped.length - 1];
  const distToStart = Math.hypot(endPt.x - startPt.x, endPt.y - startPt.y);
  const isClosed = distToStart < 4 && preview.repeatCount === preview.targetSides;
  const totalTurn = preview.repeatCount * preview.actualAngle;

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-center rounded-xl border border-slate-200 bg-white p-3">
      <div className="sm:col-span-7 flex justify-center">
        <svg
          viewBox="0 0 280 152"
          className="h-36 w-full max-w-[280px] rounded-lg bg-slate-50 border border-slate-200/80"
          role="img"
          aria-label={`Logo turtle path for ${preview.title}`}
        >
          {/* Subtle grid */}
          <defs>
            <pattern id="logo-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e2e8f0" strokeWidth="0.7" />
            </pattern>
          </defs>
          <rect width="280" height="152" fill="url(#logo-grid)" />

          {/* Dashed gap indicator if not closed */}
          {!isClosed && (
            <line
              x1={endPt.x}
              y1={endPt.y}
              x2={startPt.x}
              y2={startPt.y}
              stroke="#f43f5e"
              strokeWidth="2"
              strokeDasharray="4 4"
            />
          )}

          {/* Drawn turtle path */}
          <path
            d={pathD}
            fill={isClosed ? 'rgba(16, 185, 129, 0.12)' : 'none'}
            stroke={isClosed ? '#059669' : '#3730a3'}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Start dot */}
          <circle cx={startPt.x} cy={startPt.y} r="4.5" fill="#0f172a" />
          {/* End turtle marker */}
          <circle
            cx={endPt.x}
            cy={endPt.y}
            r="5.5"
            fill={isClosed ? '#10b981' : '#f43f5e'}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        </svg>
      </div>

      <div className="sm:col-span-5 space-y-2 text-xs">
        <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 font-mono text-slate-800">
          REPEAT {preview.repeatCount} [FD {step} RT {preview.actualAngle}]
        </div>
        <div className="flex items-center justify-between text-slate-600 tabular-nums">
          <span>Total Turtle Turn:</span>
          <strong className={`font-mono ${totalTurn === 360 ? 'text-emerald-700' : 'text-strand-media-deep'}`}>
            {totalTurn}° {totalTurn === 360 ? '(Closed!)' : '(Needs 360°)'}
          </strong>
        </div>
        <div className="flex items-center justify-between text-slate-600 tabular-nums">
          <span>Target Polygon:</span>
          <strong className="font-mono text-slate-900">{preview.targetSides} sides</strong>
        </div>
      </div>
    </div>
  );
}

function ScratchBlocksPreview({
  preview,
}: {
  preview: Extract<VisualPreview, { kind: 'scratch' }>;
}) {
  const categoryColors: Record<
    Extract<VisualPreview, { kind: 'scratch' }>['blocks'][number]['category'],
    string
  > = {
    event: 'bg-amber-400 text-slate-950 border-amber-500 rounded-t-2xl',
    motion: 'bg-blue-600 text-white border-blue-700',
    looks: 'bg-violet-600 text-white border-violet-700',
    sound: 'bg-fuchsia-600 text-white border-fuchsia-700',
    control: 'bg-orange-500 text-white border-orange-600',
    variable: 'bg-orange-600 text-white border-orange-700',
    sensing: 'bg-sky-500 text-white border-sky-600',
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-col items-start gap-1">
        {preview.blocks.map((block, idx) => (
          <div
            key={idx}
            style={{ marginLeft: `${(block.indent ?? 0) * 20}px` }}
            className={`inline-flex items-center rounded-lg border px-3.5 py-1.5 font-mono text-xs font-semibold shadow-xs ${categoryColors[block.category]}`}
          >
            {block.label}
          </div>
        ))}
      </div>
    </div>
  );
}

function SpreadsheetGridPreview({
  preview,
}: {
  preview: Extract<VisualPreview, { kind: 'spreadsheet' }>;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      {preview.formulaBar && (
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs">
          <span className="rounded bg-white border border-slate-300 px-2 py-0.5 font-bold text-strand-systems-deep">
            {preview.formulaBar.cellRef}
          </span>
          <span className="italic text-slate-400">fx</span>
          <span className="font-semibold text-slate-900">{preview.formulaBar.formula}</span>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left font-mono text-xs">
          <thead>
            <tr className="bg-slate-100 text-slate-600 border-b border-slate-200">
              <th className="w-8 border-r border-slate-200 px-2 py-1.5 text-center">#</th>
              {preview.columns.map((col, idx) => (
                <th key={idx} className="border-r border-slate-200 px-3 py-1.5 font-semibold last:border-r-0">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 tabular-nums">
            {preview.rows.map((row) => (
              <tr key={row.rowNum}>
                <td className="border-r border-slate-200 bg-slate-50 px-2 py-1.5 text-center text-slate-400">
                  {row.rowNum}
                </td>
                {row.cells.map((cell, cIdx) => {
                  const isHighlighted = row.highlightCol === cIdx;
                  return (
                    <td
                      key={cIdx}
                      className={`border-r border-slate-200 px-3 py-1.5 last:border-r-0 ${
                        isHighlighted
                          ? 'bg-strand-systems-tint font-bold text-strand-systems-deep ring-1 ring-inset ring-blue-500'
                          : 'text-slate-800'
                      }`}
                    >
                      {cell}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function NetworkFlowPreview({
  preview,
}: {
  preview: Extract<VisualPreview, { kind: 'network' }>;
}) {
  const iconForRole = (
    role: Extract<VisualPreview, { kind: 'network' }>['nodes'][number]['role']
  ) => {
    switch (role) {
      case 'device':
        return Monitor;
      case 'wap':
        return Radio;
      case 'switch':
        return Network;
      case 'router':
        return Globe;
      case 'server':
        return HardDrive;
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
        {preview.nodes.map((node, idx) => {
          const Icon = iconForRole(node.role);
          return (
            <div key={node.id} className="flex items-center gap-2 sm:gap-3">
              <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-center min-w-[92px]">
                <Icon className="h-5 w-5 text-strand-systems-deep" />
                <span className="mt-1 font-mono text-xs font-semibold text-slate-900">
                  {node.label}
                </span>
              </div>
              {idx < preview.nodes.length - 1 && (
                <ArrowRight className="h-4 w-4 text-blue-400 shrink-0" />
              )}
            </div>
          );
        })}
      </div>
      {preview.highlightPacket && (
        <div className="flex justify-center">
          <span className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-strand-systems-tint px-3 py-1 font-mono text-xs font-semibold text-strand-systems-deep">
            Data Packet: {preview.highlightPacket}
          </span>
        </div>
      )}
    </div>
  );
}

function HtmlSplitPreview({
  preview,
}: {
  preview: Extract<VisualPreview, { kind: 'html' }>;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <pre className="rounded-xl bg-slate-900 p-3.5 font-mono text-xs text-sky-300 overflow-x-auto leading-relaxed">
        {preview.codeLines.join('\n')}
      </pre>
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center gap-1.5 border-b border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-mono text-slate-500">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          <span className="ml-1 truncate">browser-preview.html</span>
        </div>
        <div className="p-3.5 space-y-2">
          <p className="font-display text-sm font-extrabold text-slate-900">
            {preview.renderedHeading}
          </p>
          <p className="text-xs leading-relaxed text-slate-600">{preview.renderedBody}</p>
          {preview.linkLabel && (
            <span className="inline-block text-xs font-bold text-blue-700 underline">
              {preview.linkLabel} →
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function MicrobitBoardPreview({
  preview,
}: {
  preview: Extract<VisualPreview, { kind: 'microbit' }>;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-center rounded-xl border border-slate-200 bg-white p-3.5">
      <div className="sm:col-span-5 flex flex-col items-center gap-2">
        <div className="rounded-2xl bg-slate-900 border-2 border-slate-700 px-4 py-3 shadow-xs">
          <div className="flex items-center justify-between text-xs font-mono font-bold text-amber-300 mb-2">
            <span>A</span>
            <span className="text-slate-400">5×5 LED</span>
            <span>B</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5" role="img" aria-label={`micro:bit LED pattern for ${preview.title}`}>
            {preview.ledMatrix.flatMap((row, rIdx) =>
              row.map((cell, cIdx) => (
                <span
                  key={`${rIdx}-${cIdx}`}
                  className={`h-3.5 w-3.5 rounded-sm ${
                    cell
                      ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.85)]'
                      : 'bg-slate-800 border border-slate-700'
                  }`}
                />
              ))
            )}
          </div>
        </div>
        <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-800">
          {preview.sensorBadge}
        </span>
      </div>
      <div className="sm:col-span-7">
        <pre className="rounded-xl bg-slate-900 p-3 font-mono text-xs text-emerald-300 overflow-x-auto leading-relaxed">
          {preview.codeSnippet.join('\n')}
        </pre>
      </div>
    </div>
  );
}

function DatabaseQueryPreview({
  preview,
}: {
  preview: Extract<VisualPreview, { kind: 'database' }>;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 bg-amber-50/70 dark:bg-amber-950/55 px-3 py-1.5 text-xs font-mono font-bold text-amber-950 dark:text-amber-200">
        <span>Active Filter / Path: {preview.queryLabel}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
              {preview.columns.map((col, idx) => (
                <th key={idx} className="border-r border-slate-200 dark:border-slate-700 px-3 py-1.5 font-bold last:border-r-0">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
            {preview.rows.map((row, rIdx) => (
              <tr
                key={rIdx}
                className={
                  row.matched
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/60 font-bold text-emerald-950 dark:text-emerald-100'
                    : 'text-slate-600 dark:text-slate-300'
                }
              >
                {row.cells.map((cell, cIdx) => (
                  <td key={cIdx} className="border-r border-slate-200 dark:border-slate-700 px-3 py-1.5 last:border-r-0">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MediaStudioPreview({
  preview,
}: {
  preview: Extract<VisualPreview, { kind: 'media' }>;
}) {
  const modeAccent: Record<Extract<VisualPreview, { kind: 'media' }>['mode'], string> = {
    storyboard: 'border-indigo-200 dark:border-indigo-700 bg-indigo-50/60 dark:bg-indigo-950/55 text-indigo-950 dark:text-indigo-100',
    waveform: 'border-emerald-200 dark:border-emerald-700 bg-emerald-50/60 dark:bg-emerald-950/55 text-emerald-950 dark:text-emerald-100',
    vector: 'border-blue-200 dark:border-blue-700 bg-blue-50/60 dark:bg-blue-950/55 text-blue-950 dark:text-blue-100',
    cad3d: 'border-amber-200 dark:border-amber-700 bg-amber-50/60 dark:bg-amber-950/55 text-amber-950 dark:text-amber-100',
    layout: 'border-violet-200 dark:border-violet-700 bg-violet-50/60 dark:bg-violet-950/55 text-violet-950 dark:text-violet-100',
  };

  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3">
      {preview.frames.map((frame, idx) => (
        <div
          key={idx}
          className={`rounded-xl border p-3 space-y-1 ${modeAccent[preview.mode]}`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold">{frame.label}</span>
            {frame.badge && (
              <span className="rounded bg-white/80 border border-slate-200 px-1.5 py-0.5 font-mono text-xs font-bold text-slate-700">
                {frame.badge}
              </span>
            )}
          </div>
          <p className="text-xs leading-relaxed opacity-90">{frame.detail}</p>
        </div>
      ))}
    </div>
  );
}

