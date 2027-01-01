/**
 * Real-World Interactive Visual Aids Catalog & Pure Connection Graph Engine.
 *
 * Covers ALL 24 KS2 Computing units (Years 3–6) and ALL 144 lessons with
 * real-world hardware/studio photographs, Item Name + Functioning labels,
 * Disconnect System-Impact explanations, and live Connect / Disconnect /
 * Isolate controls for whole-class teaching and independent exploration.
 *
 * © 2026–2027 Mohammed Omar. All Rights Reserved.
 */

import type { Lesson, Unit, YearGroup } from '../types/afl';
import { resolveUnitVisualKey } from './lessonMediaCatalog';

export type VisualAidUnitId =
  | 'y3-u1' | 'y3-u2' | 'y3-u3' | 'y3-u4' | 'y3-u5' | 'y3-u6'
  | 'y4-u1' | 'y4-u2' | 'y4-u3' | 'y4-u4' | 'y4-u5' | 'y4-u6'
  | 'y5-u1' | 'y5-u2' | 'y5-u3' | 'y5-u4' | 'y5-u5' | 'y5-u6'
  | 'y6-u1' | 'y6-u2' | 'y6-u3' | 'y6-u4' | 'y6-u5' | 'y6-u6';

export type LegacyVisualAidId =
  | 'computer-anatomy'
  | 'school-network'
  | 'microbit-hardware'
  | 'vector-vs-bitmap'
  | 'coding-constructs';

export type VisualAidId = VisualAidUnitId | LegacyVisualAidId;

export interface VisualAidItem {
  id: string;
  badge: string;
  name: string;
  roleTag: string;
  functioning: string;
  disconnectImpact: string;
  imageSrc: string;
  fallbackImageSrc: string;
  /** Horizontal centre percentage on desktop workbench (0..100) */
  x: number;
  /** Vertical centre percentage on desktop workbench (0..100) */
  y: number;
  accentColor: string;
}

export interface VisualAidConnection {
  id: string;
  fromId: string;
  toId: string;
  label: string;
}

export interface VisualAidBoardDefinition {
  id: VisualAidUnitId;
  yearGroup: YearGroup;
  unitNumber: number;
  title: string;
  shortLabel: string;
  strandTag: string;
  summary: string;
  backdropImage: string;
  items: VisualAidItem[];
  defaultConnections: VisualAidConnection[];
}

export interface VisualAidBoardState {
  connections: VisualAidConnection[];
  disconnectedItemIds: string[];
  isolatedItemId: string | null;
  selectedItemId: string | null;
  hideLabels: boolean;
  /** Maps each physical workbench slotId (originally an item's home id) to the itemId currently placed in that slot. */
  slotAssignments: Record<string, string>;
}

export type SimulationSlotOutcome = 'pass' | 'misplaced' | 'disconnected' | 'unreachable';

export interface SimulationStepResult {
  slotId: string;
  slotBadge: string;
  expectedItemId: string;
  expectedName: string;
  expectedRoleTag: string;
  placedItemId: string;
  placedName: string;
  placedRoleTag: string;
  outcome: SimulationSlotOutcome;
  message: string;
}

export interface SystemSimulationReport {
  status: 'healthy' | 'misrouted' | 'broken' | 'isolated';
  headline: string;
  explanation: string;
  steps: SimulationStepResult[];
  activePathEdgeIds: string[];
  blockedEdgeIds: string[];
  misplacedSlotIds: string[];
  disconnectedSlotIds: string[];
  unreachableSlotIds: string[];
  healthyCount: number;
  totalSlots: number;
}

const PHOTO = {
  labPc: '/assets/visual-aid-items/lab-pc-tablet.jpg',
  sw: '/assets/visual-aid-items/network-switch.jpg',
  router: '/assets/visual-aid-items/wifi-router-firewall.jpg',
  server: '/assets/visual-aid-items/server-rack-cloud.jpg',
  kbMouse: '/assets/visual-aid-items/keyboard-mouse.jpg',
  cpu: '/assets/visual-aid-items/cpu-microchip.jpg',
  ramSsd: '/assets/visual-aid-items/ram-ssd-storage.jpg',
  monitor: '/assets/visual-aid-items/monitor-speakers.jpg',
  microbit: '/assets/visual-aid-items/microbit-board.jpg',
  crumble: '/assets/visual-aid-items/crumble-led-motor.jpg',
  logger: '/assets/visual-aid-items/data-logger-sensors.jpg',
  mic: '/assets/visual-aid-items/podcast-microphone.jpg',
  tripod: '/assets/visual-aid-items/tablet-tripod-camera.jpg',
  clay: '/assets/visual-aid-items/clay-animation-stage.jpg',
  clapper: '/assets/visual-aid-items/clapperboard-storyboard.jpg',
  mixer: '/assets/visual-aid-items/audio-mixer-console.jpg',
  dslr: '/assets/visual-aid-items/dslr-photo-studio.jpg',
  magazine: '/assets/visual-aid-items/magazine-print-layout.jpg',
  vectorTab: '/assets/visual-aid-items/vector-stylus-tablet.jpg',
  cad3d: '/assets/visual-aid-items/cad-3d-printer.jpg',
  midi: '/assets/visual-aid-items/midi-keyboard-speaker.jpg',
  treeCards: '/assets/visual-aid-items/decision-tree-cards.jpg',
  sheetLaptop: '/assets/visual-aid-items/spreadsheet-laptop.jpg',
  gamepad: '/assets/visual-aid-items/gamepad-arcade-controller.jpg',
} as const;

const COL = {
  cobalt: '#2554D4',
  emerald: '#0F8B6D',
  marigold: '#D98A16',
  vermilion: '#E04E32',
} as const;

function item(
  unitKey: VisualAidUnitId,
  id: string,
  badge: string,
  name: string,
  roleTag: string,
  functioning: string,
  disconnectImpact: string,
  imageSrc: string,
  x: number,
  y: number,
  accentColor: string
): VisualAidItem {
  return {
    id,
    badge,
    name,
    roleTag,
    functioning,
    disconnectImpact,
    imageSrc,
    fallbackImageSrc: `/assets/unit-visuals/${unitKey}.jpg`,
    x,
    y,
    accentColor,
  };
}

function edge(id: string, fromId: string, toId: string, label: string): VisualAidConnection {
  return { id, fromId, toId, label };
}

export const INTERACTIVE_VISUAL_AIDS: VisualAidBoardDefinition[] = [
  // ===================== YEAR 3 =====================
  {
    id: 'y3-u1',
    yearGroup: 'Year 3',
    unitNumber: 1,
    title: 'Connecting Computers: Input, Process, Storage & Output',
    shortLabel: 'Y3 U1 · Connecting PCs',
    strandTag: 'Systems & Networks · Y3',
    summary: 'Click any real computer part to reveal its name and job, or disconnect a part to see what stops working.',
    backdropImage: '/assets/unit-visuals/y3-u1.jpg',
    items: [
      item('y3-u1', 'input', '1', 'Keyboard & Mouse', 'Input Device', 'Sends typed letters, clicks, and commands into the computer so you can control apps and programs.', 'Without inputs, you cannot type words, move the cursor, or tell the computer what to do.', PHOTO.kbMouse, 15, 36, COL.cobalt),
      item('y3-u1', 'cpu', '2', 'CPU (Processor)', 'Processing Unit', 'Reads program instructions and performs calculations billions of times every second inside the computer.', 'Without the CPU, no apps can run and inputs are never turned into useful outputs.', PHOTO.cpu, 40, 26, COL.vermilion),
      item('y3-u1', 'ram-ssd', '3', 'RAM & SSD Storage', 'Memory & Storage', 'RAM holds open work while you use it; the SSD keeps your saved files and programs safe after shutdown.', 'Without RAM and storage, programs cannot stay open and saved class work would be lost.', PHOTO.ramSsd, 40, 74, COL.marigold),
      item('y3-u1', 'output', '4', 'Monitor, Speakers & Printer', 'Output Devices', 'Shows pictures and text on screen, plays digital sounds, and prints finished Computing work onto paper.', 'Without output devices, the computer still works inside—but humans cannot see or hear the result.', PHOTO.monitor, 65, 26, COL.emerald),
      item('y3-u1', 'switch', '5', 'Network Switch', 'LAN Connector', 'Links classroom PCs and the shared printer with Ethernet cables so files travel safely around the school.', 'Disconnecting the switch cuts off shared printers and server folders inside the ICT lab.', PHOTO.sw, 87, 74, COL.cobalt),
    ],
    defaultConnections: [
      edge('e-in-cpu', 'input', 'cpu', 'Signals'),
      edge('e-cpu-mem', 'cpu', 'ram-ssd', 'Read / Save'),
      edge('e-cpu-out', 'cpu', 'output', 'Display / Sound'),
      edge('e-cpu-sw', 'cpu', 'switch', 'Ethernet'),
      edge('e-sw-out', 'switch', 'output', 'Shared Print'),
    ],
  },
  {
    id: 'y3-u2',
    yearGroup: 'Year 3',
    unitNumber: 2,
    title: 'Stop-Frame Animation Studio Setup',
    shortLabel: 'Y3 U2 · Stop-Frame',
    strandTag: 'Creating Media · Y3',
    summary: 'Inspect every tool inside a real animation desk—disconnect the tripod or lighting to see why steadiness matters.',
    backdropImage: '/assets/unit-visuals/y3-u2.jpg',
    items: [
      item('y3-u2', 'stage', '1', 'Clay Set & Characters', 'Scene Subject', 'Real miniature props and clay characters moved a tiny step before each still photograph is taken.', 'Without a steady set and props, there is nothing to capture across frames.', PHOTO.clay, 16, 56, COL.vermilion),
      item('y3-u2', 'tripod', '2', 'Tablet on Tripod', 'Steady Camera', 'Holds the camera in the exact same position so characters appear to move smoothly instead of shaking.', 'Removing the tripod causes shaky, jumpy frames that break the illusion of movement.', PHOTO.tripod, 41, 30, COL.cobalt),
      item('y3-u2', 'storage', '3', 'Image Frame Storage', 'Frame Library', 'Saves dozens of numbered photos in sequence (Frame 1, 2, 3...) ready for playback at 12 frames per second.', 'Without frame storage, captured pictures cannot be kept in order or replayed.', PHOTO.clapper, 64, 72, COL.marigold),
      item('y3-u2', 'screen', '4', 'Preview Monitor & Speakers', 'Playback Output', 'Plays the image sequence back smoothly so you can spot jumps and add matching sound effects.', 'Without playback output, you cannot review timing, onion-skin alignment, or final sound.', PHOTO.monitor, 85, 38, COL.emerald),
    ],
    defaultConnections: [
      edge('e-stage-tri', 'stage', 'tripod', 'Light / Framing'),
      edge('e-tri-sto', 'tripod', 'storage', 'Captured Frames'),
      edge('e-sto-scr', 'storage', 'screen', '12 fps Sequence'),
    ],
  },
  {
    id: 'y3-u3',
    yearGroup: 'Year 3',
    unitNumber: 3,
    title: 'Sequencing Sounds: Events, Notes & Output',
    shortLabel: 'Y3 U3 · Sound Sequence',
    strandTag: 'Programming · Y3',
    summary: 'Follow how keyboard triggers flow through ordered sequence instructions to create music on speakers.',
    backdropImage: '/assets/unit-visuals/y3-u3.jpg',
    items: [
      item('y3-u3', 'trigger', '1', 'Keyboard Event Trigger', 'Input Event', 'Fires a starting signal (like clicking Green Flag or pressing Space) to begin the musical sequence.', 'Without an event trigger, your ordered code blocks wait silently and never start.', PHOTO.kbMouse, 15, 50, COL.cobalt),
      item('y3-u3', 'midi', '2', 'MIDI Keyboard & Notes', 'Pitch Input', 'Lets musicians choose exact musical notes (C4, E4, G4) and rhythm durations for each block.', 'Disconnecting note input stops new pitch values from entering your melody.', PHOTO.midi, 39, 28, COL.emerald),
      item('y3-u3', 'cpu', '3', 'Sequence Processor', 'Code Execution', 'Runs every sound and wait block strictly from top to bottom in exact programmed order.', 'Without the processor executing the queue, blocks cannot play at the right beat.', PHOTO.cpu, 62, 68, COL.vermilion),
      item('y3-u3', 'speakers', '4', 'Desktop Speakers', 'Audio Output', 'Turns digital sound data into air vibrations so your class hears the melody clearly.', 'Without speakers, the program runs silently with no audible music.', PHOTO.monitor, 85, 42, COL.marigold),
    ],
    defaultConnections: [
      edge('e-trig-cpu', 'trigger', 'cpu', 'Start Event'),
      edge('e-midi-cpu', 'midi', 'cpu', 'Note Pitch'),
      edge('e-cpu-spk', 'cpu', 'speakers', 'Audio Signal'),
    ],
  },
  {
    id: 'y3-u4',
    yearGroup: 'Year 3',
    unitNumber: 4,
    title: 'Branching Databases: Attributes & Yes/No Trees',
    shortLabel: 'Y3 U4 · Branching DB',
    strandTag: 'Data & Information · Y3',
    summary: 'See how real sorting cards, questions, and storage work together to classify any object accurately.',
    backdropImage: '/assets/unit-visuals/y3-u4.jpg',
    items: [
      item('y3-u4', 'cards', '1', 'Sorting Cards & Figurines', 'Raw Objects', 'Real items with clear attributes (legs, wings, colour, habitat) waiting to be sorted into groups.', 'Without observable attributes, you cannot write reliable Yes/No questions.', PHOTO.treeCards, 16, 48, COL.marigold),
      item('y3-u4', 'input', '2', 'Question Entry Keyboard', 'Data Entry', 'Enters clear closed questions (for example, "Does it have a hard shell?") into each branch node.', 'Without question input, the database cannot split items into smaller groups.', PHOTO.kbMouse, 39, 26, COL.cobalt),
      item('y3-u4', 'db-store', '3', 'Structured Storage Drive', 'Tree Storage', 'Saves every Yes and No branch link so the tree remembers which objects belong on each path.', 'Disconnecting storage erases the saved branching paths and answers.', PHOTO.ramSsd, 62, 72, COL.vermilion),
      item('y3-u4', 'viewer', '4', 'Interactive Screen Display', 'Tree Output', 'Shows each branch clearly so classmates can test the database and spot dead ends.', 'Without a display, users cannot follow the Yes/No questions to identify an object.', PHOTO.monitor, 85, 42, COL.emerald),
    ],
    defaultConnections: [
      edge('e-cards-in', 'cards', 'input', 'Attributes'),
      edge('e-in-store', 'input', 'db-store', 'Yes / No Rules'),
      edge('e-store-view', 'db-store', 'viewer', 'Decision Path'),
    ],
  },
  {
    id: 'y3-u5',
    yearGroup: 'Year 3',
    unitNumber: 5,
    title: 'Desktop Publishing: Layout, Images & Print',
    shortLabel: 'Y3 U5 · Publishing',
    strandTag: 'Creating Media · Y3',
    summary: 'Connect photos, page layout tools, and classroom printers to produce professional school posters and magazines.',
    backdropImage: '/assets/unit-visuals/y3-u5.jpg',
    items: [
      item('y3-u5', 'text-in', '1', 'Keyboard & Mouse', 'Text & Layout Tool', 'Types bold headlines, clear body paragraphs, and drags frames cleanly onto page grid lines.', 'Without text/mouse input, you cannot edit words, resize frames, or align columns.', PHOTO.kbMouse, 15, 34, COL.cobalt),
      item('y3-u5', 'photo-src', '2', 'Digital Camera Photos', 'Visual Assets', 'Supplies crisp real-world photographs that support your message and catch the reader’s eye.', 'Removing images leaves plain text walls that are slower for readers to scan.', PHOTO.dslr, 38, 72, COL.vermilion),
      item('y3-u5', 'layout', '3', 'Magazine Page Grid', 'Composition Engine', 'Combines text boxes, colour palettes, headings, and white space into a balanced magazine spread.', 'Without layout alignment, pages look cluttered and key facts become hard to find.', PHOTO.magazine, 62, 32, COL.marigold),
      item('y3-u5', 'printer', '4', 'Classroom Monitor & Printer', 'Digital & Print Output', 'Lets you proofread on screen before printing a sharp physical copy for display.', 'Without output, finished newsletters cannot be read on screen or pinned on the wall.', PHOTO.monitor, 85, 62, COL.emerald),
    ],
    defaultConnections: [
      edge('e-in-lay', 'text-in', 'layout', 'Headings & Text'),
      edge('e-pho-lay', 'photo-src', 'layout', 'Images'),
      edge('e-lay-prt', 'layout', 'printer', 'Print-Ready Page'),
    ],
  },
  {
    id: 'y3-u6',
    yearGroup: 'Year 3',
    unitNumber: 6,
    title: 'Events & Actions in Interactive Maze Programs',
    shortLabel: 'Y3 U6 · Events & Actions',
    strandTag: 'Programming · Y3',
    summary: 'Trace how arrow-key events move sprites safely through a coded maze without crossing walls.',
    backdropImage: '/assets/unit-visuals/y3-u6.jpg',
    items: [
      item('y3-u6', 'controller', '1', 'Controller & Arrow Keys', 'Event Inputs', 'Detects every press of Up, Down, Left, Right, or Start button to send instant movement events.', 'Disconnect the controller and the sprite stays frozen even when players try to steer.', PHOTO.gamepad, 15, 48, COL.cobalt),
      item('y3-u6', 'cpu', '2', 'Event Logic Processor', 'Program Brain', 'Matches each pressed key to exact direction degrees (0°, 90°, 180°, -90°) and step distance.', 'Without the processor running scripts, key events produce zero sprite action.', PHOTO.cpu, 40, 28, COL.emerald),
      item('y3-u6', 'memory', '3', 'Sprite Coordinates Memory', 'State Memory', 'Tracks the sprite’s live X/Y position, starting reset spot, and wall-collision checks.', 'Without state memory, the game forgets where the sprite stands or where Start is.', PHOTO.ramSsd, 63, 72, COL.marigold),
      item('y3-u6', 'stage', '4', 'Game Screen Display', 'Visual Output', 'Draws the updated sprite, maze walls, and finish star smoothly every time you move.', 'Without the screen, players cannot see the maze path or collisions.', PHOTO.monitor, 85, 42, COL.vermilion),
    ],
    defaultConnections: [
      edge('e-ctrl-cpu', 'controller', 'cpu', 'Key Event'),
      edge('e-cpu-mem', 'cpu', 'memory', 'Update X / Y'),
      edge('e-mem-stg', 'memory', 'stage', 'Draw Frame'),
    ],
  },

  // ===================== YEAR 4 =====================
  {
    id: 'y4-u1',
    yearGroup: 'Year 4',
    unitNumber: 1,
    title: 'School LAN & Global Internet Topology',
    shortLabel: 'Y4 U1 · The Internet',
    strandTag: 'Systems & Networks · Y4',
    summary: 'Connect or disconnect real network devices to trace how packets travel from your lab desk to web servers.',
    backdropImage: '/assets/unit-visuals/y4-u1.jpg',
    items: [
      item('y4-u1', 'pc', '1', 'Lab PC & Tablet', 'Client Devices', 'Every classroom computer and tablet owns an IP address and splits web requests into numbered packets.', 'Disconnecting a client isolates only that one desk—the rest of the lab stays online.', PHOTO.labPc, 15, 50, COL.cobalt),
      item('y4-u1', 'switch', '2', 'Network Switch', 'Local LAN Hub', 'Connects wired school PCs inside the room using Ethernet patch cables at high speed.', 'Disconnecting the switch takes ALL wired classroom PCs offline from each other and the printer.', PHOTO.sw, 39, 32, COL.emerald),
      item('y4-u1', 'router', '3', 'Wi-Fi Router & Firewall', 'Gateway & Safety', 'Directs packets between the school LAN and global Internet while blocking unsafe traffic.', 'Disconnecting the router breaks Internet access for the whole school while local files still sit on the LAN.', PHOTO.router, 63, 66, COL.vermilion),
      item('y4-u1', 'server', '4', 'Web Server Rack', 'Cloud Host', 'Stores website pages, photos, and videos and sends encrypted HTTPS packets back to browsers.', 'If a server goes offline, that single website cannot load—even though your Wi-Fi stays connected.', PHOTO.server, 86, 38, COL.marigold),
    ],
    defaultConnections: [
      edge('e-pc-sw', 'pc', 'switch', 'Ethernet / LAN'),
      edge('e-sw-rtr', 'switch', 'router', 'Uplink Cable'),
      edge('e-rtr-srv', 'router', 'server', 'HTTPS Packets'),
    ],
  },
  {
    id: 'y4-u2',
    yearGroup: 'Year 4',
    unitNumber: 2,
    title: 'Audio Production: Recording, Mixing & Playback',
    shortLabel: 'Y4 U2 · Audio Studio',
    strandTag: 'Creating Media · Y4',
    summary: 'Follow a real voice recording from condenser microphone through the mixing desk to final podcast playback.',
    backdropImage: '/assets/unit-visuals/y4-u2.jpg',
    items: [
      item('y4-u2', 'mic', '1', 'Condenser Microphone', 'Audio Input', 'Captures clear speech vibrations and turns them into electrical signals ready for digitising.', 'Disconnecting the microphone stops any live voice from being recorded.', PHOTO.mic, 15, 48, COL.vermilion),
      item('y4-u2', 'mixer', '2', 'Audio Mixing Console', 'Level Control', 'Balances voice volume, lowers background music, and shows green/amber meters to prevent clipping.', 'Without mixing controls, loud music can drown out narration or sound distorted.', PHOTO.mixer, 40, 30, COL.cobalt),
      item('y4-u2', 'storage', '3', 'Waveform File Storage', 'Track Storage', 'Saves separate editable voice, music, and SFX tracks as digital audio files on disk.', 'Disconnecting storage prevents saving, trimming, or exporting your finished podcast.', PHOTO.ramSsd, 63, 72, COL.marigold),
      item('y4-u2', 'speakers', '4', 'Studio Monitor & Headphones', 'Audio Output', 'Plays the balanced stereo mix back clearly so you can review clarity and export MP3/WAV.', 'Without playback speakers or headphones, you cannot hear trims or volume balance.', PHOTO.monitor, 85, 42, COL.emerald),
    ],
    defaultConnections: [
      edge('e-mic-mix', 'mic', 'mixer', 'Analogue Signal'),
      edge('e-mix-sto', 'mixer', 'storage', 'Digital Tracks'),
      edge('e-sto-spk', 'storage', 'speakers', 'Mixed Audio'),
    ],
  },
  {
    id: 'y4-u3',
    yearGroup: 'Year 4',
    unitNumber: 3,
    title: 'Repetition in Shapes: Loops & Angle Geometry',
    shortLabel: 'Y4 U3 · Loop Shapes',
    strandTag: 'Programming · Y4',
    summary: 'See how count-controlled REPEAT loops send exact angle instructions from code to the drawing canvas.',
    backdropImage: '/assets/unit-visuals/y4-u3.jpg',
    items: [
      item('y4-u3', 'input', '1', 'Keyboard Command Entry', 'Code Input', 'Enters concise commands like REPEAT 6 [FD 80 RT 60] instead of repeating long lines.', 'Without input, you cannot adjust polygon sides, turn angles, or pen colours.', PHOTO.kbMouse, 15, 50, COL.cobalt),
      item('y4-u3', 'cpu', '2', 'Loop Counter Processor', 'Iteration Engine', 'Counts each pass of the loop accurately (360° ÷ sides) until the polygon closes cleanly.', 'Disconnect the loop processor and commands execute only once—leaving an open line.', PHOTO.cpu, 40, 28, COL.emerald),
      item('y4-u3', 'memory', '3', 'Angle & Pen Memory', 'Turtle State', 'Stores the turtle’s heading angle, pen-up/pen-down flag, and current coordinates.', 'Without memory, the turtle forgets where it last turned or whether the pen is down.', PHOTO.ramSsd, 63, 72, COL.marigold),
      item('y4-u3', 'canvas', '4', 'Drafting Screen Output', 'Pattern Display', 'Draws crisp geometric hexagons, spirals, and tessellations directly on screen.', 'Without screen output, you cannot visually debug wrong turn angles.', PHOTO.monitor, 85, 42, COL.vermilion),
    ],
    defaultConnections: [
      edge('e-in-cpu', 'input', 'cpu', 'REPEAT Command'),
      edge('e-cpu-mem', 'cpu', 'memory', 'Heading / Pen'),
      edge('e-mem-can', 'memory', 'canvas', 'Drawn Lines'),
    ],
  },
  {
    id: 'y4-u4',
    yearGroup: 'Year 4',
    unitNumber: 4,
    title: 'Data Logging: Sensors, Intervals & Live Graphs',
    shortLabel: 'Y4 U4 · Data Logging',
    strandTag: 'Data & Information · Y4',
    summary: 'Inspect a real classroom data logger and isolate probes to understand how automated readings build line graphs.',
    backdropImage: '/assets/unit-visuals/y4-u4.jpg',
    items: [
      item('y4-u4', 'logger', '1', 'Digital Data Logger & Probes', 'Sensor Array', 'Automatically reads temperature, light, and sound every set interval (e.g. every 10 minutes).', 'Disconnecting the sensors stops any new live environmental readings from arriving.', PHOTO.logger, 17, 48, COL.marigold),
      item('y4-u4', 'memory', '2', 'Time-Stamped Data Memory', 'Logging Storage', 'Stores every reading alongside the exact time stamp so experiments work even when unplugged from a PC.', 'Without internal storage, readings vanish immediately when power is removed.', PHOTO.ramSsd, 43, 72, COL.cobalt),
      item('y4-u4', 'laptop', '3', 'Graph Analysis Laptop', 'Chart Software', 'Downloads logged CSV data to plot clear line graphs showing morning highs and afternoon dips.', 'Without analysis software, raw lists of numbers are much harder to spot trends in.', PHOTO.sheetLaptop, 65, 28, COL.emerald),
      item('y4-u4', 'display', '4', 'Classroom Results Screen', 'Visual Report', 'Shares graphs clearly with the whole class so pupils explain peaks, dips, and anomalies.', 'Without display output, you cannot present experimental conclusions to others.', PHOTO.monitor, 86, 56, COL.vermilion),
    ],
    defaultConnections: [
      edge('e-log-mem', 'logger', 'memory', 'Timed Readings'),
      edge('e-mem-lap', 'memory', 'laptop', 'USB / Export'),
      edge('e-lap-dsp', 'laptop', 'display', 'Line Graph'),
    ],
  },
  {
    id: 'y4-u5',
    yearGroup: 'Year 4',
    unitNumber: 5,
    title: 'Photo Editing: Capture, Retouch & Fair Sharing',
    shortLabel: 'Y4 U5 · Photo Editing',
    strandTag: 'Creating Media · Y4',
    summary: 'Connect camera capture, editing tools, and backup copies so originals always stay safe while editing.',
    backdropImage: '/assets/unit-visuals/y4-u5.jpg',
    items: [
      item('y4-u5', 'camera', '1', 'Digital Camera Studio', 'Image Capture', 'Captures real light through a lens onto a grid of tiny pixels stored as JPG or PNG files.', 'Without camera input, no original scene photograph enters the editing workflow.', PHOTO.dslr, 15, 48, COL.vermilion),
      item('y4-u5', 'tablet', '2', 'Stylus & Retouch Controls', 'Editing Tools', 'Crops distractions, adjusts brightness/contrast gently, and removes stray marks carefully.', 'Without precision editing controls, photos stay uncropped with uneven lighting.', PHOTO.vectorTab, 40, 28, COL.cobalt),
      item('y4-u5', 'storage', '3', 'Original & Copy Storage', 'Version Safety', 'Keeps the untouched original photo safe while saving every edited copy separately.', 'Without separate storage copies, one unwanted edit permanently overwrites the original.', PHOTO.ramSsd, 63, 72, COL.marigold),
      item('y4-u5', 'display', '4', 'Calibrated Display Screen', 'Visual Review', 'Shows true colours and crop balance so you can check edits look fair and natural.', 'Without a clear monitor, colour shifts and harsh retouching go unnoticed.', PHOTO.monitor, 85, 42, COL.emerald),
    ],
    defaultConnections: [
      edge('e-cam-tab', 'camera', 'tablet', 'Bitmap Pixels'),
      edge('e-tab-sto', 'tablet', 'storage', 'Save Copy'),
      edge('e-sto-dsp', 'storage', 'display', 'Preview Edit'),
    ],
  },
  {
    id: 'y4-u6',
    yearGroup: 'Year 4',
    unitNumber: 6,
    title: 'Repetition in Games: Forever Loops & Gameplay',
    shortLabel: 'Y4 U6 · Loop Games',
    strandTag: 'Programming · Y4',
    summary: 'See how count-controlled and forever loops power smooth arcade movement and collision checks.',
    backdropImage: '/assets/unit-visuals/y4-u6.jpg',
    items: [
      item('y4-u6', 'gamepad', '1', 'Arcade Game Controller', 'Player Input', 'Feeds live button taps and directions continuously during every frame of gameplay.', 'Disconnecting input stops the player from steering or triggering actions.', PHOTO.gamepad, 15, 46, COL.cobalt),
      item('y4-u6', 'cpu', '2', 'Forever Loop Engine', '60 fps Execution', 'Repeats movement, scoring, and collision checks 60 times every second until Game Over.', 'Without the loop engine, the game checks collisions only once at start and stops.', PHOTO.cpu, 40, 26, COL.emerald),
      item('y4-u6', 'ram', '3', 'Game State RAM', 'Live Variables', 'Stores active enemy positions, animation frame counts, and remaining lives in fast memory.', 'Without fast memory, game motion stutters and sprite states cannot update.', PHOTO.ramSsd, 63, 72, COL.marigold),
      item('y4-u6', 'screen', '4', 'Monitor & Sound Output', 'Player Feedback', 'Renders smooth animations and plays instant chime effects on hits or level-ups.', 'Without output, players receive no visual or audio feedback during play.', PHOTO.monitor, 85, 42, COL.vermilion),
    ],
    defaultConnections: [
      edge('e-pad-cpu', 'gamepad', 'cpu', 'Input Polling'),
      edge('e-cpu-ram', 'cpu', 'ram', 'Loop Tick'),
      edge('e-ram-scr', 'ram', 'screen', '60 fps Render'),
    ],
  },

  // ===================== YEAR 5 =====================
  {
    id: 'y5-u1',
    yearGroup: 'Year 5',
    unitNumber: 1,
    title: 'Computer Systems & Web Search Indexing',
    shortLabel: 'Y5 U1 · Systems & Search',
    strandTag: 'Systems & Networks · Y5',
    summary: 'Trace how connected school devices send queries through routers to search indexes and back.',
    backdropImage: '/assets/unit-visuals/y5-u1.jpg',
    items: [
      item('y5-u1', 'client', '1', 'Pupil Lab Workstation', 'Search Query Input', 'Types focused keywords to ask a question and displays ranked results carefully.', 'Without a client query, no search request is created or viewed.', PHOTO.labPc, 15, 48, COL.cobalt),
      item('y5-u1', 'router', '2', 'School Router & Firewall', 'Safe Routing', 'Checks web safety rules and sends encrypted search packets out onto the Internet.', 'Disconnecting the router stops external search requests while keeping local apps running.', PHOTO.router, 39, 30, COL.vermilion),
      item('y5-u1', 'index', '3', 'Crawler & Index Servers', 'Search Engine Core', 'Crawls web pages ahead of time and builds giant keyword indexes to rank relevant matches fast.', 'Without an index server, searches cannot rank pages or return answers in milliseconds.', PHOTO.server, 64, 68, COL.marigold),
      item('y5-u1', 'results', '4', 'Ranked Results Screen', 'Trust Check Output', 'Presents page titles, URLs, and sponsored labels so smart readers verify reliability.', 'Without screen review, pupils cannot evaluate which source is accurate and trustworthy.', PHOTO.monitor, 86, 38, COL.emerald),
    ],
    defaultConnections: [
      edge('e-cli-rtr', 'client', 'router', 'Query Packets'),
      edge('e-rtr-idx', 'router', 'index', 'Index Lookup'),
      edge('e-idx-res', 'index', 'results', 'Ranked Links'),
    ],
  },
  {
    id: 'y5-u2',
    yearGroup: 'Year 5',
    unitNumber: 2,
    title: 'Video Production: Storyboard, Filming & Timeline',
    shortLabel: 'Y5 U2 · Video Studio',
    strandTag: 'Creating Media · Y5',
    summary: 'Connect planning, filming, sound, and editing timeline hardware just like a real documentary team.',
    backdropImage: '/assets/unit-visuals/y5-u2.jpg',
    items: [
      item('y5-u2', 'storyboard', '1', 'Clapperboard & Storyboard', 'Pre-Production Plan', 'Maps wide, mid, and close-up shots before filming so every clip tells a clear story.', 'Skipping planning creates missing shots and confusing jumps during editing.', PHOTO.clapper, 15, 48, COL.marigold),
      item('y5-u2', 'camera', '2', 'Tripod Camera Rig', 'Steady Video Input', 'Records smooth, well-framed clips with 2 extra seconds of pause before and after action.', 'Without steady camera support, footage wobbles and looks hard to watch.', PHOTO.tripod, 39, 28, COL.cobalt),
      item('y5-u2', 'mic', '3', 'Studio Microphone', 'Clear Narration', 'Captures crisp presenter voices separately from noisy classroom echo.', 'Disconnecting the microphone leaves viewers unable to hear explanations clearly.', PHOTO.mic, 62, 72, COL.vermilion),
      item('y5-u2', 'editor', '4', 'Editing Monitor & Speakers', 'Timeline Output', 'Trims shaky starts, arranges clips in order, balances audio, and exports the final movie.', 'Without the editing screen, clips cannot be sequenced or exported for viewing.', PHOTO.monitor, 85, 40, COL.emerald),
    ],
    defaultConnections: [
      edge('e-stb-cam', 'storyboard', 'camera', 'Shot List'),
      edge('e-cam-ed', 'camera', 'editor', 'Video Clips'),
      edge('e-mic-ed', 'mic', 'editor', 'Narration Audio'),
    ],
  },
  {
    id: 'y5-u3',
    yearGroup: 'Year 5',
    unitNumber: 3,
    title: 'Physical Computing: Crumble Circuits & Selection',
    shortLabel: 'Y5 U3 · Crumble Circuits',
    strandTag: 'Programming · Y5',
    summary: 'Isolate or disconnect crocodile-clip components to see how IF…THEN selection drives real lights and motors.',
    backdropImage: '/assets/unit-visuals/y5-u3.jpg',
    items: [
      item('y5-u3', 'pc', '1', 'Coding Workstation', 'Program Upload', 'Writes IF…THEN…ELSE selection blocks and uploads the compiled program over USB.', 'Without uploading code from the PC, the board keeps running only its old instructions.', PHOTO.labPc, 15, 48, COL.cobalt),
      item('y5-u3', 'crumble', '2', 'Crumble Board & Clips', 'Controller + LED/Motor', 'Reads button inputs and sends electrical power along crocodile clips to Sparkle LEDs and motors.', 'Disconnect one crocodile clip and the open circuit immediately stops power flowing.', PHOTO.crumble, 42, 30, COL.emerald),
      item('y5-u3', 'sensor', '3', 'Light / Button Sensor', 'Condition Input', 'Supplies TRUE or FALSE condition data (is it dark? was the switch pressed?) to the loop.', 'Without a sensor input, the IF condition cannot detect changes in the real world.', PHOTO.logger, 65, 70, COL.marigold),
      item('y5-u3', 'processor', '4', 'Selection Microcontroller', 'Logic Chip', 'Continuously evaluates TRUE and FALSE branches inside a Forever loop to choose outputs.', 'Without the logic chip, inputs and lights cannot make smart automated decisions.', PHOTO.cpu, 86, 40, COL.vermilion),
    ],
    defaultConnections: [
      edge('e-pc-cru', 'pc', 'crumble', 'USB Code'),
      edge('e-sen-cpu', 'sensor', 'processor', 'TRUE / FALSE'),
      edge('e-cpu-cru', 'processor', 'crumble', 'LED / Motor'),
    ],
  },
  {
    id: 'y5-u4',
    yearGroup: 'Year 5',
    unitNumber: 4,
    title: 'Flat-File Databases: Records, Fields & Filters',
    shortLabel: 'Y5 U4 · Flat-File DB',
    strandTag: 'Data & Information · Y5',
    summary: 'Follow how structured records are entered, stored, queried with AND/OR filters, and charted cleanly.',
    backdropImage: '/assets/unit-visuals/y5-u4.jpg',
    items: [
      item('y5-u4', 'entry', '1', 'Keyboard Data Entry', 'Record Input', 'Types each row (Record) cleanly into consistent columns (Fields) with zero spelling errors.', 'Poor or missing input creates inaccurate search results and broken filters.', PHOTO.kbMouse, 15, 48, COL.cobalt),
      item('y5-u4', 'storage', '2', 'Database Server Storage', 'Structured Table', 'Stores thousands of searchable records safely so queries never lose rows.', 'Disconnecting storage prevents sorting, filtering, or retrieving any records.', PHOTO.server, 40, 30, COL.marigold),
      item('y5-u4', 'query', '3', 'Query & Filter Laptop', 'AND / OR Search', 'Applies fast criteria filters (e.g. Year = 5 AND Strand = Coding) to narrow down answers.', 'Without filter tools, humans would have to check every single row manually.', PHOTO.sheetLaptop, 64, 70, COL.emerald),
      item('y5-u4', 'chart', '4', 'Chart & Report Screen', 'Visual Insight', 'Turns filtered database totals into clear bar charts for answering real questions.', 'Without chart output, trends inside big tables are harder to compare quickly.', PHOTO.monitor, 85, 40, COL.vermilion),
    ],
    defaultConnections: [
      edge('e-ent-sto', 'entry', 'storage', 'Records & Fields'),
      edge('e-sto-qry', 'storage', 'query', 'AND / OR Filter'),
      edge('e-qry-cht', 'query', 'chart', 'Visual Chart'),
    ],
  },
  {
    id: 'y5-u5',
    yearGroup: 'Year 5',
    unitNumber: 5,
    title: 'Vector Graphics vs Bitmap Pixels',
    shortLabel: 'Y5 U5 · Vector Graphics',
    strandTag: 'Creating Media · Y5',
    summary: 'Compare real stylus vector paths, camera pixel grids, storage, and crisp large-format print output.',
    backdropImage: '/assets/unit-visuals/y5-u5.jpg',
    items: [
      item('y5-u5', 'stylus', '1', 'Graphics Tablet & Stylus', 'Vector Paths', 'Draws geometric shapes stored as exact maths curves that stay razor-sharp at ANY zoom.', 'Without vector tools, scaling a logo up hugely creates fuzzy blocky edges.', PHOTO.vectorTab, 16, 36, COL.cobalt),
      item('y5-u5', 'camera', '2', 'Digital Camera (Bitmap)', 'Pixel Grid', 'Captures photographs as fixed grids of tiny coloured pixels (JPG/PNG) that blur when zoomed.', 'Removing camera capture leaves vector artwork without realistic textured photos.', PHOTO.dslr, 39, 72, COL.vermilion),
      item('y5-u5', 'storage', '3', 'Layered File Storage', 'Order & Groups', 'Saves SVG shape layers, fills, and groups separately so parts can be moved anytime.', 'Without layered storage, shapes flatten together and cannot be edited individually.', PHOTO.ramSsd, 63, 30, COL.marigold),
      item('y5-u5', 'print', '4', 'Poster Display & Print', 'Crisp Output', 'Displays and prints crisp vector logos and balanced posters at classroom or billboard size.', 'Without high-res output, you cannot compare vector sharpness against bitmap pixels.', PHOTO.magazine, 85, 58, COL.emerald),
    ],
    defaultConnections: [
      edge('e-sty-sto', 'stylus', 'storage', 'SVG Maths'),
      edge('e-cam-sto', 'camera', 'storage', 'Pixel Grid'),
      edge('e-sto-prt', 'storage', 'print', 'Scaled Output'),
    ],
  },
  {
    id: 'y5-u6',
    yearGroup: 'Year 5',
    unitNumber: 6,
    title: 'Selection in Quizzes: IF…THEN…ELSE Flow',
    shortLabel: 'Y5 U6 · Quiz Selection',
    strandTag: 'Programming · Y5',
    summary: 'Inspect how typed answers are tested against conditions to choose TRUE or ELSE quiz feedback.',
    backdropImage: '/assets/unit-visuals/y5-u6.jpg',
    items: [
      item('y5-u6', 'kb', '1', 'Answer Keyboard Input', 'User Answer', 'Captures the player’s typed response or clicked quiz choice for checking.', 'Disconnect input and the quiz waits forever with no answer to test.', PHOTO.kbMouse, 15, 48, COL.cobalt),
      item('y5-u6', 'cpu', '2', 'IF / ELSE Condition CPU', 'Branching Logic', 'Checks whether Answer == Expected and picks either the TRUE reward path or ELSE hint path.', 'Without selection logic, every player gets the exact same message right or wrong.', PHOTO.cpu, 40, 28, COL.emerald),
      item('y5-u6', 'mem', '3', 'Answer Key Memory', 'Stored Condition', 'Remembers the exact expected answers and tracks score totals accurately.', 'Without stored answer memory, the program cannot verify whether a response matches.', PHOTO.ramSsd, 63, 72, COL.marigold),
      item('y5-u6', 'out', '4', 'Feedback Screen & Audio', 'Result Output', 'Shows encouraging feedback, score changes, or helpful hints for both branches.', 'Without output, the learner never learns whether their answer was right or why.', PHOTO.monitor, 85, 40, COL.vermilion),
    ],
    defaultConnections: [
      edge('e-kb-cpu', 'kb', 'cpu', 'Player Answer'),
      edge('e-mem-cpu', 'mem', 'cpu', 'Expected Key'),
      edge('e-cpu-out', 'cpu', 'out', 'TRUE / ELSE'),
    ],
  },

  // ===================== YEAR 6 =====================
  {
    id: 'y6-u1',
    yearGroup: 'Year 6',
    unitNumber: 1,
    title: 'Communication & Collaboration: Packets & Cloud',
    shortLabel: 'Y6 U1 · Packets & Cloud',
    strandTag: 'Systems & Networks · Y6',
    summary: 'Isolate routers, switches, or cloud racks to explore how numbered data packets stay resilient online.',
    backdropImage: '/assets/unit-visuals/y6-u1.jpg',
    items: [
      item('y6-u1', 'sender', '1', 'Classroom Workstations', 'Packet Sender', 'Splits large documents and emails into small numbered packets tagged with IP addresses.', 'Disconnecting one workstation stops only that desk from sending or receiving packets.', PHOTO.labPc, 15, 48, COL.cobalt),
      item('y6-u1', 'switch', '2', 'Local Network Switch', 'LAN Packet Sorter', 'Forwards Ethernet frames inside the school building directly to the right room port.', 'Disconnecting the switch isolates wired classroom PCs from the router uplink.', PHOTO.sw, 39, 30, COL.emerald),
      item('y6-u1', 'router', '3', 'Core Router & Firewall', 'Fast Route Picker', 'Chooses the fastest path across networks and blocks harmful or unauthorised packets.', 'If the router drops out, packets cannot leave the school LAN to reach cloud services.', PHOTO.router, 62, 68, COL.vermilion),
      item('y6-u1', 'cloud', '4', 'Cloud Collaboration Servers', 'Reassembly & Sync', 'Reassembles arriving packets in exact order and shares files with approved collaborators only.', 'Without cloud permissions, teams cannot collaborate safely in real time.', PHOTO.server, 86, 38, COL.marigold),
    ],
    defaultConnections: [
      edge('e-snd-sw', 'sender', 'switch', 'Header + Payload'),
      edge('e-sw-rtr', 'switch', 'router', 'Local Uplink'),
      edge('e-rtr-cld', 'router', 'cloud', 'Routed Packets'),
    ],
  },
  {
    id: 'y6-u2',
    yearGroup: 'Year 6',
    unitNumber: 2,
    title: 'Webpage Creation: Wireframes, Media & Servers',
    shortLabel: 'Y6 U2 · Webpage Design',
    strandTag: 'Creating Media · Y6',
    summary: 'Connect safe media, structured page layouts, web servers, and accessible browsers.',
    backdropImage: '/assets/unit-visuals/y6-u2.jpg',
    items: [
      item('y6-u2', 'media', '1', 'Copyright-Safe Media', 'Licensed Assets', 'Supplies original photos and illustrations with clear alt text and proper source credit.', 'Using uncredited or broken media violates copyright and harms accessibility.', PHOTO.dslr, 15, 50, COL.vermilion),
      item('y6-u2', 'editor', '2', 'Wireframe & Layout Desk', 'Page Hierarchy', 'Plans clear headings, short navigation menus, and strong colour contrast before publishing.', 'Without consistent layout hierarchy, visitors get lost navigating your website.', PHOTO.magazine, 39, 28, COL.cobalt),
      item('y6-u2', 'host', '3', 'HTTPS Web Server', 'Live Hosting', 'Stores HTML, CSS, and media files securely so browsers anywhere can load the site.', 'Disconnect the host server and every visitor sees a "Site Cannot Be Reached" error.', PHOTO.server, 64, 70, COL.marigold),
      item('y6-u2', 'browser', '4', 'Desktop & Mobile Browser', 'Visitor Screen', 'Renders the finished responsive webpage clearly on laptops, tablets, and phones.', 'Without browser testing, text overlaps and contrast issues stay hidden.', PHOTO.labPc, 86, 40, COL.emerald),
    ],
    defaultConnections: [
      edge('e-med-ed', 'media', 'editor', 'Alt-Tagged Images'),
      edge('e-ed-hst', 'editor', 'host', 'HTML / CSS'),
      edge('e-hst-brw', 'host', 'browser', 'HTTPS Page'),
    ],
  },
  {
    id: 'y6-u3',
    yearGroup: 'Year 6',
    unitNumber: 3,
    title: 'Variables in Games: Score, Timer & Lives',
    shortLabel: 'Y6 U3 · Game Variables',
    strandTag: 'Programming · Y6',
    summary: 'See how named memory boxes store changing values like Score, Timer, and Lives during live gameplay.',
    backdropImage: '/assets/unit-visuals/y6-u3.jpg',
    items: [
      item('y6-u3', 'pad', '1', 'Game Controller', 'Event Triggers', 'Triggers scoring events (+1) or damage events (-1) as the player reacts in real time.', 'Disconnect input and player-driven variable changes never fire.', PHOTO.gamepad, 15, 48, COL.cobalt),
      item('y6-u3', 'ram', '2', 'Variable Memory Boxes', 'Named Storage', 'Holds live numbers for Score, Timer, and Lives—always reset cleanly when Green Flag starts.', 'Without variable memory, the game forgets your score and cannot detect Game Over.', PHOTO.ramSsd, 40, 28, COL.marigold),
      item('y6-u3', 'cpu', '3', 'Update Logic CPU', 'Maths & Conditions', 'Runs SET and CHANGE blocks whenever collisions happen and checks IF Lives == 0.', 'Without CPU updates, variables stay stuck on 0 even when you collect coins.', PHOTO.cpu, 63, 72, COL.emerald),
      item('y6-u3', 'hud', '4', 'Scoreboard HUD Display', 'Live Output', 'Shows Score, Timer, and Lives clearly on screen so players always know their progress.', 'Without HUD output, changing variables remain invisible to the player.', PHOTO.monitor, 85, 40, COL.vermilion),
    ],
    defaultConnections: [
      edge('e-pad-cpu', 'pad', 'cpu', 'Collision Event'),
      edge('e-cpu-ram', 'cpu', 'ram', 'CHANGE +1 / -1'),
      edge('e-ram-hud', 'ram', 'hud', 'Live HUD'),
    ],
  },
  {
    id: 'y6-u4',
    yearGroup: 'Year 6',
    unitNumber: 4,
    title: 'Introduction to Spreadsheets: Formulas & Charts',
    shortLabel: 'Y6 U4 · Spreadsheets',
    strandTag: 'Data & Information · Y6',
    summary: 'Follow how raw numbers become live totals, averages, and charts through cell-referenced formulas.',
    backdropImage: '/assets/unit-visuals/y6-u4.jpg',
    items: [
      item('y6-u4', 'in', '1', 'Keyboard Data Input', 'Cell Values', 'Enters clean prices, quantities, and headings into structured cells (for example B2:B10).', 'Missing or mistyped inputs skew every formula total and chart bar.', PHOTO.kbMouse, 15, 48, COL.cobalt),
      item('y6-u4', 'sheet', '2', 'Spreadsheet Formula Grid', 'Calculations', 'Evaluates =SUM(), =AVERAGE(), and =B2*C2 automatically whenever any cell changes.', 'Without cell-reference formulas, you must recalculate totals by hand every edit.', PHOTO.sheetLaptop, 40, 28, COL.emerald),
      item('y6-u4', 'store', '3', 'Workbook File Storage', 'Saved Model', 'Saves your formulas, currency formatting, and budgets safely for future terms.', 'Disconnecting storage discards your workbook model when the device turns off.', PHOTO.ramSsd, 63, 72, COL.marigold),
      item('y6-u4', 'chart', '4', 'Live Chart Monitor', 'Visual Presentation', 'Displays bar and pie charts that update instantaneously whenever inputs change.', 'Without chart output, budget comparisons are much slower for SLT to read.', PHOTO.monitor, 85, 40, COL.vermilion),
    ],
    defaultConnections: [
      edge('e-in-sh', 'in', 'sheet', 'Cell References'),
      edge('e-sh-sto', 'sheet', 'store', 'Saved Formulas'),
      edge('e-sh-cht', 'sheet', 'chart', 'Auto Chart'),
    ],
  },
  {
    id: 'y6-u5',
    yearGroup: 'Year 6',
    unitNumber: 5,
    title: '3D Modelling: CAD Axes, Solids & Printing',
    shortLabel: 'Y6 U5 · 3D Modelling',
    strandTag: 'Creating Media · Y6',
    summary: 'Explore how 3D CAD combines solid and hollow geometry across X, Y, Z axes before real fabrication.',
    backdropImage: '/assets/unit-visuals/y6-u5.jpg',
    items: [
      item('y6-u5', 'stylus', '1', 'Mouse / Stylus Orbit', 'X, Y, Z Controls', 'Moves, rotates, resizes, and orbits around 3D shapes to verify depth from every angle.', 'Without orbiting controls, parts can float above the workplane unnoticed.', PHOTO.vectorTab, 15, 48, COL.cobalt),
      item('y6-u5', 'cpu', '2', '3D Geometry Engine', 'Solid + Hole Maths', 'Groups Solid blocks with Hole cutouts to carve accurate windows, rooms, and hollows.', 'Without the geometry engine, holes cannot subtract cleanly from solid models.', PHOTO.cpu, 40, 28, COL.emerald),
      item('y6-u5', 'store', '3', 'STL Export Storage', 'Model File', 'Saves the finished 3D mesh into printable layers ready for slicing and fabrication.', 'Without exported STL files, the 3D printer has no layer paths to follow.', PHOTO.ramSsd, 63, 72, COL.marigold),
      item('y6-u5', 'printer', '4', 'Desktop 3D Printer', 'Real Fabrication', 'Builds the digital model layer by layer out of real filament for testing and display.', 'Disconnecting the printer keeps designs purely virtual without a physical prototype.', PHOTO.cad3d, 85, 40, COL.vermilion),
    ],
    defaultConnections: [
      edge('e-sty-cpu', 'stylus', 'cpu', 'X / Y / Z Edits'),
      edge('e-cpu-sto', 'cpu', 'store', 'Export STL'),
      edge('e-sto-prt', 'store', 'printer', 'Sliced Layers'),
    ],
  },
  {
    id: 'y6-u6',
    yearGroup: 'Year 6',
    unitNumber: 6,
    title: 'Sensing Movement: micro:bit Hardware Anatomy',
    shortLabel: 'Y6 U6 · micro:bit Sensing',
    strandTag: 'Programming · Y6',
    summary: 'Inspect the real micro:bit v2 board—disconnect sensors, pins, or code upload to see how physical computing reacts.',
    backdropImage: '/assets/unit-visuals/y6-u6.jpg',
    items: [
      item('y6-u6', 'pc', '1', 'MakeCode Workstation', 'Hex Code Upload', 'Builds sensing programs with IF conditions and variables, then flashes the .hex file over USB.', 'Without flashing the .hex file, the micro:bit runs only its previously stored program.', PHOTO.labPc, 15, 48, COL.cobalt),
      item('y6-u6', 'microbit', '2', 'micro:bit v2 Board', '5×5 LEDs & Buttons', 'Reads Buttons A/B, light levels, tilt, and shake—and outputs crisp patterns on 25 red LEDs.', 'Disconnecting power or the board halts all sensor readings and LED outputs instantly.', PHOTO.microbit, 42, 30, COL.vermilion),
      item('y6-u6', 'pins', '3', 'External Clips, LEDs & Motors', 'Edge Pin Outputs', 'Links crocodile clips on gold pins (0, 1, 2, 3V, GND) to drive external buzzers, LEDs, and motors.', 'Unclipping GND or a signal pin breaks the circuit so external motors stop moving.', PHOTO.crumble, 65, 70, COL.marigold),
      item('y6-u6', 'sensors', '4', 'Real-World Environment', 'Motion & Light', 'Shaking, tilting, and temperature changes create live numeric inputs stored in variables.', 'Without real-world input changes, sensing conditions stay unchanged on screen.', PHOTO.logger, 86, 40, COL.emerald),
    ],
    defaultConnections: [
      edge('e-pc-mb', 'pc', 'microbit', 'USB .hex Flash'),
      edge('e-env-mb', 'sensors', 'microbit', 'Shake / Tilt / Temp'),
      edge('e-mb-pin', 'microbit', 'pins', 'Gold Edge Pins'),
    ],
  },
];

export const LEGACY_VISUAL_AID_MAP: Record<LegacyVisualAidId, VisualAidUnitId> = {
  'computer-anatomy': 'y3-u1',
  'school-network': 'y4-u1',
  'microbit-hardware': 'y6-u6',
  'vector-vs-bitmap': 'y5-u5',
  'coding-constructs': 'y4-u6',
};

/**
 * Resolves any unit ID or legacy visual aid ID to its canonical 24-unit board definition.
 */
export function resolveVisualAidBoard(aidId?: VisualAidId | string): VisualAidBoardDefinition {
  if (aidId) {
    const mapped =
      aidId in LEGACY_VISUAL_AID_MAP
        ? LEGACY_VISUAL_AID_MAP[aidId as LegacyVisualAidId]
        : aidId;
    const found = INTERACTIVE_VISUAL_AIDS.find((b) => b.id === mapped);
    if (found) return found;
  }
  return INTERACTIVE_VISUAL_AIDS[0];
}

/**
 * Suggests the best-matching real-world visual aid board for a unit/strand.
 * Preserves full backward compatibility with the 2-arg signature while preferring
 * the exact `y3-u1`..`y6-u6` board whenever `unit` is provided.
 */
export function getSuggestedVisualAidForStrand(
  strand: string,
  unitTitle: string,
  unit?: Unit
): VisualAidId {
  if (unit) {
    const unitKey = resolveUnitVisualKey(unit);
    if (INTERACTIVE_VISUAL_AIDS.some((b) => b.id === unitKey)) {
      return unitKey as VisualAidUnitId;
    }
  }
  const text = `${strand} ${unitTitle}`.toLowerCase();
  if (text.includes('micro:bit') || text.includes('sensing')) return 'y6-u6';
  if (text.includes('crumble') || text.includes('physical')) return 'y5-u3';
  if (text.includes('stop-frame') || text.includes('animation')) return 'y3-u2';
  if (text.includes('video')) return 'y5-u2';
  if (text.includes('audio') || text.includes('podcast')) return 'y4-u2';
  if (text.includes('photo')) return 'y4-u5';
  if (text.includes('publish') || text.includes('magazine')) return 'y3-u5';
  if (text.includes('webpage') || text.includes('website')) return 'y6-u2';
  if (text.includes('vector')) return 'y5-u5';
  if (text.includes('3d')) return 'y6-u5';
  if (text.includes('data log')) return 'y4-u4';
  if (text.includes('branching')) return 'y3-u4';
  if (text.includes('flat-file') || text.includes('database')) return 'y5-u4';
  if (text.includes('spreadsheet')) return 'y6-u4';
  if (text.includes('sound') || text.includes('sequenc')) return 'y3-u3';
  if (text.includes('event') || text.includes('maze')) return 'y3-u6';
  if (text.includes('shape') || text.includes('logo')) return 'y4-u3';
  if (text.includes('repetition') && text.includes('game')) return 'y4-u6';
  if (text.includes('quiz') || text.includes('selection')) return 'y5-u6';
  if (text.includes('variable')) return 'y6-u3';
  if (text.includes('search')) return 'y5-u1';
  if (text.includes('communicat') || text.includes('collaborat')) return 'y6-u1';
  if (text.includes('internet') || text.includes('network')) return 'y4-u1';
  return 'y3-u1';
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'your', 'into', 'how', 'can', 'use',
  'using', 'what', 'when', 'where', 'lesson', 'unit', 'will', 'able', 'make', 'create',
  'learn', 'show', 'work', 'real', 'about', 'more', 'than', 'over', 'some', 'each',
]);

/**
 * Resolves the exact real-world visual aid board and best-matching lesson focus item
 * for ANY of the 144 KS2 lessons.
 */
export function resolveVisualAidForContext(params: {
  unit?: Unit;
  lesson?: Lesson;
  initialAidId?: VisualAidId;
}): {
  board: VisualAidBoardDefinition;
  lessonFocusItemId: string;
  lessonFocusBadge: string;
  lessonFocusNote: string;
} {
  const { unit, lesson, initialAidId } = params;
  const aidId = unit
    ? getSuggestedVisualAidForStrand(unit.strand ?? '', unit.title, unit)
    : initialAidId ?? 'y3-u1';
  const board = resolveVisualAidBoard(aidId);

  let bestItem = board.items[0];
  let bestScore = -1;

  if (lesson) {
    const lessonTokens = `${lesson.title} ${lesson.learningObjective}`
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));

    for (const candidate of board.items) {
      const hay = `${candidate.name} ${candidate.roleTag} ${candidate.functioning}`.toLowerCase();
      let score = 0;
      for (const tok of lessonTokens) {
        if (hay.includes(tok)) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        bestItem = candidate;
      }
    }

    if (bestScore <= 0 && board.items.length > 0) {
      const idx = (Math.max(1, lesson.lessonNumber) - 1) % board.items.length;
      bestItem = board.items[idx];
    }
  }

  return {
    board,
    lessonFocusItemId: bestItem.id,
    lessonFocusBadge: lesson ? `L${lesson.lessonNumber} Focus` : 'Featured Item',
    lessonFocusNote: lesson
      ? `Today in "${lesson.title}", focus on ${bestItem.name}: ${bestItem.functioning}`
      : board.summary,
  };
}

// =========================================================================
// PURE BOARD STATE MUTATION HELPERS
// =========================================================================

export function buildDefaultSlotAssignments(
  board: VisualAidBoardDefinition
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const boardItem of board.items) {
    map[boardItem.id] = boardItem.id;
  }
  return map;
}

export function createInitialBoardState(
  board: VisualAidBoardDefinition,
  focusItemId?: string
): VisualAidBoardState {
  const validFocus =
    focusItemId && board.items.some((i) => i.id === focusItemId)
      ? focusItemId
      : board.items[0]?.id ?? null;
  return {
    connections: board.defaultConnections.map((c) => ({ ...c })),
    disconnectedItemIds: [],
    isolatedItemId: null,
    selectedItemId: validFocus,
    hideLabels: false,
    slotAssignments: buildDefaultSlotAssignments(board),
  };
}

export function toggleConnectionEdge(
  state: VisualAidBoardState,
  fromId: string,
  toId: string,
  customLabel?: string
): VisualAidBoardState {
  if (!fromId || !toId || fromId === toId) return state;
  const existingIdx = state.connections.findIndex(
    (c) =>
      (c.fromId === fromId && c.toId === toId) ||
      (c.fromId === toId && c.toId === fromId)
  );
  if (existingIdx >= 0) {
    return {
      ...state,
      connections: state.connections.filter((_, i) => i !== existingIdx),
    };
  }
  const nextEdge: VisualAidConnection = {
    id: `link_${fromId}_${toId}`,
    fromId,
    toId,
    label: customLabel?.trim() || 'Data Link',
  };
  return {
    ...state,
    isolatedItemId: null,
    disconnectedItemIds: state.disconnectedItemIds.filter(
      (id) => id !== fromId && id !== toId
    ),
    connections: [...state.connections, nextEdge],
  };
}

export function removeConnectionById(
  state: VisualAidBoardState,
  connId: string
): VisualAidBoardState {
  return {
    ...state,
    connections: state.connections.filter((c) => c.id !== connId),
  };
}

export function toggleItemDisconnected(
  state: VisualAidBoardState,
  itemId: string
): VisualAidBoardState {
  const alreadyOff = state.disconnectedItemIds.includes(itemId);
  const nextDisconnected = alreadyOff
    ? state.disconnectedItemIds.filter((id) => id !== itemId)
    : [...state.disconnectedItemIds, itemId];
  return {
    ...state,
    isolatedItemId: state.isolatedItemId === itemId && !alreadyOff ? null : state.isolatedItemId,
    disconnectedItemIds: nextDisconnected,
  };
}

export function toggleItemIsolated(
  state: VisualAidBoardState,
  itemId: string
): VisualAidBoardState {
  const exiting = state.isolatedItemId === itemId;
  return {
    ...state,
    isolatedItemId: exiting ? null : itemId,
    selectedItemId: itemId,
  };
}

export function disconnectAllBoard(
  state: VisualAidBoardState,
  _board?: VisualAidBoardDefinition
): VisualAidBoardState {
  return {
    ...state,
    connections: [],
    isolatedItemId: null,
  };
}

export function resetBoardConnections(
  board: VisualAidBoardDefinition,
  selectedItemId?: string | null
): VisualAidBoardState {
  return {
    connections: board.defaultConnections.map((c) => ({ ...c })),
    disconnectedItemIds: [],
    isolatedItemId: null,
    selectedItemId:
      selectedItemId && board.items.some((i) => i.id === selectedItemId)
        ? selectedItemId
        : board.items[0]?.id ?? null,
    hideLabels: false,
    slotAssignments: buildDefaultSlotAssignments(board),
  };
}

export function getPlacedItemForSlot(
  board: VisualAidBoardDefinition,
  state: VisualAidBoardState,
  slotId: string
): VisualAidItem | undefined {
  const assignedId = state.slotAssignments?.[slotId] ?? slotId;
  return (
    board.items.find((i) => i.id === assignedId) ??
    board.items.find((i) => i.id === slotId)
  );
}

export function getSlotIdForItem(
  board: VisualAidBoardDefinition,
  state: VisualAidBoardState,
  itemId: string
): string {
  const entries = Object.entries(state.slotAssignments ?? {});
  const found = entries.find(([, placedId]) => placedId === itemId);
  if (found) return found[0];
  return board.items.some((i) => i.id === itemId) ? itemId : board.items[0]?.id ?? itemId;
}

export function swapItemSlots(
  state: VisualAidBoardState,
  board: VisualAidBoardDefinition,
  slotIdA: string,
  slotIdB: string
): VisualAidBoardState {
  if (!slotIdA || !slotIdB || slotIdA === slotIdB) return state;
  const baseAssignments: Record<string, string> = {
    ...buildDefaultSlotAssignments(board),
    ...(state.slotAssignments ?? {}),
  };
  const itemA = baseAssignments[slotIdA];
  const itemB = baseAssignments[slotIdB];
  if (!itemA || !itemB) return state;
  return {
    ...state,
    isolatedItemId: null,
    slotAssignments: {
      ...baseAssignments,
      [slotIdA]: itemB,
      [slotIdB]: itemA,
    },
  };
}

export function scrambleBoardSlots(
  state: VisualAidBoardState,
  board: VisualAidBoardDefinition
): VisualAidBoardState {
  if (board.items.length < 2) return state;
  const ids = board.items.map((i) => i.id);
  const nextAssignments: Record<string, string> = {
    ...buildDefaultSlotAssignments(board),
  };
  // Rotate positions by 1 (and swap middle pair if >= 4) so at least 2 parts are clearly out of order
  for (let i = 0; i < ids.length; i += 1) {
    nextAssignments[ids[i]] = ids[(i + 1) % ids.length];
  }
  return {
    ...state,
    isolatedItemId: null,
    slotAssignments: nextAssignments,
  };
}

export function isEdgeActive(
  state: VisualAidBoardState,
  edgeItem: VisualAidConnection
): boolean {
  if (state.isolatedItemId !== null) return false;
  return (
    !state.disconnectedItemIds.includes(edgeItem.fromId) &&
    !state.disconnectedItemIds.includes(edgeItem.toId)
  );
}

export function isItemEffectivelyConnected(
  state: VisualAidBoardState,
  itemId: string
): boolean {
  if (state.disconnectedItemIds.includes(itemId)) return false;
  if (state.isolatedItemId !== null) return state.isolatedItemId === itemId;
  return state.connections.some(
    (c) =>
      (c.fromId === itemId || c.toId === itemId) &&
      !state.disconnectedItemIds.includes(c.fromId) &&
      !state.disconnectedItemIds.includes(c.toId)
  );
}

/**
 * Simulates real signal/data flow through the physical workbench slots and cables.
 * Explains in clear KS2 British English what happens when objects are swapped out of
 * place, cables are unplugged, or a device is powered off / disconnected.
 */
export function simulateSystemFlow(
  board: VisualAidBoardDefinition,
  state: VisualAidBoardState
): SystemSimulationReport {
  const totalSlots = board.items.length;
  const assignments: Record<string, string> = {
    ...buildDefaultSlotAssignments(board),
    ...(state.slotAssignments ?? {}),
  };

  if (state.isolatedItemId !== null) {
    const isoSlot = board.items.find((i) => i.id === state.isolatedItemId) ?? board.items[0];
    const placed = isoSlot ? getPlacedItemForSlot(board, state, isoSlot.id) ?? isoSlot : undefined;
    const steps: SimulationStepResult[] = board.items.map((slot) => {
      const placedItem = getPlacedItemForSlot(board, state, slot.id) ?? slot;
      const isIso = slot.id === state.isolatedItemId;
      return {
        slotId: slot.id,
        slotBadge: slot.badge,
        expectedItemId: slot.id,
        expectedName: slot.name,
        expectedRoleTag: slot.roleTag,
        placedItemId: placedItem.id,
        placedName: placedItem.name,
        placedRoleTag: placedItem.roleTag,
        outcome: isIso ? 'pass' : 'unreachable',
        message: isIso
          ? `Focused on ${placedItem.name} (${placedItem.roleTag}) in isolation.`
          : `Paused while ${placed?.name ?? 'another item'} is isolated.`,
      };
    });
    return {
      status: 'isolated',
      headline: `Isolated Study Mode: ${placed?.name ?? 'Item'}`,
      explanation:
        'Exit isolation to test how signals travel across the complete connected system.',
      steps,
      activePathEdgeIds: [],
      blockedEdgeIds: state.connections.map((c) => c.id),
      misplacedSlotIds: [],
      disconnectedSlotIds: [...state.disconnectedItemIds],
      unreachableSlotIds: board.items
        .filter((i) => i.id !== state.isolatedItemId)
        .map((i) => i.id),
      healthyCount: 1,
      totalSlots,
    };
  }

  const disconnectedSet = new Set(state.disconnectedItemIds);
  const misplacedSet = new Set<string>();
  for (const slot of board.items) {
    const placedId = assignments[slot.id] ?? slot.id;
    if (placedId !== slot.id) {
      misplacedSet.add(slot.id);
    }
  }

  // Traverse from Slot 1 (entry stage) across active, non-disconnected, correctly-placed slots
  const entrySlotId = board.items[0]?.id;
  const reachedSlots = new Set<string>();
  const activePathEdgeIds: string[] = [];
  const blockedEdgeIds: string[] = [];

  if (entrySlotId && !disconnectedSet.has(entrySlotId)) {
    reachedSlots.add(entrySlotId);
    const queue: string[] = [];
    // Only propagate signal past a slot if the object in that slot is both powered AND in the right role
    if (!misplacedSet.has(entrySlotId)) {
      queue.push(entrySlotId);
    }
    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const conn of state.connections) {
        const neighbour =
          conn.fromId === current ? conn.toId : conn.toId === current ? conn.fromId : null;
        if (!neighbour) continue;
        if (disconnectedSet.has(neighbour)) {
          if (!blockedEdgeIds.includes(conn.id)) blockedEdgeIds.push(conn.id);
          continue;
        }
        if (!activePathEdgeIds.includes(conn.id)) activePathEdgeIds.push(conn.id);
        if (!reachedSlots.has(neighbour)) {
          reachedSlots.add(neighbour);
          if (!misplacedSet.has(neighbour)) {
            queue.push(neighbour);
          }
        }
      }
    }
  }

  for (const conn of state.connections) {
    if (!activePathEdgeIds.includes(conn.id) && !blockedEdgeIds.includes(conn.id)) {
      blockedEdgeIds.push(conn.id);
    }
  }

  const disconnectedSlotIds: string[] = [];
  const unreachableSlotIds: string[] = [];
  let healthyCount = 0;

  const steps: SimulationStepResult[] = board.items.map((slot) => {
    const placedItem = getPlacedItemForSlot(board, state, slot.id) ?? slot;
    if (disconnectedSet.has(slot.id)) {
      disconnectedSlotIds.push(slot.id);
      return {
        slotId: slot.id,
        slotBadge: slot.badge,
        expectedItemId: slot.id,
        expectedName: slot.name,
        expectedRoleTag: slot.roleTag,
        placedItemId: placedItem.id,
        placedName: placedItem.name,
        placedRoleTag: placedItem.roleTag,
        outcome: 'disconnected',
        message: `${placedItem.name} is unplugged. ${placedItem.disconnectImpact}`,
      };
    }

    if (misplacedSet.has(slot.id)) {
      return {
        slotId: slot.id,
        slotBadge: slot.badge,
        expectedItemId: slot.id,
        expectedName: slot.name,
        expectedRoleTag: slot.roleTag,
        placedItemId: placedItem.id,
        placedName: placedItem.name,
        placedRoleTag: placedItem.roleTag,
        outcome: 'misplaced',
        message: `Wrong place: ${placedItem.name} is in Place #${slot.badge}, but this space needs ${slot.name} (${slot.roleTag}).`,
      };
    }

    if (!reachedSlots.has(slot.id)) {
      unreachableSlotIds.push(slot.id);
      return {
        slotId: slot.id,
        slotBadge: slot.badge,
        expectedItemId: slot.id,
        expectedName: slot.name,
        expectedRoleTag: slot.roleTag,
        placedItemId: placedItem.id,
        placedName: placedItem.name,
        placedRoleTag: placedItem.roleTag,
        outcome: 'unreachable',
        message: `No signal reached ${placedItem.name}. Check for unplugged wires or a part turned off earlier.`,
      };
    }

    healthyCount += 1;
    return {
      slotId: slot.id,
      slotBadge: slot.badge,
      expectedItemId: slot.id,
      expectedName: slot.name,
      expectedRoleTag: slot.roleTag,
      placedItemId: placedItem.id,
      placedName: placedItem.name,
      placedRoleTag: placedItem.roleTag,
      outcome: 'pass',
      message: `${placedItem.name} (${placedItem.roleTag}) is connected and working properly.`,
    };
  });

  const misplacedSlotIds = Array.from(misplacedSet);

  if (
    misplacedSlotIds.length === 0 &&
    disconnectedSlotIds.length === 0 &&
    unreachableSlotIds.length === 0
  ) {
    return {
      status: 'healthy',
      headline: `System Working (${healthyCount}/${totalSlots} parts ready)`,
      explanation: `Every part is in the right place and wired up properly. Signals flow smoothly across ${board.shortLabel}.`,
      steps,
      activePathEdgeIds,
      blockedEdgeIds,
      misplacedSlotIds,
      disconnectedSlotIds,
      unreachableSlotIds,
      healthyCount,
      totalSlots,
    };
  }

  if (misplacedSlotIds.length > 0) {
    const firstMisplaced = steps.find((s) => s.outcome === 'misplaced')!;
    return {
      status: 'misrouted',
      headline: `Parts Swapped (${misplacedSlotIds.length} in the wrong place)`,
      explanation: `${firstMisplaced.message} Swap the parts back into their matching spaces and test again.`,
      steps,
      activePathEdgeIds,
      blockedEdgeIds,
      misplacedSlotIds,
      disconnectedSlotIds,
      unreachableSlotIds,
      healthyCount,
      totalSlots,
    };
  }

  const firstIssue =
    steps.find((s) => s.outcome === 'disconnected') ??
    steps.find((s) => s.outcome === 'unreachable')!;

  return {
    status: 'broken',
    headline:
      disconnectedSlotIds.length > 0
        ? `System Stopped — ${disconnectedSlotIds.length} Part${disconnectedSlotIds.length === 1 ? '' : 's'} Unplugged`
        : `Missing Wire — ${unreachableSlotIds.length} Part${unreachableSlotIds.length === 1 ? '' : 's'} Have No Signal`,
    explanation: firstIssue.message,
    steps,
    activePathEdgeIds,
    blockedEdgeIds,
    misplacedSlotIds,
    disconnectedSlotIds,
    unreachableSlotIds,
    healthyCount,
    totalSlots,
  };
}
