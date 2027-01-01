import type { Lesson, Unit, YearGroup } from '../types/afl';

export type ComputingToolGroup = 'systems' | 'data' | 'media' | 'coding-3d';

export type ComputingToolId =
  | 'network-explorer'
  | 'stop-motion'
  | 'audacity-audio'
  | 'search-systems'
  | 'video-editor'
  | 'google-sites'
  | 'j2data-branch'
  | 'canva-slides'
  | 'turtle-logo'
  | 'data-logger'
  | 'photopea-paintnet'
  | 'crumble-selection'
  | 'j2data-database'
  | 'google-drawings'
  | 'sheets-excel'
  | 'tinkercad-3d'
  | 'makecode-microbit'
  | 'scratch-3';

export type ToolAccountPolicy = 'no-login' | 'school-managed' | 'age-13-teacher-led';
export type ToolAdStatus = 'ad-free' | 'ad-supported-supervise';

export interface ToolSafetyMeta {
  accountPolicy: ToolAccountPolicy;
  adStatus: ToolAdStatus;
  accountBadgeLabel: string;
  adBadgeLabel: string;
  safetySummary: string;
}

export interface ToolCommandCard {
  label: string;
  shortcutOrSyntax?: string;
  meaning: string;
}

export interface ToolQuickStartStep {
  title: string;
  detail: string;
}

export interface ComputingToolGuide {
  id: ComputingToolId;
  group: ComputingToolGroup;
  name: string;
  shortName: string;
  yearGroups: YearGroup[];
  unitMatchIds: string[];
  accentHex: string;
  badgeClasses: string;
  primaryUrl: string;
  primaryUrlLabel: string;
  secondaryUrl?: string;
  secondaryUrlLabel?: string;
  tagline: string;
  beginnerOverview: string;
  whereToStart: string;
  workspaceCallouts: Array<{ badge: string; area: string; explanation: string }>;
  essentialTools: ToolCommandCard[];
  quickStartSteps: ToolQuickStartStep[];
  commonTraps: Array<{ trap: string; fix: string }>;
  teacherBoardTip: string;
  searchKeywords: string[];
}

export const COMPUTING_TOOL_GROUPS: Array<{
  id: ComputingToolGroup;
  label: string;
  description: string;
}> = [
  {
    id: 'systems',
    label: 'Systems & Networks',
    description: 'School Networks, The Internet, Web Search Engines, DNS & Data Packets',
  },
  {
    id: 'data',
    label: 'Data & Databases',
    description: 'J2Data Branch, J2Data Database, Data Loggers & Spreadsheets',
  },
  {
    id: 'media',
    label: 'Media & Web Design',
    description: 'Stop-Motion, Audacity Podcasts, Clipchamp Video, Google Sites, Canva, Photopea & Drawings',
  },
  {
    id: 'coding-3d',
    label: 'Coding & Physical Computing',
    description: 'Scratch 3.0, Turtle Academy / Logo, Crumble Controller, Tinkercad 3D & MakeCode micro:bit',
  },
];

export const KS2_TOOL_GUIDES: ComputingToolGuide[] = [
  // ===================== 1. J2DATA BRANCH (YEAR 3 UNIT 4) =====================
  {
    id: 'j2data-branch',
    group: 'data',
    name: 'J2Data Branch (Branching Databases)',
    shortName: 'J2Data Branch',
    yearGroups: ['Year 3'],
    unitMatchIds: ['y3-u4-branching'],
    accentHex: '#F59E0B',
    badgeClasses: 'border-strand-data/35 bg-strand-data-tint text-strand-data-deep',
    primaryUrl: 'https://www.j2e.com/jit5#branch',
    primaryUrlLabel: 'Open J2Data Branch',
    tagline: 'Sort animals, minibeasts, or objects using Yes/No questions in a binary tree',
    beginnerOverview:
      'A branching database sorts a group of objects by asking clear Yes/No questions one at a time. Each question splits the group into a “Yes” branch and a “No” branch until every single object stands alone at the bottom!',
    whereToStart:
      'Open J2Data Branch, pick a picture theme (like Minibeasts or Dinosaurs) from the left panel, drag 6–8 objects onto the workspace, then click “Sort” to type your first Yes/No question.',
    workspaceCallouts: [
      {
        badge: '1',
        area: 'Object Picture Bank (Left)',
        explanation: 'Pick ready-made pictures or search safe icons to add items to your set.',
      },
      {
        badge: '2',
        area: 'Question Box (Top Centre)',
        explanation: 'Type a clear Yes/No question based on an observable attribute (e.g. “Does it have wings?”).',
      },
      {
        badge: '3',
        area: 'Yes (Green Tick) & No (Red Cross) Buckets',
        explanation: 'Drag each object into the Yes or No box to split the group evenly.',
      },
      {
        badge: '4',
        area: 'Play Mode Button (Top)',
        explanation: 'Test your finished tree! Answer your own Yes/No questions to see if the computer guesses the right object.',
      },
    ],
    essentialTools: [
      {
        label: 'Attribute vs Value',
        shortcutOrSyntax: 'e.g. Legs → 6 legs',
        meaning: 'An attribute is the property you look at (wings, legs, colour); the value is the answer (yes, 6, green).',
      },
      {
        label: 'Balanced Split Rule',
        shortcutOrSyntax: 'Aim for half Yes / half No',
        meaning: 'Good first questions split 8 objects into 4 and 4 — not 7 and 1 — so your tree stays short and fast!',
      },
      {
        label: 'Objective Yes/No Question',
        shortcutOrSyntax: 'Starts with “Does it…” or “Is it…”',
        meaning: 'Avoid opinions like “Is it cute?” — everyone must agree on the exact same Yes or No answer.',
      },
      {
        label: 'Play Mode Testing',
        shortcutOrSyntax: 'Test every item once',
        meaning: 'Swap seats with a partner and test every object in Play Mode to spot mis-sorted branches.',
      },
    ],
    quickStartSteps: [
      { title: 'Choose 6–8 objects', detail: 'Select items that share some features and differ in others.' },
      { title: 'Ask your best split question', detail: 'Type a factual Yes/No question like “Does it have more than 4 legs?”' },
      { title: 'Sort every card cleanly', detail: 'Move each picture into the Yes or No tray, then repeat for smaller groups.' },
      { title: 'Test in Play Mode', detail: 'Think of one object, answer each question, and verify the tree finds it!' },
    ],
    commonTraps: [
      {
        trap: 'Writing an open question like “What colour is it?”',
        fix: 'Rewrite it as a Yes/No question: “Is it mostly green?”',
      },
      {
        trap: 'Asking a question that only separates 1 object right away',
        fix: 'Look for a bigger feature (like wings, shell, or stripes) that splits the group roughly in half first.',
      },
    ],
    teacherBoardTip:
      'Model sorting 6 physical animal cards into two hoops on the floor first, then click Play Mode on the board and deliberately mis-sort 1 card so Year 3 pupils practise debugging a branching tree.',
    searchKeywords: ['j2data', 'branch', 'branching database', 'yes no', 'binary tree', 'attribute', 'value', 'sort', 'play mode', 'year 3'],
  },

  // ===================== 2. CANVA / GOOGLE SLIDES (YEAR 3 UNIT 5) =====================
  {
    id: 'canva-slides',
    group: 'media',
    name: 'Canva & Google Slides (Desktop Publishing)',
    shortName: 'Canva / Slides',
    yearGroups: ['Year 3'],
    unitMatchIds: ['y3-u5-dtp'],
    accentHex: '#E04E32',
    badgeClasses: 'border-strand-media/35 bg-strand-media-tint text-strand-media-deep',
    primaryUrl: 'https://www.canva.com/',
    primaryUrlLabel: 'Open Canva',
    secondaryUrl: 'https://docs.google.com/presentation/',
    secondaryUrlLabel: 'Open Google Slides',
    tagline: 'Combine bold titles, readable fonts, templates, and crisp images into posters & magazine covers',
    beginnerOverview:
      'Desktop Publishing (DTP) means arranging text and pictures on a page so readers understand your message at a glance. Choose the right page orientation, make your main title stand out, and leave breathing room around images.',
    whereToStart:
      'In Canva click “Create a design → Poster or Magazine Cover (Portrait)”. In Google Slides go to File → Page setup → Custom → 21 × 29.7 cm for an A4 portrait page!',
    workspaceCallouts: [
      {
        badge: '1',
        area: 'Design / Templates Panel (Left)',
        explanation: 'Pick a ready-made page layout with structured placeholders for your title, picture, and body text.',
      },
      {
        badge: '2',
        area: 'Text Tool & Font Bar (Top)',
        explanation: 'Change font style, size, Bold/Italic, colour contrast, and alignment (left, centre, right).',
      },
      {
        badge: '3',
        area: 'Elements & Images Panel',
        explanation: 'Insert safe, topic-matching photos or graphics — always resize from a corner handle!',
      },
      {
        badge: '4',
        area: 'Page Orientation & Undo',
        explanation: 'Portrait (tall) suits magazines & posters; Landscape (wide) suits banners & certificates. Press Ctrl + Z to undo anytime.',
      },
    ],
    essentialTools: [
      {
        label: 'Portrait vs Landscape',
        shortcutOrSyntax: 'File → Page setup',
        meaning: 'Portrait is taller than it is wide (magazines/posters); Landscape is wider than it is tall (slides/certificates).',
      },
      {
        label: 'Masthead / Main Title',
        shortcutOrSyntax: 'Largest, boldest text',
        meaning: 'Your headline should be the biggest text on the page so readers know the topic in 2 seconds.',
      },
      {
        label: 'Corner-Handle Resizing',
        shortcutOrSyntax: 'Drag CORNER circles only',
        meaning: 'Dragging side handles squishes or stretches pictures! Always drag a corner handle to keep shapes natural.',
      },
      {
        label: 'Undo & Text Formatting',
        shortcutOrSyntax: 'Ctrl + Z  /  Ctrl + B  /  Ctrl + I',
        meaning: 'Quickly undo mistakes, bold key headings, and pick high-contrast text colours (dark text on light background).',
      },
    ],
    quickStartSteps: [
      { title: 'Pick Orientation & Template', detail: 'Choose Portrait for a magazine/poster and identify each placeholder box.' },
      { title: 'Style the Main Title', detail: 'Pick a font that fits your mood and make the title large and easy to read.' },
      { title: 'Add Relevant Images', detail: 'Place pictures neatly beside (not covering!) your text and resize from corners.' },
      { title: 'Apply the “Less is More” Check', detail: 'Stand back: remove extra clutter so the layout looks clean and balanced.' },
    ],
    commonTraps: [
      {
        trap: 'Light yellow text on a white background (hard to read!)',
        fix: 'Choose dark text on a pale background, or place a solid dark shape behind light text.',
      },
      {
        trap: 'Squished or stretched photos',
        fix: 'Press Ctrl + Z to undo, then resize using ONLY the corner circle handles.',
      },
    ],
    teacherBoardTip:
      'Display one cluttered poster (6 clashing fonts, tiny unreadable text) alongside one clean 2-font magazine cover — Year 3 pupils immediately spot why “Less is More” works!',
    searchKeywords: ['canva', 'google slides', 'desktop publishing', 'dtp', 'template', 'placeholder', 'portrait', 'landscape', 'font', 'masthead', 'magazine', 'poster', 'year 3'],
  },

  // ===================== 3. TURTLE ACADEMY / FMSLOGO (YEAR 4 UNIT 3) =====================
  {
    id: 'turtle-logo',
    group: 'coding-3d',
    name: 'Turtle Academy & FMSLogo (Text Coding)',
    shortName: 'Turtle / Logo',
    yearGroups: ['Year 4'],
    unitMatchIds: ['y4-u3-logo'],
    accentHex: '#0F8B6D',
    badgeClasses: 'border-strand-programming/35 bg-strand-programming-tint text-strand-programming-deep',
    primaryUrl: 'https://turtleacademy.com/playground',
    primaryUrlLabel: 'Open Turtle Academy Playground',
    tagline: 'Control a screen turtle with crisp text commands and REPEAT loops to draw geometric patterns',
    beginnerOverview:
      'In Logo, you type exact short commands (followed by a space and a number) to steer an on-screen turtle that drags a virtual pen. Wrap repeated commands inside REPEAT [ ] to draw polygons and geometric patterns in a single line!',
    whereToStart:
      'Open Turtle Academy Playground, click the bottom white command bar, type FD 100 and press Enter! Then try CS to clear the screen and REPEAT 4 [FD 100 RT 90] for an instant square.',
    workspaceCallouts: [
      {
        badge: '1',
        area: 'Drawing Canvas & Screen Turtle',
        explanation: 'The triangle turtle starts in the centre facing straight up (0°) with its pen down.',
      },
      {
        badge: '2',
        area: 'Command Input Line (Bottom)',
        explanation: 'Type exact commands with a SPACE before every number (e.g. FD 80), then press Enter or click Run.',
      },
      {
        badge: '3',
        area: 'Command History Box',
        explanation: 'Scroll back through commands you ran earlier so you can spot syntax typos and debug cleanly.',
      },
      {
        badge: '4',
        area: 'Rule of 360° Polygon Formula',
        explanation: 'Sides × Turn Angle always equals 360°! (Triangle: 3×120°, Square: 4×90°, Pentagon: 5×72°, Hexagon: 6×60°, Octagon: 8×45°).',
      },
    ],
    essentialTools: [
      {
        label: 'FD / BK (Forward & Back)',
        shortcutOrSyntax: 'FD 100   /   BK 50',
        meaning: 'Moves the turtle forward or backward by that exact number of steps (pixels).',
      },
      {
        label: 'RT / LT (Right & Left Turn)',
        shortcutOrSyntax: 'RT 90   /   LT 120',
        meaning: 'Turns the turtle clockwise (RT) or anticlockwise (LT) by an exact number of degrees.',
      },
      {
        label: 'PU / PD (Pen Up & Pen Down)',
        shortcutOrSyntax: 'PU   FD 50   PD',
        meaning: 'Lifts the pen (PU) so the turtle moves without drawing a line, then puts it back down (PD) to draw again.',
      },
      {
        label: 'CS (Clear Screen)',
        shortcutOrSyntax: 'CS',
        meaning: 'Erases all lines and teleports the turtle straight back to the centre starting spot.',
      },
      {
        label: 'REPEAT Loop',
        shortcutOrSyntax: 'REPEAT 4 [FD 100 RT 90]',
        meaning: 'Runs everything inside the square brackets [ ] the chosen number of times without retyping!',
      },
    ],
    quickStartSteps: [
      { title: 'Test single commands', detail: 'Type FD 100 then RT 90 to watch how the turtle steps and rotates.' },
      { title: 'Clear & draw a square loop', detail: 'Type CS then REPEAT 4 [FD 100 RT 90] — notice the square brackets!' },
      { title: 'Calculate a new polygon', detail: 'Divide 360 by the number of sides (e.g. 360 ÷ 6 = 60 → REPEAT 6 [FD 80 RT 60]).' },
      { title: 'Use PU / PD for multiple shapes', detail: 'Lift the pen (PU), move across the screen, drop the pen (PD), and draw a pattern!' },
    ],
    commonTraps: [
      {
        trap: 'Typing FD100 with no space (error message!)',
        fix: 'Logo always needs a space between the command and the number: FD 100.',
      },
      {
        trap: 'Using round brackets ( ) instead of square brackets [ ] in REPEAT',
        fix: 'Look near the Enter key on your keyboard for square brackets: REPEAT 4 [FD 100 RT 90].',
      },
    ],
    teacherBoardTip:
      'Have one pupil act as the “human turtle” at the front of the room following FD 2 / RT 90 instructions before opening Turtle Academy — it makes the 360° exterior turn angle click for triangles (120°, not 60°!).',
    searchKeywords: ['turtle academy', 'logo', 'fmslogo', 'fd', 'rt', 'lt', 'bk', 'pu', 'pd', 'cs', 'repeat', 'square brackets', 'polygon', '360', 'year 4'],
  },

  // ===================== 4. DATA LOGGING & SENSORS (YEAR 4 UNIT 4) =====================
  {
    id: 'data-logger',
    group: 'data',
    name: 'Data Logger & Arduino Science Journal',
    shortName: 'Data Logger',
    yearGroups: ['Year 4'],
    unitMatchIds: ['y4-u4-datalogging'],
    accentHex: '#F59E0B',
    badgeClasses: 'border-strand-data/35 bg-strand-data-tint text-strand-data-deep',
    primaryUrl: 'https://science-journal.arduino.cc/',
    primaryUrlLabel: 'Explore Arduino Science Journal',
    tagline: 'Collect automatic light, sound, and temperature sensor readings into tables and live line graphs',
    beginnerOverview:
      'Just like humans use eyes and ears, computers use electronic sensors to measure light (lux), sound (decibels), and temperature (°C) automatically over time. A data logger records measurements at a set interval so you can spot patterns on a graph!',
    whereToStart:
      'Start with a clear scientific question (e.g. “Which corner of the school is quietest?”), pick your sensor card (Sound, Light, or Temperature), and tap Snapshot for one reading or Record for continuous logging.',
    workspaceCallouts: [
      {
        badge: '1',
        area: 'Sensor Picker (Light / Sound / Temp)',
        explanation: 'Choose which built-in or plugged-in sensor to monitor — Light (lux), Sound (dB), or Temperature (°C).',
      },
      {
        badge: '2',
        area: 'Live Meter & Snapshot Button',
        explanation: 'Watch live numbers change in real time, or tap Snapshot to capture a single reading into your table.',
      },
      {
        badge: '3',
        area: 'Red Record Button (Continuous Logging)',
        explanation: 'Logs automatic readings at regular intervals (e.g. every second) while you run an experiment.',
      },
      {
        badge: '4',
        area: 'Live Line Graph View',
        explanation: 'Read peaks (highest spikes), troughs (lowest dips), and flat steady lines to answer your question with evidence.',
      },
    ],
    essentialTools: [
      {
        label: 'Sensor (Input Device)',
        shortcutOrSyntax: 'Light (lux) · Sound (dB) · Temp (°C)',
        meaning: 'Measures a physical change in the environment and sends numbers straight to the computer.',
      },
      {
        label: 'Logging Interval',
        shortcutOrSyntax: 'e.g. 1 reading per second / minute',
        meaning: 'How often the data logger takes a measurement — fast intervals for short tests, slower for all-day tests.',
      },
      {
        label: 'Data vs Information',
        shortcutOrSyntax: 'Raw numbers → Clear answer',
        meaning: '“68, 72, 91 dB” is raw data; “The canteen was loudest at 12:15 pm” is useful information!',
      },
      {
        label: 'Spotting Anomalies',
        shortcutOrSyntax: 'Sudden unexpected spike',
        meaning: 'Notice unusual jumps on a graph (like a school bell ringing or a shadow passing over a light sensor).',
      },
    ],
    quickStartSteps: [
      { title: 'Write a testable question', detail: 'Example: “Does a jacket keep warm water hotter for longer?”' },
      { title: 'Pick sensor & interval', detail: 'Choose Temperature, Light, or Sound and set how often it logs.' },
      { title: 'Record & tabulate cleanly', detail: 'Let the logger record without bumping it, keeping units consistent.' },
      { title: 'Read the graph for evidence', detail: 'Identify the highest point, lowest point, and overall trend.' },
    ],
    commonTraps: [
      {
        trap: 'Covering the light sensor with your thumb while logging',
        fix: 'Place the device flat on the table and step back slightly so shadows do not distort the graph.',
      },
      {
        trap: 'Forgetting to include units in data tables',
        fix: 'Always write the unit in the column header: Light (lux), Sound (dB), or Temp (°C).',
      },
    ],
    teacherBoardTip:
      'Run a 20-second live Sound graph on the board: 5 seconds of total silence → 5 seconds of whispering → 5 seconds of clapping → 5 seconds of silence. Pupils instantly read the graph’s shape!',
    searchKeywords: ['data logger', 'data logging', 'arduino science journal', 'sensor', 'light', 'sound', 'temperature', 'lux', 'decibels', 'interval', 'graph', 'year 4'],
  },

  // ===================== 5. PHOTOPEA / PAINT.NET (YEAR 4 UNIT 5) =====================
  {
    id: 'photopea-paintnet',
    group: 'media',
    name: 'Photopea & Paint.NET (Photo Editing)',
    shortName: 'Photopea / Paint.NET',
    yearGroups: ['Year 4'],
    unitMatchIds: ['y4-u5-photo'],
    accentHex: '#E04E32',
    badgeClasses: 'border-strand-media/35 bg-strand-media-tint text-strand-media-deep',
    primaryUrl: 'https://www.photopea.com/',
    primaryUrlLabel: 'Open Photopea (Free in Browser)',
    tagline: 'Crop, rotate, recolour, clone, retouch, and combine photos cleanly — and think critically about edits',
    beginnerOverview:
      'Digital photos can be transformed in seconds! Photopea (runs free in any browser) and Paint.NET (Windows) let you crop framing, shift colours and mood, clone or retouch areas, and combine elements from two photos using selection tools.',
    whereToStart:
      'Open photopea.com, click “Open From Computer” (or drag a photo onto the canvas), and look down the left vertical toolbar for Crop (C), Magic Wand (W), Lasso (L), and Clone Stamp (S).',
    workspaceCallouts: [
      {
        badge: '1',
        area: 'Left Editing Toolbar',
        explanation: 'Key tools: Move (V), Lasso (L), Magic Wand (W), Crop (C), and Clone Stamp (S). Hover any icon to see its name.',
      },
      {
        badge: '2',
        area: 'Top Menu → Image → Adjustments',
        explanation: 'Change Brightness/Contrast, Hue/Saturation, Black & White, or Filters to alter the photo’s mood.',
      },
      {
        badge: '3',
        area: 'Layers Panel (Bottom Right)',
        explanation: 'When you paste a cut-out onto a new background, it lands on its own Layer so you can move it freely!',
      },
      {
        badge: '4',
        area: 'File → Export As → PNG / JPG',
        explanation: 'Always export your finished edited photo as a PNG or JPG so it opens everywhere.',
      },
    ],
    essentialTools: [
      {
        label: 'Crop Tool (Composition)',
        shortcutOrSyntax: 'Key: C  →  Drag box  →  Enter',
        meaning: 'Cuts away unwanted outer edges to focus attention on the subject (unlike resizing, which shrinks everything).',
      },
      {
        label: 'Recolour & Mood Adjustments',
        shortcutOrSyntax: 'Image → Adjustments → Hue/Saturation',
        meaning: 'Warm tones feel cosy/sunny; cool blue or black-and-white tones feel dramatic or historic.',
      },
      {
        label: 'Clone Stamp (Retouching)',
        shortcutOrSyntax: 'Key: S  ·  Alt + Click to copy source',
        meaning: 'Hold Alt and click a clean area (like blue sky) to sample it, then gently brush over an unwanted spot!',
      },
      {
        label: 'Magic Wand & Lasso Select',
        shortcutOrSyntax: 'Key: W (Wand)  /  L (Lasso)  ·  Ctrl + D deselects',
        meaning: 'Magic Wand grabs a solid-colour background in one click; Lasso traces around custom shapes to cut & combine.',
      },
    ],
    quickStartSteps: [
      { title: 'Crop & Straighten First', detail: 'Select Crop (C), frame your subject cleanly, and press Enter.' },
      { title: 'Adjust Colour & Mood', detail: 'Open Image → Adjustments → Hue/Saturation or Brightness/Contrast.' },
      { title: 'Practise Clone Retouching', detail: 'Pick Clone Stamp (S), hold Alt + click source area, then dab carefully.' },
      { title: 'Combine Two Photos', detail: 'Use Magic Wand (W) or Lasso (L) to copy a subject (Ctrl+C) and paste (Ctrl+V) onto a new scene!' },
    ],
    commonTraps: [
      {
        trap: '“Nothing works when I click!” (A tiny hidden selection is still active)',
        fix: 'Press Ctrl + D (Deselect) to clear the marching-ants selection box!',
      },
      {
        trap: 'Clone Stamp says “Define a source point first”',
        fix: 'Hold the Alt key (Ctrl in Paint.NET) and click once on the area you want to copy BEFORE painting.',
      },
    ],
    teacherBoardTip:
      'Always connect photo editing to digital citizenship: ask pupils “Could a viewer mistake this edited photo for a real news picture? When is photo editing creative vs misleading?”',
    searchKeywords: ['photopea', 'paint.net', 'photo editing', 'crop', 'rotate', 'recolour', 'hue', 'saturation', 'clone stamp', 'retouch', 'magic wand', 'lasso', 'layers', 'year 4'],
  },

  // ===================== 6. CRUMBLE / PHYSICAL COMPUTING (YEAR 5 UNIT 3) =====================
  {
    id: 'crumble-selection',
    group: 'coding-3d',
    name: 'Crumble Microcontroller & Physical Selection',
    shortName: 'Crumble / Circuits',
    yearGroups: ['Year 5'],
    unitMatchIds: ['y5-u3-physical'],
    accentHex: '#0F8B6D',
    badgeClasses: 'border-strand-programming/35 bg-strand-programming-tint text-strand-programming-deep',
    primaryUrl: 'https://makecode.microbit.org/',
    primaryUrlLabel: 'Open MakeCode Simulator (Home Practice)',
    secondaryUrl: 'https://redfernelectronics.co.uk/crumble/',
    secondaryUrlLabel: 'Redfern Crumble Software (Lab Reference)',
    tagline: 'Wire Sparkle LEDs, motors, and push switches — then program IF…THEN selection loops',
    beginnerOverview:
      'Physical computing brings your code off the screen into real lights and spinning motors! A Crumble microcontroller reads an input (like a push switch being pressed) and uses an “if…then” selection block inside a “do forever” loop to control outputs (Sparkle LEDs and motors).',
    whereToStart:
      'In class, clip the battery pack (+ to +, − to −), clip a Sparkle LED to D, and test a flashing loop first. From home without a Crumble kit, practise the exact same “forever → if button pressed then light LED” blocks in MakeCode’s free browser simulator!',
    workspaceCallouts: [
      {
        badge: '1',
        area: 'Power Supply (+ and − Pads)',
        explanation: 'Connect red crocodile clip to + and black clip to −. Always switch the battery pack OFF while wiring!',
      },
      {
        badge: '2',
        area: 'Sparkle Output (D Pad)',
        explanation: 'A colour-changing RGB LED wired from Crumble’s +, −, and D pads to light up in any colour.',
      },
      {
        badge: '3',
        area: 'Motor 1 / Motor 2 Pads',
        explanation: 'Spins a fairground ride or fan forward or reverse at a chosen percentage speed (e.g. 75%).',
      },
      {
        badge: '4',
        area: 'Push Switch Input (Pad A/B/C)',
        explanation: 'Creates a True/False condition: when pressed, pad A reads HI (True); when released, it reads LO (False).',
      },
    ],
    essentialTools: [
      {
        label: 'Input vs Output',
        shortcutOrSyntax: 'Switch (Input) → Sparkle / Motor (Output)',
        meaning: 'Inputs send signals INTO the controller; outputs perform physical actions OUT in the real world.',
      },
      {
        label: 'Count-Controlled vs Infinite Loop',
        shortcutOrSyntax: 'do 5 times  vs  do forever',
        meaning: 'Use “do 5 times” to flash a light 5 times; use “do forever” to keep watching a switch nonstop!',
      },
      {
        label: 'Condition & Selection',
        shortcutOrSyntax: 'do forever [ if A is HI then ... ]',
        meaning: 'Checks whether the switch is pressed right now. Always put “if” INSIDE “do forever” so it checks continuously!',
      },
      {
        label: 'Safe Circuit Debugging',
        shortcutOrSyntax: 'Check +, −, arrows on Sparkle, USB',
        meaning: 'If a Sparkle will not light: check battery switch ON, check +/− clips are not touching, and verify arrows point away from Crumble.',
      },
    ],
    quickStartSteps: [
      { title: 'Wire safely with power OFF', detail: 'Match + to +, − to −, and data pad D to the Sparkle arrow-in pad.' },
      { title: 'Flash a Sparkle LED', detail: 'Run: set sparkle 0 to green → wait 1 sec → turn sparkle 0 off.' },
      { title: 'Add a Motor & Count Loop', detail: 'Spin Motor 1 at 60% for 2 seconds, then stop cleanly.' },
      { title: 'Control with a Switch (Selection)', detail: 'Wrap “if A is HI then…” inside “do forever” so pressing the switch triggers your fairground ride!' },
    ],
    commonTraps: [
      {
        trap: '“My if block only worked once at the very start and then ignored the switch!”',
        fix: 'Wrap the “if A is HI then” block INSIDE a “do forever” loop so the microcontroller checks the switch hundreds of times every second!',
      },
      {
        trap: 'Crocodile clips accidentally touching each other (short circuit)',
        fix: 'Turn off the battery pack straight away, separate the metal jaws neatly, and re-clip firmly onto each pad.',
      },
    ],
    teacherBoardTip:
      'Draw the “Input → Process (Condition) → Output” arrow diagram on the board and have pupils trace it with their finger on their Crumble wiring before clicking Play.',
    searchKeywords: ['crumble', 'microcontroller', 'sparkle', 'led', 'motor', 'switch', 'physical computing', 'selection', 'if then', 'crocodile clips', 'hi', 'lo', 'year 5'],
  },

  // ===================== 7. J2DATA DATABASE (YEAR 5 UNIT 4) =====================
  {
    id: 'j2data-database',
    group: 'data',
    name: 'J2Data Database (Flat-File Databases)',
    shortName: 'J2Data Database',
    yearGroups: ['Year 5'],
    unitMatchIds: ['y5-u4-flatfile'],
    accentHex: '#F59E0B',
    badgeClasses: 'border-strand-data/35 bg-strand-data-tint text-strand-data-deep',
    primaryUrl: 'https://www.j2e.com/j2data',
    primaryUrlLabel: 'Open J2Data Database',
    tagline: 'Organise records and fields, run multi-criteria AND/OR searches, sort fast, and build charts',
    beginnerOverview:
      'A flat-file database stores lots of structured information inside a single neat table — like a digital filing cabinet! Each row is one Record (all facts about one animal, country, or flight) and each column is one Field (one specific type of fact).',
    whereToStart:
      'Open J2Data → Database, load a sample dataset (like Countries, Minibeasts, or Titanic), and toggle between Form View (one card at a time), Table View (full grid), Search, and Chart!',
    workspaceCallouts: [
      {
        badge: '1',
        area: 'Form View vs Table View Tabs',
        explanation: 'Form View displays one Record card cleanly; Table View lets you scan every row and sort columns quickly.',
      },
      {
        badge: '2',
        area: 'Rows = Records · Columns = Fields',
        explanation: 'One complete horizontal row is a Record (e.g. Blue Whale); each vertical column header is a Field (e.g. Habitat, Diet, Length).',
      },
      {
        badge: '3',
        area: 'Search & Filter Bar (AND / OR)',
        explanation: 'Combine two rules like “Continent = Asia AND Population < 5,000,000” to narrow 100+ records in 1 second!',
      },
      {
        badge: '4',
        area: 'Chart Tab (Visual Compare)',
        explanation: 'Turn any numeric or grouped field into an instant Bar Chart or Pie Chart to spot the highest or lowest value.',
      },
    ],
    essentialTools: [
      {
        label: 'Record (Row)',
        shortcutOrSyntax: '1 horizontal row = 1 item',
        meaning: 'Stores all pieces of data about one single person, animal, planet, or product.',
      },
      {
        label: 'Field (Column)',
        shortcutOrSyntax: '1 vertical column = 1 category',
        meaning: 'Holds one consistent type of data (text, number, or yes/no) across every record.',
      },
      {
        label: 'Sort (Ascending / Descending)',
        shortcutOrSyntax: 'A→Z / Smallest→Largest',
        meaning: 'Reorders the entire table instantly to find the fastest, tallest, cheapest, or alphabetical order.',
      },
      {
        label: 'AND vs OR Filters',
        shortcutOrSyntax: 'AND = narrows results · OR = widens',
        meaning: 'AND means BOTH rules must be true; OR means EITHER rule can be true.',
      },
    ],
    quickStartSteps: [
      { title: 'Explore Form & Table Views', detail: 'Count how many Records (rows) and Fields (columns) are in the dataset.' },
      { title: 'Sort a Column', detail: 'Click a column header to sort largest-to-smallest and spot the top 3 records.' },
      { title: 'Run a 2-Field AND Search', detail: 'Open Search, add two conditions (e.g. Wings = Yes AND Legs = 6), and check matches.' },
      { title: 'Generate a Chart', detail: 'Click Chart, choose X and Y fields, and answer a real-world question using the graph.' },
    ],
    commonTraps: [
      {
        trap: 'Mixing up Record and Field!',
        fix: 'Memory trick: “Row = Record” (both start with R!), so Columns must be Fields.',
      },
      {
        trap: 'Zero results returned after a search',
        fix: 'Check spelling, make sure you did not accidentally set an impossible rule (like “Continent = Asia AND Continent = Europe”), and click Clear Filter.',
      },
    ],
    teacherBoardTip:
      'Race the class! Ask 1 pupil to search 30 paper index cards for “Carnivore + Africa” while you run the exact same AND filter in J2Data on the board — instant “aha!” moment for why computers use databases.',
    searchKeywords: ['j2data', 'database', 'flat-file', 'record', 'field', 'row', 'column', 'sort', 'search', 'filter', 'and', 'or', 'chart', 'form view', 'table view', 'year 5'],
  },

  // ===================== 8. GOOGLE DRAWINGS (YEAR 5 UNIT 5) =====================
  {
    id: 'google-drawings',
    group: 'media',
    name: 'Google Drawings (Vector Graphics)',
    shortName: 'Google Drawings',
    yearGroups: ['Year 5'],
    unitMatchIds: ['y5-u5-vector'],
    accentHex: '#E04E32',
    badgeClasses: 'border-strand-media/35 bg-strand-media-tint text-strand-media-deep',
    primaryUrl: 'https://docs.google.com/drawings/',
    primaryUrlLabel: 'Open Google Drawings',
    tagline: 'Build crisp, infinitely sharp icons and logos from layered shapes, alignment guides, and groups',
    beginnerOverview:
      'Unlike pixel paint tools, vector graphics are made of clean mathematical shapes (objects) that stay crisp even when zoomed to billboard size! Every shape sits on its own layer so you can edit, copy, reorder, align, and group pieces easily.',
    whereToStart:
      'Open Google Drawings, click the Shapes icon (circle + square) on the top toolbar, draw 2–3 overlapping shapes, and practise colouring their Fill and Border, changing their Layer Order, and Grouping them!',
    workspaceCallouts: [
      {
        badge: '1',
        area: 'Shape & Line Tools (Top Toolbar)',
        explanation: 'Insert rectangles, ovals, triangles, arrows, callouts, and curved polylines as editable objects.',
      },
      {
        badge: '2',
        area: 'Fill Colour & Border Weight',
        explanation: 'Style any selected shape with solid colours, gradients, or “Transparent” borders for sleek modern vector art.',
      },
      {
        badge: '3',
        area: 'Smart Red & Blue Alignment Guides',
        explanation: 'Automatic dotted lines appear as you drag so you can centre shapes and space them evenly without guessing!',
      },
      {
        badge: '4',
        area: 'Arrange Menu (Order, Align, Group)',
        explanation: 'Move layers forward/backward, align selected objects cleanly, and Group finished parts into one unit.',
      },
    ],
    essentialTools: [
      {
        label: 'Duplicate Instantly',
        shortcutOrSyntax: 'Ctrl + D   (or Ctrl + Drag)',
        meaning: 'Clones an identical shape in 1 second — essential for matching wheels, windows, petals, or eyes!',
      },
      {
        label: 'Layer Order (Stacking)',
        shortcutOrSyntax: 'Right-click → Order → Bring to Front / Send to Back',
        meaning: 'Controls which shape sits on top and which hides neatly behind (like putting a sky behind a rocket).',
      },
      {
        label: 'Group & Ungroup',
        shortcutOrSyntax: 'Ctrl + Alt + G  /  Ctrl + Alt + Shift + G',
        meaning: 'Drag a box over multiple shapes and Group them so they move, rotate, and resize together as one object!',
      },
      {
        label: 'Rotate & Perfect Circles',
        shortcutOrSyntax: 'Top dot handle  ·  Hold Shift while drawing',
        meaning: 'Hold Shift while drawing an oval or rectangle to lock a perfect circle or exact square!',
      },
    ],
    quickStartSteps: [
      { title: 'Build with base shapes', detail: 'Break a complex object (like a robot, rocket, or lighthouse) into simple circles and triangles.' },
      { title: 'Duplicate matching parts', detail: 'Style one wheel or fin first, then press Ctrl + D to duplicate it identically.' },
      { title: 'Fix layer order & align', detail: 'Use Right-click → Order and watch the red centre lines snap parts symmetrically.' },
      { title: 'Group the finished object', detail: 'Drag around all parts and press Ctrl + Alt + G so nothing falls apart when moved!' },
    ],
    commonTraps: [
      {
        trap: '“My shape disappeared behind another shape!”',
        fix: 'Click the big shape on top → Right-click → Order → Send to Back to reveal what is underneath.',
      },
      {
        trap: 'Moving a finished character leaves its eyes behind',
        fix: 'Press Ctrl + Z, drag a selection rectangle around EVERY part, then Right-click → Group.',
      },
    ],
    teacherBoardTip:
      'Zoom in to 400% on a vector circle next to a pixel screenshot on the board — Year 5 pupils immediately see why real logos use smooth vector shapes instead of jagged pixels.',
    searchKeywords: ['google drawings', 'vector', 'vector graphics', 'shapes', 'layers', 'order', 'bring to front', 'send to back', 'duplicate', 'ctrl d', 'group', 'ungroup', 'align', 'shift', 'year 5'],
  },

  // ===================== 9. GOOGLE SHEETS / EXCEL (YEAR 6 UNIT 4) =====================
  {
    id: 'sheets-excel',
    group: 'data',
    name: 'Google Sheets & Microsoft Excel (Spreadsheets)',
    shortName: 'Sheets / Excel',
    yearGroups: ['Year 6'],
    unitMatchIds: ['y6-u4-spreadsheets'],
    accentHex: '#F59E0B',
    badgeClasses: 'border-strand-data/35 bg-strand-data-tint text-strand-data-deep',
    primaryUrl: 'https://docs.google.com/spreadsheets/',
    primaryUrlLabel: 'Open Google Sheets',
    tagline: 'Master cell references, dynamic = formulas, SUM & AVERAGE functions, the Fill Handle, and live charts',
    beginnerOverview:
      'A spreadsheet is a smart calculator grid made of Columns (letters A, B, C…) and Rows (numbers 1, 2, 3…). When you write formulas using Cell References like =B2*C2 instead of fixed numbers, every total recalculates automatically whenever you update a price or quantity!',
    whereToStart:
      'Open Google Sheets (or Excel), click cell A1 to add bold headings (Item, Price, Quantity, Total), format prices as Currency, type =B2*C2 in D2, and drag the tiny blue Fill Handle square down!',
    workspaceCallouts: [
      {
        badge: '1',
        area: 'Cell Reference Box (e.g. D2)',
        explanation: 'Every cell has a Battleship address: Column letter first, Row number second (e.g. B4, not 4B).',
      },
      {
        badge: '2',
        area: 'Formula Bar (fx)',
        explanation: 'Shows the real formula behind an answer (e.g. =B2*C2) even though the cell displays the calculated total.',
      },
      {
        badge: '3',
        area: 'Fill Handle (Bottom-Right Square)',
        explanation: 'Hover the tiny square in the bottom-right corner of a cell until your cursor turns into a +, then drag down to copy the formula!',
      },
      {
        badge: '4',
        area: 'Format Toolbar & Insert → Chart',
        explanation: 'Apply Currency format, bold headers, borders, and turn finished totals into Bar or Pie Charts.',
      },
    ],
    essentialTools: [
      {
        label: 'The Golden Equals Rule',
        shortcutOrSyntax: '=B2*C2   (NEVER forget =)',
        meaning: 'Every formula MUST begin with =. Use + (add), - (subtract), * (multiply), and / (divide).',
      },
      {
        label: 'SUM Function (Range)',
        shortcutOrSyntax: '=SUM(D2:D6)',
        meaning: 'Adds every number in the range from D2 through D6 in one clean function — the colon (:) means “through to”.',
      },
      {
        label: 'AVERAGE Function',
        shortcutOrSyntax: '=AVERAGE(D2:D6)',
        meaning: 'Calculates the mean average of a range of cells automatically.',
      },
      {
        label: 'Fill Handle Replication',
        shortcutOrSyntax: 'Drag tiny bottom-right square ↓',
        meaning: 'Automatically updates =B2*C2 to =B3*C3, =B4*C4, saving minutes on budget tables!',
      },
    ],
    quickStartSteps: [
      { title: 'Structure & format headers', detail: 'Put clear column titles in Row 1, bold them, and format money columns as Currency.' },
      { title: 'Write a cell-reference formula', detail: 'Click D2, type =, click B2, type *, click C2, and press Enter!' },
      { title: 'Duplicate with Fill Handle', detail: 'Drag the small square at the bottom-right of D2 down every row.' },
      { title: 'Grand Total & Chart', detail: 'Type =SUM(D2:D6) at the bottom, highlight Item + Total, and click Insert → Chart.' },
    ],
    commonTraps: [
      {
        trap: 'Typing =15*4 instead of =B2*C2',
        fix: 'Always click the cells instead of typing raw numbers so your budget recalculates dynamically if prices change!',
      },
      {
        trap: 'Using the letter x instead of * for multiply',
        fix: 'Spreadsheets use the asterisk * (Shift + 8) for multiplication and / for division.',
      },
    ],
    teacherBoardTip:
      'Live “Magic Test”: change one item’s quantity from 1 to 10 in front of the class — if their Grand Total and Chart jump instantly, their formulas are truly dynamic!',
    searchKeywords: ['google sheets', 'excel', 'spreadsheet', 'cell reference', 'formula', 'equals', 'sum', 'average', 'fill handle', 'currency', 'budget', 'chart', 'range', 'year 6'],
  },

  // ===================== 10. TINKERCAD 3D (YEAR 6 UNIT 5) =====================
  {
    id: 'tinkercad-3d',
    group: 'media',
    name: 'Tinkercad 3D Modelling',
    shortName: 'Tinkercad 3D',
    yearGroups: ['Year 6'],
    unitMatchIds: ['y6-u5-3dmodelling'],
    accentHex: '#E04E32',
    badgeClasses: 'border-strand-media/35 bg-strand-media-tint text-strand-media-deep',
    primaryUrl: 'https://www.tinkercad.com/',
    primaryUrlLabel: 'Open Tinkercad 3D',
    tagline: 'Design 3D badges, pencil pots, and buildings using Workplane, ViewCube, Lift, Align, Holes & Group',
    beginnerOverview:
      'Tinkercad lets you design real 3D models right in your browser! You drag geometric shapes onto the blue Workplane, spin around them with the ViewCube to check every side, lift shapes to stack them, and group transparent “Hole” shapes with “Solid” shapes to carve hollows.',
    whereToStart:
      'Open Tinkercad → Create → 3D Design. Drag a red Box onto the blue Workplane, spin the top-left ViewCube to inspect it from Top, Front, and Side, then practise resizing, lifting, aligning, and carving a Hole!',
    workspaceCallouts: [
      {
        badge: '1',
        area: 'ViewCube (Top Left)',
        explanation: 'Click “Top”, “Front”, or drag the cube (or right-click drag) to orbit 360° and spot floating gaps!',
      },
      {
        badge: '2',
        area: 'Blue Workplane & Resize Handles',
        explanation: 'The flat 3D floor (in mm). Drag white corner handles to resize width/length, and the top white square for height.',
      },
      {
        badge: '3',
        area: 'Black Lift Cone (Above Shape)',
        explanation: 'Drag the small black cone arrow straight up or down to lift a roof or badge off the floor.',
      },
      {
        badge: '4',
        area: 'Solid / Hole + Align (L) + Group (Ctrl+G)',
        explanation: 'Turn any shape into a striped Hole, Align it centrally (L), then Group (Ctrl+G) to carve out clean hollow spaces!',
      },
    ],
    essentialTools: [
      {
        label: 'ViewCube & Orbit Check',
        shortcutOrSyntax: 'Right-click + Drag  /  ViewCube',
        meaning: 'Always check your model from Front, Side, and Top — a roof that looks lined up from one angle might be floating!',
      },
      {
        label: 'Lift (Black Cone) & Drop (D)',
        shortcutOrSyntax: 'Black cone ↑↓   /   Key: D drops to floor',
        meaning: 'Lifts shapes up into 3D space to stack; press D anytime to drop a floating shape neatly back onto the Workplane.',
      },
      {
        label: 'Align Tool (Precision)',
        shortcutOrSyntax: 'Select 2+ shapes  →  Press L',
        meaning: 'Shows black dot handles to centre shapes perfectly along X, Y, and Z without eyeballing.',
      },
      {
        label: 'Hole + Group (Carving)',
        shortcutOrSyntax: 'Switch shape to Hole  →  Select both  →  Ctrl + G',
        meaning: 'Fuses solids together OR carves a Hole out of a Solid (perfect for hollow pencil cups, doorways, and keyrings!).',
      },
    ],
    quickStartSteps: [
      { title: 'Orbit with the ViewCube', detail: 'Place a Box and practise rotating all 6 angles plus scrolling to zoom.' },
      { title: 'Resize accurately in mm', detail: 'Click a white corner dot and type exact millimetre numbers directly!' },
      { title: 'Align & Lift to Stack', detail: 'Lift a Roof using the black cone, select Roof + Box, and press L to centre.' },
      { title: 'Carve a Hollow with Hole + Group', detail: 'Put a smaller Cylinder (Hole) inside a larger Cylinder (Solid), lift it 3 mm off the bottom, and press Ctrl + G!' },
    ],
    commonTraps: [
      {
        trap: '“My pencil cup has no bottom — the Hole went straight through the floor!”',
        fix: 'Ungroup (Ctrl+Shift+G), lift the inner Hole cylinder up by 3–4 mm using the black cone, then Group (Ctrl+G) again!',
      },
      {
        trap: 'Parts look attached from the front, but are miles apart from the side',
        fix: 'Orbit with the ViewCube after every move and use the Align tool (L) for exact alignment.',
      },
    ],
    teacherBoardTip:
      'Run the “6-Angle Quality Check” on the board before any Year 6 pupil says “I’m finished”: Top, Front, Left, Right, Back, and Underneath to confirm zero floating parts!',
    searchKeywords: ['tinkercad', '3d', '3d modelling', 'workplane', 'viewcube', 'hole', 'solid', 'group', 'ungroup', 'lift', 'black cone', 'align', 'mm', 'desk tidy', 'year 6'],
  },

  // ===================== 11. MAKECODE MICRO:BIT (YEAR 6 UNIT 6) =====================
  {
    id: 'makecode-microbit',
    group: 'coding-3d',
    name: 'Microsoft MakeCode micro:bit (Sensing)',
    shortName: 'MakeCode micro:bit',
    yearGroups: ['Year 6'],
    unitMatchIds: ['y6-u6-sensing'],
    accentHex: '#0F8B6D',
    badgeClasses: 'border-strand-programming/35 bg-strand-programming-tint text-strand-programming-deep',
    primaryUrl: 'https://makecode.microbit.org/',
    primaryUrlLabel: 'Open MakeCode micro:bit',
    tagline: 'Code a live virtual or physical micro:bit using buttons, accelerometer shakes, compass & variables',
    beginnerOverview:
      'MakeCode brings Sequence, Repetition, Selection, and Variables together on a pocket-sized computer! Best of all, the left-hand live Simulator lets you click Buttons A & B, shake the virtual micro:bit, and spin the compass slider right from home — even without physical hardware!',
    whereToStart:
      'Open makecode.microbit.org, click “New Project”, give it a clear name (like StepCounter), drag blocks from the colour-coded middle drawers (Basic, Input, Logic, Variables), and test live on the virtual micro:bit on the left!',
    workspaceCallouts: [
      {
        badge: '1',
        area: 'Interactive micro:bit Simulator (Left)',
        explanation: 'Runs your code instantly! Click Buttons A/B, click “SHAKE”, or drag the compass rotation dial to test sensors.',
      },
      {
        badge: '2',
        area: 'Colour-Coded Block Drawers (Middle)',
        explanation: 'Basic (Blue LEDs), Input (Pink buttons/shake/compass), Logic (Teal if/else), Variables (Red score/steps).',
      },
      {
        badge: '3',
        area: 'Coding Workspace (Right)',
        explanation: 'Starts with “on start” (runs once for setup/resets) and “forever” (loops continuously for sensor checks).',
      },
      {
        badge: '4',
        area: 'Download Button (Bottom Left)',
        explanation: 'Saves a .hex file (or pairs via WebUSB) to flash your finished program onto a real classroom micro:bit.',
      },
    ],
    essentialTools: [
      {
        label: 'on start vs forever',
        shortcutOrSyntax: 'Basic drawer (Blue)',
        meaning: 'Put variable resets (“set steps to 0”) inside “on start”; put continuous sensor checks inside “forever”.',
      },
      {
        label: 'Accelerometer (“on shake”)',
        shortcutOrSyntax: 'Input drawer (Pink) → on shake',
        meaning: 'Detects movement, shakes, and tilts — the heart of a Year 6 Pedometer / Step Counter!',
      },
      {
        label: 'Compass Heading (0°–360°)',
        shortcutOrSyntax: 'Input drawer → compass heading (°)',
        meaning: 'Reads magnetic direction: North (< 45° or > 315°), East (45°–135°), South (135°–225°), West (225°–315°).',
      },
      {
        label: 'Checking vs Changing Variables',
        shortcutOrSyntax: 'if (steps > 10)  vs  change steps by 1',
        meaning: 'Reading a variable inside an “if” check NEVER alters it; only “set” or “change by” modifies the stored number!',
      },
    ],
    quickStartSteps: [
      { title: 'Initialise on start', detail: 'Create a variable called “steps” and snap “set steps to 0” inside “on start”.' },
      { title: 'Add an Input event', detail: 'Drag “on shake” (or “on button A pressed”) and snap “change steps by 1” inside.' },
      { title: 'Display on the 5×5 LEDs', detail: 'Snap “show number (steps)” inside “on shake” or “forever” and test by clicking SHAKE!' },
      { title: 'Add Selection (If / Else If)', detail: 'Use Logic “if … else if …” with “compass heading (°)” or “steps >= 10” to show icons or N/E/S/W.' },
    ],
    commonTraps: [
      {
        trap: 'Putting “set steps to 0” inside the “forever” loop (score stays stuck at 0!)',
        fix: 'Move “set steps to 0” into “on start” so it only resets once when the micro:bit powers on.',
      },
      {
        trap: 'Compass says “N” only when heading = 0° (almost impossible to hit exact 0°!)',
        fix: 'Use a range with “or”: if (heading < 45) OR (heading > 315) then show string “N”.',
      },
    ],
    teacherBoardTip:
      'Project the MakeCode Simulator on the whiteboard and show pupils how clicking the white “SHAKE” button or dragging the compass ring tests every branch of their code before downloading to a physical micro:bit.',
    searchKeywords: ['makecode', 'micro:bit', 'microbit', 'simulator', 'accelerometer', 'on shake', 'compass', 'heading', 'variables', 'step counter', 'pedometer', 'led', 'input', 'logic', 'year 6'],
  },

  // ===================== 12. NETWORK & WEB EXPLORER (YEAR 3 U1 & YEAR 4 U1) =====================
  {
    id: 'network-explorer',
    group: 'systems',
    name: 'School Networks & The Internet Visual Guide',
    shortName: 'Network & Web Explorer',
    yearGroups: ['Year 3', 'Year 4'],
    unitMatchIds: ['y3-u1-connecting', 'y4-u1-internet'],
    accentHex: '#2554D4',
    badgeClasses: 'border-strand-systems/35 bg-strand-systems-tint text-strand-systems-deep',
    primaryUrl: 'https://www.bbc.co.uk/bitesize/topics/zs7s4wx',
    primaryUrlLabel: 'Open BBC Bitesize: Networks & The Internet',
    secondaryUrl: 'https://www.bbc.co.uk/bitesize/articles/z3tbgk7',
    secondaryUrlLabel: 'BBC Bitesize: What is the Internet?',
    tagline: 'See how Inputs, Switches, Wi-Fi Access Points, Servers, Routers & Web Browsers connect together',
    beginnerOverview:
      'Every digital device follows Input → Process → Output. Inside school, a Network Switch links wired PCs, a Wireless Access Point (WAP) links Wi-Fi tablets, and a Server stores everyone’s files safely. Linking millions of networks together via Routers creates the global Internet!',
    whereToStart:
      'Trace a message on the diagram from your tablet or laptop → WAP / Switch → School Server or Router → Web Server. Then explore BBC Bitesize’s interactive KS2 Networks & The Internet guides!',
    workspaceCallouts: [
      {
        badge: '1',
        area: 'Input → Process → Output Devices',
        explanation: 'Keyboards, mics & cameras send data IN; chips Process it; screens, speakers & printers send results OUT.',
      },
      {
        badge: '2',
        area: 'Network Switch & WAP (Inside School)',
        explanation: 'Switches connect wired desktops cleanly; ceiling WAPs broadcast Wi-Fi to tablets and laptops.',
      },
      {
        badge: '3',
        area: 'Router & Firewall (Gateway to Internet)',
        explanation: 'Routers connect separate networks worldwide while Firewalls guard against unwanted traffic.',
      },
      {
        badge: '4',
        area: 'Web Browser & Web Server (WWW)',
        explanation: 'Your browser requests web pages via a URL, and remote Web Servers send back copies in milliseconds.',
      },
    ],
    essentialTools: [
      {
        label: 'IPO Rule',
        shortcutOrSyntax: 'Input → Process → Output',
        meaning: 'How every digital device works—touchscreens act as BOTH Input and Output!',
      },
      {
        label: 'Switch vs Router',
        shortcutOrSyntax: 'Switch = Inside · Router = Between',
        meaning: 'Switches connect computers inside one building; Routers link different networks across the Internet.',
      },
      {
        label: 'Internet vs World Wide Web',
        shortcutOrSyntax: 'Roads (Internet) vs Websites (WWW)',
        meaning: 'The Internet is the physical cables and routers; the WWW is the websites you open in a browser.',
      },
      {
        label: '3-Check Reliability Shield',
        shortcutOrSyntax: 'Who? · Why? · 2 Trusted Sites',
        meaning: 'Always check who wrote a webpage, spot Sponsored adverts, and verify facts on two trusted sites.',
      },
    ],
    quickStartSteps: [
      { title: 'Spot Input & Output parts', detail: 'Point to keyboard/mic (Input) and monitor/headphones (Output) on your computer.' },
      { title: 'Trace the school network', detail: 'Follow your connection from desk → Switch/WAP → School File Server.' },
      { title: 'Decode a real URL', detail: 'Read the main domain name in your browser Address Bar (e.g. `bbc.co.uk`).' },
      { title: 'Check © Copyright & Facts', detail: 'Scroll to the footer for © ownership and verify surprising claims across 2 trusted sources.' },
    ],
    commonTraps: [
      {
        trap: 'Thinking Chrome or Safari IS the entire Internet',
        fix: 'Chrome/Edge/Safari are Web Browsers—windows used to view websites travelling over the Internet.',
      },
      {
        trap: 'Thinking anything online is free to copy without credit',
        fix: 'Respect © Copyright—use original work or Creative Commons images with clear credit!',
      },
    ],
    teacherBoardTip:
      'Point to a real classroom ceiling WAP and wall Ethernet port alongside this diagram so Year 3 & Year 4 pupils connect abstract network terms directly to real school hardware.',
    searchKeywords: ['network', 'switch', 'router', 'server', 'wap', 'wi-fi', 'internet', 'world wide web', 'url', 'copyright', 'ipo', 'year 3', 'year 4'],
  },

  // ===================== 13. STOP-FRAME ANIMATION (YEAR 3 U2) =====================
  {
    id: 'stop-motion',
    group: 'media',
    name: 'Stop Motion Studio & Brush Ninja (Animation)',
    shortName: 'Stop-Frame Studio',
    yearGroups: ['Year 3'],
    unitMatchIds: ['y3-u2-animation'],
    accentHex: '#E04E32',
    badgeClasses: 'border-strand-media/35 bg-strand-media-tint text-strand-media-deep',
    primaryUrl: 'https://brush.ninja/create/',
    primaryUrlLabel: 'Open Brush Ninja (Free)',
    secondaryUrl: 'https://www.stopmotionstudio.com/',
    secondaryUrlLabel: 'Stop Motion Studio Info',
    tagline: 'Bring still drawings, clay, and LEGO to life frame by frame using Onion Skinning',
    beginnerOverview:
      'Animation tricks our eyes into seeing smooth movement by playing lots of slightly different still pictures (frames) rapidly. Switch ON Onion Skinning to see a faint ghost of your last frame, make tiny moves, and keep the camera rock-steady!',
    whereToStart:
      'In Brush Ninja (works in any browser with zero sign-in!), draw Frame 1, click “+ Add” to create Frame 2, follow the faint grey Onion Skin ghost to move your drawing a tiny bit, and press Play after 8 frames!',
    workspaceCallouts: [
      {
        badge: '1',
        area: 'Steady Stage / Drawing Canvas',
        explanation: 'Keep your camera locked in a stand (or draw on the canvas) so backgrounds stay completely steady.',
      },
      {
        badge: '2',
        area: 'Onion Skinning Toggle (Ghost Overlay)',
        explanation: 'Shows a faint see-through copy of your previous frame so you can make smooth tiny moves or rescue bumped props!',
      },
      {
        badge: '3',
        area: 'Frame Timeline Strip (Bottom)',
        explanation: 'Click any frame to inspect, duplicate (to hold a pause or Title Card!), or delete stray hands cleanly.',
      },
      {
        badge: '4',
        area: 'Playback Speed (FPS) & Export GIF/MP4',
        explanation: 'Set 5–8 FPS for smooth KS2 playback, then export your finished animation as an animated GIF or video.',
      },
    ],
    essentialTools: [
      {
        label: 'Onion Skinning',
        shortcutOrSyntax: 'Ghost of previous frame',
        meaning: 'Your #1 accuracy guide—reveals exact distance moved between Frame N and Frame N+1.',
      },
      {
        label: 'Frame Rate (FPS)',
        shortcutOrSyntax: '5–8 FPS recommended',
        meaning: 'Frames Per Second: lower FPS slows playback down so 24 frames last a clear 3–4 seconds.',
      },
      {
        label: 'Duplicate Frame',
        shortcutOrSyntax: 'Hold pause / Title Card',
        meaning: 'Repeat a Title Card or funny reaction 5–8 times so viewers have time to read and smile!',
      },
      {
        label: 'Delete Single Stray Frame',
        shortcutOrSyntax: 'Select frame → Trash icon',
        meaning: 'Snip out one accidental hand or blur without restarting your whole film!',
      },
    ],
    quickStartSteps: [
      { title: 'Plan 4 storyboard boxes', detail: 'Sketch Beginning, Action, Surprise, and Ending before taking Frame 1.' },
      { title: 'Lock camera & turn on Onion Skinning', detail: 'Tape paper backdrops flat and keep hands away before every capture.' },
      { title: 'Make tiny, steady changes', detail: 'Capture 15–25 frames—hold pauses for 4 identical frames.' },
      { title: 'Polish FPS & Export', detail: 'Delete any blurry shots, add a 2-second Title Card, set ~6 FPS, and export!' },
    ],
    commonTraps: [
      {
        trap: 'My fingers appeared in Frame 7!',
        fix: 'Tap Frame 7 on the bottom timeline and delete ONLY that single frame—never start over!',
      },
      {
        trap: 'The whole animation flashed past in half a second',
        fix: 'Lower the playback speed to 5–6 FPS and duplicate your opening Title and closing frame.',
      },
    ],
    teacherBoardTip:
      'Open Brush Ninja on the whiteboard, draw a bouncing ball across 6 frames with Onion Skinning toggled ON, then deliberately leave a squiggle in Frame 3 so Year 3 watches you surgically delete just Frame 3.',
    searchKeywords: ['stop motion', 'stop-frame', 'animation', 'brush ninja', 'onion skinning', 'frame', 'fps', 'storyboard', 'flipbook', 'gif', 'year 3'],
  },

  // ===================== 14. AUDACITY / BANDLAB AUDIO (YEAR 4 U2) =====================
  {
    id: 'audacity-audio',
    group: 'media',
    name: 'Audacity & BandLab (Audio & Podcast Production)',
    shortName: 'Audacity / BandLab',
    yearGroups: ['Year 4'],
    unitMatchIds: ['y4-u2-audio'],
    accentHex: '#E04E32',
    badgeClasses: 'border-strand-media/35 bg-strand-media-tint text-strand-media-deep',
    primaryUrl: 'https://www.audacityteam.org/',
    primaryUrlLabel: 'Audacity Audio Studio',
    secondaryUrl: 'https://edu.bandlab.com/',
    secondaryUrlLabel: 'BandLab for Education',
    tagline: 'Record crisp voice waveforms, snip out pauses, balance multi-track music & export MP3 podcasts',
    beginnerOverview:
      'Digital audio editors draw sound as visual waveforms so you can SEE loud speech peaks and flat quiet gaps! Record with the 15 cm Hand-Span Rule, zoom in to snip mistakes cleanly, layer gentle intro music on Track 2, and export as a playable MP3.',
    whereToStart:
      'Plug in headphones, press Stop before editing, check your microphone input, click the Red Record button, wait 2 quiet seconds, speak clearly, then press Stop and play back your waveform!',
    workspaceCallouts: [
      {
        badge: '1',
        area: 'Transport Bar (Play / Pause / Stop / Record)',
        explanation: 'Always press STOP (Square) before trying to cut, delete, or apply effects to a track!',
      },
      {
        badge: '2',
        area: 'Input Level Meter (Green → Yellow, Avoid Red!)',
        explanation: 'Keep voice peaks bouncing cleanly in green/yellow—hitting red causes harsh crackly “clipping”.',
      },
      {
        badge: '3',
        area: 'Multi-Track Waveforms (Track 1 Voice · Track 2 Music)',
        explanation: 'Keep spoken narration on Track 1 and royalty-free jingles on Track 2 so you can balance volumes independently.',
      },
      {
        badge: '4',
        area: 'Selection Tool, Gain Slider & Fade Out',
        explanation: 'Highlight silence to Delete, lower Track 2’s Gain slider (−15 dB), and apply Effect → Fade Out cleanly.',
      },
    ],
    essentialTools: [
      {
        label: 'Selection Tool (I-Beam)',
        shortcutOrSyntax: 'Click & drag → Delete',
        meaning: 'Highlights unwanted pauses, coughs, or "umms" on the waveform to remove cleanly (Ctrl+Z undoes!).',
      },
      {
        label: 'Track Gain / Volume Slider',
        shortcutOrSyntax: 'Lower Music to −15 dB',
        meaning: 'Turns background music gently down so your spoken voice is always crystal clear.',
      },
      {
        label: 'Fade In & Fade Out',
        shortcutOrSyntax: 'Effect → Fading → Fade Out',
        meaning: 'Smoothly tapers intro/outro music in and out instead of chopping abruptly.',
      },
      {
        label: 'Export Audio (MP3)',
        shortcutOrSyntax: 'File → Export Audio → MP3',
        meaning: 'Mixes all unmuted tracks into one universal playable podcast file!',
      },
    ],
    quickStartSteps: [
      { title: 'Record cleanly (15 cm rule)', detail: 'Wear headphones, leave 2 quiet seconds at start, and keep hands off the desk.' },
      { title: 'Trim & snip pauses', detail: 'Press STOP, zoom into the waveform, highlight dead air, and press Delete.' },
      { title: 'Layer Track 2 music', detail: 'Import a royalty-free jingle on Track 2, lower its Gain slider, and add Fade Out.' },
      { title: 'Save Project + Export MP3', detail: 'Save your editable project AND export as `topic_class.mp3`.' },
    ],
    commonTraps: [
      {
        trap: 'Delete and Effect menus are greyed out and will not click!',
        fix: 'You clicked Pause instead of STOP! Click the yellow/black Square STOP button first.',
      },
      {
        trap: 'Exported MP3 has no voice—only music!',
        fix: 'Check Track 1’s Mute button is switched OFF before exporting!',
      },
    ],
    teacherBoardTip:
      'Project a 2-track Audacity session and intentionally leave Track 2 at 0 dB first so Year 4 hears music drowning out speech—then slide Gain down to −16 dB and add a 2-second Fade Out for instant broadcast magic.',
    searchKeywords: ['audacity', 'bandlab', 'audio', 'podcast', 'waveform', 'microphone', 'clipping', 'trim', 'multi-track', 'fade out', 'mp3', 'year 4'],
  },

  // ===================== 15. SEARCH, DNS & DATA PACKETS LAB (YEAR 5 U1 & YEAR 6 U1) =====================
  {
    id: 'search-systems',
    group: 'systems',
    name: 'Search Engines, DNS & Data Packets Lab',
    shortName: 'Search & Packet Lab',
    yearGroups: ['Year 5', 'Year 6'],
    unitMatchIds: ['y5-u1-systems', 'y6-u1-communication'],
    accentHex: '#2554D4',
    badgeClasses: 'border-strand-systems/35 bg-strand-systems-tint text-strand-systems-deep',
    primaryUrl: 'https://www.kiddle.co/',
    primaryUrlLabel: 'Open Kiddle Safe Search',
    secondaryUrl: 'https://commons.wikimedia.org/',
    secondaryUrlLabel: 'Wikimedia Commons (CC)',
    tagline: 'Master smart search operators, web crawlers, ranking, IP/DNS lookups & numbered Data Packets',
    beginnerOverview:
      'Discover what really happens behind the browser bar! Year 5 explores real-world computer systems, Web Crawlers, Search Indexes, Ranking & Sponsored Ads; Year 6 unlocks IP Addresses, DNS Phonebook lookups, Header/Payload Data Packets, Cloud Permissions & TASL Attribution.',
    whereToStart:
      'Test refined keyword queries in Kiddle (`"exact phrase"`, `-exclude`, `site:bbc.co.uk`), then trace how your browser looks up an IP via DNS and splits every file into numbered Data Packets!',
    workspaceCallouts: [
      {
        badge: '1',
        area: 'Smart Search Operators (Year 5)',
        explanation: 'Short focused keywords + `"quotes"` + `-exclude` + `site:domain` find accurate facts in 1 click.',
      },
      {
        badge: '2',
        area: 'Crawler → Index → Ranking (Year 5)',
        explanation: 'Crawlers index pages ahead of time; Ranking scores Title match & trusted links—watch out for “Sponsored” ads!',
      },
      {
        badge: '3',
        area: 'IP Address & DNS Lookup (Year 6)',
        explanation: 'DNS translates human-friendly names (`bbc.co.uk`) into unique numerical IP addresses (`151.101.0.81`).',
      },
      {
        badge: '4',
        area: 'Data Packet: Header + Payload (Year 6)',
        explanation: 'Files split into numbered chunks (`Pkt 2/4`) that route independently and reassemble cleanly in sequence!',
      },
    ],
    essentialTools: [
      {
        label: 'Search Operators',
        shortcutOrSyntax: '"phrase"  ·  -word  ·  site:bbc.co.uk',
        meaning: 'Sharpen searches instantly and filter out unrelated meanings or ads.',
      },
      {
        label: 'DNS Lookup',
        shortcutOrSyntax: 'Domain Name → IP Address',
        meaning: 'The internet’s global address book translating friendly names into computer numbers.',
      },
      {
        label: 'Packet Structure',
        shortcutOrSyntax: 'Header (To/From/#) + Payload (Data)',
        meaning: 'Sequence numbers let the receiver reorder packets and request any missing chunk cleanly.',
      },
      {
        label: 'TASL Attribution & PII Shield',
        shortcutOrSyntax: 'Title · Author · Source · Licence',
        meaning: 'Credit Creative Commons work accurately and never share private personal info (PII) publicly.',
      },
    ],
    quickStartSteps: [
      { title: 'Refine a broad query', detail: 'Turn a long question into 3–4 sharp keywords plus `KS2` or `-exclude`.' },
      { title: 'Spot ads vs organic rank', detail: 'Check for "Sponsored" labels and verify facts across trusted domains.' },
      { title: 'Trace DNS → Packet journey', detail: 'Map Domain → IP → Split into Packets 1/4..4/4 → Reassemble cleanly.' },
      { title: 'Set safe cloud permissions', detail: 'Pick Viewer, Commenter, or Editor intentionally and credit CC sources with TASL.' },
    ],
    commonTraps: [
      {
        trap: 'Writing "Credit: Google Images" under a reused photo',
        fix: 'Google is only the search index—click through to credit the real Author, Source & Licence (TASL)!',
      },
      {
        trap: 'Assuming all packets follow one single line in strict 1-2-3-4 arrival order',
        fix: 'Routers steer packets independently along the fastest paths; Header numbers reassemble them cleanly!',
      },
    ],
    teacherBoardTip:
      'Use the side-by-side Crawler/Index + Packet Header/Payload visual on the board during Year 5 & Year 6 plenaries so pupils can point to exact protocol fields as they explain.',
    searchKeywords: ['search', 'crawler', 'index', 'ranking', 'sponsored', 'kiddle', 'ip address', 'dns', 'packet', 'header', 'payload', 'creative commons', 'tasl', 'year 5', 'year 6'],
  },

  // ===================== 16. CLIPCHAMP / IMOVIE VIDEO EDITOR (YEAR 5 U2) =====================
  {
    id: 'video-editor',
    group: 'media',
    name: 'Clipchamp & iMovie (Video Production Studio)',
    shortName: 'Clipchamp / iMovie',
    yearGroups: ['Year 5'],
    unitMatchIds: ['y5-u2-video'],
    accentHex: '#E04E32',
    badgeClasses: 'border-strand-media/35 bg-strand-media-tint text-strand-media-deep',
    primaryUrl: 'https://clipchamp.com/',
    primaryUrlLabel: 'Open Clipchamp',
    secondaryUrl: 'https://support.apple.com/imovie',
    secondaryUrlLabel: 'iMovie Guide',
    tagline: 'Frame Long, Mid & Close-Up shots, trim tight on a 16:9 timeline, add crisp titles & export MP4',
    beginnerOverview:
      'Combine deliberate Landscape filming (Long Shot, Mid-Shot, Close-Up + front lighting) with clean non-destructive timeline editing! Trim 2-second waiting buffers tightly, split mistakes cleanly, add readable titles, lower music to 10–15%, and export crisp 720p/1080p MP4.',
    whereToStart:
      'Create a 16:9 Widescreen project in Clipchamp (or iMovie), import your filmed scene clips into the Media Library on the left, drag them onto the bottom Timeline in storyboard order, and trim tightly!',
    workspaceCallouts: [
      {
        badge: '1',
        area: 'Media Library & Titles Panel (Left)',
        explanation: 'Holds your imported clips, clean Title overlays, subtle Crossfade transitions, and royalty-free music.',
      },
      {
        badge: '2',
        area: '16:9 Preview Monitor (Top Right)',
        explanation: 'Shows your live edit—check framing headroom, lighting, and Title colour contrast here!',
      },
      {
        badge: '3',
        area: 'Multi-Track Timeline (Bottom)',
        explanation: 'Top track: Titles / Close-Up B-roll · Middle track: Main Video Clips · Bottom track: Subtle Music (10–15%).',
      },
      {
        badge: '4',
        area: 'Trim Handles, Split (S) & Export MP4',
        explanation: 'Drag clip edges inward to Trim; place Playhead and press S to Split; click Export → 720p/1080p MP4.',
      },
    ],
    essentialTools: [
      {
        label: 'Shot Framing Trio',
        shortcutOrSyntax: 'Long · Mid · Close-Up',
        meaning: 'Long shows setting, Mid shows presenter speaking, Close-Up reveals crisp detail or action.',
      },
      {
        label: '2-Second Buffer Rule',
        shortcutOrSyntax: 'Record → 2s → Speak → 2s → Stop',
        meaning: 'Stops your first and last words from getting cut off and makes trimming much easier.',
      },
      {
        label: 'Trim vs Split',
        shortcutOrSyntax: 'Drag edge (Trim) · Press S (Split)',
        meaning: 'Trim shortens ends; Split slices a clip in two so you can remove a middle stumble cleanly.',
      },
      {
        label: 'Export Resolution',
        shortcutOrSyntax: '720p or 1080p HD MP4',
        meaning: 'Sharp on classroom whiteboards without giant slow 4K file sizes.',
      },
    ],
    quickStartSteps: [
      { title: 'Film Landscape with front light', detail: 'Window BEHIND the camera, elbows tucked in, silent 3-2-1 cue.' },
      { title: 'Order clips on Timeline', detail: 'Drag Scene 1 → 2 → 3 → 4 onto the main track with zero black gaps.' },
      { title: 'Trim tight & balance audio', detail: 'Cut dead air, keep transitions subtle, set background music to ~12%.' },
      { title: 'Preview full film & Export MP4', detail: 'Check consent/credits, verify zero gaps, and export 720p/1080p MP4.' },
    ],
    commonTraps: [
      {
        trap: 'A sudden 2-second black flash between Clip 2 and Clip 3',
        fix: 'Zoom into the timeline and drag Clip 3 firmly left until it snaps flush against Clip 2!',
      },
      {
        trap: 'Flashy spinning 3D transitions and loud music hide the presenter’s voice',
        fix: 'Stick to clean Cuts or subtle Crossfades and drop background music volume to 10–15%.',
      },
    ],
    teacherBoardTip:
      'Keep the 3-Track Timeline visual visible during Year 5 editing lessons so pupils immediately see Titles on top, Main Video in the middle, and Gentle Music at the bottom.',
    searchKeywords: ['clipchamp', 'imovie', 'video', 'timeline', 'trim', 'split', 'close-up', 'mid-shot', 'long shot', 'pan', 'tilt', 'storyboard', 'mp4', 'year 5'],
  },

  // ===================== 17. GOOGLE SITES WEBPAGE CREATION (YEAR 6 U2) =====================
  {
    id: 'google-sites',
    group: 'media',
    name: 'Google Sites (Webpage Creation & UX)',
    shortName: 'Google Sites',
    yearGroups: ['Year 6'],
    unitMatchIds: ['y6-u2-webpage'],
    accentHex: '#E04E32',
    badgeClasses: 'border-strand-media/35 bg-strand-media-tint text-strand-media-deep',
    primaryUrl: 'https://sites.google.com/',
    primaryUrlLabel: 'Open Google Sites',
    secondaryUrl: 'https://commons.wikimedia.org/',
    secondaryUrlLabel: 'Wikimedia Commons (CC)',
    tagline: 'Wireframe, build responsive multi-page websites with breadcrumbs, Alt Text & verified links',
    beginnerOverview:
      'Google Sites lets Year 6 build genuine, responsive multi-page websites without wrestling with raw HTML! Start from a clean paper Wireframe, choose one cohesive Theme, structure crisp sub-pages & breadcrumbs, credit open-licensed images, test Phone Preview, and vet every external link.',
    whereToStart:
      'Open sites.google.com, click “+ Blank site”, pick ONE Theme colour in the right-hand Themes tab, drop a 2-column Content Block onto your Home Page, then add your sub-pages inside the Pages tab!',
    workspaceCallouts: [
      {
        badge: '1',
        area: 'Header Banner & Navigation Bar (Top)',
        explanation: 'Short 1–2 word page names keep the menu tidy; switch ON “Adjust for readability” over banner photos.',
      },
      {
        badge: '2',
        area: 'Insert Tab: Content Blocks & Buttons (Right)',
        explanation: 'Drag balanced 2-column or 3-card layouts matching your Wireframe—always add Alt Text to images!',
      },
      {
        badge: '3',
        area: 'Pages Tab: Sub-Pages & Breadcrumbs (Right)',
        explanation: 'Nest related pages under a parent (`⋮ → Add subpage`) for clean 3-click navigation paths.',
      },
      {
        badge: '4',
        area: 'Responsive Preview (Desktop · Tablet · Phone)',
        explanation: 'Click the Laptop/Phone icon at the top to test how columns stack cleanly on mobile before publishing!',
      },
    ],
    essentialTools: [
      {
        label: 'Real Heading Styles',
        shortcutOrSyntax: 'Title / Heading / Subheading',
        meaning: 'Generates semantic HTML (`<h1>`, `<h2>`) for uniform design and screen-reader accessibility.',
      },
      {
        label: 'Alt Text & TASL Credits',
        shortcutOrSyntax: 'Image ⋮ → Add alt text',
        meaning: 'Describes images for visually impaired users and credits Creative Commons creators cleanly.',
      },
      {
        label: 'Internal vs External Links',
        shortcutOrSyntax: 'Descriptive link text (never "Click here")',
        meaning: 'Internal links move between your pages; External links jump to verified, safe outside websites.',
      },
      {
        label: 'Responsive Preview Test',
        shortcutOrSyntax: 'Desktop · Tablet · Mobile icons',
        meaning: 'Checks banner cropping, contrast, and link behaviour on every screen size before Publish.',
      },
    ],
    quickStartSteps: [
      { title: 'Wireframe & Site Map first', detail: 'Plan Home + 2–3 sub-pages and black-and-white page layout boxes.' },
      { title: 'Build Home Page & Footer', detail: 'Use 1 cohesive Theme, crisp Content Blocks, Alt Text, and attribution Footer.' },
      { title: 'Create Sub-Pages & Breadcrumbs', detail: 'Add short-titled pages in the Pages panel and link Home cards to them.' },
      { title: 'Test Links & Phone Preview', detail: 'Vet external URLs, test every click in Mobile Preview, and peer-test!' },
    ],
    commonTraps: [
      {
        trap: 'Menu bar wraps onto two crowded lines with huge sentence page names',
        fix: 'Shorten menu titles in the Pages tab to 1–2 crisp words (e.g. "Desert Life") and put the longer heading inside the page Banner!',
      },
      {
        trap: 'Linking to an external website without checking it first',
        fix: 'Always open and inspect every external URL for accuracy, safety, and zero misleading pop-ups before linking!',
      },
    ],
    teacherBoardTip:
      'Toggle Google Sites’ Desktop vs Phone Preview icon live on the whiteboard so Year 6 sees their 2-column Content Block automatically stack into a sleek mobile feed!',
    searchKeywords: ['google sites', 'webpage', 'website', 'html', 'wireframe', 'navigation', 'breadcrumb', 'responsive', 'alt text', 'hyperlink', 'internal link', 'external link', 'copyright', 'year 6'],
  },

  // ===================== 18. SCRATCH 3.0 BLOCK PROGRAMMING (YEARS 3–6) =====================
  {
    id: 'scratch-3',
    group: 'coding-3d',
    name: 'Scratch 3.0 (KS2 Visual Programming Studio)',
    shortName: 'Scratch 3.0',
    yearGroups: ['Year 3', 'Year 4', 'Year 5', 'Year 6'],
    unitMatchIds: [
      'y3-u3-sequencing',
      'y3-u6-events',
      'y4-u6-rep-games',
      'y5-u6-quizzes',
      'y6-u3-variables',
    ],
    accentHex: '#0F8B6D',
    badgeClasses: 'border-strand-programming/35 bg-strand-programming-tint text-strand-programming-deep',
    primaryUrl: 'https://scratch.mit.edu/projects/editor/',
    primaryUrlLabel: 'Open Scratch 3.0 Editor',
    secondaryUrl: 'https://scratch.mit.edu/ideas',
    secondaryUrlLabel: 'Scratch Activity Cards',
    tagline: 'Snap colour-coded blocks to build sequences, events, loops, selection quizzes, and variable-driven games',
    beginnerOverview:
      'Scratch 3.0 powers five core KS2 Programming units from Year 3 to Year 6! Pupils progress smoothly from sequencing sounds and keyboard events in Year 3, to count-controlled and infinite game loops in Year 4, if…then…else quizzes in Year 5, and multi-variable score/timer games in Year 6.',
    whereToStart:
      'Click “Open Scratch 3.0 Editor” (no sign-in required for lab practice), drag a yellow Event hat block (`when green flag clicked`) into the middle Code Area, snap Motion, Looks, Sound, Control, or Variable blocks underneath, and click the Green Flag to test!',
    workspaceCallouts: [
      {
        badge: '1',
        area: 'Colour-Coded Block Palette (Left)',
        explanation: 'Blue = Motion, Purple = Looks, Pink = Sound, Yellow = Events, Orange = Control, Light Blue = Sensing, Dark Orange = Variables.',
      },
      {
        badge: '2',
        area: 'Code Area (Centre)',
        explanation: 'Snap blocks together top-to-bottom like LEGO bricks. Drag unwanted blocks back left to delete cleanly.',
      },
      {
        badge: '3',
        area: 'Stage & Green Flag (Top Right)',
        explanation: 'Where sprites perform on an X (−240 to +240) and Y (−180 to +180) coordinate grid. Click Green Flag to run and Red Stop to halt.',
      },
      {
        badge: '4',
        area: 'Sprite List & Backdrops (Bottom Right)',
        explanation: 'Select the exact sprite you want to code before dragging blocks—each sprite holds its own separate scripts and costumes!',
      },
    ],
    essentialTools: [
      {
        label: 'Initialisation Script',
        shortcutOrSyntax: 'when green flag clicked → set [score v] to 0 + go to x:0 y:0',
        meaning: 'Resets sprites, scores, timers, and positions cleanly every single time a game restarts.',
      },
      {
        label: 'Events & Control Loops',
        shortcutOrSyntax: 'when [space v] key pressed / repeat (10) / forever',
        meaning: 'Triggers scripts interactively and repeats animations or movement checks smoothly.',
      },
      {
        label: 'Selection Conditions',
        shortcutOrSyntax: 'if <answer = [Doha]> then … else …',
        meaning: 'Branches quiz or game logic between a TRUE outcome and a FALSE outcome.',
      },
      {
        label: 'Variables (Set vs Change)',
        shortcutOrSyntax: 'set [score v] to (0) vs change [score v] by (1)',
        meaning: 'Use SET to initialise or overwrite a value, and CHANGE to add or subtract during play.',
      },
    ],
    quickStartSteps: [
      { title: 'Check the active sprite', detail: 'Click the sprite thumbnail at bottom-right so your code attaches to the right character.' },
      { title: 'Add initialisation first', detail: 'Snap `when green flag clicked`, starting `go to x: y:`, and `set score to 0`.' },
      { title: 'Build & test one script at a time', detail: 'Run after every 2–3 blocks so bugs are spotted immediately.' },
      { title: 'Save to your computer', detail: 'Use File → Save to your computer (`.sb3`) before logging off lab PCs.' },
    ],
    commonTraps: [
      {
        trap: 'Adding code while the Stage/Backdrop is selected instead of a Sprite',
        fix: 'Blue Motion blocks disappear when the Stage is selected—click your Sprite thumbnail in the bottom-right pane!',
      },
      {
        trap: 'Score keeps growing across rounds instead of resetting to 0',
        fix: 'Add `set [score v] to 0` right under `when green flag clicked` (initialisation) and use `change [score v] by 1` when scoring.',
      },
    ],
    teacherBoardTip:
      'Use PRIMM on the board: show a 5-block Scratch script first and ask pupils to Predict what happens before clicking the Green Flag to Run and Investigate.',
    searchKeywords: ['scratch', 'scratch 3', 'sprite', 'stage', 'sequence', 'events', 'loop', 'forever', 'repeat', 'selection', 'if then else', 'variable', 'score', 'quiz', 'year 3', 'year 4', 'year 5', 'year 6'],
  },
];

export const KS2_TOOL_SAFETY_META: Record<ComputingToolId, ToolSafetyMeta> = {
  'j2data-branch': {
    accountPolicy: 'no-login',
    adStatus: 'ad-free',
    accountBadgeLabel: 'No Login Required',
    adBadgeLabel: 'Ad-Free',
    safetySummary: 'No pupil account required · Runs safely in browser for branching trees.',
  },
  'canva-slides': {
    accountPolicy: 'school-managed',
    adStatus: 'ad-free',
    accountBadgeLabel: 'School Account Only',
    adBadgeLabel: 'Ad-Free',
    safetySummary: 'Use school Google Workspace (Slides) or teacher-managed Canva for Education.',
  },
  'turtle-logo': {
    accountPolicy: 'no-login',
    adStatus: 'ad-free',
    accountBadgeLabel: 'No Login Required',
    adBadgeLabel: 'Ad-Free',
    safetySummary: 'No account needed for Playground mode · Safe browser Logo interpreter.',
  },
  'data-logger': {
    accountPolicy: 'no-login',
    adStatus: 'ad-free',
    accountBadgeLabel: 'No Login Required',
    adBadgeLabel: 'Ad-Free',
    safetySummary: 'Uses school sensor kit or offline tablet app without personal pupil accounts.',
  },
  'photopea-paintnet': {
    accountPolicy: 'no-login',
    adStatus: 'ad-supported-supervise',
    accountBadgeLabel: 'No Login Required',
    adBadgeLabel: 'Ad-Supported (Supervise)',
    safetySummary:
      'Photopea shows third-party web ads — supervise closely or use offline lab Paint.NET / Photos.',
  },
  'crumble-selection': {
    accountPolicy: 'no-login',
    adStatus: 'ad-free',
    accountBadgeLabel: 'No Login Required',
    adBadgeLabel: 'Ad-Free',
    safetySummary: 'Offline school Crumble app in lab · Ad-free MakeCode simulator for home practice.',
  },
  'j2data-database': {
    accountPolicy: 'no-login',
    adStatus: 'ad-free',
    accountBadgeLabel: 'No Login Required',
    adBadgeLabel: 'Ad-Free',
    safetySummary: 'No pupil login required · Safe classroom flat-file database workspace.',
  },
  'google-drawings': {
    accountPolicy: 'school-managed',
    adStatus: 'ad-free',
    accountBadgeLabel: 'School Account Only',
    adBadgeLabel: 'Ad-Free',
    safetySummary: 'Uses managed school Google Workspace · Files stay private inside school Drive.',
  },
  'sheets-excel': {
    accountPolicy: 'school-managed',
    adStatus: 'ad-free',
    accountBadgeLabel: 'School Account Only',
    adBadgeLabel: 'Ad-Free',
    safetySummary: 'Uses managed school Google Sheets or Microsoft 365 Excel · Ad-free.',
  },
  'tinkercad-3d': {
    accountPolicy: 'age-13-teacher-led',
    adStatus: 'ad-free',
    accountBadgeLabel: 'Age 13+ / Teacher Class Code',
    adBadgeLabel: 'Ad-Free',
    safetySummary:
      'Under-13 pupils MUST join using a Teacher Class Code & nickname — never personal email sign-up.',
  },
  'makecode-microbit': {
    accountPolicy: 'no-login',
    adStatus: 'ad-free',
    accountBadgeLabel: 'No Login Required',
    adBadgeLabel: 'Ad-Free',
    safetySummary: 'No account needed · Built-in browser simulator saves .hex files locally.',
  },
  'network-explorer': {
    accountPolicy: 'no-login',
    adStatus: 'ad-free',
    accountBadgeLabel: 'No Login Required',
    adBadgeLabel: 'Ad-Free',
    safetySummary: 'No pupil login required · Safe browser-based networks and web exploration.',
  },
  'stop-motion': {
    accountPolicy: 'no-login',
    adStatus: 'ad-free',
    accountBadgeLabel: 'No Login Required',
    adBadgeLabel: 'Ad-Free',
    safetySummary: 'No account needed · Saves animations directly to the classroom device.',
  },
  'audacity-audio': {
    accountPolicy: 'no-login',
    adStatus: 'ad-free',
    accountBadgeLabel: 'Offline Lab App',
    adBadgeLabel: 'Ad-Free',
    safetySummary: 'Installed locally on computing lab PCs · Zero ads and no external login.',
  },
  'search-systems': {
    accountPolicy: 'no-login',
    adStatus: 'ad-free',
    accountBadgeLabel: 'Supervised Safe Search',
    adBadgeLabel: 'Filter Sponsored Ads',
    safetySummary: 'School SafeSearch filtered · Teach pupils to spot and skip “Sponsored” results.',
  },
  'video-editor': {
    accountPolicy: 'school-managed',
    adStatus: 'ad-free',
    accountBadgeLabel: 'School Account / iPad App',
    adBadgeLabel: 'Ad-Free',
    safetySummary: 'Use school Microsoft 365 Clipchamp or offline iPad iMovie · Ad-free.',
  },
  'google-sites': {
    accountPolicy: 'school-managed',
    adStatus: 'ad-free',
    accountBadgeLabel: 'School Account Only',
    adBadgeLabel: 'Ad-Free',
    safetySummary: 'School Google Workspace · Restrict published sites to school domain only.',
  },
  'scratch-3': {
    accountPolicy: 'no-login',
    adStatus: 'ad-free',
    accountBadgeLabel: 'No Login Required',
    adBadgeLabel: 'Ad-Free',
    safetySummary: 'Create and download .sb3 files without signing in · Ad-free MIT coding studio.',
  },
};

export function getToolSafetyMeta(toolId: ComputingToolId): ToolSafetyMeta {
  return KS2_TOOL_SAFETY_META[toolId];
}

export const KS2_TOOL_BY_ID: Record<ComputingToolId, ComputingToolGuide> = Object.fromEntries(
  KS2_TOOL_GUIDES.map((g) => [g.id, g])
) as Record<ComputingToolId, ComputingToolGuide>;

export function getComputingToolForLesson(
  _lesson: Lesson,
  unit: Unit
): ComputingToolGuide | null {
  const byUnit = KS2_TOOL_GUIDES.find((t) => t.unitMatchIds.includes(unit.id));
  if (byUnit) return byUnit;

  const toolLower = (unit.softwareTool ?? '').toLowerCase();
  if (toolLower.includes('scratch')) return KS2_TOOL_BY_ID['scratch-3'];
  if (toolLower.includes('network') || toolLower.includes('device') || toolLower.includes('web explorer'))
    return KS2_TOOL_BY_ID['network-explorer'];
  if (toolLower.includes('stop motion') || toolLower.includes('brush ninja') || toolLower.includes('animation'))
    return KS2_TOOL_BY_ID['stop-motion'];
  if (toolLower.includes('audacity') || toolLower.includes('bandlab') || toolLower.includes('audio'))
    return KS2_TOOL_BY_ID['audacity-audio'];
  if (toolLower.includes('search') || toolLower.includes('packet') || toolLower.includes('systems'))
    return KS2_TOOL_BY_ID['search-systems'];
  if (toolLower.includes('clipchamp') || toolLower.includes('imovie') || toolLower.includes('video'))
    return KS2_TOOL_BY_ID['video-editor'];
  if (toolLower.includes('google sites') || toolLower.includes('webpage'))
    return KS2_TOOL_BY_ID['google-sites'];
  if (toolLower.includes('branch')) return KS2_TOOL_BY_ID['j2data-branch'];
  if (toolLower.includes('canva') || toolLower.includes('slides')) return KS2_TOOL_BY_ID['canva-slides'];
  if (toolLower.includes('turtle') || toolLower.includes('logo')) return KS2_TOOL_BY_ID['turtle-logo'];
  if (toolLower.includes('logger') || toolLower.includes('sensor')) return KS2_TOOL_BY_ID['data-logger'];
  if (toolLower.includes('photopea') || toolLower.includes('paint')) return KS2_TOOL_BY_ID['photopea-paintnet'];
  if (toolLower.includes('crumble')) return KS2_TOOL_BY_ID['crumble-selection'];
  if (toolLower.includes('j2data')) return KS2_TOOL_BY_ID['j2data-database'];
  if (toolLower.includes('drawing') || toolLower.includes('vectr')) return KS2_TOOL_BY_ID['google-drawings'];
  if (toolLower.includes('sheets') || toolLower.includes('excel')) return KS2_TOOL_BY_ID['sheets-excel'];
  if (toolLower.includes('tinkercad')) return KS2_TOOL_BY_ID['tinkercad-3d'];
  if (toolLower.includes('micro:bit') || toolLower.includes('makecode')) return KS2_TOOL_BY_ID['makecode-microbit'];
  return null;
}
