import { Eraser, Highlighter, PenTool, Trash2, Undo2 } from 'lucide-react';
import { type PointerEvent, useRef, useState } from 'react';
import type { LiveInkStroke } from '../../types/afl';

interface LiveInkWhiteboardProps {
  strokes: LiveInkStroke[];
  readOnly?: boolean;
  onChangeStrokes?: (next: LiveInkStroke[]) => void;
}

const INK_COLOURS = [
  { hex: '#2554D4', label: 'Cobalt Blue' },
  { hex: '#E04E32', label: 'Coral Red' },
  { hex: '#0F8B6D', label: 'Emerald Green' },
  { hex: '#D98A16', label: 'Amber Gold' },
  { hex: '#111827', label: 'Charcoal Ink' },
];

function strokeToSvgPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0];
    return `M ${p.x} ${p.y} L ${p.x + 0.1} ${p.y + 0.1}`;
  }
  return points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
}

/**
 * Lightweight, zero-dependency SVG Ink Whiteboard for Virtual Classroom live teaching.
 * Teacher draws with mouse, stylus, or finger; strokes sync directly to every targeted pupil's bar.
 */
export function LiveInkWhiteboard({
  strokes,
  readOnly = false,
  onChangeStrokes,
}: LiveInkWhiteboardProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeColor, setActiveColor] = useState('#2554D4');
  const [isHighlighter, setIsHighlighter] = useState(false);
  const [drawingStroke, setDrawingStroke] = useState<LiveInkStroke | null>(null);

  const getRelativePoint = (e: PointerEvent<SVGSVGElement>): { x: number; y: number } => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 640;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 260;
    return {
      x: Math.max(0, Math.min(640, x)),
      y: Math.max(0, Math.min(260, y)),
    };
  };

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (readOnly) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getRelativePoint(e);
    setDrawingStroke({
      id: `ink_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      color: activeColor,
      width: isHighlighter ? 14 : 3.5,
      isHighlighter,
      points: [pt],
    });
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (readOnly || !drawingStroke) return;
    const pt = getRelativePoint(e);
    const last = drawingStroke.points[drawingStroke.points.length - 1];
    if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 3) return;
    setDrawingStroke((prev) =>
      prev ? { ...prev, points: [...prev.points.slice(-80), pt] } : null
    );
  };

  const handlePointerUp = () => {
    if (readOnly || !drawingStroke) return;
    const next = [...strokes, drawingStroke].slice(-60);
    setDrawingStroke(null);
    onChangeStrokes?.(next);
  };

  const allStrokes = drawingStroke ? [...strokes, drawingStroke] : strokes;

  if (readOnly && allStrokes.length === 0) {
    return null;
  }

  return (
    <div className="rounded-2xl border-2 border-strand-systems/25 bg-white p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-ink-primary">
          <PenTool className="h-3.5 w-3.5 text-strand-systems" />
          {readOnly ? 'Teacher Live Sketchboard' : 'Live Ink Whiteboard (Syncs to Pupil Screens)'}
        </span>

        {!readOnly && (
          <div className="flex flex-wrap items-center gap-1.5">
            {INK_COLOURS.map((c) => (
              <button
                key={c.hex}
                type="button"
                onClick={() => setActiveColor(c.hex)}
                aria-label={`Select ${c.label}`}
                title={c.label}
                className={`h-6 w-6 rounded-full border-2 transition-transform ${
                  activeColor === c.hex ? 'scale-110 border-slate-900 ring-2 ring-blue-200' : 'border-white'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
            <button
              type="button"
              onClick={() => setIsHighlighter((h) => !h)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold ${
                isHighlighter
                  ? 'border-amber-400 bg-amber-100 text-amber-950'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
              title="Toggle Highlighter Mode"
            >
              <Highlighter className="h-3 w-3" />
              {isHighlighter ? 'Highlighter' : 'Pen'}
            </button>
            <button
              type="button"
              disabled={strokes.length === 0}
              onClick={() => onChangeStrokes?.(strokes.slice(0, -1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Undo last stroke"
            >
              <Undo2 className="h-3 w-3" />
              Undo
            </button>
            <button
              type="button"
              disabled={strokes.length === 0}
              onClick={() => onChangeStrokes?.([])}
              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-strand-media-tint px-2 py-1 text-xs font-bold text-strand-media-deep hover:bg-strand-media-tint disabled:opacity-40"
              aria-label="Clear whiteboard"
            >
              {strokes.length > 0 ? <Trash2 className="h-3 w-3" /> : <Eraser className="h-3 w-3" />}
              Clear
            </button>
          </div>
        )}
      </div>

      <svg
        ref={svgRef}
        viewBox="0 0 640 260"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className={`w-full rounded-xl border border-slate-200 bg-[#FAF9F5] ${
          readOnly ? 'h-40 sm:h-48' : 'h-48 sm:h-56 touch-none cursor-crosshair'
        }`}
        style={{
          backgroundImage:
            'radial-gradient(circle, rgba(37,84,212,0.12) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
        role="img"
        aria-label="Live Computing Whiteboard Sketchpad"
      >
        {allStrokes.map((s) => (
          <path
            key={s.id}
            d={strokeToSvgPath(s.points)}
            fill="none"
            stroke={s.color}
            strokeWidth={s.width}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity={s.isHighlighter ? 0.32 : 0.95}
          />
        ))}
        {!readOnly && allStrokes.length === 0 && (
          <text
            x="320"
            y="134"
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="13"
            fontWeight="600"
            fontFamily="sans-serif"
          >
            Sketch diagrams, trace variables, or draw flowcharts here — syncs live to pupils
          </text>
        )}
      </svg>
    </div>
  );
}
