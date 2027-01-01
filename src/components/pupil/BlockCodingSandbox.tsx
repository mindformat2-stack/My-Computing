import {
  CheckCircle2,
  Code2,
  Play,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Terminal,
  Trash2,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { dataService } from '../../services/dataService';
import type { Student } from '../../types/afl';
import {
  parseSafePythonTurtle,
  transpileBlocksToPython,
} from '../../utils/interventionAndCoverageEngine';

type BlockKind =
  | 'move'
  | 'turn-right'
  | 'turn-left'
  | 'pen-color'
  | 'repeat-start'
  | 'repeat-end'
  | 'say';

interface CodeBlock {
  id: string;
  kind: BlockKind;
  value: number | string;
}

interface LineSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
}

interface SandboxChallenge {
  id: string;
  title: string;
  goal: string;
  check: (blocks: CodeBlock[], segments: LineSegment[]) => boolean;
}

const CHALLENGES: SandboxChallenge[] = [
  {
    id: 'square-loop',
    title: 'Challenge 1: Draw a Square with a Repeat Loop',
    goal: 'Use a Repeat 4x block containing Move Forward and Turn Right 90°.',
    check: (blocks, segments) =>
      blocks.some((b) => b.kind === 'repeat-start' && Number(b.value) >= 4) &&
      segments.length >= 4,
  },
  {
    id: 'staircase',
    title: 'Challenge 2: Code a 3-Step Staircase',
    goal: 'Combine Move Forward, Turn Right 90°, Move Forward, and Turn Left 90° to draw at least 6 segments.',
    check: (blocks, segments) =>
      blocks.some((b) => b.kind === 'turn-left') &&
      blocks.some((b) => b.kind === 'turn-right') &&
      segments.length >= 6,
  },
  {
    id: 'colour-star',
    title: 'Challenge 3: Multi-Colour Geometric Pattern',
    goal: 'Change Pen Colour and draw at least 8 colourful steps with a Repeat loop.',
    check: (blocks, segments) =>
      blocks.some((b) => b.kind === 'pen-color') &&
      blocks.some((b) => b.kind === 'repeat-start') &&
      segments.length >= 8,
  },
];

const PALETTE: Array<{ kind: BlockKind; label: string; defaultValue: number | string; tone: string }> = [
  { kind: 'move', label: 'Move Forward 45', defaultValue: 45, tone: 'bg-strand-systems text-white' },
  { kind: 'turn-right', label: 'Turn Right 90°', defaultValue: 90, tone: 'bg-strand-systems text-white' },
  { kind: 'turn-left', label: 'Turn Left 90°', defaultValue: 90, tone: 'bg-strand-systems-deep text-white' },
  { kind: 'repeat-start', label: 'Repeat 4x (Start)', defaultValue: 4, tone: 'bg-strand-data text-slate-950' },
  { kind: 'repeat-end', label: 'End Repeat', defaultValue: 0, tone: 'bg-strand-data-deep text-white' },
  { kind: 'pen-color', label: 'Pen Colour', defaultValue: '#0F8B6D', tone: 'bg-strand-programming text-white' },
  { kind: 'say', label: 'Say Message', defaultValue: 'Hello KS2!', tone: 'bg-strand-media text-white' },
];

const PEN_COLORS = ['#2554D4', '#0F8B6D', '#E04E32', '#D98A16', '#6D28D9'];

function executeProgram(blocks: CodeBlock[]): {
  segments: LineSegment[];
  endX: number;
  endY: number;
  endAngle: number;
  speech: string | null;
} {
  // Flatten single-level Repeat loops safely (max 400 executed ops to prevent runaway loops)
  const expanded: CodeBlock[] = [];
  let i = 0;
  while (i < blocks.length && expanded.length < 400) {
    const b = blocks[i];
    if (b.kind === 'repeat-start') {
      const times = Math.max(1, Math.min(20, Number(b.value) || 4));
      const body: CodeBlock[] = [];
      let j = i + 1;
      while (j < blocks.length && blocks[j].kind !== 'repeat-end') {
        body.push(blocks[j]);
        j += 1;
      }
      for (let t = 0; t < times && expanded.length < 400; t += 1) {
        for (const inner of body) {
          if (expanded.length >= 400) break;
          expanded.push(inner);
        }
      }
      i = j + 1;
    } else if (b.kind === 'repeat-end') {
      i += 1;
    } else {
      expanded.push(b);
      i += 1;
    }
  }

  let x = 160;
  let y = 130;
  let angle = -90; // pointing up
  let color = '#2554D4';
  let speech: string | null = null;
  const segments: LineSegment[] = [];

  for (const cmd of expanded) {
    if (cmd.kind === 'move') {
      const dist = Math.max(5, Math.min(120, Number(cmd.value) || 45));
      const rad = (angle * Math.PI) / 180;
      const nx = Math.max(12, Math.min(308, x + Math.cos(rad) * dist));
      const ny = Math.max(12, Math.min(248, y + Math.sin(rad) * dist));
      segments.push({ x1: x, y1: y, x2: nx, y2: ny, color });
      x = nx;
      y = ny;
    } else if (cmd.kind === 'turn-right') {
      angle += Number(cmd.value) || 90;
    } else if (cmd.kind === 'turn-left') {
      angle -= Number(cmd.value) || 90;
    } else if (cmd.kind === 'pen-color') {
      color = String(cmd.value || '#0F8B6D');
    } else if (cmd.kind === 'say') {
      speech = String(cmd.value || 'Hello!');
    }
  }

  return { segments, endX: x, endY: y, endAngle: angle, speech };
}

interface BlockCodingSandboxProps {
  student: Student;
  unitId: string;
  lessonId: string;
}

export function BlockCodingSandbox({ student, unitId, lessonId }: BlockCodingSandboxProps) {
  const [blocks, setBlocks] = useState<CodeBlock[]>([
    { id: 'b1', kind: 'repeat-start', value: 4 },
    { id: 'b2', kind: 'move', value: 55 },
    { id: 'b3', kind: 'turn-right', value: 90 },
    { id: 'b4', kind: 'repeat-end', value: 0 },
  ]);
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [hasRun, setHasRun] = useState(true);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const [editorMode, setEditorMode] = useState<'blocks' | 'python'>('blocks');
  const [pythonDraft, setPythonDraft] = useState<string>(() =>
    transpileBlocksToPython([
      { kind: 'repeat-start', value: 4 },
      { kind: 'move', value: 55 },
      { kind: 'turn-right', value: 90 },
      { kind: 'repeat-end', value: 0 },
    ])
  );
  const svgRef = useRef<SVGSVGElement | null>(null);

  const generatedPython = useMemo(() => transpileBlocksToPython(blocks), [blocks]);
  const parsedPython = useMemo(
    () => (editorMode === 'python' ? parseSafePythonTurtle(pythonDraft) : null),
    [editorMode, pythonDraft]
  );

  const effectiveBlocks = useMemo<CodeBlock[]>(() => {
    if (editorMode === 'python' && parsedPython) {
      return parsedPython.blocks.map((b, idx) => ({
        id: `py-${idx}`,
        kind: b.kind,
        value: b.value,
      }));
    }
    return blocks;
  }, [editorMode, parsedPython, blocks]);

  const result = useMemo(
    () => (hasRun ? executeProgram(effectiveBlocks) : null),
    [effectiveBlocks, hasRun]
  );
  const activeChallenge = CHALLENGES[challengeIdx];
  const challengePassed = Boolean(
    result && activeChallenge.check(effectiveBlocks, result.segments)
  );

  const addBlock = (kind: BlockKind, defaultValue: number | string) => {
    setBlocks((prev) => [
      ...prev,
      { id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, kind, value: defaultValue },
    ]);
    setHasRun(true);
  };

  const updateBlockValue = (id: string, value: number | string) => {
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, value } : b)));
    setHasRun(true);
  };

  const removeBlock = (id: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
    setHasRun(true);
  };

  const handleSubmitToTeacher = () => {
    // Serialize the SVG stage cleanly to a PNG-compatible data URL for the teacher marking inbox
    let snapshotDataUrl: string | undefined;
    try {
      if (svgRef.current) {
        const xml = new XMLSerializer().serializeToString(svgRef.current);
        const encoded = window.btoa(unescape(encodeURIComponent(xml)));
        snapshotDataUrl = `data:image/svg+xml;base64,${encoded}`;
      }
    } catch {
      snapshotDataUrl = undefined;
    }

    dataService.submitPupilWorkSnapshot({
      student,
      unitId,
      lessonId,
      lessonTitle: activeChallenge.title,
      toolName: 'In-App Block Coding Lab',
      fileName: `${activeChallenge.id}.blocks`,
      reflection: `${activeChallenge.title} — ${blocks.length} blocks (${challengePassed ? 'Challenge Completed!' : 'Work in Progress'})`,
      snapshotDataUrl,
    });
    setSubmittedNotice('Your block-coding program and stage drawing have been submitted to your teacher!');
    window.setTimeout(() => setSubmittedNotice(null), 4000);
  };

  return (
    <section className="studio-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-programming-deep">
            Built-In KS2 Block-Coding Lab · No External Login Needed
          </p>
          <h3 className="font-display text-lg font-extrabold text-ink-primary flex items-center gap-2">
            <Code2 className="h-5 w-5 text-strand-systems" />
            Runnable Block-Coding Sandbox
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Snap coding blocks together, test your algorithm live on the sprite stage, and send your creation straight to your teacher.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-lg border border-slate-200 bg-canvas p-0.5 mr-1">
            <button
              type="button"
              onClick={() => setEditorMode('blocks')}
              className={`rounded-md px-2.5 py-1 text-xs font-extrabold transition-colors ${
                editorMode === 'blocks'
                  ? 'bg-strand-systems text-white'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              Blocks + Python
            </button>
            <button
              type="button"
              onClick={() => {
                setPythonDraft(generatedPython);
                setEditorMode('python');
                setHasRun(true);
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-extrabold transition-colors ${
                editorMode === 'python'
                  ? 'bg-strand-programming text-white'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <Terminal className="h-3 w-3" />
              Year 6 Python Mode
            </button>
          </div>
          {CHALLENGES.map((ch, idx) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => setChallengeIdx(idx)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${
                challengeIdx === idx
                  ? 'border-strand-systems-deep bg-strand-systems text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              Challenge {idx + 1}
            </button>
          ))}
        </div>
      </div>

      {/* Challenge Banner */}
      <div
        className={`rounded-xl border px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
          challengePassed
            ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
            : 'border-blue-200 bg-strand-systems-tint/70 text-strand-systems-deep'
        }`}
      >
        <div>
          <span className="font-extrabold">{activeChallenge.title}:</span>{' '}
          <span>{activeChallenge.goal}</span>
        </div>
        {challengePassed && (
          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Goal Met!
          </span>
        )}
      </div>

      {submittedNotice && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-emerald-700 shrink-0" />
          {submittedNotice}
        </div>
      )}

      {/* Main Sandbox Grid (Blocks + Live Python Preview OR Direct Year 6 Python Editor) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {editorMode === 'blocks' ? (
          <>
            {/* Column 1: Block Palette */}
            <div className="lg:col-span-3 rounded-xl border border-slate-200 bg-canvas p-3 space-y-2">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                1. Add Blocks
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
                {PALETTE.map((item) => (
                  <button
                    key={item.kind}
                    type="button"
                    onClick={() => addBlock(item.kind, item.defaultValue)}
                    className={`flex items-center justify-between gap-1.5 rounded-lg px-3 py-2 text-xs font-extrabold shadow-xs hover:opacity-95 transition-opacity ${item.tone}`}
                  >
                    <span className="truncate">{item.label}</span>
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                  </button>
                ))}
              </div>
            </div>

            {/* Column 2: Script Workspace + Live Python Preview */}
            <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                  2. Your Algorithm ({blocks.length} blocks)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setBlocks([]);
                    setHasRun(false);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-strand-media"
                >
                  <RotateCcw className="h-3 w-3" />
                  Clear
                </button>
              </div>

              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {blocks.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500">
                    Click blocks on the left to build your KS2 program.
                  </p>
                ) : (
                  blocks.map((block, idx) => (
                    <div
                      key={block.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-xs font-bold text-slate-400">
                          {idx + 1}
                        </span>
                        <span className="font-extrabold text-ink-primary capitalize truncate">
                          {block.kind.replace('-', ' ')}
                        </span>
                        {(block.kind === 'move' ||
                          block.kind === 'turn-right' ||
                          block.kind === 'turn-left' ||
                          block.kind === 'repeat-start') && (
                          <input
                            type="number"
                            aria-label={`Block ${idx + 1} value`}
                            value={Number(block.value)}
                            onChange={(e) => updateBlockValue(block.id, Number(e.target.value) || 0)}
                            className="w-14 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-center font-mono text-xs font-bold"
                          />
                        )}
                        {block.kind === 'pen-color' && (
                          <div className="flex items-center gap-1">
                            {PEN_COLORS.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                onClick={() => updateBlockValue(block.id, hex)}
                                aria-label={`Set pen color ${hex}`}
                                className={`h-4 w-4 rounded-full border-2 ${
                                  block.value === hex ? 'border-slate-900 scale-110' : 'border-white'
                                }`}
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        )}
                        {block.kind === 'say' && (
                          <input
                            type="text"
                            aria-label={`Block ${idx + 1} message`}
                            value={String(block.value)}
                            onChange={(e) => updateBlockValue(block.id, e.target.value)}
                            className="w-24 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs"
                          />
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeBlock(block.id)}
                        aria-label="Remove block"
                        className="text-slate-400 hover:text-strand-media p-0.5"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* Live Transpiled Python Preview (KS2 -> KS3 Bridge) */}
              <div className="rounded-lg border border-slate-800 bg-slate-900 p-2.5 text-slate-100">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1">
                    <Terminal className="h-3 w-3" />
                    Live Python Code
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPythonDraft(generatedPython);
                      setEditorMode('python');
                      setHasRun(true);
                    }}
                    className="text-xs font-extrabold text-blue-300 hover:underline"
                  >
                    Edit in Python →
                  </button>
                </div>
                <pre className="font-mono text-xs leading-relaxed overflow-x-auto text-slate-200 max-h-32 overflow-y-auto">
                  {generatedPython}
                </pre>
              </div>
            </div>
          </>
        ) : (
          <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-2.5 text-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-extrabold text-emerald-300 flex items-center gap-1.5">
                <Terminal className="h-4 w-4" />
                Year 6 Python Turtle Editor (Safe KS2 Subset)
              </span>
              <button
                type="button"
                onClick={() => setPythonDraft(generatedPython)}
                className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                Reset from Blocks
              </button>
            </div>
            <p className="text-xs text-slate-300">
              Supported commands: <code className="text-blue-300">t.forward(50)</code>,{' '}
              <code className="text-blue-300">t.right(90)</code>,{' '}
              <code className="text-blue-300">t.left(90)</code>,{' '}
              <code className="text-blue-300">t.pencolor("#0F8B6D")</code>,{' '}
              <code className="text-blue-300">for i in range(4):</code> (indent loop body with 4 spaces).
            </p>
            <textarea
              rows={10}
              aria-label="Year 6 Python Turtle code editor"
              spellCheck={false}
              value={pythonDraft}
              onChange={(e) => {
                setPythonDraft(e.target.value);
                setHasRun(true);
              }}
              className="w-full rounded-lg border border-slate-700 bg-[#020617] p-3 font-mono text-xs leading-relaxed text-emerald-200 focus:border-emerald-400 focus:outline-none"
            />
            {parsedPython && parsedPython.errors.length > 0 && (
              <div className="rounded-lg border border-amber-400/50 bg-amber-950/60 px-3 py-2 text-xs text-amber-200 space-y-0.5">
                {parsedPython.errors.slice(0, 3).map((err) => (
                  <p key={err}>{err}</p>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Column 3: Live Sprite Stage */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
              3. Live Sprite Stage
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setHasRun(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-strand-programming px-3 py-1 text-xs font-extrabold text-white hover:bg-strand-programming-deep"
              >
                <Play className="h-3 w-3" />
                Run Code
              </button>
              <button
                type="button"
                onClick={handleSubmitToTeacher}
                disabled={blocks.length === 0}
                className="inline-flex items-center gap-1 rounded-lg bg-strand-systems px-3 py-1 text-xs font-extrabold text-white hover:bg-strand-systems-deep disabled:opacity-50"
              >
                <Send className="h-3 w-3" />
                Submit to Teacher
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-300 bg-white overflow-hidden">
            <svg
              ref={svgRef}
              viewBox="0 0 320 260"
              className="w-full h-56 block"
              role="img"
              aria-label="Block coding sprite stage output"
            >
              <defs>
                <pattern id="sandbox-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" strokeWidth="0.7" />
                </pattern>
              </defs>
              <rect width="320" height="260" fill="url(#sandbox-grid)" />

              {result?.segments.map((seg, i) => (
                <line
                  key={i}
                  x1={seg.x1}
                  y1={seg.y1}
                  x2={seg.x2}
                  y2={seg.y2}
                  stroke={seg.color}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              ))}

              {/* Sprite Arrow */}
              <g
                transform={`translate(${result?.endX ?? 160}, ${result?.endY ?? 130}) rotate(${(result?.endAngle ?? -90) + 90})`}
              >
                <polygon points="0,-10 8,8 0,4 -8,8" fill="#E04E32" stroke="#111827" strokeWidth="1.2" />
              </g>

              {result?.speech && (
                <g transform={`translate(${Math.min(200, Math.max(20, (result?.endX ?? 160) - 40))}, ${Math.max(22, (result?.endY ?? 130) - 24)})`}>
                  <rect x="0" y="-16" width="110" height="22" rx="6" fill="#1E3A8A" />
                  <text x="55" y="-2" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700">
                    {result.speech.slice(0, 18)}
                  </text>
                </g>
              )}
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
}
