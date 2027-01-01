import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  createGuardianPdpplConsentRecord,
  formatPdpplConsentStatusLabel,
  hasValidGuardianPdpplConsent,
  PDPPL_DATA_MINIMISATION_SUMMARY,
  PDPPL_POLICY_VERSION,
  readGuardianPdpplConsentFromStorage,
  saveGuardianPdpplConsentToStorage,
} from '../pdpplConsent';
import {
  flushPupilOfflineQueue,
  persistPupilAutoSaveAction,
  subscribePupilAutoSave,
  type PupilAutoSaveActionKind,
  type PupilAutoSaveRecord,
} from '../pupilAutoSaveState';

function createMemoryStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
}

describe('Wave 1 Governance: Qatar PDPPL Guardian Consent Records', () => {
  it('creates, persists, reads, and validates guardian PDPPL consent records', () => {
    const storage = createMemoryStorage();
    const record = createGuardianPdpplConsentRecord({
      studentCode: ' s401 ',
      familyCode: 's401',
      lang: 'en',
      nowIso: '2026-09-14T08:30:00.000Z',
    });

    assert.equal(record.studentCode, 'S401');
    assert.equal(record.familyCode, 'FAM-S401');
    assert.equal(record.policyVersion, PDPPL_POLICY_VERSION);
    assert.equal(record.guardianConfirmed, true);
    assert.equal(hasValidGuardianPdpplConsent(record), true);
    assert.equal(hasValidGuardianPdpplConsent({ ...record, policyVersion: 'v0.1' }), false);

    saveGuardianPdpplConsentToStorage(storage, record);
    const loaded = readGuardianPdpplConsentFromStorage(storage, 'S401');
    assert.deepEqual(loaded, record);
  });

  it('formats bilingual English & Arabic PDPPL consent labels and minimisation summaries', () => {
    assert.match(formatPdpplConsentStatusLabel(null, 'en'), /Pending Guardian Acknowledgement/i);
    assert.match(formatPdpplConsentStatusLabel(null, 'ar'), /بانتظار إقرار ولي الأمر/);

    const record = createGuardianPdpplConsentRecord({
      studentCode: 'S502',
      familyCode: 'FAM-S502',
      lang: 'ar',
      nowIso: '2026-09-15T09:00:00.000Z',
    });
    assert.match(formatPdpplConsentStatusLabel(record, 'en'), /Consent Recorded \(2026-09-15\)/);
    assert.match(formatPdpplConsentStatusLabel(record, 'ar'), /تم الإقرار \(2026-09-15\)/);
    assert.ok(PDPPL_DATA_MINIMISATION_SUMMARY.en.stored.length >= 3);
    assert.ok(PDPPL_DATA_MINIMISATION_SUMMARY.en.neverCollected.length >= 2);
    assert.ok(PDPPL_DATA_MINIMISATION_SUMMARY.ar.stored.length >= 3);
    assert.ok(PDPPL_DATA_MINIMISATION_SUMMARY.ar.neverCollected.length >= 2);
  });

  it('persists guardian PDPPL consent via dot-path Firestore write in dataService and enforces House Style in PrivacyNoticeModal & ParentPortalView', () => {
    const dsSrc = readRepoFile('src/services/dataService.ts');
    assert.match(dsSrc, /saveGuardianPdpplConsent/);
    assert.match(dsSrc, /getGuardianPdpplConsent/);
    assert.match(dsSrc, /'guardianPdpplConsents'/);

    const modalSrc = readRepoFile('src/components/shared/PrivacyNoticeModal.tsx');
    const parentSrc = readRepoFile('src/components/parent/ParentPortalView.tsx');
    for (const [name, src] of [
      ['PrivacyNoticeModal.tsx', modalSrc],
      ['ParentPortalView.tsx', parentSrc],
    ] as const) {
      assert.doesNotMatch(src, /\btext-\[(?:9|10|11)px\]/, `${name} must not use sub-12px typography`);
      assert.doesNotMatch(
        src,
        /\b(?:bg|text|border|from|to|via)-(?:indigo|sky|purple|violet|fuchsia|pink|cyan|teal|rose)-/,
        `${name} must stay within canonical Royal Blue / Gold / Emerald / Slate House Style palette`
      );
    }
    assert.match(modalSrc, /PDPPL_DATA_MINIMISATION_SUMMARY/);
    assert.match(modalSrc, /min-h-\[48px\]/);
    assert.match(parentSrc, /formatPdpplConsentStatusLabel/);
  });
});

describe('Wave 1 Governance: Full Action-Level Pupil Auto-Save & Offline Replay', () => {
  it('notifies subscribers live across all action kinds and replays queued offline checkpoints on reconnect', () => {
    const storage = createMemoryStorage();
    const seenActions: PupilAutoSaveActionKind[] = [];
    const unsubscribe = subscribePupilAutoSave(({ record }) => {
      if (record.studentCode === 'S401') {
        seenActions.push(record.lastAction);
      }
    });

    try {
      const actions: Array<{ action: PupilAutoSaveActionKind; stage: number; isOnline: boolean }> = [
        { action: 'hint-reveal', stage: 3, isOnline: true },
        { action: 'simulation-save', stage: 3, isOnline: false },
        { action: 'rag-rating', stage: 4, isOnline: false },
        { action: 'quiz-answer', stage: 5, isOnline: false },
        { action: 'stretch-complete', stage: 5, isOnline: true },
      ];

      for (const entry of actions) {
        const result = persistPupilAutoSaveAction(storage, {
          studentCode: 'S401',
          lessonId: 'y4-u1-l1',
          action: entry.action,
          stage: entry.stage,
          isOnline: entry.isOnline,
        });
        assert.equal(result.record.lastAction, entry.action);
        assert.equal(result.pill.label, entry.isOnline ? '☁️ Saved' : '📴 Saved Offline');
      }

      assert.deepEqual(seenActions, [
        'hint-reveal',
        'simulation-save',
        'rag-rating',
        'quiz-answer',
        'stretch-complete',
      ]);

      const replayed: PupilAutoSaveRecord[] = [];
      const flushed = flushPupilOfflineQueue(storage, 'S401', (item) => {
        replayed.push(item);
      });
      assert.equal(flushed.length, 3);
      assert.equal(replayed.length, 3);
      assert.deepEqual(
        replayed.map((r) => r.lastAction),
        ['simulation-save', 'rag-rating', 'quiz-answer']
      );

      // Second flush should be empty
      assert.equal(flushPupilOfflineQueue(storage, 'S401').length, 0);
    } finally {
      unsubscribe();
    }
  });

  it('wires action-level auto-save hooks across PupilPortal, MiniGameEngine, FlagshipRealWorldSimulations, and SequencedLessonJourney', () => {
    const portalSrc = readRepoFile('src/components/pupil/PupilPortal.tsx');
    const quizSrc = readRepoFile('src/components/pupil/MiniGameEngine.tsx');
    const simSrc = readRepoFile('src/components/shared/FlagshipRealWorldSimulations.tsx');
    const journeySrc = readRepoFile('src/components/pupil/SequencedLessonJourney.tsx');

    assert.match(portalSrc, /recordPupilAutoSaveEvent/);
    assert.match(portalSrc, /action:\s*'rag-rating'/);
    assert.match(portalSrc, /action:\s*'hint-reveal'/);
    assert.match(portalSrc, /action:\s*'stretch-complete'/);
    assert.match(quizSrc, /recordPupilAutoSaveEvent/);
    assert.match(quizSrc, /action:\s*'quiz-answer'/);
    assert.match(simSrc, /recordPupilAutoSaveEvent/);
    assert.match(simSrc, /action:\s*'simulation-save'/);
    assert.match(journeySrc, /subscribePupilAutoSave/);
    assert.match(journeySrc, /flushPupilOfflineQueue\(/);
  });
});

describe('Wave 1 Governance: Entry Bundle Separation & Lazy Chunk Hygiene', () => {
  it('lazy-loads PupilPortal in App.tsx and splits heavy simulator, game, and chart chunks in vite.config.ts', () => {
    const appSrc = readRepoFile('src/App.tsx');
    const viteSrc = readRepoFile('vite.config.ts');

    assert.match(appSrc, /const loadPupilPortal = \(\) =>\s*\n?\s*import\('\.\/components\/pupil\/PupilPortal'\)/);
    assert.match(appSrc, /const PupilPortal = lazyWithRetry\(loadPupilPortal\)/);
    assert.match(viteSrc, /return 'ks2-simulators'/);
  });
});
