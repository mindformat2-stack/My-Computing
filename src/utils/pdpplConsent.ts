export const PDPPL_POLICY_VERSION = 'v1.0-2026';

export interface GuardianPdpplConsentRecord {
  studentCode: string;
  familyCode: string;
  acknowledgedAt: string;
  lang: 'en' | 'ar';
  policyVersion: string;
  guardianConfirmed: boolean;
}

const CONSENT_STORAGE_PREFIX = 'mycomputing_pdppl_consent_v1::';

export function buildPdpplConsentKey(studentCode: string): string {
  return `${CONSENT_STORAGE_PREFIX}${studentCode.trim().toUpperCase()}`;
}

export function createGuardianPdpplConsentRecord(params: {
  studentCode: string;
  familyCode: string;
  lang: 'en' | 'ar';
  nowIso?: string;
}): GuardianPdpplConsentRecord {
  const cleanCode = params.studentCode.trim().toUpperCase();
  const cleanFam = params.familyCode.trim().toUpperCase().startsWith('FAM-')
    ? params.familyCode.trim().toUpperCase()
    : `FAM-${cleanCode}`;
  return {
    studentCode: cleanCode,
    familyCode: cleanFam,
    acknowledgedAt: params.nowIso ?? new Date().toISOString(),
    lang: params.lang,
    policyVersion: PDPPL_POLICY_VERSION,
    guardianConfirmed: true,
  };
}

export function saveGuardianPdpplConsentToStorage(
  storage: Pick<Storage, 'setItem'> | null | undefined,
  record: GuardianPdpplConsentRecord
): void {
  if (!storage) return;
  try {
    storage.setItem(buildPdpplConsentKey(record.studentCode), JSON.stringify(record));
  } catch {
    // Ignore storage restrictions cleanly
  }
}

export function readGuardianPdpplConsentFromStorage(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  studentCode: string
): GuardianPdpplConsentRecord | null {
  if (!storage || !studentCode) return null;
  try {
    const raw = storage.getItem(buildPdpplConsentKey(studentCode));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GuardianPdpplConsentRecord>;
    if (
      typeof parsed.studentCode === 'string' &&
      typeof parsed.acknowledgedAt === 'string' &&
      parsed.guardianConfirmed === true
    ) {
      return parsed as GuardianPdpplConsentRecord;
    }
    return null;
  } catch {
    return null;
  }
}

export function hasValidGuardianPdpplConsent(
  record: GuardianPdpplConsentRecord | null | undefined,
  expectedVersion: string = PDPPL_POLICY_VERSION
): boolean {
  return Boolean(
    record &&
      record.guardianConfirmed === true &&
      record.policyVersion === expectedVersion &&
      typeof record.acknowledgedAt === 'string' &&
      record.acknowledgedAt.length >= 10
  );
}

export function formatPdpplConsentStatusLabel(
  record: GuardianPdpplConsentRecord | null | undefined,
  lang: 'en' | 'ar' = 'en'
): string {
  if (!hasValidGuardianPdpplConsent(record)) {
    return lang === 'ar'
      ? 'بانتظار إقرار ولي الأمر (قانون حماية البيانات القطري)'
      : 'Pending Guardian Acknowledgement (Qatar PDPPL)';
  }
  const datePart = record!.acknowledgedAt.slice(0, 10);
  return lang === 'ar'
    ? `تم الإقرار (${datePart}) · الإصدار ${record!.policyVersion}`
    : `Consent Recorded (${datePart}) · Policy ${record!.policyVersion}`;
}

export const PDPPL_DATA_MINIMISATION_SUMMARY = {
  en: {
    stored: [
      'KS2 Computing lesson progress, RAG self-assessments, and practical task evidence',
      'Official school Achievement (M/WD/P/C/D) & Effort (1–5) termly records',
      'Guardian Qatar PDPPL acknowledgement timestamp & policy version',
    ],
    neverCollected: [
      'Zero advertising trackers, commercial cookies, or third-party profiling',
      'Zero raw pupil chat logs or pupil home addresses/biometrics',
    ],
  },
  ar: {
    stored: [
      'تقدم دروس الحوسبة وتقييمات الإشارات الضوئية وأدلة المهام العملية فقط',
      'التقديرات المدرسية الرسمية (M/WD/P/C/D) ومقياس الجهد (1–5)',
      'تاريخ إقرار ولي الأمر بسياسة حماية البيانات القطرية ورقم الإصدار',
    ],
    neverCollected: [
      'دون أي أدوات تتبع إعلانية أو ملفات تعريف تجارية',
      'دون حفظ محادثات خام للطلبة أو عناوين منزلية أو بيانات حيوية',
    ],
  },
} as const;
