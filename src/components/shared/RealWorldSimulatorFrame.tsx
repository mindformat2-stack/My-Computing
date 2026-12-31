import { Eye, EyeOff, Info } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import type { Unit } from '../../types/afl';
import { resolveUnitSimulator } from '../../utils/lessonMaterialResolver';

interface SimulatorVisualTheme {
  id: string;
  chromeLabel: string;
  realToolName: string;
  headerBg: string;
  headerText: string;
  accentDot: string;
  calloutBadge: string;
  labelledParts: Array<{ part: string; role: string }>;
  diagramKind:
    | 'microbit'
    | 'crumble'
    | 'browser'
    | 'audio'
    | 'cad'
    | 'spreadsheet'
    | 'scratch'
    | 'datalogger'
    | 'network';
}

function resolveSimulatorTheme(unit: Unit): SimulatorVisualTheme {
  const { frameKind } = resolveUnitSimulator(unit);

  if (frameKind === 'microbit') {
    return {
      id: 'microbit',
      chromeLabel: 'BBC micro:bit v2 · Physical Computing Hardware Board',
      realToolName: 'BBC micro:bit v2 (MakeCode)',
      headerBg: 'bg-slate-900',
      headerText: 'text-white',
      accentDot: 'bg-strand-media',
      calloutBadge: 'Hardware PCB · 5×5 Red LEDs · Gold Pins 0, 1, 2, 3V, GND',
      diagramKind: 'microbit',
      labelledParts: [
        { part: '5×5 Red LED Matrix', role: 'Displays icons, scrolling text & live sensor readings' },
        { part: 'Buttons A & B', role: 'Tactile input triggers for events & selection logic' },
        { part: 'Gold Edge Pins (0, 1, 2, 3V, GND)', role: 'Crocodile-clip electrical pins for external components' },
        { part: 'Built-in Light, Temp & Accelerometer', role: 'Reads real-world environment values into variables' },
      ],
    };
  }
  if (frameKind === 'crumble') {
    return {
      id: 'crumble',
      chromeLabel: 'Redfern Crumble Controller · USB Crocodile-Clip PCB',
      realToolName: 'Crumble Controller + Sparkle LED + DC Motor',
      headerBg: 'bg-emerald-950',
      headerText: 'text-emerald-50',
      accentDot: 'bg-emerald-400',
      calloutBadge: 'Green PCB · Pads A/B/C/D · Sparkle RGB · Motor 1 & 2',
      diagramKind: 'crumble',
      labelledParts: [
        { part: 'Power Pads (+ / − 4.5V)', role: 'Connects 3×AA battery pack safely with crocodile leads' },
        { part: 'Motor 1 & Motor 2 Outputs', role: 'Drives geared wheels forward/reverse at 0–100% power' },
        { part: 'Sparkle Output Pad (D)', role: 'Sends RGB colour signals to chainable NeoPixel LEDs' },
        { part: 'Input Pads (A, B, C)', role: 'Reads push-switches and sensors for IF/THEN selection' },
      ],
    };
  }
  if (frameKind === 'browser') {
    return {
      id: 'browser',
      chromeLabel: 'Web Browser & Live HTML Inspector',
      realToolName: 'Browser Viewport + HTML Code Editor',
      headerBg: 'bg-slate-800',
      headerText: 'text-slate-100',
      accentDot: 'bg-blue-400',
      calloutBadge: 'https://my-ks2-site.edu · Live DOM Tags & Link Safety Check',
      diagramKind: 'browser',
      labelledParts: [
        { part: 'HTTPS Address Bar & Padlock', role: 'Verifies secure encrypted web addresses before clicking' },
        { part: 'HTML Structure Tags (<h1>, <p>, <a>)', role: 'Tell the browser how headings, paragraphs & links render' },
        { part: 'Navigation Breadcrumb & Links', role: 'Connects pages clearly without broken or unsafe URLs' },
        { part: 'Copyright & Attribution Footer', role: 'Credits image/media creators respectfully' },
      ],
    };
  }
  if (frameKind === 'audio') {
    return {
      id: 'audio',
      chromeLabel: 'Multi-Track Audio Studio · 44.1 kHz Stereo Deck',
      realToolName: 'Audacity-Style Digital Audio Workstation',
      headerBg: 'bg-zinc-900',
      headerText: 'text-zinc-100',
      accentDot: 'bg-amber-400',
      calloutBadge: 'REC / PLAY / STOP · Voice + Music + SFX Tracks · Fade Envelopes',
      diagramKind: 'audio',
      labelledParts: [
        { part: 'Transport Controls (Play / Stop)', role: 'Auditions your multi-track mix in real time' },
        { part: 'Waveform Tracks (Voice / Music / SFX)', role: 'Visualises loudness amplitude across time' },
        { part: 'Track Volume & Mute Sliders', role: 'Balances narration clearly above background music' },
        { part: 'Fade-In / Fade-Out Envelopes', role: 'Prevents abrupt cuts at the start and end of clips' },
      ],
    };
  }
  if (frameKind === 'cad') {
    return {
      id: 'cad',
      chromeLabel: '3D CAD Workplane · Isometric Millimetre Grid',
      realToolName: 'Tinkercad-Style 3D Modelling Studio',
      headerBg: 'bg-strand-systems-deep',
      headerText: 'text-blue-50',
      accentDot: 'bg-blue-300',
      calloutBadge: 'Workplane (mm) · Solid & Hole Primitives · Group / Align',
      diagramKind: 'cad',
      labelledParts: [
        { part: 'Blue Millimetre Workplane Grid', role: 'Ground reference surface measured in millimetres (mm)' },
        { part: '3D Primitives (Box, Cylinder, Roof)', role: 'Combined to construct real-world architectural models' },
        { part: 'Solid vs Hole Mode', role: 'Hollows out doorways, windows & recesses when grouped' },
        { part: 'ViewCube & Orbit Controls', role: 'Inspects alignment from Front, Top, Side & Isometric angles' },
      ],
    };
  }
  if (frameKind === 'spreadsheet') {
    return {
      id: 'spreadsheet',
      chromeLabel: 'Spreadsheet Grid & Live Formula Bar (fx)',
      realToolName: 'Microsoft Excel / Google Sheets Workspace',
      headerBg: 'bg-emerald-800',
      headerText: 'text-white',
      accentDot: 'bg-emerald-300',
      calloutBadge: 'fx =SUM(B2:B6) · Cell References (A1–E8) · Auto-Recalculate',
      diagramKind: 'spreadsheet',
      labelledParts: [
        { part: 'Column Letters (A–E) & Row Numbers (1–8)', role: 'Give every cell a unique address like B3 or D5' },
        { part: 'Formula Bar (fx)', role: 'Starts with = so totals update automatically when data changes' },
        { part: 'Functions (=SUM, =AVERAGE)', role: 'Calculates totals and averages across a range like B2:B6' },
        { part: 'Formatting & Currency Labels', role: 'Makes financial & scientific tables clear to read' },
      ],
    };
  }
  if (frameKind === 'datalogger') {
    return {
      id: 'datalogger',
      chromeLabel: 'Handheld Digital Data Logger · Live Sensor Pod',
      realToolName: 'KS2 Science & Computing Data Logger',
      headerBg: 'bg-strand-programming-deep',
      headerText: 'text-emerald-50',
      accentDot: 'bg-emerald-300',
      calloutBadge: 'Light (lux) · Sound (dB) · Temperature (°C) · Timed Logging',
      diagramKind: 'datalogger',
      labelledParts: [
        { part: 'Input Sensors (Light / Sound / Temp)', role: 'Automatically capture measurements without human typing' },
        { part: 'LCD Live Readout Screen', role: 'Shows instant real-time sensor values in standard units' },
        { part: 'Sampling Interval Timer', role: 'Records data points regularly over seconds, minutes or hours' },
        { part: 'Line Graph Trend Display', role: 'Reveals peaks, drops and environmental patterns clearly' },
      ],
    };
  }
  if (frameKind === 'scratch') {
    return {
      id: 'scratch',
      chromeLabel: 'Visual Block Programming Studio · Script & Stage',
      realToolName: unit.softwareTool || 'Scratch 3.0 / Logo Environment',
      headerBg: 'bg-strand-systems-deep',
      headerText: 'text-blue-50',
      accentDot: 'bg-amber-400',
      calloutBadge: 'Events · Motion · Control Loops · Variables · Live Stage',
      diagramKind: 'scratch',
      labelledParts: [
        { part: 'Green Flag (Start) & Red Octagon (Stop)', role: 'Starts and stops your program execution cleanly' },
        { part: 'Colour-Coded Block Palette', role: 'Yellow Events, Blue Motion, Orange Control & Variables' },
        { part: 'Script Assembly Workspace', role: 'Snaps blocks in exact sequence so order controls output' },
        { part: 'Sprite Stage & Coordinate Grid (x, y)', role: 'Shows live output and lets you test & debug immediately' },
      ],
    };
  }

  return {
    id: 'network',
    chromeLabel: `Real-World Interactive Computing Lab · ${unit.softwareTool || unit.strand}`,
    realToolName: unit.softwareTool || unit.title,
    headerBg: 'bg-slate-900',
    headerText: 'text-white',
    accentDot: 'bg-blue-400',
    calloutBadge: `${unit.yearGroup} · ${unit.strand} · Hands-On Reference Workspace`,
    diagramKind: 'network',
    labelledParts: [
      { part: 'Input / User Controls', role: 'Adjust real parameters, messages, nodes or media elements' },
      { part: 'Processing Engine', role: 'Shows step-by-step how real computing systems transform data' },
      { part: 'Live Output Preview', role: 'Test predictions and verify changes immediately' },
      { part: 'Safe Digital Practices', role: 'Models accurate file saving, verification & online safety' },
    ],
  };
}

function RealWorldReferenceDiagram({ kind }: { kind: SimulatorVisualTheme['diagramKind'] }) {
  if (kind === 'microbit') {
    return (
      <svg viewBox="0 0 360 170" className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-950 p-1">
        <rect x="30" y="14" width="220" height="142" rx="18" fill="#18181B" stroke="#52525B" strokeWidth="2.5" />
        {/* Gold Touch Logo */}
        <ellipse cx="140" cy="30" rx="16" ry="7" fill="#F59E0B" stroke="#FDE68A" strokeWidth="1.5" />
        <text x="140" y="33" textAnchor="middle" fontSize="7" fontWeight="800" fill="#18181B">TOUCH</text>
        {/* 5x5 Red LED Matrix */}
        <rect x="98" y="45" width="84" height="66" rx="6" fill="#09090B" stroke="#3F3F46" />
        {[0, 1, 2, 3, 4].map((r) =>
          [0, 1, 2, 3, 4].map((c) => (
            <rect
              key={`${r}_${c}`}
              x={106 + c * 15}
              y={52 + r * 11}
              width="6"
              height="6"
              rx="1.5"
              fill={(r === 1 && (c === 1 || c === 3)) || (r === 3 && c >= 1 && c <= 3) ? '#EF4444' : '#450A0A'}
            />
          ))
        )}
        {/* Buttons A and B */}
        <circle cx="62" cy="78" r="13" fill="#27272A" stroke="#A1A1AA" strokeWidth="2" />
        <text x="62" y="81" textAnchor="middle" fontSize="10" fontWeight="800" fill="#FFFFFF">A</text>
        <circle cx="218" cy="78" r="13" fill="#27272A" stroke="#A1A1AA" strokeWidth="2" />
        <text x="218" y="81" textAnchor="middle" fontSize="10" fontWeight="800" fill="#FFFFFF">B</text>
        {/* Gold Edge Connector Pins */}
        {['0', '1', '2', '3V', 'GND'].map((pin, idx) => (
          <g key={pin}>
            <circle cx={66 + idx * 37} cy="138" r="11" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="2" />
            <circle cx={66 + idx * 37} cy="138" r="4" fill="#18181B" />
            <text x={66 + idx * 37} y="123" textAnchor="middle" fontSize="8" fontWeight="800" fill="#FDE68A">{pin}</text>
          </g>
        ))}
        {/* Callout labels */}
        <text x="262" y="34" fontSize="9" fontWeight="700" fill="#FDE68A">← Gold Touch Logo</text>
        <text x="262" y="64" fontSize="9" fontWeight="700" fill="#FCA5A5">← 5×5 Red LEDs</text>
        <text x="262" y="92" fontSize="9" fontWeight="700" fill="#E2E8F0">← Button A / B</text>
        <text x="262" y="140" fontSize="9" fontWeight="700" fill="#FCD34D">← Edge Pin Rings</text>
      </svg>
    );
  }

  if (kind === 'crumble') {
    return (
      <svg viewBox="0 0 360 150" className="w-full max-w-sm rounded-xl border border-emerald-700 bg-emerald-950 p-1">
        <rect x="24" y="18" width="210" height="114" rx="14" fill="#065F46" stroke="#34D399" strokeWidth="2" />
        <rect x="94" y="54" width="70" height="42" rx="6" fill="#111827" stroke="#6EE7B7" />
        <text x="129" y="79" textAnchor="middle" fontSize="10" fontWeight="800" fill="#6EE7B7">CRUMBLE</text>
        {['+4.5V', 'GND', 'A', 'B'].map((pad, i) => (
          <g key={pad}>
            <circle cx={52 + i * 50} cy="34" r="9" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="1.5" />
            <text x={52 + i * 50} y="37" textAnchor="middle" fontSize="7" fontWeight="800" fill="#111827">{pad}</text>
          </g>
        ))}
        {['M1+', 'M1-', 'C', 'D'].map((pad, i) => (
          <g key={pad}>
            <circle cx={52 + i * 50} cy="116" r="9" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="1.5" />
            <text x={52 + i * 50} y="119" textAnchor="middle" fontSize="7" fontWeight="800" fill="#111827">{pad}</text>
          </g>
        ))}
        <text x="246" y="38" fontSize="9" fontWeight="700" fill="#FDE68A">← Battery &amp; Inputs</text>
        <text x="246" y="78" fontSize="9" fontWeight="700" fill="#A7F3D0">← Controller Chip</text>
        <text x="246" y="118" fontSize="9" fontWeight="700" fill="#FCD34D">← Motor &amp; Sparkle D</text>
      </svg>
    );
  }

  if (kind === 'audio') {
    return (
      <svg viewBox="0 0 360 140" className="w-full max-w-sm rounded-xl border border-slate-300 bg-slate-50 p-1">
        {/* Top transport bar */}
        <rect x="8" y="8" width="344" height="22" rx="5" fill="#1E293B" />
        <polygon points="22,14 22,24 31,19" fill="#10B981" />
        <rect x="37" y="14" width="9" height="10" rx="1.5" fill="#F59E0B" />
        <circle cx="57" cy="19" r="5" fill="#EF4444" />
        <text x="72" y="22" fontSize="8" fontWeight="700" fill="#E2E8F0">
          0:00    0:04    0:08    0:12    0:16  ·  44.1 kHz
        </text>
        {/* Track 1 Voice waveform */}
        <rect x="8" y="36" width="344" height="44" rx="5" fill="#FFFFFF" stroke="#CBD5E1" />
        <line x1="8" y1="58" x2="352" y2="58" stroke="#94A3B8" strokeWidth="1" />
        <path
          d="M14,58 L28,58 L36,48 L44,68 L52,42 L60,74 L68,46 L76,70 L84,54 L94,58 L108,58 L116,44 L124,72 L132,39 L140,77 L148,47 L156,69 L164,51 L172,65 L182,58 L200,58 L208,46 L216,70 L224,41 L232,75 L240,49 L248,67 L256,55 L268,58 L346,58 L268,58 L256,61 L248,49 L240,67 L232,41 L224,75 L216,46 L208,70 L200,58 L182,58 L172,51 L164,65 L156,47 L148,69 L140,39 L132,77 L124,44 L116,72 L108,58 L94,58 L84,62 L76,46 L68,70 L60,42 L52,74 L44,48 L36,68 L28,58 Z"
          fill="#2554D4"
          fillOpacity="0.82"
        />
        <text x="16" y="47" fontSize="7.5" fontWeight="800" fill="#1E3A8A">Voice</text>
        {/* Track 2 Music bed */}
        <rect x="8" y="86" width="344" height="44" rx="5" fill="#FFFFFF" stroke="#CBD5E1" />
        <line x1="8" y1="108" x2="352" y2="108" stroke="#94A3B8" strokeWidth="1" />
        <path
          d="M14,108 L34,102 L54,97 L74,100 L94,96 L114,101 L134,97 L154,100 L174,97 L194,101 L214,96 L234,100 L254,98 L274,101 L294,98 L314,101 L334,104 L346,108 L334,112 L314,115 L294,118 L274,115 L254,118 L234,116 L214,120 L194,115 L174,119 L154,116 L134,119 L114,115 L94,120 L74,116 L54,119 L34,114 Z"
          fill="#0F8B6D"
          fillOpacity="0.72"
        />
        <text x="16" y="97" fontSize="7.5" fontWeight="800" fill="#065F46">Music Bed</text>
        <line x1="158" y1="30" x2="158" y2="132" stroke="#D98A16" strokeWidth="2" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 360 120" className="w-full max-w-sm rounded-xl border border-slate-300 bg-white p-1">
      <rect x="10" y="10" width="340" height="24" rx="6" fill="#1E293B" />
      <circle cx="24" cy="22" r="4" fill="#EF4444" />
      <circle cx="38" cy="22" r="4" fill="#F59E0B" />
      <circle cx="52" cy="22" r="4" fill="#10B981" />
      <rect x="72" y="15" width="210" height="14" rx="4" fill="#334155" />
      <text x="82" y="25" fontSize="8" fontWeight="700" fill="#E2E8F0">Real-World Workspace Anatomy · Input → Process → Output</text>
      <rect x="14" y="44" width="96" height="64" rx="8" fill="#EEF3FF" stroke="#2554D4" />
      <text x="62" y="68" textAnchor="middle" fontSize="10" fontWeight="800" fill="#1E3A8A">1. INPUT</text>
      <text x="62" y="84" textAnchor="middle" fontSize="8" fill="#475569">Tools · Blocks · Data</text>
      <rect x="132" y="44" width="96" height="64" rx="8" fill="#FFF8EB" stroke="#D98A16" />
      <text x="180" y="68" textAnchor="middle" fontSize="10" fontWeight="800" fill="#9A5D0A">2. PROCESS</text>
      <text x="180" y="84" textAnchor="middle" fontSize="8" fill="#475569">Rules · Logic · Build</text>
      <rect x="250" y="44" width="96" height="64" rx="8" fill="#ECFBF6" stroke="#0F8B6D" />
      <text x="298" y="68" textAnchor="middle" fontSize="10" fontWeight="800" fill="#0B6650">3. OUTPUT</text>
      <text x="298" y="84" textAnchor="middle" fontSize="8" fill="#475569">Test · Debug · Save</text>
    </svg>
  );
}

interface RealWorldSimulatorFrameProps {
  unit: Unit;
  children: ReactNode;
}

/**
 * Wraps every KS2 simulator in a realistic hardware/software window chrome
 * with an interactive "Real-World Picture & Labelled Parts" teaching aid drawer.
 */
export function RealWorldSimulatorFrame({ unit, children }: RealWorldSimulatorFrameProps) {
  const theme = resolveSimulatorTheme(unit);
  const [showGuide, setShowGuide] = useState(false);

  return (
    <div className="rounded-2xl border-2 border-slate-300 bg-white overflow-hidden shadow-sm">
      {/* Authentic Device / Application Top Chrome */}
      <div
        className={`${theme.headerBg} ${theme.headerText} px-4 py-2.5 flex flex-wrap items-center justify-between gap-2`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            <span className={`h-2.5 w-2.5 rounded-full ${theme.accentDot}`} />
          </div>
          <div className="min-w-0">
            <div className="font-display text-xs sm:text-sm font-extrabold truncate">
              {theme.chromeLabel}
            </div>
            <div className="font-mono text-xs opacity-80 truncate">{theme.calloutBadge}</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 px-2.5 py-1 text-xs font-bold text-white transition-colors whitespace-nowrap"
        >
          {showGuide ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {showGuide ? 'Hide Real-World Guide' : 'Real-World Parts & Aid'}
        </button>
      </div>

      {/* Collapsible Real-World Hardware / Interface Reference Diagram & Labelled Parts */}
      {showGuide && (
        <div className="border-b border-slate-200 bg-canvas p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-5 flex flex-col items-center gap-1.5">
            <RealWorldReferenceDiagram kind={theme.diagramKind} />
            <span className="font-mono text-xs font-bold text-slate-500">
              Real-World Reference: {theme.realToolName}
            </span>
          </div>
          <div className="lg:col-span-7 space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-strand-systems-deep">
              <Info className="h-3.5 w-3.5" />
              Labelled Parts &amp; How the Real Thing Works
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {theme.labelledParts.map((item) => (
                <div
                  key={item.part}
                  className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-0.5"
                >
                  <div className="font-extrabold text-ink-primary">{item.part}</div>
                  <p className="text-xs text-slate-600 leading-snug">{item.role}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Simulator Body */}
      <div className="p-2 sm:p-3 bg-white">{children}</div>
    </div>
  );
}
