/**
 * Gentle KS2 Safeguarding & PII Protection Filter for pupil free-text fields
 * (exit reflections, stall notes, and 1-to-1 student-to-teacher messages).
 * Never exposes pupil text publicly; flags concerning phrases privately for teacher review
 * and redacts accidental personal phone/email sharing.
 */

export interface SafeguardingCheckResult {
  safeText: string;
  flagged: boolean;
  reasons: string[];
}

const UNKIND_OR_UNSAFE_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  {
    re: /\b(stupid|idiot|shut\s*up|hate\s+you|dumb|loser|ugly)\b/i,
    reason: 'Unkind classroom language detected',
  },
  {
    re: /\b(hurt\s+myself|kill\s+myself|scared\s+at\s+home|bully|bullying|bullied)\b/i,
    reason: 'Pastoral / safeguarding check-in phrase detected — notify teacher privately',
  },
];

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_RE = /(?:\+?\d[\d\s-]{6,14}\d)/g;

export function runSafeguardingTextCheck(rawText: string): SafeguardingCheckResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { safeText: '', flagged: false, reasons: [] };
  }

  let safeText = trimmed;
  const reasons: string[] = [];

  if (EMAIL_RE.test(safeText)) {
    reasons.push('Personal email address redacted for online safety');
    safeText = safeText.replace(EMAIL_RE, '[email hidden for safety]');
  }

  if (PHONE_RE.test(safeText)) {
    reasons.push('Phone number redacted for online safety');
    safeText = safeText.replace(PHONE_RE, '[number hidden for safety]');
  }

  for (const rule of UNKIND_OR_UNSAFE_PATTERNS) {
    if (rule.re.test(trimmed)) {
      reasons.push(rule.reason);
    }
  }

  return {
    safeText,
    flagged: reasons.length > 0,
    reasons,
  };
}
