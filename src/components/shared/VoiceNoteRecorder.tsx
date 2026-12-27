import { Mic, MicOff, Save, Square, Trash2, Volume2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';

interface VoiceNoteRecorderProps {
  studentCode: string;
  className: string;
  lessonId?: string;
  authorRole: 'teacher' | 'pupil';
  authorName: string;
  heading?: string;
  allowRecord?: boolean;
}

const MAX_SECONDS = 15;

export function VoiceNoteRecorder({
  studentCode,
  className,
  lessonId,
  authorRole,
  authorName,
  heading,
  allowRecord = true,
}: VoiceNoteRecorderProps) {
  const db = useAfLDatabase();
  const [recording, setRecording] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(MAX_SECONDS);
  const [draftAudioUrl, setDraftAudioUrl] = useState<string | null>(null);
  const [draftMime, setDraftMime] = useState<string>('audio/webm');
  const [draftDuration, setDraftDuration] = useState<number>(0);
  const [label, setLabel] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);

  const notes = useMemo(
    () =>
      (db.settings.schedule.voiceNotes ?? []).filter(
        (n) => n.studentCode === studentCode && (!lessonId || !n.lessonId || n.lessonId === lessonId)
      ),
    [db.settings.schedule.voiceNotes, studentCode, lessonId]
  );

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setRecording(false);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startRecording = async () => {
    setStatusMsg(null);
    setDraftAudioUrl(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setStatusMsg('Microphone recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';

      const recorder = new MediaRecorder(stream, {
        ...(preferredMime ? { mimeType: preferredMime } : {}),
        audioBitsPerSecond: 24000,
      });
      recorderRef.current = recorder;
      chunksRef.current = [];
      startedAtRef.current = Date.now();
      setSecondsLeft(MAX_SECONDS);
      setRecording(true);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const mime = (recorder.mimeType || preferredMime || 'audio/webm').split(';')[0];
        const blob = new Blob(chunksRef.current, { type: mime });
        const duration = Math.max(1, Math.min(MAX_SECONDS, Math.round((Date.now() - startedAtRef.current) / 1000)));
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (dataUrl.length > 320_000) {
            setStatusMsg('Clip is too large (>320 KB). Please record a shorter clip.');
            return;
          }
          setDraftMime(mime);
          setDraftDuration(duration);
          setDraftAudioUrl(dataUrl);
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();
      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
        const rem = Math.max(0, MAX_SECONDS - elapsed);
        setSecondsLeft(rem);
        if (rem <= 0) {
          stopRecording();
        }
      }, 250);
    } catch {
      setStatusMsg('Microphone permission was denied or no microphone is connected.');
      setRecording(false);
    }
  };

  const handleSave = () => {
    if (!draftAudioUrl) return;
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
      audioDataUrl: draftAudioUrl,
    });
    if (!res.ok) {
      setStatusMsg(res.error || 'Could not save voice note.');
      return;
    }
    setDraftAudioUrl(null);
    setLabel('');
    setStatusMsg('Voice note saved!');
    window.setTimeout(() => setStatusMsg(null), 2500);
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-canvas/80 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-strand-programming-deep">
          <Volume2 className="h-3.5 w-3.5" />
          {heading ||
            (authorRole === 'teacher'
              ? '15-Second Spoken Feedback'
              : 'Voice Feedback & Audio Reflections')}
        </span>

        {allowRecord && (
          <div className="flex items-center gap-2">
            {recording ? (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-1.5 rounded-xl bg-strand-media px-3 py-1.5 text-xs font-extrabold text-white animate-pulse"
              >
                <Square className="h-3 w-3" />
                Stop ({secondsLeft}s)
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startRecording()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-strand-programming/40 bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100"
              >
                <Mic className="h-3.5 w-3.5" />
                Record 15s Clip
              </button>
            )}
          </div>
        )}
      </div>

      {statusMsg && (
        <p className="text-xs font-bold text-strand-systems-deep flex items-center gap-1.5">
          <MicOff className="h-3.5 w-3.5 shrink-0" />
          {statusMsg}
        </p>
      )}

      {draftAudioUrl && (
        <div className="rounded-xl border border-emerald-200 bg-white p-3 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={
                authorRole === 'teacher'
                  ? 'Short title (e.g. Great debugging today!)'
                  : 'Short title (e.g. How I fixed my loop)'
              }
              className="studio-input flex-1 text-xs py-1.5"
            />
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1 rounded-xl bg-strand-programming px-3 py-1.5 text-xs font-extrabold text-white hover:bg-strand-programming-deep"
            >
              <Save className="h-3.5 w-3.5" />
              Save ({draftDuration}s)
            </button>
          </div>
          <audio controls src={draftAudioUrl} className="w-full h-9" />
        </div>
      )}

      {notes.length > 0 && (
        <div className="space-y-2">
          {notes.map((note) => (
            <div
              key={note.id}
              className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-xs font-extrabold ${
                      note.authorRole === 'teacher'
                        ? 'bg-strand-systems-tint text-[#1E3A8A]'
                        : 'bg-emerald-100 text-emerald-900'
                    }`}
                  >
                    {note.authorRole === 'teacher' ? 'Teacher Praise' : 'Pupil Reflection'}
                  </span>
                  <span className="font-bold text-slate-900 truncate">{note.label}</span>
                  <span className="text-slate-400">({note.durationSec}s)</span>
                </div>
                {(authorRole === 'teacher' || note.authorRole === 'pupil') && (
                  <button
                    type="button"
                    onClick={() => dataService.deleteVoiceNote(note.id)}
                    aria-label="Delete voice note"
                    className="text-slate-400 hover:text-rose-600 p-0.5"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <audio controls src={note.audioDataUrl} className="w-full h-8" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
