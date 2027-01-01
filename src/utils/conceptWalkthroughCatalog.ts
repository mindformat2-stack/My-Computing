import type { Lesson, Unit } from '../types/afl';
import { resolveUnitStrandKey } from './unitPresentationTheme';

export type ConceptWalkthroughId =
  | 'networks-packets'
  | 'coding-loops'
  | 'data-sensors'
  | 'media-pixels'
  | 'safety-shield';

export interface WalkthroughChapter {
  id: string;
  label: string;
  /** Normalised timeline range [0, 1] */
  start: number;
  end: number;
  /** Natural British English caption synced with scene motion */
  caption: string;
}

export interface WalkthroughArabicTerm {
  english: string;
  arabic: string;
}

export interface ProgressiveHintStep {
  step: 1 | 2 | 3;
  tierLabel: 'Visual Clue' | 'Guided Question' | 'Worked Strategy';
  text: string;
}

export interface ConceptWalkthroughSpec {
  id: ConceptWalkthroughId;
  domainLabel: string;
  shortLabel: string;
  title: string;
  subtitle: string;
  mascotName: string;
  coMascotName: string;
  mascotAvatarSrc: string;
  coMascotAvatarSrc: string;
  companionBubble: string;
  ncStrandBadge: string;
  durationSeconds: number;
  chapters: readonly WalkthroughChapter[];
  arabicKeyTerms: readonly WalkthroughArabicTerm[];
  progressiveHints: readonly ProgressiveHintStep[];
  googleFlowPrompt: string;
}

export const CONCEPT_WALKTHROUGH_CATALOG: Record<ConceptWalkthroughId, ConceptWalkthroughSpec> = {
  'networks-packets': {
    id: 'networks-packets',
    domainLabel: 'Computing Systems & Networks',
    shortLabel: 'Packet Routing',
    title: 'How Data Packets Travel Across Wi-Fi & Fibre',
    subtitle: 'Watch a message split into numbered packets, route through a school Wi-Fi router, and reassemble safely.',
    mascotName: 'BitBot',
    coMascotName: 'SparkyChip',
    mascotAvatarSrc: '/assets/extracted-characters/avatar-bitbot.jpg',
    coMascotAvatarSrc: '/assets/extracted-characters/avatar-sparkychip.jpg',
    companionBubble: 'Big files travel faster when we slice them into tiny numbered packets!',
    ncStrandBadge: 'Systems & Networks · Y3–Y6',
    durationSeconds: 18,
    chapters: [
      {
        id: 'split',
        label: '1. Split',
        start: 0,
        end: 0.25,
        caption: 'BitBot taps a tablet to send a digital letter, splitting it into three numbered data packets: 1/3, 2/3, and 3/3.',
      },
      {
        id: 'route',
        label: '2. Route',
        start: 0.25,
        end: 0.55,
        caption: 'Each packet zips along glowing Royal Blue fibre-optic paths and reaches the school Wi-Fi router.',
      },
      {
        id: 'hop',
        label: '3. Forward',
        start: 0.55,
        end: 0.8,
        caption: 'The router checks every destination address and guides each packet smoothly towards the cloud server tower.',
      },
      {
        id: 'reassemble',
        label: '4. Reassemble',
        start: 0.8,
        end: 1,
        caption: 'All three packets arrive in order and snap back together into the complete golden message!',
      },
    ],
    arabicKeyTerms: [
      { english: 'Packet', arabic: 'حزمة بيانات' },
      { english: 'Router', arabic: 'جهاز التوجيه' },
      { english: 'Network', arabic: 'شبكة حاسوب' },
      { english: 'Server', arabic: 'خادم' },
    ],
    progressiveHints: [
      {
        step: 1,
        tierLabel: 'Visual Clue',
        text: 'Watch the gold labels 1/3, 2/3, and 3/3 on each glowing cube as it leaves BitBot’s tablet.',
      },
      {
        step: 2,
        tierLabel: 'Guided Question',
        text: 'Why do you think each packet carries a sequence number before entering the Wi-Fi router?',
      },
      {
        step: 3,
        tierLabel: 'Worked Strategy',
        text: 'If one packet takes a slower route or drops out, the numbers tell the receiving computer how to put the message back in exact order.',
      },
    ],
    googleFlowPrompt:
      'Smooth 16:9 3D Pixar-style educational animation inside a bright computing lab styled in Royal Blue (#1E3A8A), Deep Navy (#0F172A), crisp White, and Warm Gold (#F59E0B). A friendly blue-and-gold robot mascot (BitBot) taps a sleek glass tablet, splitting a glowing golden letter into three neat numbered cubes (1/3, 2/3, 3/3) that glide smoothly along curved luminous Royal Blue fibre-optic pathways through a white-and-gold Wi-Fi router tower into a glass cloud server where they snap back together in sparkling Warm Gold light. Clean studio lighting, smooth steady tracking shot, no text watermarks, reassuring KS2 clarity.',
  },

  'coding-loops': {
    id: 'coding-loops',
    domainLabel: 'Programming & Algorithms',
    shortLabel: 'Repeat Loops',
    title: 'How a Repeat 4× Loop Builds a Perfect Square',
    subtitle: 'See how snapping two commands inside a loop guides GearBot around all four corners cleanly.',
    mascotName: 'NovaCoder',
    coMascotName: 'GearBot',
    mascotAvatarSrc: '/assets/extracted-characters/avatar-novacoder.jpg',
    coMascotAvatarSrc: '/assets/extracted-characters/avatar-robot-inventor.jpg',
    companionBubble: 'A repeat loop saves blocks and makes debugging much easier!',
    ncStrandBadge: 'Programming · Y3–Y6',
    durationSeconds: 18,
    chapters: [
      {
        id: 'snap',
        label: '1. Snap Loop',
        start: 0,
        end: 0.25,
        caption: 'NovaCoder snaps MOVE FORWARD and TURN RIGHT 90° neatly inside a glowing REPEAT 4× loop block.',
      },
      {
        id: 'side1',
        label: '2. Corners 1–2',
        start: 0.25,
        end: 0.55,
        caption: 'GearBot rolls forward along the grid, lighting corner 1, turns 90 degrees right, and lights corner 2.',
      },
      {
        id: 'side3',
        label: '3. Corners 3–4',
        start: 0.55,
        end: 0.82,
        caption: 'The programme repeats the exact same two instructions to light corners 3 and 4 without extra blocks.',
      },
      {
        id: 'celebrate',
        label: '4. Square Complete',
        start: 0.82,
        end: 1,
        caption: 'Four repeats complete a closed 360-degree golden square — efficient, tidy code with zero wasted steps!',
      },
    ],
    arabicKeyTerms: [
      { english: 'Algorithm', arabic: 'خوارزمية' },
      { english: 'Repeat Loop', arabic: 'حلقة تكرار' },
      { english: 'Sequence', arabic: 'تسلسل' },
      { english: 'Debug', arabic: 'تصحيح الأخطاء' },
    ],
    progressiveHints: [
      {
        step: 1,
        tierLabel: 'Visual Clue',
        text: 'Count how many glowing Warm Gold corners light up as GearBot finishes one full loop.',
      },
      {
        step: 2,
        tierLabel: 'Guided Question',
        text: 'What angle does GearBot turn at every corner so that 4 turns add up to a full 360° circle?',
      },
      {
        step: 3,
        tierLabel: 'Worked Strategy',
        text: 'Divide 360° by the number of sides (360 ÷ 4 = 90°). Put MOVE FORWARD and TURN RIGHT 90° inside REPEAT 4×.',
      },
    ],
    googleFlowPrompt:
      'Smooth 16:9 3D Pixar-style educational animation inside a modern coding workbench styled in Royal Blue (#1E3A8A), Deep Navy (#0F172A), crisp White, and Warm Gold (#F59E0B). A bright young coder mascot (NovaCoder) snaps translucent Royal Blue and Warm Gold glass code blocks together, wrapping MOVE FORWARD and TURN RIGHT 90 degrees inside a REPEAT 4x bracket. Beside the blocks, a cheerful wheeled robot (GearBot) glides across a clean glass grid tracing a glowing Warm Gold square path and illuminating corners 1, 2, 3, and 4 with emerald and gold sparks. Crisp daylight studio lighting, steady isometric-front framing, no watermarks, child-friendly KS2 style.',
  },

  'data-sensors': {
    id: 'data-sensors',
    domainLabel: 'Data & Information',
    shortLabel: 'Smart Sensors',
    title: 'Smart Classroom Sensor Conservatory',
    subtitle: 'Observe how real-world sunlight and temperature sensors stream live readings into a clear glass chart.',
    mascotName: 'DataPanda',
    coMascotName: 'SparkyChip',
    mascotAvatarSrc: '/assets/extracted-characters/avatar-datapanda.jpg',
    coMascotAvatarSrc: '/assets/extracted-characters/avatar-sparkychip.jpg',
    companionBubble: 'Sensors turn real-world light and warmth into numbers we can graph!',
    ncStrandBadge: 'Data & Information · Y3–Y6',
    durationSeconds: 18,
    chapters: [
      {
        id: 'sunbeams',
        label: '1. Capture Input',
        start: 0,
        end: 0.25,
        caption: 'Warm golden sunbeams shine onto the smart conservatory plant, activating its light and temperature sensors.',
      },
      {
        id: 'telemetry',
        label: '2. Stream Data',
        start: 0.25,
        end: 0.55,
        caption: 'SparkyChip beams tiny wireless data pulses carrying live lux and degrees Celsius measurements to DataPanda’s tablet.',
      },
      {
        id: 'chart',
        label: '3. Plot Chart',
        start: 0.55,
        end: 0.82,
        caption: 'Each logged reading lifts the translucent glass bar chart higher so trends are easy to compare at a glance.',
      },
      {
        id: 'optimal',
        label: '4. Decide Action',
        start: 0.82,
        end: 1,
        caption: 'When light and warmth reach the healthy zone, the status ring glows Emerald Optimal so the plant thrives!',
      },
    ],
    arabicKeyTerms: [
      { english: 'Sensor', arabic: 'مستشعر' },
      { english: 'Data Logger', arabic: 'مسجل البيانات' },
      { english: 'Bar Chart', arabic: 'مخطط أعمدة' },
      { english: 'Variable', arabic: 'متغير' },
    ],
    progressiveHints: [
      {
        step: 1,
        tierLabel: 'Visual Clue',
        text: 'Watch the pulsing golden dots travelling from the plant probe to the rising glass bars on the right.',
      },
      {
        step: 2,
        tierLabel: 'Guided Question',
        text: 'Why is a bar chart easier to read than a long list of raw sensor numbers?',
      },
      {
        step: 3,
        tierLabel: 'Worked Strategy',
        text: 'Compare bar heights side by side to spot the highest reading, then check whether the circular status ring turns Emerald Optimal.',
      },
    ],
    googleFlowPrompt:
      'Smooth 16:9 3D Pixar-style educational animation inside a sunlit smart-school science conservatory styled in Royal Blue (#1E3A8A), crisp White, Emerald (#10B981), and Warm Gold (#F59E0B). A friendly 3D panda data-scientist mascot (DataPanda) stands beside a cheerful microchip companion (SparkyChip) next to a potted smart-sensor plant. Warm golden sunbeams hit a tiny sensor probe, sending glowing wireless light pulses into a floating Royal Blue glass bar chart that rises smoothly as a circular status ring transitions from Warm Gold to glowing Emerald green. Clean glass-house studio lighting, calm smooth dolly motion, no text watermarks, child-friendly KS2 clarity.',
  },

  'media-pixels': {
    id: 'media-pixels',
    domainLabel: 'Creating Media',
    shortLabel: 'Pixels & RGB',
    title: 'Inside a Digital Picture: Pixels & RGB Colour Mixing',
    subtitle: 'Zoom into a smooth golden star emblem to uncover square pixels lit by Red, Green, and Blue light.',
    mascotName: 'Pixelina',
    coMascotName: 'ByteFox',
    mascotAvatarSrc: '/assets/extracted-characters/avatar-pixelina.jpg',
    coMascotAvatarSrc: '/assets/extracted-characters/avatar-bytefox.jpg',
    companionBubble: 'Every digital picture is a mosaic of tiny square pixels glowing with RGB light!',
    ncStrandBadge: 'Creating Media · Y3–Y6',
    durationSeconds: 18,
    chapters: [
      {
        id: 'canvas',
        label: '1. Glass Canvas',
        start: 0,
        end: 0.25,
        caption: 'Pixelina and ByteFox admire a crisp golden star emblem glowing on their studio glass canvas.',
      },
      {
        id: 'zoom',
        label: '2. Optical Zoom',
        start: 0.25,
        end: 0.55,
        caption: 'As the lens zooms deep into the star’s edge, the smooth shape reveals a neat grid of individual square pixels.',
      },
      {
        id: 'rgb',
        label: '3. Mix RGB Light',
        start: 0.55,
        end: 0.82,
        caption: 'Tapping one square pixel opens Red, Green, and Blue light sliders that blend together to illuminate bright Warm Gold.',
      },
      {
        id: 'mosaic',
        label: '4. Full Mosaic',
        start: 0.82,
        end: 1,
        caption: 'Zooming back out shows thousands of glowing RGB pixels joining together into a crisp finished image!',
      },
    ],
    arabicKeyTerms: [
      { english: 'Pixel', arabic: 'بكسل' },
      { english: 'Bitmap', arabic: 'صورة نقطية' },
      { english: 'RGB Colour', arabic: 'ألوان RGB' },
      { english: 'Resolution', arabic: 'الدقة' },
    ],
    progressiveHints: [
      {
        step: 1,
        tierLabel: 'Visual Clue',
        text: 'Watch the star’s curved outline break into neat little squares during Chapter 2.',
      },
      {
        step: 2,
        tierLabel: 'Guided Question',
        text: 'Which two RGB light channels stay high when mixing bright Warm Gold colour on a screen?',
      },
      {
        step: 3,
        tierLabel: 'Worked Strategy',
        text: 'High Red (245) plus medium-high Green (158) with low Blue (11) blends light into Warm Gold (#F59E0B).',
      },
    ],
    googleFlowPrompt:
      'Smooth 16:9 3D Pixar-style educational animation inside a bright digital art and media studio styled in Royal Blue (#1E3A8A), Deep Navy (#0F172A), crisp White, and Warm Gold (#F59E0B). A creative 3D digital artist mascot wearing a Royal Blue beret and holding a glowing gold stylus (Pixelina) stands beside an artistic fox mascot (ByteFox) in front of a floating glass canvas showing a crisp golden star emblem. The camera smoothly zooms deep into the edge of the star, seamlessly revealing a neat grid of glowing individual square pixels. Pixelina taps one square pixel, illuminating Red, Green, and Blue light sliders that blend into bright Warm Gold, then pulls back smoothly to show the full mosaic sparkling. Tactile glass and acrylic textures, no text overlays or watermarks, child-friendly KS2 clarity.',
  },

  'safety-shield': {
    id: 'safety-shield',
    domainLabel: 'Online Safety & Cyber-Security',
    shortLabel: 'Security Dome',
    title: 'How Digital Security Shields Block Phishing Tricks',
    subtitle: 'See three safety checks lock together to build a Royal Blue & Gold shield against suspicious messages.',
    mascotName: 'ByteFox',
    coMascotName: 'Bug Buster',
    mascotAvatarSrc: '/assets/extracted-characters/avatar-bytefox.jpg',
    coMascotAvatarSrc: '/assets/extracted-characters/prop-bug-buster-firewall-turret.jpg',
    companionBubble: 'Stop, check the sender, padlock, and link before you ever click!',
    ncStrandBadge: 'Online Safety · Y3–Y6',
    durationSeconds: 18,
    chapters: [
      {
        id: 'dome',
        label: '1. Guarded Padlock',
        start: 0,
        end: 0.25,
        caption: 'ByteFox and the friendly Bug Buster guardian protect the golden school padlock inside a Royal Blue security dome.',
      },
      {
        id: 'keys',
        label: '2. Lock Three Keys',
        start: 0.25,
        end: 0.55,
        caption: 'Three safety keys — Trusted Sender, HTTPS Padlock, and Safe Link — slot together into the golden lock.',
      },
      {
        id: 'deflect',
        label: '3. Deflect Phishing',
        start: 0.55,
        end: 0.82,
        caption: 'A suspicious red envelope floats toward the dome and bounces harmlessly off the shimmering hexagonal shield!',
      },
      {
        id: 'safe',
        label: '4. Stay Safe',
        start: 0.82,
        end: 1,
        caption: 'The tricky message dissolves into harmless sparkles while ByteFox celebrates keeping personal information safe.',
      },
    ],
    arabicKeyTerms: [
      { english: 'Phishing', arabic: 'التصيد الاحتيالي' },
      { english: 'Password', arabic: 'كلمة المرور' },
      { english: 'Encryption', arabic: 'التشفير' },
      { english: 'Privacy', arabic: 'الخصوصية' },
    ],
    progressiveHints: [
      {
        step: 1,
        tierLabel: 'Visual Clue',
        text: 'Notice the three geometric keys sliding into the padlock before the hexagonal energy shield expands.',
      },
      {
        step: 2,
        tierLabel: 'Guided Question',
        text: 'What warning clues tell you a message might be a phishing trick instead of a genuine school note?',
      },
      {
        step: 3,
        tierLabel: 'Worked Strategy',
        text: 'Check the sender address carefully, look for urgent pressure or free prizes, and ask a trusted adult before clicking any link.',
      },
    ],
    googleFlowPrompt:
      'Smooth 16:9 3D Pixar-style educational animation inside a clean, bright cyber-security command hub styled in Royal Blue (#1E3A8A), Deep Navy (#0F172A), crisp White, and Warm Gold (#F59E0B). A clever friendly 3D fox guardian mascot wearing round gold-rimmed spectacles (ByteFox) stands beside a friendly white-and-gold guardian turret companion (Bug Buster) in front of a glowing Royal Blue translucent security dome protecting a golden padlock icon. Three geometric key symbols slot together into the lock, expanding a shimmering Royal Blue and Warm Gold hexagonal energy shield around the dome. A suspicious red envelope with a question mark floats toward the dome, bounces harmlessly off the golden shield, and dissolves into harmless sparkles while ByteFox nods approvingly. Warm reassuring studio lighting, translucent glass and metallic gold textures, smooth medium-wide camera framing, no text or watermarks, reassuring KS2 tone.',
  },
};

export const CONCEPT_WALKTHROUGH_IDS: readonly ConceptWalkthroughId[] = [
  'networks-packets',
  'coding-loops',
  'data-sensors',
  'media-pixels',
  'safety-shield',
] as const;

const SAFETY_KEYWORD_PATTERN =
  /\b(safety|safe|phish|privacy|password|trust|cyber|security|fake|reliable|copyright|protect)\b/i;

/**
 * Resolves the best matching 16:9 animated concept walkthrough for any KS2 unit and lesson.
 */
export function resolveConceptWalkthroughForLesson(
  unit: Pick<Unit, 'id' | 'title' | 'strand' | 'yearGroup'>,
  lesson?: Pick<Lesson, 'title' | 'lessonNumber' | 'objectives'> | null
): ConceptWalkthroughSpec {
  const combinedText = [
    unit.title,
    lesson?.title ?? '',
    ...(lesson?.objectives?.map((o) => o.text) ?? []),
  ].join(' ');

  if (SAFETY_KEYWORD_PATTERN.test(combinedText)) {
    return CONCEPT_WALKTHROUGH_CATALOG['safety-shield'];
  }

  const explicitStrand = (unit.strand ?? '').toLowerCase();
  if (explicitStrand.includes('data')) {
    return CONCEPT_WALKTHROUGH_CATALOG['data-sensors'];
  }
  if (explicitStrand.includes('media')) {
    return CONCEPT_WALKTHROUGH_CATALOG['media-pixels'];
  }
  if (explicitStrand.includes('program')) {
    return CONCEPT_WALKTHROUGH_CATALOG['coding-loops'];
  }
  if (explicitStrand.includes('system') || explicitStrand.includes('network')) {
    return CONCEPT_WALKTHROUGH_CATALOG['networks-packets'];
  }

  const strandKey = resolveUnitStrandKey(unit as Unit);
  switch (strandKey) {
    case 'systems':
      return CONCEPT_WALKTHROUGH_CATALOG['networks-packets'];
    case 'programming':
      return CONCEPT_WALKTHROUGH_CATALOG['coding-loops'];
    case 'data':
      return CONCEPT_WALKTHROUGH_CATALOG['data-sensors'];
    case 'media':
      return CONCEPT_WALKTHROUGH_CATALOG['media-pixels'];
    default:
      return CONCEPT_WALKTHROUGH_CATALOG['networks-packets'];
  }
}
