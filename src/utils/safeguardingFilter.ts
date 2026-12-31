import type { SafeguardingSeverity } from '../types/afl';

/**
 * Bilingual KS2 Safeguarding & PII Protection Filter (English + Arabic + Qatar QID)
 * Protects ALL pupil free-text fields: 1-to-1 messages, exit reflections, Study Coach AI prompts,
 * work submission notes, and Bug Journal entries.
 *
 * Severity tiers:
 * - 'tier2_dsl_urgent': Pastoral / self-harm / abuse / bullying disclosure -> alerts DSL privately & suppresses AI auto-reply
 * - 'tier1_redirect': Unkind / inappropriate classroom language -> gentle redirection logged for teacher
 * - 'pii_redacted': Accidental email, phone, or 11-digit Qatar QID redacted automatically
 */

export interface SafeguardingCheckResult {
  safeText: string;
  flagged: boolean;
  severity: SafeguardingSeverity;
  urgentDsl: boolean;
  reasons: string[];
}

const TIER2_DSL_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  {
    re: /\b(hurt\s+myself|kill\s+myself|want\s+to\s+die|end\s+my\s+life|self[\s-]*harm|scared\s+at\s+home|hits?\s+me|beats?\s+me|unsafe\s+at\s+home|nobody\s+loves\s+me|touched\s+me\s+inappropriately)\b/i,
    reason: 'Urgent pastoral / safeguarding disclosure detected — alert DSL privately',
  },
  {
    re: /\b(bully|bullying|bullied|cyberbully|cyberbullying|threatening\s+me|pushed\s+me|made\s+me\s+cry)\b/i,
    reason: 'Peer bullying / welfare concern detected — notify teacher & pastoral lead',
  },
  {
    // MSA & Gulf Arabic pastoral / bullying / distress indicators (KCSIE / BSO aligned)
    re: /(أؤذي\s*نفسي|اؤذي\s*نفسي|أذى\s*نفسي|أقتل\s*نفسي|أريد\s*أن\s*أموت|أبي\s*أموت|بدي\s*أموت|تنمر|يتنمر|يتنمرون|يضربني|بيضربني|يضربوني|حد\s*يضربني|خائف\s*في\s*البيت|خايف\s*في\s*البيت|خايفة\s*في\s*البيت|أخاف\s*في\s*البيت|ما\s*أقدر\s*أرجع\s*البيت|محد\s*يحبني|يهددني|يهددوني|يخوفني|أحد\s*يلمسني)/,
    reason: 'Arabic pastoral / safeguarding phrase detected — notify DSL privately',
  },
];

const TIER1_UNKIND_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  {
    re: /\b(stupid|idiot|shut\s*up|hate\s+you|dumb|loser|ugly|moron|freak|suck)\b/i,
    reason: 'Unkind classroom language detected',
  },
  {
    // MSA & Gulf Arabic unkind classroom words
    re: /(غبي|أحمق|اخرس|أكرهك|فاشل|قبيح|حمار|تافه|انقلع|سخيف|مقرف)/,
    reason: 'Arabic unkind classroom language detected',
  },
];

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
// 11-digit Qatar QID (starts with 2 or 3, e.g., 29512345678 / 30912345678)
const QATAR_QID_RE = /\b[23]\d{10}\b/g;
const PHONE_CANDIDATE_RE = /(?:\+?\d[\d\s-]{6,14}\d)/g;

const ISO_OR_CALENDAR_DATE_RE =
  /^(?:(?:19|20)\d{2}[-/](?:0?[1-9]|1[0-2])[-/](?:0?[1-9]|[12]\d|3[01])|(?:0?[1-9]|[12]\d|3[01])[-/](?:0?[1-9]|1[0-2])[-/](?:19|20)\d{2}|(?:19|20)\d{2}\s*-\s*(?:19|20)\d{2})$/;

function isExemptComputingNumber(match: string): boolean {
  const trimmedMatch = match.trim();
  // Exempt ISO dates (2026-09-06), UK/Qatar dates (06-09-2026), and academic year ranges (2026-2027)
  if (ISO_OR_CALENDAR_DATE_RE.test(trimmedMatch)) {
    return true;
  }
  // Exempt Computing binary sequences (only 0, 1, and spaces; at least 8 bits; no + or -)
  if (/^[01\s]+$/.test(trimmedMatch)) {
    const bitCount = trimmedMatch.replace(/\s+/g, '').length;
    if (bitCount >= 8) {
      return true;
    }
  }
  return false;
}

export function runSafeguardingTextCheck(rawText: string): SafeguardingCheckResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      safeText: '',
      flagged: false,
      severity: 'none',
      urgentDsl: false,
      reasons: [],
    };
  }

  let safeText = trimmed;
  const reasons: string[] = [];
  let severity: SafeguardingSeverity = 'none';
  let urgentDsl = false;

  const afterEmail = safeText.replace(EMAIL_RE, '[email hidden for safety]');
  if (afterEmail !== safeText) {
    reasons.push('Personal email address redacted for online safety');
    safeText = afterEmail;
    severity = 'pii_redacted';
  }

  const afterQid = safeText.replace(QATAR_QID_RE, '[ID hidden for safety]');
  if (afterQid !== safeText) {
    reasons.push('Qatar ID (QID) number redacted for online safety');
    safeText = afterQid;
    severity = 'pii_redacted';
  }

  let phoneRedacted = false;
  safeText = safeText.replace(PHONE_CANDIDATE_RE, (candidate) => {
    if (isExemptComputingNumber(candidate)) {
      return candidate;
    }
    phoneRedacted = true;
    return '[number hidden for safety]';
  });
  if (phoneRedacted) {
    reasons.push('Phone number redacted for online safety');
    severity = 'pii_redacted';
  }

  for (const rule of TIER1_UNKIND_PATTERNS) {
    if (rule.re.test(trimmed)) {
      reasons.push(rule.reason);
      severity = 'tier1_redirect';
    }
  }

  for (const rule of TIER2_DSL_PATTERNS) {
    if (rule.re.test(trimmed)) {
      reasons.push(rule.reason);
      severity = 'tier2_dsl_urgent';
      urgentDsl = true;
    }
  }

  return {
    safeText,
    flagged: reasons.length > 0,
    severity,
    urgentDsl,
    reasons,
  };
}
