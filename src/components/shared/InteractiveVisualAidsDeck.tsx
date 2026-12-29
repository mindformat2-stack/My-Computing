import { Cpu, Eye, GitBranch, Layers, Network, Sparkles } from 'lucide-react';
import { useState } from 'react';

export type VisualAidId =
  | 'computer-anatomy'
  | 'school-network'
  | 'microbit-hardware'
  | 'vector-vs-bitmap'
  | 'coding-constructs';

interface HotspotItem {
  id: string;
  label: string;
  badge: string;
  explanation: string;
  x: number;
  y: number;
  color: string;
}

export interface VisualAidDefinition {
  id: VisualAidId;
  title: string;
  shortLabel: string;
  strandTag: string;
  summary: string;
  hotspots: HotspotItem[];
}

export const INTERACTIVE_VISUAL_AIDS: VisualAidDefinition[] = [
  {
    id: 'computer-anatomy',
    title: 'Inside a Computer: Input → Process → Storage → Output',
    shortLabel: 'Inside a PC',
    strandTag: 'Systems · Y3–Y6',
    summary: 'Tap each numbered hardware hotspot to inspect how digital devices turn inputs into outputs.',
    hotspots: [
      {
        id: 'input',
        label: 'Input Devices',
        badge: '1',
        explanation: 'Keyboard, mouse, touchscreen, microphone, or sensor—these send raw data INTO the computer.',
        x: 56,
        y: 86,
        color: '#2554D4',
      },
      {
        id: 'cpu',
        label: 'CPU (Processor)',
        badge: '2',
        explanation: 'The Central Processing Unit fetches and executes program instructions billions of times per second.',
        x: 160,
        y: 62,
        color: '#E04E32',
      },
      {
        id: 'ram',
        label: 'RAM & SSD Storage',
        badge: '3',
        explanation: 'RAM holds active open apps temporarily while SSD/Cloud keeps your Computing files safe after shutdown.',
        x: 160,
        y: 122,
        color: '#D98A16',
      },
      {
        id: 'output',
        label: 'Output Devices',
        badge: '4',
        explanation: 'Monitor, speakers, printer, or micro:bit LEDs show or play the processed result for humans.',
        x: 266,
        y: 86,
        color: '#0F8B6D',
      },
    ],
  },
  {
    id: 'school-network',
    title: 'School LAN & Global Internet Topology',
    shortLabel: 'School Network',
    strandTag: 'Networks · Y3–Y6',
    summary: 'Trace how your 25-PC Lab workstation connects through switches, Wi-Fi, and routers to the Web.',
    hotspots: [
      {
        id: 'pc',
        label: 'Lab PC / Tablet',
        badge: '1',
        explanation: 'Every classroom device has an IP address and splits requests into numbered data packets.',
        x: 48,
        y: 88,
        color: '#2554D4',
      },
      {
        id: 'switch',
        label: 'Network Switch & WAP',
        badge: '2',
        explanation: 'The Switch links wired PCs (PC 01–PC 25) and the Wireless Access Point links iPads inside school.',
        x: 128,
        y: 88,
        color: '#0F8B6D',
      },
      {
        id: 'router',
        label: 'Router & Firewall',
        badge: '3',
        explanation: 'Directs packets onto the global Internet while the Firewall blocks unsafe or malicious traffic.',
        x: 204,
        y: 88,
        color: '#E04E32',
      },
      {
        id: 'server',
        label: 'Web Server',
        badge: '4',
        explanation: 'Stores website files (HTML, images, videos) and returns encrypted HTTPS packets to your browser.',
        x: 274,
        y: 88,
        color: '#D98A16',
      },
    ],
  },
  {
    id: 'microbit-hardware',
    title: 'Physical Computing Anatomy: micro:bit & Crumble',
    shortLabel: 'micro:bit & Crumble',
    strandTag: 'Hardware · Y5–Y6',
    summary: 'Learn every sensor, button, and output pin—even if you do not have the physical board at home!',
    hotspots: [
      {
        id: 'leds',
        label: '5×5 LED Display & Light Sensor',
        badge: '1',
        explanation: '25 red LEDs show icons, numbers, or scrolling text—and double as an ambient light sensor!',
        x: 160,
        y: 74,
        color: '#E04E32',
      },
      {
        id: 'buttons',
        label: 'Buttons A & B (Inputs)',
        badge: '2',
        explanation: 'Physical event triggers: run different code when Button A, Button B, or A+B are pressed.',
        x: 84,
        y: 82,
        color: '#2554D4',
      },
      {
        id: 'accel',
        label: 'Accelerometer & Compass',
        badge: '3',
        explanation: 'Detects tilt, shake, free-fall, and compass bearing—great for step counters and alarms!',
        x: 236,
        y: 82,
        color: '#0F8B6D',
      },
      {
        id: 'pins',
        label: 'Gold Edge Pins / Crumble Pads',
        badge: '4',
        explanation: 'Connect crocodile clips to external Sparkle RGB LEDs, buzzers, or DC motors.',
        x: 160,
        y: 132,
        color: '#D98A16',
      },
    ],
  },
  {
    id: 'vector-vs-bitmap',
    title: 'Creating Media: Vector Shapes vs Bitmap Pixels',
    shortLabel: 'Vector vs Bitmap',
    strandTag: 'Media · Y4–Y6',
    summary: 'See why Vector graphics stay razor-sharp at any zoom while Bitmap photos are built from pixel grids.',
    hotspots: [
      {
        id: 'bitmap',
        label: 'Bitmap (Pixel Grid)',
        badge: '1',
        explanation: 'Photos (JPG/PNG) store colour values for tiny square pixels—zooming far in shows blocky edges.',
        x: 88,
        y: 86,
        color: '#E04E32',
      },
      {
        id: 'vector',
        label: 'Vector (Maths Paths)',
        badge: '2',
        explanation: 'SVG & CAD shapes store geometric coordinates and curves—they scale infinitely crisp on billboards!',
        x: 232,
        y: 86,
        color: '#2554D4',
      },
    ],
  },
  {
    id: 'coding-constructs',
    title: 'The 4 KS2 Programming Superpowers (Y3 → Y6 Spiral)',
    shortLabel: '4 Coding Pillars',
    strandTag: 'Programming · Y3–Y6',
    summary: 'Tap each construct to see how your coding toolkit grows from Year 3 through Year 6.',
    hotspots: [
      {
        id: 'seq',
        label: 'Year 3 · Sequence',
        badge: 'Y3',
        explanation: 'Instructions run one after another in exact top-to-bottom order.',
        x: 56,
        y: 86,
        color: '#E04E32',
      },
      {
        id: 'rep',
        label: 'Year 4 · Repetition',
        badge: 'Y4',
        explanation: 'Loops (repeat N or forever) run blocks again without duplicating code.',
        x: 126,
        y: 86,
        color: '#D98A16',
      },
      {
        id: 'sel',
        label: 'Year 5 · Selection',
        badge: 'Y5',
        explanation: 'IF / THEN / ELSE conditions let a program choose different paths dynamically.',
        x: 196,
        y: 86,
        color: '#2554D4',
      },
      {
        id: 'var',
        label: 'Year 6 · Variables',
        badge: 'Y6',
        explanation: 'Named memory boxes (score, timer, steps) store data that changes while the program runs.',
        x: 266,
        y: 86,
        color: '#0F8B6D',
      },
    ],
  },
];

interface InteractiveVisualAidsDeckProps {
  initialAidId?: VisualAidId;
  compact?: boolean;
}

export function InteractiveVisualAidsDeck({
  initialAidId = 'computer-anatomy',
  compact = false,
}: InteractiveVisualAidsDeckProps) {
  const [selectedAidId, setSelectedAidId] = useState<VisualAidId>(initialAidId);
  const aid = INTERACTIVE_VISUAL_AIDS.find((a) => a.id === selectedAidId) ?? INTERACTIVE_VISUAL_AIDS[0];
  const [activeHotspotId, setActiveHotspotId] = useState<string>(aid.hotspots[0].id);

  const activeHotspot =
    aid.hotspots.find((h) => h.id === activeHotspotId) ?? aid.hotspots[0];

  const handleSelectAid = (nextId: VisualAidId) => {
    setSelectedAidId(nextId);
    const nextAid = INTERACTIVE_VISUAL_AIDS.find((a) => a.id === nextId);
    if (nextAid?.hotspots[0]) {
      setActiveHotspotId(nextAid.hotspots[0].id);
    }
  };

  return (
    <div className="rounded-2xl border-2 border-strand-systems/25 bg-white p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-strand-systems" />
          <span className="font-display text-sm font-extrabold text-ink-primary">
            Interactive Visual Aid &amp; Hardware Diagram
          </span>
        </div>
        <div className="flex flex-wrap gap-1">
          {INTERACTIVE_VISUAL_AIDS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectAid(item.id)}
              className={`rounded-lg border px-2 py-1 text-xs font-bold transition-colors ${
                selectedAidId === item.id
                  ? 'border-strand-systems bg-strand-systems text-white'
                  : 'border-slate-200 bg-canvas text-slate-700 hover:bg-blue-50'
              }`}
            >
              {item.shortLabel}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        {/* Interactive Hotspot SVG Diagram */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-canvas p-2.5">
          <svg viewBox="0 0 320 160" className={`w-full ${compact ? 'h-36' : 'h-44'} rounded-lg bg-white border border-slate-100`}>
            {/* Background diagram cues per aid */}
            {aid.id === 'computer-anatomy' && (
              <>
                <line x1="80" y1="86" x2="132" y2="66" stroke="#94A3B8" strokeWidth="2.5" strokeDasharray="4 3" />
                <line x1="160" y1="84" x2="160" y2="104" stroke="#94A3B8" strokeWidth="2.5" />
                <line x1="188" y1="66" x2="242" y2="86" stroke="#94A3B8" strokeWidth="2.5" strokeDasharray="4 3" />
                <rect x="122" y="34" width="76" height="108" rx="10" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
                <text x="160" y="26" textAnchor="middle" fontSize="9" fontWeight="700" fill="#475569">SYSTEM UNIT</text>
              </>
            )}
            {aid.id === 'school-network' && (
              <>
                <line x1="56" y1="88" x2="268" y2="88" stroke="#2554D4" strokeWidth="3" strokeDasharray="6 4" />
                <rect x="20" y="42" width="142" height="90" rx="10" fill="#EFF6FF" stroke="#93C5FD" strokeDasharray="4 3" />
                <text x="90" y="35" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#1E3A8A">NIS WEST BAY SCHOOL LAN</text>
                <text x="242" y="35" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#991B1B">GLOBAL INTERNET</text>
              </>
            )}
            {aid.id === 'microbit-hardware' && (
              <>
                <rect x="64" y="24" width="192" height="118" rx="14" fill="#1E293B" stroke="#0F172A" strokeWidth="2.5" />
                <rect x="134" y="48" width="52" height="52" rx="6" fill="#0F172A" stroke="#EF4444" strokeWidth="1.5" />
                <rect x="78" y="128" width="164" height="14" rx="4" fill="#F59E0B" />
              </>
            )}
            {aid.id === 'vector-vs-bitmap' && (
              <>
                <rect x="28" y="34" width="120" height="100" rx="10" fill="#FEF2F2" stroke="#FCA5A5" />
                <text x="88" y="26" textAnchor="middle" fontSize="9" fontWeight="700" fill="#991B1B">BITMAP (PIXELS)</text>
                <rect x="172" y="34" width="120" height="100" rx="10" fill="#EFF6FF" stroke="#93C5FD" />
                <text x="232" y="26" textAnchor="middle" fontSize="9" fontWeight="700" fill="#1E3A8A">VECTOR (SHAPES)</text>
              </>
            )}
            {aid.id === 'coding-constructs' && (
              <line x1="56" y1="86" x2="266" y2="86" stroke="#CBD5E1" strokeWidth="4" strokeLinecap="round" />
            )}

            {/* Interactive Clickable Hotspots */}
            {aid.hotspots.map((spot) => {
              const active = spot.id === activeHotspot.id;
              return (
                <g
                  key={spot.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Hotspot ${spot.badge}: ${spot.label}`}
                  aria-pressed={active}
                  onClick={() => setActiveHotspotId(spot.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveHotspotId(spot.id);
                    }
                  }}
                  className="cursor-pointer focus:outline-none focus-visible:ring-2"
                >
                  {active && (
                    <circle cx={spot.x} cy={spot.y} r="23" fill={spot.color} opacity="0.2" />
                  )}
                  <circle
                    cx={spot.x}
                    cy={spot.y}
                    r={active ? 17 : 14}
                    fill={spot.color}
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                  />
                  <text
                    x={spot.x}
                    y={spot.y + 4}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="800"
                    fill="#FFFFFF"
                  >
                    {spot.badge}
                  </text>
                  <text
                    x={spot.x}
                    y={spot.y + 28}
                    textAnchor="middle"
                    fontSize="8"
                    fontWeight="700"
                    fill="#111827"
                  >
                    {spot.label.slice(0, 18)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Active Hotspot Detail Card */}
        <div className="lg:col-span-5 space-y-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2 py-0.5 font-mono text-xs font-extrabold text-strand-systems">
            <Sparkles className="h-3 w-3" />
            {aid.strandTag}
          </div>
          <h4 className="font-display text-sm sm:text-base font-extrabold text-ink-primary">
            {aid.title}
          </h4>
          <div
            className="rounded-xl border-2 p-3 space-y-1 bg-canvas"
            style={{ borderColor: activeHotspot.color }}
          >
            <div className="text-xs font-extrabold" style={{ color: activeHotspot.color }}>
              Hotspot {activeHotspot.badge}: {activeHotspot.label}
            </div>
            <p className="text-xs leading-relaxed text-slate-700">{activeHotspot.explanation}</p>
          </div>
          <div className="flex flex-wrap gap-1">
            {aid.hotspots.map((spot) => (
              <button
                key={`pill-${spot.id}`}
                type="button"
                onClick={() => setActiveHotspotId(spot.id)}
                className={`rounded-lg border px-2 py-1 text-xs font-bold ${
                  spot.id === activeHotspot.id
                    ? 'border-ink-primary bg-ink-primary text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {spot.badge}. {spot.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function getSuggestedVisualAidForStrand(strand: string, unitTitle: string): VisualAidId {
  const text = `${strand} ${unitTitle}`.toLowerCase();
  if (text.includes('micro:bit') || text.includes('physical') || text.includes('sensing')) {
    return 'microbit-hardware';
  }
  if (text.includes('network') || text.includes('internet') || text.includes('communication') || text.includes('search')) {
    return 'school-network';
  }
  if (text.includes('vector') || text.includes('photo') || text.includes('media') || text.includes('3d')) {
    return 'vector-vs-bitmap';
  }
  if (text.includes('program') || text.includes('scratch') || text.includes('logo') || text.includes('variable')) {
    return 'coding-constructs';
  }
  return 'computer-anatomy';
}

// Keep icon imports referenced for potential toolbar extensions
export const VISUAL_AID_ICONS = { Cpu, Network, Layers, GitBranch };
