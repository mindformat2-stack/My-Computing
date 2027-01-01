import {
  Check,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Student } from '../../types/afl';
import { getPupilFirstName } from '../../utils/aflHelpers';
import cardBgSafetyEmerald from '../../assets/images/card_bg_safety_emerald_1798841297211.jpg';
import { FourStrandBar } from '../shared/SchoolBrandMark';
import { SpeechButton } from '../shared/SpeechButton';

interface SafetyRuleItem {
  id: string;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
}

const SAFETY_CHECK_RULES: readonly SafetyRuleItem[] = [
  {
    id: 'credentials',
    titleEn: 'Private Login Credentials',
    titleAr: 'بيانات الدخول الخاصة',
    descEn:
      'Keep my pupil login code and passwords private, and never sign in using another student’s account.',
    descAr:
      'أحافظ على سرية رمز الدخول وكلمات المرور الخاصة بي، ولا أسجل الدخول بحساب طالب آخر أبداً.',
  },
  {
    id: 'personal-info',
    titleEn: 'Protect Personal Information',
    titleAr: 'حماية المعلومات الشخصية',
    descEn:
      'Never share personal information such as my full name, home address, phone number, or photos online.',
    descAr:
      'لا أشارك معلوماتي الشخصية مثل الاسم الكامل أو عنوان المنزل أو رقم الهاتف أو الصور عبر الإنترنت.',
  },
  {
    id: 'respectful-use',
    titleEn: 'Acceptable Use & Digital Respect',
    titleAr: 'الاستخدام الآمن والاحترام الرقمي',
    descEn:
      'Use only classroom software and websites approved by my teacher, and communicate respectfully.',
    descAr:
      'أستخدم فقط البرامج والمواقع المعتمدة من معلمي، وأتواصل باحترام مع زملائي.',
  },
  {
    id: 'trusted-adult',
    titleEn: 'Report Concerns & Sign Out Safely',
    titleAr: 'الإبلاغ عن المخاوف وتسجيل الخروج بأمان',
    descEn:
      'Report any worrying or unacceptable content to a trusted adult, and sign out of shared devices when finished.',
    descAr:
      'أبلغ شخصاً بالغاً موثوقاً فوراً عن أي محتوى مقلق، وأسجل الخروج من الأجهزة المشتركة عند الانتهاء.',
  },
];

interface SafetyQuestion {
  id: string;
  promptEn: string;
  promptAr: string;
  options: Array<{ en: string; ar: string }>;
  correctIndex: number;
  feedbackEn: string;
  feedbackAr: string;
}

const SAFETY_CHECK_QUESTIONS: readonly SafetyQuestion[] = [
  {
    id: 'sc-shared-pc',
    promptEn:
      'Before leaving a shared Computing lab computer at the end of a lesson, what should you always do?',
    promptAr:
      'قبل مغادرة جهاز الحاسوب المشترك في نهاية الحصة، ماذا يجب أن تفعل دائماً؟',
    options: [
      {
        en: 'Save my work and sign out of my account safely.',
        ar: 'أحفظ عملي وأسجل الخروج من حسابي بأمان.',
      },
      {
        en: 'Leave my account open for the next class.',
        ar: 'أترك حسابي مفتوحاً للصف التالي.',
      },
      {
        en: 'Tell a classmate my secret login code.',
        ar: 'أخبر زميلي برمز الدخول السري الخاص بي.',
      },
    ],
    correctIndex: 0,
    feedbackEn:
      'Well done! Signing out protects your account and personal files on shared school devices.',
    feedbackAr:
      'أحسنت! تسجيل الخروج يحمي حسابك وملفاتك الشخصية على الأجهزة المدرسية المشتركة.',
  },
  {
    id: 'sc-trusted-adult',
    promptEn:
      'If a pop-up or online message makes you feel worried or uncomfortable, what is the safest step?',
    promptAr:
      'إذا جعلك إعلان منبثق أو رسالة عبر الإنترنت تشعر بالقلق، ما هي الخطوة الأكثر أماناً؟',
    options: [
      {
        en: 'Reply with your full name and class details.',
        ar: 'الرد بكتابة اسمك الكامل وبيانات صفك.',
      },
      {
        en: 'Tell a trusted adult (teacher or parent) straight away.',
        ar: 'إخبار شخص بالغ موثوق (المعلم أو ولي الأمر) فوراً.',
      },
      {
        en: 'Click every link to find out who sent it.',
        ar: 'النقر على كل الروابط لمعرفة المرسل.',
      },
    ],
    correctIndex: 1,
    feedbackEn:
      'Correct! Under Online Safety in Computing, always pause and tell a trusted adult immediately.',
    feedbackAr:
      'صحيح! في الأمان الرقمي، توقف دائماً وأخبر شخصاً بالغاً موثوقاً على الفور.',
  },
  {
    id: 'sc-personal-data',
    promptEn:
      'Which detail counts as personal information that should stay private when using digital tools?',
    promptAr:
      'أي من التفاصيل التالية يُعد معلومات شخصية يجب الحفاظ على سريتها عند استخدام الأدوات الرقمية؟',
    options: [
      {
        en: 'Your password, home address, and school login code.',
        ar: 'كلمة المرور وعنوان المنزل ورمز الدخول المدرسي.',
      },
      {
        en: 'The name of a Scratch coding block such as "move 10 steps".',
        ar: 'اسم لبنة برمجية في سكراتش مثل «تحرك 10 خطوات».',
      },
      {
        en: 'The colour of a sprite on the stage.',
        ar: 'لون الكائن البرمجي على المنصة.',
      },
    ],
    correctIndex: 0,
    feedbackEn:
      'Spot on! Passwords, home addresses, and login codes are private personal data.',
    feedbackAr:
      'ممتاز! كلمات المرور وعناوين المنازل ورموز الدخول بيانات شخصية خاصة.',
  },
  {
    id: 'sc-acceptable-use',
    promptEn:
      'Which choice follows Acceptable Use and Digital Respect during Computing lessons?',
    promptAr:
      'أي اختيار يتبع الاستخدام الآمن والاحترام الرقمي أثناء حصص الحوسبة؟',
    options: [
      {
        en: 'Sharing another student’s photo without permission.',
        ar: 'مشاركة صورة طالب آخر دون إذن.',
      },
      {
        en: 'Respecting others, crediting sources, and opening only approved tools.',
        ar: 'احترام الآخرين وذكر المصادر وفتح الأدوات المعتمدة فقط.',
      },
      {
        en: 'Changing settings on someone else’s keyboard or project.',
        ar: 'تغيير إعدادات مشروع أو جهاز زميلك دون إذنه.',
      },
    ],
    correctIndex: 1,
    feedbackEn:
      'Excellent! Digital literacy means staying respectful, legal, and safe online.',
    feedbackAr:
      'ممتاز! الثقافة الرقمية تعني التصرف باحترام وأمان ومسؤولية عبر الإنترنت.',
  },
];

interface StudentSafetyCheckGateProps {
  student: Student;
  showArabicGlossary?: boolean;
  onComplete: () => void;
  onSignOut: () => void;
}

export function StudentSafetyCheckGate({
  student,
  showArabicGlossary = false,
  onComplete,
  onSignOut,
}: StudentSafetyCheckGateProps) {
  const firstName = getPupilFirstName(student);
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [selectedAnswerIdx, setSelectedAnswerIdx] = useState<number | null>(null);

  const activeQuestion = useMemo(() => {
    const hash = student.code
      .split('')
      .reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
    return SAFETY_CHECK_QUESTIONS[hash % SAFETY_CHECK_QUESTIONS.length];
  }, [student.code]);

  const allRulesChecked = SAFETY_CHECK_RULES.every((r) => Boolean(checkedIds[r.id]));
  const answerCorrect = selectedAnswerIdx === activeQuestion.correctIndex;
  const canContinue = allRulesChecked && answerCorrect;

  const speechSummary = [
    `Safety Check for ${firstName}.`,
    'Tick all four Computing Online Safety rules.',
    ...SAFETY_CHECK_RULES.map((r, i) => `Rule ${i + 1}: ${r.titleEn}. ${r.descEn}`),
    `Safety Question: ${activeQuestion.promptEn}`,
  ].join(' ');

  const toggleRule = (id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <section
      aria-labelledby="safety-check-heading"
      dir={showArabicGlossary ? 'rtl' : 'ltr'}
      className="mx-auto my-4 sm:my-6 w-full max-w-6xl xl:max-w-[1360px]"
    >
      <div className="surface-elevated overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
        <FourStrandBar className="w-full" heightClass="h-2.5" />

        {/* Topic-Themed House-Style Header Banner */}
        <div className="relative overflow-hidden border-b border-emerald-200/80 dark:border-emerald-800/60 bg-gradient-to-r from-[#ECFBF6] via-[#ECFBF6] to-emerald-100/80 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/60">
          <img
            src={cardBgSafetyEmerald}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-95 dark:opacity-25 rtl:-scale-x-100"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#ECFBF6]/92 via-[#ECFBF6]/72 to-transparent dark:from-slate-900/95 dark:via-slate-900/82 dark:to-slate-900/45 rtl:bg-gradient-to-l"
          />
          <div className="relative z-10 flex flex-wrap items-start justify-between gap-4 p-5 sm:p-8">
            <div className="flex items-start gap-3.5 min-w-0 max-w-3xl">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-strand-programming text-white shadow-sm ring-2 ring-white/80 dark:ring-slate-800">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="font-mono text-xs font-extrabold text-strand-programming-deep dark:text-emerald-300">
                  {showArabicGlossary
                    ? 'فحص الأمان الرقمي · الخطوة الأولى قبل البدء'
                    : 'Computing Online Safety Check · First Step'}
                </p>
                <h1
                  id="safety-check-heading"
                  className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white"
                >
                  {showArabicGlossary ? (
                    <>
                      مرحباً <bdi dir="ltr">{firstName}</bdi> — أكمل فحص الأمان أولاً
                    </>
                  ) : (
                    <>Safety Check, {firstName}</>
                  )}
                </h1>
                <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
                  {showArabicGlossary
                    ? 'اقرأ القواعد الأربع وأجب عن سؤال الأمان الرقمي لفتح حصتك في الحوسبة.'
                    : 'Confirm these four KS2 Computing Online Safety habits (Education for a Connected World) and answer the check below before opening your lessons.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 rounded-full bg-white/95 dark:bg-slate-900/95 p-0.5 shadow-sm">
              <SpeechButton
                text={speechSummary}
                label="Read Safety Check aloud"
              />
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-8 space-y-6">

          {/* 4 Online Safety Commitments */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                {showArabicGlossary
                  ? '١. قواعد الأمان الرقمي الأساسية (٤/٤)'
                  : '1. Online Safety & Acceptable Use Habits (4 checks)'}
              </h2>
              <span className="font-mono text-xs font-extrabold text-strand-systems-deep dark:text-blue-300">
                {SAFETY_CHECK_RULES.filter((r) => checkedIds[r.id]).length}/{SAFETY_CHECK_RULES.length}{' '}
                {showArabicGlossary ? 'مؤكد' : 'checked'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SAFETY_CHECK_RULES.map((rule, idx) => {
                const checked = Boolean(checkedIds[rule.id]);
                return (
                  <label
                    key={rule.id}
                    className={`flex min-h-[48px] cursor-pointer items-start gap-3 rounded-2xl border-2 p-3.5 transition-colors ${
                      checked
                        ? 'border-strand-programming bg-emerald-50 dark:border-emerald-500 dark:bg-emerald-950/60'
                        : 'border-slate-200 bg-slate-50/75 hover:border-strand-systems dark:border-slate-700 dark:bg-slate-800/80 dark:hover:border-blue-400'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRule(rule.id)}
                      className="mt-1 h-5 w-5 shrink-0 rounded accent-strand-programming"
                      aria-label={rule.titleEn}
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900 dark:text-white">
                        <span className="font-mono text-xs text-strand-systems-deep dark:text-blue-300">
                          {idx + 1}.
                        </span>
                        <span>{showArabicGlossary ? rule.titleAr : rule.titleEn}</span>
                      </div>
                      <p className="text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                        {showArabicGlossary ? rule.descAr : rule.descEn}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* 1 Quick National Curriculum Online Safety Verification */}
          <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 p-4 sm:p-5">
            <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              {showArabicGlossary
                ? '٢. سؤال التحقق السريع من الأمان الرقمي'
                : '2. Quick Online Safety Check'}
            </h2>
            <p className="text-sm sm:text-base font-bold leading-relaxed text-slate-800 dark:text-slate-100">
              {showArabicGlossary ? activeQuestion.promptAr : activeQuestion.promptEn}
            </p>

            <div className="space-y-2">
              {activeQuestion.options.map((opt, idx) => {
                const selected = selectedAnswerIdx === idx;
                const isRight = idx === activeQuestion.correctIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedAnswerIdx(idx)}
                    aria-pressed={selected}
                    className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border-2 px-4 py-2.5 text-start text-sm font-bold transition-all ${
                      selected && isRight
                        ? 'border-emerald-600 bg-emerald-100 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/90 dark:text-emerald-100'
                        : selected && !isRight
                          ? 'border-red-500 bg-strand-media-tint text-strand-media-deep dark:border-red-400 dark:bg-red-950/90 dark:text-red-100'
                          : 'border-slate-300 bg-white text-slate-900 hover:border-strand-systems dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-blue-400'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-extrabold">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      <span>{showArabicGlossary ? opt.ar : opt.en}</span>
                    </span>
                    {selected && isRight && (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-300" />
                    )}
                  </button>
                );
              })}
            </div>

            {selectedAnswerIdx !== null && (
              <div
                role="status"
                aria-live="polite"
                className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-bold ${
                  answerCorrect
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/75 dark:text-emerald-100'
                    : 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950/75 dark:text-amber-100'
                }`}
              >
                {answerCorrect
                  ? showArabicGlossary
                    ? activeQuestion.feedbackAr
                    : activeQuestion.feedbackEn
                  : showArabicGlossary
                    ? 'فكر في القواعد الأربع أعلاه واختر الخيار الذي يحمي بياناتك وحسابك.'
                    : 'Not quite — think about keeping personal information private and asking a trusted adult, then try another option.'}
              </div>
            )}
          </div>

          {/* Primary Action Footer */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-slate-200 dark:border-slate-800 pt-4">
            <button
              type="button"
              onClick={onSignOut}
              className="tactile-btn-secondary min-h-[48px] w-full sm:w-auto px-5 text-sm"
            >
              <Lock className="h-4 w-4 shrink-0" />
              <span>{showArabicGlossary ? 'تسجيل الخروج' : 'Sign Out'}</span>
            </button>

            <button
              type="button"
              disabled={!canContinue}
              onClick={onComplete}
              className={`min-h-[48px] w-full sm:w-auto px-6 text-sm ${
                canContinue
                  ? 'tactile-btn-emerald'
                  : 'inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-slate-300 bg-slate-200 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 font-extrabold cursor-not-allowed'
              }`}
            >
              {canContinue ? (
                <Check className="h-4 w-4 shrink-0" />
              ) : (
                <Sparkles className="h-4 w-4 shrink-0" />
              )}
              <span>
                {showArabicGlossary
                  ? 'إكمال فحص الأمان ودخول الحصة'
                  : 'Complete Safety Check & Continue'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
