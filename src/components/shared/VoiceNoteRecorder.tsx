import {
  CheckCircle2,
  CloudUpload,
  ExternalLink,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Save,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { dataService, useAfLSelector } from '../../services/dataService';
import { uploadPupilWorkFileToDrive } from '../../services/googleDriveService';
import { magicSoundFx } from '../../utils/magicSoundFx';

interface VoiceNoteRecorderProps {
  studentCode: string;
  className: string;
  lessonId?: string;
  authorRole: 'teacher' | 'pupil';
  authorName: string;
  heading?: string;
  allowRecord?: boolean;
}

const MAX_SECONDS = 30;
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
    return 'Microphone permission was not granted. Click the microphone/lock icon in your browser address bar or allow Microphone in your device settings, then tap Record again.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone was detected on this device. Connect a headset or microphone and try again.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Your microphone is currently in use by another app. Close the other app and try again.';
  }
  return 'Could not access the microphone. Check your operating system microphone permission and try again.';
}

export function VoiceNoteRecorder({
  studentCode,
  className,
  lessonId,
  authorRole,
  authorName,
  heading,
  allowRecord = true,
}: VoiceNoteRecorderProps) {
  const allVoiceNotes = useAfLSelector((db) => db.settings.schedule.voiceNotes);
  const [recording, setRecording] = useState(false);
  const [requestingMic, setRequestingMic] = useState(false);
  const [micPermissionState, setMicPermissionState] = useState<'unknown' | 'prompt' | 'granted' | 'denied'>('unknown');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [draftAudioUrl, setDraftAudioUrl] = useState<string | null>(null);
  const [draftPreviewUrl, setDraftPreviewUrl] = useState<string | null>(null);
  const [draftBlob, setDraftBlob] = useState<Blob | null>(null);
  const [draftMime, setDraftMime] = useState<string>('audio/webm');
  const [draftDuration, setDraftDuration] = useState<number>(0);
  const [label, setLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<'info' | 'success' | 'error'>('info');
  const [silentLabMode, setSilentLabMode] = useState<boolean>(() =>
    magicSoundFx.isTeacherSilentLab()
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterFrameRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);
  const mountedRef = useRef(true);
  const draftPreviewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    const syncSilentLab = () => {
      const silent = magicSoundFx.isTeacherSilentLab();
      setSilentLabMode(silent);
      if (silent && containerRef.current) {
        containerRef.current.querySelectorAll('audio').forEach((el) => {
          el.pause();
          el.muted = true;
        });
      }
    };
    syncSilentLab();
    return magicSoundFx.subscribe(syncSilentLab);
  }, []);

  useEffect(() => {
    draftPreviewUrlRef.current = draftPreviewUrl;
  }, [draftPreviewUrl]);

  const notes = useMemo(
    () =>
      (allVoiceNotes ?? []).filter(
        (n) => n.studentCode === studentCode && (!lessonId || !n.lessonId || n.lessonId === lessonId)
      ),
    [allVoiceNotes, studentCode, lessonId]
  );

  // Check current OS/browser microphone permission status when supported
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return;
    let cancelled = false;
    navigator.permissions
      .query({ name: 'microphone' as PermissionName })
      .then((status) => {
        if (cancelled) return;
        setMicPermissionState(status.state as 'prompt' | 'granted' | 'denied');
        status.onchange = () => {
          if (!cancelled) {
            setMicPermissionState(status.state as 'prompt' | 'granted' | 'denied');
          }
        };
      })
      .catch(() => {
        // Safari/older browsers may not support permissions.query('microphone')
      });
    return () => {
      cancelled = true;
    };
  }, []);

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

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    cleanupAudioMeter();
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setRecording(false);
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore recorder teardown errors
        }
      }
      cleanupAudioMeter();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (draftPreviewUrlRef.current) {
        URL.revokeObjectURL(draftPreviewUrlRef.current);
        draftPreviewUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (draftPreviewUrl) URL.revokeObjectURL(draftPreviewUrl);
    };
  }, [draftPreviewUrl]);

  const clearDraft = () => {
    if (draftPreviewUrl) URL.revokeObjectURL(draftPreviewUrl);
    setDraftPreviewUrl(null);
    setDraftAudioUrl(null);
    setDraftBlob(null);
    setDraftDuration(0);
    setLabel('');
  };

  const startRecording = async () => {
    setStatusMsg(null);
    clearDraft();
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setStatusTone('error');
      setStatusMsg('Microphone recording is not supported in this browser.');
      return;
    }

    setRequestingMic(true);
    try {
      // Triggers the OS / browser microphone permission dialog if not yet granted
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (!mountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      setMicPermissionState('granted');
      streamRef.current = stream;

      // Live audio waveform level monitor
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
          const tickLevel = () => {
            analyser.getByteTimeDomainData(samples);
            let sumSq = 0;
            for (let i = 0; i < samples.length; i += 1) {
              const norm = (samples[i] - 128) / 128;
              sumSq += norm * norm;
            }
            const rms = Math.sqrt(sumSq / samples.length);
            setAudioLevel(Math.min(1, rms * 4.5));
            meterFrameRef.current = window.requestAnimationFrame(tickLevel);
          };
          meterFrameRef.current = window.requestAnimationFrame(tickLevel);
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

      const recorder = new MediaRecorder(stream, {
        ...(preferredMime ? { mimeType: preferredMime } : {}),
        audioBitsPerSecond: 32_000,
      });
      recorderRef.current = recorder;
      chunksRef.current = [];
      startedAtRef.current = Date.now();
      setElapsedSeconds(0);
      setRecording(true);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        if (!mountedRef.current) return;
        const mime = (recorder.mimeType || preferredMime || 'audio/webm').split(';')[0];
        const blob = new Blob(chunksRef.current, { type: mime });
        const duration = Math.max(
          1,
          Math.min(MAX_SECONDS, Math.round((Date.now() - startedAtRef.current) / 1000))
        );
        const objectUrl = URL.createObjectURL(blob);
        setDraftBlob(blob);
        setDraftMime(mime);
        setDraftDuration(duration);
        setDraftPreviewUrl(objectUrl);

        const reader = new FileReader();
        reader.onloadend = () => {
          if (!mountedRef.current) return;
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (dataUrl.startsWith('data:audio/') && dataUrl.length <= 320_000) {
            setDraftAudioUrl(dataUrl);
          } else {
            setDraftAudioUrl(null);
            if (dataUrl.length > 320_000) {
              setStatusTone(authorRole === 'teacher' ? 'error' : 'info');
              setStatusMsg(
                authorRole === 'teacher'
                  ? 'Recording exceeds the 320 KB inline audio limit. Please record a shorter clip (under ~25 seconds).'
                  : 'Clip exceeds the 320 KB inline cache limit and will save via Google Drive upload.'
              );
            }
          }
        };
        reader.readAsDataURL(blob);
      };

      recorder.start(250);
      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setElapsedSeconds(Math.min(MAX_SECONDS, elapsed));
        if (elapsed >= MAX_SECONDS) {
          stopRecording();
        }
      }, 250);
    } catch (err) {
      setMicPermissionState('denied');
      setStatusTone('error');
      setStatusMsg(describeMicError(err));
      setRecording(false);
    } finally {
      setRequestingMic(false);
    }
  };

  const handleSave = async () => {
    if (!draftBlob || saving) return;
    setSaving(true);
    setStatusMsg(null);

    try {
      let driveUrl: string | undefined;
      let driveFileId: string | undefined;
      let driveFolderName: string | undefined;
      let driveFallbackNote: string | null = null;

      // Upload student recordings directly to the student's work folder on Google Drive
      if (authorRole === 'pupil') {
        const ext = extensionForAudioMime(draftMime);
        const slugTitle = (label.trim() || 'audio-reflection')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 36);
        const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const audioFile = new File(
          [draftBlob],
          `${slugTitle || 'audio-reflection'}_${stamp}${ext}`,
          { type: draftMime }
        );
        const uploaded = await uploadPupilWorkFileToDrive({
          file: audioFile,
          studentCode,
          className,
          lessonId: lessonId || 'voice-reflection',
        });
        if (uploaded.ok) {
          driveUrl = uploaded.webViewLink;
          driveFileId = uploaded.driveFileId;
          driveFolderName = uploaded.studentFolderName;
        } else if (uploaded.localFallback) {
          driveFallbackNote = 'Saved to your lesson log (Google Drive sync activates on the live school server).';
        } else if (!draftAudioUrl) {
          setStatusTone('error');
          setStatusMsg(uploaded.error || 'Could not upload audio recording to Google Drive.');
          setSaving(false);
          return;
        }
      }

      const res = dataService.saveVoiceNote({
        studentCode,
        className,
        lessonId,
        authorRole,
        authorName,
        label:
          label.trim() ||
          (authorRole === 'teacher' ? 'Teacher Spoken Feedback' : 'My Audio Reflection'),
        mimeType: draftMime,
        durationSec: draftDuration || 5,
        audioDataUrl: driveUrl ? '' : (draftAudioUrl || ''),
        ...(driveUrl ? { driveUrl } : {}),
        ...(driveFileId ? { driveFileId } : {}),
        ...(driveFolderName ? { driveFolderName } : {}),
      });
      if (!res.ok) {
        setStatusTone('error');
        setStatusMsg(res.error || 'Could not save voice note.');
        return;
      }
      clearDraft();
      setStatusTone('success');
      setStatusMsg(
        driveUrl
          ? `Recorded audio uploaded to your Google Drive work folder${driveFolderName ? ` (${driveFolderName})` : ''}!`
          : driveFallbackNote || 'Voice note saved!'
      );
      window.setTimeout(() => setStatusMsg(null), 5000);
    } finally {
      setSaving(false);
    }
  };

  const remainingSeconds = Math.max(0, MAX_SECONDS - elapsedSeconds);

  return (
    <div ref={containerRef} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-canvas/85 dark:bg-slate-900/90 p-4 space-y-3">
      {silentLabMode && (
        <div
          role="status"
          className="rounded-xl border border-strand-data/40 bg-strand-data-tint px-3 py-2 text-xs font-bold text-strand-data-deep"
        >
          Silent Lab Mode is active — classroom audio playback is muted by the teacher.
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-strand-programming-deep">
            <Volume2 className="h-3.5 w-3.5" />
            {heading ||
              (authorRole === 'teacher'
                ? 'Spoken Voice Feedback'
                : 'Audio Recorder & Voice Reflections')}
          </span>
          {authorRole === 'pupil' && (
            <p className="text-xs text-ink-secondary">
              Recorded audio is saved directly to your student work folder on Google Drive.
            </p>
          )}
        </div>

        {allowRecord && (
          <div className="flex items-center gap-2">
            {recording ? (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-strand-media px-3.5 py-1.5 text-xs font-extrabold text-white shadow-xs"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop Recording ({elapsedSeconds}s / {MAX_SECONDS}s)
              </button>
            ) : (
              <button
                type="button"
                disabled={requestingMic || saving}
                onClick={() => void startRecording()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-strand-programming/45 bg-strand-programming-tint dark:bg-emerald-950/60 px-3.5 py-1.5 text-xs font-extrabold text-strand-programming-deep dark:text-emerald-200 hover:bg-strand-programming hover:text-white transition-colors disabled:opacity-60"
              >
                {requestingMic ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Mic className="h-3.5 w-3.5" />
                )}
                {requestingMic
                  ? 'Requesting Mic Permission…'
                  : micPermissionState === 'granted'
                    ? 'Record Audio'
                    : 'Allow Mic & Record'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Live Visual Audio Recorder Deck */}
      {recording && (
        <div className="rounded-xl border-2 border-strand-media/45 bg-white dark:bg-slate-800 p-3.5 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-2 font-extrabold text-strand-media-deep dark:text-rose-300">
              <span className="h-2.5 w-2.5 rounded-full bg-strand-media animate-pulse" />
              Recording Audio… Speak clearly into your microphone
            </span>
            <span className="font-mono font-extrabold text-ink-primary dark:text-slate-100 tabular-nums">
              {String(elapsedSeconds).padStart(2, '0')}s · {remainingSeconds}s left
            </span>
          </div>

          {/* Animated Live Input Level Bars */}
          <div
            aria-label="Live microphone input level"
            className="flex h-10 items-end justify-center gap-1 rounded-lg bg-canvas dark:bg-slate-900 px-3 py-1.5 border border-slate-200 dark:border-slate-700"
          >
            {Array.from({ length: METER_BARS }).map((_, idx) => {
              const centerBoost = 1 - Math.abs(idx - (METER_BARS - 1) / 2) / (METER_BARS / 1.8);
              const barPct = Math.max(14, Math.min(100, Math.round((audioLevel * 115 * centerBoost) + 14)));
              return (
                <span
                  key={idx}
                  className="w-1.5 rounded-full bg-strand-media transition-all duration-75"
                  style={{ height: `${barPct}%` }}
                />
              );
            })}
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-strand-media transition-all duration-200"
              style={{ width: `${Math.min(100, Math.round((elapsedSeconds / MAX_SECONDS) * 100))}%` }}
            />
          </div>
        </div>
      )}

      {statusMsg && (
        <div
          role={statusTone === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-3 py-2 text-xs font-bold flex items-start gap-2 ${
            statusTone === 'error'
              ? 'border-strand-media/35 bg-strand-media-tint text-strand-media-deep'
              : statusTone === 'success'
                ? 'border-strand-programming/35 bg-strand-programming-tint text-strand-programming-deep'
                : 'border-strand-systems/30 bg-strand-systems-tint text-strand-systems-deep'
          }`}
        >
          {statusTone === 'error' ? (
            <MicOff className="h-4 w-4 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          )}
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Recorded Draft Preview + Upload to Google Drive */}
      {draftPreviewUrl && (
        <div className="rounded-xl border-2 border-strand-programming/35 bg-white dark:bg-slate-800 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-strand-programming-deep dark:text-emerald-300">
              <Mic className="h-3.5 w-3.5" />
              Recorded Clip Ready ({draftDuration}s)
            </span>
            <button
              type="button"
              disabled={saving}
              onClick={() => void startRecording()}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-600 bg-canvas dark:bg-slate-900 px-2.5 py-1 text-xs font-bold text-ink-secondary dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3 w-3" />
              Re-record
            </button>
          </div>

          <audio
            controls
            muted={silentLabMode}
            src={draftPreviewUrl}
            onPlay={(e) => {
              if (magicSoundFx.isTeacherSilentLab()) {
                e.currentTarget.pause();
                e.currentTarget.muted = true;
              }
            }}
            className="w-full h-9"
          />

          <div className="flex flex-wrap items-center gap-2">
            <input aria-label="Item label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={
                authorRole === 'teacher'
                  ? 'Short title (e.g. Great debugging today!)'
                  : 'Short title (e.g. How I fixed my Scratch loop)'
              }
              className="studio-input flex-1 text-xs py-1.5 min-w-[180px]"
            />
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-strand-programming px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-strand-programming-deep disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : authorRole === 'pupil' ? (
                <CloudUpload className="h-3.5 w-3.5" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {saving
                ? 'Uploading to Drive…'
                : authorRole === 'pupil'
                  ? `Save & Upload to Drive (${draftDuration}s)`
                  : `Save (${draftDuration}s)`}
            </button>
          </div>
        </div>
      )}

      {/* Saved Voice Notes List */}
      {notes.length > 0 && (
        <div className="space-y-2">
          {notes.map((note) => (
            <div
              key={note.id}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-xs font-extrabold ${
                      note.authorRole === 'teacher'
                        ? 'bg-strand-systems-tint dark:bg-blue-950/70 text-strand-systems-deep dark:text-blue-200'
                        : 'bg-strand-programming-tint dark:bg-emerald-950/70 text-strand-programming-deep dark:text-emerald-200'
                    }`}
                  >
                    {note.authorRole === 'teacher' ? 'Teacher Praise' : 'Pupil Audio'}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-slate-100 truncate">{note.label}</span>
                  <span className="font-mono text-slate-500 dark:text-slate-400">({note.durationSec}s)</span>
                  {note.driveUrl && (
                    <a
                      href={note.driveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-strand-systems/30 bg-strand-systems-tint px-2 py-0.5 text-xs font-extrabold text-strand-systems-deep hover:underline"
                      title={note.driveFolderName || 'Open student audio in Google Drive'}
                    >
                      <ExternalLink className="h-3 w-3" />
                      Google Drive
                    </a>
                  )}
                </div>
                {(authorRole === 'teacher' || note.authorRole === 'pupil') && (
                  <button
                    type="button"
                    onClick={() => dataService.deleteVoiceNote(note.id)}
                    aria-label="Delete voice note"
                    className="text-slate-400 hover:text-strand-media-deep p-0.5"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {note.audioDataUrl ? (
                <audio
                  controls
                  muted={silentLabMode}
                  src={note.audioDataUrl}
                  onPlay={(e) => {
                    if (magicSoundFx.isTeacherSilentLab()) {
                      e.currentTarget.pause();
                      e.currentTarget.muted = true;
                    }
                  }}
                  className="w-full h-8"
                />
              ) : note.driveUrl ? (
                <p className="text-xs text-ink-secondary">
                  Stored in your Google Drive work folder — click <strong>Google Drive</strong> above to listen.
                </p>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
