import type { Unit, YearGroup } from '../types/afl';

/**
 * 24 Unit-Aligned Parsons Block Ordering Puzzles + PRIMM Variable Trace Tables
 * Covers every single KS2 Computing unit (Years 3–6, Terms 1–3) so pupils never
 * see an irrelevant Scratch puzzle during a Databases, Networks, or Media unit!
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

const TONE_AMBER = 'bg-[#FFF8EB] border-[#D98A16] text-[#9A5D0A]';
const TONE_BLUE = 'bg-[#EEF3FF] border-[#2554D4] text-[#1A3DA0]';
const TONE_RED = 'bg-[#FFF1EE] border-[#E04E32] text-[#B2361F]';
const TONE_EMERALD = 'bg-[#ECFBF6] border-[#0F8B6D] text-[#0B6650]';

function makePuzzle(
  prefix: string,
  title: string,
  predictPrompt: string,
  steps: [string, string, string, string],
  scrambledOrder: [number, number, number, number] = [2, 0, 3, 1]
): UnitParsonsPuzzle {
  const tones = [TONE_AMBER, TONE_BLUE, TONE_RED, TONE_EMERALD];
  return {
    title,
    predictPrompt,
    ordered: steps.map((label, idx) => ({
      id: `${prefix}-${idx + 1}`,
      label,
      tone: tones[idx],
    })),
    scrambledOrder,
  };
}

export const UNIT_PARSONS_BY_ID: Record<string, UnitParsonsPuzzle> = {
  // YEAR 3 (6 Units)
  'y3-u1-connecting': makePuzzle(
    'y3u1',
    'Digital Device Flow — Input, Process, Output',
    'Put the 4 steps in order from pressing a key to seeing the photo print across the school network.',
    [
      '1. INPUT: Pupil clicks "Print" on PC-04',
      '2. PROCESS: Computer converts the page into network data',
      '3. SWITCH: School network switch routes data to the printer',
      '4. OUTPUT: Corridor printer prints the poster onto paper',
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
    'Order the blocks so the game sets up first, runs a forever loop, and counts down cleanly.',
    [
      'when [green flag] clicked → go to starting position',
      'repeat (3) → countdown "3… 2… 1… GO!"',
      'forever → glide sprite to random position & wait (1) sec',
      'when sprite clicked → play pop sound & celebrate hit',
    ],
    [2, 0, 3, 1]
  ),

  // YEAR 5 (6 Units)
  'y5-u1-systems': makePuzzle(
    'y5u1',
    'How a Web Search Engine Ranks Results',
    'Order the 4 stages from crawling webpages to showing ranked results to a pupil.',
    [
      'Web crawlers follow hyperlinks to discover pages on the Web',
      'Search engine builds a fast keyword Index of discovered pages',
      'Ranking algorithm scores relevance, links, and page quality',
      'User searches terms and sees top results (checking Ad labels)',
    ],
    [3, 1, 0, 2]
  ),
  'y5-u2-video': makePuzzle(
    'y5u2',
    'Video Filming & Timeline Editing Flow',
    'Put the KS2 film production stages in studio order.',
    [
      'Plan Wide, Mid, and Close-Up shots on a storyboard',
      'Film steady clips with good lighting and clear audio',
      'Import clips to timeline, trim excess, and add smooth transitions',
      'Add title/credits, check pacing, and export final video',
    ],
    [2, 0, 3, 1]
  ),
  'y5-u3-physical': makePuzzle(
    'y5u3',
    'Physical Computing — Condition-Controlled Light',
    'Order the Crumble / micro:bit algorithm so the sensor triggers the LED safely.',
    [
      'Connect battery pack, controller, LED, and light sensor safely',
      'Start forever loop to read sensor continuously',
      'IF <light level < 40> THEN turn Sparkle LED bright amber',
      'ELSE turn LED off to conserve battery power',
    ],
    [2, 3, 0, 1]
  ),
  'y5-u4-flatfile': makePuzzle(
    'y5u4',
    'Flat-File Database — Filtering & Charting',
    'Put the database query steps in order to answer a multi-criteria question.',
    [
      'Check every Record has consistent Fields (text vs numeric)',
      'Sort the table to spot highest and lowest values',
      'Apply an AND filter (e.g., Continent = Asia AND Speed > 60)',
      'Generate a grouped chart from the filtered records',
    ],
    [1, 3, 0, 2]
  ),
  'y5-u5-vector': makePuzzle(
    'y5u5',
    'Vector Drawing — Layered Logo Construction',
    'Order the steps to construct a crisp, scalable vector emblem.',
    [
      'Place basic geometric shapes (circles, rectangles, polygons)',
      'Order layers cleanly (Bring Forward / Send Backward)',
      'Duplicate & align repeated shapes for symmetry',
      'Group all layers together so the logo scales without pixelation',
    ],
    [3, 0, 2, 1]
  ),
  'y5-u6-quizzes': makePuzzle(
    'y5u6',
    'Selection Branch — Quiz Score Checker',
    'Arrange the PRIMM blocks so the quiz asks first, evaluates the condition, and branches cleanly.',
    [
      'ask [What is the capital of Qatar?] and wait',
      'if <(answer) = [Doha]> then',
      '  change [score] by (1) & say [Correct!]',
      'else  say [Good try — the capital is Doha!]',
    ],
    [2, 3, 0, 1]
  ),

  // YEAR 6 (6 Units)
  'y6-u1-communication': makePuzzle(
    'y6u1',
    'Data Packets & Safe Online Collaboration',
    'Order how a large photo travels reliably in packets across the Internet.',
    [
      'Sender splits the file into numbered Data Packets with headers',
      'Routers send packets along the fastest available paths',
      'Receiver checks packet numbers & requests any missing packet',
      'Packets reassemble in exact order to display the complete file',
    ],
    [1, 3, 0, 2]
  ),
  'y6-u2-webpage': makePuzzle(
    'y6u2',
    'Ethical Webpage Creation & Copyright Check',
    'Order the 4 stages to publish a safe, well-structured HTML webpage.',
    [
      'Sketch a clear wireframe & navigation breadcrumb map',
      'Write clean semantic HTML (<h1>, <p>, <img alt="...">)',
      'Add Creative Commons attribution & verify HTTPS links',
      'Preview on desktop & mobile viewports and fix broken links',
    ],
    [2, 0, 3, 1]
  ),
  'y6-u3-variables': makePuzzle(
    'y6u3',
    'Variables & Initialisation — High-Score Game Setup',
    'Order the steps so variables initialise BEFORE the game loop starts, preventing leftover scores.',
    [
      'when [green flag] clicked',
      'set [score] to (0) & set [lives] to (3)',
      'forever: if <touching [Gem]?> change [score] by (1)',
      'if <(lives) = (0)> broadcast [Game Over]',
    ],
    [3, 1, 2, 0]
  ),
  'y6-u4-spreadsheets': makePuzzle(
    'y6u4',
    'Spreadsheet Modelling — Party Budget Formula Flow',
    'Order the steps to build an error-free dynamic budget spreadsheet.',
    [
      'Enter labels and format currency/number cells consistently',
      'Write row formula =B2*C2 and duplicate down with fill handle',
      'Add grand total using =SUM(D2:D8) at the bottom',
      'Test a "What-If" price change & verify totals update automatically',
    ],
    [2, 0, 3, 1]
  ),
  'y6-u5-3dmodelling': makePuzzle(
    'y6u5',
    '3D CAD Modelling — Hollow Nameplate Design',
    'Order the Tinkercad steps to design a 3D-printable hollow pencil holder.',
    [
      'Drag a solid outer cylinder onto the Workplane and size in mm',
      'Place a slightly narrower inner cylinder and switch it to Hole',
      'Use Align tool to centre both shapes & lift Hole 3mm off base',
      'Select both and Group (Ctrl+G) to carve out the hollow interior',
    ],
    [3, 1, 0, 2]
  ),
  'y6-u6-sensing': makePuzzle(
    'y6u6',
    'micro:bit Sensing — Step Counter Algorithm',
    'Order the event-driven sensing logic for a wearable micro:bit step counter.',
    [
      'on start → set [steps] to (0) & show icon [Heart]',
      'on [shake] → change [steps] by (1)',
      'if <(steps) >= (10)> → show string "GOAL!" & play chime',
      'on button [A+B] pressed → reset [steps] to (0)',
    ],
    [2, 0, 3, 1]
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
 * PRIMM Variable Trace Table challenges for Year 5 & Year 6 programming/data units.
 */
export const PRIMM_TRACE_BY_UNIT: Record<string, PrimmTraceChallenge> = {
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
    options: ['score = 15 (IF branch ran)', 'score = 8 (ELSE branch ran)', 'score = 13 (both branches ran)', 'score = 5 (score was overwritten)'],
    correctIndex: 0,
    explanation: 'Because answer equals "Doha", ONLY the IF branch runs: 10 + 5 = 15. The ELSE branch is skipped.',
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
    options: ['lamp = "ON" (28 is less than 40)', 'lamp = "OFF" (28 is greater than 40)', 'lamp = "40" (threshold replaces lamp)', 'lamp stays blank'],
    correctIndex: 0,
    explanation: '28 < 40 is TRUE, so the condition triggers and updates [lamp] from "OFF" to "ON".',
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
    options: ['score = 12 (0 + 3 + 4 + 5)', 'score = 9 (0 + 3 + 3 + 3)', 'score = 6 (bonus only adds once)', 'score = 15 (loop runs 4 times)'],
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
    options: ['D2 = 90 (6 × 15 recalculates live)', 'D2 = 60 (stays stuck on old total)', 'D2 = 21 (adds 6 + 15)', 'D2 = #ERROR!'],
    correctIndex: 0,
    explanation: 'Because D2 uses cell references (=B2*C2) instead of typed numbers (=4*15), changing B2 to 6 recalculates D2 to 90 instantly!',
  },
  'y6-u6-sensing': {
    title: 'PRIMM Trace Table — Compass Bearing Branch',
    codeLines: [
      'set [steps] to (8)',
      'repeat (2):',
      '  change [steps] by (1)',
      'if <(steps) >= (10)> then',
      '  set [badge] to ("GOAL")',
    ],
    question: 'After 2 shakes (repeat 2), what are the final values of [steps] and [badge]?',
    variables: ['steps', 'badge'],
    options: ['steps = 10, badge = "GOAL"', 'steps = 9, badge = ""', 'steps = 10, badge = "" (needs > 10)', 'steps = 16, badge = "GOAL"'],
    correctIndex: 0,
    explanation: '8 + 1 + 1 = 10. Because the condition is >= (greater than OR equal to 10), 10 >= 10 is TRUE and sets badge to "GOAL"!',
  },
};

export function getPrimmTraceForUnit(unitId: string): PrimmTraceChallenge | null {
  return PRIMM_TRACE_BY_UNIT[unitId] ?? null;
}
