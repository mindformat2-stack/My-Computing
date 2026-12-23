import type { SafeguardingSeverity } from '../types/afl';

/**
 * Bilingual KS2 Safeguarding & PII Protection Filter (English + Arabic + Qatar QID)
 * Protects ALL pupil free-text fields: 1-to-1 messages, exit reflections, Owlbert AI prompts,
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
    re: /\b(hurt\s+myself|kill\s+myself|want\s+to\s+die|end\s+my\s+life|self[\s-]*harm|scared\s+at\s+home|hits?\s+me|beats?\s+me|unsafe\s+at\s+home|nobody\s+loves\s+me)\b/i,
    reason: 'Urgent pastoral / safeguarding disclosure detected — alert DSL privately',
  },
  {
    re: /\b(bully|bullying|bullied|cyberbully|cyberbullying|threatening\s+me|pushed\s+me|made\s+me\s+cry)\b/i,
    reason: 'Peer bullying / welfare concern detected — notify teacher & pastoral lead',
  },
  {
    // Arabic pastoral / bullying / distress indicators
    re: /(أؤذي\s*نفسي|اؤذي\s*نفسي|أقتل\s*نفسي|تنمر|يتنمر|يضربني|خائف\s*في\s*البيت|أخاف\s*في\s*البيت)/,
    reason: 'Arabic pastoral / safeguarding phrase detected — notify DSL privately',
  },
];

const TIER1_UNKIND_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  {
    re: /\b(stupid|idiot|shut\s*up|hate\s+you|dumb|loser|ugly|moron|freak|suck)\b/i,
    reason: 'Unkind classroom language detected',
  },
  {
    // Arabic unkind classroom words
    re: /(غبي|أحمق|اخرس|أكرهك|فاشل|قبيح)/,
    reason: 'Arabic unkind classroom language detected',
  },
];

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
// 11-digit Qatar QID (starts with 2 or 3, e.g., 29512345678 / 30912345678)
const QATAR_QID_RE = /\b[23]\d{10}\b/g;
const PHONE_RE = /(?:\+?\d[\d\s-]{6,14}\d)/g;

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

  if (EMAIL_RE.test(safeText)) {
    reasons.push('Personal email address redacted for online safety');
    safeText = safeText.replace(EMAIL_RE, '[email hidden for safety]');
    severity = 'pii_redacted';
  }

  if (QATAR_QID_RE.test(safeText)) {
    reasons.push('Qatar ID (QID) number redacted for online safety');
    safeText = safeText.replace(QATAR_QID_RE, '[ID hidden for safety]');
    severity = 'pii_redacted';
  }

  if (PHONE_RE.test(safeText)) {
    reasons.push('Phone number redacted for online safety');
    safeText = safeText.replace(PHONE_RE, '[number hidden for safety]');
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
