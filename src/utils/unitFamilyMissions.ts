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

const FALLBACK_AR_WORDS: Record<string, string> = {
  algorithm: 'خوارزمية',
  bug: 'خطأ برمجي',
  debug: 'تصحيح الأخطاء',
  loop: 'تكرار',
  repeat: 'تكرار',
  sequence: 'تسلسل',
  variable: 'متغير',
  selection: 'اختيار / شرط',
  condition: 'شرط',
  input: 'إدخال',
  output: 'إخراج',
  network: 'شبكة',
  router: 'موجه (راوتر)',
  switch: 'مبدّل',
  server: 'خادم',
  internet: 'الإنترنت',
  website: 'موقع إلكتروني',
  password: 'كلمة المرور',
  data: 'بيانات',
  spreadsheet: 'جدول بيانات',
  formula: 'صيغة / معادلة',
  cell: 'خلية',
  sensor: 'مستشعر',
  branching: 'قاعدة بيانات متفرعة',
  database: 'قاعدة بيانات',
  vector: 'رسم متجهي',
  layer: 'طبقة',
  pixel: 'بكسل',
  sprite: 'كائن برمجي',
  event: 'حدث',
};

function translateKeyword(term: string): string {
  const hit = lookupArabicComputingTerm(term);
  if (hit?.arabic) return hit.arabic;
  const lower = term.toLowerCase();
  for (const [k, v] of Object.entries(FALLBACK_AR_WORDS)) {
    if (lower.includes(k)) return v;
  }
  return 'مصطلح حوسبي';
}

/**
 * Generates a dynamic 5-minute unplugged bilingual (EN / العربية) family conversation mission
 * matched directly to the child's exact current unit & lesson.
 */
export function getBilingualFamilyMission(
  unit?: Unit | null,
  lesson?: Lesson | null
): BilingualFamilyMission {
  const hay = `${unit?.strand ?? ''} ${unit?.title ?? ''} ${lesson?.title ?? ''}`.toLowerCase();
  const keywords = (unit?.wordWall ?? []).slice(0, 3).map((w) => ({
    en: w.term,
    ar: translateKeyword(w.term),
  }));

  if (/network|internet|web|system|search|safety|communicat/.test(hay)) {
    return {
      strandLabelEn: 'Networks & Online Safety',
      strandLabelAr: 'الشبكات والسلامة الرقمية',
      titleEn: 'Spot the Connected Devices',
      titleAr: 'اكتشف الأجهزة المتصلة بالشبكة',
      promptEn:
        'Walk through one room together and count 3 devices connected to home Wi-Fi. Ask: “How does a message get from this device to a website — and what makes a password strong?”',
      promptAr:
        'تجولا معاً في غرفة واحدة واذكرا 3 أجهزة متصلة بشبكة الواي فاي في المنزل. اسأل طفلك: «كيف تصل الرسالة من هذا الجهاز إلى الموقع الإلكتروني — وما الذي يجعل كلمة المرور قوية؟»',
      minutes: 5,
      keywords,
    };
  }

  if (/program|cod|scratch|logo|algorithm|loop|repeat|select|variabl|event/.test(hay)) {
    return {
      strandLabelEn: 'Programming & Algorithms',
      strandLabelAr: 'البرمجة والخوارزميات',
      titleEn: 'Sandwich-Maker Robot Challenge',
      titleAr: 'تحدي روبوت تحضير الشطيرة',
      promptEn:
        'Take turns being a robot and a programmer for 5 minutes. Give exact step-by-step instructions to tidy a cup or fold a napkin. If a step goes wrong, laugh and “debug” it together!',
      promptAr:
        'تبادلا دور الروبوت والمبرمج لمدة 5 دقائق. أعطِ تعليمات دقيقة خطوة بخطوة لترتيب كوب أو طيّ منديل. إذا حدث خطأ، ابتسما وقوما بتصحيح «الخطأ البرمجي» معاً!',
      minutes: 5,
      keywords,
    };
  }

  if (/data|spread|database|branch|sensor|logger|chart|table/.test(hay)) {
    return {
      strandLabelEn: 'Data & Information',
      strandLabelAr: 'البيانات والمعلومات',
      titleEn: 'Kitchen Sorting Challenge',
      titleAr: 'تحدي تصنيف الأشياء في المطبخ',
      promptEn:
        'Pick 5 snacks or fruits on the table and ask 2 clever yes/no questions (like a branching tree!) to split them up. Ask: “Which question separates them fastest?”',
      promptAr:
        'اختارا 5 فواكه أو وجبات خفيفة على الطاولة واطرحا سؤالين ذكيين إجابتهما (نعم/لا) لتصنيفها. اسأل طفلك: «أي سؤال يقسمها بشكل أسرع؟»',
      minutes: 5,
      keywords,
    };
  }

  return {
    strandLabelEn: 'Creating Media & Digital Skills',
    strandLabelAr: 'صناعة المحتوى والمهارات الرقمية',
    titleEn: 'Design Detective at Home',
    titleAr: 'محقق التصميم في المنزل',
    promptEn:
      'Look at a cereal box, book cover, or poster at home. Ask your child: “Why did the designer pick these colours and big letters — and what ONE change would make it easier to read?”',
    promptAr:
      'تأملا غلاف كتاب أو علبة منتج أو ملصقاً في المنزل. اسأل طفلك: «لماذا اختار المصمم هذه الألوان والخط الكبير — وما التغيير الواحد الذي سيجعله أسهل للقراءة؟»',
    minutes: 5,
    keywords,
  };
}
