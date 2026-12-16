/**
 * Bilingual English–Arabic KS2 Computing Glossary for EAL Learners at
 * Newton International School West Bay (Doha, Qatar).
 * Displayed optionally when the pupil enables "Arabic Word Wall" in the Aa Accessibility Toolbar.
 */

export interface ArabicGlossaryEntry {
  english: string;
  arabic: string;
  phonetic: string;
  simpleArabicDef: string;
}

export const ARABIC_COMPUTING_GLOSSARY: ArabicGlossaryEntry[] = [
  { english: 'algorithm', arabic: 'خوارزمية', phonetic: 'Khawarizmiyah', simpleArabicDef: 'خطوات مرتبة لحل مشكلة' },
  { english: 'sequence', arabic: 'تسلسل', phonetic: 'Tasalsul', simpleArabicDef: 'تنفيذ الأوامر بالترتيب واحداً تلو الآخر' },
  { english: 'repetition', arabic: 'تكرار', phonetic: 'Tikrar', simpleArabicDef: 'إعادة مجموعة من الأوامر عدة مرات' },
  { english: 'loop', arabic: 'حلقة تكرار', phonetic: 'Halaqat Tikrar', simpleArabicDef: 'أمر يعيد تشغيل الكود تلقائياً' },
  { english: 'selection', arabic: 'اختيار شرطي', phonetic: 'Ikhtiyar Sharti', simpleArabicDef: 'اتخاذ قرار في البرنامج باستخدام إذا (IF)' },
  { english: 'condition', arabic: 'شرط', phonetic: 'Shart', simpleArabicDef: 'قاعدة يتم فحصها لمعرفة هل هي صحيحة أم خطأ' },
  { english: 'variable', arabic: 'متغير', phonetic: 'Mutaghayyir', simpleArabicDef: 'صندوق في الذاكرة يحفظ قيمة تتغير مثل النقاط' },
  { english: 'debug', arabic: 'تصحيح الأخطاء', phonetic: 'Tasheeh Al-Akhta', simpleArabicDef: 'البحث عن خطأ برمجي وإصلاحه' },
  { english: 'bug', arabic: 'خطأ برمجي', phonetic: 'Khata Barmaji', simpleArabicDef: 'مشكلة تمنع البرنامج من العمل بشكل صحيح' },
  { english: 'input', arabic: 'إدخال', phonetic: 'Idkhal', simpleArabicDef: 'البيانات التي ندخلها للحاسوب مثل لوحة المفاتيح' },
  { english: 'process', arabic: 'معالجة', phonetic: 'Mu’alajah', simpleArabicDef: 'عمل الحاسوب على البيانات لإنتاج نتيجة' },
  { english: 'output', arabic: 'إخراج', phonetic: 'Ikhraj', simpleArabicDef: 'النتيجة التي تظهر على الشاشة أو السماعة' },
  { english: 'network', arabic: 'شبكة', phonetic: 'Shabakah', simpleArabicDef: 'أجهزة حاسوب متصلة معاً لتبادل المعلومات' },
  { english: 'internet', arabic: 'الإنترنت', phonetic: 'Al-Internet', simpleArabicDef: 'شبكة عالمية تربط ملايين الشبكات معاً' },
  { english: 'router', arabic: 'الموجّه (راوتر)', phonetic: 'Muwajjih', simpleArabicDef: 'جهاز يوجه حزم البيانات إلى الطريق الصحيح' },
  { english: 'switch', arabic: 'المبدّل الشبكي', phonetic: 'Mubaddil', simpleArabicDef: 'جهاز يربط حواسيب المختبر داخل المدرسة' },
  { english: 'server', arabic: 'خادم (سيرفر)', phonetic: 'Khadim', simpleArabicDef: 'حاسوب قوي يخزن صفحات الويب والملفات' },
  { english: 'packet', arabic: 'حزمة بيانات', phonetic: 'Huzmat Bayanat', simpleArabicDef: 'جزء صغير مرقم من رسالة يُرسل عبر الشبكة' },
  { english: 'ip address', arabic: 'عنوان IP', phonetic: 'Unwan IP', simpleArabicDef: 'رقم فريد يحدد موقع الجهاز على الشبكة' },
  { english: 'firewall', arabic: 'جدار الحماية', phonetic: 'Jidar Al-Himayah', simpleArabicDef: 'نظام أمان يمنع الاتصالات الخطرة' },
  { english: 'search engine', arabic: 'محرك بحث', phonetic: 'Muharrik Bahth', simpleArabicDef: 'أداة تبحث في فهرس صفحات الويب بسرعة' },
  { english: 'web crawler', arabic: 'زاحف الويب', phonetic: 'Zahif Al-Web', simpleArabicDef: 'برنامج يستكشف الصفحات لبناء فهرس البحث' },
  { english: 'webpage', arabic: 'صفحة ويب', phonetic: 'Safhat Web', simpleArabicDef: 'مستند رقمي يُعرض داخل متصفح الإنترنت' },
  { english: 'hyperlink', arabic: 'رابط تشعبي', phonetic: 'Rabit Tasha’ubi', simpleArabicDef: 'نص أو زر ينقلك إلى صفحة أخرى عند النقر' },
  { english: 'copyright', arabic: 'حقوق النشر', phonetic: 'Huquq Al-Nashr', simpleArabicDef: 'قانون يحمي أعمال المبدعين وصورهم وموسيقاهم' },
  { english: 'animation', arabic: 'رسوم متحركة', phonetic: 'Rusum Mutaharrikah', simpleArabicDef: 'سلسلة صور سريعة تعطي إحساس الحركة' },
  { english: 'frame', arabic: 'إطار', phonetic: 'Itar', simpleArabicDef: 'صورة واحدة داخل الرسوم المتحركة أو الفيديو' },
  { english: 'onion skinning', arabic: 'الشفافية المتتالية', phonetic: 'Shafafiyah', simpleArabicDef: 'إظهار الإطار السابق بشكل خفيف لضبط الحركة' },
  { english: 'podcast', arabic: 'بودكاست (تسجيل صوتي)', phonetic: 'Podcast', simpleArabicDef: 'برنامج صوتي رقمي يُسجل ويُحرر للاستماع' },
  { english: 'waveform', arabic: 'موجة صوتية', phonetic: 'Mawjah Sawtiyah', simpleArabicDef: 'رسم يوضح علو وانخفاض الصوت عبر الزمن' },
  { english: 'storyboard', arabic: 'لوحة القصة', phonetic: 'Lawhat Al-Qissah', simpleArabicDef: 'مخطط لقطات الفيديو قبل التصوير' },
  { english: 'vector', arabic: 'رسوم متجهة', phonetic: 'Rusum Muttajihah', simpleArabicDef: 'أشكال هندسية تبقى واضحة عند التكبير' },
  { english: 'bitmap', arabic: 'صورة نقطية', phonetic: 'Surah Nuqatiyah', simpleArabicDef: 'صورة مكونة من شبكة بكسلات ملونة' },
  { english: 'pixel', arabic: 'بكسل', phonetic: 'Pixel', simpleArabicDef: 'أصغر نقطة ملونة في الصورة الرقمية' },
  { english: 'layer', arabic: 'طبقة', phonetic: 'Tabaqah', simpleArabicDef: 'مستوى يرتب العناصر أمام أو خلف بعضها' },
  { english: 'database', arabic: 'قاعدة بيانات', phonetic: 'Qa’idat Bayanat', simpleArabicDef: 'مجموعة منظمة من السجلات والحقول' },
  { english: 'record', arabic: 'سجل', phonetic: 'Sijill', simpleArabicDef: 'صف كامل من المعلومات عن عنصر واحد' },
  { english: 'field', arabic: 'حقل', phonetic: 'Haql', simpleArabicDef: 'عمود واحد لنوع محدد من البيانات مثل الاسم' },
  { english: 'spreadsheet', arabic: 'جدول بيانات', phonetic: 'Jadwal Bayanat', simpleArabicDef: 'برنامج يحسب الأرقام بالخلايا والصيغ' },
  { english: 'formula', arabic: 'صيغة حسابية', phonetic: 'Sighah Hisabiyah', simpleArabicDef: 'معادلة تبدأ بـ = للحساب التلقائي مثل =SUM' },
  { english: 'cell', arabic: 'خلية', phonetic: 'Khaliyah', simpleArabicDef: 'مربع واحد في الجدول له عنوان مثل B2' },
  { english: 'sensor', arabic: 'مستشعر (حساس)', phonetic: 'Mustash’ir', simpleArabicDef: 'قطعة تقيس الضوء أو الصوت أو الحرارة أو الحركة' },
  { english: 'data logger', arabic: 'مسجل البيانات', phonetic: 'Musajjil Al-Bayanat', simpleArabicDef: 'جهاز يسجل قراءات المستشعر عبر الزمن' },
  { english: 'micro:bit', arabic: 'مايكروبت', phonetic: 'Micro:bit', simpleArabicDef: 'حاسوب صغير قابل للبرمجة مزود بأضواء ومستشعرات' },
  { english: '3d model', arabic: 'نموذج ثلاثي الأبعاد', phonetic: 'Namuthaj 3D', simpleArabicDef: 'مجسم رقمي له طول وعرض وارتفاع' },
  { english: 'sprite', arabic: 'كائن برمجي', phonetic: 'Ka’in Barmaji', simpleArabicDef: 'شخصية أو شكل يتحرك بالكود في سكراتش' },
  { english: 'event', arabic: 'حدث', phonetic: 'Hadath', simpleArabicDef: 'إشارة تبدأ تشغيل الكود مثل الضغط على مفتاح' },
  { english: 'binary', arabic: 'النظام الثنائي', phonetic: 'Al-Nizam Al-Thuna’i', simpleArabicDef: 'لغة الحاسوب المكونة من الأصفار والآحاد 0 و 1' },
  { english: 'password', arabic: 'كلمة المرور', phonetic: 'Kalimat Al-Murur', simpleArabicDef: 'رمز سري قوي يحمي حسابك' },
  { english: 'phishing', arabic: 'التصيد الإلكتروني', phonetic: 'Al-Tasayyud', simpleArabicDef: 'رسالة مزيفة تحاول سرقة معلوماتك' },
];

export function lookupArabicComputingTerm(term: string): ArabicGlossaryEntry | null {
  const clean = term.trim().toLowerCase();
  if (!clean) return null;
  const exact = ARABIC_COMPUTING_GLOSSARY.find((e) => e.english === clean);
  if (exact) return exact;
  return (
    ARABIC_COMPUTING_GLOSSARY.find(
      (e) => clean.includes(e.english) || e.english.includes(clean)
    ) ?? null
  );
}
