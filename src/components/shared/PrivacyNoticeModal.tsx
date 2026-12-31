import { ModalDialog } from './ModalDialog';

interface PrivacyNoticeModalProps {
  open: boolean;
  onClose: () => void;
  lang?: 'en' | 'ar';
}

/**
 * Bilingual Qatar PDPPL (Law No. 13 of 2016) Child Data Privacy Notice.
 * Shared across LoginScreen (Modern & Classic layouts) and ParentPortalView.
 */
export function PrivacyNoticeModal({ open, onClose, lang = 'en' }: PrivacyNoticeModalProps) {
  const isAr = lang === 'ar';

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
      <div dir={isAr ? 'rtl' : 'ltr'} lang={lang} className="space-y-4 text-xs text-ink-secondary leading-relaxed">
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

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="studio-btn-primary text-xs px-4 py-2"
          >
            {isAr ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
