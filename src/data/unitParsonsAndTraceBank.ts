import type { Unit, YearGroup } from '../types/afl';
import { shuffleQuestionOptionsDeterministic } from '../utils/answerShuffle';

/**
 * 24 Unit-Aligned Parsons Block Ordering Puzzles + 24 PRIMM Predict/Trace Challenges
 * Covers every single KS2 Computing unit (Years 3–6, Terms 1–3).
 *
 * Pedagogical integrity rules enforced:
 * - Uniform neutral tile styling (no predictable colour-order giveaways)
 * - No step-number leaks ("1.", "2.") inside scrambled tiles
 * - Year 5 & Year 6 puzzles include a plausible distractor block (`isDistractor: true`)
 *   to develop debugging discernment alongside sequencing mastery.
 */

export interface ParsonsStep {
  id: string;
  label: string;
  tone: string;
  isDistractor?: boolean;
}

export interface UnitParsonsPuzzle {
  title: string;
  predictPrompt: string;
  ordered: ParsonsStep[];
  /** Optional distractor block included in the scrambled list for Y5–Y6 discernment */
  distractor?: ParsonsStep;
  scrambledOrder: number[];
}

export interface PrimmTraceChallenge {
  title: string;
  codeLines: string[];
  question: string;
  variables: string[];
  options: string[];
  correctIndex: number;
  explanation: string;
}

// Uniform neutral card styling across all Parsons blocks prevents pupils from solving by colour sequence
const TONE_NEUTRAL = 'bg-slate-50 border-slate-300 text-slate-900';

function makePuzzle(
  prefix: string,
  title: string,
  predictPrompt: string,
  steps: [string, string, string, string],
  scrambledOrder: [number, number, number, number] = [2, 0, 3, 1],
  distractorLabel?: string
): UnitParsonsPuzzle {
  const ordered: ParsonsStep[] = steps.map((label, idx) => ({
    id: `${prefix}-${idx + 1}`,
    label,
    tone: TONE_NEUTRAL,
  }));
  const distractor: ParsonsStep | undefined = distractorLabel
    ? {
        id: `${prefix}-distractor`,
        label: distractorLabel,
        tone: TONE_NEUTRAL,
        isDistractor: true,
      }
    : undefined;
  return {
    title,
    predictPrompt,
    ordered,
    ...(distractor ? { distractor } : {}),
    scrambledOrder,
  };
}

export const UNIT_PARSONS_BY_ID: Record<string, UnitParsonsPuzzle> = {
  // YEAR 3 (6 Units)
  'y3-u1-connecting': makePuzzle(
    'y3u1',
    'Digital Device Flow — Input, Process, Output',
    'Put the 4 steps in order from pressing a key to seeing the poster print across the school network.',
    [
      'INPUT: Pupil clicks "Print" on PC-04',
      'PROCESS: Computer turns the page into network data',
      'SWITCH: School network switch sends data to the printer',
      'OUTPUT: Corridor printer prints the poster onto paper',
    ],
    [2, 0, 3, 1]
  ),
  'y3-u2-animation': makePuzzle(
    'y3u2',
    'Stop-Frame Animation Workflow',
    'Order the 4 stages to create a smooth stop-frame animation with onion skinning.',
    [
      'Plan the story on a 4-panel storyboard first',
      'Lock the camera still and take Frame 1',
      'Use onion skinning to move the model a tiny bit',
      'Play back at 8–12 frames per second and review',
    ],
    [1, 3, 0, 2]
  ),
  'y3-u3-sequencing': makePuzzle(
    'y3u3',
    'Sequence Puzzle — Scratch Musical Sprite',
    'Arrange the blocks so the sprite starts on green flag, moves forward, plays a note, and greets the class.',
    [
      'when [green flag] clicked',
      'move (20) steps',
      'play sound [Chime] until done',
      'say [Hello NIS West Bay!] for (2) secs',
    ],
    [2, 0, 3, 1]
  ),
  'y3-u4-branching': makePuzzle(
    'y3u4',
    'Branching Database — Yes/No Sorting Steps',
    'Order how to build a clear Yes/No branching database for desert animals.',
    [
      'List all objects and spot clear attributes (wings, legs, shell)',
      'Write a top Yes/No question that splits the group in half',
      'Add follow-up Yes/No questions until every branch has 1 item',
      'Test your tree with a partner to verify every path works',
    ],
    [3, 0, 2, 1]
  ),
  'y3-u5-dtp': makePuzzle(
    'y3u5',
    'Desktop Publishing — Poster Design Flow',
    'Put the magazine/poster layout stages in the right editorial order.',
    [
      'Choose page orientation (portrait/landscape) and template',
      'Add a bold headline and clear text placeholders',
      'Insert matching images and align margins cleanly',
      'Proofread contrast, font size, and spacing before exporting',
    ],
    [2, 3, 0, 1]
  ),
  'y3-u6-events': makePuzzle(
    'y3u6',
    'Events & Actions — Maze Runner Setup',
    'Order the event blocks so the sprite resets cleanly before key presses draw its maze path.',
    [
      'when [green flag] clicked → erase all & go to start',
      'when [right arrow] key pressed → point in direction (90)',
      'pen down & move (15) steps along the path',
      'if touching [wall] → bounce back to keep inside maze',
    ],
    [1, 2, 0, 3]
  ),

  // YEAR 4 (6 Units)
  'y4-u1-internet': makePuzzle(
    'y4u1',
    'How a Webpage Travels Over the Internet',
    'Trace a webpage request from a Doha classroom browser to a web server and back.',
    [
      'Browser sends a request for a webpage URL to the school router',
      'Routers forward packets across the global Internet network',
      'Web server finds the HTML & images and sends packets back',
      'Browser checks reliability & renders the page on screen',
    ],
    [2, 0, 3, 1]
  ),
  'y4-u2-audio': makePuzzle(
    'y4u2',
    'Podcast Production Pipeline',
    'Put the multi-track audio editing steps in professional broadcast order.',
    [
      'Check microphone level in a quiet room and record voice track',
      'Trim silent pauses and remove mistakes cleanly',
      'Layer background music on Track 2 at lower volume with Fade-In',
      'Listen back with headphones and export the final MP3 podcast',
    ],
    [3, 1, 0, 2]
  ),
  'y4-u3-logo': makePuzzle(
    'y4u3',
    'Count-Controlled Loop — Drawing a Square in Logo',
    'Order the Logo commands so the turtle clears the canvas, drops the pen, loops 4 sides, and lifts the pen.',
    [
      'CS  (Clear Screen & reset turtle home)',
      'PD  (Pen Down so lines appear)',
      'REPEAT 4 [ FD 100 RT 90 ]',
      'PU  (Pen Up after square completes)',
    ],
    [1, 3, 0, 2]
  ),
  'y4-u4-datalogging': makePuzzle(
    'y4u4',
    'Scientific Data Logging Investigation',
    'Order the steps to answer a science question using a digital data logger.',
    [
      'Write a clear question (e.g., "Which room is brightest at noon?")',
      'Choose the right sensor (Light/Sound/Temp) & logging interval',
      'Collect sensor readings automatically over time',
      'Export the table/graph and explain what the pattern proves',
    ],
    [2, 3, 0, 1]
  ),
  'y4-u5-photo': makePuzzle(
    'y4u5',
    'Responsible Photo Editing Workflow',
    'Put these ethical photo-editing steps in the best order.',
    [
      'Open a copy so the original photograph stays untouched',
      'Crop and straighten the composition to focus on the subject',
      'Adjust brightness, colour balance, or retouch distractions',
      'Label clearly if the image was edited before sharing',
    ],
    [1, 0, 3, 2]
  ),
  'y4-u6-rep-games': makePuzzle(
    'y4u6',
    'Repetition in Games — Count vs Infinite Loop',
    'Order the blocks so the game sets up first, runs a countdown, loops continuously, and reacts to clicks.',
    [
      'when [green flag] clicked → go to starting position',
      'repeat (3) → countdown "3… 2… 1… GO!"',
      'forever → glide sprite to random position & wait (1) sec',
      'when sprite clicked → play pop sound & celebrate hit',
    ],
    [2, 0, 3, 1]
  ),

  // YEAR 5 (6 Units — each includes a plausible distractor block to exclude)
  'y5-u1-systems': makePuzzle(
    'y5u1',
    'How a Web Search Engine Ranks Results',
    'Exclude the 1 incorrect distractor block, then order the 4 true stages from crawling to ranked results.',
    [
      'Web crawlers follow hyperlinks to discover pages on the Web',
      'Search engine builds a fast keyword Index of discovered pages',
      'Ranking algorithm scores relevance, links, and page quality',
      'User searches terms and sees top results (checking Ad labels)',
    ],
    [3, 1, 0, 2],
    'Search engine manually reads every website live during your search'
  ),
  'y5-u2-video': makePuzzle(
    'y5u2',
    'Video Filming & Timeline Editing Flow',
    'Exclude the 1 unhelpful step, then put the 4 KS2 film production stages in studio order.',
    [
      'Plan Wide, Mid, and Close-Up shots on a storyboard',
      'Film steady clips with good lighting and clear audio',
      'Import clips to timeline, trim excess, and add smooth transitions',
      'Add title/credits, check pacing, and export final video',
    ],
    [2, 0, 3, 1],
    'Add 15 flashing transitions before filming any clips'
  ),
  'y5-u3-physical': makePuzzle(
    'y5u3',
    'Physical Computing — Condition-Controlled Light',
    'Exclude the 1 faulty block, then order the 4 steps so the sensor triggers the LED safely.',
    [
      'Connect battery pack, controller, LED, and light sensor safely',
      'Start forever loop to read sensor continuously',
      'IF <light level < 40> THEN turn Sparkle LED bright amber',
      'ELSE turn LED off to conserve battery power',
    ],
    [2, 3, 0, 1],
    'Check the sensor once at startup and never check it again'
  ),
  'y5-u4-flatfile': makePuzzle(
    'y5u4',
    'Flat-File Database — Filtering & Charting',
    'Exclude the 1 wrong database action, then order the 4 query steps cleanly.',
    [
      'Check every Record has consistent Fields (text vs numeric)',
      'Sort the table to spot highest and lowest values',
      'Apply an AND filter (e.g., Continent = Asia AND Speed > 60)',
      'Generate a grouped chart from the filtered records',
    ],
    [1, 3, 0, 2],
    'Delete half the records manually instead of applying a Filter'
  ),
  'y5-u5-vector': makePuzzle(
    'y5u5',
    'Vector Drawing — Layered Logo Construction',
    'Exclude the 1 bitmap-only distractor, then order the 4 vector drawing stages.',
    [
      'Place basic geometric shapes (circles, rectangles, polygons)',
      'Order layers cleanly (Bring Forward / Send Backward)',
      'Duplicate & align repeated shapes for symmetry',
      'Group all layers together so the logo scales without pixelation',
    ],
    [3, 0, 2, 1],
    'Paint individual square pixels one by one with a spray brush'
  ),
  'y5-u6-quizzes': makePuzzle(
    'y5u6',
    'Selection Branch — Quiz Score Checker',
    'Exclude the 1 broken block, then arrange the 4 PRIMM blocks so the quiz branches cleanly.',
    [
      'ask [What is the capital of Qatar?] and wait',
      'if <(answer) = [Doha]> then',
      '  change [score] by (1) & say [Correct!]',
      'else  say [Good try — the capital is Doha!]',
    ],
    [2, 3, 0, 1],
    'change [score] by (1) before asking the question'
  ),

  // YEAR 6 (6 Units — each includes a plausible distractor block to exclude)
  'y6-u1-communication': makePuzzle(
    'y6u1',
    'Data Packets & Safe Online Collaboration',
    'Exclude the 1 false networking statement, then order how a large photo travels in packets.',
    [
      'Sender splits the file into numbered Data Packets with headers',
      'Routers send packets along the fastest available paths',
      'Receiver checks packet numbers & requests any missing packet',
      'Packets reassemble in exact order to display the complete file',
    ],
    [1, 3, 0, 2],
    'Routers always force every packet down the single same wire'
  ),
  'y6-u2-webpage': makePuzzle(
    'y6u2',
    'Ethical Webpage Creation & Copyright Check',
    'Exclude the 1 unsafe practice, then order the 4 stages to publish a clean HTML webpage.',
    [
      'Sketch a clear wireframe & navigation breadcrumb map',
      'Write clean semantic HTML (<h1>, <p>, <img alt="...">)',
      'Add Creative Commons attribution & verify HTTPS links',
      'Preview on desktop & mobile viewports and fix broken links',
    ],
    [2, 0, 3, 1],
    'Copy copyrighted images without credit and skip mobile preview'
  ),
  'y6-u3-variables': makePuzzle(
    'y6u3',
    'Variables & Initialisation — High-Score Game Setup',
    'Exclude the 1 buggy block, then order the 4 steps so variables initialise before the game loop.',
    [
      'when [green flag] clicked',
      'set [score] to (0) & set [lives] to (3)',
      'forever: if <touching [Gem]?> change [score] by (1)',
      'if <(lives) = (0)> broadcast [Game Over]',
    ],
    [3, 1, 2, 0],
    'forever: set [score] to (0) inside the main loop'
  ),
  'y6-u4-spreadsheets': makePuzzle(
    'y6u4',
    'Spreadsheet Modelling — Party Budget Formula Flow',
    'Exclude the 1 static hard-coded mistake, then order the 4 steps for a dynamic spreadsheet.',
    [
      'Enter labels and format currency/number cells consistently',
      'Write row formula =B2*C2 and duplicate down with fill handle',
      'Add grand total using =SUM(D2:D8) at the bottom',
      'Test a "What-If" price change & verify totals update automatically',
    ],
    [2, 0, 3, 1],
    'Calculate totals on a pocket calculator and type fixed numbers in D2'
  ),
  'y6-u5-3dmodelling': makePuzzle(
    'y6u5',
    '3D CAD Modelling — Hollow Nameplate Design',
    'Exclude the 1 broken CAD step, then order the 4 Tinkercad stages for a hollow pencil holder.',
    [
      'Drag a solid outer cylinder onto the Workplane and size in mm',
      'Place a slightly narrower inner cylinder and switch it to Hole',
      'Use Align tool to centre both shapes & lift Hole 3mm off base',
      'Select both and Group (Ctrl+G) to carve out the hollow interior',
    ],
    [3, 1, 0, 2],
    'Make both cylinders Solid and never use the Align or Hole tool'
  ),
  'y6-u6-sensing': makePuzzle(
    'y6u6',
    'micro:bit Sensing — Step Counter Algorithm',
    'Exclude the 1 buggy sensing block, then order the 4 event-driven micro:bit steps.',
    [
      'on start → set [steps] to (0) & show icon [Heart]',
      'on [shake] → change [steps] by (1)',
      'if <(steps) >= (10)> → show string "GOAL!" & play chime',
      'on button [A+B] pressed → reset [steps] to (0)',
    ],
    [2, 0, 3, 1],
    'on [shake] → set [steps] to (1) instead of changing by 1'
  ),
};

const YEAR_FALLBACK_IDS: Record<YearGroup, string> = {
  'Year 3': 'y3-u3-sequencing',
  'Year 4': 'y4-u3-logo',
  'Year 5': 'y5-u6-quizzes',
  'Year 6': 'y6-u3-variables',
};

export function getUnitParsonsPuzzle(unit: Unit, yearGroup: YearGroup): UnitParsonsPuzzle {
  if (UNIT_PARSONS_BY_ID[unit.id]) {
    return UNIT_PARSONS_BY_ID[unit.id];
  }
  return UNIT_PARSONS_BY_ID[YEAR_FALLBACK_IDS[yearGroup]] ?? UNIT_PARSONS_BY_ID['y3-u3-sequencing'];
}

/**
 * PRIMM Predict & Variable Trace Challenges for ALL 24 KS2 Units (Years 3–6).
 * Years 3–4 use concrete Predict-the-Output traces; Years 5–6 progress to
 * multi-variable state mutation, boolean filters, formulas, and thresholds.
 */
export const PRIMM_TRACE_BY_UNIT: Record<string, PrimmTraceChallenge> = {
  // YEAR 3 (6 Units)
  'y3-u1-connecting': {
    title: 'PRIMM Predict — Input → Process → Output',
    codeLines: [
      'INPUT  ← press key "A" on keyboard',
      'PROCESS ← computer looks up letter code',
      'OUTPUT → monitor displays "A" on screen',
      'OUTPUT → printer stays idle (not clicked)',
    ],
    question: 'Which output device actually changes when you tap key "A"?',
    variables: ['INPUT', 'OUTPUT'],
    options: [
      'Only the monitor shows "A"; the printer stays idle',
      'Both the monitor and the printer print a full page',
      'The keyboard turns into an output device',
      'Nothing happens until the Wi-Fi router restarts',
    ],
    correctIndex: 0,
    explanation: 'Tapping a keyboard key sends input to the processor, which outputs the character to the monitor only.',
  },
  'y3-u2-animation': {
    title: 'PRIMM Predict — Frame Rate & Smoothness',
    codeLines: [
      'frame_count = 24 pictures',
      'speed = 8 frames per second (fps)',
      'duration = frame_count ÷ speed',
    ],
    question: 'If your stop-frame movie has 24 frames played at 8 frames per second, how long does it last?',
    variables: ['frame_count', 'speed', 'duration'],
    options: [
      '3 seconds (24 ÷ 8 = 3)',
      '8 seconds (1 second per 3 frames)',
      '24 seconds (1 frame per second)',
      '32 seconds (24 + 8)',
    ],
    correctIndex: 0,
    explanation: '24 frames divided by 8 frames each second gives a smooth 3-second animation clip.',
  },
  'y3-u3-sequencing': {
    title: 'PRIMM Predict — Scratch Sequence Order',
    codeLines: [
      'when [green flag] clicked',
      'move (10) steps',
      'turn clockwise (90) degrees',
      'move (10) steps',
    ],
    question: 'Starting facing Right (90°), which direction is the sprite facing after all 4 blocks run?',
    variables: ['steps', 'direction'],
    options: [
      'Facing Down (180°), 20 steps moved',
      'Still facing Right (90°), no turn made',
      'Facing Up (0°) at the starting point',
      'Back at the exact starting coordinate',
    ],
    correctIndex: 0,
    explanation: 'Facing Right (90°) and turning clockwise 90° points the sprite Down (180°), having moved 10 + 10 = 20 steps.',
  },
  'y3-u4-branching': {
    title: 'PRIMM Predict — Branching Tree Path',
    codeLines: [
      'Q1: Does it have horns? → NO',
      'Q2: Does it live in water? → YES',
      'Q3: Does it have a hard shell? → YES',
      'RESULT = ?',
    ],
    question: 'Following the Yes/No answers above, which animal does the branching database identify?',
    variables: ['Q1', 'Q2', 'Q3'],
    options: [
      'Sea Turtle (water, hard shell)',
      'Arabian Oryx (lives on land, horns)',
      'Dolphin (lives in water, smooth skin)',
      'Camel (lives on land, no hard shell)',
    ],
    correctIndex: 0,
    explanation: 'Every Yes/No branch narrows the group until only Sea Turtle matches all three attributes.',
  },
  'y3-u5-dtp': {
    title: 'PRIMM Predict — Poster Orientation & Layout',
    codeLines: [
      'orientation = "Landscape" (wide)',
      'headline_size = 36pt Bold',
      'body_size = 14pt Clear Sans',
      'background = Light Cream, text = Dark Navy',
    ],
    question: 'Why does this layout rule set produce a clear, readable classroom banner?',
    variables: ['orientation', 'headline_size', 'contrast'],
    options: [
      'High contrast and a clear headline guide the eye first',
      'Body text should always be larger than every headline',
      'Landscape pages cannot hold photographs or drawings',
      'Yellow text on a white background reads most clearly',
    ],
    correctIndex: 0,
    explanation: 'Strong dark-on-light contrast and clear size hierarchy make headlines stand out immediately.',
  },
  'y3-u6-events': {
    title: 'PRIMM Predict — Initialisation & Pen Trail',
    codeLines: [
      'when [green flag] clicked',
      '  erase all',
      '  go to x: (0) y: (0)',
      '  pen down',
      '  change x by (50)',
    ],
    question: 'Where does the sprite end up, and what is drawn on the stage?',
    variables: ['x', 'y', 'pen'],
    options: [
      'At x: 50, y: 0 with a drawn line',
      'At x: 0, y: 50 with the pen raised up',
      'At x: -50, y: 0 on an empty stage',
      'The line is erased straight after moving',
    ],
    correctIndex: 0,
    explanation: 'Erase all runs first, then pen down + change x by 50 draws a line rightwards to (50, 0).',
  },

  // YEAR 4 (6 Units)
  'y4-u1-internet': {
    title: 'PRIMM Predict — Routing Across Networks',
    codeLines: [
      'device = "Tablet-07" (School LAN)',
      'destination = "bbc.co.uk" (Web Server)',
      'path_A = School Router → Busy Link (blocked)',
      'path_B = School Router → Backup ISP → Web Server',
    ],
    question: 'What happens to your webpage request when Path A is busy or offline?',
    variables: ['destination', 'router_path'],
    options: [
      'Routers reroute packets along Path B to load the page',
      'The entire World Wide Web shuts down across all countries',
      'The tablet permanently deletes its installed web browser',
      'Only email messages can travel through backup network paths',
    ],
    correctIndex: 0,
    explanation: 'The Internet is a network of interconnected networks—routers dynamically choose Path B if Path A is unavailable.',
  },
  'y4-u2-audio': {
    title: 'PRIMM Predict — Multi-Track Volume Balance',
    codeLines: [
      'Track 1 (Voice Narration)  = 90% volume',
      'Track 2 (Background Music) = 90% volume',
      'Editor lowers Track 2 gain → 20% volume',
    ],
    question: 'How does lowering Track 2 to 20% improve the exported podcast?',
    variables: ['Track 1', 'Track 2'],
    options: [
      'The presenter’s voice stays clear over quiet music',
      'It completely deletes the voice recording on Track 1',
      'It automatically doubles the total length of the podcast',
      'It removes all audio tracks from the exported MP3 file',
    ],
    correctIndex: 0,
    explanation: 'Balancing multi-track gain keeps narration dominant while background music supports the mood.',
  },
  'y4-u3-logo': {
    title: 'PRIMM Trace — Logo Repeat Polygon',
    codeLines: [
      'CS  PD',
      'REPEAT 6 [ FD 80 RT 60 ]',
      'total_turn = 6 × 60°',
    ],
    question: 'Trace the Logo loop. What closed regular shape does the turtle draw?',
    variables: ['sides', 'turn_angle', 'total_turn'],
    options: [
      'A regular Hexagon (6 equal sides)',
      'A regular Square (4 equal sides and corners)',
      'An equilateral Triangle (3 equal sides)',
      'An open straight line with no corners',
    ],
    correctIndex: 0,
    explanation: '6 equal sides with 60° turns sum to 360°, forming a closed regular hexagon.',
  },
  'y4-u4-datalogging': {
    title: 'PRIMM Trace — Sensor Interval Calculation',
    codeLines: [
      'sensor = "Light (Lux)"',
      'interval = every 10 minutes',
      'duration = 60 minutes (1 hour)',
      'readings_at_0_and_60_included = 0, 10, 20, 30, 40, 50, 60',
    ],
    question: 'If the logger starts at 0 minutes and logs every 10 minutes for 1 hour, how many data points are recorded?',
    variables: ['interval', 'duration', 'data_points'],
    options: [
      '7 readings (0 to 60 min)',
      '10 readings saved every second',
      '60 readings saved over one hour',
      '1 single reading saved at the end',
    ],
    correctIndex: 0,
    explanation: 'Counting the starting reading at 0 minutes plus six 10-minute intervals gives 7 logged points.',
  },
  'y4-u5-photo': {
    title: 'PRIMM Predict — Destructive vs Safe Editing',
    codeLines: [
      'original = "corniche_raw.jpg" (saved in Originals folder)',
      'copy = duplicate(original) → "corniche_poster.jpg"',
      'apply Crop + Brightness(+15%) to copy',
    ],
    question: 'Why did the pupil duplicate the file before cropping?',
    variables: ['original', 'copy'],
    options: [
      'The original stays safe to reuse or edit later',
      'Cropping works only on files named "poster" on disk',
      'Duplicating automatically makes the photo twice as bright',
      'Original photos cannot be opened inside a photo editor',
    ],
    correctIndex: 0,
    explanation: 'Working on a copy protects your original photograph from permanent, irreversible edits.',
  },
  'y4-u6-rep-games': {
    title: 'PRIMM Trace — Count-Controlled vs Forever Loop',
    codeLines: [
      'set [pops] to (0)',
      'repeat (4):',
      '  change [pops] by (2)',
      'say [pops]',
    ],
    question: 'What number does the sprite say after the repeat (4) loop finishes?',
    variables: ['pops', 'loop_pass'],
    options: [
      '8 (2 added 4 times: 2, 4, 6, 8)',
      '6 (4 + 2)',
      '2 (loop runs once)',
      'It runs forever and never says anything',
    ],
    correctIndex: 0,
    explanation: 'A count-controlled loop runs an exact number of times: 0 + 2 + 2 + 2 + 2 = 8.',
  },

  // YEAR 5 (6 Units)
  'y5-u1-systems': {
    title: 'PRIMM Trace — Search Engine Ranking Score',
    codeLines: [
      'query = "Qatar Arabian oryx habitat"',
      'Page A: 0 keyword matches, Paid Ad = YES',
      'Page B: 3 keyword matches + 40 trusted museum links',
      'Page C: 1 keyword match + 2 links',
    ],
    question: 'Which organic (non-ad) page ranks #1 in the search index, and why does Page A still appear at the top?',
    variables: ['organic_rank', 'sponsored_slot'],
    options: [
      'Page B ranks #1 organically; Page A is a Paid Ad',
      'Page A ranks #1 organically because paid ads are most accurate',
      'Page C ranks #1 organically because it uses fewer links',
      'Search engines always sort every result alphabetically by URL',
    ],
    correctIndex: 0,
    explanation: 'Organic ranking favours keyword relevance and trusted inbound links (Page B), whereas Paid Ads buy a Sponsored slot.',
  },
  'y5-u2-video': {
    title: 'PRIMM Trace — Video Timeline Duration',
    codeLines: [
      'Clip 1 (Wide Intro) = 12s → trimmed by 4s',
      'Clip 2 (Close-Up Demo) = 15s',
      'Clip 3 (Credits) = 5s',
      'Total_Timeline = Clip 1 + Clip 2 + Clip 3',
    ],
    question: 'After trimming 4 seconds off Clip 1, what is the total runtime of the edited video?',
    variables: ['Clip 1', 'Clip 2', 'Clip 3', 'Total_Timeline'],
    options: [
      '28 seconds (8 + 15 + 5)',
      '32 seconds (trimming does not change length)',
      '20 seconds (15 + 5)',
      '36 seconds (12 + 4 + 15 + 5)',
    ],
    correctIndex: 0,
    explanation: 'Trimming 4 seconds from 12s leaves 8s; 8 + 15 + 5 = 28 seconds total.',
  },
  'y5-u3-physical': {
    title: 'PRIMM Trace Table — Sensor Threshold',
    codeLines: [
      'set [light] to (28)',
      'set [lamp] to ("OFF")',
      'if <(light) < (40)> then',
      '  set [lamp] to ("ON")',
    ],
    question: 'When the light sensor reads 28, what is [lamp] after this check runs?',
    variables: ['light', 'lamp'],
    options: [
      'lamp = "ON" (28 is less than 40)',
      'lamp = "OFF" (28 is greater than 40)',
      'lamp = "40" (threshold replaces lamp)',
      'lamp stays blank',
    ],
    correctIndex: 0,
    explanation: '28 < 40 is TRUE, so the condition triggers and updates [lamp] from "OFF" to "ON".',
  },
  'y5-u4-flatfile': {
    title: 'PRIMM Trace — Flat-File AND Filter',
    codeLines: [
      'Filter: Habitat = "Desert" AND Speed_kmh >= 60',
      'Record 1: Oryx       | Desert | 60 km/h',
      'Record 2: Sand Cat   | Desert | 40 km/h',
      'Record 3: Sailfish   | Ocean  | 110 km/h',
    ],
    question: 'Which record(s) match BOTH conditions of this AND query?',
    variables: ['Habitat', 'Speed_kmh'],
    options: [
      'Only Record 1 (Oryx: Desert AND 60 >= 60)',
      'Records 1 and 2 (both live in the Desert)',
      'Records 1 and 3 (both are >= 60 km/h)',
      'All 3 records match',
    ],
    correctIndex: 0,
    explanation: 'An AND query requires every condition to be TRUE: Oryx is the only record with Desert AND Speed >= 60.',
  },
  'y5-u5-vector': {
    title: 'PRIMM Predict — Vector Layer Stacking (Z-Order)',
    codeLines: [
      'Layer 1 (Back):  Large Blue Circle',
      'Layer 2 (Mid):   Medium Gold Star',
      'Layer 3 (Front): Small White Text "NIS"',
      'Action: Send Layer 3 "To Back"',
    ],
    question: 'What happens visually when the small white text is sent "To Back"?',
    variables: ['Layer 1', 'Layer 2', 'Layer 3'],
    options: [
      'The text hides behind the Blue Circle',
      'The text stretches larger than the Blue Circle shape',
      'All three vector layers merge into a blurry bitmap',
      'The Gold Star layer is deleted automatically on export',
    ],
    correctIndex: 0,
    explanation: 'Sending an object to the back places it underneath solid foreground shapes, hiding it from view.',
  },
  'y5-u6-quizzes': {
    title: 'PRIMM Trace Table — Selection Condition',
    codeLines: [
      'set [score] to (10)',
      'set [answer] to ("Doha")',
      'if <(answer) = ("Doha")> then',
      '  change [score] by (5)',
      'else',
      '  change [score] by (-2)',
    ],
    question: 'Trace the variables line by line. What is the final value of [score]?',
    variables: ['score', 'answer'],
    options: [
      'score = 15 (IF branch ran)',
      'score = 8 (ELSE branch ran)',
      'score = 13 (both branches ran)',
      'score = 5 (score was overwritten)',
    ],
    correctIndex: 0,
    explanation: 'Because answer equals "Doha", ONLY the IF branch runs: 10 + 5 = 15. The ELSE branch is skipped.',
  },

  // YEAR 6 (6 Units)
  'y6-u1-communication': {
    title: 'PRIMM Trace — Packet Reassembly Protocol',
    codeLines: [
      'Arrived: Packet 3/3 ["!"]',
      'Arrived: Packet 1/3 ["Hello "]',
      'Arrived: Packet 2/3 ["Doha"]',
      'Protocol rule: sort by header sequence number',
    ],
    question: 'Even though Packet 3 arrived first, what message does the receiver display?',
    variables: ['packet_id', 'payload'],
    options: [
      '"Hello Doha!" (reassembled in order 1 → 2 → 3)',
      '"!Hello Doha" (displayed in arrival order)',
      'Only Packet 3 is kept; Packets 1 & 2 are dropped',
      'The message fails unless all packets arrive together',
    ],
    correctIndex: 0,
    explanation: 'Packet headers carry sequence numbers so the receiving device reassembles the exact original message regardless of arrival order.',
  },
  'y6-u2-webpage': {
    title: 'PRIMM Trace — Semantic HTML & Accessibility',
    codeLines: [
      '<h1>Eco-Club Doha</h1>',
      '<img src="oryx.jpg" alt="Arabian Oryx in desert">',
      '<a href="projects.html">View Our Projects</a>',
    ],
    question: 'Why is the `alt` attribute on line 2 essential for a high-quality webpage?',
    variables: ['h1', 'alt', 'href'],
    options: [
      'Screen readers read it aloud if the image fails',
      'It makes large photographs download ten times faster',
      'It replaces the need for any hyperlink on line 3',
      'It automatically attaches a Creative Commons licence',
    ],
    correctIndex: 0,
    explanation: 'Descriptive `alt` text ensures visually impaired visitors using screen readers understand every image.',
  },
  'y6-u3-variables': {
    title: 'PRIMM Trace Table — Variable Mutation Loop',
    codeLines: [
      'set [score] to (0)',
      'set [bonus] to (3)',
      'repeat (3):',
      '  change [score] by (bonus)',
      '  change [bonus] by (1)',
    ],
    question: 'Track [score] and [bonus] through all 3 loop passes. What is [score] at the end?',
    variables: ['score', 'bonus'],
    options: [
      'score = 12 (0 + 3 + 4 + 5)',
      'score = 9 (0 + 3 + 3 + 3)',
      'score = 6 (bonus only adds once)',
      'score = 15 (loop runs 4 times)',
    ],
    correctIndex: 0,
    explanation: 'Pass 1: score=3, bonus=4. Pass 2: score=7, bonus=5. Pass 3: score=12, bonus=6. Tracing prevents loop off-by-one bugs!',
  },
  'y6-u4-spreadsheets': {
    title: 'PRIMM Trace Table — Dynamic Formula Recalculation',
    codeLines: [
      'B2 = 4   (Quantity)',
      'C2 = 15  (Unit Price in QAR)',
      'D2 = "=B2*C2"',
      'User updates B2 from 4 to 6',
    ],
    question: 'After changing B2 to 6, what does cell D2 display automatically?',
    variables: ['B2', 'C2', 'D2'],
    options: [
      'D2 = 90 (6 × 15 recalculates live)',
      'D2 = 60 (stays stuck on old total)',
      'D2 = 21 (adds 6 + 15)',
      'D2 = #ERROR!',
    ],
    correctIndex: 0,
    explanation: 'Because D2 uses cell references (=B2*C2) instead of typed numbers (=4*15), changing B2 to 6 recalculates D2 to 90 instantly!',
  },
  'y6-u5-3dmodelling': {
    title: 'PRIMM Trace — 3D CAD Wall Thickness Calculation',
    codeLines: [
      'Outer_Cylinder (Solid) = 60mm diameter',
      'Inner_Cylinder (Hole)  = 50mm diameter (centred)',
      'Action: Group (Solid + Hole)',
      'wall_thickness_each_side = (60 - 50) ÷ 2',
    ],
    question: 'After grouping the centred 50mm Hole inside the 60mm Solid, how thick is the wall on each side?',
    variables: ['Outer_Cylinder', 'Inner_Cylinder', 'wall_thickness'],
    options: [
      '5mm wall on each side',
      '10mm wall around the inner hole',
      '110mm combined outer diameter',
      '0mm — the outer cylinder disappears',
    ],
    correctIndex: 0,
    explanation: '10mm total diameter difference is split evenly across left and right walls, leaving a strong 5mm 3D-printable wall.',
  },
  'y6-u6-sensing': {
    title: 'PRIMM Trace Table — Pedometer Step Counter',
    codeLines: [
      'set [steps] to (8)',
      'repeat (2):',
      '  change [steps] by (1)',
      'if <(steps) >= (10)> then',
      '  set [badge] to ("GOAL")',
    ],
    question: 'After 2 shakes (repeat 2), what are the final values of [steps] and [badge]?',
    variables: ['steps', 'badge'],
    options: [
      'steps = 10, badge = "GOAL"',
      'steps = 9, badge = ""',
      'steps = 10, badge = "" (needs > 10)',
      'steps = 16, badge = "GOAL"',
    ],
    correctIndex: 0,
    explanation: '8 + 1 + 1 = 10. Because the condition is >= (greater than OR equal to 10), 10 >= 10 is TRUE and sets badge to "GOAL"!',
  },
};

export function getPrimmTraceForUnit(unitId: string): PrimmTraceChallenge | null {
  const raw = PRIMM_TRACE_BY_UNIT[unitId];
  if (!raw) return null;
  const shuffled = shuffleQuestionOptionsDeterministic(
    raw.options,
    raw.correctIndex,
    `primm-trace:${unitId}`
  );
  return {
    ...raw,
    options: shuffled.options,
    correctIndex: shuffled.correctIndex,
  };
}
