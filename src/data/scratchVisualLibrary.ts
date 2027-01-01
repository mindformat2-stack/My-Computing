import type { Lesson, Unit } from '../types/afl';

export type ScratchCategoryId =
  | 'workspace'
  | 'motion'
  | 'looks'
  | 'sound'
  | 'events'
  | 'control'
  | 'sensing'
  | 'operators'
  | 'variables'
  | 'my-blocks';

export interface ScratchCategoryMeta {
  id: ScratchCategoryId;
  label: string;
  shortLabel: string;
  dotColor: string;
  badgeClasses: string;
  description: string;
}

export interface ScratchBlockExplanation {
  blockText: string;
  meaning: string;
}

export interface ScratchVisualCard {
  id: string;
  category: ScratchCategoryId;
  title: string;
  subtitle: string;
  imageUrl: string;
  aspectHint: 'wide' | 'tall' | 'dialog';
  beginnerSummary: string;
  whereToClick: string;
  keyBlocks: ScratchBlockExplanation[];
  teacherDemoTip: string;
  searchKeywords: string[];
}

export const SCRATCH_HOME_URL = 'https://scratch.mit.edu/';
export const SCRATCH_EDITOR_URL = 'https://scratch.mit.edu/projects/editor/';

export const SCRATCH_CATEGORIES: ScratchCategoryMeta[] = [
  {
    id: 'workspace',
    label: 'Start & Scratch Window',
    shortLabel: 'Start & Window',
    dotColor: '#855CD6',
    badgeClasses: 'border-amber-200 bg-amber-50 text-amber-900',
    description: 'How to open Scratch online and find the Stage, Sprites, Backdrops, and Coding Area.',
  },
  {
    id: 'motion',
    label: 'Motion (Blue)',
    shortLabel: 'Motion',
    dotColor: '#4C97FF',
    badgeClasses: 'border-blue-200 bg-blue-50 text-blue-900',
    description: 'Moves, turns, glides, bounces, and positions sprites using x and y coordinates.',
  },
  {
    id: 'looks',
    label: 'Looks (Purple)',
    shortLabel: 'Looks',
    dotColor: '#9966FF',
    badgeClasses: 'border-amber-200 bg-amber-50 text-amber-900',
    description: 'Changes what sprites say, think, wear (costumes), size, colour effects, and backdrops.',
  },
  {
    id: 'sound',
    label: 'Sound (Magenta)',
    shortLabel: 'Sound',
    dotColor: '#CF63CF',
    badgeClasses: 'border-red-200 bg-strand-media-tint text-strand-media-deep',
    description: 'Plays music and sound effects, changes pitch, adjusts volume, and stops audio.',
  },
  {
    id: 'events',
    label: 'Events (Yellow)',
    shortLabel: 'Events',
    dotColor: '#FFBF00',
    badgeClasses: 'border-amber-200 bg-amber-50 text-amber-900',
    description: 'Rounded hat blocks that start scripts when the Green Flag, a key, or a sprite is clicked.',
  },
  {
    id: 'control',
    label: 'Control (Gold)',
    shortLabel: 'Control',
    dotColor: '#FFAB19',
    badgeClasses: 'border-orange-200 bg-orange-50 text-orange-900',
    description: 'Controls timing, loops (repeat / forever), decisions (if / else), clones, and stopping.',
  },
  {
    id: 'sensing',
    label: 'Sensing (Light Blue)',
    shortLabel: 'Sensing',
    dotColor: '#5CB1D6',
    badgeClasses: 'border-blue-200 bg-blue-50 text-blue-900',
    description: 'Checks collisions, key presses, mouse movement, timers, and asks players quiz questions.',
  },
  {
    id: 'operators',
    label: 'Operators (Green)',
    shortLabel: 'Operators',
    dotColor: '#59C059',
    badgeClasses: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    description: 'Maths calculations, random numbers, comparisons (=, >, <), logic (and / or / not), and joining text.',
  },
  {
    id: 'variables',
    label: 'Variables (Orange)',
    shortLabel: 'Variables',
    dotColor: '#FF8C1A',
    badgeClasses: 'border-orange-300 bg-orange-50 text-orange-950',
    description: 'Named memory boxes that store changing values like score, lives, timer, or high score.',
  },
  {
    id: 'my-blocks',
    label: 'My Blocks (Pink)',
    shortLabel: 'My Blocks',
    dotColor: '#FF6680',
    badgeClasses: 'border-red-200 bg-strand-media-tint text-strand-media-deep',
    description: 'Lets confident coders invent their own reusable custom blocks to keep big games tidy.',
  },
];

export const SCRATCH_VISUAL_CARDS: ScratchVisualCard[] = [
  // ===================== START & SCRATCH WINDOW =====================
  {
    id: 'scratch-homepage',
    category: 'workspace',
    title: 'Opening Scratch Online (scratch.mit.edu)',
    subtitle: 'First step from school or home — free in any web browser',
    imageUrl: '/assets/aistudio/image_2e54f65f.png',
    aspectHint: 'wide',
    beginnerSummary:
      'Go to scratch.mit.edu in your browser. Click the white “Start Creating” button (or “Create” in the top purple bar) to open a brand-new coding project straight away — you do not even need to pay or install anything.',
    whereToClick:
      'Click “Start Creating” on the left of the purple banner, or click “Create” next to the SCRATCH logo at the top.',
    keyBlocks: [
      {
        blockText: 'Start Creating / Create',
        meaning: 'Opens a fresh blank Scratch 3.0 editor ready for your sprites and blocks.',
      },
      {
        blockText: 'Join Scratch / Sign in',
        meaning: 'Optional free account (ask a parent or teacher first) so you can save projects online.',
      },
      {
        blockText: 'Ideas & Explore',
        meaning: 'Watch short guided tutorials or see how other young coders build animations and games.',
      },
    ],
    teacherDemoTip:
      'Show pupils that they can click “Start Creating” immediately without logging in, and use File → Save to your computer if accounts are not yet set up.',
    searchKeywords: ['homepage', 'website', 'start creating', 'scratch.mit.edu', 'open', 'create', 'login', 'browser'],
  },
  {
    id: 'scratch-editor-overview',
    category: 'workspace',
    title: 'The Full Scratch 3.0 Coding Window',
    subtitle: 'Left: Colour-coded Blocks · Centre: Coding Area · Right: Stage & Sprites',
    imageUrl: '/assets/aistudio/image_d49b1b47.png',
    aspectHint: 'wide',
    beginnerSummary:
      'Every Scratch project has three main areas working together. On the left are your puzzle-piece code blocks sorted by colour. Drag them into the large white centre space to build scripts, and watch your sprite perform them live on the Stage on the right.',
    whereToClick:
      'Use the top-left tabs to switch between Code (blocks), Costumes (drawing/appearance), and Sounds (audio clips).',
    keyBlocks: [
      {
        blockText: 'Left Palette (9 Coloured Circles)',
        meaning: 'Click any coloured circle (Motion, Looks, Sound, Events…) to jump straight to those blocks.',
      },
      {
        blockText: 'Centre Coding Area',
        meaning: 'Snap blocks together vertically here. Notice the faint sprite icon in the top-right corner showing WHO you are coding!',
      },
      {
        blockText: 'Right Stage + Zoom Controls',
        meaning: 'Your animation or game plays here. Use the +, −, and = buttons at the bottom of the coding area to zoom blocks in or out.',
      },
      {
        blockText: 'File Menu (Top Purple Bar)',
        meaning: 'Click File → Save to your computer or Load from your computer to keep your work safe.',
      },
    ],
    teacherDemoTip:
      'Highlight the faint sprite watermark in the top-right of the Coding Area — this single visual clue prevents the #1 KS2 mistake of coding the Backdrop or wrong sprite!',
    searchKeywords: ['editor', 'window', 'layout', 'tabs', 'code', 'costumes', 'sounds', 'workspace', 'zoom', 'file'],
  },
  {
    id: 'scratch-stage-sprites',
    category: 'workspace',
    title: 'Stage, Sprites & Backdrops Inspector',
    subtitle: 'Control where sprites stand, how big they look, and add new characters or scenes',
    imageUrl: '/assets/aistudio/image_ef1f6983.png',
    aspectHint: 'tall',
    beginnerSummary:
      'Above the Stage sit the Green Flag (go!) and Red Stop sign (halt!). Beneath the Stage, the Sprite Inspector lets you rename a sprite, check its x and y coordinates, hide or show it, change its Size, or add new Sprites and Backdrops.',
    whereToClick:
      'Click the purple Cat+ circle (bottom-right of Sprite Pane) to choose a new Sprite, or the purple Picture+ circle (far bottom-right) to pick a Backdrop.',
    keyBlocks: [
      {
        blockText: 'Green Flag & Red Stop',
        meaning: 'Green Flag starts your program; Red Stop freezes every script immediately.',
      },
      {
        blockText: 'x and y Coordinates',
        meaning: 'x moves left (−) and right (+); y moves down (−) and up (+). Centre of the Stage is x: 0, y: 0.',
      },
      {
        blockText: 'Show / Hide, Size & Direction',
        meaning: 'Type a smaller number (like 60) in Size to shrink a sprite, or check Direction (90° = facing right).',
      },
      {
        blockText: 'Purple Cat+ & Backdrop+ Buttons',
        meaning: 'Browse Scratch’s library, paint your own costume, or upload a picture.',
      },
    ],
    teacherDemoTip:
      'Ask pupils to drag Scratch Cat around the Stage while watching the x and y boxes update live — it makes coordinates click instantly for Years 3–6.',
    searchKeywords: ['stage', 'sprite', 'backdrop', 'green flag', 'stop', 'size', 'direction', 'coordinates', 'x', 'y', 'show', 'hide'],
  },

  // ===================== MOTION (BLUE) =====================
  {
    id: 'motion-1',
    category: 'motion',
    title: 'Motion Blocks (Part 1 — Move, Turn, Go To & Glide)',
    subtitle: 'Blue blocks that steer and teleport sprites across the Stage',
    imageUrl: '/assets/aistudio/image_96af6bdb.png',
    aspectHint: 'tall',
    beginnerSummary:
      'Blue Motion blocks tell a sprite how to travel. Use “move steps” and “turn degrees” to walk and steer, “go to x: y:” to jump straight to a start spot, or “glide” to slide smoothly from place to place.',
    whereToClick: 'Click the top Blue circle labelled “Motion” in the left sidebar.',
    keyBlocks: [
      {
        blockText: 'move (10) steps',
        meaning: 'Moves the sprite forward in whichever direction it is currently pointing.',
      },
      {
        blockText: 'turn ↻ / ↺ (15) degrees',
        meaning: 'Rotates the sprite clockwise or anticlockwise. 90 degrees makes a crisp square corner!',
      },
      {
        blockText: 'go to x: (0) y: (0)',
        meaning: 'Teleports the sprite instantly to exact coordinates — brilliant for resetting a maze or game start.',
      },
      {
        blockText: 'glide (1) secs to [random position]',
        meaning: 'Slides the sprite smoothly over time instead of jumping instantly.',
      },
      {
        blockText: 'point in direction (90)',
        meaning: 'Faces the sprite right (90), left (−90), up (0), or down (180) before moving.',
      },
    ],
    teacherDemoTip:
      'Contrast “go to x: y:” (instant teleport) with “glide 1 secs to x: y:” (smooth visible travel) on the board so pupils pick the right one for games vs animations.',
    searchKeywords: ['motion', 'blue', 'move', 'steps', 'turn', 'degrees', 'go to', 'glide', 'point in direction', 'random position', 'mouse-pointer'],
  },
  {
    id: 'motion-2',
    category: 'motion',
    title: 'Motion Blocks (Part 2 — X/Y Position, Edge Bounce & Rotation)',
    subtitle: 'Fine-control coordinates, keeping sprites on screen, and preventing upside-down flipping',
    imageUrl: '/assets/aistudio/image_e45633c1.png',
    aspectHint: 'tall',
    beginnerSummary:
      'Scroll down inside the blue Motion palette to find exact x/y movement blocks, “if on edge, bounce” so sprites never escape off the screen, and “set rotation style [left-right]” so characters walk cleanly without flipping upside down.',
    whereToClick: 'Click “Motion” (Blue), then scroll down the block list.',
    keyBlocks: [
      {
        blockText: 'change x by (10) / change y by (10)',
        meaning: 'Nudges a sprite right (+x), left (−x), up (+y), or down (−y) cleanly for arrow-key or maze games.',
      },
      {
        blockText: 'set x to (0) / set y to (0)',
        meaning: 'Snaps a sprite straight onto a specific horizontal or vertical line (great for falling objects starting at y: 180).',
      },
      {
        blockText: 'if on edge, bounce',
        meaning: 'Makes a moving sprite rebound automatically whenever it touches the wall of the Stage.',
      },
      {
        blockText: 'set rotation style [left-right]',
        meaning: 'Stops characters flipping upside down when they turn left!',
      },
      {
        blockText: 'x position / y position / direction',
        meaning: 'Rounded reporter ovals that tell other blocks where the sprite currently is.',
      },
    ],
    teacherDemoTip:
      'Show “set rotation style [left-right]” whenever a class builds a moving character — pupils love discovering why their cat was walking upside down!',
    searchKeywords: ['change x', 'change y', 'set x', 'set y', 'bounce', 'if on edge', 'rotation style', 'left-right', 'x position', 'y position', 'upside down'],
  },

  // ===================== LOOKS (PURPLE) =====================
  {
    id: 'looks-1',
    category: 'looks',
    title: 'Looks Blocks (Part 1 — Speech, Costumes, Backdrops & Size)',
    subtitle: 'Purple blocks that bring characters to life with speech bubbles and animation',
    imageUrl: '/assets/aistudio/image_7ba6f16c.png',
    aspectHint: 'tall',
    beginnerSummary:
      'Purple Looks blocks change what you see on the Stage. Make sprites talk in speech bubbles, animate walking by switching costumes, swap scene backdrops, grow or shrink sprites, and add fun colour effects.',
    whereToClick: 'Click the second Purple circle labelled “Looks” in the left sidebar.',
    keyBlocks: [
      {
        blockText: 'say [Hello!] for (2) seconds',
        meaning: 'Shows a speech bubble for 2 seconds and then clears it automatically — perfect for quizzes and stories.',
      },
      {
        blockText: 'switch costume to / next costume',
        meaning: 'Flips between drawings of the same sprite to create smooth walking, flapping, or dancing animations.',
      },
      {
        blockText: 'switch backdrop to [backdrop1]',
        meaning: 'Changes the whole background scene (for example, Level 1 → Game Over screen).',
      },
      {
        blockText: 'set size to (100)% / change size by (10)',
        meaning: 'Resizes a sprite using code — remember to reset size to 100% on Green Flag!',
      },
      {
        blockText: 'change [color] effect by (25)',
        meaning: 'Shifts colour, whirl, ghost, or brightness effects for exciting visual feedback.',
      },
    ],
    teacherDemoTip:
      'Remind pupils of the difference between “say [Hello!] for (2) seconds” (disappears cleanly) and “say [Hello!]” (stays on screen forever until replaced).',
    searchKeywords: ['looks', 'purple', 'say', 'think', 'speech bubble', 'costume', 'next costume', 'backdrop', 'size', 'colour', 'color effect'],
  },
  {
    id: 'looks-2',
    category: 'looks',
    title: 'Looks Blocks (Part 2 — Show, Hide, Clear Effects & Layers)',
    subtitle: 'Reset graphic effects, make sprites appear/disappear, and control front-to-back layering',
    imageUrl: '/assets/aistudio/image_083542f2.png',
    aspectHint: 'tall',
    beginnerSummary:
      'At the bottom of the Purple Looks list sit the blocks that reset special effects, make collectibles disappear when caught (“hide”) and reappear on reset (“show”), and push sprites in front of or behind other objects.',
    whereToClick: 'Click “Looks” (Purple), then scroll down the block list.',
    keyBlocks: [
      {
        blockText: 'clear graphic effects',
        meaning: 'Instantly removes all colour, ghost, or pixelate effects so your sprite looks normal again.',
      },
      {
        blockText: 'show / hide',
        meaning: 'Makes a sprite visible or invisible. Golden rule: if you use “hide” in a game, always put “show” under Green Flag!',
      },
      {
        blockText: 'go to [front] layer',
        meaning: 'Brings your main character or title banner in front of everything else on the Stage.',
      },
      {
        blockText: 'costume [number] / backdrop [number] / size',
        meaning: 'Reporter blocks that let your code check which costume or backdrop is currently active.',
      },
    ],
    teacherDemoTip:
      'Teach the “Show/Hide Pair Rule”: every time a pupil adds a “hide” block, ask them to immediately snap a “show” block at the top of their Green Flag initialisation script.',
    searchKeywords: ['show', 'hide', 'clear graphic effects', 'layer', 'front', 'costume number', 'backdrop number', 'invisible', 'reset'],
  },

  // ===================== SOUND (MAGENTA) =====================
  {
    id: 'sound-1',
    category: 'sound',
    title: 'Sound Blocks (Complete — Music, Effects, Pitch & Volume)',
    subtitle: 'Magenta blocks for instruments, voice clips, and game sound effects',
    imageUrl: '/assets/aistudio/image_7c1fa2d3.png',
    aspectHint: 'tall',
    beginnerSummary:
      'Magenta Sound blocks play audio clips from the sprite’s “Sounds” tab. Choose “play sound until done” when you want one note to finish before the next starts, or “start sound” when you want action and sound to happen at the same time!',
    whereToClick:
      'Click the Magenta circle labelled “Sound”. To add new instruments or animal sounds, click the “Sounds” tab near the top-left.',
    keyBlocks: [
      {
        blockText: 'play sound [Meow] until done',
        meaning: 'Plays the whole sound from start to finish before running the next block underneath (ideal for melodies & sequences).',
      },
      {
        blockText: 'start sound [Meow]',
        meaning: 'Triggers the sound immediately without pausing the rest of the script (ideal for fast coin-collect effects in games).',
      },
      {
        blockText: 'stop all sounds',
        meaning: 'Silences every sound playing across the entire project straight away.',
      },
      {
        blockText: 'change [pitch] effect by (10)',
        meaning: 'Makes a sound higher or deeper — fun for rising musical scales or silly voices.',
      },
      {
        blockText: 'set volume to (100)% / change volume by (-10)',
        meaning: 'Controls how loud or quiet a sprite plays its sounds.',
      },
    ],
    teacherDemoTip:
      'Year 3 Unit 3 golden demo: put two “start sound” blocks together (they clash at once!) vs two “play sound until done” blocks (they play cleanly in sequence).',
    searchKeywords: ['sound', 'magenta', 'pink', 'play sound', 'until done', 'start sound', 'stop all sounds', 'pitch', 'volume', 'music', 'instrument', 'meow'],
  },

  // ===================== EVENTS (YELLOW) =====================
  {
    id: 'events-1',
    category: 'events',
    title: 'Events Blocks (Complete — Triggers & Broadcast Messages)',
    subtitle: 'Yellow rounded hat blocks that tell Scratch WHEN to run a script',
    imageUrl: '/assets/aistudio/image_c6279035.png',
    aspectHint: 'tall',
    beginnerSummary:
      'Every script needs a yellow “hat” block at the top to wake it up! Events tell Scratch what trigger starts your code — clicking the Green Flag, pressing an arrow key, clicking a sprite, switching a backdrop, or sending a secret broadcast message to another sprite.',
    whereToClick: 'Click the Yellow circle labelled “Events” in the left sidebar.',
    keyBlocks: [
      {
        blockText: 'when ⚑ clicked',
        meaning: 'The universal start button — runs automatically whenever the player clicks the Green Flag above the Stage.',
      },
      {
        blockText: 'when [space] key pressed',
        meaning: 'Click the little white arrow to choose up/down/left/right arrows or any letter key on the keyboard!',
      },
      {
        blockText: 'when this sprite clicked',
        meaning: 'Runs code whenever a player clicks or taps directly on that sprite — brilliant for clickable instruments or buttons.',
      },
      {
        blockText: 'when backdrop switches to [backdrop1]',
        meaning: 'Lets sprites react automatically when a new level or “Game Over” screen appears.',
      },
      {
        blockText: 'broadcast [message1] / when I receive [message1]',
        meaning: 'Sends an invisible signal from one sprite to tell other sprites to start their scripts on cue.',
      },
    ],
    teacherDemoTip:
      'Point to the curved top of yellow Hat blocks: nothing can snap ABOVE a hat block because it is always the trigger that begins the sequence.',
    searchKeywords: ['events', 'yellow', 'hat', 'when green flag clicked', 'key pressed', 'space', 'arrow', 'sprite clicked', 'broadcast', 'message', 'trigger'],
  },

  // ===================== CONTROL (GOLD) =====================
  {
    id: 'control-1',
    category: 'control',
    title: 'Control Blocks (Part 1 — Wait, Loops & Selection)',
    subtitle: 'Gold C-shaped blocks that wrap around other blocks to repeat or make decisions',
    imageUrl: '/assets/aistudio/image_6331a7c2.png',
    aspectHint: 'tall',
    beginnerSummary:
      'Gold Control blocks act like the traffic lights and brain of your program. Use “wait” to add a pause, “repeat” or “forever” loops to repeat actions without duplicating code, and “if…then / else” to make your program choose between two paths.',
    whereToClick: 'Click the Gold/Amber circle labelled “Control” in the left sidebar.',
    keyBlocks: [
      {
        blockText: 'wait (1) seconds',
        meaning: 'Pauses the script briefly so humans can see movements, costume changes, or a 1-second game timer tick.',
      },
      {
        blockText: 'repeat (10)',
        meaning: 'A count-controlled loop — runs the blocks tucked inside an exact number of times (e.g. 4 times for a square).',
      },
      {
        blockText: 'forever',
        meaning: 'An infinite loop — keeps checking or moving nonstop until the Red Stop button or a “stop” block halts it.',
      },
      {
        blockText: 'if <> then',
        meaning: 'Checks a true/false diamond condition. Only runs the blocks inside when the condition is TRUE.',
      },
      {
        blockText: 'if <> then / else',
        meaning: 'Two-branch selection: runs the top gap if TRUE (e.g. Correct answer!) and the bottom gap if FALSE (e.g. Try again!).',
      },
    ],
    teacherDemoTip:
      'Show pupils the hexagonal diamond slot inside “if <> then” — only pointy diamond blocks from Sensing or Operators fit snugly inside!',
    searchKeywords: ['control', 'gold', 'amber', 'wait', 'repeat', 'forever', 'loop', 'repetition', 'if', 'then', 'else', 'selection', 'condition', 'repeat until'],
  },
  {
    id: 'control-2',
    category: 'control',
    title: 'Control Blocks (Part 2 — Repeat Until, Stop & Clones)',
    subtitle: 'Condition-controlled loops, ending games cleanly, and spawning multiple sprite copies',
    imageUrl: '/assets/aistudio/image_9cdbc01a.png',
    aspectHint: 'tall',
    beginnerSummary:
      'Scroll down inside Gold Control to find “repeat until”, the “stop [all]” block for cleanly ending a game when the timer hits zero, and Clone blocks for spawning lots of falling stars, coins, or bubbles from a single sprite.',
    whereToClick: 'Click “Control” (Gold), then scroll down the block list.',
    keyBlocks: [
      {
        blockText: 'wait until <> / repeat until <>',
        meaning: 'Keeps waiting or repeating until a specific condition becomes TRUE (such as timer = 0 or touching goal).',
      },
      {
        blockText: 'stop [all]',
        meaning: 'Ends the entire game cleanly — or change the dropdown to “this script” to stop just one loop.',
      },
      {
        blockText: 'create clone of [myself]',
        meaning: 'Makes a copy of a sprite while the game is running — brilliant for rain, snowflakes, or falling targets.',
      },
      {
        blockText: 'when I start as a clone / delete this clone',
        meaning: 'Tells each new copy what to do when spawned, and tidies it away when caught so the game never lags.',
      },
    ],
    teacherDemoTip:
      'In Year 4 & Year 6 games, emphasise pairing “stop [all]” with a winning or time-up message so the score cannot keep rising after the game ends.',
    searchKeywords: ['stop all', 'clone', 'create clone', 'delete this clone', 'repeat until', 'wait until', 'game over', 'end game'],
  },

  // ===================== SENSING (LIGHT BLUE) =====================
  {
    id: 'sensing-1',
    category: 'sensing',
    title: 'Sensing Blocks (Part 1 — Collisions, Quizzes & Keyboard)',
    subtitle: 'Light-blue blocks that let your sprite feel the Stage, keyboard, mouse, and typed answers',
    imageUrl: '/assets/aistudio/image_45fd8a11.png',
    aspectHint: 'tall',
    beginnerSummary:
      'Light-blue Sensing blocks give your sprite eyes and ears! Use pointy diamond blocks like “touching?” inside an “if” block to detect collisions in games, or use “ask…and wait” + “answer” to build interactive KS2 quizzes.',
    whereToClick: 'Click the Light Blue circle labelled “Sensing” in the left sidebar.',
    keyBlocks: [
      {
        blockText: 'touching [mouse-pointer]?',
        meaning: 'Change the dropdown to another sprite (e.g. Coin or Wall) to check if two sprites are bumping into each other!',
      },
      {
        blockText: 'touching color [#]?',
        meaning: 'Checks if your sprite touches a specific colour — super useful for keeping a character inside maze walls.',
      },
      {
        blockText: 'ask [What’s your name?] and wait',
        meaning: 'Displays a question and a typing box at the bottom of the Stage, pausing until the player presses Enter.',
      },
      {
        blockText: 'answer (oval reporter)',
        meaning: 'Holds whatever the player just typed into the “ask” box so you can compare it with the right answer!',
      },
      {
        blockText: 'key [space] pressed?',
        meaning: 'Used inside a forever + if loop for super-smooth continuous keyboard movement in arcade games.',
      },
    ],
    teacherDemoTip:
      'Year 5 Unit 6 essential: show pupils how the rounded “answer” oval snaps right inside the green “(__) = (__)” Operator block.',
    searchKeywords: ['sensing', 'light blue', 'cyan', 'touching', 'touching color', 'collision', 'ask', 'answer', 'quiz', 'key pressed', 'mouse', 'timer'],
  },
  {
    id: 'sensing-2',
    category: 'sensing',
    title: 'Sensing Blocks (Part 2 — Timer, Loudness & Date/Time)',
    subtitle: 'Built-in stopwatch timer, microphone loudness, and Stage/date reporters',
    imageUrl: '/assets/aistudio/image_f6212430.png',
    aspectHint: 'tall',
    beginnerSummary:
      'Further down the Light Blue Sensing palette sit Scratch’s built-in stopwatch (“timer” and “reset timer”), microphone loudness detector, and current date/time blocks for clever interactive clocks or timed challenges.',
    whereToClick: 'Click “Sensing” (Light Blue), then scroll down the block list.',
    keyBlocks: [
      {
        blockText: 'timer & reset timer',
        meaning: 'Scratch has a built-in stopwatch that counts up in seconds. Use “reset timer” on Green Flag to start at 0.',
      },
      {
        blockText: 'set drag mode [draggable]',
        meaning: 'Allows players to pick up and drag a sprite around the Stage even in full-screen play mode.',
      },
      {
        blockText: 'current [year / hour / minute]',
        meaning: 'Reads the real clock on the computer — great for interactive greetings or digital clock projects.',
      },
    ],
    teacherDemoTip:
      'Remind Year 6 pupils that ticking the tiny checkbox next to any reporter oval (like “timer” or “answer”) shows its live value right on the Stage for easy debugging.',
    searchKeywords: ['timer', 'reset timer', 'loudness', 'drag mode', 'current', 'year', 'username', 'stopwatch'],
  },

  // ===================== OPERATORS (GREEN) =====================
  {
    id: 'operators-1',
    category: 'operators',
    title: 'Operators Blocks (Part 1 — Maths, Random, Comparisons & Logic)',
    subtitle: 'Green oval and diamond blocks that calculate, compare values, and pick random numbers',
    imageUrl: '/assets/aistudio/image_a5cbca0d.png',
    aspectHint: 'tall',
    beginnerSummary:
      'Green Operators do maths and decision-making for your scripts. Pick random spawn positions with “pick random”, check quiz answers or winning scores with “=”, “>”, and “<”, or combine two conditions with “and”, “or”, and “not”.',
    whereToClick: 'Click the Green circle labelled “Operators” in the left sidebar.',
    keyBlocks: [
      {
        blockText: 'pick random (1) to (10)',
        meaning: 'Chooses a surprise number every time it runs — try pick random (−200) to (200) for random x spawn spots!',
      },
      {
        blockText: '( ) = (50)  /  ( ) > (50)  /  ( ) < (50)',
        meaning: 'Diamond comparison blocks: check if answer = Mars, if score > high score, or if timer < 1.',
      },
      {
        blockText: '<> and <>  /  <> or <>  /  not <>',
        meaning: 'Combine two checks together (e.g. accept “8” OR “eight” as a correct quiz answer!).',
      },
      {
        blockText: 'join [apple ] [banana]',
        meaning: 'Sticks two pieces of text together — e.g. join “Well done, ” and (answer) for personalised feedback!',
      },
    ],
    teacherDemoTip:
      'Teach shape-matching: rounded green ovals fit inside rounded white bubbles (like “go to x:”), while pointy green diamonds fit inside pointy “if <> then” slots!',
    searchKeywords: ['operators', 'green', 'plus', 'minus', 'multiply', 'divide', 'random', 'pick random', 'equals', 'greater than', 'less than', 'and', 'or', 'not', 'join'],
  },
  {
    id: 'operators-2',
    category: 'operators',
    title: 'Operators Blocks (Part 2 — Text Checks, Rounding & Advanced Maths)',
    subtitle: 'Inspect words, check if text contains keywords, and round numbers neatly',
    imageUrl: '/assets/aistudio/image_cbee3158.png',
    aspectHint: 'tall',
    beginnerSummary:
      'Scrolling to the bottom of Green Operators unlocks smart text tools like “contains?” (handy when a quiz answer might be phrased slightly differently) plus “round” and “mod” for clean scores and maths challenges.',
    whereToClick: 'Click “Operators” (Green), then scroll down the block list.',
    keyBlocks: [
      {
        blockText: '[apple] contains [a]?',
        meaning: 'Returns TRUE if the player’s typed answer contains a key word anywhere inside it.',
      },
      {
        blockText: 'length of [apple] / letter (1) of [apple]',
        meaning: 'Counts characters in a word or pulls out a single letter for word-puzzle games.',
      },
      {
        blockText: 'round ( )',
        meaning: 'Rounds a decimal number like 12.74 to the nearest whole number (13) so timers look tidy on screen.',
      },
    ],
    teacherDemoTip:
      'Greater-depth Year 5/6 extension: show how “[answer] contains [Saturn]?” makes quiz marking forgiving if a player types “Planet Saturn” instead of just “Saturn”.',
    searchKeywords: ['contains', 'round', 'mod', 'length of', 'letter of', 'text', 'maths', 'decimal'],
  },

  // ===================== VARIABLES (ORANGE) =====================
  {
    id: 'variables-1',
    category: 'variables',
    title: 'Variables Blocks (Complete — Score, Lives & Timer Boxes)',
    subtitle: 'Orange blocks that create, reset (set), and update (change) stored values',
    imageUrl: '/assets/aistudio/image_f0857746.png',
    aspectHint: 'tall',
    beginnerSummary:
      'A variable is a labelled box in the computer’s memory that remembers a number or word while your game plays — like “score”, “lives”, or “timeLeft”. Use “set” to reset it at the start, and “change by” to add or subtract points during play!',
    whereToClick:
      'Click the Orange circle labelled “Variables”, then click the grey “Make a Variable” button at the top.',
    keyBlocks: [
      {
        blockText: 'Make a Variable',
        meaning: 'Opens the New Variable popup so you can name a clear memory box like “score” or “lives”.',
      },
      {
        blockText: 'set [my variable] to (0)',
        meaning: 'Wipes out the old value and puts a brand-new starting number inside (always run this on Green Flag!).',
      },
      {
        blockText: 'change [my variable] by (1)',
        meaning: 'Adds to the current value (use 1 to gain a point, or −1 to lose a life or count a timer down!).',
      },
      {
        blockText: 'show variable / hide variable',
        meaning: 'Controls whether the orange scoreboard badge is visible on the Stage (you can also tick/untick its checkbox).',
      },
    ],
    teacherDemoTip:
      'Write the Golden Year 6 Rule on the board: “SET = Reset to a fresh number; CHANGE = Add (+) or Subtract (−) from what is already in the box.”',
    searchKeywords: ['variables', 'orange', 'score', 'lives', 'high score', 'set', 'change', 'make a variable', 'show variable', 'hide variable', 'list'],
  },
  {
    id: 'variables-dialog',
    category: 'variables',
    title: 'The “New Variable” Popup Window',
    subtitle: 'Give your variable a clear name and choose “For all sprites”',
    imageUrl: '/assets/aistudio/image_6b0d6ec6.png',
    aspectHint: 'dialog',
    beginnerSummary:
      'After clicking “Make a Variable”, this neat popup appears. Type a meaningful name like “score”, “lives”, or “timer” (avoid leaving it as “my variable”!), keep “For all sprites” selected so every character in your game can update the same scoreboard, and click OK.',
    whereToClick:
      'Type your variable name into the white box, leave “For all sprites” ticked, then click the purple “OK” button.',
    keyBlocks: [
      {
        blockText: 'New variable name',
        meaning: 'Choose a short, clear name that describes what it stores (e.g. score, timer, lives, highScore).',
      },
      {
        blockText: 'For all sprites (Recommended)',
        meaning: 'Means every sprite in your game — player, coins, hazards, and Stage — shares the exact same score!',
      },
      {
        blockText: 'For this sprite only',
        meaning: 'Gives just one sprite (or each clone) its own private value, such as individual clone speed.',
      },
    ],
    teacherDemoTip:
      'Always model naming variables cleanly on the board (“score” instead of “s” or “var1”) — this links directly to Year 6 Unit 3 Lesson 2 & Lesson 4.',
    searchKeywords: ['new variable', 'popup', 'dialog', 'for all sprites', 'for this sprite only', 'naming', 'ok', 'score'],
  },

  // ===================== MY BLOCKS (PINK) =====================
  {
    id: 'my-blocks-1',
    category: 'my-blocks',
    title: 'My Blocks Category (Create Your Own Custom Blocks)',
    subtitle: 'Rose-pink category for building reusable mini-routines (procedures)',
    imageUrl: '/assets/aistudio/image_ebc13e4c.png',
    aspectHint: 'tall',
    beginnerSummary:
      'Once you are confident with Scratch, the pink “My Blocks” tab lets you invent your own custom blocks (called procedures)! If your game does the same job in several places — like “reset star” or “draw square” — put those steps inside one custom block.',
    whereToClick: 'Click the bottom Rose-Pink circle labelled “My Blocks”, then click “Make a Block”.',
    keyBlocks: [
      {
        blockText: 'Make a Block button',
        meaning: 'Opens the Make a Block window where you design your own custom pink command.',
      },
      {
        blockText: 'Why use My Blocks?',
        meaning: 'Keeps long games tidy, stops repeated copy-paste code, and makes debugging much faster!',
      },
    ],
    teacherDemoTip:
      'Ideal Greater Depth challenge for Verified Green Year 5 & Year 6 pupils: ask them to refactor repeated “respawn” or “ask question” code into a clean custom block.',
    searchKeywords: ['my blocks', 'pink', 'rose', 'custom block', 'make a block', 'procedure', 'function', 'reusable', 'refactor'],
  },
  {
    id: 'my-blocks-dialog',
    category: 'my-blocks',
    title: 'The “Make a Block” Popup Window',
    subtitle: 'Name your custom block and optionally add number, text, or true/false inputs',
    imageUrl: '/assets/aistudio/image_bd94e03b.png',
    aspectHint: 'dialog',
    beginnerSummary:
      'Inside the “Make a Block” dialogue box, type an action name for your new block (like “reset star” or “celebrate win”). Advanced coders can even add number, text, or boolean inputs so one custom block works in many different ways!',
    whereToClick:
      'Click the pink preview block to type its name, optionally click one of the three input cards below, then click “OK”.',
    keyBlocks: [
      {
        blockText: 'block name (pink preview)',
        meaning: 'Give your custom block a clear verb name such as “respawn coin” or “draw polygon”.',
      },
      {
        blockText: 'Add an input (number or text)',
        meaning: 'Adds a white bubble to your custom block (e.g. “ask question (text)” or “draw square size (number)”).',
      },
      {
        blockText: 'Add an input (boolean)',
        meaning: 'Adds a pointy diamond slot for true/false conditions.',
      },
      {
        blockText: 'Run without screen refresh',
        meaning: 'Draws complex shapes or resets positions in one instant flash instead of step-by-step.',
      },
    ],
    teacherDemoTip:
      'Show pupils that after clicking OK, Scratch places a “define [block name]” hat block on the workspace — whatever they snap under “define” happens whenever the mini pink block is used!',
    searchKeywords: ['make a block', 'popup', 'define', 'input', 'number or text', 'boolean', 'label', 'screen refresh', 'custom'],
  },
];

export const SCRATCH_VISUAL_BY_ID: Record<string, ScratchVisualCard> = Object.fromEntries(
  SCRATCH_VISUAL_CARDS.map((card) => [card.id, card])
);

export type ScratchBlockTone =
  | 'events'
  | 'motion'
  | 'looks'
  | 'sound'
  | 'control'
  | 'sensing'
  | 'operators'
  | 'variables'
  | 'my-blocks'
  | 'pen';

export interface ScratchRecipeBlock {
  tone: ScratchBlockTone;
  text: string;
  shape?: 'hat' | 'stack' | 'c-block' | 'cap';
  children?: ScratchRecipeBlock[];
  elseChildren?: ScratchRecipeBlock[];
}

export interface ScratchBlockRecipe {
  title: string;
  subtitle: string;
  readAloud: string;
  scripts: Array<{
    label?: string;
    blocks: ScratchRecipeBlock[];
  }>;
}

export interface ScratchLessonTrap {
  trap: string;
  fix: string;
}

export interface ScratchCuratedResource {
  id: string;
  title: string;
  url: string;
  source: string;
  note: string;
  bestFor: string;
}

export const SCRATCH_CURATED_RESOURCES: ScratchCuratedResource[] = [
  {
    id: 'mit-ideas',
    title: 'MIT Scratch Ideas & Built-in Tutorials',
    url: 'https://scratch.mit.edu/ideas',
    source: 'MIT Scratch Team',
    note: 'Step-by-step interactive tutorials (Make Music, Animate a Name, Chase Game, Create a Story) that open right inside Scratch.',
    bestFor: 'Years 3–6 · First-time & visual learners',
  },
  {
    id: 'scratch-cards',
    title: 'Scratch Foundation Coding Cards & Library',
    url: 'https://www.scratchfoundation.org/learn/learning-library',
    source: 'Scratch Foundation',
    note: 'Official visual coding cards showing exact block stacks for sounds, arrow keys, animation, quizzes, and scoring games.',
    bestFor: 'Years 3–6 · Home revision & desk mats',
  },
  {
    id: 'rpi-intro',
    title: 'Introduction to Scratch Pathway',
    url: 'https://projects.raspberrypi.org/en/pathways/scratch-intro',
    source: 'Raspberry Pi Foundation',
    note: 'Free guided KS2 Scratch projects covering sprites, sequences, events, loops, and interactive games.',
    bestFor: 'Years 3–4 · Sequences, Events & Loops',
  },
  {
    id: 'rpi-more',
    title: 'More Scratch Pathway (Quizzes & Games)',
    url: 'https://projects.raspberrypi.org/en/pathways/more-scratch',
    source: 'Raspberry Pi Foundation',
    note: 'Free Upper KS2 guided projects exploring selection (if / else), broadcast messages, clones, timers, and variables.',
    bestFor: 'Years 5–6 · Quizzes, Variables & Clones',
  },
];

export const SCRATCH_RESOURCE_BY_ID: Record<string, ScratchCuratedResource> = Object.fromEntries(
  SCRATCH_CURATED_RESOURCES.map((res) => [res.id, res])
);

export interface LessonScratchGuide {
  isScratchLesson: boolean;
  focusNote: string;
  visuals: ScratchVisualCard[];
  blockRecipe: ScratchBlockRecipe | null;
  commonTraps: ScratchLessonTrap[];
  curatedResources: ScratchCuratedResource[];
  teacherBoardDemo: string;
}

interface LessonVisualRule {
  ids: string[];
  focusNote: string;
  blockRecipe: ScratchBlockRecipe;
  commonTraps: ScratchLessonTrap[];
  resourceIds: string[];
  teacherBoardDemo: string;
}

const LESSON_SCRATCH_RULES: Record<string, LessonVisualRule> = {
  // ============================================================================
  // YEAR 3 UNIT 3: Programming A — Sequencing Sounds
  // ============================================================================
  'y3-u3-l1': {
    ids: ['scratch-homepage', 'scratch-editor-overview', 'scratch-stage-sprites'],
    focusNote:
      'Welcome to Scratch! Use these 3 real Scratch windows to find the “Start Creating” button, the Block Palette, the Coding Area, and your Sprites on the Stage.',
    blockRecipe: {
      title: 'Your First Sprite & Stage Check',
      subtitle: 'Add a new character and backdrop, then test one click-to-run block',
      readAloud:
        'When green flag clicked, move 10 steps, then say Hello Scratch for 2 seconds.',
      scripts: [
        {
          label: 'Test Script on Your Chosen Sprite',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'motion', text: 'move (10) steps' },
            { tone: 'looks', text: 'say [Hello, Scratch!] for (2) seconds' },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'All the blue Motion blocks suddenly disappear from the left palette!',
        fix: 'You accidentally clicked the Stage (Backdrop) box on the far bottom-right. Click your Sprite thumbnail in the Sprite Pane to bring Motion blocks straight back.',
      },
      {
        trap: 'Blocks sit on the Coding Area but nothing happens on the Stage.',
        fix: 'Make sure the blocks snap together like puzzle pieces with a yellow hat block on top, or click directly on a block stack to test it.',
      },
    ],
    resourceIds: ['mit-ideas', 'rpi-intro', 'scratch-cards'],
    teacherBoardDemo:
      'Click the Stage thumbnail on purpose so Motion disappears, then ask pupils to spot why — teaching the Sprite vs Stage watermark check on Day 1 saves hours all year.',
  },
  'y3-u3-l2': {
    ids: ['scratch-stage-sprites', 'events-1', 'motion-1'],
    focusNote:
      'Snap a yellow Events hat block onto blue Motion blocks to make your chosen Sprite move and turn on command.',
    blockRecipe: {
      title: 'Move & Turn on Command',
      subtitle: 'Connect an Events trigger to Motion blocks and watch what happens',
      readAloud:
        'When space key pressed, move 30 steps, turn clockwise 15 degrees. When green flag clicked, go to x 0 y 0 and point in direction 90.',
      scripts: [
        {
          label: 'Command Script',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when [space] key pressed' },
            { tone: 'motion', text: 'move (30) steps' },
            { tone: 'motion', text: 'turn ↻ (15) degrees' },
          ],
        },
        {
          label: 'Quick Reset Script',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'motion', text: 'go to x: (0) y: (0)' },
            { tone: 'motion', text: 'point in direction (90)' },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'My sprite walked right off the edge of the Stage and got stuck!',
        fix: 'Click the Green Flag with “go to x: (0) y: (0)” attached — or type 0 in the x and y boxes under the Stage.',
      },
      {
        trap: 'Two sprites both move at the same time when I press the Space bar.',
        fix: 'Give each sprite its own unique trigger key (e.g. Space for Sprite 1, Right Arrow for Sprite 2) so you control them separately.',
      },
    ],
    resourceIds: ['rpi-intro', 'mit-ideas', 'scratch-cards'],
    teacherBoardDemo:
      'Click a loose “move (10) steps” block first, then snap “when [space] key pressed” on top — ask pupils what changed about HOW the command is started.',
  },
  'y3-u3-l3': {
    ids: ['events-1', 'motion-1', 'sound-1'],
    focusNote:
      'Build your first sequence by snapping yellow Events, blue Motion, and magenta Sound blocks cleanly from top to bottom.',
    blockRecipe: {
      title: 'Action + Sound Sequence',
      subtitle: 'Scratch runs snapped blocks strictly in order from top to bottom',
      readAloud:
        'When green flag clicked, move 50 steps, play sound Meow until done, turn clockwise 90 degrees, then play sound Pop until done.',
      scripts: [
        {
          label: 'Ordered Top-to-Bottom Sequence',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'motion', text: 'move (50) steps' },
            { tone: 'sound', text: 'play sound [Meow] until done' },
            { tone: 'motion', text: 'turn ↻ (90) degrees' },
            { tone: 'sound', text: 'play sound [Pop] until done' },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'Only the first block runs — the rest of the sequence is ignored.',
        fix: 'Zoom in and check for a tiny white gap between blocks. Drag the lower block upward until you see the grey shadow click into place.',
      },
      {
        trap: 'I cannot hear my sprite’s sound.',
        fix: 'Check computer volume, click the “Sounds” tab at the top-left to preview the clip, and make sure the sound dropdown is not empty.',
      },
    ],
    resourceIds: ['mit-ideas', 'rpi-intro', 'scratch-cards'],
    teacherBoardDemo:
      'Build a 3-block sequence live, click Green Flag, then drag the Sound block to the top — ask pupils to predict how the Stage outcome changes before running it.',
  },
  'y3-u3-l4': {
    ids: ['sound-1', 'control-1', 'events-1'],
    focusNote:
      'Order matters! Compare “play sound until done” (Magenta) and “wait” (Gold) so your sounds and actions run in the exact sequence you planned.',
    blockRecipe: {
      title: 'Musical Melody Sequence (No Clashing Notes!)',
      subtitle: 'Use “play sound until done” so each note finishes before the next starts',
      readAloud:
        'When green flag clicked, play sound C Piano until done, play sound D Piano until done, play sound E Piano until done, wait 0.5 seconds, then play sound C Piano until done.',
      scripts: [
        {
          label: 'Clean Melody Order',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'sound', text: 'play sound [C Piano] until done' },
            { tone: 'sound', text: 'play sound [D Piano] until done' },
            { tone: 'sound', text: 'play sound [E Piano] until done' },
            { tone: 'control', text: 'wait (0.5) seconds' },
            { tone: 'sound', text: 'play sound [C Piano] until done' },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'All three musical notes crash together at the exact same moment!',
        fix: 'Swap “start sound” for “play sound […] until done” so Scratch waits for Note 1 to finish before starting Note 2.',
      },
      {
        trap: 'The sprite dances too fast to see the steps.',
        fix: 'Add a gold “wait (0.5) seconds” block from Control between movements so every step is clear.',
      },
    ],
    resourceIds: ['mit-ideas', 'scratch-cards', 'rpi-intro'],
    teacherBoardDemo:
      'Run 3 stacked “start sound” blocks first (noisy clash!) and immediately swap them for “play sound until done” — the whole class hears why order and timing matter.',
  },
  'y3-u3-l5': {
    ids: ['scratch-stage-sprites', 'looks-1', 'looks-2'],
    focusNote:
      'Use Purple Looks blocks to switch costumes, change backdrops, add speech bubbles, and reset effects cleanly.',
    blockRecipe: {
      title: 'Stage Show with Costumes & Backdrop',
      subtitle: 'Reset your starting look at the top so your show plays cleanly every time',
      readAloud:
        'When green flag clicked, switch backdrop to Concert, switch costume to costume1, say Welcome to my show for 2 seconds, switch costume to costume2, then play sound Cheer until done.',
      scripts: [
        {
          label: 'Costume & Backdrop Sequence',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'looks', text: 'switch backdrop to [Concert]' },
            { tone: 'looks', text: 'switch costume to [costume1]' },
            { tone: 'looks', text: 'say [Welcome to my show!] for (2) seconds' },
            { tone: 'looks', text: 'switch costume to [costume2]' },
            { tone: 'sound', text: 'play sound [Cheer] until done' },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'My sprite starts in the wrong costume or stays giant on the second run!',
        fix: 'Always add “switch costume to [starting costume]” and “set size to (100)%” right underneath “when ⚑ clicked”.',
      },
      {
        trap: 'The speech bubble stays stuck over my sprite’s head forever.',
        fix: 'Use “say […] for (2) seconds” instead of plain “say […]” so the speech bubble disappears neatly.',
      },
    ],
    resourceIds: ['mit-ideas', 'scratch-cards', 'rpi-intro'],
    teacherBoardDemo:
      'Open the Costumes tab on the board to show that one Sprite can hold multiple poses — then flip between them with “switch costume to” inside a sequence.',
  },
  'y3-u3-l6': {
    ids: ['events-1', 'sound-1', 'looks-1', 'scratch-stage-sprites'],
    focusNote:
      'Combine “when this sprite clicked” (Yellow), “play sound” (Magenta), and costume/colour flashes (Purple) to build your own playable Scratch instrument!',
    blockRecipe: {
      title: 'Playable Instrument Key / Drum',
      subtitle: 'Put a matching script on each instrument sprite with its own note',
      readAloud:
        'When this sprite clicked, change color effect by 25, play sound C Piano until done, then clear graphic effects. Plus an optional key trigger when a key pressed.',
      scripts: [
        {
          label: 'Clickable Instrument Sprite',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when this sprite clicked' },
            { tone: 'looks', text: 'change [color] effect by (25)' },
            { tone: 'sound', text: 'play sound [C Piano] until done' },
            { tone: 'looks', text: 'clear graphic effects' },
          ],
        },
        {
          label: 'Keyboard Shortcut (Optional)',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when [a] key pressed' },
            { tone: 'looks', text: 'change [color] effect by (25)' },
            { tone: 'sound', text: 'play sound [C Piano] until done' },
            { tone: 'looks', text: 'clear graphic effects' },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'Every piano key or drum plays the exact same note after I duplicated it!',
        fix: 'Click each copied sprite one by one, open its “Sounds” tab to pick a new note, and update the magenta “play sound” dropdown.',
      },
      {
        trap: 'My instrument sprite gets stuck in a funny colour after clicking.',
        fix: 'Snap “clear graphic effects” at the end of the script (and under Green Flag) so it flashes cleanly and resets.',
      },
    ],
    resourceIds: ['mit-ideas', 'scratch-cards', 'rpi-intro'],
    teacherBoardDemo:
      'Demo the “Make Music” pattern: code ONE drum sprite with click + colour flash + sound, then drag the script onto a second sprite and swap the sound to show smart reuse.',
  },

  // ============================================================================
  // YEAR 3 UNIT 6: Programming B — Events and Actions in Programs
  // ============================================================================
  'y3-u6-l1': {
    ids: ['events-1', 'motion-1', 'scratch-stage-sprites'],
    focusNote:
      'Connect “when [arrow] key pressed” (Yellow Events) to “point in direction” and “move steps” (Blue Motion) to steer your sprite smoothly.',
    blockRecipe: {
      title: 'Event-Driven Sprite Movement',
      subtitle: 'Each key event faces the sprite first, then steps forward',
      readAloud:
        'When right arrow key pressed, point in direction 90, move 10 steps. When left arrow key pressed, set rotation style left-right, point in direction minus 90, move 10 steps.',
      scripts: [
        {
          label: 'Move Right',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when [right arrow] key pressed' },
            { tone: 'motion', text: 'point in direction (90)' },
            { tone: 'motion', text: 'move (10) steps' },
          ],
        },
        {
          label: 'Move Left (No Flip!)',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when [left arrow] key pressed' },
            { tone: 'motion', text: 'set rotation style [left-right]' },
            { tone: 'motion', text: 'point in direction (-90)' },
            { tone: 'motion', text: 'move (10) steps' },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'My sprite walks upside down when I press the Left Arrow!',
        fix: 'Add blue “set rotation style [left-right]” so your character flips neatly left and right without turning upside down.',
      },
      {
        trap: 'Pressing the Right Arrow makes the sprite walk straight up or sideways.',
        fix: 'Check the number inside “point in direction”: 0 = Up, 90 = Right, 180 = Down, −90 = Left.',
      },
    ],
    resourceIds: ['rpi-intro', 'scratch-cards', 'mit-ideas'],
    teacherBoardDemo:
      'Click the white number inside “point in direction (90)” on the whiteboard so pupils see the visual compass dial appear — 0 Up, 90 Right, 180 Down, −90 Left!',
  },
  'y3-u6-l2': {
    ids: ['motion-1', 'motion-2', 'events-1'],
    focusNote:
      'Navigate your maze accurately! Use Blue Motion coordinates (x and y), “set rotation style [left-right]”, and “go to x: y:” to return to the start.',
    blockRecipe: {
      title: '4-Way Maze Steering + Start Reset',
      subtitle: 'Shrink your sprite to Size 40 so it fits comfortably between maze walls',
      readAloud:
        'When green flag clicked, set size to 40 percent, set rotation style left-right, go to x minus 180 y 120. Then build four arrow key scripts: Up 0, Down 180, Left minus 90, Right 90.',
      scripts: [
        {
          label: 'Maze Start Reset',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'looks', text: 'set size to (40)%' },
            { tone: 'motion', text: 'set rotation style [left-right]' },
            { tone: 'motion', text: 'go to x: (-180) y: (120)' },
          ],
        },
        {
          label: 'Up / Down Pattern',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when [up arrow] key pressed' },
            { tone: 'motion', text: 'point in direction (0)' },
            { tone: 'motion', text: 'move (10) steps' },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'My sprite is way too huge to squeeze through the maze paths!',
        fix: 'Change the Size box in the Sprite Inspector (or add “set size to (40)%” under Green Flag) so it fits cleanly.',
      },
      {
        trap: 'When I restart the maze, my sprite stays stuck at the finish line.',
        fix: 'Drag your sprite to the start position first, read its x and y numbers in the Sprite Pane, and put them in “go to x: y:” under Green Flag.',
      },
    ],
    resourceIds: ['rpi-intro', 'scratch-cards', 'mit-ideas'],
    teacherBoardDemo:
      'Drag the sprite to the maze entrance first, then grab “go to x: y:” from the blue palette — show pupils that Scratch auto-fills the exact coordinates for them!',
  },
  'y3-u6-l3': {
    ids: ['scratch-editor-overview', 'motion-1', 'events-1'],
    focusNote:
      'Click the purple “Add Extension” button in the bottom-left of the Scratch window to unlock Pen blocks, then pair them with Yellow Events and Blue Motion!',
    blockRecipe: {
      title: 'Unlock Pen Extension & Draw a Trail',
      subtitle: 'Click the purple + icon (bottom-left) → choose “Pen” for teal drawing blocks',
      readAloud:
        'When green flag clicked, pen up, erase all, go to x minus 180 y 0, set pen size to 4, then pen down so every arrow movement draws a neat trail.',
      scripts: [
        {
          label: 'Clean Pen Setup (Green Flag)',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'pen', text: 'pen up' },
            { tone: 'pen', text: 'erase all' },
            { tone: 'motion', text: 'go to x: (-180) y: (0)' },
            { tone: 'pen', text: 'set pen size to (4)' },
            { tone: 'pen', text: 'pen down' },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'I cannot see any teal Pen blocks in my left colour menu!',
        fix: 'Pen is an extension! Click the purple icon at the very bottom-left corner of the Scratch window and click the “Pen” card.',
      },
      {
        trap: 'When I click Green Flag, Scratch draws an ugly straight line across the screen back to the start!',
        fix: 'Always put “pen up” BEFORE “go to x: y:”, and put “pen down” AFTER “go to x: y:”.',
      },
    ],
    resourceIds: ['rpi-intro', 'scratch-cards', 'mit-ideas'],
    teacherBoardDemo:
      'Zoom in on the purple “Add Extension” button in the bottom-left corner of the full window screenshot so every pupil unlocks the teal Pen category in 10 seconds.',
  },
  'y3-u6-l4': {
    ids: ['events-1', 'looks-1', 'sound-1'],
    focusNote:
      'Upgrade your drawing or maze program with extra keys for colour changes, pen thickness, and sound feedback.',
    blockRecipe: {
      title: 'Extra Keyboard Features (Colour, Size & Clear)',
      subtitle: 'Add helpful shortcut keys so the user can customise their pen live',
      readAloud:
        'When c key pressed, change pen color by 15 and start sound Pop. When b key pressed, change pen size by 2. When e key pressed, erase all.',
      scripts: [
        {
          label: 'Change Colour Key',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when [c] key pressed' },
            { tone: 'pen', text: 'change pen [color] by (15)' },
            { tone: 'sound', text: 'start sound [Pop]' },
          ],
        },
        {
          label: 'Thicker Pen & Erase Keys',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when [b] key pressed' },
            { tone: 'pen', text: 'change pen size by (2)' },
          ],
        },
        {
          label: 'Quick Wipe Screen',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when [e] key pressed' },
            { tone: 'pen', text: 'erase all' },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'My pen line became huge and fills the whole Stage!',
        fix: 'Add “set pen size to (3)” under Green Flag (or add a smaller-pen key with “change pen size by (-2)”) so you can always reset thickness.',
      },
      {
        trap: 'I forgot which letter key changes the colour or erases the drawing.',
        fix: 'Make your sprite briefly “say [Press C for colour, E to erase!] for (3) seconds” on Green Flag so players always know the controls!',
      },
    ],
    resourceIds: ['scratch-cards', 'mit-ideas', 'rpi-intro'],
    teacherBoardDemo:
      'Challenge the class to guess why “C” (Colour), “B” (Bigger), and “E” (Erase) are better key choices than random letters like Q, Z, and M (user-friendly design!).',
  },
  'y3-u6-l5': {
    ids: ['motion-2', 'looks-2', 'events-1'],
    focusNote:
      'Debug like a pro: check your Green Flag reset script (“pen up”, “go to x: y:”, “show”, “set rotation style”) whenever a sprite gets lost or behaves oddly.',
    blockRecipe: {
      title: 'The 5-Point Bug-Fix Reset Script',
      subtitle: 'Check every setup block in order so your program starts cleanly every run',
      readAloud:
        'When green flag clicked, show, pen up, erase all, set rotation style left-right, go to x minus 180 y 0, set pen size to 3, then pen down.',
      scripts: [
        {
          label: 'Bulletproof Initialisation Checklist',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'looks', text: 'show' },
            { tone: 'pen', text: 'pen up' },
            { tone: 'pen', text: 'erase all' },
            { tone: 'motion', text: 'set rotation style [left-right]' },
            { tone: 'motion', text: 'go to x: (-180) y: (0)' },
            { tone: 'pen', text: 'set pen size to (3)' },
            { tone: 'pen', text: 'pen down' },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'Both Left Arrow and Right Arrow make my sprite walk to the right!',
        fix: 'Check the Left Arrow script — you probably duplicated Right Arrow and forgot to change “point in direction (90)” to “(−90)”.',
      },
      {
        trap: 'My sprite vanished completely after I tested a hide block.',
        fix: 'Click the open-eye icon in the Sprite Inspector AND snap purple “show” right under “when ⚑ clicked”.',
      },
    ],
    resourceIds: ['rpi-intro', 'scratch-cards', 'mit-ideas'],
    teacherBoardDemo:
      'Deliberately plant 2 classic bugs on the board (Left Arrow pointing 90, missing “pen up” before “go to”) and have pairs act as “Code Doctors” to diagnose them.',
  },
  'y3-u6-l6': {
    ids: ['scratch-stage-sprites', 'events-1', 'motion-2', 'looks-1'],
    focusNote:
      'Bring together your Stage backdrop, four-direction Event keys, Pen trails, and Purple Looks polish for your final Year 3 Scratch project.',
    blockRecipe: {
      title: 'Complete Year 3 Maze-Tracer Project',
      subtitle: 'Combine clean start-up, 4-way movement, colour keys, and a finish celebration',
      readAloud:
        'When green flag clicked, pen up, erase all, go to start x minus 180 y 120, set pen size to 4, pen down, say Guide me through the maze for 2 seconds. Plus 4 arrow keys and key c for colour.',
      scripts: [
        {
          label: 'Project Setup & Welcome',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'pen', text: 'pen up' },
            { tone: 'pen', text: 'erase all' },
            { tone: 'motion', text: 'go to x: (-180) y: (120)' },
            { tone: 'pen', text: 'set pen size to (4)' },
            { tone: 'pen', text: 'pen down' },
            { tone: 'looks', text: 'say [Use arrows! C = colour, E = erase] for (3) seconds' },
          ],
        },
        {
          label: 'Celebrate Finish Key (Optional)',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when [space] key pressed' },
            { tone: 'sound', text: 'start sound [Tada]' },
            { tone: 'looks', text: 'say [Maze complete!] for (2) seconds' },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'I drew my maze walls on the Sprite instead of the Backdrop!',
        fix: 'Click the Stage (Backdrop) box on the far bottom-right and draw or choose your maze there so your character sprite can move independently across it.',
      },
      {
        trap: 'I closed the tab and lost my finished maze project!',
        fix: 'Before closing Scratch, always click File → Save to your computer (or Sign in and click Save Now) to keep your .sb3 file safe.',
      },
    ],
    resourceIds: ['mit-ideas', 'rpi-intro', 'scratch-cards'],
    teacherBoardDemo:
      'Show pupils how to click the Full Screen arrow (top-right of the Stage) so a partner can test-drive their completed maze project like a real game.',
  },

  // ============================================================================
  // YEAR 4 UNIT 6: Programming B — Repetition in Games
  // ============================================================================
  'y4-u6-l1': {
    ids: ['control-1', 'motion-1', 'events-1'],
    focusNote:
      'Wrap Blue Motion “move” and “turn” blocks inside a Gold Control “repeat” loop to draw crisp geometric shapes in Scratch.',
    blockRecipe: {
      title: 'Count-Controlled Shape Loop (Square)',
      subtitle: 'A square has 4 sides × 90° turns (4 × 90 = 360°). Try 6 × 60° for a hexagon!',
      readAloud:
        'When green flag clicked, erase all, go to x 0 y 0, pen down, then repeat 4 times: move 100 steps, turn clockwise 90 degrees, wait 0.2 seconds.',
      scripts: [
        {
          label: 'Draw a Square with Repeat',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'pen', text: 'erase all' },
            { tone: 'motion', text: 'go to x: (0) y: (0)' },
            { tone: 'pen', text: 'pen down' },
            {
              tone: 'control',
              shape: 'c-block',
              text: 'repeat (4)',
              children: [
                { tone: 'motion', text: 'move (100) steps' },
                { tone: 'motion', text: 'turn ↻ (90) degrees' },
                { tone: 'control', text: 'wait (0.2) seconds' },
              ],
            },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'The shape appears in one instant blink so I cannot see the loop working!',
        fix: 'Tuck a tiny gold “wait (0.2) seconds” inside the repeat loop so you can watch every side draw one by one.',
      },
      {
        trap: 'My triangle did not close properly when I typed 60 degrees!',
        fix: 'Use the 360° rule: divide 360 by the number of sides! Triangle = 3 repeats × 120°; Square = 4 × 90°; Hexagon = 6 × 60°.',
      },
    ],
    resourceIds: ['rpi-intro', 'scratch-cards', 'mit-ideas'],
    teacherBoardDemo:
      'Compare 8 loose move/turn blocks next to a single “repeat (4)” loop on the board — ask pupils which script is quicker to change into an octagon!',
  },
  'y4-u6-l2': {
    ids: ['control-1', 'looks-1', 'motion-2'],
    focusNote:
      'Compare count-controlled “repeat (10)” with infinite “forever” loops in Gold Control, using “wait” and “if on edge, bounce” to control the speed.',
    blockRecipe: {
      title: 'Count-Controlled vs Infinite Loop',
      subtitle: '“repeat” finishes after a set count; “forever” runs until you press Red Stop',
      readAloud:
        'Script 1 uses repeat 4 to spin and stop. Script 2 uses forever with move 6 steps, if on edge bounce, and next costume so the sprite patrols nonstop.',
      scripts: [
        {
          label: 'Count-Controlled (Stops Automatically)',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when [space] key pressed' },
            {
              tone: 'control',
              shape: 'c-block',
              text: 'repeat (4)',
              children: [
                { tone: 'motion', text: 'turn ↻ (90) degrees' },
                { tone: 'control', text: 'wait (0.2) seconds' },
              ],
            },
            { tone: 'looks', text: 'say [Finished!] for (1) seconds' },
          ],
        },
        {
          label: 'Infinite Loop (Runs Nonstop)',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'motion', text: 'set rotation style [left-right]' },
            {
              tone: 'control',
              shape: 'c-block',
              text: 'forever',
              children: [
                { tone: 'motion', text: 'move (6) steps' },
                { tone: 'motion', text: 'if on edge, bounce' },
              ],
            },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'Why won’t Scratch let me snap a block underneath a “forever” loop?',
        fix: 'Notice the flat bottom of “forever” — because an infinite loop never finishes, any block below it could never run! Use “repeat” if you need code to run afterwards.',
      },
      {
        trap: 'My bouncing sprite flips upside down every time it hits the wall.',
        fix: 'Put blue “set rotation style [left-right]” right above the “forever” block.',
      },
    ],
    resourceIds: ['rpi-intro', 'mit-ideas', 'scratch-cards'],
    teacherBoardDemo:
      'Zoom in on the bottom edge of “repeat (10)” (has a puzzle bump!) vs “forever” (flat bottom!) — pupils immediately understand infinite vs count-controlled loops.',
  },
  'y4-u6-l3': {
    ids: ['looks-1', 'looks-2', 'control-1', 'events-1'],
    focusNote:
      'Animate every letter sprite of your name! Mix “forever” and “repeat” loops (Gold) with costume switches, colour effects, and size changes (Purple).',
    blockRecipe: {
      title: 'Animate Your Name (Concurrent Loops)',
      subtitle: 'Give each letter sprite its own loop so every letter animates at the same time!',
      readAloud:
        'Letter 1: when green flag clicked, forever change color effect by 25 and wait 0.3 seconds. Letter 2: when this sprite clicked, repeat 5 change size by 10, then repeat 5 change size by minus 10.',
      scripts: [
        {
          label: 'Letter 1: Rainbow Shimmer (Forever)',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            {
              tone: 'control',
              shape: 'c-block',
              text: 'forever',
              children: [
                { tone: 'looks', text: 'change [color] effect by (25)' },
                { tone: 'control', text: 'wait (0.3) seconds' },
              ],
            },
          ],
        },
        {
          label: 'Letter 2: Bounce & Shrink (Repeat)',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when this sprite clicked' },
            {
              tone: 'control',
              shape: 'c-block',
              text: 'repeat (5)',
              children: [{ tone: 'looks', text: 'change size by (10)' }],
            },
            {
              tone: 'control',
              shape: 'c-block',
              text: 'repeat (5)',
              children: [{ tone: 'looks', text: 'change size by (-10)' }],
            },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'My letter spins or flashes into a crazy blur too fast to see!',
        fix: 'Slip a gold “wait (0.2) seconds” inside the “forever” loop to slow the animation to a smooth rhythm.',
      },
      {
        trap: 'After clicking my letter a few times, it stays tilted or huge.',
        fix: 'Add a tidy “when ⚑ clicked” reset with “set size to (100)%”, “point in direction (90)”, and “clear graphic effects”.',
      },
    ],
    resourceIds: ['mit-ideas', 'scratch-cards', 'rpi-intro'],
    teacherBoardDemo:
      'Point pupils to the official “Animate a Name” tutorial in MIT Scratch Ideas — model putting two DIFFERENT loops on two letters running concurrently on Green Flag.',
  },
  'y4-u6-l4': {
    ids: ['control-1', 'motion-1', 'sensing-1', 'sound-1'],
    focusNote:
      'Modify a Scratch catching game by adjusting glide speeds (Blue), repeat/forever loops (Gold), click/touch reactions, and sound effects (Magenta).',
    blockRecipe: {
      title: 'Moving Target & Click-to-Catch Loop',
      subtitle: 'Two scripts run side-by-side on the same target sprite — one moves, one reacts!',
      readAloud:
        'Script 1: when green flag clicked, show, forever glide 1 second to random position. Script 2: when this sprite clicked, start sound Pop, hide, wait 1 second, go to random position, then show.',
      scripts: [
        {
          label: 'Continuous Movement Loop',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'looks', text: 'show' },
            {
              tone: 'control',
              shape: 'c-block',
              text: 'forever',
              children: [{ tone: 'motion', text: 'glide (1) secs to [random position]' }],
            },
          ],
        },
        {
          label: 'When Caught Reaction',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when this sprite clicked' },
            { tone: 'sound', text: 'start sound [Pop]' },
            { tone: 'looks', text: 'hide' },
            { tone: 'control', text: 'wait (1) seconds' },
            { tone: 'motion', text: 'go to [random position]' },
            { tone: 'looks', text: 'show' },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'My target sprite disappears when I click Red Stop and never comes back!',
        fix: 'Always keep purple “show” at the very top of your Green Flag script so hidden targets reappear every game.',
      },
      {
        trap: 'Making the glide time bigger (like 3 secs) made the game SLOWER instead of faster!',
        fix: 'Glide time = how many seconds it takes to travel. Smaller numbers like 0.6 secs are faster; bigger numbers like 2 secs are slower!',
      },
    ],
    resourceIds: ['mit-ideas', 'rpi-intro', 'scratch-cards'],
    teacherBoardDemo:
      'Ask the class to predict what happens if we change “glide (1) secs” to “glide (0.4) secs” vs “glide (3) secs” — classic misconception busted in 30 seconds!',
  },
  'y4-u6-l5': {
    ids: ['scratch-stage-sprites', 'control-1', 'control-2', 'motion-2'],
    focusNote:
      'Plan your own repetition game: decide which sprites need infinite loops, which need count-controlled repeats, and where each sprite resets on the Stage.',
    blockRecipe: {
      title: 'Game Blueprint: Player + Spawning Targets',
      subtitle: 'Plan one movement loop for the player and a repeat loop for spawning targets',
      readAloud:
        'Player follows mouse pointer forever. Target sprite repeats 10 times: wait 1.5 seconds and create clone of myself. Each clone starts at random x, glides down, and deletes itself.',
      scripts: [
        {
          label: 'Target Spawner Blueprint',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'looks', text: 'hide' },
            {
              tone: 'control',
              shape: 'c-block',
              text: 'repeat (10)',
              children: [
                { tone: 'control', text: 'wait (1.5) seconds' },
                { tone: 'control', text: 'create clone of [myself]' },
              ],
            },
          ],
        },
        {
          label: 'Clone Behaviour Blueprint',
          blocks: [
            { tone: 'control', shape: 'hat', text: 'when I start as a clone' },
            { tone: 'motion', text: 'go to [random position]' },
            { tone: 'looks', text: 'show' },
            { tone: 'control', text: 'wait (2) seconds' },
            { tone: 'control', shape: 'cap', text: 'delete this clone' },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'My game lags and stops spawning clones after a minute!',
        fix: 'Scratch allows a maximum of 300 clones. Always end every clone script with “delete this clone” once caught or finished.',
      },
      {
        trap: 'I tried to add 6 sprites before testing my first one and got tangled in bugs.',
        fix: 'Build and test ONE working target sprite first — once its loop works cleanly, duplicate it or use clones!',
      },
    ],
    resourceIds: ['rpi-intro', 'mit-ideas', 'scratch-cards'],
    teacherBoardDemo:
      'Draw a 3-column Game Design Table on the board (Sprite | Infinite or Count Loop? | What Happens When Touched?) before pupils open Scratch.',
  },
  'y4-u6-l6': {
    ids: ['control-1', 'control-2', 'motion-1', 'looks-2'],
    focusNote:
      'Build and test your Year 4 game using clean Gold loops, “show/hide” resets, collision checks, and sound/costume polish!',
    blockRecipe: {
      title: 'Complete Year 4 Repetition Game Pattern',
      subtitle: 'Smooth infinite patrol + instant reaction when the player catches the sprite',
      readAloud:
        'When green flag clicked, show, go to random position, forever glide 1 second to random position. In a second script, forever if touching Player then start sound Collect, hide, wait 0.8 seconds, go to random position, show.',
      scripts: [
        {
          label: 'Target Patrol Loop',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'looks', text: 'show' },
            {
              tone: 'control',
              shape: 'c-block',
              text: 'forever',
              children: [{ tone: 'motion', text: 'glide (1) secs to [random position]' }],
            },
          ],
        },
        {
          label: 'Collision & Respawn Loop',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            {
              tone: 'control',
              shape: 'c-block',
              text: 'forever',
              children: [
                {
                  tone: 'control',
                  shape: 'c-block',
                  text: 'if <touching [Player]?> then',
                  children: [
                    { tone: 'sound', text: 'start sound [Collect]' },
                    { tone: 'looks', text: 'hide' },
                    { tone: 'control', text: 'wait (0.8) seconds' },
                    { tone: 'motion', text: 'go to [random position]' },
                    { tone: 'looks', text: 'show' },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'Why didn’t my “if touching [Player]” check work while the sprite was gliding?',
        fix: 'Put the “if touching” loop in its OWN separate “when ⚑ clicked → forever” script! While a script is busy running “glide (1) secs”, it pauses blocks underneath it.',
      },
      {
        trap: 'My game keeps running even after I want it to finish.',
        fix: 'Use “stop [all]” from Gold Control when a win or time-up event happens so every loop halts cleanly.',
      },
    ],
    resourceIds: ['mit-ideas', 'rpi-intro', 'scratch-cards'],
    teacherBoardDemo:
      'Show why separating Movement (“glide”) and Collision (“if touching”) into two parallel Green Flag loops makes catching games feel crisp and responsive!',
  },

  // ============================================================================
  // YEAR 5 UNIT 6: Programming B — Selection in Quizzes
  // ============================================================================
  'y5-u6-l1': {
    ids: ['control-1', 'sensing-1', 'operators-1'],
    focusNote:
      'Look closely at the pointy diamond slots in Gold Control “if <> then” — only pointy diamond blocks from Sensing or Operators snap inside!',
    blockRecipe: {
      title: 'Checking a Condition Inside a Loop',
      subtitle: 'Wrap “if <> then” inside “forever” so Scratch keeps checking continuously',
      readAloud:
        'When green flag clicked, forever: if key space pressed then say Condition is TRUE for 2 seconds and start sound Chime.',
      scripts: [
        {
          label: 'Continuous Condition Check',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            {
              tone: 'control',
              shape: 'c-block',
              text: 'forever',
              children: [
                {
                  tone: 'control',
                  shape: 'c-block',
                  text: 'if <key [space] pressed?> then',
                  children: [
                    { tone: 'sound', text: 'start sound [Chime]' },
                    { tone: 'looks', text: 'say [Condition is TRUE!] for (1.5) seconds' },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'My “if <key [space] pressed?> then” block never triggers when I press Space!',
        fix: 'Without a “forever” loop around it, Scratch checks the condition for 1 millisecond when you click Green Flag and then stops checking forever!',
      },
      {
        trap: 'My block won’t fit inside the “if” slot!',
        fix: 'Check the shape: “if <> then” has a pointy hexagonal diamond hole — only pointy Sensing or Operator blocks fit inside.',
      },
    ],
    resourceIds: ['rpi-more', 'scratch-cards', 'mit-ideas'],
    teacherBoardDemo:
      'Run “when ⚑ clicked → if <key space pressed?>” WITHOUT “forever” first so pupils see it fail, then wrap “forever” around it — unforgettable Year 5 moment!',
  },
  'y5-u6-l2': {
    ids: ['control-1', 'looks-1', 'sound-1'],
    focusNote:
      'Use Gold Control “if <> then / else” so your program ALWAYS gives clear feedback: one celebration path when TRUE, and a helpful hint path when FALSE.',
    blockRecipe: {
      title: 'Two-Branch Selection (If…Then…Else)',
      subtitle: 'Only ONE of the two branches runs each time the condition is checked',
      readAloud:
        'If answer equals yes then say Great choice and start sound Win, else say Maybe next time and start sound Boing.',
      scripts: [
        {
          label: 'True Path vs False Path',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'sensing', text: 'ask [Do you enjoy Coding? (yes / no)] and wait' },
            {
              tone: 'control',
              shape: 'c-block',
              text: 'if <(answer) = [yes]> then',
              children: [
                { tone: 'sound', text: 'start sound [Win]' },
                { tone: 'looks', text: 'say [Brilliant — let’s code!] for (2) seconds' },
              ],
              elseChildren: [
                { tone: 'sound', text: 'start sound [Boing]' },
                { tone: 'looks', text: 'say [Stick with it — you will love Scratch!] for (2) seconds' },
              ],
            },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'I used a plain “if…then” block, so nothing happens at all when the answer is wrong!',
        fix: 'Switch to the two-gap “if <> then / else” block from Gold Control so the player always gets helpful feedback either way.',
      },
      {
        trap: 'My code runs BOTH the right message and the wrong message!',
        fix: 'Make sure the wrong-answer blocks are snapped inside the “else” gap, not accidentally dangling underneath the entire “if / else” block.',
      },
    ],
    resourceIds: ['rpi-more', 'scratch-cards', 'mit-ideas'],
    teacherBoardDemo:
      'Trace the two branches with your finger on the board: “Scratch asks the diamond question — if YES take the top road; if NO take the bottom road — never both!”',
  },
  'y5-u6-l3': {
    ids: ['sensing-1', 'operators-1', 'control-1', 'looks-1'],
    focusNote:
      'The classic Scratch Quiz Pattern: Light Blue “ask…and wait” → Gold “if / else” → Green “(answer) = (correct)” → Purple “say” feedback!',
    blockRecipe: {
      title: 'The Golden Scratch Quiz Question Pattern',
      subtitle: 'Drag the light-blue (answer) oval into the left side of green ( ) = ( )',
      readAloud:
        'When green flag clicked, ask Which planet is known as the Red Planet and wait. If answer equals Mars then start sound Win and say Well done Mars is right for 2 seconds, else start sound Oops and say Good try the answer is Mars for 2 seconds.',
      scripts: [
        {
          label: 'Complete Single Quiz Question',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'sensing', text: 'ask [Which planet is known as the Red Planet?] and wait' },
            {
              tone: 'control',
              shape: 'c-block',
              text: 'if <(answer) = [Mars]> then',
              children: [
                { tone: 'sound', text: 'start sound [Win]' },
                { tone: 'looks', text: 'say [Well done! Mars is right!] for (2) seconds' },
              ],
              elseChildren: [
                { tone: 'sound', text: 'start sound [Oops]' },
                { tone: 'looks', text: 'say [Good try! The answer is Mars.] for (2) seconds' },
              ],
            },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'I typed Mars accurately, but Scratch still says I got it wrong!',
        fix: 'Check the left side of the green “=” block! You must drag the light-blue “(answer)” oval block into it — do NOT type the word “answer” in white text!',
      },
      {
        trap: 'Capital letters vs lowercase — does “mars” count as equal to “Mars”?',
        fix: 'Good news! Scratch’s green “=” block ignores CAPITAL/lowercase differences, so “mars” and “Mars” both match — just watch out for extra spaces!',
      },
    ],
    resourceIds: ['rpi-more', 'scratch-cards', 'mit-ideas'],
    teacherBoardDemo:
      'Highlight the #1 Year 5 trap live: typing the word “answer” instead of snapping the light-blue “(answer)” reporter oval into the green “=” operator!',
  },
  'y5-u6-l4': {
    ids: ['sensing-1', 'operators-1', 'variables-1', 'variables-dialog'],
    focusNote:
      'Design a multi-question quiz with a live Orange “score” variable, Light Blue “ask/answer” blocks, and Green “or” / “contains?” checks for smart marking.',
    blockRecipe: {
      title: 'Multi-Question Scored Quiz with Smart Marking',
      subtitle: 'Reset score to 0 at the start, add 1 on each TRUE branch, and accept synonyms with “or”',
      readAloud:
        'When green flag clicked, set score to 0, ask How many legs does an octopus have and wait. If answer equals 8 or answer equals eight then change score by 1 and say Correct, else say Almost the answer is 8.',
      scripts: [
        {
          label: 'Scored Question + Flexible “or” Check',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'variables', text: 'set [score] to (0)' },
            { tone: 'sensing', text: 'ask [How many legs does an octopus have?] and wait' },
            {
              tone: 'control',
              shape: 'c-block',
              text: 'if <<(answer) = [8]> or <(answer) = [eight]>> then',
              children: [
                { tone: 'variables', text: 'change [score] by (1)' },
                { tone: 'sound', text: 'start sound [Win]' },
                { tone: 'looks', text: 'say [Spot on! +1 point!] for (2) seconds' },
              ],
              elseChildren: [
                { tone: 'looks', text: 'say [Almost! An octopus has 8 legs.] for (2) seconds' },
              ],
            },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'My score started at 3 from the last player’s quiz!',
        fix: 'Put orange “set [score] to (0)” at the very top right under “when ⚑ clicked” so every new player starts fairly at zero.',
      },
      {
        trap: 'Question 2 appears underneath Question 1’s “else” instead of running for everyone!',
        fix: 'Snap Question 2’s “ask…and wait” cleanly BELOW the entire Question 1 “if / else” block so every player gets all questions.',
      },
    ],
    resourceIds: ['rpi-more', 'scratch-cards', 'mit-ideas'],
    teacherBoardDemo:
      'Show pupils how snapping two green “=” diamonds into a green “<> or <>” block lets a quiz accept both “8” and “eight” without frustrating players.',
  },
  'y5-u6-l5': {
    ids: ['control-1', 'sensing-1', 'operators-2', 'variables-1'],
    focusNote:
      'Test both branches (right AND wrong answers!) and check spelling, “set score to 0” on Green Flag, and forgiving “contains?” checks.',
    blockRecipe: {
      title: 'Forgiving Answer Check & Debugging Test',
      subtitle: 'Use green “[answer] contains […]?” so extra words like “It is Mars” still pass!',
      readAloud:
        'Ask Which planet is known as the Red Planet and wait. If answer contains Mars then change score by 1 and say Correct, else say Not quite it is Mars.',
      scripts: [
        {
          label: 'Smarter Keyword Marking',
          blocks: [
            { tone: 'sensing', text: 'ask [Which planet is the Red Planet?] and wait' },
            {
              tone: 'control',
              shape: 'c-block',
              text: 'if <[answer] contains [Mars]?> then',
              children: [
                { tone: 'variables', text: 'change [score] by (1)' },
                { tone: 'looks', text: 'say [Correct — Mars!] for (2) seconds' },
              ],
              elseChildren: [
                { tone: 'looks', text: 'say [Good guess! It is Mars.] for (2) seconds' },
              ],
            },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'A sneaky trailing space inside “= [Mars ]” makes every single answer fail!',
        fix: 'Click inside your expected-answer box and press Backspace after the last letter to make sure no invisible space is hiding there.',
      },
      {
        trap: 'I tested my quiz by typing only correct answers — is that enough?',
        fix: 'No! Real software testers test EVERY branch: try a right answer, a wrong answer, and a silly answer to prove both “then” and “else” work.',
      },
    ],
    resourceIds: ['rpi-more', 'scratch-cards', 'mit-ideas'],
    teacherBoardDemo:
      'Have pupils swap seats for 3 minutes of “Partner QA Testing”: each tester must deliberately answer Q1 right and Q2 wrong and note whether the score updates accurately.',
  },
  'y5-u6-l6': {
    ids: ['control-1', 'looks-1', 'variables-1', 'my-blocks-1'],
    focusNote:
      'Polish your final Year 5 quiz with backdrop changes, personalised score summaries using green “join”, or even a tidy pink “My Block” for asking questions!',
    blockRecipe: {
      title: 'Quiz Finale Summary + Optional Custom Block',
      subtitle: 'Combine green “join” with your score variable for a polished final screen',
      readAloud:
        'Switch backdrop to Results, say join You scored and score and out of 5 for 4 seconds. Optional Greater Depth: define ask question with inputs q and rightAnswer.',
      scripts: [
        {
          label: 'Polished Results Screen',
          blocks: [
            { tone: 'looks', text: 'switch backdrop to [Results]' },
            { tone: 'sound', text: 'start sound [Cheer]' },
            {
              tone: 'looks',
              text: 'say (join [Well done! Final score: ] (score)) for (4) seconds',
            },
          ],
        },
        {
          label: 'Greater Depth: Reusable My Block',
          blocks: [
            { tone: 'my-blocks', shape: 'hat', text: 'define ask quiz (q) answer (right)' },
            { tone: 'sensing', text: 'ask (q) and wait' },
            {
              tone: 'control',
              shape: 'c-block',
              text: 'if <(answer) = (right)> then',
              children: [
                { tone: 'variables', text: 'change [score] by (1)' },
                { tone: 'looks', text: 'say [Correct!] for (1.5) seconds' },
              ],
              elseChildren: [{ tone: 'looks', text: 'say [Not quite!] for (1.5) seconds' }],
            },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'My “join” speech bubble says “Final score:5” squished together with no space!',
        fix: 'Type one tiny space at the end of the first text box: “[Final score: ]” so there is a clean gap before the number.',
      },
      {
        trap: 'When I restart the quiz, it stays stuck on the Results backdrop.',
        fix: 'Add “switch backdrop to [QuizStage]” right underneath “when ⚑ clicked” so every new run opens on the welcome screen.',
      },
    ],
    resourceIds: ['rpi-more', 'mit-ideas', 'scratch-cards'],
    teacherBoardDemo:
      'Show Green-rated pupils how a single pink “define ask quiz (q) answer (right)” block turns a 50-block quiz into 5 super-tidy one-line blocks!',
  },

  // ============================================================================
  // YEAR 6 UNIT 3: Programming A — Variables in Games
  // ============================================================================
  'y6-u3-l1': {
    ids: ['variables-1', 'variables-dialog', 'events-1'],
    focusNote:
      'Meet Orange Variables! Click “Make a Variable”, name it clearly (e.g. score), choose “For all sprites”, and see how values update live on the Stage.',
    blockRecipe: {
      title: 'Live Scoreboard Variable Test',
      subtitle: 'Watch the orange monitor on the Stage update instantly as the variable changes',
      readAloud:
        'When green flag clicked, set score to 0. When this sprite clicked, change score by 1 and say score for 1 second.',
      scripts: [
        {
          label: 'Reset & Test Variable',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'variables', text: 'set [score] to (0)' },
            { tone: 'variables', text: 'show variable [score]' },
          ],
        },
        {
          label: 'Update on Click',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when this sprite clicked' },
            { tone: 'variables', text: 'change [score] by (1)' },
            { tone: 'sound', text: 'start sound [Coin]' },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'I left my variable named “my variable” — now I have 3 variables and cannot tell them apart!',
        fix: 'Right-click “my variable” to rename or delete it, and always give variables clear meaningful names like “score”, “lives”, or “timer”.',
      },
      {
        trap: 'Sprite 2 cannot see or change the score variable I made!',
        fix: 'When creating a shared scoreboard, always select “For all sprites” (NOT “For this sprite only”) in the New Variable popup.',
      },
    ],
    resourceIds: ['rpi-more', 'scratch-cards', 'mit-ideas'],
    teacherBoardDemo:
      'Hold up a labelled box or cup in class (“score”) and drop counters in/empty it out — physically linking “set to 0” (empty the box) vs “change by 1” (add 1 counter).',
  },
  'y6-u3-l2': {
    ids: ['variables-1', 'variables-dialog', 'events-1', 'looks-1'],
    focusNote:
      'Master SET vs CHANGE: always “set score to 0” under Green Flag, and use “change score by (1)” or “(−1)” when sprites are clicked or caught.',
    blockRecipe: {
      title: 'Golden Rule: SET to Reset · CHANGE to Score',
      subtitle: 'Use positive numbers (+1) for rewards and negative numbers (−1) for hazards',
      readAloud:
        'When green flag clicked, set score to 0 and set lives to 3. On a coin sprite, when clicked change score by 1. On a hazard sprite, when clicked change lives by minus 1.',
      scripts: [
        {
          label: 'Start-of-Game Initialisation',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'variables', text: 'set [score] to (0)' },
            { tone: 'variables', text: 'set [lives] to (3)' },
          ],
        },
        {
          label: 'Good Target (+1) vs Hazard (−1)',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when this sprite clicked' },
            { tone: 'variables', text: 'change [score] by (1)' },
            { tone: 'sound', text: 'start sound [Coin]' },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'My score goes up to 1 on the first click, then gets stuck at 1 forever!',
        fix: 'You used “set [score] to (1)” instead of “change [score] by (1)”! SET overwrites the box; CHANGE adds to what is already inside.',
      },
      {
        trap: 'My score keeps climbing from the previous game instead of starting at 0.',
        fix: 'Add “set [score] to (0)” directly beneath “when ⚑ clicked” on your Stage or main sprite.',
      },
    ],
    resourceIds: ['rpi-more', 'mit-ideas', 'scratch-cards'],
    teacherBoardDemo:
      'Project the classic SET vs CHANGE bug side-by-side on the board and click the sprite 3 times — pupils immediately spot why “set score to 1” freezes at 1!',
  },
  'y6-u3-l3': {
    ids: ['variables-1', 'control-1', 'control-2', 'operators-1'],
    focusNote:
      'Upgrade your game with a countdown “timer” variable, a Gold “repeat until (timer = 0)” loop, and “stop [all]” when time runs out.',
    blockRecipe: {
      title: '30-Second Countdown Timer Script',
      subtitle: 'Count down by −1 every second and halt the whole game cleanly at 0',
      readAloud:
        'When green flag clicked, set timer to 30. Repeat until timer equals 0: wait 1 second, change timer by minus 1. Then say Time is up for 2 seconds and stop all.',
      scripts: [
        {
          label: 'Countdown Timer (Place on Stage or Controller)',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'variables', text: 'set [timer] to (30)' },
            {
              tone: 'control',
              shape: 'c-block',
              text: 'repeat until <(timer) = (0)>',
              children: [
                { tone: 'control', text: 'wait (1) seconds' },
                { tone: 'variables', text: 'change [timer] by (-1)' },
              ],
            },
            { tone: 'sound', text: 'start sound [Buzzer]' },
            { tone: 'looks', text: 'say [Time’s up!] for (2) seconds' },
            { tone: 'control', shape: 'cap', text: 'stop [all]' },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'My timer counts UP (31, 32, 33…) and never stops!',
        fix: 'Check the sign inside “change [timer] by (-1)” — you need a minus sign so it counts DOWN to 0.',
      },
      {
        trap: 'Players can still click coins and gain points after Time’s Up!',
        fix: 'Always snap gold “stop [all]” at the bottom of your countdown script so every sprite halts when timer hits 0.',
      },
    ],
    resourceIds: ['rpi-more', 'scratch-cards', 'mit-ideas'],
    teacherBoardDemo:
      'Test the countdown with “set [timer] to (5)” during development so pupils do not waste 30 seconds waiting on every single test run, then set it back to 30 at the end!',
  },
  'y6-u3-l4': {
    ids: ['scratch-stage-sprites', 'variables-dialog', 'motion-2', 'sensing-1'],
    focusNote:
      'Design your Year 6 collector game: list every variable (“score”, “lives”, “timer”), plan sprite start coordinates, and map out “touching?” rules.',
    blockRecipe: {
      title: 'Collector Game Initialisation & Smooth Player Control',
      subtitle: 'Plan clean starting positions (bottom y = −140) and smooth arrow movement',
      readAloud:
        'When green flag clicked, set score to 0, set lives to 3, go to x 0 y minus 140. Forever: if right arrow pressed change x by 10; if left arrow pressed change x by minus 10.',
      scripts: [
        {
          label: 'Catcher Sprite Setup & Smooth Left/Right',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'variables', text: 'set [score] to (0)' },
            { tone: 'variables', text: 'set [lives] to (3)' },
            { tone: 'motion', text: 'go to x: (0) y: (-140)' },
            {
              tone: 'control',
              shape: 'c-block',
              text: 'forever',
              children: [
                {
                  tone: 'control',
                  shape: 'c-block',
                  text: 'if <key [right arrow] pressed?> then',
                  children: [{ tone: 'motion', text: 'change x by (10)' }],
                },
                {
                  tone: 'control',
                  shape: 'c-block',
                  text: 'if <key [left arrow] pressed?> then',
                  children: [{ tone: 'motion', text: 'change x by (-10)' }],
                },
              ],
            },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'My catcher feels jerky and pauses before moving when I hold an arrow key.',
        fix: 'Use “forever → if <key [right arrow] pressed?> then change x by (10)” instead of “when [right arrow] key pressed” for buttery-smooth arcade controls!',
      },
      {
        trap: 'I put “set [score] to (0)” on 4 different sprites and now they clash.',
        fix: 'Keep ONE clean initialisation script (usually on the Stage or Player sprite) responsible for resetting all shared variables.',
      },
    ],
    resourceIds: ['rpi-more', 'mit-ideas', 'scratch-cards'],
    teacherBoardDemo:
      'Compare “when [right arrow] key pressed” (typing pause) vs “forever + if <key pressed?>” (instant arcade glide) live on the whiteboard!',
  },
  'y6-u3-l5': {
    ids: ['variables-1', 'sensing-1', 'operators-1', 'control-1'],
    focusNote:
      'Turn your design into code: use “pick random” (Green) to respawn falling sprites at y: 180, “touching?” (Light Blue) for collisions, and Orange variables for scoring!',
    blockRecipe: {
      title: 'Falling Collectible Script (Catch + Respawn)',
      subtitle: 'Respawn at top y: 180 immediately when caught OR when hitting the bottom edge',
      readAloud:
        'When green flag clicked, go to x pick random minus 200 to 200 y 180. Forever: change y by minus 5. If touching Catcher then change score by 1, start sound Pop, go to random x y 180. If y position less than minus 170 then go to random x y 180.',
      scripts: [
        {
          label: 'Falling Star / Coin Sprite',
          blocks: [
            { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
            { tone: 'motion', text: 'go to x: (pick random (-200) to (200)) y: (180)' },
            {
              tone: 'control',
              shape: 'c-block',
              text: 'forever',
              children: [
                { tone: 'motion', text: 'change y by (-5)' },
                {
                  tone: 'control',
                  shape: 'c-block',
                  text: 'if <touching [Catcher]?> then',
                  children: [
                    { tone: 'variables', text: 'change [score] by (1)' },
                    { tone: 'sound', text: 'start sound [Pop]' },
                    { tone: 'motion', text: 'go to x: (pick random (-200) to (200)) y: (180)' },
                  ],
                },
                {
                  tone: 'control',
                  shape: 'c-block',
                  text: 'if <(y position) < (-170)> then',
                  children: [
                    { tone: 'motion', text: 'go to x: (pick random (-200) to (200)) y: (180)' },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'One single catch made my score skyrocket from 0 to +47!',
        fix: 'You forgot to teleport the falling sprite back to y: 180 inside the “if touching” block — so while it passes through the Catcher, Scratch adds +1 on every frame!',
      },
      {
        trap: 'My falling star sits stuck at the bottom of the Stage forever.',
        fix: 'Add “if <(y position) < (-170)> then go to x: (pick random (-200) to (200)) y: (180)” so missed items loop back to the sky.',
      },
    ],
    resourceIds: ['rpi-more', 'mit-ideas', 'scratch-cards'],
    teacherBoardDemo:
      'Demo the “+47 runaway score” bug on purpose by removing the respawn “go to” block — pupils cheer when they see why instant respawn fixes runaway points!',
  },
  'y6-u3-l6': {
    ids: ['variables-1', 'operators-1', 'my-blocks-1', 'my-blocks-dialog'],
    focusNote:
      'Add a “highScore” variable using Green “>” comparison, polish Stage monitors with “show/hide variable”, or tidy repeated respawn scripts into your own pink “My Block” before sharing!',
    blockRecipe: {
      title: 'High Score Tracker + Reusable “Respawn” Custom Block',
      subtitle: 'NEVER reset highScore to 0 on Green Flag — only update it when beaten!',
      readAloud:
        'High score check: if score is greater than highScore then set highScore to score and say New High Score for 2 seconds. Custom block: define respawn at top, go to x pick random minus 200 to 200 y 180.',
      scripts: [
        {
          label: 'High Score Check (Run at Game End)',
          blocks: [
            {
              tone: 'control',
              shape: 'c-block',
              text: 'if <(score) > (highScore)> then',
              children: [
                { tone: 'variables', text: 'set [highScore] to (score)' },
                { tone: 'sound', text: 'start sound [Tada]' },
                { tone: 'looks', text: 'say [NEW HIGH SCORE!] for (2) seconds' },
              ],
            },
          ],
        },
        {
          label: 'Greater Depth: Custom “My Block”',
          blocks: [
            { tone: 'my-blocks', shape: 'hat', text: 'define respawn at top' },
            { tone: 'motion', text: 'go to x: (pick random (-200) to (200)) y: (180)' },
          ],
        },
      ],
    },
    commonTraps: [
      {
        trap: 'My High Score wipes back to 0 every time a new player clicks Green Flag!',
        fix: 'Reset “score” to 0 on Green Flag, NEVER reset “highScore” to 0! High Score should only change when “(score) > (highScore)”.',
      },
      {
        trap: 'My Stage looks cluttered with 5 giant orange variable boxes covering the game.',
        fix: 'Right-click any variable monitor on the Stage and choose “large readout” (clean number only), or use “hide variable” on your title screen.',
      },
    ],
    resourceIds: ['rpi-more', 'mit-ideas', 'scratch-cards'],
    teacherBoardDemo:
      'Right-click a variable badge on the Stage to show “Normal readout”, “Large readout”, and “Slider” — instant professional game-HUD upgrade for Year 6!',
  },
};

const DEFAULT_FALLBACK_RECIPE: ScratchBlockRecipe = {
  title: 'Starter Scratch Script Pattern',
  subtitle: 'Snap a Yellow Events hat block on top, then stack actions underneath',
  readAloud: 'When green flag clicked, go to x 0 y 0, say Ready to code for 2 seconds.',
  scripts: [
    {
      label: 'Clean Starter Script',
      blocks: [
        { tone: 'events', shape: 'hat', text: 'when ⚑ clicked' },
        { tone: 'motion', text: 'go to x: (0) y: (0)' },
        { tone: 'looks', text: 'say [Ready to code!] for (2) seconds' },
      ],
    },
  ],
};

const DEFAULT_FALLBACK_TRAPS: ScratchLessonTrap[] = [
  {
    trap: 'Blue Motion blocks disappeared from the left side!',
    fix: 'Click your Sprite icon in the bottom-right Sprite Pane (not the Stage/Backdrop box).',
  },
  {
    trap: 'My script does not reset cleanly on the second run.',
    fix: 'Add starting position, costume, and variable reset blocks right beneath “when ⚑ clicked”.',
  },
];

export function getScratchGuideForLesson(lesson: Lesson, unit: Unit): LessonScratchGuide {
  const explicit = LESSON_SCRATCH_RULES[lesson.id];
  if (explicit) {
    return {
      isScratchLesson: true,
      focusNote: explicit.focusNote,
      visuals: explicit.ids
        .map((id) => SCRATCH_VISUAL_BY_ID[id])
        .filter((v): v is ScratchVisualCard => Boolean(v)),
      blockRecipe: explicit.blockRecipe,
      commonTraps: explicit.commonTraps,
      curatedResources: explicit.resourceIds
        .map((id) => SCRATCH_RESOURCE_BY_ID[id])
        .filter((r): r is ScratchCuratedResource => Boolean(r)),
      teacherBoardDemo: explicit.teacherBoardDemo,
    };
  }

  const isScratchByTool = (unit.softwareTool ?? '').toLowerCase().includes('scratch');
  if (isScratchByTool) {
    return {
      isScratchLesson: true,
      focusNote:
        'Use these real Scratch 3.0 window and block screenshots to see exactly where to click and which colour category to open.',
      visuals: ['scratch-editor-overview', 'events-1', 'control-1']
        .map((id) => SCRATCH_VISUAL_BY_ID[id])
        .filter((v): v is ScratchVisualCard => Boolean(v)),
      blockRecipe: DEFAULT_FALLBACK_RECIPE,
      commonTraps: DEFAULT_FALLBACK_TRAPS,
      curatedResources: SCRATCH_CURATED_RESOURCES.slice(0, 3),
      teacherBoardDemo:
        'Model snapping blocks under a Yellow Events hat block on the board and point to the faint sprite watermark in the top-right corner.',
    };
  }

  return {
    isScratchLesson: false,
    focusNote: '',
    visuals: [],
    blockRecipe: null,
    commonTraps: [],
    curatedResources: [],
    teacherBoardDemo: '',
  };
}

export function isScratchUnit(unit: Unit | null | undefined): boolean {
  if (!unit) return false;
  if ((unit.softwareTool ?? '').toLowerCase().includes('scratch')) return true;
  if (unit.title.toLowerCase().includes('scratch')) return true;
  const prefix = `${unit.id}-`;
  return Object.keys(LESSON_SCRATCH_RULES).some((lessonId) => lessonId.startsWith(prefix));
}


