import jsQR from 'jsqr';
import { Camera, ImageUp, QrCode, RefreshCw, SwitchCamera } from 'lucide-react';
import { type ChangeEvent, useCallback, useEffect, useRef, useState } from 'react';
import { sanitiseLoginCode } from '../../utils/aflHelpers';
import { ModalDialog } from '../shared/ModalDialog';

interface BarcodeDetectorResult {
  rawValue?: string;
}

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement | HTMLCanvasElement | ImageBitmap): Promise<BarcodeDetectorResult[]>;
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

/**
 * Returns true if the current browser/device supports live getUserMedia streams,
 * covering modern navigator.mediaDevices as well as older Safari/WebView prefixes.
 */
function hasGetUserMedia(): boolean {
  if (typeof navigator === 'undefined') return false;
  return typeof navigator.mediaDevices?.getUserMedia === 'function';
}

/**
 * Maps browser camera errors into clear, child-friendly British English guidance.
 */
export function describeCameraError(err: unknown): {
  status: 'denied' | 'unsupported';
  message: string;
} {
  const name =
    err && typeof err === 'object' && 'name' in err
      ? String((err as { name?: unknown }).name ?? '')
      : '';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return {
      status: 'denied',
      message:
        'Camera permission is blocked. Tap the camera or lock icon in your browser bar to choose Allow, then press Try Camera Again — or use Take / Upload QR Photo below.',
    };
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return {
      status: 'denied',
      message:
        'No camera was found on this device. You can upload a photo of your QR card or type your Computing code instead.',
    };
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return {
      status: 'denied',
      message:
        'Your camera is being used by another app (such as Teams, Zoom, or the Camera app). Close it and tap Try Camera Again.',
    };
  }
  if (name === 'SecurityError') {
    return {
      status: 'unsupported',
      message:
        'Live camera access requires a secure HTTPS connection and browser permission. Use Take / Upload QR Photo or type your code instead.',
    };
  }
  return {
    status: 'denied',
    message:
      'Could not start the camera on this device. Check camera permissions, use Take / Upload QR Photo, or type your Computing code instead.',
  };
}

/**
 * Opens the best available camera stream using progressive constraint fallbacks so
 * phones, iPads/tablets, Chromebooks, Macs, and desktop lab PCs all connect reliably.
 */
async function openCameraStream(
  facingMode: 'environment' | 'user',
  preferredDeviceId?: string | null
): Promise<MediaStream> {
  const candidates: MediaStreamConstraints[] = [];
  if (preferredDeviceId) {
    candidates.push({
      video: { deviceId: { exact: preferredDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
  }
  candidates.push(
    {
      video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    },
    {
      video: { facingMode: facingMode === 'environment' ? 'user' : 'environment' },
      audio: false,
    },
    { video: true, audio: false }
  );

  let lastError: unknown;
  for (const constraints of candidates) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err) {
      lastError = err;
      const name =
        err && typeof err === 'object' && 'name' in err
          ? String((err as { name?: unknown }).name ?? '')
          : '';
      // Do not retry other constraints if permission itself was explicitly denied
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        throw err;
      }
    }
  }
  throw lastError;
}

/**
 * Decodes a QR code from a canvas ImageData buffer via jsQR (works identically on
 * iOS Safari, iPadOS, Android, Firefox, Edge, Chrome, and embedded WebViews).
 */
function decodeCanvasWithJsQr(canvas: HTMLCanvasElement): string | null {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || canvas.width < 2 || canvas.height < 2) return null;
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const result = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth',
  });
  return result?.data ?? null;
}

/**
 * Decodes a QR payload from a still photo or uploaded image file.
 */
async function decodeQrFromImageFile(file: File): Promise<string | null> {
  const canvas = document.createElement('canvas');
  const maxDim = 1280;

  let drawSource: CanvasImageSource;
  let srcW = 0;
  let srcH = 0;
  let cleanup: () => void = () => {};

  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    drawSource = bitmap;
    srcW = bitmap.width;
    srcH = bitmap.height;
    cleanup = () => bitmap.close();
  } else {
    const url = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read selected image'));
      el.src = url;
    });
    drawSource = img;
    srcW = img.naturalWidth || img.width;
    srcH = img.naturalHeight || img.height;
    cleanup = () => URL.revokeObjectURL(url);
  }

  try {
    const scale = Math.min(1, maxDim / Math.max(srcW || 1, srcH || 1));
    canvas.width = Math.max(1, Math.round(srcW * scale));
    canvas.height = Math.max(1, Math.round(srcH * scale));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(drawSource, 0, 0, canvas.width, canvas.height);

    // 1. Try native BarcodeDetector first when supported
    const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor })
      .BarcodeDetector;
    if (Detector) {
      try {
        const detector = new Detector({ formats: ['qr_code'] });
        const found = await detector.detect(canvas);
        for (const item of found) {
          if (item.rawValue) return item.rawValue;
        }
      } catch {
        // Fall through to universal jsQR decoder
      }
    }

    // 2. Universal jsQR fallback for Safari, Firefox, tablets, and WebViews
    return decodeCanvasWithJsQr(canvas);
  } finally {
    cleanup();
  }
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
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<'starting' | 'scanning' | 'unsupported' | 'denied'>('starting');
  const [statusNote, setStatusNote] = useState('Hold your printed Computing QR card up to the camera.');
  const [retryNonce, setRetryNonce] = useState(0);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [scanningPhoto, setScanningPhoto] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const refreshVideoDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cameras = devices.filter((d) => d.kind === 'videoinput');
      setVideoDevices(cameras);
    } catch {
      // Ignore device enumeration errors on locked-down browsers
    }
  }, []);

  const handleSwitchCamera = () => {
    if (videoDevices.length >= 2) {
      const currentIdx = selectedDeviceId
        ? videoDevices.findIndex((d) => d.deviceId === selectedDeviceId)
        : -1;
      const nextDevice = videoDevices[(currentIdx + 1) % videoDevices.length];
      setSelectedDeviceId(nextDevice?.deviceId || null);
      setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
      return;
    }
    setSelectedDeviceId(null);
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handlePhotoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setScanningPhoto(true);
    setStatusNote('Checking your QR card photo…');
    try {
      const raw = await decodeQrFromImageFile(file);
      const parsed = raw ? extractPupilCodeFromQrPayload(raw) : null;
      if (parsed) {
        stopCamera();
        onCodeDetected(parsed);
        return;
      }
      setStatusNote(
        'No Computing QR code was found in that photo. Try taking a clearer, closer picture or type your code.'
      );
    } catch {
      setStatusNote(
        'Could not read that photo. Try another image or type your Computing code instead.'
      );
    } finally {
      setScanningPhoto(false);
    }
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }

    let cancelled = false;
    let timerId = 0;

    const startScanner = async () => {
      setStatus('starting');
      setStatusNote('Opening camera for your QR login card…');

      if (typeof window !== 'undefined' && !window.isSecureContext) {
        if (!cancelled) {
          setStatus('unsupported');
          setStatusNote(
            'Live camera access requires a secure HTTPS link. Use Take / Upload QR Photo below or type your Computing code.'
          );
        }
        return;
      }

      if (!hasGetUserMedia()) {
        if (!cancelled) {
          setStatus('unsupported');
          setStatusNote(
            'Live camera streaming is not available in this browser view. Tap Take / Upload QR Photo below or type your Computing code.'
          );
        }
        return;
      }

      try {
        const stream = await openCameraStream(facingMode, selectedDeviceId);
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const video = videoRef.current;
        if (video) {
          video.setAttribute('playsinline', 'true');
          video.setAttribute('webkit-playsinline', 'true');
          video.muted = true;
          video.srcObject = stream;
          await video.play().catch(() => {});
        }

        void refreshVideoDevices();
        setStatus('scanning');
        setStatusNote('Point the camera at the square QR code on your lanyard card.');

        // Create native BarcodeDetector when available; always pair with jsQR fallback
        let nativeDetector: BarcodeDetectorLike | null = null;
        const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor })
          .BarcodeDetector;
        if (Detector) {
          try {
            nativeDetector = new Detector({ formats: ['qr_code'] });
          } catch {
            nativeDetector = null;
          }
        }

        const workCanvas = canvasRef.current ?? document.createElement('canvas');

        const tick = async () => {
          if (cancelled) return;
          const v = videoRef.current;
          if (v && v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
            try {
              // Fast path: hardware-accelerated native BarcodeDetector (Chrome, Edge, Android)
              if (nativeDetector) {
                try {
                  const results = await nativeDetector.detect(v);
                  for (const item of results) {
                    const parsed = item.rawValue
                      ? extractPupilCodeFromQrPayload(item.rawValue)
                      : null;
                    if (parsed) {
                      stopCamera();
                      onCodeDetected(parsed);
                      return;
                    }
                  }
                } catch {
                  // Disable failing native detector and rely cleanly on universal jsQR
                  nativeDetector = null;
                }
              }

              // Universal path: jsQR works on iOS Safari, iPadOS, macOS Safari, Firefox & WebViews
              const maxScanWidth = 640;
              const scale = Math.min(1, maxScanWidth / v.videoWidth);
              const w = Math.max(1, Math.round(v.videoWidth * scale));
              const h = Math.max(1, Math.round(v.videoHeight * scale));
              if (workCanvas.width !== w || workCanvas.height !== h) {
                workCanvas.width = w;
                workCanvas.height = h;
              }
              const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(v, 0, 0, w, h);
                const raw = decodeCanvasWithJsQr(workCanvas);
                const parsed = raw ? extractPupilCodeFromQrPayload(raw) : null;
                if (parsed) {
                  stopCamera();
                  onCodeDetected(parsed);
                  return;
                }
              }
            } catch {
              // Keep scanning smoothly frame-by-frame
            }
          }
          timerId = window.setTimeout(() => void tick(), 220);
        };
        void tick();
      } catch (err) {
        if (!cancelled) {
          const described = describeCameraError(err);
          setStatus(described.status);
          setStatusNote(described.message);
        }
      }
    };

    void startScanner();

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      stopCamera();
    };
  }, [open, retryNonce, facingMode, selectedDeviceId, stopCamera, refreshVideoDevices, onCodeDetected]);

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
          autoPlay
          playsInline
          muted
          className={`h-full w-full object-cover ${
            facingMode === 'user' ? '-scale-x-100' : ''
          } ${status === 'scanning' ? 'opacity-100' : 'opacity-25'}`}
        />
        <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
        {status === 'scanning' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-dashed border-white/85 shadow-[0_0_0_9999px_rgba(15,23,42,0.35)]"
          />
        )}
        {status !== 'scanning' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center text-white space-y-2">
            <Camera className="h-8 w-8 text-blue-300" />
            <p className="text-sm font-bold leading-relaxed">{statusNote}</p>
          </div>
        )}
      </div>

      <p
        role="status"
        aria-live="polite"
        className="text-center text-xs font-semibold text-ink-secondary leading-relaxed"
      >
        {statusNote}
      </p>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePhotoFileChange}
        className="hidden"
        aria-label="Take or upload a photo of your QR login card"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          disabled={scanningPhoto}
          onClick={() => fileInputRef.current?.click()}
          className="studio-btn-secondary min-h-[44px] w-full justify-center px-3.5 text-xs font-bold"
        >
          <ImageUp className="h-4 w-4 shrink-0" />
          <span>{scanningPhoto ? 'Checking Photo…' : 'Take / Upload QR Photo'}</span>
        </button>

        {status === 'scanning' ? (
          <button
            type="button"
            onClick={handleSwitchCamera}
            className="studio-btn-secondary min-h-[44px] w-full justify-center px-3.5 text-xs font-bold"
          >
            <SwitchCamera className="h-4 w-4 shrink-0" />
            <span>
              {videoDevices.length >= 2
                ? 'Switch Camera'
                : facingMode === 'environment'
                  ? 'Try Front Camera'
                  : 'Try Rear Camera'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setRetryNonce((n) => n + 1)}
            className="studio-btn-secondary min-h-[44px] w-full justify-center px-3.5 text-xs font-bold"
          >
            <RefreshCw className="h-4 w-4 shrink-0" />
            <span>Try Camera Again</span>
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          stopCamera();
          onClose();
        }}
        className="studio-btn-primary min-h-[44px] w-full justify-center px-4 text-xs font-bold"
      >
        Type My Code Instead
      </button>
    </ModalDialog>
  );
}
