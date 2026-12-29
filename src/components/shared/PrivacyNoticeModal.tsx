import { ModalDialog } from './ModalDialog';

interface PrivacyNoticeModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Bilingual Qatar PDPPL (Law No. 13 of 2016) Child Data Privacy Notice.
 * Shared across LoginScreen (Modern & Classic layouts) and ParentPortalView.
 */
export function PrivacyNoticeModal({ open, onClose }: PrivacyNoticeModalProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Data Protection & Child Privacy Notice"
      subtitle="Qatar Personal Data Privacy Protection Law (Law No. 13 of 2016 · PDPPL)"
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4 text-xs text-ink-secondary leading-relaxed">
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas p-3.5 space-y-2">
          <h3 className="font-bold text-ink-primary">English — Summary</h3>
          <p>
            MyComputing collects only essential KS2 educational progress records (lesson check-ins, practical Computing tasks, official school Achievement <bdi dir="ltr">M/WD/P/C/D</bdi> &amp; Effort <bdi dir="ltr">1–5</bdi> grades, and awards) strictly for teaching and parent reporting at Newton International School West Bay.
          </p>
          <p>
            Family access requires your private <bdi dir="ltr">FAM-</bdi> code plus your child’s first name. Private staff notes and safeguarding concerns are never shared with parents, pupils, or non-DSL staff.
          </p>
          <ul className="list-disc pl-4 space-y-1">
            <li>
              <strong>Retention:</strong> Academic records are retained for the active school year plus archived school years in line with school policy; deleted pupil records undergo full cascaded erasure.
            </li>
            <li>
              <strong>Sub-processors:</strong> Google Cloud Platform / Firebase (Cloud Firestore, Authentication) and the school’s dedicated Google Drive archive only. No third-party advertising or pupil profiling occurs.
            </li>
            <li>
              <strong>Rights &amp; DPO Contact:</strong> Parents may request access, correction, or erasure of pupil records via the Computing Department / School Data Protection Lead (<bdi dir="ltr">Newton International School West Bay, Doha, Qatar</bdi>).
            </li>
          </ul>
        </div>

        <div
          dir="rtl"
          lang="ar"
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas p-3.5 space-y-2"
        >
          <h3 className="font-bold text-ink-primary">
            العربية — إشعار حماية بيانات الطلبة (قانون رقم 13 لسنة 2016)
          </h3>
          <p>
            تجمع منصة MyComputing بيانات التقدم الدراسي الأساسية فقط (التقييمات الصفية، المهام العملية، وتقديرات المدرسة الرسمية <bdi dir="ltr">M/WD/P/C/D</bdi> ومقياس الجهد <bdi dir="ltr">1–5</bdi>) لأغراض التعليم وإعداد التقارير لأولياء الأمور في مدرسة نيوتن الدولية — الخليج الغربي.
          </p>
          <p>
            يتطلب دخول ولي الأمر رمز العائلة الخاص (<bdi dir="ltr">FAM-</bdi>) بالإضافة إلى الاسم الأول للطالب للتحقق. ولا تُعرض الملاحظات الداخلية للمعلمين أو تنبيهات الرعاية لأولياء الأمور أو للطلبة الآخرين.
          </p>
          <ul className="list-disc pr-4 space-y-1">
            <li>
              <strong>الاحتفاظ بالبيانات:</strong> تُحفظ السجلات خلال العام الدراسي النشط والسنوات المؤرشفة وفق سياسة المدرسة، ويتم الحذف الشامل عند تنفيذ طلب إزالة البيانات.
            </li>
            <li>
              <strong>المعالجون الفرعيون:</strong> خدمات Google Cloud / Firebase وأرشيف Google Drive المخصص للمدرسة فقط، دون أي إعلانات أو تتبع تجاري.
            </li>
            <li>
              <strong>الحقوق والتواصل:</strong> يحق لولي الأمر طلب الاطلاع على بيانات طفله أو تصحيحها أو حذفها في أي وقت عبر قسم الحوسبة ومسؤول حماية البيانات بالمدرسة.
            </li>
          </ul>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="studio-btn-primary text-xs px-4 py-2"
          >
            Close · إغلاق
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
