import { CheckCircle2, Paperclip, Send, Sparkles, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import {
  SAFE_STUDENT_UPLOAD_EXTENSIONS,
  uploadPupilWorkFileToDrive,
  validateUploadFile,
} from '../../services/googleDriveService';
import type { Student } from '../../types/afl';
import { PUPIL_REFLECTION_CHIPS } from '../../utils/phase4ClassroomEngine';

interface QuickSubmitWorkBarProps {
  student: Student;
  unitId: string;
  lessonId: string;
  lessonTitle: string;
  toolName: string;
  snapshotDataUrl?: string;
}

export function QuickSubmitWorkBar({
  student,
  unitId,
  lessonId,
  lessonTitle,
  toolName,
  snapshotDataUrl,
}: QuickSubmitWorkBarProps) {
  const db = useAfLDatabase();
  const teacherName = db.settings.teacherProfile?.displayName?.trim() || 'your teacher';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedChip, setSelectedChip] = useState<string>(PUPIL_REFLECTION_CHIPS[0]);
  const [customNote, setCustomNote] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);

  const clearFile = () => {
    setSelectedFile(null);
    setFileError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileChange = (file: File | null) => {
    setFileError(null);
    setUploadNotice(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const check = validateUploadFile(file, 'student');
    if (!check.valid) {
      setSelectedFile(null);
      setFileError(check.error || 'This file cannot be uploaded.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setSelectedFile(file);
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setFileError(null);
    setUploadNotice(null);

    let fileMeta: {
      fileName?: string;
      fileMimeType?: string;
      fileSizeBytes?: number;
      fileDriveUrl?: string;
      fileDriveId?: string;
    } = {};

    try {
      if (selectedFile) {
        const uploaded = await uploadPupilWorkFileToDrive({
          file: selectedFile,
          studentCode: student.code,
          className: student.className,
          lessonId,
        });
        if (uploaded.ok) {
          fileMeta = {
            fileName: uploaded.fileName,
            fileMimeType: uploaded.mimeType,
            fileSizeBytes: uploaded.sizeBytes,
            fileDriveUrl: uploaded.webViewLink,
            fileDriveId: uploaded.driveFileId,
          };
        } else if (uploaded.localFallback) {
          fileMeta = {
            fileName: uploaded.fileName,
            fileMimeType: uploaded.mimeType,
            fileSizeBytes: uploaded.sizeBytes,
          };
          setUploadNotice('Sent your note and file name (Drive upload is available on the live school server).');
        } else {
          setFileError(uploaded.error || 'Could not upload your file. Please try again.');
          setSubmitting(false);
          return;
        }
      }

      const reflection = customNote.trim()
        ? `${selectedChip} — ${customNote.trim()}`
        : selectedChip;
      dataService.submitPupilWorkSnapshot({
        student,
        unitId,
        lessonId,
        lessonTitle,
        toolName,
        reflection,
        ...(snapshotDataUrl ? { snapshotDataUrl } : {}),
        ...fileMeta,
      });
      setSubmittedAt(
        new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date())
      );
      setCustomNote('');
      clearFile();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border-2 border-[#0F8B6D]/35 bg-[#ECFBF6]/75 p-3.5 sm:p-4 space-y-2.5 no-print">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#0F8B6D] shrink-0" />
          <span className="font-display text-xs sm:text-sm font-extrabold text-[#111827]">
            Finished in {toolName}? Send your work to {teacherName}!
          </span>
        </div>
        {submittedAt && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#0F8B6D] px-2.5 py-0.5 text-[11px] font-extrabold text-white">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Sent at {submittedAt} (+15 Score!)
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {PUPIL_REFLECTION_CHIPS.map((chip) => {
          const active = selectedChip === chip;
          return (
            <button
              key={chip}
              type="button"
              onClick={() => setSelectedChip(chip)}
              className={`rounded-xl border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                active
                  ? 'border-[#0F8B6D] bg-[#0F8B6D] text-white'
                  : 'border-emerald-200 bg-white text-slate-700 hover:border-[#0F8B6D]'
              }`}
            >
              {chip}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          type="text"
          value={customNote}
          onChange={(e) => setCustomNote(e.target.value)}
          maxLength={140}
          placeholder={`Optional: Tell ${teacherName} one thing you made...`}
          className="studio-input flex-1 bg-white py-2 px-3 text-xs min-h-[42px]"
        />
        <input
          ref={fileInputRef}
          type="file"
          accept={SAFE_STUDENT_UPLOAD_EXTENSIONS.join(',')}
          className="hidden"
          onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={submitting}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-emerald-300 bg-white px-3 py-2 text-xs font-extrabold text-emerald-900 hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0 min-h-[42px]"
          title="Attach Scratch (.sb3), micro:bit (.hex), PDF, photo, or document (max 5 MB)"
        >
          <Paperclip className="h-3.5 w-3.5" />
          Attach File
        </button>
        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={submitting}
          className="tap-bouncy inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F8B6D] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#0B6650] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 min-h-[42px]"
        >
          <Send className="h-3.5 w-3.5" />
          {submitting ? 'Sending...' : 'Send Work (+15 Score)'}
        </button>
      </div>

      {selectedFile && (
        <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-950">
          <Paperclip className="h-3.5 w-3.5 text-[#0F8B6D]" />
          <span className="truncate max-w-[220px]">{selectedFile.name}</span>
          <span className="font-mono text-[10px] text-slate-500">
            ({(selectedFile.size / 1024).toFixed(0)} KB)
          </span>
          <button
            type="button"
            onClick={clearFile}
            className="rounded-full p-0.5 text-slate-500 hover:bg-slate-100 hover:text-[#B2361F]"
            aria-label="Remove attached file"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {fileError && (
        <p className="rounded-lg border border-red-200 bg-[#FFF1EE] px-3 py-1.5 text-[11px] font-bold text-[#B2361F]">
          {fileError}
        </p>
      )}
      {uploadNotice && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-900">
          {uploadNotice}
        </p>
      )}
    </div>
  );
}
