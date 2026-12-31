/**
 * Unified Visual Illustrations, Blueprint Diagrams & Lesson Explainer Video Catalog.
 *
 * Resolves bespoke 16:9 unit illustrations, House-Style SVG unit blueprints,
 * matched Scratch editor screenshots, teacher-attached videos/images, and a
 * 5-chapter offline-first animated lesson explainer storyboard for every KS2 lesson.
 *
 * © 2026–2027 Mohammed Omar. All Rights Reserved.
 */

import type { AfLDatabase, Lesson, TermId, Unit, YearGroup } from '../types/afl';
import { getLessonKeyWords } from '../utils/aflHelpers';
import { getIntegratedResourcesForContext } from '../utils/planningEngine';
import { buildBilingualGlossaryMicroCards } from '../utils/spiralWarmUpEngine';
import {
  isSafeImageUrl,
  parseSafeVideoSource,
  type SafeVideoSource,
} from '../utils/videoEmbedHelper';
import { getLocalUnitBlueprintSvg } from './houseStyleAssets';
import { getScratchGuideForLesson, isScratchUnit } from './scratchVisualLibrary';

export interface UnitVisualMeta {
  unitKey: string;
  heroImage: string;
  alt: string;
  captionEn: string;
  captionAr: string;
  realWorldContext: string;
  visualGuideBullets: string[];
}

export interface LessonPictureItem {
  id: string;
  src: string;
  alt: string;
  title: string;
  caption: string;
  badge: string;
  kind: 'hero' | 'blueprint' | 'scratch' | 'teacher';
}

export interface LessonVideoItem {
  id: string;
  title: string;
  note?: string;
  source: SafeVideoSource;
}

export type ExplainerChapterKind =
  | 'hook'
  | 'concept'
  | 'walkthrough'
  | 'detective'
  | 'challenge';

export interface LessonExplainerChapter {
  id: ExplainerChapterKind;
  index: number;
  label: string;
  title: string;
  captionEn: string;
  captionAr: string;
  narrationText: string;
  durationSec: number;
  imageSrc: string;
  imageAlt: string;
  secondaryBullets: string[];
  trapText?: string;
  fixText?: string;
  accent: 'cobalt' | 'emerald' | 'marigold' | 'vermilion';
}

export interface LessonMediaBundle {
  unitKey: string;
  heroImage: string;
  heroAlt: string;
  captionEn: string;
  captionAr: string;
  realWorldContext: string;
  visualGuideBullets: string[];
  blueprintSvg: string | null;
  pictures: LessonPictureItem[];
  attachedVideos: LessonVideoItem[];
  explainerChapters: LessonExplainerChapter[];
  totalExplainerSec: number;
}

export const UNIT_VISUAL_MANIFEST: Record<string, UnitVisualMeta> = {
  // ---------------- YEAR 3 ----------------
  'y3-u1': {
    unitKey: 'y3-u1',
    heroImage: '/assets/unit-visuals/y3-u1.jpg',
    alt: 'Desktop computer, tablet, wireless router, network switch with Ethernet cables, and classroom printer linked by light trails',
    captionEn: 'Digital devices connect through switches and Wi-Fi to share files and printers safely.',
    captionAr: 'تتصل الأجهزة الرقمية عبر الموزع والواي فاي لمشاركة الملفات والطابعات بأمان.',
    realWorldContext: 'Every classroom PC, tablet, and printer in school connects through a local network switch.',
    visualGuideBullets: [
      'Spot the inputs (keyboard/mouse) sending data into the computer.',
      'Follow the coloured cables linking devices to the green network switch.',
      'See how Wi-Fi links wireless tablets without cables.',
    ],
  },
  'y3-u2': {
    unitKey: 'y3-u2',
    heroImage: '/assets/unit-visuals/y3-u2.jpg',
    alt: 'Stop-frame claymation animation desk with tablet camera on tripod, miniature clay characters, cardboard stage, and studio lamp',
    captionEn: 'Stop-frame animation captures tiny movements one steady photograph at a time.',
    captionAr: 'يعتمد تحريك الإطارات المتوقفة على التقاط حركات صغيرة صورة تلو الأخرى بثبات.',
    realWorldContext: 'Studios like Aardman film 12–24 tiny pose changes for every single second of movie!',
    visualGuideBullets: [
      'Keep the camera completely steady on its tripod between frames.',
      'Move your clay character only a tiny step for smooth motion.',
      'Use warm, even lighting so shadows stay consistent.',
    ],
  },
  'y3-u3': {
    unitKey: 'y3-u3',
    heroImage: '/assets/unit-visuals/y3-u3.jpg',
    alt: 'Colourful interlocking code blocks beside glowing musical notes, mini synthesiser keyboard, and stage cat sprite',
    captionEn: 'Snap sequence blocks together in order so your sprite plays sounds at the exact right time.',
    captionAr: 'ركّب لبنات التسلسل بالترتيب لتشغيل الأصوات والحركات في الوقت الصحيح.',
    realWorldContext: 'Digital music apps and games rely on ordered events and timed sound instructions.',
    visualGuideBullets: [
      'Order matters — the top block always runs first.',
      'Pair sound blocks with small wait pauses so melodies breathe.',
      'Start every musical script cleanly with an Event hat block.',
    ],
  },
  'y3-u4': {
    unitKey: 'y3-u4',
    heroImage: '/assets/unit-visuals/y3-u4.jpg',
    alt: 'Translucent 3D branching decision tree sorting animal figurines into colour-coded trays',
    captionEn: 'Branching databases sort objects quickly using clear Yes/No questions.',
    captionAr: 'تفرز قواعد البيانات المتفرعة العناصر بسرعة باستخدام أسئلة نعم أو لا واضحة.',
    realWorldContext: 'Scientists use identification keys and doctors use symptom trees to classify accurately.',
    visualGuideBullets: [
      'Write questions that split each group roughly in half.',
      'Every answer branch must lead clearly to Yes or No.',
      'Test your tree with every item to verify no dead ends.',
    ],
  },
  'y3-u5': {
    unitKey: 'y3-u5',
    heroImage: '/assets/unit-visuals/y3-u5.jpg',
    alt: 'Desktop publishing studio desk showing a school magazine layout, colour swatches, photo frames, and grid blocks',
    captionEn: 'Desktop publishing combines clear headlines, balanced images, and readable spacing.',
    captionAr: 'يجمع النشر المكتبي بين العناوين الواضحة والصور المتوازنة والمسافات المقروءة.',
    realWorldContext: 'Newspapers, posters, and school newsletters use grids so readers spot key facts instantly.',
    visualGuideBullets: [
      'Use one clear heading font and one easy-to-read body font.',
      'Align pictures and text boxes neatly on invisible grid lines.',
      'Leave calm white space so pages never feel crowded.',
    ],
  },
  'y3-u6': {
    unitKey: 'y3-u6',
    heroImage: '/assets/unit-visuals/y3-u6.jpg',
    alt: 'Isometric 3D tabletop maze with a mini robot figurine moving toward a golden star beside directional arrow keys',
    captionEn: 'Events connect keyboard presses directly to sprite actions inside interactive mazes.',
    captionAr: 'تربط الأحداث ضغطات المفاتيح مباشرة بحركة الشخصية داخل المتاهة التفاعلية.',
    realWorldContext: 'Every video game controller fires event signals when you tap arrows or buttons.',
    visualGuideBullets: [
      'Always reset your sprite to the Start spot when Green Flag is clicked.',
      'Match each arrow key to the right direction (0°, 90°, 180°, -90°).',
      'Test wall collisions carefully so the sprite cannot skip walls.',
    ],
  },

  // ---------------- YEAR 4 ----------------
  'y4-u1': {
    unitKey: 'y4-u1',
    heroImage: '/assets/unit-visuals/y4-u1.jpg',
    alt: 'Translucent glass globe ringed by glowing blue fibre-optic cables linking miniature schools, routers, and cloud servers',
    captionEn: 'The Internet is a worldwide network of networks carrying web pages, messages, and files.',
    captionAr: 'الإنترنت هو شبكة عالمية من الشبكات تنقل صفحات الويب والرسائل والملفات.',
    realWorldContext: 'When you load a safe educational site, routers guide packets across oceans in milliseconds.',
    visualGuideBullets: [
      'Routers act like post offices directing traffic between networks.',
      'Websites live on cloud servers, not inside your own tablet.',
      'Always check if online information is reliable and safe.',
    ],
  },
  'y4-u2': {
    unitKey: 'y4-u2',
    heroImage: '/assets/unit-visuals/y4-u2.jpg',
    alt: 'Primary school computing desk with a widescreen monitor showing an Audacity-style multi-track audio editing app with continuous bipolar sound waveforms, transport controls, USB microphone, and headphones',
    captionEn: 'Digital audio tools capture voices as waveforms you can trim, balance, and export cleanly.',
    captionAr: 'تلتقط أدوات الصوت الرقمي الأصوات كموجات يمكن قصها وموازنتها وتصديرها بوضوح.',
    realWorldContext: 'Radio hosts, audiobooks, and KS2 podcasts layer speech and quiet background music.',
    visualGuideBullets: [
      'Watch waveform height so voices stay clear without clipping.',
      'Trim silent pauses and background coughs cleanly.',
      'Lower music volume beneath narration so words remain crisp.',
    ],
  },
  'y4-u3': {
    unitKey: 'y4-u3',
    heroImage: '/assets/unit-visuals/y4-u3.jpg',
    alt: 'Mechanical coding turtle gliding across drafting paper drawing glowing geometric hexagons, squares, and spirals',
    captionEn: 'Count-controlled loops let a turtle draw accurate polygons without repeating lines of code.',
    captionAr: 'تمكّن حلقات التكرار المحدودة السلحفاة من رسم المضلعات بدقة دون تكرار الأوامر.',
    realWorldContext: 'Architects and CNC plotters use exact repeating angle rules (360° ÷ sides).',
    visualGuideBullets: [
      'To close any regular shape, divide 360° by the number of sides.',
      'Use REPEAT instead of typing the same move/turn commands over again.',
      'Lift the pen before moving to a new starting spot.',
    ],
  },
  'y4-u4': {
    unitKey: 'y4-u4',
    heroImage: '/assets/unit-visuals/y4-u4.jpg',
    alt: 'Classroom digital data logger connected to light, temperature, and sound sensor probes with live coloured line graphs',
    captionEn: 'Data loggers record sensor readings automatically over time to reveal clear patterns.',
    captionAr: 'تسجل مسجلات البيانات قراءات الحساسات تلقائياً مع مرور الوقت لإظهار الأنماط.',
    realWorldContext: 'Weather stations, greenhouses, and smart classrooms monitor heat, light, and noise live.',
    visualGuideBullets: [
      'Choose the right sensor (light, temperature, or sound) for your question.',
      'Set sensible logging intervals so graphs show smooth trends.',
      'Spot peaks and dips to explain what happened in the room.',
    ],
  },
  'y4-u5': {
    unitKey: 'y4-u5',
    heroImage: '/assets/unit-visuals/y4-u5.jpg',
    alt: 'Digital photo editing easel with floating translucent landscape layer, colour filter lenses, crop frame, and retouch brush',
    captionEn: 'Photo editing adjusts framing, lighting, and colour — always ask whether an edit is fair and real.',
    captionAr: 'يتيح تحرير الصور تعديل الإطار والإضاءة والألوان — تحقق دائماً من مصداقية الصور.',
    realWorldContext: 'Publishers retouch lighting for clarity, so smart readers think critically about online photos.',
    visualGuideBullets: [
      'Crop out distractions to keep focus on the main subject.',
      'Adjust brightness and contrast gently for natural results.',
      'Remember to save edited copies without overwriting originals.',
    ],
  },
  'y4-u6': {
    unitKey: 'y4-u6',
    heroImage: '/assets/unit-visuals/y4-u6.jpg',
    alt: 'Isometric arcade game workbench with looping neon tracks, jumping pixel characters, gears, and controller',
    captionEn: 'Count-controlled and forever loops keep arcade animations and collisions running smoothly.',
    captionAr: 'تحافظ حلقات التكرار المحدودة والدائمة على سلاسة حركة الشخصيات في الألعاب.',
    realWorldContext: 'Game engines repeat movement and collision checks 60 times every second.',
    visualGuideBullets: [
      'Use Forever loops for actions that keep checking during gameplay.',
      'Use Repeat (n) loops when an animation should happen a set number of times.',
      'Stop or reset loops cleanly at game over.',
    ],
  },

  // ---------------- YEAR 5 ----------------
  'y5-u1': {
    unitKey: 'y5-u1',
    heroImage: '/assets/unit-visuals/y5-u1.jpg',
    alt: 'Connected upper KS2 computing network room with smart systems, pathways, and web indexing visual cues',
    captionEn: 'Modern computer systems link sensors, processors, and search indexes to serve people fast.',
    captionAr: 'تربط الأنظمة الحاسوبية الحديثة الحساسات والمعالجات وفهارس البحث لخدمة الناس بسرعة.',
    realWorldContext: 'Search engines crawl and index billions of pages before ranking trustworthy results for you.',
    visualGuideBullets: [
      'Break big systems down into clear Input → Process → Output steps.',
      'Search crawlers index keywords so queries return ranked matches.',
      'Check page authority and sponsored labels before trusting a result.',
    ],
  },
  'y5-u2': {
    unitKey: 'y5-u2',
    heroImage: '/assets/unit-visuals/y5-u2.jpg',
    alt: 'Classroom film production setup with camera on tripod, clapperboard, corkboard storyboard cards, and horizontal video timeline',
    captionEn: 'Great videos plan every camera shot on a storyboard before trimming clips on a timeline.',
    captionAr: 'تُخطط مقاطع الفيديو الناجحة كل لقطة في لوحة قصة قبل قص المقاطع على الخط الزمني.',
    realWorldContext: 'Documentaries and tutorials mix wide, mid, and close-up shots with clear narration.',
    visualGuideBullets: [
      'Sketch each shot on a storyboard before pressing record.',
      'Hold the camera steady and film 2 extra seconds before and after action.',
      'Trim shaky starts and endings cleanly on the editing timeline.',
    ],
  },
  'y5-u3': {
    unitKey: 'y5-u3',
    heroImage: '/assets/unit-visuals/y5-u3.jpg',
    alt: 'Programming logic and physical computing workbench with interlocking visual blocks and LED microcontroller board',
    captionEn: 'Selection (IF…THEN) lets physical circuits respond intelligently to buttons and sensors.',
    captionAr: 'يسمح التفرع الشرطي (إذا…فإن) للدوائر الإلكترونية بالاستجابة للأزرار والحساسات.',
    realWorldContext: 'Automatic doors, traffic crossings, and night lights all run selection logic.',
    visualGuideBullets: [
      'Wire every circuit loop securely before running your program.',
      'Place an IF condition inside a Forever loop so it keeps checking.',
      'Test both TRUE and FALSE paths with real button presses.',
    ],
  },
  'y5-u4': {
    unitKey: 'y5-u4',
    heroImage: '/assets/unit-visuals/y5-u4.jpg',
    alt: 'Primary school computing desk with a widescreen monitor showing a structured flat-file database table, search and filter controls, and a live comparison bar chart beside paper record cards',
    captionEn: 'Flat-file databases store records in fields you can sort, filter, and chart accurately.',
    captionAr: 'تخزن قواعد البيانات المسطحة السجلات في حقول يمكن فرزها وتصفيتها وتمثيلها بيانياً.',
    realWorldContext: 'School libraries, weather archives, and planet catalogues run on structured tables.',
    visualGuideBullets: [
      'Each row is a Record (one item); each column is a Field (one fact).',
      'Use AND/OR filters to answer complex multi-condition questions.',
      'Turn filtered results into charts to communicate answers clearly.',
    ],
  },
  'y5-u5': {
    unitKey: 'y5-u5',
    heroImage: '/assets/unit-visuals/y5-u5.jpg',
    alt: 'Primary school computing desk with a widescreen monitor showing a vector graphics drawing app with layered shapes, selection handles, toolbar, and a drawing tablet',
    captionEn: 'Vector graphics use layered maths shapes that stay razor-sharp at any zoom level.',
    captionAr: 'تستخدم الرسوميات المتجهة أشكالاً رياضية وطبقات تبقى واضحة تماماً عند أي تكبير.',
    realWorldContext: 'Logos, road signs, and app icons are built as vectors so they print cleanly huge or tiny.',
    visualGuideBullets: [
      'Build complex objects by layering and grouping simple shapes.',
      'Use Order (Send Backward / Bring Forward) to place parts naturally.',
      'Duplicate shapes to keep spacing and symmetry precise.',
    ],
  },
  'y5-u6': {
    unitKey: 'y5-u6',
    heroImage: '/assets/unit-visuals/y5-u6.jpg',
    alt: 'Upper KS2 programming workbench displaying conditional code flow and interactive quiz blocks',
    captionEn: 'IF…THEN…ELSE selection branches interactive quizzes based on every user answer.',
    captionAr: 'يوجّه التفرع الشرطي (إذا…وإلا) الاختبارات التفاعلية وفق إجابة كل مستخدم.',
    realWorldContext: 'Self-marking quizzes, smart menus, and adaptive apps all check conditions carefully.',
    visualGuideBullets: [
      'Ask clear questions with exact, unambiguous expected answers.',
      'Give helpful feedback for BOTH the TRUE and ELSE outcomes.',
      'Always test right, wrong, and blank inputs before sharing.',
    ],
  },

  // ---------------- YEAR 6 ----------------
  'y6-u1': {
    unitKey: 'y6-u1',
    heroImage: '/assets/unit-visuals/y6-u1.jpg',
    alt: 'School computer network diagram illustration showing connected devices, packets, switches, and servers',
    captionEn: 'Large online files travel as numbered data packets and reassemble safely at their destination.',
    captionAr: 'تنتقل الملفات الكبيرة عبر الإنترنت على شكل حزم بيانات مرقمة يعاد تجميعها بأمان.',
    realWorldContext: 'Shared documents, email attachments, and video calls rely on reliable packet protocols.',
    visualGuideBullets: [
      'Every packet holds a header (IP address & number) plus a payload.',
      'Different packets can take different fast routes across routers.',
      'Think carefully about who should view or edit shared cloud files.',
    ],
  },
  'y6-u2': {
    unitKey: 'y6-u2',
    heroImage: '/assets/unit-visuals/y6-u2.jpg',
    alt: 'Primary school computing desk with a widescreen monitor displaying a visual webpage builder and browser layout beside a hand-drawn wireframe sketch notepad',
    captionEn: 'Well-structured webpages balance clear navigation, accessible headings, and copyright-safe media.',
    captionAr: 'توازن صفحات الويب المنظمة بين التنقل الواضح والعناوين الميسرة والوسائط المرخصة.',
    realWorldContext: 'Real web designers wireframe layout hierarchy before adding text, photos, or links.',
    visualGuideBullets: [
      'Keep top navigation menus short, clear, and consistent on every page.',
      'Check colour contrast and alt text so every visitor can read easily.',
      'Respect copyright — credit sources and use safe reusable images.',
    ],
  },
  'y6-u3': {
    unitKey: 'y6-u3',
    heroImage: '/assets/unit-visuals/y6-u3.jpg',
    alt: 'Vibrant 3D arcade studio showcasing interactive game states, rewards, and live scoring HUD energy',
    captionEn: 'Variables store changing game values — like Score, Timer, and Lives — while players play.',
    captionAr: 'تحفظ المتغيرات القيم المتغيرة في اللعبة مثل النقاط والوقت والأرواح أثناء اللعب.',
    realWorldContext: 'Scoreboards, shopping baskets, and sports timers all update named variables in memory.',
    visualGuideBullets: [
      'Always initialise variables (e.g. set Score to 0) on Green Flag.',
      'Give every variable a clear, meaningful name with no guesswork.',
      'Update values intentionally when events happen (+1, -1).',
    ],
  },
  'y6-u4': {
    unitKey: 'y6-u4',
    heroImage: '/assets/unit-visuals/y6-u4.jpg',
    alt: 'Primary school computing desk with a widescreen monitor showing an authentic spreadsheet app with formula bar, numeric grid table, and embedded bar chart beside a maths notebook',
    captionEn: 'Spreadsheets calculate automatically using formulas like =SUM() and =AVERAGE() plus live charts.',
    captionAr: 'تحسب جداول البيانات تلقائياً باستخدام الصيغ الرياضية والرسوم البيانية المباشرة.',
    realWorldContext: 'Event planners, scientists, and school budgets depend on cell references instead of manual sums.',
    visualGuideBullets: [
      'Every formula starts with an equals sign (=) and uses cell references.',
      'Change one input cell and watch totals and charts update instantly.',
      'Format currency, headings, and chart titles cleanly for readers.',
    ],
  },
  'y6-u5': {
    unitKey: 'y6-u5',
    heroImage: '/assets/unit-visuals/y6-u5.jpg',
    alt: 'Primary school computing desk with a widescreen monitor showing a Tinkercad-style 3D CAD modelling workplane with solid and hollow cutout shapes beside a 3D-printed keyring',
    captionEn: '3D CAD combines solid shapes and hollow cutouts on a gridded workplane to build accurate models.',
    captionAr: 'يدمج التصميم ثلاثي الأبعاد الأشكال الصلبة والمفرغة على مستوى عمل شبكي لبناء نماذج دقيقة.',
    realWorldContext: 'Architects, engineers, and product designers prototype 3D models before printing or building.',
    visualGuideBullets: [
      'Orbit around your model regularly to check depth from all 3 axes (X, Y, Z).',
      'Use Hole shapes grouped with Solids to carve doors, windows, or hollows.',
      'Align and lift objects cleanly so nothing floats unexpectedly.',
    ],
  },
  'y6-u6': {
    unitKey: 'y6-u6',
    heroImage: '/assets/unit-visuals/y6-u6.jpg',
    alt: 'Bright computing atelier desk featuring compact hardware devices, sensor kits, and creative engineering workspace',
    captionEn: 'The micro:bit reads real-world movement, light, and temperature sensors to drive interactive LEDs.',
    captionAr: 'يقرأ جهاز المايكروبت حساسات الحركة والضوء والحرارة لتشغيل مصفوفة المصابيح التفاعلية.',
    realWorldContext: 'Step counters, smart watches, and compasses run sensing loops on tiny microcontrollers.',
    visualGuideBullets: [
      'Test input triggers (Button A/B, Shake, Tilt) in the simulator first.',
      'Store sensor readings inside a variable before comparing thresholds.',
      'Show clear visual icons or numbers on the 5×5 LED display.',
    ],
  },
};

const YEAR_PREFIX: Record<YearGroup, string> = {
  'Year 3': 'y3',
  'Year 4': 'y4',
  'Year 5': 'y5',
  'Year 6': 'y6',
};

/**
 * Resolves the canonical `y3-u1`..`y6-u6` key for any KS2 unit.
 */
export function resolveUnitVisualKey(
  unit: Pick<Unit, 'id' | 'yearGroup' | 'title'>
): string {
  const idMatch = unit.id.toLowerCase().match(/y([3-6])-u([1-6])/);
  if (idMatch) {
    const key = `y${idMatch[1]}-u${idMatch[2]}`;
    if (UNIT_VISUAL_MANIFEST[key]) return key;
  }
  const yr = YEAR_PREFIX[unit.yearGroup] ?? 'y3';
  const titleMatch = unit.title.toLowerCase().match(/unit\s*([1-6])/);
  if (titleMatch) {
    const key = `${yr}-u${titleMatch[1]}`;
    if (UNIT_VISUAL_MANIFEST[key]) return key;
  }
  return `${yr}-u1`;
}

export function getUnitVisualMeta(
  unit: Pick<Unit, 'id' | 'yearGroup' | 'title'>
): UnitVisualMeta {
  const key = resolveUnitVisualKey(unit);
  return UNIT_VISUAL_MANIFEST[key] ?? UNIT_VISUAL_MANIFEST['y3-u1'];
}

/**
 * Builds the complete multimedia bundle (pictures, diagrams, safe inline videos,
 * and 5-chapter offline animated lesson explainer storyboard) for any KS2 lesson.
 */
export function resolveLessonMediaBundle(
  unit: Unit,
  lesson: Lesson,
  db?: AfLDatabase,
  opts: { pupilOnly?: boolean } = {}
): LessonMediaBundle {
  const meta = getUnitVisualMeta(unit);
  const blueprintSvg = getLocalUnitBlueprintSvg(unit);
  const scratchLesson = isScratchUnit(unit);
  const scratchGuide = scratchLesson ? getScratchGuideForLesson(lesson, unit) : null;

  // Gather pictures (always includes Unit Hero + Blueprint + Scratch screenshots + Teacher images)
  const pictures: LessonPictureItem[] = [
    {
      id: `${lesson.id}-hero`,
      src: meta.heroImage,
      alt: meta.alt,
      title: `${unit.yearGroup} · ${unit.title}`,
      caption: meta.captionEn,
      badge: 'Unit Illustration',
      kind: 'hero',
    },
  ];

  if (blueprintSvg) {
    pictures.push({
      id: `${lesson.id}-blueprint`,
      src: blueprintSvg,
      alt: `${unit.yearGroup} ${unit.title} concept blueprint diagram`,
      title: `${unit.title} — Visual Concept Diagram`,
      caption: meta.realWorldContext,
      badge: 'Concept Diagram',
      kind: 'blueprint',
    });
  }

  if (scratchGuide?.isScratchLesson && scratchGuide.visuals.length > 0) {
    for (const vis of scratchGuide.visuals.slice(0, 6)) {
      if (isSafeImageUrl(vis.imageUrl)) {
        pictures.push({
          id: `${lesson.id}-scratch-${vis.id}`,
          src: vis.imageUrl,
          alt: `${vis.title} — ${vis.subtitle}`,
          title: vis.title,
          caption: vis.beginnerSummary,
          badge: 'Scratch Guide',
          kind: 'scratch',
        });
      }
    }
  }

  // Merge teacher-attached videos & images from lesson externalResources + schoolExtraResourceLinks
  const attachedVideos: LessonVideoItem[] = [];
  const seenVideoUrls = new Set<string>();
  const seenImageUrls = new Set<string>();

  const pushVideo = (id: string, title: string, url: string, note?: string) => {
    const parsed = parseSafeVideoSource(url);
    if (!parsed) return;
    const dedupeKey = parsed.embedUrl ?? parsed.src ?? parsed.safeHref ?? url;
    if (seenVideoUrls.has(dedupeKey)) return;
    seenVideoUrls.add(dedupeKey);
    attachedVideos.push({ id, title, note, source: parsed });
  };

  const pushTeacherImage = (id: string, title: string, url: string, note?: string) => {
    if (!isSafeImageUrl(url) || seenImageUrls.has(url)) return;
    seenImageUrls.add(url);
    pictures.push({
      id,
      src: url,
      alt: title,
      title,
      caption: note || 'Teacher-attached classroom visual reference',
      badge: 'Teacher Picture',
      kind: 'teacher',
    });
  };

  for (const res of lesson.homePack?.externalResources ?? []) {
    if (res.kind === 'video') {
      pushVideo(res.id, res.title, res.url, res.note);
    } else if (res.kind === 'other' && /\.(png|jpe?g|webp|gif|svg)(\?|#|$)/i.test(res.url)) {
      pushTeacherImage(res.id, res.title, res.url, res.note);
    }
  }

  if (db) {
    const integrated = getIntegratedResourcesForContext(db, {
      yearGroup: unit.yearGroup,
      term: unit.term as TermId,
      unitId: unit.id,
      lessonId: lesson.id,
      pupilOnly: opts.pupilOnly,
    });
    for (const item of integrated) {
      if (item.category === 'video') {
        pushVideo(item.id, item.title, item.url, item.note);
      } else if (item.category === 'image') {
        pushTeacherImage(item.id, item.title, item.url, item.note);
      }
    }
  }

  // Build 5-chapter offline animated lesson explainer video (~75s total)
  const keyWords = getLessonKeyWords(unit, lesson).slice(0, 3);
  const bilingualCards = buildBilingualGlossaryMicroCards(unit, 3);
  const firstArabicSummary = bilingualCards
    .map((c) => `${c.term}: ${c.arabic}`)
    .slice(0, 2)
    .join(' · ');

  const pack = lesson.homePack;
  const firstMisconception = lesson.teachingAids?.commonMisconceptions?.[0];
  const firstRescue = pack?.quickRescue?.[0];
  const walkthroughPic = pictures.find((p) => p.kind === 'scratch') ?? pictures[0];

  const explainerChapters: LessonExplainerChapter[] = [
    {
      id: 'hook',
      index: 0,
      label: '01 · Hook',
      title: lesson.title,
      captionEn: lesson.learningObjective,
      captionAr: meta.captionAr,
      narrationText: `Lesson ${lesson.lessonNumber}: ${lesson.title}. Our goal today: ${lesson.learningObjective}`,
      durationSec: 15,
      imageSrc: meta.heroImage,
      imageAlt: meta.alt,
      secondaryBullets: lesson.objectives.slice(0, 3).map((o) => o.text),
      accent: 'cobalt',
    },
    {
      id: 'concept',
      index: 1,
      label: '02 · Big Idea',
      title: 'The Big Idea & Key Words',
      captionEn: pack?.bigIdea ?? meta.captionEn,
      captionAr: firstArabicSummary || meta.captionAr,
      narrationText: `The big idea is: ${pack?.bigIdea ?? meta.captionEn}. Key words to remember: ${keyWords.map((w) => w.term).join(', ')}.`,
      durationSec: 15,
      imageSrc: blueprintSvg ?? meta.heroImage,
      imageAlt: `${unit.title} concept blueprint`,
      secondaryBullets: keyWords.map((w) => `${w.term} — ${w.definition}`),
      accent: 'emerald',
    },
    {
      id: 'walkthrough',
      index: 2,
      label: '03 · Steps',
      title: 'Step-by-Step Visual Guide',
      captionEn: pack?.workedExample.title ?? 'Follow each clear step in order',
      captionAr: 'اتبع الخطوات الواضحة بالترتيب واختبر عملك بعد كل تعديل.',
      narrationText: `Follow these steps in order: ${(pack?.stepByStep ?? meta.visualGuideBullets).slice(0, 3).join('. ')}`,
      durationSec: 15,
      imageSrc: walkthroughPic.src,
      imageAlt: walkthroughPic.alt,
      secondaryBullets: (pack?.stepByStep ?? meta.visualGuideBullets).slice(0, 4),
      accent: 'cobalt',
    },
    {
      id: 'detective',
      index: 3,
      label: '04 · Fix It',
      title: 'Spot the Mistake & Quick Fix',
      captionEn: firstRescue
        ? `If "${firstRescue.problem}" → ${firstRescue.fix}`
        : lesson.quickTip,
      captionAr: 'لا تقلق من الأخطاء! اكتشف الخطأ وأصلحه بخطوة ذكية.',
      narrationText: firstMisconception
        ? `Watch out for this common mistake: ${firstMisconception.misconception}. Quick fix: ${firstMisconception.quickFix}`
        : firstRescue
          ? `If you see: ${firstRescue.problem}. Try this fix: ${firstRescue.fix}`
          : `Helpful tip: ${lesson.quickTip}`,
      durationSec: 15,
      imageSrc: meta.heroImage,
      imageAlt: meta.alt,
      secondaryBullets: (pack?.quickRescue ?? []).slice(0, 2).map((r) => `${r.problem} → ${r.fix}`),
      trapText: firstMisconception?.misconception ?? firstRescue?.problem ?? 'Rushing past planning or skipping a test check.',
      fixText: firstMisconception?.quickFix ?? firstRescue?.fix ?? lesson.quickTip,
      accent: 'marigold',
    },
    {
      id: 'challenge',
      index: 4,
      label: '05 · Create',
      title: 'Ready to Try It Yourself!',
      captionEn: pack?.tryAtHome.title ?? `Open ${unit.softwareTool ?? 'the simulator'} and build!`,
      captionAr: 'الآن حان دورك لتطبيق المهارة وإنشاء مشروعك الخاص!',
      narrationText: `Now it is your turn! ${pack?.tryAtHome.title ?? lesson.title}. ${pack?.tryAtHome.instructions ?? lesson.quickTip}`,
      durationSec: 15,
      imageSrc: meta.heroImage,
      imageAlt: meta.alt,
      secondaryBullets: [
        pack?.tryAtHome.instructions ?? 'Build the core model step by step inside the interactive lab.',
        `Real-world link: ${meta.realWorldContext}`,
      ],
      accent: 'vermilion',
    },
  ];

  const totalExplainerSec = explainerChapters.reduce((sum, ch) => sum + ch.durationSec, 0);

  return {
    unitKey: meta.unitKey,
    heroImage: meta.heroImage,
    heroAlt: meta.alt,
    captionEn: meta.captionEn,
    captionAr: meta.captionAr,
    realWorldContext: meta.realWorldContext,
    visualGuideBullets: meta.visualGuideBullets,
    blueprintSvg,
    pictures,
    attachedVideos,
    explainerChapters,
    totalExplainerSec,
  };
}
