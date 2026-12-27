/**
 * Bilingual English–Arabic KS2 Computing Glossary for EAL Learners at
 * Newton International School West Bay (Doha, Qatar).
 * Covers 100% of all 24 KS2 Computing Unit Word Wall terms across Years 3–6.
 * Displayed optionally when the pupil enables "Arabic Word Wall" in the Aa Accessibility Toolbar
 * and automatically on Bilingual Family Mission cards in the Parent Portal.
 */

export interface ArabicGlossaryEntry {
  english: string;
  arabic: string;
  phonetic: string;
  simpleArabicDef: string;
}

export const ARABIC_COMPUTING_GLOSSARY: ArabicGlossaryEntry[] = [
  // Core Programming & Computational Thinking
  { english: 'algorithm', arabic: 'خوارزمية', phonetic: 'Khawarizmiyah', simpleArabicDef: 'خطوات مرتبة لحل مشكلة' },
  { english: 'sequence', arabic: 'تسلسل', phonetic: 'Tasalsul', simpleArabicDef: 'تنفيذ الأوامر بالترتيب واحداً تلو الآخر' },
  { english: 'repetition', arabic: 'تكرار', phonetic: 'Tikrar', simpleArabicDef: 'إعادة مجموعة من الأوامر عدة مرات' },
  { english: 'loop', arabic: 'حلقة تكرار', phonetic: 'Halaqat Tikrar', simpleArabicDef: 'أمر يعيد تشغيل الكود تلقائياً' },
  { english: 'selection', arabic: 'اختيار شرطي', phonetic: 'Ikhtiyar Sharti', simpleArabicDef: 'اتخاذ قرار في البرنامج باستخدام إذا (IF)' },
  { english: 'condition', arabic: 'شرط', phonetic: 'Shart', simpleArabicDef: 'قاعدة يتم فحصها لمعرفة هل هي صحيحة أم خطأ' },
  { english: 'variable', arabic: 'متغير', phonetic: 'Mutaghayyir', simpleArabicDef: 'صندوق في الذاكرة يحفظ قيمة تتغير مثل النقاط' },
  { english: 'debug', arabic: 'تصحيح الأخطاء', phonetic: 'Tasheeh Al-Akhta', simpleArabicDef: 'البحث عن خطأ برمجي وإصلاحه' },
  { english: 'bug', arabic: 'خطأ برمجي', phonetic: 'Khata Barmaji', simpleArabicDef: 'مشكلة تمنع البرنامج من العمل بشكل صحيح' },
  { english: 'decomposition', arabic: 'التقسيم إلى أجزاء', phonetic: 'Al-Taqseem', simpleArabicDef: 'تجزئة مشكلة كبيرة إلى خطوات صغيرة يسهل حلها' },
  { english: 'procedure', arabic: 'إجراء برمجي', phonetic: 'Ijra Barmaji', simpleArabicDef: 'مجموعة أوامر محفوظة باسم واحد لإعادة استخدامها' },
  { english: 'modify', arabic: 'تعديل الكود', phonetic: 'Ta’deel Al-Code', simpleArabicDef: 'تغيير جزء من برنامج موجود لتحسينه أو تطويره' },
  { english: 'parallel scripts', arabic: 'نصوص برمجية متوازية', phonetic: 'Nusus Mutawaziyah', simpleArabicDef: 'أكثر من مقطع برمجي يعمل في الوقت نفسه' },
  { english: 'playtesting', arabic: 'اختبار اللعبة', phonetic: 'Ikhtibar Al-Lu’bah', simpleArabicDef: 'تجربة اللعبة عدة مرات لاكتشاف الأخطاء وتحسينها' },
  { english: 'scratch', arabic: 'سكراتش', phonetic: 'Scratch', simpleArabicDef: 'بيئة برمجة مرئية تستخدم اللبنات الملونة' },
  { english: 'sprite', arabic: 'كائن برمجي', phonetic: 'Ka’in Barmaji', simpleArabicDef: 'شخصية أو شكل يتحرك بالكود في سكراتش' },
  { english: 'backdrop', arabic: 'خلفية المنصة', phonetic: 'Khalfiyat Al-Minassah', simpleArabicDef: 'الصورة الخلفية التي تظهر خلف الكائنات' },
  { english: 'command', arabic: 'أمر برمجي', phonetic: 'Amr Barmaji', simpleArabicDef: 'تعليمة واحدة تطلب من الحاسوب تنفيذ فعل محدد' },
  { english: 'costume', arabic: 'مظهر الكائن', phonetic: 'Mazhar Al-Ka’in', simpleArabicDef: 'شكل أو وضعية مختلفة لنفس الكائن لعمل حركة' },
  { english: 'event', arabic: 'حدث', phonetic: 'Hadath', simpleArabicDef: 'إشارة تبدأ تشغيل الكود مثل الضغط على مفتاح' },
  { english: 'action', arabic: 'فعل / استجابة', phonetic: 'Fi’l', simpleArabicDef: 'الحركة أو النتيجة التي يقوم بها الكائن عند وقوع الحدث' },
  { english: 'direction', arabic: 'الاتجاه', phonetic: 'Al-Ittijah', simpleArabicDef: 'الزاوية التي يتجه نحوها الكائن مثل أعلى أو يمين' },
  { english: 'pen extension', arabic: 'إضافة القلم', phonetic: 'Idafat Al-Qalam', simpleArabicDef: 'لبنات إضافية تسمح للكائن بالرسم أثناء حركته' },
  { english: 'initialisation', arabic: 'التهيئة الأولية', phonetic: 'Al-Tahyi’ah', simpleArabicDef: 'إعادة الكائن والنقاط لنقطة البداية عند تشغيل البرنامج' },
  { english: 'coordinates (x, y)', arabic: 'الإحداثيات (س، ص)', phonetic: 'Al-Ihdathiyat', simpleArabicDef: 'رقمان يحددان موقع الكائن أفقياً وعمودياً على الشاشة' },
  { english: 'maze', arabic: 'متاهة', phonetic: 'Mataha', simpleArabicDef: 'مسار بجدران يوجه اللاعب الكائن للخروج منه' },
  { english: 'logo', arabic: 'لغة لوغو', phonetic: 'Logo', simpleArabicDef: 'لغة برمجة نصية تتحكم بسلحفاة ترسم أشكالاً هندسية' },
  { english: 'fd / bk', arabic: 'للأمام / للخلف', phonetic: 'Forward / Back', simpleArabicDef: 'أمران لتحريك السلحفاة إلى الأمام أو الخلف في لوغو' },
  { english: 'rt / lt', arabic: 'يمين / يسار', phonetic: 'Right / Left', simpleArabicDef: 'أمران لتدوير السلحفاة بزاوية لليمين أو اليسار' },
  { english: 'cs (clear screen)', arabic: 'مسح الشاشة', phonetic: 'Clear Screen', simpleArabicDef: 'أمر يمسح الرسم ويعيد السلحفاة إلى المنتصف' },
  { english: 'pu / pd', arabic: 'رفع / إنزال القلم', phonetic: 'Pen Up / Pen Down', simpleArabicDef: 'أمران للتحكم بترك خط أثناء حركة السلحفاة أو عدمه' },
  { english: 'if … then … else', arabic: 'إذا … فإن … وإلا', phonetic: 'Idha … Fa-in … Wa-illa', simpleArabicDef: 'جملة شرطية تختار بين مسارين حسب تحقق الشرط' },
  { english: 'outcome', arabic: 'النتيجة', phonetic: 'Al-Natijah', simpleArabicDef: 'ما يحدث في النهاية بناءً على تحقق الشرط أو عدمه' },
  { english: 'ask & answer', arabic: 'السؤال والإجابة', phonetic: 'Al-Su’al wal-Ijabah', simpleArabicDef: 'لبنتان لطلب إدخال من المستخدم وحفظ جوابه' },
  { english: 'branching flow', arabic: 'المسار المتفرع', phonetic: 'Al-Masar Al-Mutafarri’', simpleArabicDef: 'انقسام البرنامج إلى أكثر من طريق حسب الإجابة' },
  { english: 'exact match', arabic: 'تطابق تام', phonetic: 'Tatabuq Tam', simpleArabicDef: 'مقارنة النص بدقة بحيث تتطابق الحروف تماماً' },
  { english: 'user experience', arabic: 'تجربة المستخدم', phonetic: 'Tajribat Al-Mustakhdim', simpleArabicDef: 'مدى سهولة ووضوح ومتعة استخدام البرنامج أو اللعبة' },
  { english: 'meaningful name', arabic: 'اسم ذو معنى', phonetic: 'Ism Dhu Ma’na', simpleArabicDef: 'تسمية المتغير باسم واضح مثل Score بدلاً من X' },
  { english: 'data value', arabic: 'قيمة البيانات', phonetic: 'Qimat Al-Bayanat', simpleArabicDef: 'الرقم أو النص المخزن حالياً داخل المتغير' },
  { english: 'game state', arabic: 'حالة اللعبة', phonetic: 'Halat Al-Lu’bah', simpleArabicDef: 'جميع القيم الحالية للعبة مثل النقاط والوقت والمستوى' },
  { english: 'algorithm design', arabic: 'تصميم الخوارزمية', phonetic: 'Tasmeem Al-Khawarizmiyah', simpleArabicDef: 'تخطيط خطوات البرنامج والقرارات بوضوح قبل كتابة الكود' },
  { english: 'count-controlled loop', arabic: 'حلقة تكرار محددة العدد', phonetic: 'Halaqat Tikrar Muhaddadat Al-Adad', simpleArabicDef: 'حلقة تعيد الأوامر عدداً محدداً من المرات مثل 4 أو 10 مرات' },
  { english: 'infinite loop', arabic: 'حلقة تكرار لا نهائية', phonetic: 'Halaqat Tikrar La Niha’iyah', simpleArabicDef: 'حلقة (للأبد Forever) تستمر في التكرار حتى يتوقف البرنامج' },
  { english: 'set variable', arabic: 'تعيين قيمة المتغير', phonetic: 'Ta’yeen Qimat Al-Mutaghayyir', simpleArabicDef: 'وضع قيمة بداية محددة داخل المتغير مثل تعيين النقاط إلى 0' },
  { english: 'change variable', arabic: 'تغيير قيمة المتغير', phonetic: 'Taghyeer Qimat Al-Mutaghayyir', simpleArabicDef: 'زيادة أو إنقاص قيمة المتغير أثناء اللعب مثل إضافة نقطة +1' },
  { english: 'event block', arabic: 'لبنة الحدث', phonetic: 'Labinat Al-Hadath', simpleArabicDef: 'لبنة صفراء تبدأ تشغيل المقطع البرمجي عند النقر أو ضغط مفتاح' },
  { english: 'debugging', arabic: 'تصحيح الأخطاء البرمجية', phonetic: 'Tasheeh Al-Akhta Al-Barmajiyah', simpleArabicDef: 'اكتشاف الأخطاء في الكود وإصلاحها خطوة بخطوة حتى يعمل بنجاح' },
  { english: 'sprite design', arabic: 'تصميم الكائن البرمجي', phonetic: 'Tasmeem Al-Ka’in Al-Barmaji', simpleArabicDef: 'رسم أو تعديل شكل ومظاهر الشخصية التي تتحرك في اللعبة' },
  { english: 'selection (if / else if)', arabic: 'الاختيار الشرطي المتعدد', phonetic: 'Ikhtiyar Sharti Muta’addid', simpleArabicDef: 'فحص أكثر من شرط لاختيار الاستجابة الصحيحة في البرنامج' },

  // Physical Computing & Systems
  { english: 'digital device', arabic: 'جهاز رقمي', phonetic: 'Jihaz Raqami', simpleArabicDef: 'جهاز إلكتروني يعمل بالبيانات والبرمجيات مثل الحاسوب واللوحي' },
  { english: 'input', arabic: 'إدخال', phonetic: 'Idkhal', simpleArabicDef: 'البيانات التي ندخلها للحاسوب مثل لوحة المفاتيح' },
  { english: 'input component', arabic: 'مكوّن الإدخال', phonetic: 'Mukawwin Al-Idkhal', simpleArabicDef: 'قطعة إلكترونية تستقبل إشارة مثل الزر أو المستشعر' },
  { english: 'input / output', arabic: 'الإدخال والإخراج', phonetic: 'Al-Idkhal wal-Ikhraj', simpleArabicDef: 'البيانات التي تدخل للجهاز (إدخال) والنتائج التي تخرج منه (إخراج)' },
  { english: 'process', arabic: 'معالجة', phonetic: 'Mu’alajah', simpleArabicDef: 'عمل الحاسوب على البيانات لإنتاج نتيجة' },
  { english: 'output', arabic: 'إخراج', phonetic: 'Ikhraj', simpleArabicDef: 'النتيجة التي تظهر على الشاشة أو السماعة' },
  { english: 'output component', arabic: 'مكوّن الإخراج', phonetic: 'Mukawwin Al-Ikhraj', simpleArabicDef: 'قطعة إلكترونية تعرض أو تنفذ نتيجة مثل مصباح LED أو المحرك' },
  { english: 'system', arabic: 'نظام', phonetic: 'Nizam', simpleArabicDef: 'مجموعة أجزاء مترابطة تعمل معاً لأداء مهمة محددة' },
  { english: 'computer system', arabic: 'نظام حاسوبي', phonetic: 'Nizam Hasubi', simpleArabicDef: 'أجهزة وبرمجيات وأشخاص يعملون معاً لمعالجة البيانات' },
  { english: 'microcontroller', arabic: 'متحكم دقيق', phonetic: 'Mutahakkim Daqiq', simpleArabicDef: 'شريحة حاسوبية صغيرة تتحكم بالأضواء والمحركات والمستشعرات' },
  { english: 'sparkle (rgb led)', arabic: 'مصباح LED ملون', phonetic: 'Misbah LED Mulawan', simpleArabicDef: 'مصباح صغير قابل للبرمجة يضيء بألوان مختلفة' },
  { english: 'circuit', arabic: 'دائرة كهربائية', phonetic: 'Da’irah Kahraba’iyah', simpleArabicDef: 'مسار مغلق يمر فيه التيار الكهربائي لتشغيل المكونات' },
  { english: 'sensor', arabic: 'مستشعر (حساس)', phonetic: 'Mustash’ir', simpleArabicDef: 'قطعة تقيس الضوء أو الصوت أو الحرارة أو الحركة' },
  { english: 'data logger', arabic: 'مسجل البيانات', phonetic: 'Musajjil Al-Bayanat', simpleArabicDef: 'جهاز يسجل قراءات المستشعر عبر الزمن' },
  { english: 'micro:bit', arabic: 'مايكروبت', phonetic: 'Micro:bit', simpleArabicDef: 'حاسوب صغير قابل للبرمجة مزود بأضواء ومستشعرات' },
  { english: 'accelerometer', arabic: 'مستشعر التسارع والحركة', phonetic: 'Mustash’ir Al-Tasaru’', simpleArabicDef: 'حساس يكتشف الميلان والاهتزاز والحركة في مايكروبت' },
  { english: 'simulator', arabic: 'محاكي افتراضي', phonetic: 'Muhaki Iftiradi', simpleArabicDef: 'نسخة رقمية على الشاشة تختبر بها الكود قبل تنزيله' },
  { english: 'compass bearing', arabic: 'اتجاه البوصلة', phonetic: 'Ittijah Al-Busalah', simpleArabicDef: 'الزاوية بالدرجات (0–360) لتحديد الشمال والاتجاهات' },
  { english: 'step counter', arabic: 'عدّاد الخطوات', phonetic: 'Addad Al-Khutuwat', simpleArabicDef: 'برنامج يحسب عدد الخطوات عند استشعار اهتزاز المشي' },
  { english: 'threshold', arabic: 'الحد الفاصل (العتبة)', phonetic: 'Al-Atabah', simpleArabicDef: 'القيمة المحددة التي يتغير عندها قرار المستشعر' },
  { english: 'firmware / hex file', arabic: 'ملف التشغيل (HEX)', phonetic: 'Malaf HEX', simpleArabicDef: 'ملف البرنامج المترجم الذي يُنقل لتشغيل جهاز مايكروبت' },
  { english: 'binary', arabic: 'النظام الثنائي', phonetic: 'Al-Nizam Al-Thuna’i', simpleArabicDef: 'لغة الحاسوب المكونة من الأصفار والآحاد 0 و 1' },

  // Networks, Web, Search & Online Safety
  { english: 'network', arabic: 'شبكة', phonetic: 'Shabakah', simpleArabicDef: 'أجهزة حاسوب متصلة معاً لتبادل المعلومات' },
  { english: 'network switch', arabic: 'المبدّل الشبكي', phonetic: 'Al-Mubaddil Al-Shabaki', simpleArabicDef: 'جهاز يربط حواسيب المدرسة بالكابلات ويوجه الرسائل للجهاز الصحيح' },
  { english: 'internet', arabic: 'الإنترنت', phonetic: 'Al-Internet', simpleArabicDef: 'شبكة عالمية تربط ملايين الشبكات معاً' },
  { english: 'the internet', arabic: 'الإنترنت', phonetic: 'Al-Internet', simpleArabicDef: 'شبكة عالمية ضخمة تربط ملايين الشبكات والأجهزة حول العالم' },
  { english: 'router', arabic: 'الموجّه (راوتر)', phonetic: 'Muwajjih', simpleArabicDef: 'جهاز يوجه حزم البيانات إلى الطريق الصحيح' },
  { english: 'switch', arabic: 'المبدّل الشبكي', phonetic: 'Mubaddil', simpleArabicDef: 'جهاز يربط حواسيب المختبر داخل المدرسة' },
  { english: 'wireless access point (wap)', arabic: 'نقطة وصول لاسلكية', phonetic: 'Nuqtat Wusul Lasilkiyah', simpleArabicDef: 'جهاز يربط الأجهزة بالشبكة عبر إشارة الواي فاي' },
  { english: 'server', arabic: 'خادم (سيرفر)', phonetic: 'Khadim', simpleArabicDef: 'حاسوب قوي يخزن صفحات الويب والملفات' },
  { english: 'packet', arabic: 'حزمة بيانات', phonetic: 'Huzmat Bayanat', simpleArabicDef: 'جزء صغير مرقم من رسالة يُرسل عبر الشبكة' },
  { english: 'data packet', arabic: 'حزمة بيانات', phonetic: 'Huzmat Bayanat', simpleArabicDef: 'جزء صغير مرقم من ملف أو رسالة ينتقل عبر الإنترنت ويُعاد تجميعه' },
  { english: 'header & payload', arabic: 'الترويسة والمحتوى', phonetic: 'Al-Tarwisah wal-Muhtawa', simpleArabicDef: 'العنوان المرسل إليه (الترويسة) وجزء البيانات الفعلي (المحتوى)' },
  { english: 'protocol', arabic: 'بروتوكول الاتصال', phonetic: 'Protocol', simpleArabicDef: 'مجموعة قواعد متفق عليها لتبادل البيانات بين الأجهزة' },
  { english: 'ip address', arabic: 'عنوان IP', phonetic: 'Unwan IP', simpleArabicDef: 'رقم فريد يحدد موقع الجهاز على الشبكة' },
  { english: 'dns (domain name system)', arabic: 'نظام أسماء النطاقات (DNS)', phonetic: 'Nizam DNS', simpleArabicDef: 'دليل يحول اسم الموقع المفهوم إلى عنوان IP رقمي' },
  { english: 'firewall', arabic: 'جدار الحماية', phonetic: 'Jidar Al-Himayah', simpleArabicDef: 'نظام أمان يمنع الاتصالات الخطرة' },
  { english: 'world wide web (www)', arabic: 'الشبكة العنكبوتية العالمية', phonetic: 'Al-Shabakah Al-Ankabutiyah', simpleArabicDef: 'مجموعة صفحات الويب المترابطة التي نتصفحها عبر الإنترنت' },
  { english: 'web browser', arabic: 'متصفح الويب', phonetic: 'Mutasaffih Al-Web', simpleArabicDef: 'برنامج يفتح ويعرض مواقع الإنترنت مثل كروم وسفاري' },
  { english: 'website', arabic: 'موقع إلكتروني', phonetic: 'Mawqi’ Iliktruni', simpleArabicDef: 'مجموعة صفحات ويب مرتبطة معاً تحت عنوان واحد' },
  { english: 'webpage', arabic: 'صفحة ويب', phonetic: 'Safhat Web', simpleArabicDef: 'مستند رقمي يُعرض داخل متصفح الإنترنت' },
  { english: 'url / web address', arabic: 'عنوان الموقع (URL)', phonetic: 'Unwan Al-Mawqi’', simpleArabicDef: 'الرابط الدقيق الذي نكتبه للوصول إلى صفحة ويب محددة' },
  { english: 'hyperlink', arabic: 'رابط تشعبي', phonetic: 'Rabit Tasha’ubi', simpleArabicDef: 'نص أو زر ينقلك إلى صفحة أخرى عند النقر' },
  { english: 'hyperlink (internal / external)', arabic: 'رابط تشعبي (داخلي / خارجي)', phonetic: 'Rabit Tasha’ubi', simpleArabicDef: 'رابط ينقل الزائر لصفحة داخل نفس الموقع (داخلي) أو لموقع آخر (خارجي)' },
  { english: 'wireframe', arabic: 'مخطط هيكلي للصفحة', phonetic: 'Mukhattat Haykali lil-Safhah', simpleArabicDef: 'رسم تخطيطي مبدئي يوضح أماكن العناوين والصور والأزرار في صفحة الويب' },
  { english: 'html', arabic: 'لغة HTML', phonetic: 'HTML', simpleArabicDef: 'اللغة الأساسية لبناء هيكل وعناوين صفحات الويب' },
  { english: 'navigation path', arabic: 'مسار التنقل', phonetic: 'Masar Al-Tanaqqul', simpleArabicDef: 'قائمة الروابط التي تساعد الزائر على الانتقال بين الصفحات' },
  { english: 'breadcrumb trail', arabic: 'شريط المسار', phonetic: 'Shereet Al-Masar', simpleArabicDef: 'مسار نصي يوضح موقعك الحالي داخل صفحات الموقع' },
  { english: 'responsive design', arabic: 'تصميم متجاوب', phonetic: 'Tasmeem Mutajawib', simpleArabicDef: 'صفحة ويب يتكيف شكلها تلقائياً مع الهاتف واللوحي والحاسوب' },
  { english: 'preview & publish', arabic: 'المعاينة والنشر', phonetic: 'Al-Mu’ayanah wal-Nashr', simpleArabicDef: 'فحص شكل الموقع قبل جعله متاحاً للقراءة على الويب' },
  { english: 'search engine', arabic: 'محرك بحث', phonetic: 'Muharrik Bahth', simpleArabicDef: 'أداة تبحث في فهرس صفحات الويب بسرعة' },
  { english: 'web crawler', arabic: 'زاحف الويب', phonetic: 'Zahif Al-Web', simpleArabicDef: 'برنامج يستكشف الصفحات لبناء فهرس البحث' },
  { english: 'search index', arabic: 'فهرس البحث', phonetic: 'Fihris Al-Bahth', simpleArabicDef: 'قاعدة منظمة تحفظ الكلمات المفتاحية وروابط صفحات الويب' },
  { english: 'ranking', arabic: 'ترتيب النتائج', phonetic: 'Tarteeb Al-Nata’ij', simpleArabicDef: 'تحديد أي الصفحات تظهر أولاً حسب صلتها وجودتها' },
  { english: 'keyword', arabic: 'كلمة مفتاحية', phonetic: 'Kalimah Miftahiyah', simpleArabicDef: 'الكلمة المهمة التي تكتبها للبحث عن معلومة بدقة' },
  { english: 'sponsored result / ad', arabic: 'نتيجة ممولة / إعلان', phonetic: 'I’lan Mumawwal', simpleArabicDef: 'رابط مدفوع يظهر أعلى نتائج البحث ولا يعني أنه الأوثق' },
  { english: 'reliability', arabic: 'الموثوقية', phonetic: 'Al-Mawthuqiyah', simpleArabicDef: 'مدى صحة ومصداقية المعلومات المنشورة على الموقع' },
  { english: 'cloud collaboration', arabic: 'التعاون السحابي', phonetic: 'Al-Ta’awun Al-Sahabi', simpleArabicDef: 'العمل مع الزملاء على ملف مشترك عبر الإنترنت في الوقت نفسه' },
  { english: 'copyright', arabic: 'حقوق النشر', phonetic: 'Huquq Al-Nashr', simpleArabicDef: 'قانون يحمي أعمال المبدعين وصورهم وموسيقاهم' },
  { english: 'creative commons', arabic: 'المشاع الإبداعي', phonetic: 'Al-Masha’ Al-Ibda’i', simpleArabicDef: 'رخصة تسمح بمشاركة واستخدام الصور والأعمال بشروط واضحة' },
  { english: 'attribution', arabic: 'نسب المصدر (الإسناد)', phonetic: 'Nasb Al-Masdar', simpleArabicDef: 'ذكر اسم صاحب الصورة أو النص احتراماً لحقوقه' },
  { english: 'digital footprint', arabic: 'البصمة الرقمية', phonetic: 'Al-Basmah Al-Raqamiyah', simpleArabicDef: 'الأثر الذي تتركه مشاركاتك ونشاطك على الإنترنت' },
  { english: 'password', arabic: 'كلمة المرور', phonetic: 'Kalimat Al-Murur', simpleArabicDef: 'رمز سري قوي يحمي حسابك' },
  { english: 'phishing', arabic: 'التصيد الإلكتروني', phonetic: 'Al-Tasayyud', simpleArabicDef: 'رسالة مزيفة تحاول سرقة معلوماتك' },
  { english: 'ai literacy', arabic: 'الوعي بالذكاء الاصطناعي', phonetic: 'Al-Wa’i bil-Dhaka Al-Istina’i', simpleArabicDef: 'فهم كيفية عمل أدوات الذكاء الاصطناعي والتحقق من صحة إجاباتها دائماً' },
  { english: 'ai summary', arabic: 'ملخص الذكاء الاصطناعي', phonetic: 'Mulakhkhas Al-Dhaka Al-Istina’i', simpleArabicDef: 'ملخص تلقائي يكتبه الذكاء الاصطناعي ويجب التحقق منه من مصادر موثوقة' },
  { english: 'synthetic media', arabic: 'الوسائط الاصطناعية', phonetic: 'Al-Wasa’it Al-Istina’iyah', simpleArabicDef: 'صور أو أصوات أو مقاطع فيديو تم إنشاؤها أو تعديلها بالذكاء الاصطناعي' },

  // Creating Media (Animation, DTP, Audio, Photo, Video, Vector, 3D)
  { english: 'animation', arabic: 'رسوم متحركة', phonetic: 'Rusum Mutaharrikah', simpleArabicDef: 'سلسلة صور سريعة تعطي إحساس الحركة' },
  { english: 'stop-frame animation', arabic: 'رسوم متحركة بإيقاف الحركة', phonetic: 'Rusum Mutaharrikah bi-Iqaf Al-Harakah', simpleArabicDef: 'تصوير لقطة ثم تحريك المجسم قليلاً ثم التصوير مجدداً لصنع فيلم' },
  { english: 'flipbook', arabic: 'دفتر الرسوم المتحركة', phonetic: 'Daftar Rusum Mutaharrikah', simpleArabicDef: 'كتيب صفحاته المتتالية تُظهر حركة عند تقليبها بسرعة' },
  { english: 'frame', arabic: 'إطار', phonetic: 'Itar', simpleArabicDef: 'صورة واحدة داخل الرسوم المتحركة أو الفيديو' },
  { english: 'onion skinning', arabic: 'الشفافية المتتالية', phonetic: 'Shafafiyah', simpleArabicDef: 'إظهار الإطار السابق بشكل خفيف لضبط الحركة' },
  { english: 'consistency', arabic: 'الثبات والتناسق', phonetic: 'Al-Thabat wal-Tanasuq', simpleArabicDef: 'تثبيت الكاميرا والإضاءة حتى تبدو الحركة سلسة وطبيعية' },
  { english: 'desktop publishing', arabic: 'النشر المكتبي', phonetic: 'Al-Nashr Al-Maktabi', simpleArabicDef: 'تصميم ملصقات ومجلات تجمع بين النصوص والصور بشكل منسق' },
  { english: 'font', arabic: 'نوع الخط', phonetic: 'Naw’ Al-Khat', simpleArabicDef: 'شكل ونمط الحروف المستخدمة في العناوين والنصوص' },
  { english: 'template', arabic: 'قالب جاهز', phonetic: 'Qalib Jahiz', simpleArabicDef: 'تصميم صفحة مسبق يساعدك على ترتيب عملك بسرعة' },
  { english: 'placeholder', arabic: 'مربع حجز مكان', phonetic: 'Murabba’ Hajz Makan', simpleArabicDef: 'إطار فارغ في القالب يوضح أين تضع العنوان أو الصورة' },
  { english: 'orientation', arabic: 'اتجاه الصفحة', phonetic: 'Ittijah Al-Safhah', simpleArabicDef: 'وضع الصفحة عمودياً (طولي) أو أفقياً (عرضي)' },
  { english: 'layout', arabic: 'تخطيط الصفحة', phonetic: 'Takhteet Al-Safhah', simpleArabicDef: 'طريقة ترتيب العناوين والفقرات والصور لتسهيل القراءة' },
  { english: 'audience', arabic: 'الجمهور المستهدف', phonetic: 'Al-Jumhur', simpleArabicDef: 'الأشخاص الذين صممت لهم العمل مثل الطلاب أو أولياء الأمور' },
  { english: 'return key', arabic: 'مفتاح الإدخال (سطر جديد)', phonetic: 'Miftah Al-Idkhal', simpleArabicDef: 'مفتاح في لوحة المفاتيح يبدأ سطراً جديداً أثناء الكتابة' },
  { english: 'audio', arabic: 'الصوت الرقمي', phonetic: 'Al-Sawt Al-Raqami', simpleArabicDef: 'تسجيلات صوتية أو موسيقية محفوظة على الحاسوب' },
  { english: 'podcast', arabic: 'بودكاست (تسجيل صوتي)', phonetic: 'Podcast', simpleArabicDef: 'برنامج صوتي رقمي يُسجل ويُحرر للاستماع' },
  { english: 'waveform', arabic: 'موجة صوتية', phonetic: 'Mawjah Sawtiyah', simpleArabicDef: 'رسم يوضح علو وانخفاض الصوت عبر الزمن' },
  { english: 'trim / crop', arabic: 'قص وتهذيب', phonetic: 'Qass wa Tahdheeb', simpleArabicDef: 'إزالة الأجزاء غير المرغوبة من بداية أو نهاية الصوت أو الصورة' },
  { english: 'multi-track', arabic: 'متعدد المسارات', phonetic: 'Muta’addid Al-Masarat', simpleArabicDef: 'دمج صوت المتحدث والموسيقى والمؤثرات في طبقات منفصلة' },
  { english: 'volume / gain', arabic: 'مستوى الصوت', phonetic: 'Mustawa Al-Sawt', simpleArabicDef: 'التحكم بارتفاع الصوت أو خفضه ليكون واضحاً ومريحاً' },
  { english: 'export (mp3 / wav)', arabic: 'تصدير ملف صوتي', phonetic: 'Tasdeer Sawt', simpleArabicDef: 'حفظ المشروع الصوتي كملف جاهز للاستماع والمشاركة' },
  { english: 'crop', arabic: 'اقتصاص الصورة', phonetic: 'Iqtisas Al-Surah', simpleArabicDef: 'قص حواف الصورة للتركيز على الجزء المهم فقط' },
  { english: 'rotate', arabic: 'تدوير', phonetic: 'Tadweer', simpleArabicDef: 'لف الصورة أو الشكل بزاوية إلى اليمين أو اليسار' },
  { english: 'recolour', arabic: 'إعادة التلوين', phonetic: 'I’adat Al-Talween', simpleArabicDef: 'تغيير درجات الألوان في الصورة لإضفاء طابع مختلف' },
  { english: 'clone tool', arabic: 'أداة النسخ (الختم)', phonetic: 'Adat Al-Naskh', simpleArabicDef: 'أداة تنسخ جزءاً من الصورة لإخفاء شائبة أو تكرار عنصر' },
  { english: 'composite image', arabic: 'صورة مركبة', phonetic: 'Surah Murakkabah', simpleArabicDef: 'صورة جديدة تجمع عناصر مقصوصة من أكثر من صورة' },
  { english: 'retouch', arabic: 'تنقيح الصورة', phonetic: 'Tanqeeh Al-Surah', simpleArabicDef: 'تعديل الإضاءة والتفاصيل لتحسين مظهر الصورة' },
  { english: 'fake vs real', arabic: 'حقيقي مقابل معدّل', phonetic: 'Haqiqi Muqabil Mu’addal', simpleArabicDef: 'التفريق بين الصورة الأصلية والصورة التي تم تعديلها رقمياً' },
  { english: 'video', arabic: 'الفيديو الرقمي', phonetic: 'Al-Video', simpleArabicDef: 'صور متحركة متتابعة مع صوت تحكي قصة أو تشرح فكرة' },
  { english: 'storyboard', arabic: 'لوحة القصة', phonetic: 'Lawhat Al-Qissah', simpleArabicDef: 'مخطط لقطات الفيديو قبل التصوير' },
  { english: 'framing / shot type', arabic: 'تأطير اللقطة', phonetic: 'Ta’teer Al-Laqtah', simpleArabicDef: 'اختيار مسافة التصوير مثل لقطة قريبة أو واسعة' },
  { english: 'camera movement', arabic: 'حركة الكاميرا', phonetic: 'Harakat Al-Camera', simpleArabicDef: 'تحريك الكاميرا بثبات مثل التحريك الجانبي أو التقريب' },
  { english: 'timeline', arabic: 'الخط الزمني', phonetic: 'Al-Khat Al-Zamani', simpleArabicDef: 'مساحة ترتيب مقاطع الفيديو والصوت حسب وقت ظهورها' },
  { english: 'trim & split', arabic: 'قص وتقسيم المقطع', phonetic: 'Qass wa Taqseem', simpleArabicDef: 'تقصير الفيديو أو فصله إلى جزأين لحذف الأخطاء' },
  { english: 'transition', arabic: 'انتقال بين اللقطات', phonetic: 'Intiqal', simpleArabicDef: 'تأثير سلس ينقل المشاهد من مشهد إلى المشهد التالي' },
  { english: 'reshoot', arabic: 'إعادة التصوير', phonetic: 'I’adat Al-Tasweer', simpleArabicDef: 'تصوير لقطة مجدداً لتحسين الإضاءة أو الصوت أو الثبات' },
  { english: 'vector', arabic: 'رسوم متجهة', phonetic: 'Rusum Muttajihah', simpleArabicDef: 'أشكال هندسية تبقى واضحة عند التكبير' },
  { english: 'vector graphic', arabic: 'رسم متجهي', phonetic: 'Rasm Muttajih', simpleArabicDef: 'صورة مبنية من أشكال وخطوط رياضية تبقى واضحة تماماً عند التكبير' },
  { english: 'bitmap', arabic: 'صورة نقطية', phonetic: 'Surah Nuqatiyah', simpleArabicDef: 'صورة مكونة من شبكة بكسلات ملونة' },
  { english: 'pixel', arabic: 'بكسل', phonetic: 'Pixel', simpleArabicDef: 'أصغر نقطة ملونة في الصورة الرقمية' },
  { english: 'layer', arabic: 'طبقة', phonetic: 'Tabaqah', simpleArabicDef: 'مستوى يرتب العناصر أمام أو خلف بعضها' },
  { english: 'layer order', arabic: 'ترتيب الطبقات', phonetic: 'Tarteeb Al-Tabaqat', simpleArabicDef: 'تحديد أي الأشكال يظهر في الأمام وأيها يظهر في الخلف داخل الرسم' },
  { english: 'object', arabic: 'عنصر / كائن رسومي', phonetic: 'Unsur Rasumi', simpleArabicDef: 'شكل منفصل يمكن تحريكه وتعديله في الرسم المتجهي' },
  { english: 'group', arabic: 'تجميع العناصر', phonetic: 'Tajmee’ Al-Anasir', simpleArabicDef: 'دمج عدة أشكال معاً لتحريكها وتغيير حجمها كقطعة واحدة' },
  { english: 'duplicate', arabic: 'تكرار النسخة', phonetic: 'Tikrar Al-Nuskhah', simpleArabicDef: 'إنشاء نسخة مطابقة تماماً للشكل بسرعة' },
  { english: 'alignment guides', arabic: 'خطوط المحاذاة', phonetic: 'Khutut Al-Muhadhah', simpleArabicDef: 'خطوط مساعدة تجعل الأشكال مصفوفة بدقة واستقامة' },
  { english: 'fill & border', arabic: 'التعبئة والإطار', phonetic: 'Al-Ta’bi’ah wal-Itar', simpleArabicDef: 'اللون الداخلي للشكل ولون الخط الخارجي المحيط به' },
  { english: 'scalable', arabic: 'قابل للتكبير دون تشويش', phonetic: 'Qabil lil-Takbeer', simpleArabicDef: 'رسم يحافظ على حدة حوافه مهما كبر حجمه' },
  { english: '3d model', arabic: 'نموذج ثلاثي الأبعاد', phonetic: 'Namuthaj 3D', simpleArabicDef: 'مجسم رقمي له طول وعرض وارتفاع' },
  { english: 'workplane', arabic: 'سطح العمل ثلاثي الأبعاد', phonetic: 'Sath Al-Amal', simpleArabicDef: 'الشبكة المسطحة التي تبني فوقها المجسمات ثلاثية الأبعاد' },
  { english: 'perspective / orbit', arabic: 'تدوير المنظور', phonetic: 'Tadweer Al-Manzur', simpleArabicDef: 'لف زاوية الرؤية حول المجسم لمشاهدته من كل الجهات' },
  { english: 'solid vs hole', arabic: 'مصمت مقابل تجويف', phonetic: 'Musmat Muqabil Tajweef', simpleArabicDef: 'استخدام شكل فارغ لقص فتحة داخل مجسم مصمت' },
  { english: 'group (combine)', arabic: 'دمج المجسمات', phonetic: 'Damj Al-Mujassamat', simpleArabicDef: 'توحيد الأشكال المصمتة والتجاويف في نموذج واحد' },
  { english: 'lift / elevate', arabic: 'رفع المجسم للأعلى', phonetic: 'Raf’ Al-Mujassam', simpleArabicDef: 'تحريك الشكل عمودياً فوق سطح العمل (محور Z)' },
  { english: 'dimensions (mm)', arabic: 'الأبعاد (مليمتر)', phonetic: 'Al-Ab’ad', simpleArabicDef: 'قياسات الطول والعرض والارتفاع الدقيقة للتصميم' },
  { english: 'cad', arabic: 'التصميم بمساعدة الحاسوب (CAD)', phonetic: 'CAD', simpleArabicDef: 'برامج هندسية رقمية لتصميم نماذج دقيقة ثلاثية الأبعاد' },

  // Data, Databases, Logging & Spreadsheets
  { english: 'data', arabic: 'البيانات', phonetic: 'Al-Bayanat', simpleArabicDef: 'حقائق أو أرقام أو قياسات أولية نجمعها لنحللها ونفهمها' },
  { english: 'attribute', arabic: 'صفة / خاصية', phonetic: 'Sifah', simpleArabicDef: 'ميزة تصف الشيء مثل اللون أو عدد الأرجل أو الحجم' },
  { english: 'yes/no question', arabic: 'سؤال بنعم أو لا', phonetic: 'Su’al bi-Na’am aw La', simpleArabicDef: 'سؤال واضح إجابته فقط نعم أو لا لفرز العناصر' },
  { english: 'tree structure', arabic: 'بنية شجرية', phonetic: 'Bunyah Shajariyah', simpleArabicDef: 'مخطط يتفرع من سؤال رئيسي إلى فروع أصغر حتى عنصر واحد' },
  { english: 'branching database', arabic: 'قاعدة بيانات متفرعة', phonetic: 'Qa’idat Bayanat Mutafarri’ah', simpleArabicDef: 'شجرة أسئلة (نعم/لا) تقسم الأشياء حتى تصل إلى العنصر الصحيح' },
  { english: 'classify', arabic: 'تصنيف', phonetic: 'Tasneef', simpleArabicDef: 'فرز الأشياء إلى مجموعات حسب الصفات المشتركة' },
  { english: 'pictogram', arabic: 'مخطط بالصور', phonetic: 'Mukhattat bil-Suwar', simpleArabicDef: 'رسم بياني يستخدم الرموز والصور لإظهار الأعداد' },
  { english: 'test', arabic: 'اختبار والتحقق', phonetic: 'Ikhtibar', simpleArabicDef: 'تجربة كل مسار في العمل للتأكد من أنه يعطي نتيجة صحيحة' },
  { english: 'data point', arabic: 'نقطة بيانات', phonetic: 'Nuqtat Bayanat', simpleArabicDef: 'قراءة واحدة سجلها المستشعر في لحظة زمنية محددة' },
  { english: 'interval', arabic: 'الفاصل الزمني', phonetic: 'Al-Fasil Al-Zamani', simpleArabicDef: 'الوقت بين كل قراءة وأخرى في مسجل البيانات' },
  { english: 'line graph', arabic: 'رسم بياني خطي', phonetic: 'Rasm Bayani Khatti', simpleArabicDef: 'مخطط يصل نقاط البيانات بخط لإظهار التغير مع الزمن' },
  { english: 'light (lux)', arabic: 'شدة الضوء (لوكس)', phonetic: 'Shiddat Al-Daw (Lux)', simpleArabicDef: 'وحدة قياس درجة السطوع والإضاءة في المكان' },
  { english: 'sound (decibels / db)', arabic: 'شدة الصوت (ديسيبل)', phonetic: 'Shiddat Al-Sawt (dB)', simpleArabicDef: 'وحدة قياس مدى ارتفاع أو هدوء الصوت' },
  { english: 'conclusion', arabic: 'استنتاج', phonetic: 'Istintaj', simpleArabicDef: 'الإجابة النهائية التي نتوصل إليها بعد تحليل البيانات' },
  { english: 'database', arabic: 'قاعدة بيانات', phonetic: 'Qa’idat Bayanat', simpleArabicDef: 'مجموعة منظمة من السجلات والحقول' },
  { english: 'flat-file database', arabic: 'قاعدة بيانات مسطحة', phonetic: 'Qa’idat Bayanat Musattahah', simpleArabicDef: 'جدول منظم واحد يخزن جميع السجلات والحقول لتسهيل البحث والفرز' },
  { english: 'record', arabic: 'سجل', phonetic: 'Sijill', simpleArabicDef: 'صف كامل من المعلومات عن عنصر واحد' },
  { english: 'field', arabic: 'حقل', phonetic: 'Haql', simpleArabicDef: 'عمود واحد لنوع محدد من البيانات مثل الاسم' },
  { english: 'sort', arabic: 'ترتيب (فرز)', phonetic: 'Tarteeb', simpleArabicDef: 'تنظيم السجلات تصاعدياً أو تنازلياً أو أبجدياً' },
  { english: 'filter / query', arabic: 'تصفية / استعلام', phonetic: 'Tasfiyah / Isti’lam', simpleArabicDef: 'البحث لإظهار السجلات التي تطابق شروطاً محددة فقط' },
  { english: 'and criteria', arabic: 'شرط (و — AND)', phonetic: 'Shart AND', simpleArabicDef: 'يجب أن يتحقق الشرطان معاً ليظهر السجل في النتائج' },
  { english: 'or criteria', arabic: 'شرط (أو — OR)', phonetic: 'Shart OR', simpleArabicDef: 'يكفي تحقق أحد الشرطين ليظهر السجل في النتائج' },
  { english: 'chart / graph', arabic: 'مخطط بياني', phonetic: 'Mukhattat Bayani', simpleArabicDef: 'عرض مرئي للبيانات يسهل المقارنة واكتشاف الأنماط' },
  { english: 'spreadsheet', arabic: 'جدول بيانات', phonetic: 'Jadwal Bayanat', simpleArabicDef: 'برنامج يحسب الأرقام بالخلايا والصيغ' },
  { english: 'formula', arabic: 'صيغة حسابية', phonetic: 'Sighah Hisabiyah', simpleArabicDef: 'معادلة تبدأ بـ = للحساب التلقائي مثل =B2*C2' },
  { english: 'function (=sum)', arabic: 'دالة حسابية (=SUM)', phonetic: 'Dallah Hisabiyah', simpleArabicDef: 'صيغة جاهزة في الجداول مثل SUM للجمع و AVERAGE للمتوسط' },
  { english: 'cell', arabic: 'خلية', phonetic: 'Khaliyah', simpleArabicDef: 'مربع واحد في الجدول له عنوان مثل B2' },
  { english: 'cell reference', arabic: 'مرجع الخلية', phonetic: 'Marji’ Al-Khaliyah', simpleArabicDef: 'عنوان الخلية الفريد من حرف العمود ورقم الصف مثل B4 أو C10' },
  { english: 'range', arabic: 'نطاق الخلايا', phonetic: 'Nitaq Al-Khalaya', simpleArabicDef: 'مجموعة خلايا متجاورة تُكتب مثل B2:B8 داخل الدالة' },
  { english: 'formatting', arabic: 'التنسيق', phonetic: 'Al-Tanseeq', simpleArabicDef: 'تنظيم العملة والحدود والألوان لجعل الجدول سهل القراءة' },
  { english: 'fill handle', arabic: 'مقبض التعبئة', phonetic: 'Miqbad Al-Ta’bi’ah', simpleArabicDef: 'المربع الصغير أسفل الخلية لنسخ الصيغة بسرعة لبقية الصفوف' },
  { english: 'dynamic recalculation', arabic: 'إعادة الحساب التلقائي', phonetic: 'I’adat Al-Hisab Al-Tilqa’i', simpleArabicDef: 'تحديث المجموع فوراً عند تغيير أي رقم في الخلايا المرتبطة' },
];

function normaliseTerm(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ');
}

function stripParenthetical(raw: string): string {
  return normaliseTerm(raw.replace(/\([^)]*\)/g, ' '));
}

function containsWholePhrase(haystack: string, phrase: string): boolean {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(haystack);
}

export function lookupArabicComputingTerm(term: string): ArabicGlossaryEntry | null {
  const clean = normaliseTerm(term);
  if (!clean) return null;

  // 1. Exact normalised match
  const exact = ARABIC_COMPUTING_GLOSSARY.find((e) => normaliseTerm(e.english) === clean);
  if (exact) return exact;

  // 2. Exact match after stripping parenthetical clarifiers (e.g. "DNS (Domain Name System)" -> "dns")
  const cleanBase = stripParenthetical(clean);
  if (cleanBase) {
    const baseMatch = ARABIC_COMPUTING_GLOSSARY.find(
      (e) => stripParenthetical(e.english) === cleanBase
    );
    if (baseMatch) return baseMatch;
  }

  // 3. Whole-phrase boundary match ONLY where glossary key appears inside the query
  // (never lets a short query like "data" falsely match "data logger", or "wireframe" match "frame").
  const phraseMatches = ARABIC_COMPUTING_GLOSSARY.filter((e) => {
    const key = normaliseTerm(e.english);
    return key.length >= 3 && containsWholePhrase(clean, key);
  }).sort((a, b) => b.english.length - a.english.length);

  return phraseMatches[0] ?? null;
}
