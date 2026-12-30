import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

const readSource = (relPath: string): string =>
  readFileSync(resolve(process.cwd(), relPath), 'utf8');

describe('Mobile on-screen keyboard, modal focus stability & family login safeguards', () => {
  it('keeps ModalDialog focus-trap effect independent of onClose prop identity so typing never dismisses virtual keyboards', () => {
    const src = readSource('src/components/shared/ModalDialog.tsx');
    assert.ok(src.includes('onCloseRef'));
    assert.ok(src.includes('}, [open]);'));
    assert.ok(!src.includes('}, [open, onClose]);'));
    assert.ok(src.includes('!panel.contains(document.activeElement)'));
    assert.ok(src.includes('max-h-[90dvh]'));
  });

  it('locks body scroll without setting body position: fixed (prevents iOS/Android keyboard viewport collapse)', () => {
    const src = readSource('src/hooks/useLockBodyScroll.ts');
    const codeOnly = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.ok(!/body\.style\.position\s*=/.test(codeOnly));
    assert.ok(codeOnly.includes("body.style.overflow = 'hidden'"));
  });

  it('keeps useEscapeKey independent of callback identity to prevent listener churn', () => {
    const src = readSource('src/hooks/useEscapeKey.ts');
    assert.ok(src.includes('onEscapeRef'));
    assert.ok(src.includes('}, [enabled]);'));
    assert.ok(!src.includes('}, [enabled, onEscape]);'));
  });

  it('does not rewrite pupil or family code inputs synchronously inside onChange and provides mobile IME hints', () => {
    const src = readSource('src/components/auth/LoginScreen.tsx');
    const pupilIdx = src.indexOf('id="pupil-code-input"');
    const pupilBlock = src.slice(pupilIdx, pupilIdx + 800);
    assert.ok(pupilBlock.includes('autoCorrect="off"'));
    assert.ok(pupilBlock.includes('enterKeyHint="go"'));
    assert.ok(pupilBlock.includes('uppercase'));
    assert.ok(!pupilBlock.includes('sanitiseLoginCode(e.target.value)'));

    const familyIdx = src.indexOf('id="family-code-input"');
    const familyBlock = src.slice(familyIdx, familyIdx + 800);
    assert.ok(familyBlock.includes('autoCorrect="off"'));
    assert.ok(familyBlock.includes('enterKeyHint="go"'));
    assert.ok(familyBlock.includes('uppercase'));
    assert.ok(!familyBlock.includes('e.target.value.toUpperCase()'));

    // Family login must support server-backed lookup for parents on home devices
    assert.ok(src.includes('apiClient.verifyFamilyCode'));
  });

  it('exposes rate-limited read-only POST /api/parent/verify-code and requires 2FA instead of #/parent/<CODE> auto-login', () => {
    const serverSrc = readSource('server.ts');
    assert.ok(serverSrc.includes("app.post('/api/parent/verify-code'"));
    assert.ok(serverSrc.includes("raw.replace(/^FAM-?/, '')"));
    assert.ok(serverSrc.includes('childName'));

    const loginSrc = readSource('src/components/auth/LoginScreen.tsx');
    assert.ok(loginSrc.includes('apiClient.verifyFamilyCode(cleaned, cleanedName)'));

    const routerSrc = readSource('src/hooks/useAppRouter.ts');
    assert.ok(routerSrc.includes('pendingFamilyCode'));
    assert.ok(routerSrc.includes('second-factor'));
  });

  it('prevents SSE EventSource reconnect churn in useTeacherClassroomLiveAlerts', () => {
    const src = readSource('src/hooks/useLiveClassroomStream.ts');
    assert.ok(src.includes('callbacksRef'));
    assert.ok(src.includes('callbacksRef.current.onSilentHand'));
    assert.ok(!src.includes('callbacks.onSilentHand, callbacks.onPollVote'));
  });
});
