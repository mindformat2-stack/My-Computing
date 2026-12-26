import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  reconcileCloudList,
  sanitiseScheduleForCloudDoc,
} from '../../services/storage/firestoreHelpers';
import type { ScheduleSettings } from '../../types/afl';
import { isTrustedServerResourceUrl, toSafeResourceHref } from '../urlSafety';

describe('URL Safety Sanitisation', () => {
  it('accepts safe http/https URLs and trusted server resource/proxy paths', () => {
    assert.equal(
      toSafeResourceHref('https://scratch.mit.edu/projects/editor/'),
      'https://scratch.mit.edu/projects/editor/'
    );
    assert.equal(
      toSafeResourceHref('http://example.edu/sheet.pdf'),
      'http://example.edu/sheet.pdf'
    );
    assert.equal(
      toSafeResourceHref('/api/resources/files/res_1700000_ab12.pdf'),
      '/api/resources/files/res_1700000_ab12.pdf'
    );
    assert.equal(
      toSafeResourceHref('/api/drive/proxy/1A2b3C_drive-Id'),
      '/api/drive/proxy/1A2b3C_drive-Id'
    );
    assert.equal(isTrustedServerResourceUrl('/api/resources/files/res_123.pptx'), true);
    assert.equal(isTrustedServerResourceUrl('/api/drive/proxy/abc123'), true);
  });

  it('rejects javascript:, data:, vbscript:, protocol-relative, and path traversal URLs', () => {
    const unsafeInputs = [
      '',
      '   ',
      'javascript:alert(1)',
      'JAVASCRIPT:void(0)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
      '//evil.example.com/phish',
      '/api/resources/files/../server.ts',
      '/api/drive/proxy/abc?x=1&y=2/../../etc',
      '/arbitrary/local/path',
      'https://example.com/\ninjected',
    ];
    for (const raw of unsafeInputs) {
      assert.equal(toSafeResourceHref(raw), null, `Expected "${raw}" to be rejected`);
    }
    assert.equal(isTrustedServerResourceUrl('https://example.com/file.pdf'), false);
  });
});

describe('Cloud Sync Privacy & Deletion Reconciliation', () => {
  it('strips coverPin and sltPin from schedule payloads before Firestore write', () => {
    const schedule: ScheduleSettings = {
      activeTerm: 'Term 1',
      unlockMode: 'calendar-auto',
      simulatedDate: null,
      manualUnlockedWeekByTerm: {},
      weekOverrides: {},
      weeklyLessonOrder: {},
      coverPin: '4488',
      sltPin: '7799',
    };

    const sanitised = sanitiseScheduleForCloudDoc(schedule);
    assert.equal('coverPin' in sanitised, false);
    assert.equal('sltPin' in sanitised, false);
    assert.equal(sanitised.activeTerm, 'Term 1');
    assert.equal(sanitised.unlockMode, 'calendar-auto');
  });

  it('prevents tombstone resurrection and propagates remote deletions on complete snapshots', () => {
    interface SyncItem {
      id: string;
      title: string;
    }

    const local: SyncItem[] = [
      { id: 'keep-synced', title: 'Local Copy' },
      { id: 'deleted-remotely', title: 'Removed On Another Device' },
      { id: 'brand-new-unsynced', title: 'Created Offline' },
    ];

    const remote: SyncItem[] = [
      { id: 'keep-synced', title: 'Authoritative Cloud Version' },
      { id: 'tombstoned-locally', title: 'Stale Ghost Record' },
      { id: 'remote-new', title: 'Added On Staff Laptop' },
    ];

    const result = reconcileCloudList<SyncItem>({
      localItems: local,
      cloudItems: remote,
      getKey: (item) => item.id,
      tombstonedKeys: new Set(['tombstoned-locally']),
      previouslyKnownCloudKeys: new Set(['keep-synced', 'deleted-remotely']),
      snapshotComplete: true,
    });

    const ids = result.map((item) => item.id).sort();
    assert.deepEqual(ids, ['brand-new-unsynced', 'keep-synced', 'remote-new']);
    const kept = result.find((item) => item.id === 'keep-synced');
    assert.equal(kept?.title, 'Authoritative Cloud Version');
  });
});

describe('Security Rules & Server Guardrails', () => {
  it('denies client access to serverPrivate resource & Drive metadata in firestore.rules', () => {
    const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
    const rules = fs.readFileSync(rulesPath, 'utf8');

    assert.match(rules, /match \/serverPrivateResourceMeta\/\{docId\}/);
    assert.match(rules, /match \/serverPrivateResourceChunks\/\{docId\}/);
    assert.match(rules, /match \/serverPrivateDriveMeta\/\{docId\}/);
    assert.match(rules, /server-managed/);
  });

  it('enforces authenticated sessions, staff allowlist, and resource visibility in server.ts', () => {
    const serverPath = path.resolve(process.cwd(), 'server.ts');
    const serverSource = fs.readFileSync(serverPath, 'utf8');

    assert.match(serverSource, /isTrustedSameOriginRequest/);
    assert.match(serverSource, /requireAuthenticatedAppSession/);
    assert.match(serverSource, /mycomputing_pupil_session/);
    assert.match(serverSource, /\/api\/resources\/files\/:fileId\/visibility/);
    assert.match(serverSource, /\/api\/drive\/proxy\/:driveFileId/);
    assert.match(serverSource, /serverPrivateResourceMeta/);
    assert.match(serverSource, /serverPrivateDriveMeta/);
    assert.match(serverSource, /\/api\/staff\/workspace/);
  });
});
