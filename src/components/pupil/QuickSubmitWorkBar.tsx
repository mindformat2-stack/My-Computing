import {
  CheckCircle2,
  CloudUpload,
  ExternalLink,
  Loader2,
  Mic,
  MicOff,
  Paperclip,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { dataService, useAfLSelector } from '../../services/dataService';
import {
  SAFE_STUDENT_UPLOAD_EXTENSIONS,
  uploadPupilWorkFileToDrive,
  validateUploadFile,
} from '../../services/googleDriveService';
import type { Student } from '../../types/afl';
import { getUnitSinglePointRubric } from '../../utils/pedagogyUpgradesEngine';
import { PUPIL_REFLECTION_CHIPS } from '../../utils/phase4ClassroomEngine';

const MAX_VOICE_NOTE_DATA_URL_LEN = 240_000;
const MAX_VOICE_NOTE_SECONDS = 30;
const METER_BARS = 14;

function extensionForAudioMime(mime: string): string {
  const lower = mime.toLowerCase();
  if (lower.includes('mp4') || lower.includes('m4a')) return '.m4a';
  if (lower.includes('ogg')) return '.ogg';
  if (lower.includes('wav')) return '.wav';
  if (lower.includes('mpeg') || lower.includes('mp3')) return '.mp3';
  return '.webm';
}

function describeMicError(err: unknown): string {
  const name = err instanceof DOMException || err instanceof Error ? err.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return 'Microphone permission was not granted. Click the microphone/lock icon in your browser address bar or enable Microphone in your operating system settings, then tap Record Audio again.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone was found on this device. Connect a microphone or headset and try again.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Your microphone is busy in another app. Close the other app and try again.';
  }
  return 'Could not start the microphone. Check your device microphone permission and try again.';
}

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
  const teacherProfile = useAfLSelector((d) => d.settings.teacherProfile);
  const units = useAfLSelector((d) => d.units);
  const teacherName = teacherProfile?.displayName?.trim() || 'your teacher';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterFrameRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);

  const unit = useMemo(
    () => units.find((u) => u.id === unitId) ?? null,
    [units, unitId]
  );
  const rubricCriteria = useMemo(() => getUnitSinglePointRubric(unit), [unit]);

  const [selectedChip, setSelectedChip] = useState<string>(PUPIL_REFLECTION_CHIPS[0]);
  const [customNote, setCustomNote] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);
  const [lastUploadedAudioDriveUrl, setLastUploadedAudioDriveUrl] = useState<string | null>(null);

  // Audio Recorder state with OS permission & Google Drive upload
  const canRecordAudio =
    typeof window !== 'undefined' &&
    typeof window.MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia);
  const [requestingMic, setRequestingMic] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [voiceBlob, setVoiceBlob] = useState<Blob | null>(null);
  const [voiceMime, setVoiceMime] = useState<string>('audio/webm');
  const [voicePreviewUrl, setVoicePreviewUrl] = useState<string | null>(null);
  const [voiceNoteDataUrl, setVoiceNoteDataUrl] = useState<string | undefined>(undefined);
  const [voiceNoteDurationSec, setVoiceNoteDurationSec] = useState<number>(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const cleanupAudioMeter = () => {
    if (meterFrameRef.current !== null) {
      window.cancelAnimationFrame(meterFrameRef.current);
      meterFrameRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  };

  const stopRecordingCleanup = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    cleanupAudioMeter();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setRecording(false);
  };

  useEffect(() => {
    return () => {
      try {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          recorderRef.current.stop();
        }
      } catch {
        // Ignore teardown errors
      }
      stopRecordingCleanup();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (voicePreviewUrl) URL.revokeObjectURL(voicePreviewUrl);
    };
  }, [voicePreviewUrl]);

  const stopVoiceRecording = () => {
    try {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    } catch {
      stopRecordingCleanup();
    }
  };

  const clearVoiceNote = () => {
    if (voicePreviewUrl) URL.revokeObjectURL(voicePreviewUrl);
    setVoicePreviewUrl(null);
    setVoiceBlob(null);
    setVoiceNoteDataUrl(undefined);
    setVoiceNoteDurationSec(0);
    setVoiceError(null);
  };

  const startVoiceRecording = async () => {
    setVoiceError(null);
    setUploadNotice(null);
    clearVoiceNote();
    if (!canRecordAudio) {
      setVoiceError('Audio recording is not available in this browser.');
      return;
    }
    setRequestingMic(true);
    try {
      // Requests microphone access directly from the browser / operating system
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      // Live audio level meter
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          audioCtxRef.current = ctx;
          const samples = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            analyser.getByteTimeDomainData(samples);
            let sumSq = 0;
            for (let i = 0; i < samples.length; i += 1) {
              const norm = (samples[i] - 128) / 128;
              sumSq += norm * norm;
            }
            setAudioLevel(Math.min(1, Math.sqrt(sumSq / samples.length) * 4.5));
            meterFrameRef.current = window.requestAnimationFrame(tick);
          };
          meterFrameRef.current = window.requestAnimationFrame(tick);
        }
      } catch {
        // Optional visual level meter
      }

      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')
              ? 'audio/ogg;codecs=opus'
              : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime, audioBitsPerSecond: 32_000 })
        : new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const elapsed = Math.min(
          MAX_VOICE_NOTE_SECONDS,
          Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
        );
        const resolvedMime = (recorder.mimeType || preferredMime || 'audio/webm').split(';')[0];
        stopRecordingCleanup();
        const blob = new Blob(chunks, { type: resolvedMime });
        setVoiceBlob(blob);
        setVoiceMime(resolvedMime);
        setVoiceNoteDurationSec(elapsed);
        setVoicePreviewUrl(URL.createObjectURL(blob));

        const reader = new FileReader();
        reader.onloadend = () => {
          const result = typeof reader.result === 'string' ? reader.result : '';
          if (result.startsWith('data:audio/') && result.length <= MAX_VOICE_NOTE_DATA_URL_LEN) {
            setVoiceNoteDataUrl(result);
          } else {
            setVoiceNoteDataUrl(undefined);
          }
        };
        reader.readAsDataURL(blob);
      };
      startedAtRef.current = Date.now();
      setRecordSeconds(0);
      setRecording(true);
      recorderRef.current = recorder;
      recorder.start(250);
      timerRef.current = window.setInterval(() => {
        const sec = Math.round((Date.now() - startedAtRef.current) / 1000);
        setRecordSeconds(Math.min(MAX_VOICE_NOTE_SECONDS, sec));
        if (sec >= MAX_VOICE_NOTE_SECONDS) {
          stopVoiceRecording();
        }
      }, 250);
    } catch (err) {
      stopRecordingCleanup();
      setVoiceError(describeMicError(err));
    } finally {
      setRequestingMic(false);
    }
  };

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
    setVoiceError(null);
    setUploadNotice(null);
    setLastUploadedAudioDriveUrl(null);

    let fileMeta: {
      fileName?: string;
      fileMimeType?: string;
      fileSizeBytes?: number;
      fileDriveUrl?: string;
      fileDriveId?: string;
    } = {};

    let voiceDriveMeta: {
      voiceNoteDriveUrl?: string;
      voiceNoteDriveId?: string;
      voiceNoteFileName?: string;
    } = {};

    const notices: string[] = [];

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
          if (uploaded.studentFolderName) {
            const destLabel =
              uploaded.storageBackend === 'server' ? 'School Storage' : 'your Google Drive folder';
            notices.push(`File uploaded to ${destLabel} (${uploaded.studentFolderName}).`);
          }
        } else if (uploaded.localFallback) {
          fileMeta = {
            fileName: uploaded.fileName,
            fileMimeType: uploaded.mimeType,
            fileSizeBytes: uploaded.sizeBytes,
          };
          notices.push('Sent your note and file name (Drive upload is active on the live school server).');
        } else {
          setFileError(uploaded.error || 'Could not upload your file. Please try again.');
          setSubmitting(false);
          return;
        }
      }

      // Upload recorded student audio directly to the student's work folder on Google Drive
      if (voiceBlob) {
        const ext = extensionForAudioMime(voiceMime);
        const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const audioFileName = `voice-explanation_${stamp}${ext}`;
        const audioFile = new File([voiceBlob], audioFileName, { type: voiceMime });
        const uploadedAudio = await uploadPupilWorkFileToDrive({
          file: audioFile,
          studentCode: student.code,
          className: student.className,
          lessonId,
        });
        if (uploadedAudio.ok) {
          voiceDriveMeta = {
            voiceNoteDriveUrl: uploadedAudio.webViewLink,
            voiceNoteDriveId: uploadedAudio.driveFileId,
            voiceNoteFileName: uploadedAudio.fileName,
          };
          if (uploadedAudio.webViewLink) {
            setLastUploadedAudioDriveUrl(uploadedAudio.webViewLink);
          }
          const audioDestLabel =
            uploadedAudio.storageBackend === 'server'
              ? 'School Storage'
              : 'your Google Drive work folder';
          notices.push(
            `Recorded audio uploaded to ${audioDestLabel}${
              uploadedAudio.studentFolderName ? ` (${uploadedAudio.studentFolderName})` : ''
            }.`
          );
        } else if (uploadedAudio.localFallback) {
          notices.push('Audio note attached locally (Google Drive upload is active on the live school server).');
        } else if (!voiceNoteDataUrl) {
          setVoiceError(uploadedAudio.error || 'Could not upload your audio recording. Please try again.');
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
        ...(voiceNoteDataUrl && !voiceDriveMeta.voiceNoteDriveUrl ? { voiceNoteDataUrl } : {}),
        ...(voiceBlob ? { voiceNoteDurationSec } : {}),
        ...voiceDriveMeta,
        ...fileMeta,
      });

      if (notices.length > 0) {
        setUploadNotice(notices.join(' '));
      }
      setSubmittedAt(
        new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date())
      );
      setCustomNote('');
      clearFile();
      clearVoiceNote();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border-2 border-strand-programming/35 bg-strand-programming-tint/75 p-3.5 sm:p-4 space-y-2.5 no-print">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-strand-programming shrink-0" />
          <span className="font-display text-xs sm:text-sm font-extrabold text-ink-primary">
            Finished in {toolName}? Send your work to {teacherName}!
          </span>
        </div>
        {submittedAt && (
          <span className="inline-flex items-center gap-1 rounded-full bg-strand-programming px-2.5 py-0.5 text-xs font-extrabold text-white">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Sent at {submittedAt} (+15 Score!)
          </span>
        )}
      </div>

      {/* 3-Criterion Single-Point Practical Rubric (visible to pupils before submitting) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
        {rubricCriteria.map((c) => (
          <div
            key={c.key}
            className="rounded-xl border border-emerald-200/80 bg-white/85 px-2.5 py-1.5 text-xs"
          >
            <p className="font-extrabold text-strand-programming-deep">{c.shortLabel}</p>
            <p className="text-slate-600 leading-snug">{c.pupilPrompt}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {PUPIL_REFLECTION_CHIPS.map((chip) => {
          const active = selectedChip === chip;
          return (
            <button
              key={chip}
              type="button"
              onClick={() => setSelectedChip(chip)}
              className={`rounded-xl border px-2.5 py-1 text-xs font-bold transition-colors ${
                active
                  ? 'border-strand-programming bg-strand-programming text-white'
                  : 'border-emerald-200 bg-white text-slate-700 hover:border-strand-programming'
              }`}
            >
              {chip}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input aria-label="Custom Note"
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
        {canRecordAudio && (
          <button
            type="button"
            onClick={() => (recording ? stopVoiceRecording() : void startVoiceRecording())}
            disabled={submitting || requestingMic}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 min-h-[42px] ${
              recording
                ? 'border-strand-media-deep bg-strand-media-deep text-white'
                : 'border-strand-systems/35 bg-white text-strand-systems-deep hover:bg-strand-systems-tint'
            }`}
            title="Allow microphone access, record audio, and upload it to your Google Drive work folder"
          >
            {requestingMic ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : recording ? (
              <Square className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Mic className="h-3.5 w-3.5" />
            )}
            {requestingMic
              ? 'Allow Mic…'
              : recording
                ? `Stop (${recordSeconds}s / ${MAX_VOICE_NOTE_SECONDS}s)`
                : 'Record Audio'}
          </button>
        )}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={submitting}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-emerald-300 bg-white px-3 py-2 text-xs font-extrabold text-emerald-900 hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0 min-h-[42px]"
          title="Attach Scratch (.sb3), micro:bit (.hex), audio, PDF, photo, or document (max 5 MB)"
        >
          <Paperclip className="h-3.5 w-3.5" />
          Attach File
        </button>
        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={submitting || recording}
          className="tap-bouncy inline-flex items-center justify-center gap-1.5 rounded-xl bg-strand-programming px-4 py-2 text-xs font-extrabold text-white hover:bg-strand-programming-deep disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 min-h-[42px]"
        >
          <Send className="h-3.5 w-3.5" />
          {submitting ? 'Uploading…' : 'Send Work (+15 Score)'}
        </button>
      </div>

      {/* Live Audio Recorder Deck */}
      {recording && (
        <div className="rounded-xl border-2 border-strand-media/45 bg-white p-3 space-y-2 shadow-2xs">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-2 font-extrabold text-strand-media-deep">
              <span className="h-2.5 w-2.5 rounded-full bg-strand-media animate-pulse" />
              Recording Audio… Will upload to your Google Drive work folder
            </span>
            <span className="font-mono font-extrabold text-ink-primary tabular-nums">
              {String(recordSeconds).padStart(2, '0')}s / {MAX_VOICE_NOTE_SECONDS}s
            </span>
          </div>
          <div className="flex h-9 items-end justify-center gap-1 rounded-lg border border-slate-200 bg-canvas px-3 py-1">
            {Array.from({ length: METER_BARS }).map((_, idx) => {
              const centerBoost = 1 - Math.abs(idx - (METER_BARS - 1) / 2) / (METER_BARS / 1.8);
              const barPct = Math.max(14, Math.min(100, Math.round(audioLevel * 115 * centerBoost + 14)));
              return (
                <span
                  key={idx}
                  className="w-1.5 rounded-full bg-strand-media transition-all duration-75"
                  style={{ height: `${barPct}%` }}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Recorded Audio Playback Preview */}
      {voicePreviewUrl && !recording && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-strand-systems/30 bg-white px-3 py-2 text-xs font-bold text-strand-systems-deep">
          <CloudUpload className="h-4 w-4 text-strand-systems shrink-0" />
          <span>Audio Ready ({voiceNoteDurationSec}s · uploads to your Google Drive folder on Send)</span>
          <audio controls src={voicePreviewUrl} className="h-8 max-w-[230px]" />
          <button
            type="button"
            onClick={() => void startVoiceRecording()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-canvas px-2 py-1 text-xs font-bold text-ink-secondary hover:bg-slate-100"
          >
            <RotateCcw className="h-3 w-3" />
            Re-record
          </button>
          <button
            type="button"
            onClick={clearVoiceNote}
            className="rounded-full p-1 text-slate-500 hover:bg-slate-100 hover:text-strand-media-deep"
            aria-label="Remove voice note"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {voiceError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-strand-media-tint px-3 py-2 text-xs font-bold text-strand-media-deep"
        >
          <MicOff className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{voiceError}</span>
        </div>
      )}

      {selectedFile && (
        <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-950">
          <Paperclip className="h-3.5 w-3.5 text-strand-programming" />
          <span className="truncate max-w-[220px]">{selectedFile.name}</span>
          <span className="font-mono text-xs text-slate-500">
            ({(selectedFile.size / 1024).toFixed(0)} KB)
          </span>
          <button
            type="button"
            onClick={clearFile}
            className="rounded-full p-0.5 text-slate-500 hover:bg-slate-100 hover:text-strand-media-deep"
            aria-label="Remove attached file"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {fileError && (
        <p className="rounded-lg border border-red-200 bg-strand-media-tint px-3 py-1.5 text-xs font-bold text-strand-media-deep">
          {fileError}
        </p>
      )}
      {uploadNotice && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-strand-programming/35 bg-white px-3 py-2 text-xs font-bold text-strand-programming-deep">
          <span>{uploadNotice}</span>
          {lastUploadedAudioDriveUrl && (
            <a
              href={lastUploadedAudioDriveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-strand-systems/30 bg-strand-systems-tint px-2 py-0.5 text-xs font-extrabold text-strand-systems-deep hover:underline"
            >
              <ExternalLink className="h-3 w-3" />
              Open in Drive
            </a>
          )}
        </div>
      )}
    </div>
  );
}
