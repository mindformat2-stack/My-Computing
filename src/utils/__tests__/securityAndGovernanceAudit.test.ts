import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { redactSecretsForLocalCache } from '../../services/storage/localPersistence';
import type { AfLDatabase, Student } from '../../types/afl';
import { verifyParentPortalAccess } from '../schoolIntelligenceEngine';

const ROOT = process.cwd();
const readRepoFile = (relPath: string) => readFileSync(resolve(ROOT, relPath), 'utf8');

describe('Wave A — Security, Safeguarding, PDPPL Privacy & Governance Audit', () => {
  it('hardens firestore.rules with super-admin, active-staff, list-limit, append-only audit, and DSL guards', () => {
    const rules = readRepoFile('firestore.rules');
    assert.ok(rules.includes('function isSuperAdmin('), 'missing isSuperAdmin helper');
    assert.ok(
      rules.includes('function isActiveTeacherOrAdmin('),
      'missing isActiveTeacherOrAdmin helper'
    );
    assert.ok(rules.includes('function isSafeListLimit('), 'missing isSafeListLimit helper');
    assert.ok(
      /match\s+\/governanceAuditLogs\/\{[\s\S]*?allow\s+update,\s*delete:\s*if\s+false;/.test(rules),
      'governanceAuditLogs must be strictly append-only (update, delete: if false)'
    );
    assert.ok(
      rules.includes('safeguardingAlerts'),
      'missing safeguardingAlerts rule block'
    );
    assert.ok(
      rules.includes('teacherTimetables'),
      'missing teacherTimetables rule block'
    );
  });

  it('hardens server.ts and pupilSyncRoutes with revocation, erasure, 401/403 separation, and 2FA', () => {
    const serverSrc = readRepoFile('server.ts');
    const pupilSyncSrc = readRepoFile('server/pupilSyncRoutes.ts');
    const combined = `${serverSrc}\n${pupilSyncSrc}`;

    assert.ok(serverSrc.includes('revokedStaffKeys'), 'missing revokedStaffKeys tracking');
    assert.ok(
      serverSrc.includes('/api/staff/revoke-session'),
      'missing POST /api/staff/revoke-session route'
    );
    assert.ok(
      serverSrc.includes('/api/staff/students/:code'),
      'missing DELETE /api/staff/students/:code route'
    );
    assert.ok(serverSrc.includes('401') && serverSrc.includes('403'), 'must separate 401 and 403');
    assert.ok(
      combined.includes('childName'),
      'parent verify-code route must enforce childName 2FA'
    );
    assert.ok(
      !serverSrc.includes('Student name: ${studentName}'),
      'Gemini prompt should not leak raw studentName'
    );
  });

  it('verifies Parent Portal 2FA with Gulf transliteration, Arabic diacritics, hyphenless FAM code, and typo tolerance', () => {
    const students: Student[] = [
      {
        code: '3B01',
        displayName: 'Mohammed Al-Thani',
        firstName: 'Mohammed',
        lastName: 'Al-Thani',
        className: '3B',
        yearGroup: 'Year 3',
        active: true,
      },
      {
        code: '4A02',
        displayName: 'يوسف السليطي',
        className: '4A',
        yearGroup: 'Year 4',
        active: true,
      },
    ];

    // Wrong child name must be rejected
    const denied = verifyParentPortalAccess('FAM-3B01', 'Zainab', students);
    assert.equal(denied.ok, false);

    // Desk code without FAM- must be rejected
    const deskCode = verifyParentPortalAccess('3B01', 'Mohammed', students);
    assert.equal(deskCode.ok, false);

    // Gulf transliteration + hyphenless FAM code
    const translit = verifyParentPortalAccess('FAM3B01', 'Muhammad', students);
    assert.equal(translit.ok, true);
    if (translit.ok) assert.equal(translit.student.code, '3B01');

    // 1-edit-distance typo tolerance
    const typo = verifyParentPortalAccess('FAM-3B01', 'Mohamad', students);
    assert.equal(typo.ok, true);

    // Arabic diacritics normalization
    const arabic = verifyParentPortalAccess('FAM-4A02', 'يُوسُف', students);
    assert.equal(arabic.ok, true);
    if (arabic.ok) assert.equal(arabic.student.code, '4A02');
  });

  it('redacts plaintext PINs before writing snapshots to browser caches', () => {
    const mockDb = {
      units: [],
      lessons: [],
      students: [],
      assessments: [],
      behaviourRecords: [],
      gameScores: [],
      settings: {
        teacherPin: '2361',
        currentTerm: 'Term 1',
        schoolName: 'NIS West Bay',
        schedule: {
          coverPin: '9988',
          sltPin: '7766',
          staffAccounts: [
            {
              id: 't1',
              displayName: 'Ms Sara',
              email: 'sara@example.edu',
              role: 'teacher',
              active: true,
              assignedClasses: ['3A'],
              quickPin: '4455',
              createdAt: '2026-09-01T00:00:00Z',
            },
          ],
        },
      },
    } as unknown as AfLDatabase;

    const redacted = redactSecretsForLocalCache(mockDb);
    assert.equal(redacted.settings.teacherPin, 'server-managed');
    assert.equal(
      (redacted.settings.schedule as unknown as Record<string, unknown>).coverPin,
      undefined
    );
    assert.equal(
      (redacted.settings.schedule as unknown as Record<string, unknown>).sltPin,
      undefined
    );
    assert.equal(
      redacted.settings.schedule.staffAccounts?.[0].quickPin,
      undefined
    );
  });

  it('mounts bilingual Qatar PDPPL PrivacyNoticeModal in LoginScreen and ParentPortalView', () => {
    const loginSrc = readRepoFile('src/components/auth/LoginScreen.tsx');
    const parentSrc = readRepoFile('src/components/parent/ParentPortalView.tsx');
    const modalSrc = readRepoFile('src/components/shared/PrivacyNoticeModal.tsx');

    assert.ok(loginSrc.includes('PrivacyNoticeModal'), 'LoginScreen must mount PrivacyNoticeModal');
    assert.ok(
      parentSrc.includes('PrivacyNoticeModal'),
      'ParentPortalView must mount PrivacyNoticeModal'
    );
    assert.ok(
      modalSrc.includes('Law No. 13') || modalSrc.includes('PDPPL'),
      'PrivacyNoticeModal must reference Qatar PDPPL'
    );
  });
});
