import {
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Link2,
  Paperclip,
  Trash2,
  Upload,
} from 'lucide-react';
import { type ChangeEvent, useEffect, useId, useMemo, useState } from 'react';
import { toSafeResourceHref } from '../../utils/urlSafety';

export interface TaskProofAttachment {
  kind: 'link' | 'file';
  /** Safe validated http/https URL for link submissions */
  url?: string;
  /** Original file name for uploaded files */
  fileName?: string;
  /** MIME type for uploaded files */
  fileType?: string;
  /** Human-readable file size in bytes */
  fileSizeBytes?: number;
  /** Optional small image/audio data URL preview (capped to avoid quota bloat) */
  previewDataUrl?: string;
  /** Optional short pupil reflection note */
  note?: string;
  /** ISO timestamp when proof was attached */
  submittedAt: string;
}

interface TaskProofUploaderProps {
  storageKey: string;
  title?: string;
  subtitle?: string;
  requiredHint?: string;
  compact?: boolean;
  onProofChange?: (proof: TaskProofAttachment | null) => void;
}

const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB generous classroom limit
const MAX_INLINE_PREVIEW_BYTES = 900 * 1024; // 900 KB safe localStorage preview limit
const ALLOWED_EXTENSIONS = [
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.pdf',
  '.mp3',
  '.wav',
  '.m4a',
  '.mp4',
  '.sb3',
  '.hex',
  '.pptx',
  '.docx',
  '.xlsx',
  '.txt',
  '.svg',
];

function formatBytes(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readStoredProof(storageKey: string): TaskProofAttachment | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TaskProofAttachment;
    if (!parsed || (parsed.kind !== 'link' && parsed.kind !== 'file')) return null;
    if (parsed.kind === 'link' && parsed.url) {
      const safe = toSafeResourceHref(parsed.url);
      if (!safe) return null;
      return { ...parsed, url: safe };
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredProof(storageKey: string, value: TaskProofAttachment | null): void {
  try {
    if (typeof window === 'undefined') return;
    if (!value) {
      window.localStorage.removeItem(storageKey);
      return;
    }
    window.localStorage.setItem(storageKey, JSON.stringify(value));
  } catch {
    // Fallback without heavy inline preview if localStorage quota is tight
    try {
      if (value && value.previewDataUrl) {
        const slim: TaskProofAttachment = { ...value, previewDataUrl: undefined };
        window.localStorage.setItem(storageKey, JSON.stringify(slim));
      }
    } catch {
      // Ignore storage errors gracefully on locked-down devices
    }
  }
}

function normaliseWebUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return toSafeResourceHref(candidate);
}

export function TaskProofUploader({
  storageKey,
  title = 'Upload Your Work or Add a Link',
  subtitle = 'Share your Canva, Scratch, OneDrive, Google Drive or BandLab link — or upload a file/photo as proof.',
  requiredHint,
  compact = false,
  onProofChange,
}: TaskProofUploaderProps) {
  const fileInputId = useId();
  const [mode, setMode] = useState<'link' | 'file'>('link');
  const [proof, setProof] = useState<TaskProofAttachment | null>(() => readStoredProof(storageKey));
  const [linkDraft, setLinkDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const loaded = readStoredProof(storageKey);
    setProof(loaded);
    setLinkDraft(loaded?.kind === 'link' ? (loaded.url ?? '') : '');
    setNoteDraft(loaded?.note ?? '');
    setErrorMsg(null);
    onProofChange?.(loaded);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  const safeLinkHref = useMemo(
    () => (proof?.kind === 'link' && proof.url ? toSafeResourceHref(proof.url) : null),
    [proof]
  );

  const commitProof = (next: TaskProofAttachment | null) => {
    setProof(next);
    writeStoredProof(storageKey, next);
    onProofChange?.(next);
  };

  const handleSaveLink = () => {
    setErrorMsg(null);
    const normalised = normaliseWebUrl(linkDraft);
    if (!normalised) {
      setErrorMsg('Please paste a valid web link (for example https://scratch.mit.edu/... or https://www.canva.com/...).');
      return;
    }
    const next: TaskProofAttachment = {
      kind: 'link',
      url: normalised,
      ...(noteDraft.trim() ? { note: noteDraft.trim().slice(0, 240) } : {}),
      submittedAt: new Date().toISOString(),
    };
    commitProof(next);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const isAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!isAllowedExt && !file.type.startsWith('image/') && !file.type.startsWith('audio/')) {
      setErrorMsg(
        'That file type is not supported. Try an image (PNG/JPG), PDF, audio (MP3/WAV), video (MP4), Scratch (.sb3), micro:bit (.hex), or Office file.'
      );
      e.target.value = '';
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setErrorMsg('That file is larger than 8 MB. Please share a cloud link instead or upload a smaller photo/export.');
      e.target.value = '';
      return;
    }

    const baseRecord: TaskProofAttachment = {
      kind: 'file',
      fileName: file.name.slice(0, 140),
      fileType: file.type || 'application/octet-stream',
      fileSizeBytes: file.size,
      ...(noteDraft.trim() ? { note: noteDraft.trim().slice(0, 240) } : {}),
      submittedAt: new Date().toISOString(),
    };

    const shouldPreview =
      file.size <= MAX_INLINE_PREVIEW_BYTES &&
      (file.type.startsWith('image/') || file.type.startsWith('audio/'));

    if (!shouldPreview) {
      commitProof(baseRecord);
      e.target.value = '';
      return;
    }

    setBusy(true);
    const reader = new FileReader();
    reader.onload = () => {
      setBusy(false);
      const result = typeof reader.result === 'string' ? reader.result : undefined;
      commitProof({
        ...baseRecord,
        ...(result ? { previewDataUrl: result } : {}),
      });
      e.target.value = '';
    };
    reader.onerror = () => {
      setBusy(false);
      commitProof(baseRecord);
      e.target.value = '';
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className={`rounded-2xl border-2 border-dashed border-strand-systems/35 bg-white/95 dark:bg-slate-900/90 ${
        compact ? 'p-3.5 space-y-2.5' : 'p-4 space-y-3'
      } no-print`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-strand-systems/15 text-strand-systems-deep dark:bg-blue-500/25 dark:text-blue-200">
              <Paperclip className="h-4 w-4" aria-hidden="true" />
            </span>
            <p className="font-display text-sm font-extrabold text-ink-primary">{title}</p>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{subtitle}</p>
          {requiredHint && !proof && (
            <p className="mt-1 text-xs font-bold text-amber-800 dark:text-amber-300">
              {requiredHint}
            </p>
          )}
        </div>
        {proof && (
          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/70 px-2.5 py-1 text-xs font-extrabold text-emerald-800 dark:text-emerald-200 shrink-0">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Proof Saved
          </span>
        )}
      </div>

      {/* Mode Switcher — Symmetric min-h-[44px] */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            setMode('link');
            setErrorMsg(null);
          }}
          aria-pressed={mode === 'link'}
          className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border-2 px-3 text-xs sm:text-sm font-extrabold transition-all ${
            mode === 'link'
              ? 'border-blue-700 bg-blue-600 text-white shadow-xs dark:border-blue-400 dark:bg-blue-600 dark:text-white'
              : 'border-slate-300 bg-slate-50 text-slate-900 hover:border-blue-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100'
          }`}
        >
          <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Add Project Link</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('file');
            setErrorMsg(null);
          }}
          aria-pressed={mode === 'file'}
          className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border-2 px-3 text-xs sm:text-sm font-extrabold transition-all ${
            mode === 'file'
              ? 'border-emerald-700 bg-emerald-600 text-white shadow-xs dark:border-emerald-400 dark:bg-emerald-600 dark:text-white'
              : 'border-slate-300 bg-slate-50 text-slate-900 hover:border-emerald-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100'
          }`}
        >
          <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Upload File / Photo</span>
        </button>
      </div>

      {/* Optional short note */}
      <input
        type="text"
        value={noteDraft}
        onChange={(e) => setNoteDraft(e.target.value)}
        aria-label="Short note about your submitted work"
        placeholder="Short note (optional): e.g. I added intro music fade-out and sound effects"
        maxLength={240}
        className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 px-3 text-xs sm:text-sm text-ink-primary placeholder:text-slate-500 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
      />

      {mode === 'link' ? (
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="url"
            inputMode="url"
            value={linkDraft}
            onChange={(e) => setLinkDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSaveLink();
              }
            }}
            placeholder="https://www.canva.com/... or https://scratch.mit.edu/projects/..."
            aria-label="Project link URL"
            className="flex-1 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 text-xs sm:text-sm text-ink-primary placeholder:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
          <button
            type="button"
            onClick={handleSaveLink}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-blue-800 bg-blue-600 px-4 text-xs sm:text-sm font-extrabold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Save Link</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <input
            id={fileInputId}
            type="file"
            accept={ALLOWED_EXTENSIONS.join(',')}
            onChange={handleFileChange}
            className="sr-only"
          />
          <label
            htmlFor={fileInputId}
            className="flex-1 min-h-[44px] cursor-pointer inline-flex items-center justify-center gap-2 rounded-xl border-2 border-emerald-700 bg-emerald-600 px-4 text-xs sm:text-sm font-extrabold text-white hover:bg-emerald-700 transition-colors"
          >
            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{busy ? 'Attaching file…' : 'Choose File or Photo (max 8 MB)'}</span>
          </label>
          <span className="text-xs text-ink-secondary sm:max-w-[200px] leading-snug">
            PNG, JPG, PDF, MP3, WAV, MP4, .sb3, .hex, DOCX, PPTX
          </span>
        </div>
      )}

      {errorMsg && (
        <p
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 dark:border-red-700 dark:bg-red-950/60 px-3 py-2 text-xs font-semibold text-red-900 dark:text-red-200"
        >
          {errorMsg}
        </p>
      )}

      {/* Attached Proof Summary Card */}
      {proof && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50/85 dark:border-emerald-700 dark:bg-emerald-950/55 p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <FileCheck2
                className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-extrabold text-emerald-950 dark:text-emerald-100 truncate">
                  {proof.kind === 'link' ? 'Submitted Project Link' : proof.fileName || 'Uploaded File'}
                </p>
                <p className="text-xs text-emerald-900/80 dark:text-emerald-200/85 truncate">
                  {proof.kind === 'link'
                    ? proof.url
                    : `${formatBytes(proof.fileSizeBytes)} · Attached on this device`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {safeLinkHref && (
                <a
                  href={safeLinkHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] inline-flex items-center gap-1 rounded-xl border border-emerald-600 bg-white dark:bg-slate-900 px-3 text-xs font-extrabold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100"
                >
                  Open
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  commitProof(null);
                  setLinkDraft('');
                }}
                aria-label="Remove attached proof"
                className="min-h-[44px] inline-flex items-center justify-center gap-1 rounded-xl border border-red-300 bg-white dark:bg-slate-900 px-3 text-xs font-extrabold text-red-700 dark:text-red-300 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Remove</span>
              </button>
            </div>
          </div>

          {proof.note && (
            <p className="text-xs font-medium text-emerald-950 dark:text-emerald-100">
              Note: {proof.note}
            </p>
          )}

          {proof.previewDataUrl && proof.fileType?.startsWith('image/') && (
            <img
              src={proof.previewDataUrl}
              alt={proof.fileName || 'Uploaded proof preview'}
              className="max-h-40 w-auto rounded-lg border border-emerald-300 object-contain bg-white"
            />
          )}

          {proof.previewDataUrl && proof.fileType?.startsWith('audio/') && (
            <audio controls src={proof.previewDataUrl} className="w-full h-9" />
          )}
        </div>
      )}
    </div>
  );
}
