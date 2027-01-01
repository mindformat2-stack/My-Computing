import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  describeCameraError,
  extractPupilCodeFromQrPayload,
} from '../../components/auth/PupilQrScannerModal';

function read(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
}

test('metadata.json and server.ts grant same-origin camera and microphone permissions across all devices', () => {
  const metadata = JSON.parse(read('metadata.json')) as { requestFramePermissions?: string[] };
  assert.ok(
    Array.isArray(metadata.requestFramePermissions) &&
      metadata.requestFramePermissions.includes('camera'),
    'metadata.json must request camera permission for embedded frames'
  );
  assert.ok(
    metadata.requestFramePermissions.includes('microphone'),
    'metadata.json must preserve microphone permission'
  );

  const server = read('server.ts');
  assert.match(server, /camera=\(self\)/);
  assert.match(server, /microphone=\(self\)/);
  assert.doesNotMatch(server, /camera=\(\)/);
});

test('PupilQrScannerModal works across Safari, Firefox, Chrome, tablets, and lab PCs without hard-requiring BarcodeDetector', () => {
  const src = read('src/components/auth/PupilQrScannerModal.tsx');
  assert.match(src, /import jsQR from 'jsqr'/);
  assert.match(src, /inversionAttempts:\s*'attemptBoth'/);
  assert.match(src, /autoPlay/);
  assert.match(src, /playsInline/);
  assert.match(src, /webkit-playsinline/);
  assert.match(src, /capture="environment"/);
  assert.match(src, /Take \/ Upload QR Photo/);
  assert.match(src, /Switch Camera/);
  assert.match(src, /\{ video: true, audio: false \}/);
  assert.doesNotMatch(
    src,
    /if \(!navigator\.mediaDevices\?\.getUserMedia \|\| !Detector\)/,
    'Must not reject browsers lacking native BarcodeDetector (e.g. Safari/Firefox)'
  );
});

test('describeCameraError maps every browser camera error to friendly British English guidance', () => {
  const denied = describeCameraError({ name: 'NotAllowedError' });
  assert.equal(denied.status, 'denied');
  assert.match(denied.message, /Allow/i);
  assert.match(denied.message, /Take \/ Upload QR Photo/i);

  const notFound = describeCameraError({ name: 'NotFoundError' });
  assert.equal(notFound.status, 'denied');
  assert.match(notFound.message, /No camera was found/i);

  const busy = describeCameraError({ name: 'NotReadableError' });
  assert.equal(busy.status, 'denied');
  assert.match(busy.message, /another app/i);

  const insecure = describeCameraError({ name: 'SecurityError' });
  assert.equal(insecure.status, 'unsupported');
  assert.match(insecure.message, /HTTPS/i);
});

test('extractPupilCodeFromQrPayload extracts plain, prefixed, and URL QR payloads reliably', () => {
  assert.equal(extractPupilCodeFromQrPayload('Y3A01'), 'Y3A01');
  assert.equal(extractPupilCodeFromQrPayload('MYCOMPUTING:y4b12'), 'Y4B12');
  assert.equal(
    extractPupilCodeFromQrPayload('https://mycomputing.example/?code=Y5C03'),
    'Y5C03'
  );
  assert.equal(extractPupilCodeFromQrPayload('   '), null);
});
