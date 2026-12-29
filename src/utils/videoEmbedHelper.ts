/**
 * Safe Video & Image URL Parser for KS2 Computing (UKCIS / Qatar PDPPL e-safety compliant).
 *
 * - Converts YouTube URLs strictly to privacy-enhanced `youtube-nocookie.com/embed/...`
 *   with `rel=0&modestbranding=1` (no ad-driven recommendation rabbit-holes).
 * - Converts Google Drive file links to safe `/preview` embeds.
 * - Detects direct HTML5 video streams (`.mp4`, `.webm`, `.ogg`, `/api/`, `blob:`).
 * - Rejects unsafe schemes (`javascript:`, `data:`, `vbscript:`).
 *
 * © 2026–2027 Mohammed Omar. All Rights Reserved.
 */

export type SafeVideoKind = 'youtube' | 'drive' | 'html5-video' | 'external';

export interface SafeVideoSource {
  kind: SafeVideoKind;
  /** Safe direct link to open in a new tab as a fallback (http/https only). */
  safeHref: string | null;
  /** Sandboxed iframe embed URL for YouTube-NoCookie or Google Drive preview. */
  embedUrl: string | null;
  /** Native HTML5 <video> source URL for MP4 / WebM / OGG / server uploads. */
  src: string | null;
  /** Human-readable provider badge for pupils and teachers. */
  providerLabel: string;
}

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const DRIVE_ID_RE = /^[A-Za-z0-9_-]{10,80}$/;
const HTML5_VIDEO_EXT_RE = /\.(mp4|webm|ogg|m4v)(\?|#|$)/i;

function extractYouTubeVideoId(parsed: URL): string | null {
  const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();

  if (host === 'youtu.be') {
    const candidate = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
    return YOUTUBE_ID_RE.test(candidate) ? candidate : null;
  }

  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtube-nocookie.com'
  ) {
    // /watch?v=ID
    const vParam = parsed.searchParams.get('v') ?? '';
    if (YOUTUBE_ID_RE.test(vParam)) return vParam;

    // /embed/ID, /shorts/ID, /live/ID
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (
      parts.length >= 2 &&
      (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') &&
      YOUTUBE_ID_RE.test(parts[1])
    ) {
      return parts[1];
    }
  }

  return null;
}

function extractGoogleDriveFileId(parsed: URL): string | null {
  const host = parsed.hostname.toLowerCase();
  if (host !== 'drive.google.com') return null;

  const fileMatch = parsed.pathname.match(/\/file\/d\/([A-Za-z0-9_-]{10,80})/);
  if (fileMatch && DRIVE_ID_RE.test(fileMatch[1])) return fileMatch[1];

  const idParam = parsed.searchParams.get('id') ?? '';
  if (DRIVE_ID_RE.test(idParam)) return idParam;

  return null;
}

/**
 * Parses and sanitises any teacher-provided video URL into a safe inline player source.
 * Returns `null` for empty, malformed, or unsafe URL schemes.
 */
export function parseSafeVideoSource(rawUrl: string | undefined | null): SafeVideoSource | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('data:')
  ) {
    return null;
  }

  // Same-origin uploaded media paths (e.g., /api/resources/..., /assets/...)
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//')) return null;
    if (HTML5_VIDEO_EXT_RE.test(trimmed) || trimmed.startsWith('/api/')) {
      return {
        kind: 'html5-video',
        safeHref: trimmed,
        embedUrl: null,
        src: trimmed,
        providerLabel: 'School Video Upload',
      };
    }
    return {
      kind: 'external',
      safeHref: trimmed,
      embedUrl: null,
      src: null,
      providerLabel: 'School Resource',
    };
  }

  // Local object URL previews (blob:)
  if (lower.startsWith('blob:')) {
    return {
      kind: 'html5-video',
      safeHref: null,
      embedUrl: null,
      src: trimmed,
      providerLabel: 'Uploaded Clip',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const href = parsed.toString();

  // 1. YouTube -> Privacy-enhanced youtube-nocookie embed
  const ytId = extractYouTubeVideoId(parsed);
  if (ytId) {
    return {
      kind: 'youtube',
      safeHref: `https://www.youtube.com/watch?v=${ytId}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?rel=0&modestbranding=1`,
      src: null,
      providerLabel: 'YouTube (Safe No-Cookie)',
    };
  }

  // 2. Google Drive video -> /preview embed
  const driveId = extractGoogleDriveFileId(parsed);
  if (driveId) {
    return {
      kind: 'drive',
      safeHref: href,
      embedUrl: `https://drive.google.com/file/d/${driveId}/preview`,
      src: null,
      providerLabel: 'Google Drive Video',
    };
  }

  // 3. Direct HTML5 video file
  if (HTML5_VIDEO_EXT_RE.test(parsed.pathname)) {
    return {
      kind: 'html5-video',
      safeHref: href,
      embedUrl: null,
      src: href,
      providerLabel: 'Direct Video (MP4 / WebM)',
    };
  }

  // 4. Non-embeddable external educational portal link
  return {
    kind: 'external',
    safeHref: href,
    embedUrl: null,
    src: null,
    providerLabel: parsed.hostname.replace(/^www\./i, ''),
  };
}

/**
 * Validates that an image URL is safe to render inside an <img> tag.
 */
export function isSafeImageUrl(rawUrl: string | undefined | null): boolean {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:')
  ) {
    return false;
  }
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  if (lower.startsWith('data:image/svg+xml')) {
    return false;
  }
  if (lower.startsWith('data:image/') || lower.startsWith('blob:')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
