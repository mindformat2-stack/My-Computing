import { Camera, QrCode, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { sanitiseLoginCode } from '../../utils/aflHelpers';
import { ModalDialog } from '../shared/ModalDialog';

interface BarcodeDetectorResult {
  rawValue?: string;
}

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<BarcodeDetectorResult[]>;
}

interface BarcodeDetectorCtor {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
}

/**
 * Extracts a valid pupil Computing login code from either a plain QR payload
 * (e.g. "Y3A01", "MYCOMPUTING:Y4B12") or a printed QR login URL (?code=Y5C03 / #/pupil/Y6A04).
 */
export function extractPupilCodeFromQrPayload(rawValue: string): string | null {
  const trimmed = rawValue.trim();
  if (!trimmed) return null;

  const queryMatch = trimmed.match(/[?&#](?:code|pupil|student)=([A-Za-z0-9-]{3,18})/i);
  if (queryMatch?.[1]) {
    const code = sanitiseLoginCode(queryMatch[1]);
    return code.length >= 3 ? code : null;
  }

  const prefixMatch = trimmed.match(/^(?:MYCOMPUTING|NIS|PUPIL)[:/\s]+([A-Za-z0-9-]{3,18})$/i);
  if (prefixMatch?.[1]) {
    const code = sanitiseLoginCode(prefixMatch[1]);
    return code.length >= 3 ? code : null;
  }

  if (!trimmed.includes('://') && trimmed.length <= 24) {
    const direct = sanitiseLoginCode(trimmed);
    return direct.length >= 3 ? direct : null;
  }

  return null;
}

interface PupilQrScannerModalProps {
  open: boolean;
  onClose: () => void;
  onCodeDetected: (code: string) => void;
}

export function PupilQrScannerModal({
  open,
  onClose,
  onCodeDetected,
}: PupilQrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<'starting' | 'scanning' | 'unsupported' | 'denied'>('starting');
  const [statusNote, setStatusNote] = useState('Hold your printed Computing QR card up to the camera.');
  const [retryNonce, setRetryNonce] = useState(0);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }

    let cancelled = false;
    let rafId = 0;

    const startScanner = async () => {
      setStatus('starting');
      setStatusNote('Opening camera for your QR login card…');

      const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor })
        .BarcodeDetector;

      if (!navigator.mediaDevices?.getUserMedia || !Detector) {
        if (!cancelled) {
          setStatus('unsupported');
          setStatusNote(
            'Camera QR scanning is not available on this browser. Close this window and type your Computing code instead.'
          );
        }
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
        }
        setStatus('scanning');
        setStatusNote('Point the camera at the square QR code on your lanyard card.');

        const detector = new Detector({ formats: ['qr_code'] });

        const tick = async () => {
          if (cancelled) return;
          const v = videoRef.current;
          if (v && v.readyState >= 2) {
            try {
              const results = await detector.detect(v);
              for (const item of results) {
                const parsed = item.rawValue ? extractPupilCodeFromQrPayload(item.rawValue) : null;
                if (parsed) {
                  stopCamera();
                  onCodeDetected(parsed);
                  return;
                }
              }
            } catch {
              // Keep scanning smoothly
            }
          }
          rafId = window.setTimeout(() => void tick(), 260);
        };
        void tick();
      } catch {
        if (!cancelled) {
          setStatus('denied');
          setStatusNote(
            'Camera permission was blocked or no camera was found. Allow camera access or type your code instead.'
          );
        }
      }
    };

    void startScanner();

    return () => {
      cancelled = true;
      window.clearTimeout(rafId);
      stopCamera();
    };
  }, [open, retryNonce, stopCamera, onCodeDetected]);

  return (
    <ModalDialog
      open={open}
      onClose={() => {
        stopCamera();
        onClose();
      }}
      title="Scan My Computing QR Card"
      subtitle="Hold your school lanyard QR card steady in front of the camera."
      maxWidthClass="max-w-md"
      headerAccent={
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-strand-systems-tint text-strand-systems-deep">
          <QrCode className="h-5 w-5" />
        </span>
      }
      bodyClassName="p-5 space-y-4"
    >
      <div className="relative overflow-hidden rounded-2xl border-2 border-strand-systems/30 bg-slate-900 aspect-[4/3] flex items-center justify-center">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`h-full w-full object-cover ${status === 'scanning' ? 'opacity-100' : 'opacity-25'}`}
        />
        {status === 'scanning' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-dashed border-white/85 shadow-[0_0_0_9999px_rgba(15,23,42,0.35)]"
          />
        )}
        {status !== 'scanning' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center text-white space-y-2">
            <Camera className="h-8 w-8 text-sky-300" />
            <p className="text-sm font-bold">{statusNote}</p>
          </div>
        )}
      </div>

      <p role="status" aria-live="polite" className="text-center text-xs font-semibold text-ink-secondary">
        {statusNote}
      </p>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {(status === 'denied' || status === 'unsupported') && (
          <button
            type="button"
            onClick={() => setRetryNonce((n) => n + 1)}
            className="studio-btn-secondary min-h-[44px] px-4 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Try Camera Again
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            stopCamera();
            onClose();
          }}
          className="studio-btn-primary min-h-[44px] px-4 text-xs"
        >
          Type My Code Instead
        </button>
      </div>
    </ModalDialog>
  );
}
