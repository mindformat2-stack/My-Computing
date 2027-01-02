import {
  Award,
  BookOpen,
  CheckCircle2,
  Contrast,
  Globe,
  HeartHandshake,
  Home,
  LogOut,
  Megaphone,
  MessageCircleHeart,
  Pin,
  Printer,
  ShieldCheck,
  Sparkles,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { apiClient } from '../../services/apiClient';
import { dataService, useAfLDatabase } from '../../services/dataService';
import { playAiStudioVoice, stopAiStudioAudio } from '../../services/geminiClient';
import type { Student } from '../../types/afl';
import { setGlobalAmbientUnit } from '../../utils/ambientUnitContext';
import {
  buildParentCertificateHtml,
  getParentSafeAdjustments,
} from '../../utils/ks2ExcellenceEngine';
import {
  createGuardianPdpplConsentRecord,
  formatPdpplConsentStatusLabel,
  hasValidGuardianPdpplConsent,
  readGuardianPdpplConsentFromStorage,
  saveGuardianPdpplConsentToStorage,
  type GuardianPdpplConsentRecord,
} from '../../utils/pdpplConsent';
import { printHtmlDocument } from '../../utils/printHelper';
import { getQatarClockParts } from '../../utils/schoolTimetableEngine';
import {
  getAchievementMeta,
  getEffortMeta,
  resolvePupilTermAchievement,
  resolvePupilTermEffort,
} from '../../utils/schoolGradingSystem';
import { buildParentFamilyCode } from '../../utils/schoolIntelligenceEngine';
import { getBilingualFamilyMission } from '../../utils/unitFamilyMissions';
import { AudioControlPill } from '../shared/AudioControlPill';
import { ColorModeToggle } from '../shared/ColorModeToggle';
import { PrivacyNoticeModal } from '../shared/PrivacyNoticeModal';
import { EducatorAttribution, SCHOOL_INFO, SchoolBrandMark } from '../shared/SchoolBrandMark';
import {
  AchievementGradeBadge,
  EffortGradeBadge,
  SchoolGradingKeyTable,
} from '../shared/SchoolGradingKeyTable';
import { SpeechButton } from '../shared/SpeechButton';
import { magicSoundFx } from '../../utils/magicSoundFx';

interface ParentPortalViewProps {
  student: Student;
  onExit: () => void;
}

const COPY = {
  en: {
    dir: 'ltr' as const,
    badge: 'Read-Only Family Progress Portal',
    signOut: 'Exit Family View',
    thisWeek: 'What We Are Learning in Computing',
    progressTitle: 'Computing Progress Snapshot',
    greenLabel: 'Secure Objectives',
    quizLabel: 'Check-In Average',
    portfolioLabel: 'Portfolio Pieces',
    awardsLabel: 'Earned Awards',
    portfolioHeading: 'Recent Classwork & Portfolio Highlights',
    noPortfolio: 'Practical project snapshots will appear here as soon as your child uploads work in class.',
    feedbackHeading: 'Teacher Feedback (WWW / EBI)',
    noFeedback: 'Teacher lesson feedback notes will appear here across the term.',
    homeTipsHeading: '5-Minute Home Conversation & e-Safety Tips',
    homeTips: [
      'Ask your child to explain one new Computing word they used in class today.',
      'Encourage them to describe how they spotted and fixed a mistake ("debugging").',
      'Keep shared tablets and laptops in a family room and remind them never to share personal passwords.',
    ],
    receiptHeading: 'Termly Report Read Receipt',
    receiptSub: 'Confirm that you have reviewed your child’s current Computing progress.',
    parentNamePlaceholder: 'Parent / Guardian name (optional)',
    parentNotePlaceholder: 'Optional short note for the Computing teacher…',
    confirmBtn: 'Confirm Read Receipt',
    confirmedBanner: 'Thank you — receipt recorded on',
    familyCodeLabel: 'Family Code',
    www: 'What Went Well',
    ebi: 'Next Step',
    noticesHeading: 'School & Computing Noticeboard',
    pinnedLabel: 'Pinned',
  },
  ar: {
    dir: 'rtl' as const,
    badge: 'بوابة ولي الأمر لمتابعة التقدم (للقراءة فقط)',
    signOut: 'خروج من عرض الأسرة',
    thisWeek: 'ماذا نتعلم في مادة الحوسبة هذا الأسبوع',
    progressTitle: 'ملخص التقدم في الحوسبة',
    greenLabel: 'الأهداف المتقنة',
    quizLabel: 'متوسط الاختبارات',
    portfolioLabel: 'أعمال ملف الإنجاز',
    awardsLabel: 'الأوسمة والجوائز',
    portfolioHeading: 'أبرز أعمال الحصة وملف الإنجاز',
    noPortfolio: 'ستظهر لقطات مشاريع الطالب هنا بمجرد رفع الأعمال خلال حصص المختبر.',
    feedbackHeading: 'ملاحظات المعلم (نقاط القوة والخطوة القادمة)',
    noFeedback: 'ستظهر ملاحظات المعلم الصفية هنا خلال الفصل الدراسي.',
    homeTipsHeading: 'نصائح منزلية (٥ دقائق) والسلامة الرقمية',
    homeTips: [
      'اطلب من طفلك شرح مصطلح حوسبة جديد تعلمه في الحصة اليوم.',
      'شجعه على وصف كيف اكتشف خطأً برمجياً وقام بإصلاحه (التصحيح).',
      'استخدم الأجهزة في غرفة مشتركة وذكّره دائماً بعدم مشاركة كلمات المرور الشخصية.',
    ],
    receiptHeading: 'تأكيد الاطلاع على التقرير الفصلي',
    receiptSub: 'يرجى تأكيد اطلاعكم على مستوى تقدم الطالب الحالي في مادة الحوسبة.',
    parentNamePlaceholder: 'اسم ولي الأمر (اختياري)',
    parentNotePlaceholder: 'ملاحظة قصيرة اختيارية لمعلم الحوسبة…',
    confirmBtn: 'تأكيد الاطلاع',
    confirmedBanner: 'شكراً لكم — تم تسجيل تأكيد الاطلاع بتاريخ',
    familyCodeLabel: 'رمز الأسرة',
    www: 'نقاط التميز',
    ebi: 'الخطوة القادمة',
    noticesHeading: 'لوحة إعلانات قسم الحوسبة',
    pinnedLabel: 'مثبّت',
  },
};

type ParentPortalTab = 'grades' | 'feedback' | 'key';

export function ParentPortalView({ student, onExit }: ParentPortalViewProps) {
  const db = useAfLDatabase();
  const [lang, setLang] = useState<'en' | 'ar'>('en');
  const [activeParentTab, setActiveParentTab] = useState<ParentPortalTab>('grades');
  const [parentName, setParentName] = useState('');
  const [showPrivacyNotice, setShowPrivacyNotice] = useState(false);
  const [pdpplConsent, setPdpplConsent] = useState<GuardianPdpplConsentRecord | null>(() => {
    const cloudRecord = dataService.getGuardianPdpplConsent(student.code);
    if (cloudRecord) return cloudRecord;
    return readGuardianPdpplConsentFromStorage(
      typeof window !== 'undefined' ? window.localStorage : null,
      student.code
    );
  });

  const handleAcknowledgePdpplConsent = () => {
    const record = createGuardianPdpplConsentRecord({
      studentCode: student.code,
      familyCode: buildParentFamilyCode(student.code),
      lang,
    });
    saveGuardianPdpplConsentToStorage(
      typeof window !== 'undefined' ? window.localStorage : null,
      record
    );
    dataService.saveGuardianPdpplConsent(record);
    setPdpplConsent(record);
    magicSoundFx.playSaveSuccess();
  };

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const prevDir = document.documentElement.dir;
    const prevLang = document.documentElement.lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang === 'ar' ? 'ar' : 'en';
    return () => {
      document.documentElement.dir = prevDir || 'ltr';
      document.documentElement.lang = prevLang || 'en';
    };
  }, [lang]);

  useEffect(() => {
    const hint =
      activeParentTab === 'grades'
        ? 'data'
        : activeParentTab === 'feedback'
          ? 'media'
          : 'safety';
    setGlobalAmbientUnit(hint, hint, `parent:${activeParentTab}`);
    return () => {
      setGlobalAmbientUnit(null, null, 'parent:exit');
    };
  }, [activeParentTab]);
  const [parentNote, setParentNote] = useState('');
  const [justConfirmed, setJustConfirmed] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [serverSummary, setServerSummary] = useState<{
    greens: number;
    totalTracked: number;
    greenPct: number;
    quizPct: number;
    achievementCode?: 'M' | 'WD' | 'P' | 'C' | 'D' | 'Unassessed';
    achievementLabel?: string;
    effortCode?: 1 | 2 | 3 | 4 | 5;
    teacherFeedback?: Array<{
      id: string;
      lessonId?: string;
      text: string;
      createdAt: string;
    }>;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void apiClient
      .fetchParentSummary(student.code)
      .then((res) => {
        if (cancelled || !res.ok || !res.data?.summary) return;
        setServerSummary({
          greens: res.data.summary.greens,
          totalTracked: res.data.summary.totalTracked,
          greenPct: res.data.summary.greenPct,
          quizPct: res.data.summary.quizPct,
          achievementCode: res.data.summary.achievementCode,
          achievementLabel: res.data.summary.achievementLabel,
          effortCode: res.data.summary.effortCode,
          teacherFeedback: res.data.summary.teacherFeedback ?? [],
        });
      })
      .catch(() => {
        // Non-fatal: continue with local cache in offline/demo mode
      });
    return () => {
      cancelled = true;
    };
  }, [student.code]);

  useEffect(() => {
    const unregisterStopper = magicSoundFx.registerNarrationStopper(() => {
      stopAiStudioAudio();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setIsSpeaking(false);
    });
    return () => {
      unregisterStopper();
      stopAiStudioAudio();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const t = COPY[lang];
  const activeTerm = db.settings.schedule.activeTerm;
  const familyCode = buildParentFamilyCode(student.code);

  const classState = useMemo(
    () => db.classStates.find((c) => c.className === student.className),
    [db.classStates, student.className]
  );
  const activeUnit = useMemo(
    () => db.units.find((u) => u.id === classState?.activeUnitId),
    [db.units, classState]
  );
  const activeLesson = useMemo(
    () => db.lessons.find((l) => l.id === classState?.activeLessonId),
    [db.lessons, classState]
  );
  void db.settings.schedule.uiLayoutSettings;
  const isModern = dataService.getEffectiveDesignTheme('parent') === 'modern';
  const cardCls = isModern ? 'modern-bento-tile' : 'studio-card';
  const familyMission = useMemo(
    () => getBilingualFamilyMission(activeUnit ?? null, activeLesson ?? null),
    [activeUnit, activeLesson]
  );

  const stats = useMemo(() => {
    const assessments = db.assessments.filter(
      (a) => a.studentCode === student.code && !a.absent && a.currentRating
    );
    const localGreens = assessments.filter((a) => a.currentRating === 'green').length;
    const localGreenPct =
      assessments.length > 0 ? Math.round((localGreens / assessments.length) * 100) : 0;
    const useServerGreens = assessments.length === 0 && Boolean(serverSummary && serverSummary.totalTracked > 0);
    const greens = useServerGreens ? serverSummary!.greens : localGreens;
    const greenPct = useServerGreens ? serverSummary!.greenPct : localGreenPct;

    const scores = db.gameScores.filter((g) => g.studentCode === student.code);
    const localQuizPct =
      scores.length > 0
        ? Math.round(scores.reduce((acc, g) => acc + g.bestScorePct, 0) / scores.length)
        : 0;
    const quizPct =
      scores.length === 0 && serverSummary && serverSummary.quizPct > 0
        ? serverSummary.quizPct
        : localQuizPct;

    const submissions = (db.settings.schedule.pupilSubmissions ?? [])
      .filter((s) => s.studentCode === student.code)
      .slice(0, 6);

    const awards = (db.settings.schedule.teacherAwards ?? []).filter(
      (a) => a.studentCode === student.code
    );

    const localFeedback = (db.settings.schedule.lessonFeedback ?? [])
      .filter((f) => f.studentCode === student.code)
      .slice(0, 4);
    const serverTeacherNotes =
      localFeedback.length === 0 && serverSummary?.teacherFeedback?.length
        ? serverSummary.teacherFeedback.map((note) => {
            const matchedLesson = note.lessonId
              ? db.lessons.find((l) => l.id === note.lessonId)
              : undefined;
            return {
              id: note.id,
              lessonTitle: matchedLesson
                ? `Lesson ${matchedLesson.lessonNumber}: ${matchedLesson.title}`
                : lang === 'ar'
                  ? 'ملاحظة المعلم المباشرة'
                  : 'Teacher Note',
              www: note.text,
              ebi: '',
              createdAt: note.createdAt,
            };
          })
        : [];
    const feedback = localFeedback.length > 0 ? localFeedback : serverTeacherNotes;

    const existingReceipt = (db.settings.schedule.parentReceipts ?? []).find(
      (r) => r.studentCode === student.code && r.term === activeTerm
    );

    const termMark = db.settings.schedule.termMarkOverrides?.[`${student.code}::${activeTerm}`];
    const localAchievement = resolvePupilTermAchievement({
      db,
      studentCode: student.code,
      term: activeTerm,
    });
    const achievement =
      localAchievement.code === 'Unassessed' &&
      serverSummary?.achievementCode &&
      serverSummary.achievementCode !== 'Unassessed'
        ? {
            ...localAchievement,
            code: serverSummary.achievementCode,
            officialDescriptor:
              serverSummary.achievementLabel ||
              getAchievementMeta(serverSummary.achievementCode).officialDescriptor,
          }
        : localAchievement;
    const localEffort = resolvePupilTermEffort({
      db,
      studentCode: student.code,
      term: activeTerm,
    });
    const effort =
      localAchievement.code === 'Unassessed' && serverSummary?.effortCode
        ? {
            ...localEffort,
            code: serverSummary.effortCode,
            label: getEffortMeta(serverSummary.effortCode).label,
          }
        : localEffort;

    const notices = (db.settings.schedule.parentNotices ?? [])
      .filter(
        (n) =>
          n.audience === 'ALL' ||
          n.audience === student.yearGroup ||
          n.audience === student.className
      )
      .sort(
        (a, b) =>
          Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
          b.publishedAt.localeCompare(a.publishedAt)
      )
      .slice(0, 6);

    const sendPassport = db.settings.schedule.sendPassports?.[student.code];
    const safeAdjustments = getParentSafeAdjustments(sendPassport?.strategies);
    const typingBestWpm = db.settings.schedule.typingProgress?.[student.code]?.bestWpm ?? 0;
    const bebrasSolved =
      db.settings.schedule.bebrasProgress?.[student.code]?.solvedPuzzleIds?.length ?? 0;
    const esafetyLicensed = (db.settings.schedule.esafetyPledges ?? []).some(
      (p) => p.studentCode === student.code
    );

    return {
      greens,
      greenPct,
      quizPct,
      submissions,
      awards,
      feedback,
      existingReceipt,
      termMark: typeof termMark === 'number' ? termMark : null,
      achievement,
      effort,
      notices,
      safeAdjustments,
      typingBestWpm,
      bebrasSolved,
      esafetyLicensed,
    };
  }, [db, student.code, student.yearGroup, student.className, activeTerm, serverSummary, lang]);

  useEffect(() => {
    return magicSoundFx.subscribe(() => {
      if (magicSoundFx.isMuted()) {
        setIsSpeaking(false);
      }
    });
  }, []);

  const handleToggleReadAloud = () => {
    if (isSpeaking) {
      stopAiStudioAudio();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setIsSpeaking(false);
      return;
    }
    if (magicSoundFx.isMuted()) return;
    const summaryText =
      lang === 'ar'
        ? `تقرير الحوسبة للطالب ${student.displayName} في الصف ${student.className}. نسبة الأهداف المتقنة ${stats.greenPct} بالمئة، ومتوسط الاختبارات ${stats.quizPct} بالمئة.`
        : `Computing progress summary for ${student.displayName} in class ${student.className}. Secure objectives: ${stats.greenPct} percent. Check-in average: ${stats.quizPct} percent. ${
            activeUnit ? `Currently studying ${activeUnit.title}.` : ''
          }`;
    setIsSpeaking(true);
    void playAiStudioVoice({
      text: summaryText,
      voice: 'Kore',
      language: lang === 'ar' ? 'ar-SA' : 'en-GB',
      onEnd: () => setIsSpeaking(false),
    }).catch(() => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setIsSpeaking(false);
        return;
      }
      const utter = new SpeechSynthesisUtterance(summaryText);
      utter.lang = lang === 'ar' ? 'ar-SA' : 'en-GB';
      utter.volume = magicSoundFx.getVolume();
      utter.onend = () => setIsSpeaking(false);
      utter.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    });
  };

  const handlePrintCertificate = () => {
    printHtmlDocument({
      title: `KS2 Computing Skill Passport — ${student.displayName}`,
      subtitle: `${SCHOOL_INFO.schoolName} · Family Keepsake Certificate · ${activeTerm}`,
      documentType: 'Family Achievement Certificate',
      bodyHtml: buildParentCertificateHtml({
        studentName: student.displayName,
        className: student.className,
        yearGroup: student.yearGroup,
        masteryPct: stats.greenPct,
        greenCount: stats.greens,
        typingBestWpm: stats.typingBestWpm,
        bebrasSolved: stats.bebrasSolved,
        esafetyLicensed: stats.esafetyLicensed,
      }),
      landscape: true,
    });
  };

  const handleConfirmReceipt = () => {
    dataService.recordParentReadReceipt({
      studentCode: student.code,
      term: activeTerm,
      parentName,
      parentNote,
      language: lang,
    });
    setJustConfirmed(true);
    setParentNote('');
  };

  const handleGoHome = () => {
    if (typeof window !== 'undefined') {
      if (window.location.hash && window.location.hash !== '#/') {
        window.history.replaceState(null, '', '#/');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div
      dir={t.dir}
      lang={lang}
      data-high-contrast={highContrast ? 'true' : undefined}
      className={`min-h-screen flex flex-col ${lang === 'ar' ? 'font-arabic' : ''} ${
        highContrast ? 'bg-white text-black' : 'atelier-canvas text-ink-primary'
      } ${largeText ? 'parent-large-text' : ''}`}
    >
      <a href="#parent-main-content" className="skip-to-content">
        {lang === 'ar' ? 'انتقل إلى ملخص التقدم' : 'Skip to progress summary'}
      </a>

      <header className="studio-header min-h-14">
        <div className="mx-auto flex min-h-14 w-full max-w-[1400px] items-center justify-between gap-2 sm:gap-3 px-4 py-1 sm:px-6 lg:px-8">
          <div className="min-w-0 flex-1 overflow-hidden">
            <SchoolBrandMark
              compact
              showTagline={false}
              subtitle={SCHOOL_INFO.schoolName}
              emblemOnlyBelowSm
              href="#/"
              onClick={handleGoHome}
              ariaLabel={lang === 'ar' ? 'الصفحة الرئيسية لـ MyComputing' : 'MyComputing Home'}
            />
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <AudioControlPill compact lang={lang} />
            <ColorModeToggle compact lang={lang} />
            <button
              type="button"
              data-custom-sfx="true"
              onClick={() => {
                magicSoundFx.playTabSwitch();
                setLang((prev) => (prev === 'en' ? 'ar' : 'en'));
              }}
              aria-label={lang === 'en' ? 'Switch language to Arabic' : 'التبديل إلى اللغة الإنجليزية'}
              title={lang === 'en' ? 'Switch language to Arabic' : 'Switch language to English'}
              className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border border-strand-systems/30 dark:border-blue-500/40 bg-white dark:bg-slate-900 px-3 text-xs font-extrabold text-strand-systems dark:text-blue-300 hover:bg-strand-systems-tint dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Globe className="h-4 w-4 shrink-0" />
              <span>{lang === 'en' ? 'EN' : 'العربية'}</span>
            </button>
            <button
              type="button"
              onClick={onExit}
              aria-label={t.signOut}
              title={t.signOut}
              className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-extrabold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-4 w-4 shrink-0 rtl-mirror" />
              <span className="hidden sm:inline">{t.signOut}</span>
            </button>
          </div>
        </div>
      </header>

      <main
        id="parent-main-content"
        className="mx-auto w-full max-w-[1400px] flex-1 px-4 sm:px-6 lg:px-8 py-3 sm:py-4 space-y-3 sm:space-y-4"
      >
        {/* Compact Child Hero Banner + Accessibility/Print Strip */}
        <section className={`${cardCls} liquid-glass-card overflow-hidden`}>
          <div className="hero-mission-banner relative px-4 py-3.5 sm:px-5 sm:py-4 text-white">
            {/* Faint Geometric Computing Circuit Watermark */}
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07]"
              viewBox="0 0 800 220"
              fill="none"
              preserveAspectRatio="xMidYMid slice"
            >
              <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M40 45 H170 L205 80 H330" />
                <path d="M760 40 H620 L585 75 H450" />
                <path d="M60 175 H220 L255 140 H390" />
                <path d="M740 180 H560 L525 145 H420" />
                <circle cx="170" cy="45" r="5" />
                <circle cx="330" cy="80" r="6" />
                <circle cx="620" cy="40" r="5" />
                <circle cx="450" cy="75" r="6" />
                <circle cx="220" cy="175" r="5" />
                <circle cx="560" cy="180" r="5" />
              </g>
            </svg>
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                  <Home className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.badge}</span>
                </p>
                <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                  {student.displayName}
                </h1>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-medium text-blue-100">
                  <span>
                    <bdi dir="ltr">{student.yearGroup}</bdi> · <bdi dir="ltr">{student.className}</bdi> ·{' '}
                    <bdi dir="ltr">{activeTerm}</bdi>
                  </span>
                  <span aria-hidden="true" className="text-blue-200/70">·</span>
                  <span className="text-xs sm:text-sm text-white">
                    {t.familyCodeLabel}:{' '}
                    <bdi dir="ltr" className="font-mono font-bold text-amber-300">{familyCode}</bdi>
                  </span>
                </p>
              </div>
              <div className="hidden sm:block rounded-xl bg-white/95 dark:bg-slate-900/95 px-3 py-1.5 text-ink-primary">
                <EducatorAttribution compact />
              </div>
            </div>
          </div>
          {/* Parent Accessibility & Printable Certificate Strip */}
          <div className="border-t border-slate-200/70 dark:border-slate-700/70 bg-white/90 dark:bg-slate-900/90 px-3 sm:px-4 py-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={handleToggleReadAloud}
              className={`inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border px-3 sm:px-3.5 text-xs sm:text-sm font-bold transition-colors ${
                isSpeaking
                  ? 'border-strand-systems-deep bg-strand-systems-deep text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              {isSpeaking ? <VolumeX className="h-4 w-4 shrink-0" /> : <Volume2 className="h-4 w-4 shrink-0" />}
              <span className="truncate">
                {isSpeaking
                  ? lang === 'ar'
                    ? 'إيقاف القراءة'
                    : 'Stop Audio'
                  : lang === 'ar'
                  ? 'استمع للملخص'
                  : 'Read Aloud'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setLargeText((v) => !v)}
              aria-pressed={largeText}
              className={`inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border px-3 sm:px-3.5 text-xs sm:text-sm font-bold transition-colors ${
                largeText
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <Type className="h-4 w-4 shrink-0" />
              <span className="truncate">{lang === 'ar' ? 'تكبير الخط' : 'Larger Text'}</span>
            </button>
            <button
              type="button"
              onClick={() => setHighContrast((v) => !v)}
              aria-pressed={highContrast}
              className={`inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border px-3 sm:px-3.5 text-xs sm:text-sm font-bold transition-colors ${
                highContrast
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <Contrast className="h-4 w-4 shrink-0" />
              <span className="truncate">{lang === 'ar' ? 'تباين عالي' : 'High Contrast'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrintCertificate}
              className="tactile-btn-primary min-h-[48px] w-full sm:w-auto justify-center px-3.5 sm:px-5 text-xs sm:text-sm font-extrabold sm:ms-auto"
            >
              <Printer className="h-4 w-4 shrink-0" />
              <span className="sm:hidden truncate">
                {lang === 'ar' ? 'طباعة الشهادة' : 'Print Passport'}
              </span>
              <span className="hidden sm:inline">
                {lang === 'ar' ? 'طباعة شهادة المهارات' : 'Print Certificate & Skill Passport'}
              </span>
            </button>
          </div>
        </section>

        {/* Compact This Week in Computing — Bilingual Parent Weekly Digest */}
        <section
          aria-label={lang === 'ar' ? 'ملخص الأسبوع في الحوسبة' : 'This Week in Computing Digest'}
          className="liquid-glass-card surface-elevated overflow-hidden rounded-2xl p-3.5 sm:p-4 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/75 dark:border-slate-800">
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs font-extrabold text-strand-systems-deep dark:text-blue-300">
                {lang === 'ar' ? 'ملخص الأسبوع في الحوسبة' : 'This Week in Computing · Family Digest'}
              </p>
              <h2 className="font-display text-base sm:text-lg font-extrabold tracking-tight text-ink-primary leading-snug">
                {activeLesson
                  ? lang === 'ar'
                    ? `الدرس الحالي: ${activeLesson.title}`
                    : `Current Lesson: Lesson ${activeLesson.lessonNumber} — ${activeLesson.title}`
                  : activeUnit
                    ? activeUnit.title
                    : t.thisWeek}
              </h2>
            </div>
            <SpeechButton
              text={
                lang === 'ar'
                  ? `ملخص الأسبوع: يدرس ${student.displayName} ${activeLesson?.title ?? activeUnit?.title ?? 'الحوسبة'}. سؤال للنقاش في المنزل: ${familyMission.promptAr || t.homeTips[0]}`
                  : `This week in Computing, ${student.displayName} is exploring ${activeLesson?.title ?? activeUnit?.title ?? 'Computing'}. Home conversation starter: ${familyMission.promptEn || t.homeTips[0]}`
              }
              label={lang === 'ar' ? 'استمع لملخص الأسبوع' : 'Listen to weekly digest'}
              lang={lang === 'ar' ? 'ar-SA' : 'en-GB'}
            />
          </div>

          <div className="reading-plate rounded-xl p-3 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-0 sm:divide-x sm:divide-slate-200/80 dark:sm:divide-slate-800 rtl:sm:divide-x-reverse text-base leading-relaxed">
            <div className="sm:pe-4 space-y-0.5">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {lang === 'ar' ? 'مسار التقدم الحالي' : 'Term Trajectory'}
              </div>
              <div className="font-mono text-xl font-extrabold text-strand-systems-deep dark:text-blue-300 tabular-nums">
                <bdi dir="ltr">{stats.quizPct > 0 ? `${stats.quizPct}%` : `${stats.greenPct}%`}</bdi>{' '}
                <span className="font-sans text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {stats.quizPct > 0
                    ? lang === 'ar'
                      ? 'متوسط الاختبارات'
                      : 'quiz avg'
                    : lang === 'ar'
                      ? 'أهداف متقنة'
                      : 'secure RAG'}
                </span>
              </div>
            </div>
            <div className="pt-2.5 border-t border-slate-200/75 dark:border-slate-800 sm:pt-0 sm:border-t-0 sm:px-4 space-y-0.5">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {lang === 'ar' ? 'أبرز إنجاز مؤخراً' : 'Recent Highlight'}
              </div>
              <div className="text-base font-semibold text-ink-primary leading-relaxed">
                {stats.awards[0]
                  ? stats.awards[0].title
                  : stats.submissions[0]
                    ? `${stats.submissions.length} ${lang === 'ar' ? 'أعمال في ملف الإنجاز' : 'portfolio items saved'}`
                    : lang === 'ar'
                      ? `${stats.greens} هدفاً متقناً هذا الفصل`
                      : `${stats.greens} secure objectives this term`}
              </div>
            </div>
            <div className="pt-2.5 border-t border-slate-200/75 dark:border-slate-800 sm:pt-0 sm:border-t-0 sm:ps-4 space-y-0.5">
              <div className="text-xs font-bold text-strand-programming-deep dark:text-emerald-300">
                {lang === 'ar' ? 'سؤال نقاش منزلي (دقيقتان)' : '2-Minute Home Question'}
              </div>
              <div className="text-base font-medium text-ink-primary leading-relaxed">
                {lang === 'ar' ? familyMission.promptAr || t.homeTips[0] : familyMission.promptEn || t.homeTips[0]}
              </div>
            </div>
          </div>
        </section>

        {/* Symmetric 3-Tab Switcher (Grades & Effort | Teacher Feedback | Official Grading Key) — Above the Fold */}
        <nav aria-label={lang === 'ar' ? 'أقسام بوابة ولي الأمر' : 'Parent portal sections'}>
          <div
            role="tablist"
            aria-label={lang === 'ar' ? 'بطاقات التقرير' : 'Family report cards'}
            className="liquid-glass-card surface-elevated grid grid-cols-3 gap-2 rounded-2xl p-1.5"
          >
            {(
              [
                {
                  id: 'grades' as const,
                  label: lang === 'ar' ? 'التقديرات والجهد' : 'Grades & Effort',
                  shortLabel: lang === 'ar' ? 'التقديرات' : 'Grades',
                  icon: Award,
                },
                {
                  id: 'feedback' as const,
                  label: lang === 'ar' ? 'ملاحظات المعلم والأعمال' : 'Teacher Feedback',
                  shortLabel: lang === 'ar' ? 'الملاحظات' : 'Feedback',
                  icon: MessageCircleHeart,
                },
                {
                  id: 'key' as const,
                  label: lang === 'ar' ? 'دليل التقديرات الرسمي' : 'Official Grading Key',
                  shortLabel: lang === 'ar' ? 'دليل التقدير' : 'Grading Key',
                  icon: BookOpen,
                },
              ] as const
            ).map((tab, idx, arr) => {
              const Icon = tab.icon;
              const isSelected = activeParentTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`parent-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`parent-tabpanel-${tab.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  data-custom-sfx="true"
                  onClick={() => {
                    magicSoundFx.playTabSwitch();
                    setActiveParentTab(tab.id);
                  }}
                  onKeyDown={(e) => {
                    const dirStep = lang === 'ar' ? -1 : 1;
                    let nextIdx = -1;
                    if (e.key === 'ArrowRight') nextIdx = (idx + dirStep + arr.length) % arr.length;
                    else if (e.key === 'ArrowLeft') nextIdx = (idx - dirStep + arr.length) % arr.length;
                    else if (e.key === 'Home') nextIdx = 0;
                    else if (e.key === 'End') nextIdx = arr.length - 1;
                    if (nextIdx >= 0) {
                      e.preventDefault();
                      magicSoundFx.playTabSwitch();
                      setActiveParentTab(arr[nextIdx].id);
                      const buttons =
                        e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                          '[role="tab"]'
                        );
                      buttons?.[nextIdx]?.focus();
                    }
                  }}
                  className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-b-4 active:border-b-0 active:translate-y-[3px] px-2 sm:px-3 py-2 text-xs sm:text-sm font-extrabold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems/50 ${
                    isSelected
                      ? 'border-strand-systems border-b-blue-950 bg-strand-systems text-white shadow-xs'
                      : 'border-slate-200 border-b-slate-300 dark:border-slate-700 dark:border-b-slate-950 bg-slate-50 dark:bg-slate-800/90 text-ink-primary hover:border-strand-systems/40 hover:bg-blue-50/70 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="sm:hidden truncate">{tab.shortLabel}</span>
                  <span className="hidden sm:inline truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* TAB 1: GRADES & EFFORT */}
        {activeParentTab === 'grades' && (
          <motion.div
            key="parent-tabpanel-grades"
            id="parent-tabpanel-grades"
            role="tabpanel"
            aria-labelledby="parent-tab-grades"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-5"
          >
            {/* Opt-In Parent-Safe Classroom Support Summary (NEVER exposes private staff SEND notes) */}
            {stats.safeAdjustments.length > 0 && (
              <section className="liquid-glass-card studio-card surface-elevated lesson-frame-cobalt p-5 sm:p-6 space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold text-strand-systems-deep dark:text-blue-200">
                  <HeartHandshake className="h-4 w-4" />
                  <span>
                    {lang === 'ar'
                      ? 'الدعم والتسهيلات الصفية المفعّلة في مختبر الحوسبة'
                      : 'Active Classroom Learning Supports in Computing'}
                  </span>
                </div>
                <p className="text-base text-ink-secondary leading-relaxed">
                  {lang === 'ar'
                    ? 'هذه التسهيلات الإيجابية مفعّلة لمساعدة طفلكم على التألق بثقة خلال حصص الحوسبة:'
                    : 'Our Computing department provides these helpful classroom adjustments so your child can learn comfortably and confidently:'}
                </p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {stats.safeAdjustments.map((adj) => (
                    <li
                      key={adj.key}
                      className="reading-plate rounded-xl border border-slate-200/70 dark:border-white/10 px-3.5 py-2.5 text-sm font-semibold text-ink-primary flex items-start gap-2"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-strand-systems-deep dark:text-blue-400 mt-0.5" />
                      <span>{lang === 'ar' ? adj.ar : adj.en}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Key Progress KPIs */}
            <section aria-label={t.progressTitle} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="liquid-glass-card surface-elevated rounded-2xl border-strand-programming/25 p-4">
                <p className="text-xs font-bold text-ink-secondary">{t.greenLabel}</p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-strand-programming-deep dark:text-emerald-400 tabular-nums">
                  <bdi dir="ltr">{stats.greenPct}%</bdi>
                </p>
              </div>
              <div className="liquid-glass-card surface-elevated rounded-2xl border-strand-systems/25 p-4">
                <p className="text-xs font-bold text-ink-secondary">{t.quizLabel}</p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-strand-systems-deep dark:text-blue-300 tabular-nums">
                  <bdi dir="ltr">{stats.quizPct}%</bdi>
                </p>
              </div>
              <div className="liquid-glass-card surface-elevated rounded-2xl border-strand-data/30 p-4">
                <p className="text-xs font-bold text-ink-secondary">{t.portfolioLabel}</p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-strand-data-deep dark:text-amber-300 tabular-nums">
                  <bdi dir="ltr">{stats.submissions.length}</bdi>
                </p>
              </div>
              <div className="liquid-glass-card surface-elevated rounded-2xl border-strand-media/25 p-4">
                <p className="text-xs font-bold text-ink-secondary">
                  {stats.termMark !== null ? (
                    <>
                      <bdi dir="ltr">{activeTerm}</bdi> <bdi dir="ltr">(/25)</bdi>
                    </>
                  ) : (
                    t.awardsLabel
                  )}
                </p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-strand-media-deep dark:text-red-300 tabular-nums">
                  <bdi dir="ltr">{stats.termMark !== null ? `${stats.termMark}/25` : stats.awards.length}</bdi>
                </p>
              </div>
            </section>

            {/* Official School Report Card Grade & Effort Summary */}
            <section className="liquid-glass-card studio-card surface-elevated p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base sm:text-lg font-extrabold tracking-tight text-ink-primary">
                    {lang === 'ar' ? (
                      <>
                        التقدير المدرسي الرسمي والجهد (<bdi dir="ltr">{activeTerm}</bdi>)
                      </>
                    ) : (
                      <>
                        Official School Achievement &amp; Effort (<bdi dir="ltr">{activeTerm}</bdi>)
                      </>
                    )}
                  </h3>
                  <p className="text-base text-ink-secondary leading-relaxed">
                    {lang === 'ar'
                      ? 'نفس مقياس التقييم والجهد المعتمد في تقارير المدرسة الرسمية'
                      : 'Aligned with our school’s official student report card grading and effort scale.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <AchievementGradeBadge code={stats.achievement.code} lang={lang} />
                  <EffortGradeBadge code={stats.effort.code} lang={lang} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-base leading-relaxed">
                <div className="reading-plate rounded-2xl border border-slate-200/70 dark:border-white/10 p-3.5">
                  <div className="text-xs font-bold text-ink-secondary">
                    {lang === 'ar' ? 'التحصيل الأكاديمي والتطور' : 'Academic Achievement & Development'}
                  </div>
                  <div className="mt-1 font-extrabold text-ink-primary">
                    {stats.achievement.code === 'Unassessed' ? (
                      lang === 'ar' ? 'لم يُقيّم بعد' : 'Not yet assessed'
                    ) : (
                      <>
                        <bdi dir="ltr" className="font-mono">{stats.achievement.code}</bdi>
                        {' — '}
                        {lang === 'ar'
                          ? getAchievementMeta(stats.achievement.code).arLabel
                          : stats.achievement.officialDescriptor}
                      </>
                    )}
                  </div>
                </div>
                <div className="reading-plate rounded-2xl border border-slate-200/70 dark:border-white/10 p-3.5">
                  <div className="text-xs font-bold text-ink-secondary">
                    {lang === 'ar' ? 'الجهد والمثابرة' : 'Effort'}
                  </div>
                  <div className="mt-1 font-extrabold text-ink-primary">
                    <bdi dir="ltr" className="font-mono">{stats.effort.code}</bdi>
                    {' — '}
                    {lang === 'ar'
                      ? getEffortMeta(stats.effort.code).arLabel
                      : stats.effort.label}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-700">
                <span className="text-base text-ink-secondary leading-relaxed">
                  {lang === 'ar' ? (
                    <>
                      هل تريد معرفة معنى كل رمز (<bdi dir="ltr" className="font-mono font-bold">M / WD / P / C / D</bdi>)؟
                    </>
                  ) : (
                    <>
                      Want to see what each <bdi dir="ltr" className="font-mono font-bold">M / WD / P / C / D</bdi> code means?
                    </>
                  )}
                </span>
                <button
                  type="button"
                  data-custom-sfx="true"
                  onClick={() => {
                    magicSoundFx.playTabSwitch();
                    setActiveParentTab('key');
                  }}
                  className="tactile-btn-secondary min-h-[48px] px-4 text-xs sm:text-sm font-extrabold"
                >
                  {lang === 'ar' ? 'فتح دليل التقديرات الكامل' : 'View Full Official Grading Key'}
                </button>
              </div>
            </section>
          </motion.div>
        )}

        {/* TAB 2: TEACHER FEEDBACK & PORTFOLIO */}
        {activeParentTab === 'feedback' && (
          <motion.div
            key="parent-tabpanel-feedback"
            id="parent-tabpanel-feedback"
            role="tabpanel"
            aria-labelledby="parent-tab-feedback"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-5"
          >
            {/* Bilingual School & Computing Noticeboard */}
            {stats.notices.length > 0 && (
              <section className="studio-card surface-elevated p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-strand-programming-deep dark:text-emerald-300">
                  <Megaphone className="h-4 w-4" />
                  <span>{t.noticesHeading}</span>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {stats.notices.map((notice) => {
                    const heading = lang === 'ar' && notice.titleAr ? notice.titleAr : notice.titleEn;
                    const body = lang === 'ar' && notice.bodyAr ? notice.bodyAr : notice.bodyEn;
                    return (
                      <article
                        key={notice.id}
                        className="rounded-2xl border border-slate-200/70 dark:border-white/10 bg-slate-50/80 dark:bg-slate-800/55 p-4 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1 text-strand-systems dark:text-blue-400">
                            {notice.pinned && <Pin className="h-3 w-3" />}
                            {notice.pinned ? t.pinnedLabel : notice.publishedBy}
                          </span>
                          <span>
                            <bdi dir="ltr">
                              {(() => {
                                const parsed = new Date(notice.publishedAt);
                                return Number.isNaN(parsed.getTime())
                                  ? notice.publishedAt
                                  : getQatarClockParts(parsed).isoDate;
                              })()}
                            </bdi>
                          </span>
                        </div>
                        <h3 className="text-sm font-extrabold text-ink-primary">{heading}</h3>
                        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">{body}</p>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* This Week in Computing */}
            {activeUnit && (
              <section className="studio-card surface-elevated p-5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-strand-systems dark:text-blue-300">
                  <BookOpen className="h-4 w-4" />
                  <span>{t.thisWeek}</span>
                </div>
                <h2 className="font-display text-lg font-extrabold tracking-tight text-ink-primary">
                  {activeUnit.title}
                  {activeLesson ? ` — Lesson ${activeLesson.lessonNumber}: ${activeLesson.title}` : ''}
                </h2>
                {activeLesson && activeLesson.objectives.length > 0 && (
                  <ul className="mt-2 space-y-1.5 text-sm text-ink-secondary leading-relaxed">
                    {activeLesson.objectives.map((obj) => (
                      <li key={obj.id} className="flex items-start gap-2">
                        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-strand-programming" />
                        <span>{obj.text}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {/* Portfolio Highlights */}
              <section className="studio-card surface-elevated p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-strand-systems-deep dark:text-blue-300">
                  <Award className="h-4 w-4" />
                  <span>{t.portfolioHeading}</span>
                </div>
                {stats.submissions.length === 0 ? (
                  <p className="text-sm text-ink-secondary">{t.noPortfolio}</p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {stats.submissions.map((sub) => (
                      <div
                        key={sub.id}
                        className="rounded-2xl border border-slate-200/70 dark:border-white/10 bg-slate-50/80 dark:bg-slate-800/55 p-3.5 space-y-2"
                      >
                        {sub.snapshotDataUrl && (
                          <img
                            src={sub.snapshotDataUrl}
                            alt={sub.fileName || sub.toolName}
                            loading="lazy"
                            decoding="async"
                            className="h-28 w-full rounded-lg border border-slate-200 dark:border-slate-700 object-cover bg-white dark:bg-slate-900"
                          />
                        )}
                        <p className="text-xs font-extrabold text-ink-primary truncate">
                          {sub.fileName || sub.toolName}
                        </p>
                        {sub.reflection && (
                          <p className="text-xs text-ink-secondary line-clamp-2">“{sub.reflection}”</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Teacher Feedback */}
              <section className="studio-card surface-elevated p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-strand-programming-deep dark:text-emerald-300">
                  <MessageCircleHeart className="h-4 w-4" />
                  <span>{t.feedbackHeading}</span>
                </div>
                {stats.feedback.length === 0 ? (
                  <p className="text-sm text-ink-secondary">{t.noFeedback}</p>
                ) : (
                  <div className="space-y-2.5">
                    {stats.feedback.map((fb) => (
                      <div
                        key={fb.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas/70 dark:bg-slate-800/70 p-3 space-y-1.5 text-xs"
                      >
                        <p className="font-extrabold text-ink-primary">{fb.lessonTitle}</p>
                        <p className="text-strand-programming-deep dark:text-emerald-300">
                          <strong>{fb.ebi ? `${t.www}:` : lang === 'ar' ? 'رسالة المعلم:' : 'Teacher:'}</strong> {fb.www}
                        </p>
                        {fb.ebi && (
                          <p className="text-strand-systems-deep dark:text-blue-300">
                            <strong>{t.ebi}:</strong> {fb.ebi}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Dynamic Unit-Specific 5-Minute Family Micro-Mission + Read Receipt */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <section className={`${cardCls} p-5 space-y-3`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-strand-data-deep dark:text-amber-300">
                    <ShieldCheck className="h-4 w-4" />
                    <span>{t.homeTipsHeading}</span>
                  </div>
                  <span className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                    <bdi dir="ltr">{familyMission.minutes} min</bdi> · {lang === 'ar' ? familyMission.strandLabelAr : familyMission.strandLabelEn}
                  </span>
                </div>

                <div className="rounded-2xl border border-strand-systems/20 dark:border-blue-700/50 bg-strand-systems-tint/60 dark:bg-slate-800/80 p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-strand-systems dark:text-blue-400">
                        {lang === 'ar' ? 'مهمة منزلية لهذا الأسبوع' : 'This week’s family micro-mission'}
                      </p>
                      <h3 className="font-display text-sm sm:text-base font-bold text-ink-primary">
                        {lang === 'ar' ? familyMission.titleAr : familyMission.titleEn}
                      </h3>
                    </div>
                    <SpeechButton
                      text={lang === 'ar' ? familyMission.promptAr : familyMission.promptEn}
                      label={lang === 'ar' ? 'استماع' : 'Listen'}
                      lang={lang === 'ar' ? 'ar-SA' : 'en-GB'}
                      size="sm"
                    />
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                    {lang === 'ar' ? familyMission.promptAr : familyMission.promptEn}
                  </p>
                  {familyMission.keywords.length > 0 && (
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-xs font-semibold text-strand-systems-deep dark:text-blue-200">
                      {familyMission.keywords.map((kw, kwIdx) => (
                        <span key={kw.en} className="inline-flex items-center gap-2">
                          {kwIdx > 0 && (
                            <span aria-hidden="true" className="text-slate-400">·</span>
                          )}
                          <span>{lang === 'ar' ? `${kw.ar} (${kw.en})` : kw.en}</span>
                        </span>
                      ))}
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-amber-200/70 dark:border-amber-800/70 bg-amber-50/50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:text-amber-100">
                  {t.homeTips[2]}
                </div>
              </section>

              <section className={`${cardCls} p-5 space-y-3`}>
                <div className="flex items-center gap-2 text-xs font-bold text-strand-systems dark:text-blue-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{t.receiptHeading}</span>
                </div>
                <p className="text-xs text-ink-secondary">{t.receiptSub}</p>

                {stats.existingReceipt || justConfirmed ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-4 text-sm font-bold text-emerald-900 dark:text-emerald-200"
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-strand-programming" />
                      <span>
                        {t.confirmedBanner}{' '}
                        <bdi dir="ltr">
                          {new Date(
                            stats.existingReceipt?.acknowledgedAt || new Date().toISOString()
                          ).toLocaleDateString()}
                        </bdi>
                      </span>
                    </div>
                    {stats.existingReceipt?.parentNote && (
                      <p className="mt-2 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                        “{stats.existingReceipt.parentNote}”
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      aria-label={t.parentNamePlaceholder}
                      value={parentName}
                      onChange={(e) => setParentName(e.target.value)}
                      placeholder={t.parentNamePlaceholder}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-surface dark:bg-slate-800 px-3.5 py-2.5 text-sm text-ink-primary focus:border-strand-systems focus:outline-none"
                    />
                    <textarea
                      rows={2}
                      aria-label={t.parentNotePlaceholder}
                      value={parentNote}
                      onChange={(e) => setParentNote(e.target.value)}
                      placeholder={t.parentNotePlaceholder}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-surface dark:bg-slate-800 px-3.5 py-2 text-sm text-ink-primary focus:border-strand-systems focus:outline-none"
                    />
                    <button
                      type="button"
                      data-custom-sfx="true"
                      onClick={() => {
                        magicSoundFx.playSaveSuccess();
                        handleConfirmReceipt();
                      }}
                      className="tactile-btn-emerald w-full px-4 py-2.5 text-sm font-extrabold"
                    >
                      {t.confirmBtn}
                    </button>
                  </div>
                )}
              </section>
            </div>
          </motion.div>
        )}

        {/* TAB 3: OFFICIAL GRADING KEY & HOME SUPPORT */}
        {activeParentTab === 'key' && (
          <motion.div
            key="parent-tabpanel-key"
            id="parent-tabpanel-key"
            role="tabpanel"
            aria-labelledby="parent-tab-key"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-5"
          >
            <section className="studio-card surface-elevated p-5 space-y-4">
              <div>
                <h2 className="font-display text-lg font-extrabold tracking-tight text-ink-primary">
                  {lang === 'ar'
                    ? 'دليل التقديرات المدرسي الرسمي في الحوسبة'
                    : 'Official School Computing Grading Key'}
                </h2>
                <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
                  {lang === 'ar' ? (
                    <>
                      تُستخدم الرموز التالية (<bdi dir="ltr" className="font-mono font-bold">M / WD / P / C / D</bdi>) ومقياس الجهد (<bdi dir="ltr" className="font-mono font-bold">1–5</bdi>) في تقارير التقدم الفصلي.
                    </>
                  ) : (
                    <>
                      These official achievement descriptors (<bdi dir="ltr" className="font-mono font-bold">M / WD / P / C / D</bdi>) and Effort grades (<bdi dir="ltr" className="font-mono font-bold">1–5</bdi>) match termly school report cards.
                    </>
                  )}
                </p>
              </div>
              <SchoolGradingKeyTable lang={lang} />
            </section>

            <section className="studio-card surface-elevated p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-strand-data-deep dark:text-amber-300">
                <ShieldCheck className="h-4 w-4" />
                <span>{t.homeTipsHeading}</span>
              </div>
              <ul className="space-y-2 text-xs sm:text-sm text-ink-primary leading-relaxed">
                {t.homeTips.map((tip, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-800/70 p-3"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-strand-programming mt-0.5" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </section>
            {/* Qatar PDPPL Bilingual Guardian Privacy & Consent Card */}
            <section className="studio-card surface-elevated p-5 space-y-3 border border-blue-200 dark:border-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-blue-900 dark:text-amber-300">
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {lang === 'ar'
                      ? 'إقرار خصوصية بيانات الطلبة (قانون رقم 13 لسنة 2016)'
                      : 'Qatar PDPPL Guardian Privacy & Consent Record'}
                  </span>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                    hasValidGuardianPdpplConsent(pdpplConsent)
                      ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
                      : 'bg-amber-100 text-amber-950 dark:bg-amber-950/60 dark:text-amber-200'
                  }`}
                >
                  {formatPdpplConsentStatusLabel(pdpplConsent, lang)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed max-w-2xl">
                  {lang === 'ar'
                    ? 'نلتزم بمبدأ تقليل البيانات في منصة MyComputing: تُحفظ السجلات التعليمية والتقديرات الرسمية فقط دون أي تتبع إعلاني أو تجاري.'
                    : 'MyComputing follows strict Qatar PDPPL data minimisation: only KS2 Computing educational records and official grades are stored, with zero ad trackers or commercial profiling.'}
                </p>
                <button
                  type="button"
                  onClick={() => setShowPrivacyNotice(true)}
                  className="min-h-[48px] shrink-0 rounded-xl border-b-2 border-blue-950 active:border-b active:translate-y-[1px] bg-blue-900 px-4 py-2 text-xs font-extrabold text-white hover:bg-blue-800 transition-all duration-150"
                >
                  {hasValidGuardianPdpplConsent(pdpplConsent)
                    ? lang === 'ar'
                      ? 'عرض الإشعار وسجل الإقرار'
                      : 'View Privacy Notice & Record'
                    : lang === 'ar'
                      ? 'مراجعة وتأكيد الإقرار'
                      : 'Review & Acknowledge Notice'}
                </button>
              </div>
            </section>
          </motion.div>
        )}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-surface/80 py-4 px-4 text-center text-xs text-ink-secondary">
        <div className="mx-auto flex w-full max-w-[1400px] flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 sm:px-6 lg:px-8">
          <span>
            <bdi dir="ltr">{SCHOOL_INFO.schoolName}</bdi> · © 2026–2027 Mohammed Omar
          </span>
          <button
            type="button"
            onClick={() => setShowPrivacyNotice(true)}
            className="inline-flex items-center gap-1.5 font-semibold text-strand-systems-deep dark:text-strand-systems underline underline-offset-2 hover:opacity-80"
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>
              {lang === 'ar'
                ? 'سياسة حماية بيانات الطلبة (قانون رقم 13 لسنة 2016)'
                : 'Privacy & Child Data Notice (Qatar PDPPL)'}
            </span>
          </button>
        </div>
      </footer>

      <PrivacyNoticeModal
        open={showPrivacyNotice}
        onClose={() => setShowPrivacyNotice(false)}
        lang={lang}
        consentRecord={pdpplConsent}
        onAcknowledgeConsent={handleAcknowledgePdpplConsent}
      />
    </div>
  );
}
