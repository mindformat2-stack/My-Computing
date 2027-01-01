import { CheckCircle2, ShieldCheck } from 'lucide-react';
import {
  formatPdpplConsentStatusLabel,
  hasValidGuardianPdpplConsent,
  PDPPL_DATA_MINIMISATION_SUMMARY,
  type GuardianPdpplConsentRecord,
} from '../../utils/pdpplConsent';
import { ModalDialog } from './ModalDialog';

interface PrivacyNoticeModalProps {
  open: boolean;
  onClose: () => void;
  lang?: 'en' | 'ar';
  consentRecord?: GuardianPdpplConsentRecord | null;
  onAcknowledgeConsent?: () => void;
}

/**
 * Bilingual Qatar PDPPL (Law No. 13 of 2016) Child Data Privacy Notice & Guardian Consent Record.
 * Shared across LoginScreen (Modern & Classic layouts) and ParentPortalView.
 */
export function PrivacyNoticeModal({
  open,
  onClose,
  lang = 'en',
  consentRecord = null,
  onAcknowledgeConsent,
}: PrivacyNoticeModalProps) {
  const isAr = lang === 'ar';
  const summary = PDPPL_DATA_MINIMISATION_SUMMARY[isAr ? 'ar' : 'en'];
  const isConfirmed = hasValidGuardianPdpplConsent(consentRecord);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={
        isAr
          ? 'إشعار حماية خصوصية بيانات الطلبة'
          : 'Data Protection & Child Privacy Notice'
      }
      subtitle={
        isAr
          ? 'قانون حماية خصوصية البيانات الشخصية القطري رقم 13 لسنة 2016 (PDPPL)'
          : 'Qatar Personal Data Privacy Protection Law (Law No. 13 of 2016 · PDPPL) & UK/EU GDPR Alignment'
      }
      maxWidthClass="max-w-lg"
    >
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        lang={lang}
        className={`space-y-4 text-xs text-ink-secondary leading-relaxed ${isAr ? 'font-arabic' : ''}`}
      >
        {!isAr ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas p-3.5 space-y-2">
            <h3 className="font-bold text-ink-primary">Summary</h3>
            <p>
              MyComputing processes only essential KS2 educational progress records (lesson check-ins, practical Computing tasks, official school Achievement <bdi dir="ltr">M/WD/P/C/D</bdi> &amp; Effort <bdi dir="ltr">1–5</bdi> grades, and awards) strictly for teaching and family reporting at Newton International School West Bay under Qatar PDPPL (Law No. 13 of 2016) and equivalent UK/EU GDPR child-safeguarding standards.
            </p>
            <p>
              Family access requires your private <bdi dir="ltr">FAM-</bdi> code plus your child’s first name. Private staff notes and safeguarding concerns are never shared with parents, pupils, or non-DSL staff.
            </p>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <strong>Retention &amp; Erasure:</strong> Active records are retained for the current academic year (and archived cohort years per school policy). Soft-deleted items in the Recycle Bin are permanently purged after 30 days, and right-to-erasure requests execute a full cascaded wipe across cloud and server sync stores.
              </li>
              <li>
                <strong>Sub-processors:</strong> Google Cloud Platform / Firebase (Cloud Firestore, Authentication) and the school’s dedicated Google Drive archive only. No third-party advertising, tracking pixels, or commercial pupil profiling occurs.
              </li>
              <li>
                <strong>Rights &amp; DPO Contact:</strong> Parents may exercise rights of access, rectification, or erasure at any time by contacting the School Data Protection Officer / Computing Lead at <bdi dir="ltr">Newton International School West Bay, Doha, Qatar</bdi> (via the School Office or official school email directory).
              </li>
            </ul>
          </div>
        ) : (
          <div
            dir="rtl"
            lang="ar"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas p-3.5 space-y-2"
          >
            <h3 className="font-bold text-ink-primary">
              إشعار حماية بيانات الطلبة (قانون رقم 13 لسنة 2016 وتوافق GDPR)
            </h3>
            <p>
              تعالج منصة MyComputing بيانات التقدم الدراسي الأساسية فقط (التقييمات الصفية، المهام العملية، وتقديرات المدرسة الرسمية <bdi dir="ltr">M/WD/P/C/D</bdi> ومقياس الجهد <bdi dir="ltr">1–5</bdi>) لأغراض التعليم وإعداد التقارير لأولياء الأمور في مدرسة نيوتن الدولية — الخليج الغربي وفق قانون حماية خصوصية البيانات الشخصية القطري رقم 13 لسنة 2016 ومعايير <bdi dir="ltr">UK/EU GDPR</bdi> لحماية بيانات الأطفال.
            </p>
            <p>
              يتطلب دخول ولي الأمر رمز العائلة الخاص (<bdi dir="ltr">FAM-</bdi>) بالإضافة إلى الاسم الأول للطالب للتحقق. ولا تُعرض الملاحظات الداخلية للمعلمين أو تنبيهات الرعاية لأولياء الأمور أو للطلبة الآخرين.
            </p>
            <ul className="list-disc pr-4 space-y-1">
              <li>
                <strong>مدة الاحتفاظ والحذف:</strong> تُحفظ السجلات خلال العام الدراسي النشط والسنوات المؤرشفة وفق سياسة المدرسة، وتُحذف العناصر الموجودة في سلة المحذوفات نهائياً خلال 30 يوماً، كما يُنفَّذ الحذف الشامل فوراً عبر السحابة والخادم عند طلب إزالة البيانات.
              </li>
              <li>
                <strong>المعالجون الفرعيون:</strong> خدمات Google Cloud / Firebase وأرشيف Google Drive المخصص للمدرسة فقط، دون أي إعلانات أو تتبع تجاري.
              </li>
              <li>
                <strong>الحقوق والتواصل مع مسؤول حماية البيانات (DPO):</strong> يحق لولي الأمر طلب الاطلاع على بيانات طفله أو تصحيحها أو حذفها في أي وقت عبر مكتب المدرسة أو مسؤول حماية البيانات وقسم الحوسبة في مدرسة نيوتن الدولية — الخليج الغربي، الدوحة، قطر.
              </li>
            </ul>
          </div>
        )}

        {/* Data Minimisation Summary */}
        <div className="rounded-xl border border-blue-200 dark:border-slate-700 bg-blue-50/60 dark:bg-slate-800/80 p-3.5 space-y-2">
          <p className="font-extrabold text-blue-950 dark:text-amber-300 flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>
              {isAr ? 'مبدأ تقليل البيانات (Qatar PDPPL)' : 'Data Minimisation Guarantee (Qatar PDPPL)'}
            </span>
          </p>
          <ul className={`list-disc ${isAr ? 'pr-4' : 'pl-4'} space-y-1 text-slate-700 dark:text-slate-200`}>
            {summary.stored.map((item) => (
              <li key={item}>{item}</li>
            ))}
            {summary.neverCollected.map((item) => (
              <li key={item} className="font-semibold text-emerald-800 dark:text-emerald-300">
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Guardian Consent Acknowledgement Control (shown in Parent Portal) */}
        {onAcknowledgeConsent && (
          <div
            className={`rounded-xl border p-3.5 space-y-2.5 ${
              isConfirmed
                ? 'border-emerald-300 bg-emerald-50/85 dark:border-emerald-700 dark:bg-emerald-950/50'
                : 'border-amber-300 bg-amber-50/85 dark:border-amber-700 dark:bg-slate-800/80'
            }`}
          >
            <div className="flex items-center gap-2 font-extrabold text-slate-900 dark:text-white">
              <CheckCircle2
                className={`h-4 w-4 shrink-0 ${
                  isConfirmed ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-300'
                }`}
              />
              <span>{formatPdpplConsentStatusLabel(consentRecord, lang)}</span>
            </div>
            {!isConfirmed && (
              <button
                type="button"
                onClick={onAcknowledgeConsent}
                className="min-h-[48px] w-full rounded-xl border-b-2 border-blue-950 active:border-b active:translate-y-[1px] bg-blue-900 px-4 py-2 text-xs font-extrabold text-white hover:bg-blue-800 transition-all duration-150"
              >
                {isAr
                  ? 'أؤكد الاطلاع على إشعار خصوصية بيانات الطلبة (Qatar PDPPL)'
                  : 'Acknowledge Qatar PDPPL Privacy Notice & Record Consent'}
              </button>
            )}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] rounded-xl border-b-2 border-blue-950 active:border-b active:translate-y-[1px] bg-blue-900 px-5 py-2 text-xs font-extrabold text-white hover:bg-blue-800 transition-all duration-150"
          >
            {isAr ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
