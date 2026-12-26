/**
 * Strict URL allowlist helper for teacher-uploaded and external resource links.
 * Blocks dangerous schemes (javascript:, data:, vbscript:, file:) while permitting
 * http/https web URLs and trusted first-party server resource/Drive proxy routes.
 */
export function toSafeResourceHref(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Reject control characters or whitespace-smuggled schemes
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return null;

  // Allow trusted first-party resource & Drive proxy paths
  if (
    trimmed.startsWith('/api/resources/files/') ||
    trimmed.startsWith('/api/drive/proxy/')
  ) {
    if (trimmed.includes('..') || trimmed.startsWith('//')) return null;
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function isTrustedServerResourceUrl(raw?: string | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  return (
    trimmed.startsWith('/api/resources/files/') ||
    trimmed.startsWith('/api/drive/proxy/')
  );
}
