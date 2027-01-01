import { lookupArabicComputingTerm } from '../data/arabicComputingGlossary';
import type { Lesson, Unit } from '../types/afl';

export interface BilingualFamilyMission {
  strandLabelEn: string;
  strandLabelAr: string;
  titleEn: string;
  titleAr: string;
  promptEn: string;
  promptAr: string;
  minutes: number;
  keywords: Array<{ en: string; ar: string }>;
}

interface UnitMissionTemplate {
  strandLabelEn: string;
  strandLabelAr: string;
  titleEn: string;
  titleAr: string;
  promptEn: string;
  promptAr: string;
  minutes: number;
}

const UNIT_SPECIFIC_MISSIONS: Record<string, UnitMissionTemplate> = {
  // YEAR 3
  'y3-u1-connecting': {
    strandLabelEn: 'Year 3 · Networks & Devices',
    strandLabelAr: 'الصف الثالث · الشبكات والأجهزة',
    titleEn: 'Spot Input, Process & Output at Home',
    titleAr: 'اكتشف الإدخال والمعالجة والإخراج في المنزل',
    promptEn:
      'Pick 2 household digital devices (like a microwave, TV remote, or tablet). Ask your child: “What is the input you press, what does the device process, and what is the output?”',
    promptAr:
      'اختارا جهازين رقميين في المنزل (مثل الميكروويف أو جهاز التلفاز أو اللوحي). اسأل طفلك: «ما الإدخال الذي نضغطه؟ وماذا يعالج الجهاز؟ وما النتيجة (الإخراج)؟»',
    minutes: 5,
  },
  'y3-u2-animation': {
    strandLabelEn: 'Year 3 · Creating Media',
    strandLabelAr: 'الصف الثالث · إنشاء الوسائط',
    titleEn: '5-Page Sticky-Note Flipbook',
    titleAr: 'دفتر رسوم متحركة من 5 أوراق صغيرة',
    promptEn:
      'Draw a bouncing ball on the corner of 5 sticky notes, moving it a tiny step each page. Flip them quickly and ask your child why small, steady changes make smoother animation.',
    promptAr:
      'ارسما كرة تقفز على زاوية 5 أوراق ملاحظات مع تحريكها قليلاً في كل صفحة. قلّبا الأوراق بسرعة واسأل طفلك لماذا تجعل التغييرات الصغيرة الحركة أكثر سلاسة.',
    minutes: 5,
  },
  'y3-u3-sequencing': {
    strandLabelEn: 'Year 3 · Programming A',
    strandLabelAr: 'الصف الثالث · البرمجة (التسلسل)',
    titleEn: 'Kitchen Routine Algorithm',
    titleAr: 'خوارزمية ترتيب خطوات المطبخ',
    promptEn:
      'Ask your child to give you 4 exact steps in order to pour a glass of water. Follow them literally—if they forget “open the bottle” first, laugh and debug the sequence together!',
    promptAr:
      'اطلب من طفلك إعطاءك 4 خطوات مرتبة بدقة لصب كوب ماء. نفّذها حرفياً—وإذا نسي خطوة «افتح الزجاجة» أولاً، ابتسما وقوما بتصحيح التسلسل معاً!',
    minutes: 5,
  },
  'y3-u4-branching': {
    strandLabelEn: 'Year 3 · Data & Information',
    strandLabelAr: 'الصف الثالث · البيانات والمعلومات',
    titleEn: '5-Question Animal Detective',
    titleAr: 'لعبة محقق الحيوانات بأسئلة نعم ولا',
    promptEn:
      'Think of an Arabian or garden animal (like an oryx, camel, or turtle). Let your child ask only Yes/No attribute questions (“Does it live in water?”) to classify and guess it.',
    promptAr:
      'فكّر في حيوان (مثل المها العربي أو الجمل أو السلحفاة). دع طفلك يطرح أسئلة إجابتها «نعم» أو «لا» فقط حول صفاته (هل يعيش في الماء؟) حتى يصنّفه ويكتشفه.',
    minutes: 5,
  },
  'y3-u5-dtp': {
    strandLabelEn: 'Year 3 · Creating Media',
    strandLabelAr: 'الصف الثالث · النشر المكتبي',
    titleEn: 'Cereal-Box Layout Critic',
    titleAr: 'ناقد تصميم الأغلفة والملصقات',
    promptEn:
      'Look at a food box or magazine cover together. Ask your child to point out the boldest font, the layout orientation (portrait or landscape), and who the target audience is.',
    promptAr:
      'انظرا معاً إلى علبة طعام أو غلاف مجلة. اطلب من طفلك الإشارة إلى أكبر خط، واتجاه الصفحة (طولي أم عرضي)، ومن هو الجمهور المستهدف.',
    minutes: 5,
  },
  'y3-u6-events': {
    strandLabelEn: 'Year 3 · Programming B',
    strandLabelAr: 'الصف الثالث · البرمجة (الأحداث)',
    titleEn: 'Event & Action Treasure Hunt',
    titleAr: 'البحث عن الأحداث والاستجابات في المنزل',
    promptEn:
      'Name 3 everyday triggers at home (doorbell pressed, lift button tapped, light switch flipped). Ask your child: “What is the Event, and what is the Action that follows?”',
    promptAr:
      'اذكرا 3 أزرار في المنزل (جرس الباب، زر المصعد، مفتاح الإضاءة). اسأل طفلك: «ما هو الحدث (Event)؟ وما هو الفعل (Action) الذي يحدث بعده؟»',
    minutes: 5,
  },

  // YEAR 4
  'y4-u1-internet': {
    strandLabelEn: 'Year 4 · Networks & Internet',
    strandLabelAr: 'الصف الرابع · الإنترنت والشبكات',
    titleEn: 'Fact-Check Detective Challenge',
    titleAr: 'تحدي التحقق من موثوقية المعلومات',
    promptEn:
      'Look at a webpage or news headline together. Ask your child to share 2 clues that tell us whether a website is reliable—and why not everything on the World Wide Web is true.',
    promptAr:
      'شاهدا معاً صفحة ويب أو خبراً. اطلب من طفلك ذكر علامتين تساعداننا على معرفة هل الموقع موثوق أم لا—ولماذا لا تكون كل معلومات الإنترنت صحيحة.',
    minutes: 5,
  },
  'y4-u2-audio': {
    strandLabelEn: 'Year 4 · Creating Media',
    strandLabelAr: 'الصف الرابع · إنتاج الصوت',
    titleEn: '60-Second Family Radio Presenter',
    titleAr: 'مذيع الإذاعة العائلية لمدة دقيقة',
    promptEn:
      'Pretend you are recording a mini podcast about your favourite Doha landmark. Ask your child what makes a clean recording (quiet room, steady voice) and why editors trim pauses.',
    promptAr:
      'تخيلا أنكما تسجلان بودكاست قصيراً عن معلم مفضل في الدوحة. اسأل طفلك ما الذي يجعل التسجيل نقياً (غرفة هادئة وصوت واضح) ولماذا نقص الفراغات.',
    minutes: 5,
  },
  'y4-u3-logo': {
    strandLabelEn: 'Year 4 · Programming A',
    strandLabelAr: 'الصف الرابع · التكرار في لوغو',
    titleEn: 'Spot the Repeated Pattern',
    titleAr: 'اكتشف النمط المتكرر حولك',
    promptEn:
      'Find a tiled floor, patterned carpet, or window grid at home. Ask your child how a REPEAT loop saves time compared to writing the same drawing instructions 4 or 6 times.',
    promptAr:
      'ابحثا عن بلاط مزخرف أو سجادة ذات نمط متكرر. اسأل طفلك كيف توفر حلقة التكرار (REPEAT) الوقت بدلاً من كتابة نفس أوامر الرسم عدة مرات.',
    minutes: 5,
  },
  'y4-u4-datalogging': {
    strandLabelEn: 'Year 4 · Data & Information',
    strandLabelAr: 'الصف الرابع · تسجيل البيانات',
    titleEn: 'Home Sensor Detective',
    titleAr: 'محقق المستشعرات المنزلية',
    promptEn:
      'Walk through the house and spot 3 sensors (AC thermostat, automatic car headlights, phone screen brightness). Ask what each sensor measures (temperature, light, or sound).',
    promptAr:
      'تجولا في المنزل واكتشفا 3 مستشعرات (منظم المكيف، إضاءة شاشة الهاتف التلقائية، حساسات السيارة). اسأل طفلك ماذا يقيس كل مستشعر.',
    minutes: 5,
  },
  'y4-u5-photo': {
    strandLabelEn: 'Year 4 · Creating Media',
    strandLabelAr: 'الصف الرابع · تحرير الصور',
    titleEn: 'Real or Retouched? Media Talk',
    titleAr: 'حقيقي أم معدّل؟ حوار حول الصور',
    promptEn:
      'Look at an advertisement or glossy poster together. Ask your child how tools like cropping, recolouring, or cloning can change a photo—and why we should think critically about online images.',
    promptAr:
      'انظرا معاً إلى إعلان أو ملصق. اسأل طفلك كيف تغير أدوات القص والتلوين والنسخ شكل الصورة—ولماذا يجب أن نفكر بوعي قبل تصديق كل صورة على الإنترنت.',
    minutes: 5,
  },
  'y4-u6-rep-games': {
    strandLabelEn: 'Year 4 · Programming B',
    strandLabelAr: 'الصف الرابع · التكرار في الألعاب',
    titleEn: 'Count-Controlled vs Infinite Loops',
    titleAr: 'التكرار المحدود مقابل التكرار اللانهائي',
    promptEn:
      'Compare brushing teeth for 2 minutes (count-controlled) with a clock ticking forever (infinite loop). Ask your child to name one example of each inside a Scratch game.',
    promptAr:
      'قارنا بين تنظيف الأسنان لدقيقتين (تكرار محدد) وعقارب الساعة التي لا تتوقف (تكرار لانهائي). اطلب من طفلك مثالاً على كل منهما في ألعاب سكراتش.',
    minutes: 5,
  },

  // YEAR 5
  'y5-u1-systems': {
    strandLabelEn: 'Year 5 · Systems & Searching',
    strandLabelAr: 'الصف الخامس · الأنظمة ومحركات البحث',
    titleEn: 'Smart Keyword Search Duel',
    titleAr: 'تحدي الكلمات المفتاحية الذكية',
    promptEn:
      'Ask your child how a search engine ranks results using a web crawler and index—and why the top “Sponsored” link on a search page is a paid advert rather than automatically the best source.',
    promptAr:
      'اسأل طفلك كيف يرتب محرك البحث النتائج باستخدام زاحف الويب والفهرس—ولماذا الرابط الأول المكتوب عليه «إعلان ممول» ليس بالضرورة المعلومة الأوثق.',
    minutes: 5,
  },
  'y5-u2-video': {
    strandLabelEn: 'Year 5 · Creating Media',
    strandLabelAr: 'الصف الخامس · إنتاج الفيديو',
    titleEn: '3-Shot Storyboard Challenge',
    titleAr: 'تحدي لوحة القصة من 3 لقطات',
    promptEn:
      'Pick a simple family moment (making tea or watering plants). Ask your child to plan 3 shots—a wide establishing shot, a close-up, and a finale—and explain why planning beats reshooting.',
    promptAr:
      'اختارا لحظة عائلية بسيطة (إعداد الشاي أو سقي النباتات). اطلب من طفلك تخطيط 3 لقطات (واسعة، قريبة، وختامية) وشرح أهمية التخطيط قبل التصوير.',
    minutes: 5,
  },
  'y5-u3-physical': {
    strandLabelEn: 'Year 5 · Physical Computing',
    strandLabelAr: 'الصف الخامس · الحوسبة المادية',
    titleEn: 'Real-World IF–THEN Smart Home',
    titleAr: 'أمثلة «إذا … فإن» في المنزل الذكي',
    promptEn:
      'Spot 2 smart devices that make decisions (e.g. IF room > 24°C THEN turn AC on; IF motion detected THEN turn corridor light on). Ask your child to identify the Condition and Action.',
    promptAr:
      'اذكرا جهازين ذكيين يتخذان قراراً (مثل: إذا ارتفعت الحرارة شغّل المكيف؛ إذا رُصدت حركة أضئ المصباح). اطلب من طفلك تحديد الشرط والنتيجة.',
    minutes: 5,
  },
  'y5-u4-flatfile': {
    strandLabelEn: 'Year 5 · Data & Information',
    strandLabelAr: 'الصف الخامس · قواعد البيانات',
    titleEn: 'AND vs OR Kitchen Filter',
    titleAr: 'تصفية المطبخ بشرط (و / أو)',
    promptEn:
      'Think of your family’s favourite dishes as database records with fields (Spicy? Vegetarian? Under 20 mins?). Ask your child how an AND filter narrows choices more than an OR filter.',
    promptAr:
      'تخيلا أكلات العائلة كسجلات في قاعدة بيانات لها حقول (حار؟ نباتي؟ سريع؟). اسأل طفلك كيف يقلل شرط «و (AND)» عدد النتائج أكثر من شرط «أو (OR)».',
    minutes: 5,
  },
  'y5-u5-vector': {
    strandLabelEn: 'Year 5 · Creating Media',
    strandLabelAr: 'الصف الخامس · الرسوم المتجهة',
    titleEn: 'Logo Shapes & Layers Spotting',
    titleAr: 'تحليل الشعارات والأشكال المتجهة',
    promptEn:
      'Look at a brand logo or road sign. Ask your child which simple shapes (circles, rectangles, polygons) were layered and grouped to build it—and why vector logos stay sharp on huge billboards.',
    promptAr:
      'انظرا إلى شعار شركة أو لوحة مرورية. اسأل طفلك ما الأشكال الهندسية التي دُمجت وطُبقت لبنائها—ولماذا تبقى الرسوم المتجهة واضحة حتى على اللوحات الضخمة.',
    minutes: 5,
  },
  'y5-u6-quizzes': {
    strandLabelEn: 'Year 5 · Programming B',
    strandLabelAr: 'الصف الخامس · الاختيار الشرطي',
    titleEn: 'Design an IF–THEN–ELSE Family Trivia Question',
    titleAr: 'صمّم سؤال مسابقات بشرط (إذا / وإلا)',
    promptEn:
      'Invent 1 trivia question together. Ask your child to trace both outcomes: what happens in the THEN branch if the answer is an exact match, and what helpful feedback runs in the ELSE branch.',
    promptAr:
      'ابتكرا سؤالاً ثقافياً معاً. اطلب من طفلك شرح المسارين: ماذا يحدث في فرع «فإن (THEN)» عند تطابق الإجابة، وما الرسالة المشجعة في فرع «وإلا (ELSE)».',
    minutes: 5,
  },

  // YEAR 6
  'y6-u1-communication': {
    strandLabelEn: 'Year 6 · Networks & Protocols',
    strandLabelAr: 'الصف السادس · الشبكات وبروتوكولات الاتصال',
    titleEn: 'Postcard Packet Routing Talk',
    titleAr: 'شرح حزم البيانات مثل البطاقات البريدية',
    promptEn:
      'Imagine splitting a 3-sentence message onto 3 numbered postcards sent via different routes. Ask your child to explain DNS, IP addresses, packet headers, and why shared cloud work still needs privacy rules.',
    promptAr:
      'تخيلا تقسيم رسالة إلى 3 بطاقات مرقمة تُرسل عبر طرق مختلفة. اطلب من طفلك شرح نظام DNS وعنوان IP وترويسة الحزمة وأهمية حماية الخصوصية عند العمل المشترك.',
    minutes: 5,
  },
  'y6-u2-webpage': {
    strandLabelEn: 'Year 6 · Creating Media',
    strandLabelAr: 'الصف السادس · تصميم صفحات الويب',
    titleEn: 'Website UX & Copyright Review',
    titleAr: 'مراجعة سهولة الاستخدام وحقوق النشر',
    promptEn:
      'Open a school or museum website on a phone and ask your child to evaluate its navigation menu, responsive layout, and why Creative Commons attribution matters when using photos online.',
    promptAr:
      'افتحا موقعاً تعليمياً أو لمتحف على الهاتف واطلب من طفلك تقييم قائمة التنقل والتصميم المتجاوب، ولماذا نذكر مصدر الصور وفق رخص المشاع الإبداعي.',
    minutes: 5,
  },
  'y6-u3-variables': {
    strandLabelEn: 'Year 6 · Programming A',
    strandLabelAr: 'الصف السادس · المتغيرات في الألعاب',
    titleEn: 'Game State & Scoreboard Architect',
    titleAr: 'مصمم لوحة النقاط والمتغيرات',
    promptEn:
      'Talk about a board game or video game you both know. Ask your child to list 3 variables it tracks (e.g. score, lives, timer), why meaningful names matter, and why initialisation resets them at start.',
    promptAr:
      'تحدثا عن لعبة تعرفانها. اطلب من طفلك تسمية 3 متغيرات تتبعها اللعبة (مثل النقاط والمحاولات والوقت)، ولماذا نختار أسماء واضحة ونعيد تهيئتها عند البداية.',
    minutes: 5,
  },
  'y6-u4-spreadsheets': {
    strandLabelEn: 'Year 6 · Data & Spreadsheets',
    strandLabelAr: 'الصف السادس · جداول البيانات والصيغ',
    titleEn: 'Supermarket Receipt Formula Check',
    titleAr: 'التحقق من فاتورة التسوق بالصيغ',
    promptEn:
      'Look at 3 items on a grocery receipt (Quantity × Price in QAR). Ask your child how writing =B2*C2 and =SUM(D2:D4) enables dynamic recalculation if one quantity changes.',
    promptAr:
      'انظرا إلى 3 أصناف في فاتورة تسوق (الكمية × السعر بالريال). اسأل طفلك كيف تسمح الصيغة =B2*C2 والدالة =SUM بإعادة الحساب تلقائياً عند تعديل الكمية.',
    minutes: 5,
  },
  'y6-u5-3dmodelling': {
    strandLabelEn: 'Year 6 · Creating Media (3D CAD)',
    strandLabelAr: 'الصف السادس · النمذجة ثلاثية الأبعاد',
    titleEn: 'Solid & Hole Everyday Engineering',
    titleAr: 'هندسة المجسمات والتجاويف في البيت',
    promptEn:
      'Hold up a mug, pencil pot, or Lego brick. Ask your child how a 3D CAD designer combines solid shapes and hole cutouts—and measures dimensions in millimetres—before 3D printing.',
    promptAr:
      'امسكا كوباً أو مقلمة أو مكعب ليغو. اسأل طفلك كيف يدمج مصمم النماذج ثلاثية الأبعاد الأشكال المصمتة مع التجاويف ويضبط الأبعاد بالمليمتر قبل الطباعة.',
    minutes: 5,
  },
  'y6-u6-sensing': {
    strandLabelEn: 'Year 6 · Physical Computing (micro:bit)',
    strandLabelAr: 'الصف السادس · الاستشعار والحركة (مايكروبت)',
    titleEn: 'Smartwatch Pedometer & Threshold Talk',
    titleAr: 'كيف يعمل عدّاد الخطوات في الساعة الذكية؟',
    promptEn:
      'Ask your child how a fitness watch uses an accelerometer and a threshold condition to count steps accurately without counting small hand twitches—and how they tested their code in the simulator.',
    promptAr:
      'اسأل طفلك كيف تستخدم الساعة الذكية مستشعر التسارع وحدّاً فاصلاً (عتبة) لحساب الخطوات بدقة دون احتساب حركات اليد الصغيرة—وكيف اختبر الكود في المحاكي.',
    minutes: 5,
  },
};

function translateKeyword(term: string): string {
  const hit = lookupArabicComputingTerm(term);
  if (hit?.arabic) return hit.arabic;
  return term;
}

/**
 * Returns a unit-specific, age-appropriate 5-minute unplugged bilingual (EN / العربية)
 * family conversation mission matched directly to the child's exact KS2 unit & year group.
 */
export function getBilingualFamilyMission(
  unit?: Unit | null,
  lesson?: Lesson | null
): BilingualFamilyMission {
  const keywords = (unit?.wordWall ?? []).slice(0, 3).map((w) => ({
    en: w.term,
    ar: translateKeyword(w.term),
  }));

  if (unit?.id && UNIT_SPECIFIC_MISSIONS[unit.id]) {
    return {
      ...UNIT_SPECIFIC_MISSIONS[unit.id],
      keywords,
    };
  }

  const hay = `${unit?.strand ?? ''} ${unit?.title ?? ''} ${lesson?.title ?? ''}`.toLowerCase();

  if (/network|internet|web|system|search|safety|communicat/.test(hay)) {
    return {
      ...UNIT_SPECIFIC_MISSIONS['y4-u1-internet'],
      keywords,
    };
  }

  if (/program|cod|scratch|logo|algorithm|loop|repeat|select|variabl|event|micro/.test(hay)) {
    return {
      ...UNIT_SPECIFIC_MISSIONS['y3-u3-sequencing'],
      keywords,
    };
  }

  if (/data|database|spreadsheet|log|sensor|branch|chart|graph/.test(hay)) {
    return {
      ...UNIT_SPECIFIC_MISSIONS['y5-u4-flatfile'],
      keywords,
    };
  }

  return {
    ...UNIT_SPECIFIC_MISSIONS['y3-u5-dtp'],
    keywords,
  };
}
