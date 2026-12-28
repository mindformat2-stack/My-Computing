import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { extractPupilCodeFromQrPayload } from '../../components/auth/PupilQrScannerModal';

const ROOT = path.resolve(process.cwd());

function readText(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function listTsxFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) listTsxFiles(full, acc);
    else if (entry.name.endsWith('.tsx')) acc.push(full);
  }
  return acc;
}

describe('Design, QA, A11y & UX Team Wave — Regression Guards', () => {
  it('1. Zero low-contrast text-strand-data (#D98A16) usages remain in src/components', () => {
    const files = listTsxFiles(path.join(ROOT, 'src/components'));
    const offenders: string[] = [];
    const lowContrastRe = /\btext-strand-data(?![-a-z0-9])/g;
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (lowContrastRe.test(content)) {
        offenders.push(path.relative(ROOT, file));
      }
    }
    assert.deepEqual(
      offenders,
      [],
      `Found low-contrast text-strand-data usages in: ${offenders.join(', ')}`
    );
  });

  it('2. Every text/search/email/password/number <input> in src/components has an accessible label or id', () => {
    const files = listTsxFiles(path.join(ROOT, 'src/components'));
    const unlabelled: string[] = [];
    const inputTagRe = /<input\b[\s\S]*?\/>/g;

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      let match: RegExpExecArray | null;
      while ((match = inputTagRe.exec(content)) !== null) {
        const tag = match[0];
        if (
          /\btype\s*=\s*["'](?:checkbox|radio|file|hidden|color|range|submit|button)["']/.test(tag)
        ) {
          continue;
        }
        const hasLabelAttr =
          /\bid\s*=/.test(tag) ||
          /\baria-label\s*=/.test(tag) ||
          /\baria-labelledby\s*=/.test(tag);
        if (!hasLabelAttr) {
          unlabelled.push(path.relative(ROOT, file));
        }
      }
    }

    assert.deepEqual(
      unlabelled,
      [],
      `Unlabelled <input> fields found in: ${[...new Set(unlabelled)].join(', ')}`
    );
  });

  it('3. Global ScreenReaderAnnouncer is mounted in App.tsx and wired into TeacherCommandCentre & MiniGameEngine', () => {
    const announcerSrc = readText('src/components/shared/ScreenReaderAnnouncer.tsx');
    assert.ok(announcerSrc.includes('aria-live="polite"'));
    assert.ok(announcerSrc.includes('aria-live="assertive"'));
    assert.ok(announcerSrc.includes('export function announceToScreenReader'));

    const appSrc = readText('src/App.tsx');
    assert.ok(appSrc.includes('<ScreenReaderAnnouncer />'));

    const teacherSrc = readText('src/components/teacher/TeacherCommandCentre.tsx');
    assert.ok(teacherSrc.includes('announceToScreenReader('));

    const gameSrc = readText('src/components/pupil/MiniGameEngine.tsx');
    assert.ok(gameSrc.includes('announceToScreenReader('));
    assert.ok(gameSrc.includes('min-h-[38px] min-w-[38px]'));
  });

  it('4. Ks2TypingLabTutor prompt ribbon supports keyboard focus and activation', () => {
    const src = readText('src/components/pupil/Ks2TypingLabTutor.tsx');
    assert.ok(src.includes('role="button"'));
    assert.ok(src.includes('tabIndex={0}'));
    assert.ok(src.includes('aria-label="Focus typing drill input"'));
    assert.ok(src.includes("e.key === 'Enter' || e.key === ' '"));
  });

  it('5. ParentPortalView & GameChildWindow are wrapped in ErrorBoundaries; pupil modals use hardened ModalDialog', () => {
    const appSrc = readText('src/App.tsx');
    assert.ok(
      /<ErrorBoundary>[\s\S]*?<ParentPortalView\b/.test(appSrc),
      'App.tsx should wrap ParentPortalView in an ErrorBoundary'
    );

    const gameWinSrc = readText('src/components/pupil/games/GameChildWindow.tsx');
    assert.ok(gameWinSrc.includes('ErrorBoundary'));
    assert.ok(gameWinSrc.includes('useEscapeKey(true, onClose)'));

    const worrySrc = readText('src/components/pupil/PupilReportWorryModal.tsx');
    assert.ok(worrySrc.includes('<ModalDialog'));

    const pledgeSrc = readText('src/components/pupil/PupilESafetyPledgeModal.tsx');
    assert.ok(pledgeSrc.includes('<ModalDialog'));
  });

  it('6. QR pupil login parser handles plain codes, prefixed codes, query URLs, and rejects empty payloads', () => {
    assert.equal(extractPupilCodeFromQrPayload('y3a01'), 'Y3A01');
    assert.equal(extractPupilCodeFromQrPayload('MYCOMPUTING:y4b12'), 'Y4B12');
    assert.equal(extractPupilCodeFromQrPayload('NIS/Y5C03'), 'Y5C03');
    assert.equal(
      extractPupilCodeFromQrPayload('https://mycomputing.niswestbay.edu.qa/?code=Y6A04'),
      'Y6A04'
    );
    assert.equal(extractPupilCodeFromQrPayload('   '), null);
    assert.equal(extractPupilCodeFromQrPayload('https://example.com/no-code-here'), null);

    const loginSrc = readText('src/components/auth/LoginScreen.tsx');
    assert.ok(loginSrc.includes('Scan QR Card'));
    assert.ok(loginSrc.includes('<PupilQrScannerModal'));
  });

  it('7. ParentPortalView includes the bilingual This Week in Computing Family Digest hero', () => {
    const parentSrc = readText('src/components/parent/ParentPortalView.tsx');
    assert.ok(parentSrc.includes('This Week in Computing'));
    assert.ok(parentSrc.includes('ملخص الأسبوع في الحوسبة'));
    assert.ok(parentSrc.includes('2-Minute Home Question'));
  });

  it('8. Design tokens include arcade stage/surface and Qatar maroon semantic variables', () => {
    const css = readText('src/index.css');
    assert.ok(css.includes('--color-arcade-stage'));
    assert.ok(css.includes('--color-arcade-surface'));
    assert.ok(css.includes('--color-qatar-maroon'));
  });
});
