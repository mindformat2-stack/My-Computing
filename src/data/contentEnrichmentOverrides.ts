import type {
  BugQuestion,
  ExceedingChallenge,
  GameDataItem,
  SequenceQuestion,
  VisualPreview,
} from '../types/afl';

/**
 * Education Content Specialist Enrichments (Phases 3 & 4):
 * 1. Year 3 Simplified Big Ideas (10–13 words/sentence for ages 7–8 readability)
 * 2. Unit-Matched Visual Stage Previews (closes the 70.8% visual scaffold gap across all 24 units)
 * 3. Progressive 2nd Item Enrichment for 1-item `sequence` and `bug` mastery checks
 * 4. 4th Balanced Distractor for 3-option Exceeding Challenges (lowers random guess chance 33% -> 25%)
 * 5. Safe, No-Account / Built-In Lab Home Guidance for Try-at-Home activities
 */

export const YEAR3_SIMPLIFIED_BIG_IDEAS: Record<string, string> = {
  'y3-u1-l1':
    'A digital device has a tiny computer brain inside. You give an Input, it thinks (Process), and it shows an Output.',
  'y3-u1-l2':
    'Devices use input parts to receive commands and output parts to show results. Changing the program lets one computer do many jobs.',
  'y3-u1-l3':
    'Digital tools help us edit, undo, and share work quickly. Good thinkers pick digital or paper tools depending on the task.',
  'y3-u1-l4':
    'A computer network links devices so they can share files and printers. A Network Switch sits in the middle to pass messages safely.',
  'y3-u1-l5':
    'School networks use both cables and Wi-Fi. A Server stores shared files, while a Wireless Access Point connects tablets without wires.',
  'y3-u1-l6':
    'Every classroom in school links behind the walls into one network. This lets pupils and teachers share printers and files safely.',
  'y3-u2-l1':
    'Cartoons do not really move! They flash dozens of still pictures fast so your brain sees smooth motion.',
  'y3-u2-l2':
    'Stop-frame animation takes one photo at a time. Keep your camera completely still so only your model moves.',
  'y3-u2-l3':
    'Great movies start on paper first. A storyboard plans your beginning, middle, and ending before you film.',
  'y3-u2-l4':
    'Onion skinning shows a faint shadow of your last photo. It helps you move models smoothly and fix bumps.',
  'y3-u2-l5':
    'First takes are rarely perfect! Watch your timeline frame by frame to remove stray hands and fix speed.',
  'y3-u2-l6':
    'Finish your animation by adding clear titles and matching sound. Then export your clip so others can watch it.',
  'y3-u3-l1':
    'Scratch lets you code by snapping colourful blocks together. Yellow starts scripts, blue moves sprites, and pink plays sounds.',
  'y3-u3-l2':
    'Computers wait for your signals. Link different keyboard keys to different sprites to build a musical band.',
  'y3-u3-l3':
    'A sequence is the exact order of steps. Computers read top to bottom, so swapping two blocks changes the result.',
  'y3-u3-l4':
    'Two scripts with the same blocks can act differently in a new order. Programmers trace code step by step to check it.',
  'y3-u3-l5':
    'Good programs look fun too! Purple Looks blocks let sprites switch costumes, glow, and stand on cool backdrops.',
  'y3-u3-l6':
    'It is showcase week! Combine sprites, events, sounds, and costumes to build your own playable instrument.',
  'y3-u4-l1':
    'Computers use a Branching Database just like "Guess Who?". It finds any object using clear Yes or No questions.',
  'y3-u4-l2':
    'Attributes are clear facts like wings, legs, or colour. Good detectives pick attributes that split a group in half.',
  'y3-u4-l3':
    'Digital branching tools draw tree arrows automatically. Your Yes/No questions turn into a fun guessing game.',
  'y3-u4-l4':
    'A balanced tree splits items evenly on both sides. That helps the computer find answers in just two or three clicks.',
  'y3-u4-l5':
    'Engineers sketch a plan before building. Pick six objects, check every question is Yes/No, and test your tree.',
  'y3-u4-l6':
    'Different data tools do different jobs. Pictograms count totals clearly, while branching databases identify one mystery object.',
  'y3-u5-l1':
    'Desktop Publishing mixes clear words and helpful pictures. You see it on book covers, road signs, and party invites.',
  'y3-u5-l2':
    'Digital text works like a magic pen. You can change font, size, and colour anytime without starting again.',
  'y3-u5-l3':
    'Magazines use a ready-made Template every week. Templates give you tidy placeholder boxes and the right page shape.',
  'y3-u5-l4':
    'Now you are the designer! Pair crisp, unstretched photos with bold headlines to build a magazine cover.',
  'y3-u5-l5':
    'Good Layout turns messy work into clean design. Check alignment, balance, and empty space so pages read easily.',
  'y3-u5-l6':
    'Publishers love Desktop Publishing because pages edit and copy cleanly. Hand-made art stays special for personal cards.',
  'y3-u6-l1':
    'Games need steering controls! Link the four arrow keys to Scratch directions: 0° up, 90° right, 180° down, and -90° left.',
  'y3-u6-l2':
    'Shrink your sprite so it fits inside maze walls. Add a Green Flag reset so every player starts at the entrance.',
  'y3-u6-l3':
    'Click "Add Extension" in Scratch to unlock the Pen tool. Your sprite can now draw a colourful trail as it moves.',
  'y3-u6-l4':
    'Upgrade your maze with handy keyboard shortcuts! Let players press R for Red, B for Blue, or E to Erase.',
  'y3-u6-l5':
    'Every real coder finds bugs! Compare what you expected with what happened, then fix one clue at a time.',
  'y3-u6-l6':
    'Welcome to your Year 3 showcase! Combine events, steering, resets, and pen trails to finish your maze game.',
};

/**
 * Default unit-level Visual Stage Previews for lessons that don't declare a bespoke lesson preview.
 * Guarantees 100% of KS2 lessons (144/144) display an authentic visual diagram or code preview.
 */
export const UNIT_DEFAULT_VISUAL_PREVIEWS: Record<string, VisualPreview> = {
  'y3-u1-connecting': {
    kind: 'network',
    title: 'School Device → Switch → Server Flow',
    caption: 'Devices connect through a central Network Switch to reach shared printers and the School Server.',
    nodes: [
      { id: 'pc', label: 'Lab PC', role: 'device' },
      { id: 'sw', label: 'Network Switch', role: 'switch' },
      { id: 'wap', label: 'Classroom WAP', role: 'wap' },
      { id: 'srv', label: 'School Server', role: 'server' },
    ],
    highlightPacket: 'INPUT → PROCESS → OUTPUT',
  },
  'y3-u2-animation': {
    kind: 'media',
    title: 'Stop-Frame Storyboard & Onion Skinning',
    mode: 'storyboard',
    caption: 'Keep the camera still and make tiny changes between frames for smooth 8–12 FPS motion.',
    frames: [
      { label: 'Frame 1 · Start', detail: 'Model stands on left mark. Camera locked still.', badge: '0.0s' },
      { label: 'Frame 2 · Onion Skin', detail: 'Faint ghost shows Frame 1; nudge model 1cm right.', badge: '0.1s' },
      { label: 'Frame 3 · Action', detail: 'Tiny hop upwards; clear hands before tapping capture.', badge: '0.2s' },
    ],
  },
  'y3-u3-sequencing': {
    kind: 'scratch',
    title: 'Top-to-Bottom Sound Sequence',
    caption: 'Yellow Event blocks trigger scripts; blue and pink blocks run cleanly in top-to-bottom order.',
    blocks: [
      { label: 'when [space] key pressed', category: 'event' },
      { label: 'play sound [Note C] until done', category: 'sound' },
      { label: 'next costume', category: 'looks' },
      { label: 'move (10) steps', category: 'motion' },
    ],
  },
  'y3-u4-branching': {
    kind: 'database',
    title: 'Yes/No Branching Classification',
    queryLabel: 'Has Wings? = NO → Lives in Water? = YES',
    caption: 'Every Yes/No attribute splits the remaining group cleanly until only one object matches.',
    columns: ['Animal', 'Has Wings?', 'Lives in Water?', 'Hard Shell?'],
    rows: [
      { cells: ['Desert Falcon', 'Yes', 'No', 'No'], matched: false },
      { cells: ['Sea Turtle', 'No', 'Yes', 'Yes'], matched: true },
      { cells: ['Arabian Camel', 'No', 'No', 'No'], matched: false },
    ],
  },
  'y3-u5-dtp': {
    kind: 'media',
    title: 'Desktop Publishing Poster Layout',
    mode: 'layout',
    caption: 'Pair a bold headline, crisp unstretched photo, and tidy placeholder margins for readability.',
    frames: [
      { label: '1. Headline Box', detail: 'Large high-contrast title (32pt Bold) grabs attention first.', badge: 'TOP' },
      { label: '2. Visual Placeholder', detail: 'Centred photo keeping original proportions (no squashing).', badge: 'MID' },
      { label: '3. Key Details', detail: 'Short bullet facts (When, Where, Who) with clean white space.', badge: 'BASE' },
    ],
  },
  'y3-u6-events': {
    kind: 'scratch',
    title: 'Event-Driven Steering & Pen Initialisation',
    caption: 'Reset position on Green Flag, then steer smoothly using arrow-key events.',
    blocks: [
      { label: 'when green flag clicked', category: 'event' },
      { label: 'go to x: (-180) y: (0)', category: 'motion' },
      { label: 'when [right arrow] key pressed', category: 'event' },
      { label: 'point in direction (90) & move (10) steps', category: 'motion' },
    ],
  },
  'y4-u1-internet': {
    kind: 'network',
    title: 'How the Internet Connects Routers & Web Servers',
    caption: 'The World Wide Web lives on web servers reached through interconnected Internet routers.',
    nodes: [
      { id: 'br', label: 'Browser (Doha)', role: 'device' },
      { id: 'r1', label: 'School Router', role: 'router' },
      { id: 'r2', label: 'Global Routers', role: 'router' },
      { id: 'ws', label: 'Web Server', role: 'server' },
    ],
    highlightPacket: 'HTTPS Request → HTML Webpage',
  },
  'y4-u2-audio': {
    kind: 'media',
    title: 'Multi-Track Podcast Waveform Studio',
    mode: 'waveform',
    caption: 'Layer voice narration clearly above softer background music, trimming silent mistakes.',
    frames: [
      { label: 'Track 1 · Voice', detail: 'Steady peaks at 85% gain; trimmed silent pauses cleanly.', badge: 'MAIN' },
      { label: 'Track 2 · Intro Music', detail: 'Gentle fade-in then lowered to 20% under narration.', badge: 'BG' },
      { label: 'Export · MP3', detail: 'Reviewed with headphones and saved as a shareable audio file.', badge: 'OUT' },
    ],
  },
  'y4-u3-logo': {
    kind: 'logo',
    title: 'Count-Controlled Regular Hexagon (360° ÷ 6)',
    caption: 'Notice how REPEAT 6 [FD 60 RT 60] totals 360° and closes the shape cleanly.',
    targetSides: 6,
    actualAngle: 60,
    repeatCount: 6,
    stepLength: 48,
  },
  'y4-u4-datalogging': {
    kind: 'database',
    title: 'Classroom Light & Sound Data Logger Table',
    queryLabel: 'Sensor Interval = Every 15 mins (Classroom Window)',
    caption: 'Logging readings at fixed intervals reveals clear trends over time.',
    columns: ['Time', 'Light (Lux)', 'Sound (dB)', 'Observation'],
    rows: [
      { cells: ['08:00', '320 Lux', '42 dB', 'Quiet morning arrival'], matched: false },
      { cells: ['12:00', '780 Lux', '68 dB', 'Peak midday sun & group work'], matched: true },
      { cells: ['14:00', '510 Lux', '48 dB', 'Blinds lowered for reading'], matched: false },
    ],
  },
  'y4-u5-photo': {
    kind: 'media',
    title: 'Ethical Photo Editing Pipeline',
    mode: 'layout',
    caption: 'Always duplicate your original photo first, crop purposefully, and label edited images honestly.',
    frames: [
      { label: 'Original Copy', detail: 'Protected backup file kept untouched before editing.', badge: 'SAFE' },
      { label: 'Crop & Tone', detail: 'Removes clutter edges and balances brightness naturally.', badge: 'EDIT' },
      { label: 'Real vs Edited', detail: 'Critical check: could this retouch mislead an audience?', badge: 'ETHICS' },
    ],
  },
  'y4-u6-rep-games': {
    kind: 'scratch',
    title: 'Count-Controlled vs Infinite Game Loops',
    caption: 'Use repeat (N) for fixed countdowns and forever loops for continuous game motion.',
    blocks: [
      { label: 'when green flag clicked', category: 'event' },
      { label: 'repeat (3)', category: 'control' },
      { label: 'say [Ready...] for (1) secs', category: 'looks', indent: 1 },
      { label: 'forever', category: 'control' },
      { label: 'glide (1) secs to [random position]', category: 'motion', indent: 1 },
    ],
  },
  'y5-u1-systems': {
    kind: 'network',
    title: 'Web Crawler → Search Index → Ranked Results',
    caption: 'Search engines index pages ahead of time and rank organic matches separately from paid Ads.',
    nodes: [
      { id: 'cr', label: 'Web Crawler', role: 'device' },
      { id: 'ix', label: 'Keyword Index', role: 'server' },
      { id: 'rk', label: 'Ranking Engine', role: 'router' },
      { id: 'sr', label: 'Results Page', role: 'device' },
    ],
    highlightPacket: 'Query Keywords → Relevance Score',
  },
  'y5-u2-video': {
    kind: 'media',
    title: 'Video Production Storyboard & Timeline',
    mode: 'storyboard',
    caption: 'Combine varied framing (Wide, Mid, Close-Up) and trim pauses cleanly on the editing timeline.',
    frames: [
      { label: 'Shot 1 · Wide', detail: 'Establishes the school eco-garden clearly in daylight.', badge: '0:00–0:08' },
      { label: 'Shot 2 · Close-Up', detail: 'Shows watering sensor reading clearly; steady tripod.', badge: '0:08–0:18' },
      { label: 'Shot 3 · Outro', detail: 'Clean fade transition into credits and team names.', badge: '0:18–0:25' },
    ],
  },
  'y5-u3-physical': {
    kind: 'microbit',
    title: 'Condition-Controlled Smart Light Controller',
    caption: 'A forever loop continuously checks the light sensor threshold so the LED reacts automatically.',
    sensorBadge: 'Light Sensor = 28 (< 40)',
    ledMatrix: [
      [0, 1, 1, 1, 0],
      [1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1],
      [0, 1, 1, 1, 0],
      [0, 0, 1, 0, 0],
    ],
    codeSnippet: [
      'forever:',
      '  if light_level < 40:',
      '    set Sparkle LED → Amber ON',
      '  else:',
      '    set Sparkle LED → OFF',
    ],
  },
  'y5-u4-flatfile': {
    kind: 'database',
    title: 'Flat-File Database Multi-Criteria Query',
    queryLabel: 'Habitat = "Desert" AND Top Speed >= 60 km/h',
    caption: 'Records are rows and Fields are columns. An AND filter shows only rows meeting BOTH rules.',
    columns: ['Animal (Field)', 'Habitat', 'Top Speed', 'Diet'],
    rows: [
      { cells: ['Arabian Oryx', 'Desert', '60 km/h', 'Herbivore'], matched: true },
      { cells: ['Sand Cat', 'Desert', '40 km/h', 'Carnivore'], matched: false },
      { cells: ['Peregrine Falcon', 'Sky / Coast', '320 km/h', 'Carnivore'], matched: false },
    ],
  },
  'y5-u5-vector': {
    kind: 'media',
    title: 'Layered Scalable Vector Construction',
    mode: 'vector',
    caption: 'Vector drawings build objects from mathematical paths and layers—scaling crisply at any size.',
    frames: [
      { label: 'Layer 1 · Base Shield', detail: 'Navy polygon with clean stroke; stays sharp at 400% zoom.', badge: 'BACK' },
      { label: 'Layer 2 · Inner Crest', detail: 'Aligned geometric circle + duplicated symmetric stars.', badge: 'MID' },
      { label: 'Group (Ctrl+G)', detail: 'Locks all shapes together so the logo moves as one object.', badge: 'GROUP' },
    ],
  },
  'y5-u6-quizzes': {
    kind: 'scratch',
    title: 'Selection Branch (IF … THEN … ELSE)',
    caption: 'The computer checks the condition once and follows either the THEN branch or the ELSE branch.',
    blocks: [
      { label: 'ask [What is the capital of Qatar?] and wait', category: 'sensing' },
      { label: 'if <(answer) = [Doha]> then', category: 'control' },
      { label: 'say [Correct!] for (2) secs', category: 'looks', indent: 1 },
      { label: 'else', category: 'control' },
      { label: 'say [Good try — it is Doha!] for (2) secs', category: 'looks', indent: 1 },
    ],
  },
  'y6-u1-communication': {
    kind: 'network',
    title: 'DNS Lookup & Numbered Packet Routing',
    caption: 'DNS converts domain names to IP addresses, and routers guide numbered packets across the Internet.',
    nodes: [
      { id: 'dns', label: 'DNS Server', role: 'server' },
      { id: 'r1', label: 'Local Router', role: 'router' },
      { id: 'r2', label: 'Core Router', role: 'router' },
      { id: 'dst', label: 'Cloud Doc Server', role: 'server' },
    ],
    highlightPacket: 'Header [IP + Packet 2/4] | Payload [Text]',
  },
  'y6-u2-webpage': {
    kind: 'html',
    title: 'Semantic HTML & Accessible Webpage Structure',
    caption: 'Clean headings, alt text, hyperlinks, and Creative Commons credit build ethical webpages.',
    codeLines: [
      '<h1>Doha Eco-Inventors</h1>',
      '<p>Our Year 6 solar design project.</p>',
      '<img src="solar.jpg" alt="Solar fan model">',
      '<a href="credits.html">Photo Credits (CC-BY)</a>',
    ],
    renderedHeading: 'Doha Eco-Inventors',
    renderedBody: 'Our Year 6 solar design project. (Image alt: Solar fan model)',
    linkLabel: 'Photo Credits (CC-BY)',
  },
  'y6-u3-variables': {
    kind: 'scratch',
    title: 'Initialised Game State Variables',
    caption: 'Always initialise variables on Green Flag before the main game loop mutates them.',
    blocks: [
      { label: 'when green flag clicked', category: 'event' },
      { label: 'set [score] to (0)', category: 'variable' },
      { label: 'set [lives] to (3)', category: 'variable' },
      { label: 'forever', category: 'control' },
      { label: 'if <touching [Star]?> then change [score] by (1)', category: 'control', indent: 1 },
    ],
  },
  'y6-u4-spreadsheets': {
    kind: 'spreadsheet',
    title: 'Dynamic Budget Model (QAR)',
    caption: 'Cell references (=B2*C2 and =SUM) recalculate totals automatically whenever quantities change.',
    columns: ['A · Item', 'B · Qty', 'C · Unit (QAR)', 'D · Total (QAR)'],
    formulaBar: { cellRef: 'D4', formula: '=SUM(D2:D3)' },
    rows: [
      { rowNum: 2, cells: ['Reusable Bottles', '12', '15', '180'] },
      { rowNum: 3, cells: ['Seed Packets', '10', '8', '80'] },
      { rowNum: 4, cells: ['Grand Total', '', '', '260'], highlightCol: 3 },
    ],
  },
  'y6-u5-3dmodelling': {
    kind: 'media',
    title: '3D CAD Solid + Hole Boolean Construction',
    mode: 'cad3d',
    caption: 'Combine measured Solid shapes with aligned Hole cutouts in millimetres before 3D printing.',
    frames: [
      { label: '1. Solid Body', detail: 'Outer cylinder 60mm × 60mm × 80mm on Workplane.', badge: 'SOLID' },
      { label: '2. Elevated Hole', detail: 'Inner 50mm cylinder switched to Hole & lifted 4mm off base.', badge: 'HOLE' },
      { label: '3. Group (Ctrl+G)', detail: 'Carves a smooth hollow mug with strong 5mm walls.', badge: 'CAD' },
    ],
  },
  'y6-u6-sensing': {
    kind: 'microbit',
    title: 'micro:bit Accelerometer Step Counter',
    caption: 'The accelerometer fires on [shake], increments [steps], and checks the >= 10 goal threshold.',
    sensorBadge: 'Accelerometer · Steps = 10',
    ledMatrix: [
      [0, 1, 0, 1, 0],
      [1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1],
      [0, 1, 1, 1, 0],
      [0, 0, 1, 0, 0],
    ],
    codeSnippet: [
      'on start: set [steps] to (0)',
      'on [shake]: change [steps] by (1)',
      'if <(steps) >= (10)>: show icon [Heart]',
    ],
  },
};

const UNIT_EXTRA_SEQUENCE: Record<string, Omit<SequenceQuestion, 'id'>> = {
  'y3-u1-connecting': {
    prompt: 'Order how a tablet joins the school network and saves a picture safely:',
    steps: [
      'Tablet connects wirelessly to the classroom Wireless Access Point (WAP)',
      'WAP passes the file through the school Network Switch',
      'School Server saves the file in the pupil’s folder',
      'Monitor shows "Saved successfully" on screen',
    ],
    hint: 'Start at the classroom tablet and follow the path to the School Server.',
    explanation: 'Wireless devices connect via a WAP, route through the Switch, and store shared files on the Server.',
  },
  'y3-u2-animation': {
    prompt: 'Put these animation review & export steps in the best order:',
    steps: [
      'Play back the full sequence at 8–10 frames per second',
      'Spot and delete any accidental frame showing a hand',
      'Add a clear title card and matching sound effect',
      'Export the finished clip so the class can watch it',
    ],
    hint: 'Always watch and fix mistakes before exporting your final movie.',
    explanation: 'Reviewing and deleting unwanted frames before export keeps animations smooth and polished.',
  },
  'y3-u3-sequencing': {
    prompt: 'Order these Scratch blocks so the sprite resets, plays a note, and says "Bravo!":',
    steps: [
      'when [green flag] clicked',
      'go to x: (0) y: (0)',
      'play sound [Piano C] until done',
      'say [Bravo!] for (2) secs',
    ],
    hint: 'Every Scratch script starts with a yellow Event hat block at the top.',
    explanation: 'Starting with the Green Flag event and resetting position ensures the sound and greeting run reliably.',
  },
  'y3-u4-branching': {
    prompt: 'Order how to test and fix a newly built Branching Database:',
    steps: [
      'Pick one test object from your list (e.g. Camel)',
      'Start at the top Yes/No question and follow each arrow',
      'Check whether the final branch lands on the exact right object',
      'Edit any unclear question and re-test every branch',
    ],
    hint: 'Testing always starts at the very top question of the tree.',
    explanation: 'Systematic testing from top to bottom catches any broken or ambiguous Yes/No branches.',
  },
  'y3-u5-dtp': {
    prompt: 'Order these steps to polish a classroom event poster:',
    steps: [
      'Set page orientation to Portrait for a wall notice',
      'Type a short, bold headline in the top placeholder',
      'Insert one clear photo without stretching its corners',
      'Check colour contrast and spelling before printing',
    ],
    hint: 'Choose page orientation before placing text and photos.',
    explanation: 'Setting orientation first ensures every text box and image fits cleanly without overlapping.',
  },
  'y3-u6-events': {
    prompt: 'Order the blocks to draw a clean coloured line when pressing the Up Arrow:',
    steps: [
      'when [up arrow] key pressed',
      'point in direction (0)',
      'pen down',
      'move (15) steps',
    ],
    hint: 'Point the sprite upwards (0°) and lower the pen before moving.',
    explanation: 'Setting direction and lowering the pen before moving guarantees the line draws upwards.',
  },
  'y4-u1-internet': {
    prompt: 'Order how to judge whether a webpage fact is reliable:',
    steps: [
      'Check the website URL and author (e.g. museum, BBC, university)',
      'Look for the publication date to confirm the facts are current',
      'Cross-check the same fact on a second trusted website',
      'Decide whether to use the source and note where you found it',
    ],
    hint: 'Always check who wrote the page before trusting or copying facts.',
    explanation: 'Checking author, date, and a second trusted source protects you from online misinformation.',
  },
  'y4-u2-audio': {
    prompt: 'Order these steps to fix background noise and balance a podcast:',
    steps: [
      'Record your script clearly in a quiet room',
      'Select and trim silent gaps at the start and end',
      'Lower background music track volume below the speaker’s voice',
      'Export the mixed podcast as an MP3 file',
    ],
    hint: 'Record cleanly first, then trim and mix volume before exporting.',
    explanation: 'Trimming silence and balancing track volume make podcasts sound clear and professional.',
  },
  'y4-u3-logo': {
    prompt: 'Order the Logo commands to draw a closed equilateral triangle (360° ÷ 3 = 120°):',
    steps: [
      'CS  (Clear Screen)',
      'PD  (Pen Down)',
      'REPEAT 3 [ FD 100 RT 120 ]',
      'PU  (Pen Up)',
    ],
    hint: 'Clear screen and lower the pen before running the REPEAT loop.',
    explanation: '3 sides × 120° turn = 360°, closing the equilateral triangle cleanly.',
  },
  'y4-u4-datalogging': {
    prompt: 'Order the stages to analyse logged temperature data:',
    steps: [
      'Connect the data logger and download the recorded readings',
      'View the readings on a Line Graph over time',
      'Identify the highest peak and lowest trough values',
      'Write a clear conclusion answering your science question',
    ],
    hint: 'Download and graph the readings before drawing conclusions.',
    explanation: 'Visualising logged data points on a line graph makes peaks and trends easy to interpret.',
  },
  'y4-u5-photo': {
    prompt: 'Order these safe steps when creating a composite poster image:',
    steps: [
      'Duplicate the original photo so the master stays untouched',
      'Crop out distracting edges around your main subject',
      'Match brightness and lighting between layered elements',
      'Check whether your edit should be labelled as digitally altered',
    ],
    hint: 'Always protect the original image before making any edits.',
    explanation: 'Working on a copy preserves originals and encourages honest digital citizenship.',
  },
  'y4-u6-rep-games': {
    prompt: 'Order how to build a smooth repeating catch-the-star script:',
    steps: [
      'when [green flag] clicked → set starting size & position',
      'forever → move sprite to a random spot at the top',
      'repeat (15) → change y by (-10) to fall down smoothly',
      'when touching [Catcher] → play chime & hide star',
    ],
    hint: 'Initialise the sprite before starting the forever loop.',
    explanation: 'Combining a forever loop with a count-controlled falling loop creates predictable game motion.',
  },
  'y5-u1-systems': {
    prompt: 'Order the steps a pupil takes to run a smart, safe web search:',
    steps: [
      'Pick 3–4 focused keywords instead of a long full sentence',
      'Scan results and skip "Sponsored / Ad" links at the top',
      'Open a trusted educational site and check its author/date',
      'Summarise the answer in your own words with attribution',
    ],
    hint: 'Start with clear keywords, then evaluate results critically.',
    explanation: 'Focused keywords and critical evaluation avoid clickbait and paid adverts.',
  },
  'y5-u2-video': {
    prompt: 'Order how to edit raw classroom video clips into a crisp documentary:',
    steps: [
      'Import filmed clips into the editing library',
      'Arrange clips on the timeline to match your storyboard',
      'Trim shaky starts/ends and add one consistent transition style',
      'Watch the full preview and export as an MP4 video',
    ],
    hint: 'Import and sequence clips before trimming and exporting.',
    explanation: 'Following a structured timeline workflow prevents jarring jumps and wasted editing time.',
  },
  'y5-u3-physical': {
    prompt: 'Order how a physical controller checks a push-button condition:',
    steps: [
      'Wire the push switch and RGB LED safely to the controller',
      'Place an IF <button pressed> check inside a forever loop',
      'Set the LED to green inside the THEN branch',
      'Test pressing and releasing the button in the simulator first',
    ],
    hint: 'Wire safely and wrap the condition in a forever loop so it keeps checking.',
    explanation: 'Without a forever loop, a physical controller checks the switch only once at power-on.',
  },
  'y5-u4-flatfile': {
    prompt: 'Order the steps to answer a two-condition question in a Flat-File Database:',
    steps: [
      'Open the table and inspect field names and data types',
      'Add Condition 1 (e.g., Habitat = Desert)',
      'Combine with AND + Condition 2 (e.g., Speed >= 60)',
      'Read the filtered records and plot a comparison chart',
    ],
    hint: 'Check the field names before building an AND query.',
    explanation: 'Combining two criteria with AND quickly isolates exact records from large datasets.',
  },
  'y5-u5-vector': {
    prompt: 'Order how to turn separate vector shapes into a neat symmetrical badge:',
    steps: [
      'Draw the base shapes with matching fill and border colours',
      'Use alignment guides to centre shapes accurately',
      'Adjust layer order (Bring to Front / Send to Back)',
      'Select all objects and Group them so they scale cleanly together',
    ],
    hint: 'Align and layer your shapes before grouping them at the end.',
    explanation: 'Grouping after layering locks a vector badge so resizing never shifts parts apart.',
  },
  'y5-u6-quizzes': {
    prompt: 'Order the blocks to ask a quiz question and check an exact match:',
    steps: [
      'ask [Which continent is Qatar in?] and wait',
      'if <(answer) = [Asia]> then',
      '  say [Well done!] & play cheer sound',
      'else  say [Good try — Qatar is in Asia!]',
    ],
    hint: 'You must ask and wait for input before checking the answer condition.',
    explanation: 'The condition evaluates the latest (answer) block and runs exactly one of the two branches.',
  },
  'y6-u1-communication': {
    prompt: 'Order how DNS and IP addresses connect you to a webpage:',
    steps: [
      'User types a readable web address (e.g. bbc.co.uk)',
      'DNS server translates the domain name into a numeric IP address',
      'Routers forward numbered data packets to that IP address',
      'Receiving device reassembles packets in header order',
    ],
    hint: 'DNS lookup happens before packets know which IP address to visit.',
    explanation: 'DNS acts as the Internet’s phonebook, turning names into IP addresses for packet routing.',
  },
  'y6-u2-webpage': {
    prompt: 'Order these quality checks before publishing a Year 6 website:',
    steps: [
      'Verify every heading hierarchy (<h1> then <h2>) is clear',
      'Confirm every image has descriptive alt text and copyright credit',
      'Click every navigation link and breadcrumb to catch broken URLs',
      'Preview on both desktop and mobile screens before publishing',
    ],
    hint: 'Check structure, accessibility/copyright, links, and responsive layout before publishing.',
    explanation: 'Testing accessibility, attribution, links, and mobile responsiveness ensures ethical web design.',
  },
  'y6-u3-variables': {
    prompt: 'Order the variable lifecycle across a complete game session:',
    steps: [
      'Create meaningfully named variables (score, lives)',
      'Initialise score = 0 and lives = 3 on Green Flag',
      'Update variables dynamically during gameplay events',
      'Trigger Game Over cleanly when lives reaches 0',
    ],
    hint: 'Always create and initialise variables before updating them in play.',
    explanation: 'Proper initialisation prevents leftover scores or negative lives from previous plays.',
  },
  'y6-u4-spreadsheets': {
    prompt: 'Order how to build a self-updating class charity budget sheet:',
    steps: [
      'Enter column headings and format currency cells in QAR',
      'Write =B2*C2 in the first row total cell',
      'Drag the Fill Handle down to copy relative references cleanly',
      'Add =SUM(D2:D8) at the bottom and test changing one quantity',
    ],
    hint: 'Write one clean row formula first, then use the Fill Handle before summing.',
    explanation: 'Relative formulas + SUM make spreadsheet models update automatically during What-If tests.',
  },
  'y6-u5-3dmodelling': {
    prompt: 'Order how to verify a 3D model is ready for safe 3D printing:',
    steps: [
      'Orbit around the Workplane from all angles to check floating gaps',
      'Inspect dimensions in millimetres (mm) against your blueprint',
      'Group Solid and Hole parts cleanly so cutouts carve through',
      'Export the finished STL file for slicing',
    ],
    hint: 'Orbit and verify measurements before grouping and exporting.',
    explanation: 'Checking perspective and millimetre measurements prevents failed or collapsed 3D prints.',
  },
  'y6-u6-sensing': {
    prompt: 'Order how to design and test a micro:bit wearable safely:',
    steps: [
      'Choose the right input sensor (accelerometer, compass, or buttons)',
      'Write event and threshold logic in MakeCode blocks',
      'Test edge cases in the on-screen micro:bit Simulator first',
      'Download the compiled HEX firmware file onto the real micro:bit',
    ],
    hint: 'Always test thoroughly in the simulator before flashing firmware.',
    explanation: 'Simulating sensor thresholds catches logic bugs safely before deploying the HEX file.',
  },
};

const UNIT_EXTRA_BUG: Record<string, Omit<BugQuestion, 'id'>> = {
  'y3-u1-connecting': {
    prompt: 'Spot the faulty step in this network printing trace!',
    codeLines: [
      '1. Pupil clicks Print on Lab PC-06',
      '2. Network Switch routes the job toward the corridor printer',
      '3. Monitor prints ink onto paper automatically',
      '4. Corridor printer outputs the finished poster',
    ],
    bugLineIndex: 2,
    reasonOptions: [
      'A monitor displays pictures—only a printer puts ink on paper',
      'Classroom lab computers cannot send print jobs across a switch',
      'Corridor printers work as input devices instead of output devices',
      'School posters can only be printed through a wireless router',
    ],
    correctReasonIndex: 0,
    hint: 'Check which device can actually produce paper output.',
    explanation: 'Monitors are screen output devices; printers handle physical paper output.',
  },
  'y3-u2-animation': {
    prompt: 'Why did this stop-frame animation jump wildly across the screen?',
    codeLines: [
      '1. Place tripod firmly on the desk',
      '2. Take Frame 1 of clay rocket',
      '3. Pick up the tablet and walk closer for Frame 2',
      '4. Play back frames at 8 FPS',
    ],
    bugLineIndex: 2,
    reasonOptions: [
      'Moving the camera shakes the whole scene and breaks consistency',
      'Playing frames at 8 FPS is far too fast for stop-frame cartoons',
      'Small clay models cannot be photographed cleanly on a desk',
      'Tablets should never be held steady on a classroom tripod',
    ],
    correctReasonIndex: 0,
    hint: 'Which line broke the golden rule of stop-frame consistency?',
    explanation: 'The camera must stay locked still while only the character moves slightly each frame.',
  },
  'y3-u3-sequencing': {
    prompt: 'Why does the sprite say "All done!" BEFORE playing the song?',
    codeLines: [
      '1. when [green flag] clicked',
      '2. say [All done!] for (2) secs',
      '3. play sound [Drum Loop] until done',
      '4. next costume',
    ],
    bugLineIndex: 1,
    reasonOptions: [
      'Line 2 sits above Line 3 and scripts run strictly top to bottom',
      'Yellow green flag event blocks cannot trigger pink sound blocks',
      'Purple costume blocks must always be placed before event blocks',
      'Scratch always skips say blocks whenever a sound block exists',
    ],
    correctReasonIndex: 0,
    hint: 'Read the lines in order from 1 to 4.',
    explanation: 'Moving the "All done!" block below the sound block fixes the sequence order.',
  },
  'y3-u4-branching': {
    prompt: 'Spot the broken question in this branching database!',
    codeLines: [
      '1. Q1: Does it have four legs? (Yes / No)',
      '2. Q2: What colour is its fur?',
      '3. Q3: Does it live in the desert? (Yes / No)',
      '4. Result: Arabian Oryx',
    ],
    bugLineIndex: 1,
    reasonOptions: [
      'Line 2 is not a clear Yes/No question for a binary split',
      'Line 1 cannot count how many legs a desert animal has',
      'Line 3 needs to ask three different questions at the same time',
      'Digital branching trees cannot classify animals from the desert',
    ],
    correctReasonIndex: 0,
    hint: 'Can you answer every question with only YES or NO?',
    explanation: 'Branching databases require binary Yes/No questions like "Is its fur white?".',
  },
  'y3-u5-dtp': {
    prompt: 'Find the desktop publishing design bug that ruins readability!',
    codeLines: [
      '1. Orientation: Portrait poster',
      '2. Headline: 36pt Bold Dark Navy',
      '3. Body Text: Pale Yellow 8pt on a White background',
      '4. Image: Centred school eco-club photo',
    ],
    bugLineIndex: 2,
    reasonOptions: [
      'Pale yellow 8pt text on white is too faint and tiny to read',
      'Portrait page orientation never works well for school wall posters',
      'Dark navy headlines cannot be printed clearly on white paper',
      'Classroom event posters should never include any photographs',
    ],
    correctReasonIndex: 0,
    hint: 'Check font size and colour contrast.',
    explanation: 'Clear dark text at a readable size (12–16pt) ensures everyone can read your poster.',
  },
  'y3-u6-events': {
    prompt: 'Why does the sprite keep starting inside the maze wall when a new game begins?',
    codeLines: [
      '1. when [green flag] clicked',
      '2. set pen color to [blue]',
      '3. // Missing go to start (x: -180, y: 0)',
      '4. pen down',
    ],
    bugLineIndex: 2,
    reasonOptions: [
      'Initialisation is missing so the sprite never resets to start',
      'Setting the pen colour to blue pulls sprites into maze walls',
      'Green flag event blocks cannot work alongside pen extensions',
      'Pen down blocks must always snap above the yellow event hat',
    ],
    correctReasonIndex: 0,
    hint: 'What reset block should always run on Green Flag?',
    explanation: 'Initialising coordinates (go to x, y) ensures every game begins cleanly at the entrance.',
  },
  'y4-u1-internet': {
    prompt: 'Spot the unsafe conclusion in this webpage reliability check!',
    codeLines: [
      '1. Check the URL spelling and padlock symbol',
      '2. Read the "About Us" author details',
      '3. Trust the claim immediately because it has shiny graphics',
      '4. Cross-check the fact with a second reliable site',
    ],
    bugLineIndex: 2,
    reasonOptions: [
      'Shiny graphics never prove a webpage fact is trustworthy',
      'Checking URL spelling is unnecessary when using a school tablet',
      'Reliable educational websites never include an About Us page',
      'Cross-checking information on two websites is not allowed',
    ],
    correctReasonIndex: 0,
    hint: 'Does looking professional guarantee a webpage is true?',
    explanation: 'Reliability comes from verified authorship and evidence, never visual polish alone.',
  },
  'y4-u2-audio': {
    prompt: 'Why can listeners barely hear the student presenter in this podcast mix?',
    codeLines: [
      '1. Track 1 (Voice Narration): Volume set to 25%',
      '2. Track 2 (Drums Music): Volume set to 100%',
      '3. Trim silent gaps at start of Track 1',
      '4. Export mixed audio as MP3',
    ],
    bugLineIndex: 1,
    reasonOptions: [
      'Music at 100% drowns out the quiet voice narration track',
      'Trimming silent pauses automatically deletes the presenter voice',
      'Exported MP3 audio files can only store instrumental music tracks',
      'Narration tracks should always be muted before final export',
    ],
    correctReasonIndex: 0,
    hint: 'Compare the volume levels on Track 1 and Track 2.',
    explanation: 'Keeping voice around 80–90% and background music near 15–25% ensures crisp narration.',
  },
  'y4-u3-logo': {
    prompt: 'Why did this Logo script fail to close a regular pentagon (5 sides)?',
    codeLines: [
      '1. CS',
      '2. PD',
      '3. REPEAT 5 [ FD 80 RT 90 ]',
      '4. PU',
    ],
    bugLineIndex: 2,
    reasonOptions: [
      '5 × 90° is 450°—a regular pentagon needs RT 72 (360 ÷ 5)',
      'The Pen Down command must always run after the REPEAT loop',
      'FD 80 is far too short to draw a five-sided polygon cleanly',
      'Logo turtles cannot draw shapes with an odd number of sides',
    ],
    correctReasonIndex: 0,
    hint: 'Divide 360° by 5 sides to check the turn angle!',
    explanation: 'Closed regular polygons turn 360° total: 360 ÷ 5 = 72° per corner.',
  },
  'y4-u4-datalogging': {
    prompt: 'Spot the scientific error in this classroom light investigation!',
    codeLines: [
      '1. Question: Which room is brightest at midday?',
      '2. Place Logger A by the open window in Room 1',
      '3. Hide Logger B inside a closed cupboard in Room 2',
      '4. Compare Lux readings at 12:00',
    ],
    bugLineIndex: 2,
    reasonOptions: [
      'Hiding Logger B in a cupboard makes the comparison unfair',
      'Lux units measure background sound levels rather than light',
      'Midday at 12:00 is too late to measure natural room brightness',
      'Digital data loggers cannot compare readings across two rooms',
    ],
    correctReasonIndex: 0,
    hint: 'Is this a fair comparison between Room 1 and Room 2?',
    explanation: 'Fair scientific logging keeps placement and interval identical so results compare fairly.',
  },
  'y4-u5-photo': {
    prompt: 'Find the mistake that caused this pupil to lose their original class photo forever!',
    codeLines: [
      '1. Open class_trip_original.jpg',
      '2. Crop tightly to one corner and apply Heavy Blur',
      '3. Click Save (overwriting class_trip_original.jpg without a backup)',
      '4. Close the photo editor',
    ],
    bugLineIndex: 2,
    reasonOptions: [
      'Overwriting without a copy permanently destroys the original',
      'Cropping tools only function properly on PNG image formats',
      'Closing a photo editor automatically restores cropped images',
      'Applying a heavy blur filter only renames the saved file',
    ],
    correctReasonIndex: 0,
    hint: 'What should you always do before saving edits over an original file?',
    explanation: 'Use "Save As" or duplicate the file first so the untouched original is always safe.',
  },
  'y4-u6-rep-games': {
    prompt: 'Why did the sprite stop moving after only 1 step instead of patrolling continuously?',
    codeLines: [
      '1. when [green flag] clicked',
      '2. move (10) steps',
      '3. if on edge, bounce',
      '4. // Missing forever loop around lines 2–3',
    ],
    bugLineIndex: 3,
    reasonOptions: [
      'Without a forever loop, lines 2–3 run once and then stop',
      'Sprites cannot bounce off edges unless they have ten costumes',
      'Green flag event hats automatically repeat every block forever',
      'The move 10 steps block only works inside arrow-key scripts',
    ],
    correctReasonIndex: 0,
    hint: 'How many times do lines 2 and 3 execute without a loop?',
    explanation: 'Wrapping movement and edge-bounce inside a forever loop creates continuous game patrol.',
  },
  'y5-u1-systems': {
    prompt: 'Spot the flaw in how this pupil evaluated a search results page!',
    codeLines: [
      '1. Search keywords: "solar energy Qatar"',
      '2. Ignore the word "Sponsored" on Result #1',
      '3. Click Result #1 assuming it must be the most accurate science source',
      '4. Skip checking the author or date',
    ],
    bugLineIndex: 1,
    reasonOptions: [
      'Sponsored links are paid ads rather than top organic sources',
      'Typing the word Qatar breaks how search indexes rank pages',
      'Web search engines never display paid adverts on science terms',
      'The very first search result is always verified by teachers',
    ],
    correctReasonIndex: 0,
    hint: 'What does the "Sponsored" label tell you?',
    explanation: 'Always distinguish paid Sponsored adverts from organically ranked trustworthy sources.',
  },
  'y5-u2-video': {
    prompt: 'Why was this student video difficult for viewers to follow?',
    codeLines: [
      '1. Plan 3 clear storyboard shots',
      '2. Film steady clips with clear narration',
      '3. Add 12 flashing spin transitions and loud sirens over the voice',
      '4. Export final video clip',
    ],
    bugLineIndex: 2,
    reasonOptions: [
      'Flashing transitions and sirens distract from the voice track',
      'Good classroom storyboards should never plan three short shots',
      'Holding the camera steady makes video edits harder to watch',
      'Exporting an MP4 clip automatically adds loud siren effects',
    ],
    correctReasonIndex: 0,
    hint: 'Which editing choice harms audience experience?',
    explanation: 'Clean cuts, subtle transitions, and balanced audio keep viewers focused on your message.',
  },
  'y5-u3-physical': {
    prompt: 'Why does the night-light LED NEVER turn on when the room gets dark?',
    codeLines: [
      '1. on start:',
      '2. if <(light level) < (40)> then',
      '3.   turn Sparkle LED [ON]',
      '4. // Missing forever loop around the IF check',
    ],
    bugLineIndex: 3,
    reasonOptions: [
      'On start checks the sensor only once instead of in a loop',
      'The number 40 is not a valid light threshold for controllers',
      'Programmable Sparkle LEDs only respond to loud sound sensors',
      'Selection IF blocks cannot turn physical LED outputs on',
    ],
    correctReasonIndex: 0,
    hint: 'When does "on start" run?',
    explanation: 'Placing the IF condition inside a forever loop makes the microcontroller react whenever light drops.',
  },
  'y5-u4-flatfile': {
    prompt: 'Why did this database filter return ZERO desert animals even though Oryx lives in the desert?',
    codeLines: [
      '1. Dataset: Arabian Wildlife (12 records)',
      '2. Field: Habitat = "Desert"',
      '3. Combine with AND: Habitat = "Ocean"',
      '4. Run Filter Query',
    ],
    bugLineIndex: 2,
    reasonOptions: [
      'AND requires both Desert and Ocean at once—use OR instead',
      'Flat-file databases cannot filter text fields like Habitat',
      'Twelve animal records is too small a table to run queries',
      'Combining criteria with AND always returns every single row',
    ],
    correctReasonIndex: 0,
    hint: 'Can one record have Habitat equal to BOTH Desert and Ocean at the same time?',
    explanation: 'Use OR when you want records matching either category; AND requires both simultaneously.',
  },
  'y5-u5-vector': {
    prompt: 'Why did the pupil’s emblem turn blurry and jagged when printed on a large hall banner?',
    codeLines: [
      '1. Design crisp shapes in a vector drawing app',
      '2. Align and group all vector layers cleanly',
      '3. Export as a tiny 64×64 pixel bitmap and stretch it 10× bigger',
      '4. Print onto a 2-metre banner',
    ],
    bugLineIndex: 2,
    reasonOptions: [
      'Stretching a tiny bitmap loses scalable vector sharpness',
      'Grouping vector layers together always blurs shape borders',
      'Using alignment guides lowers the final print resolution',
      'Large school hall banners cannot print crisp vector artwork',
    ],
    correctReasonIndex: 0,
    hint: 'What happens when a small bitmap is stretched?',
    explanation: 'Exporting as scalable SVG/PDF vector artwork preserves razor-sharp edges at any size.',
  },
  'y5-u6-quizzes': {
    prompt: 'Why does this quiz award +1 point EVEN when the player types a wrong answer?',
    codeLines: [
      '1. ask [2 + 2 = ?] and wait',
      '2. if <(answer) = (4)> then say [Correct!]',
      '3. else say [Try again!]',
      '4. change [score] by (1)  // Placed outside the IF branch!',
    ],
    bugLineIndex: 3,
    reasonOptions: [
      'Line 4 sits outside the IF branch so it runs on every answer',
      'Scratch cannot compare numeric values inside an IF condition',
      'Running an ELSE branch automatically adds one point to score',
      'Ask and wait blocks cannot store numbers typed by the player',
    ],
    correctReasonIndex: 0,
    hint: 'Check whether Line 4 is indented inside THEN or running unconditionally after ELSE.',
    explanation: 'Move `change [score] by (1)` inside the THEN branch so only correct answers score points.',
  },
  'y6-u1-communication': {
    prompt: 'Spot the privacy bug in this shared cloud presentation!',
    codeLines: [
      '1. Create a Year 6 Science slides deck in the cloud',
      '2. Share edit access with your 3 group teammates',
      '3. Paste everyone’s home addresses and phone numbers on Slide 1 with Public Link ON',
      '4. Add Creative Commons citations on the final slide',
    ],
    bugLineIndex: 2,
    reasonOptions: [
      'Never publish private addresses or numbers on a public link',
      'Cloud presentations cannot be edited by three group teammates',
      'Adding Creative Commons citations breaks online privacy rules',
      'Title slides in cloud decks should only ever contain pictures',
    ],
    correctReasonIndex: 0,
    hint: 'Which line exposes personal data publicly?',
    explanation: 'Protect personal data by restricting cloud permissions and never publishing private contact details.',
  },
  'y6-u2-webpage': {
    prompt: 'Spot the broken HTML tag that stops this webpage heading from closing properly!',
    codeLines: [
      '1. <h1>Welcome to NIS Eco-Club<h1>',
      '2. <p>We build smart recycling solutions.</p>',
      '3. <img src="garden.jpg" alt="School garden">',
      '4. <a href="tips.html">Eco Tips</a>',
    ],
    bugLineIndex: 0,
    reasonOptions: [
      'Line 1 lacks a closing slash—it should end with </h1>',
      'Paragraph tags on Line 2 should never use a closing </p> tag',
      'Image tags on Line 3 should always omit the alt attribute',
      'Hyperlink URLs on Line 4 cannot link to other .html pages',
    ],
    correctReasonIndex: 0,
    hint: 'Compare the closing tag on Line 1 with the closing tag on Line 2.',
    explanation: 'HTML closing tags always include a forward slash (`</h1>`) to tell the browser where the element ends.',
  },
  'y6-u3-variables': {
    prompt: 'Why is the player’s score ALWAYS stuck at 0 no matter how many stars they collect?',
    codeLines: [
      '1. when [green flag] clicked',
      '2. forever:',
      '3.   set [score] to (0)',
      '4.   if <touching [Star]?> then change [score] by (1)',
    ],
    bugLineIndex: 2,
    reasonOptions: [
      'Set score to 0 inside forever wipes the score every frame',
      'Touching Star sensing blocks cannot update game variables',
      'Green flag scripts cannot run forever loops in Scratch games',
      'Game score variables must always start at 100 instead of 0',
    ],
    correctReasonIndex: 0,
    hint: 'Where should `set [score] to (0)` be placed relative to `forever`?',
    explanation: 'Place initialisation ONCE above the forever loop so points accumulate during gameplay.',
  },
  'y6-u4-spreadsheets': {
    prompt: 'Why did cell D2 stay stuck at 60 QAR when the pupil changed Quantity (B2) from 4 to 8?',
    codeLines: [
      '1. B2 = 8  (Quantity updated from 4)',
      '2. C2 = 15 (Unit Price in QAR)',
      '3. D2 = "=4*15"  (Hard-coded numbers instead of cell refs)',
      '4. D5 = "=SUM(D2:D4)"',
    ],
    bugLineIndex: 2,
    reasonOptions: [
      'D2 uses fixed numbers (=4*15) instead of cell refs (=B2*C2)',
      'SUM functions cannot add up columns formatted in currency',
      'Spreadsheets require clearing the whole sheet before editing',
      'Spreadsheet multiplication uses the letter X instead of *',
    ],
    correctReasonIndex: 0,
    hint: 'Look closely at what is typed inside cell D2.',
    explanation: 'Using cell references (`=B2*C2`) makes spreadsheets recalculate automatically whenever inputs change.',
  },
  'y6-u5-3dmodelling': {
    prompt: 'Why did the 3D-printed pencil cup come out completely solid instead of hollow?',
    codeLines: [
      '1. Place outer 60mm Solid cylinder on Workplane',
      '2. Place inner 50mm cylinder centred inside and lift 4mm',
      '3. Leave inner cylinder set to SOLID instead of HOLE',
      '4. Select both and press Group (Ctrl+G)',
    ],
    bugLineIndex: 2,
    reasonOptions: [
      'Grouping two Solids merges them—set the inner shape to Hole',
      'Lifting an inner cylinder by 4mm deletes the outer cylinder',
      'Sixty-millimetre cylinders cannot be grouped in 3D CAD apps',
      'The Group shortcut (Ctrl+G) only works on square cube shapes',
    ],
    correctReasonIndex: 0,
    hint: 'What shape mode carves empty space when grouped?',
    explanation: 'Switching the inner shape to Hole before grouping subtracts it to create a hollow cavity.',
  },
  'y6-u6-sensing': {
    prompt: 'Why does the micro:bit step counter stay stuck at 1 even after 20 shakes?',
    codeLines: [
      '1. on start → set [steps] to (0)',
      '2. on [shake] → set [steps] to (1)',
      '3. show number (steps)',
      '4. on button [A+B] → set [steps] to (0)',
    ],
    bugLineIndex: 1,
    reasonOptions: [
      'Line 2 overwrites steps with 1 instead of changing it by 1',
      'Line 1 should initialise the step counter to 10 on start',
      'Show number blocks cannot display numbers larger than one',
      'Pressing buttons A+B resets automatically after every shake',
    ],
    correctReasonIndex: 0,
    hint: 'Compare SET vs CHANGE on a counter variable!',
    explanation: '`set` replaces the variable with 1 every time; `change by (1)` increments the count on each shake.',
  },
};

const FOURTH_OPTION_BY_UNIT: Record<string, string> = {
  'y3-u1-connecting': 'Unplug every device and switch off the classroom monitor',
  'y3-u2-animation': 'Delete all earlier frames and shake the camera gently',
  'y3-u3-sequencing': 'Hide the sprite completely so no script can run',
  'y3-u4-branching': 'Mix every object back into one single unsorted pile',
  'y3-u5-dtp': 'Shrink all headings down to 6pt and remove margins',
  'y3-u6-events': 'Remove the Green Flag block so the maze never resets',
  'y4-u1-internet': 'Turn off the school router so packets stay offline',
  'y4-u2-audio': 'Mute the main voice track before exporting the podcast',
  'y4-u3-logo': 'Erase the screen after every single forward step',
  'y4-u4-datalogging': 'Guess the measurements without using any digital sensor',
  'y4-u5-photo': 'Overwrite the untouched original file with a blurred crop',
  'y4-u6-rep-games': 'Replace every game loop with a single stop-all block',
  'y5-u1-systems': 'Click only paid Sponsored adverts without checking sources',
  'y5-u2-video': 'Skip storyboarding and add rapid flashing effects to every clip',
  'y5-u3-physical': 'Disconnect the sensor so the controller ignores input readings',
  'y5-u4-flatfile': 'Delete non-matching records manually instead of filtering',
  'y5-u5-vector': 'Save as a tiny pixelated bitmap and stretch it ten times larger',
  'y5-u6-quizzes': 'Skip the condition check and award points for every input',
  'y6-u1-communication': 'Share private home details publicly with all permissions open',
  'y6-u2-webpage': 'Publish unfinished pages without checking links or copyright',
  'y6-u3-variables': 'Reset the variable back to zero inside the forever loop',
  'y6-u4-spreadsheets': 'Type fixed calculator totals instead of dynamic cell formulas',
  'y6-u5-3dmodelling': 'Skip millimetre checks and merge two solids without a Hole',
  'y6-u6-sensing': 'Flash untested code without checking thresholds in the simulator',
};

/**
 * Bespoke second-occurrence sequence & bug challenges for units that have two
 * sequence or two bug lessons — guarantees 0 duplicate check-in prompts across all 144 lessons,
 * and embeds 2026–2027 Upper KS2 AI Literacy & Digital Citizenship checks.
 */
const LESSON_EXTRA_SEQUENCE: Record<string, Omit<SequenceQuestion, 'id'>> = {
  'y3-u6-l6': {
    prompt: 'Order these final testing steps before showcasing your Year 3 Scratch maze project:',
    steps: [
      'Click the Green Flag to verify the sprite resets cleanly to the entrance',
      'Test all four arrow keys and pen colour shortcuts around every turn',
      'Fix any wall-bumping or pen-reset bug one step at a time',
      'Invite a classmate to playtest your finished maze and share kind feedback',
    ],
    hint: 'Always check your Green Flag reset first, then test controls before peer playtesting.',
    explanation: 'Structured playtesting catches reset and steering bugs before you present your finished program.',
  },
  'y4-u3-l6': {
    prompt: 'Order how to build and reuse a named Logo procedure (TO HEXAGON) in a geometric pattern:',
    steps: [
      'Type TO HEXAGON to start defining a reusable named procedure',
      'Add REPEAT 6 [ FD 60 RT 60 ] inside the procedure body',
      'Type END to save your HEXAGON command in memory',
      'Run REPEAT 6 [ HEXAGON RT 60 ] to draw a rotating flower pattern',
    ],
    hint: 'Define and close the procedure with TO ... END before calling it in a loop.',
    explanation: 'Defining a procedure once with TO ... END lets you reuse it cleanly inside bigger patterns.',
  },
  'y5-u1-l4': {
    prompt: 'Order how to fact-check an AI search summary before using it in a Year 5 project:',
    steps: [
      'Read the AI overview carefully and note the specific factual claim it makes',
      'Click the cited source links underneath to check who actually published the page',
      'Cross-check the same fact on one trusted educational website (e.g. BBC Bitesize or a museum)',
      'Write the verified fact in your own words and credit the real source',
    ],
    hint: 'Never copy an AI summary blindly — inspect its sources and verify on a trusted site first.',
    explanation: 'AI summaries can occasionally hallucinate or mix up details, so checking original trusted sources is essential.',
  },
  'y5-u3-l5': {
    prompt: 'Order how to plan and decompose a physical fairground ride before wiring hardware:',
    steps: [
      'Sketch the model and label each input switch and output (LED or motor)',
      'Write a clear flowchart showing the forever loop and IF condition',
      'Build and test the circuit safely with the battery pack switched OFF while wiring',
      'Run the program and verify both True (pressed) and False (released) paths',
    ],
    hint: 'Design your inputs/outputs and algorithm on paper before connecting clips and running code.',
    explanation: 'Decomposing inputs, conditions, and outputs on paper prevents wiring errors and saves debugging time.',
  },
  'y5-u5-l5': {
    prompt: 'Order how to modify one part inside a grouped vector graphic cleanly:',
    steps: [
      'Click the grouped vector artwork and choose Ungroup (Ctrl + Alt + Shift + G)',
      'Select only the single shape whose fill colour or size you want to edit',
      'Adjust the shape using alignment guides so symmetry stays balanced',
      'Select all parts again and Group them back into one tidy object',
    ],
    hint: 'You must ungroup the artwork before editing one individual shape inside it.',
    explanation: 'Ungrouping lets you refine one detail safely, and regrouping locks the whole logo back together.',
  },
  'y6-u2-l5': {
    prompt: 'Order how to build clear multi-page navigation and ethical credits on a Year 6 website:',
    steps: [
      'Sketch a simple site map showing the Home page and 2–3 clear subpages',
      'Add a consistent top navigation bar linking every page with descriptive labels',
      'Verify that any text, photo, or AI-assisted graphic is accurate, safe, and properly credited',
      'Click every internal link and breadcrumb trail to confirm zero dead ends',
    ],
    hint: 'Plan the site map first, build consistent navigation, verify ethics/accuracy, then test every link.',
    explanation: 'Shallow navigation, accurate content verification, and tested links make websites trustworthy and easy to use.',
  },
  'y6-u5-l5': {
    prompt: 'Order how to turn a 2D blueprint into a measured 3D desk-tidy plan:',
    steps: [
      'Measure the real classroom items (pens, rubbers, ruler) in millimetres',
      'Sketch top and side views labelling outer widths and 3mm wall thickness',
      'List which Tinkercad shapes will be Solids and which inner shapes will be Holes',
      'Check that every compartment sits flat on the Workplane (Z = 0) before modelling',
    ],
    hint: 'Start with real millimetre measurements before sketching views and listing Solids vs Holes.',
    explanation: 'Measuring real objects in millimetres guarantees your 3D CAD model fits real items accurately.',
  },
};

const LESSON_EXTRA_BUG: Record<string, Omit<BugQuestion, 'id'>> = {
  'y4-u3-l4': {
    prompt: 'Why did this Logo loop draw a straight jagged line instead of a closed octagon (8 sides)?',
    codeLines: [
      '1. CS',
      '2. PD',
      '3. REPEAT 8 [ FD 50 LT 15 ]',
      '4. PU',
    ],
    bugLineIndex: 2,
    reasonOptions: [
      '8 × 15° is only 120°—an octagon needs 45° per turn (360 ÷ 8)',
      'Logo turtles cannot turn left using the LT command inside loops',
      'Clear Screen (CS) must always be typed after the REPEAT block',
      'Octagons require at least 200 steps forward on every single side',
    ],
    correctReasonIndex: 0,
    hint: 'Divide 360° by 8 sides to find the exact exterior turn angle.',
    explanation: 'Every closed regular polygon totals 360°: 360 ÷ 8 = 45°, so the loop needs LT 45 (or RT 45).',
  },
  'y4-u6-l6': {
    prompt: 'Why did the hidden target sprite NEVER reappear for Round 2 in this Scratch game?',
    codeLines: [
      '1. when [this sprite] clicked',
      '2. play sound [Pop]',
      '3. hide',
      '4. go to [random position]  // Missing show block after moving!',
    ],
    bugLineIndex: 3,
    reasonOptions: [
      'The sprite stayed hidden—add a show block after moving it',
      'Playing a Pop sound permanently deletes sprites in Scratch',
      'Random position blocks only move sprites when the game stops',
      'Clicking a sprite automatically hides every backdrop on stage',
    ],
    correctReasonIndex: 0,
    hint: 'Look at Line 3 (`hide`) — what purple Looks block makes the sprite visible again?',
    explanation: 'Once a sprite runs `hide`, it stays invisible until a `show` block brings it back onto the stage.',
  },
  'y5-u6-l5': {
    prompt: 'Why did the Scratch quiz mark "doha" wrong even though the pupil spelt the capital correctly?',
    codeLines: [
      '1. ask [Name the capital of Qatar:] and wait',
      '2. if <(answer) = [Doha city!]> then',
      '3.   say [Correct!] for (2) secs',
      '4. else say [Try again!] for (2) secs',
    ],
    bugLineIndex: 1,
    reasonOptions: [
      'Exact match expects "Doha city!" instead of the simple word "Doha"',
      'Scratch sensing blocks cannot store city names typed by players',
      'The else branch always runs first before checking any if block',
      'Say blocks need at least ten seconds to read the player answer',
    ],
    correctReasonIndex: 0,
    hint: 'Compare what a real player will type ("Doha") against the text inside the `=` operator on Line 2.',
    explanation: 'Exact-match quizzes should check a concise expected answer like `Doha` (without extra words or punctuation).',
  },
  'y6-u3-l5': {
    prompt: 'Why did the falling coin keep triggering +1 point 30 times on a single catch?',
    codeLines: [
      '1. forever:',
      '2.   change y by (-5)',
      '3.   if <touching [Basket]?> then',
      '4.     change [score] by (1)  // Missing teleport back to top!',
    ],
    bugLineIndex: 3,
    reasonOptions: [
      'The coin stays touching the basket—move it back to the top',
      'Changing y by -5 moves the falling coin straight up off stage',
      'Scratch variables can only increase by ten points at a time',
      'Touching Basket blocks never work inside a forever control loop',
    ],
    correctReasonIndex: 0,
    hint: 'If the coin stays inside the basket on the next frame, what happens to the `if <touching>` check?',
    explanation: 'Immediately repositioning the coin to the top (e.g. `go to random x, y: 180`) ensures each catch scores exactly +1.',
  },
  'y6-u4-l6': {
    prompt: 'Why did this class budget Bar Chart look completely lopsided with one giant bar dwarfing every item?',
    codeLines: [
      '1. Highlight A1:A6 (Item Names) and D1:D6 (Row Totals)',
      '2. Also include Row 7 ("Grand Total = 1,240 QAR") in the chart range',
      '3. Click Insert → Bar Chart',
      '4. Add chart title and QAR axis label',
    ],
    bugLineIndex: 1,
    reasonOptions: [
      'Including the Grand Total row skews the scale against individual items',
      'Bar charts cannot display numbers formatted in Qatari Riyals (QAR)',
      'Adding a descriptive chart title shrinks all item bars automatically',
      'Spreadsheet charts require sorting every column backwards first',
    ],
    correctReasonIndex: 0,
    hint: 'Should the summed Grand Total sit beside the individual items being compared?',
    explanation: 'Exclude summary rows like Grand Total when plotting item comparisons so each bar is readable on a fair scale.',
  },
};

export interface LessonEnrichmentContext {
  title: string;
  learningObjective: string;
  stepByStep: [string, string, string, string];
  workedExample: { title: string; walkthrough: string; takeaway: string };
  rescueTips: Array<{ problem: string; fix: string }>;
  misconceptions: Array<{ misconception: string; quickFix: string }>;
  quickTip: string;
}

function trimToSentenceCap(text: string, maxLen = 78): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 36 ? cut.slice(0, lastSpace) : cut).replace(/[.,;:\-–]+$/, '')}…`;
}

export function enrichLessonGameData(
  lessonId: string,
  unitId: string,
  gameType: 'quiz' | 'match' | 'bug' | 'sequence',
  items: GameDataItem[],
  ctx?: LessonEnrichmentContext
): GameDataItem[] {
  const result: GameDataItem[] = [...items];
  const isUpperKs2 = unitId.startsWith('y5-') || unitId.startsWith('y6-');

  if (gameType === 'sequence') {
    if (result.length === 1) {
      const extra = LESSON_EXTRA_SEQUENCE[lessonId] ?? UNIT_EXTRA_SEQUENCE[unitId];
      if (extra) {
        result.push({
          id: `${lessonId}-seq-2`,
          ...extra,
        });
      }
    }
    if (result.length < 3 && ctx && ctx.stepByStep.length === 4) {
      const prompt = isUpperKs2
        ? `Evaluate and order the complete workflow for "${ctx.title}" so every step builds cleanly:`
        : `Put these 4 steps for "${ctx.title}" into the exact order from start to finish:`;
      result.push({
        id: `${lessonId}-seq-3`,
        prompt,
        steps: [...ctx.stepByStep],
        hint: `Think about what you must set up first before testing your "${ctx.title}" work.`,
        explanation: ctx.workedExample.takeaway || ctx.quickTip,
      });
    }
  }

  if (gameType === 'bug') {
    if (result.length === 1) {
      const extra = LESSON_EXTRA_BUG[lessonId] ?? UNIT_EXTRA_BUG[unitId];
      if (extra) {
        result.push({
          id: `${lessonId}-bug-2`,
          ...extra,
        });
      }
    }
    if (result.length < 3 && ctx) {
      const misc = ctx.misconceptions[0];
      const rescue = ctx.rescueTips[0];
      const bugText = trimToSentenceCap(
        misc?.misconception ?? rescue?.problem ?? 'Skip testing and leave the error unfixed',
        72
      );
      const fixReason = trimToSentenceCap(
        misc?.quickFix ?? rescue?.fix ?? ctx.workedExample.takeaway,
        58
      );
      const unitDistractor = trimToSentenceCap(
        FOURTH_OPTION_BY_UNIT[unitId] ?? 'Ignore the plan and clear the entire workspace straight away',
        62
      );
      const step1 = trimToSentenceCap(ctx.stepByStep[0] ?? 'Plan the goal carefully', 66);
      const step2 = trimToSentenceCap(ctx.stepByStep[1] ?? 'Build the first part neatly', 66);
      const step4 = trimToSentenceCap(ctx.stepByStep[3] ?? 'Test and evaluate the finished work', 66);

      const prompt = isUpperKs2
        ? `Analyse and debug this "${ctx.title}" workflow — which line breaks the design criteria and why?`
        : `Spot the mistake in this "${ctx.title}" plan and pick the best way to fix it:`;

      result.push({
        id: `${lessonId}-bug-3`,
        prompt,
        codeLines: [
          `1. ${step1}`,
          `2. ${step2}`,
          `3. BUGGY STEP: ${bugText}`,
          `4. ${step4}`,
        ],
        bugLineIndex: 2,
        reasonOptions: [
          fixReason,
          'Step 1 should always be deleted before opening the new project',
          'Testing on Step 4 prevents the software from saving your file',
          unitDistractor,
        ],
        correctReasonIndex: 0,
        hint: `Look closely at Step 3 and check: ${trimToSentenceCap(ctx.quickTip, 76)}`,
        explanation: `${misc?.quickFix ?? rescue?.fix ?? ctx.workedExample.takeaway}`,
      });
    }
  }

  return result;
}

export function enrichExceedingChallenge(
  unitId: string,
  challenge: ExceedingChallenge
): ExceedingChallenge {
  if (challenge.options.length >= 4) return challenge;
  const fallbackDistractor =
    FOURTH_OPTION_BY_UNIT[unitId] ??
    'Skip testing the solution and leave the default settings unchanged';
  if (challenge.options.some((opt) => opt.toLowerCase() === fallbackDistractor.toLowerCase())) {
    return challenge;
  }
  return {
    ...challenge,
    options: [...challenge.options, fallbackDistractor],
  };
}

export function enrichTryAtHome(tryAtHome: {
  title: string;
  instructions: string;
  toolName: string;
  toolUrl?: string;
}): {
  title: string;
  instructions: string;
  toolName: string;
  toolUrl?: string;
} {
  const lowerTool = tryAtHome.toolName.toLowerCase();
  const hasNote = /no account|built-in|unplugged|paper/i.test(tryAtHome.instructions);

  if (!tryAtHome.toolUrl) {
    // Built-in simulator or paper activity — direct families cleanly to the in-app labs
    if (/network|web|search|packet/i.test(lowerTool)) {
      return {
        ...tryAtHome,
        instructions: hasNote
          ? tryAtHome.instructions
          : `${tryAtHome.instructions} (Tip: Launch the built-in Binary & Cyber / Coding Labs right inside MyComputing—no external account needed!)`,
      };
    }
    return tryAtHome;
  }

  if (/photopea/i.test(lowerTool) && !hasNote) {
    return {
      ...tryAtHome,
      instructions: `${tryAtHome.instructions} (Family tip: Ask an adult to supervise free web editors or use your device’s built-in Photos app with zero ads.)`,
    };
  }

  if (/audacity|clipchamp|tinkercad|google/i.test(lowerTool) && !hasNote) {
    return {
      ...tryAtHome,
      instructions: `${tryAtHome.instructions} (No account handy? You can complete the exact same plan on paper or inside MyComputing’s built-in Creative & Data Labs!)`,
    };
  }

  return tryAtHome;
}
