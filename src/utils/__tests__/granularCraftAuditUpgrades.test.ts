import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createServerApp } from '../../../server';
import { createSeedDatabase } from '../../data/seedData';
import { redactSecretsForLocalCache } from '../../services/storage/localPersistence';
import type { AfLDatabase } from '../../types/afl';

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
}

describe('8-Role Granular Craft Audit Upgrades (Waves 1–4)', () => {
  it('Wave 1: allows wrap-up mode in Firestore pushedFocusSignal validator', () => {
    const rules = readRepoFile('firestore.rules');
    assert.match(
      rules,
      /sig\.mode\s+in\s+\['eyes-front',\s*'quiet-coding',\s*'save-logoff',\s*'wrap-up'\]/,
      'firestore.rules must permit wrap-up mode for Wrap-Up Lock (3m)'
    );
  });

  it('Wave 1: strictly rejects bare pupil desk codes without FAM- prefix on POST /api/parent/verify-code', async () => {
    const seed = createSeedDatabase();
    const demoStudent = seed.students.find((s) => s.code === 'S301') ?? seed.students[0];
    const demoFirstName = (demoStudent.firstName || demoStudent.displayName.split(/\s+/)[0]).trim();
    const { app } = await createServerApp({ attachVite: false, skipInitialHydration: true });
    const server = await new Promise<import('node:http').Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;
    try {
      const bareRes = await fetch(`${baseUrl}/api/parent/verify-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: demoStudent.code, childName: demoFirstName }),
      });
      assert.equal(bareRes.status, 400, 'Bare desk code without FAM- prefix must return 400');
      const bareJson = (await bareRes.json()) as { ok?: boolean; error?: string };
      assert.equal(bareJson.ok, false);
      assert.ok(bareJson.error?.includes('FAM-'));

      const famRes = await fetch(`${baseUrl}/api/parent/verify-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: `FAM-${demoStudent.code}`, childName: demoFirstName }),
      });
      assert.equal(famRes.status, 200, 'Valid FAM- prefixed demo code with matching first name must succeed');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('Wave 1: redacts quickPin while preserving safe hasQuickPin flag and cleans up both uid/id staff docs', () => {
    const seed = createSeedDatabase();
    const dbWithPin = {
      ...seed,
      settings: {
        ...seed.settings,
        schedule: {
          ...seed.settings.schedule,
          staffAccounts: [
            {
              id: 'staff-1',
              uid: 'uid-1',
              displayName: 'Ms Nadia',
              email: 'nadia@school.edu.qa',
              role: 'teacher',
              active: true,
              assignedClasses: ['4A'],
              assignedYearGroups: ['Year 4'],
              quickPin: '6543',
              createdBy: 'Admin',
              createdAt: '2026-09-01T00:00:00Z',
            },
          ],
        },
      },
    } as AfLDatabase;

    const redacted = redactSecretsForLocalCache(dbWithPin);
    const staff = redacted.settings.schedule.staffAccounts?.[0];
    assert.equal(staff?.quickPin, undefined, 'Plaintext quickPin must be stripped from local cache');
    assert.equal(staff?.hasQuickPin, true, 'Safe hasQuickPin boolean must be preserved after redaction');

    const dataServiceSrc = readRepoFile('src/services/dataService.ts');
    assert.ok(
      dataServiceSrc.includes('redactSecretsForLocalCache(this.load())'),
      'exportFullBackupJson must redact secrets before export'
    );
    assert.ok(
      dataServiceSrc.includes("if (target.uid && target.uid !== target.id)"),
      'deleteStaffAccount must clean up both uid and id staffMembers documents'
    );
  });

  it('Wave 2: scrubs residual bird/falcon/owl/flamingo references from pupil simulators and tools library', () => {
    const simSrc = readRepoFile('src/components/shared/Ks2HardwareAndDataSimulators.tsx');
    const cyberSrc = readRepoFile('src/components/pupil/BinaryAndCyberLabs.tsx');
    const studioSrc = readRepoFile('src/components/shared/ComputingToolStudio.tsx');
    const boardSrc = readRepoFile('src/components/shared/LessonVisualConceptBoard.tsx');
    const toolsSrc = readRepoFile('src/data/ks2ToolsLibrary.ts');

    for (const [label, src] of [
      ['Ks2HardwareAndDataSimulators', simSrc],
      ['BinaryAndCyberLabs', cyberSrc],
      ['ComputingToolStudio', studioSrc],
      ['LessonVisualConceptBoard', boardSrc],
      ['ks2ToolsLibrary', toolsSrc],
    ] as const) {
      assert.doesNotMatch(src, /\b(falcon|flamingo|penguin|owl)\b/i, `${label} must contain zero bird references`);
    }
  });

  it('Wave 2 & 3: restores offline step across lesson switches, adds Exceeding Challenge audio, and mirrors .dark print resets', () => {
    const journeySrc = readRepoFile('src/components/pupil/SequencedLessonJourney.tsx');
    assert.ok(
      journeySrc.includes('offlineStepStorageKey, maxAllowedStep'),
      'Lesson-switch effect must restore offline step clamped to teacher pacing cap'
    );

    const homePackSrc = readRepoFile('src/components/pupil/HomeLearningPackView.tsx');
    assert.ok(
      homePackSrc.includes('Exceeding Challenge:') && homePackSrc.includes('border-b-4 active:border-b-0'),
      'Exceeding Challenge must use tactile 3D button styling and inline SpeechButton'
    );

    const pupilPortalSrc = readRepoFile('src/components/pupil/PupilPortal.tsx');
    assert.ok(
      pupilPortalSrc.includes('label: "Today\'s Lesson"') &&
        pupilPortalSrc.includes("label: 'Practice & Arcade'") &&
        pupilPortalSrc.includes("label: 'My Passport'"),
      'PupilPortal top-level navigation must use unified flagship tab labels'
    );

    const cssSrc = readRepoFile('src/index.css');
    assert.ok(cssSrc.includes('.dark .bg-surface'), 'index.css must mirror .dark alongside [data-color-mode="dark"]');
    assert.ok(
      cssSrc.includes('.dark .surface-elevated') && cssSrc.includes('.hero-mission-banner'),
      'index.css @media print must reset .surface-elevated and .hero-mission-banner to white paper / dark ink'
    );
  });

  it('Wave 4: stamps SIMS exports and Parent notices with Qatar UTC+3 ISO dates and logs granular duty audit details', () => {
    const analyticsSrc = readRepoFile('src/components/teacher/AnalyticsRosterTab.tsx');
    assert.ok(analyticsSrc.includes('Export Date (Qatar UTC+3)'));
    assert.ok(analyticsSrc.includes('Mastery Grade (M/WD/P/C/D)'));
    assert.ok(analyticsSrc.includes('Effort (1-5)'));
    assert.ok(analyticsSrc.includes('MyComputing_Markbook_${selectedClass.replace(/\\s+/g, \'_\')}_${qatarExportDate}.csv'));

    const rotaSrc = readRepoFile('src/components/teacher/MasterBreakDutyRotaPanel.tsx');
    assert.ok(rotaSrc.includes('actorName?: string'));
    assert.ok(rotaSrc.includes('After-School Duty ->'));

    const parentSrc = readRepoFile('src/components/parent/ParentPortalView.tsx');
    assert.ok(parentSrc.includes('getQatarClockParts(parsed).isoDate'));
  });

  it('Wave 5: enforces mandatory Safety Check first window, Dark Mode contrast parity, and KS2 curriculum terminology', () => {
    const gateSrc = readRepoFile('src/components/pupil/StudentSafetyCheckGate.tsx');
    assert.ok(
      gateSrc.includes('Online Safety Check') && gateSrc.includes('Complete Safety Check & Continue'),
      'StudentSafetyCheckGate must display clear KS2 Online Safety Check and portal entry CTA'
    );

    const pupilPortalSrc = readRepoFile('src/components/pupil/PupilPortal.tsx');
    assert.ok(
      pupilPortalSrc.includes('<StudentSafetyCheckGate') &&
        pupilPortalSrc.includes('!isTeacherPreview && !safetyCheckPassed') &&
        pupilPortalSrc.includes('window.sessionStorage.removeItem(safetyCheckStorageKey)'),
      'PupilPortal must block main tabs until Safety Check passes and clear gate state on sign out'
    );

    const vBarSrc = readRepoFile('src/components/pupil/PupilVirtualClassroomBar.tsx');
    assert.ok(
      vBarSrc.includes('resolveVisualAidForContext') &&
        vBarSrc.includes('3D Computing Lab') &&
        vBarSrc.includes('dark:bg-rose-950/65'),
      'PupilVirtualClassroomBar must resolve year-matched 3D Computing Lab titles and high-contrast dark Need Help button'
    );

    const vTabSrc = readRepoFile('src/components/teacher/VirtualClassroomTab.tsx');
    assert.ok(
      !vTabSrc.includes('Visual Diagram:') && !vTabSrc.includes('numbered hotspot'),
      'VirtualClassroomTab must use KS2 3D Computing Lab terminology without legacy Visual Diagram / hotspot jargon'
    );

    const cssSrc = readRepoFile('src/index.css');
    assert.ok(
      cssSrc.includes('.dark .bg-amber-50\\/90') &&
        cssSrc.includes('.dark .text-emerald-950') &&
        cssSrc.includes('.dark .bg-strand-data'),
      'index.css must remap translucent tints, deep ink tints, and preserve dark ink on Marigold pills'
    );
  });

  it('Wave 6: aligns 100% of official Teach Computing Curriculum (NCCE) KS2 units (3.1–6.6) and vocabulary list terms', async () => {
    const { NCCE_KS2_UNITS } = await import('../../data/ncceKs2CurriculumMap');
    const { lookupArabicComputingTerm } = await import('../../data/arabicComputingGlossary');

    assert.equal(NCCE_KS2_UNITS.length, 24);
    const missingVocab: string[] = [];
    for (const unitRef of NCCE_KS2_UNITS) {
      for (const word of unitRef.officialVocabulary) {
        if (!lookupArabicComputingTerm(word)) {
          missingVocab.push(`${unitRef.quickCode}:${word}`);
        }
      }
    }
    assert.deepEqual(
      missingVocab,
      [],
      `Expected 100% of official NCCE KS2 vocabulary words to resolve in arabicComputingGlossary, missing: ${missingVocab.join(', ')}`
    );

    const wordWallSrc = readRepoFile('src/components/pupil/PupilWordWallView.tsx');
    assert.ok(
      wordWallSrc.includes('getOfficialNcceVocabForUnit') &&
        wordWallSrc.includes('Official KS2 Curriculum Vocabulary'),
      'PupilWordWallView must surface official KS2 curriculum vocabulary per unit'
    );

    const currTabSrc = readRepoFile('src/components/teacher/CurriculumTab.tsx');
    assert.ok(
      currTabSrc.includes('getNcceUnitReference') && currTabSrc.includes('Teach Computing'),
      'CurriculumTab must display official Teach Computing quick codes and tools'
    );
  });

  it('Wave 7: enforces 144 NCCE verbatim LOs/432 SCs, zero cross-year leaks, 5-band M/WD/P/C/D descriptors, and British English Licence spelling', async () => {
    const { createSeedDatabase } = await import('../../data/seedData');
    const { SCHOOL_ACHIEVEMENT_SCALE } = await import('../schoolGradingSystem');
    const { generateTermReportCommentForPupil } = await import('../schoolIntelligenceEngine');

    const db = createSeedDatabase();
    assert.equal(db.lessons.length, 144);
    for (const lesson of db.lessons) {
      assert.match(
        lesson.learningObjective,
        /^To\s+/,
        `Lesson ${lesson.id} learningObjective must use official NCCE "To ..." format`
      );
      assert.equal(lesson.objectives.length, 3, `Lesson ${lesson.id} must have 3 NCCE success criteria`);
      for (const obj of lesson.objectives) {
        assert.match(
          obj.text,
          /^I\s+(?:can|know)\s+/i,
          `Lesson ${lesson.id} success criterion must use official NCCE "I can/know ..." format`
        );
      }
    }

    // Zero cross-year concept leaks
    const y3u2l1 = db.lessons.find((l) => l.id === 'y3-u2-l1');
    const y3u6l5 = db.lessons.find((l) => l.id === 'y3-u6-l5');
    const y5u4l6 = db.lessons.find((l) => l.id === 'y5-u4-l6');
    assert.doesNotMatch(JSON.stringify(y3u2l1?.gameData), /spreadsheet/i);
    assert.doesNotMatch(JSON.stringify(y3u6l5?.exceedingChallenge), /\bvariable\b/i);
    assert.doesNotMatch(JSON.stringify(y5u4l6?.exceedingChallenge), /\bHTML\b/);

    // 5-band M/WD/P/C/D KS2 curriculum expectations and clean non-duplicated report comments
    assert.equal(SCHOOL_ACHIEVEMENT_SCALE.length, 5);
    for (const band of SCHOOL_ACHIEVEMENT_SCALE) {
      assert.ok(
        band.ks2CurriculumExpectation.length >= 40,
        `Achievement band ${band.code} must include a rich ks2CurriculumExpectation`
      );
    }
    const sampleStudent = db.students[0];
    db.settings.schedule.termAchievementOverrides = {
      ...(db.settings.schedule.termAchievementOverrides ?? {}),
      [`${sampleStudent.code}::Term 1`]: 'WD',
    };
    const wdComment = generateTermReportCommentForPupil(db, sampleStudent, 'Term 1', 'formal-british');
    assert.ok(wdComment.comment.includes('Well-developed (WD — above the required level)'));
    assert.ok(!wdComment.comment.includes('Well-developed (WD — Well-developed'));

    // Adaptive 3-step progressive hints (Visual Clue + Block Clue)
    const hintSrc = readRepoFile('src/components/PupilHintDrawer.tsx');
    assert.ok(
      hintSrc.includes('2. Block Clue') && hintSrc.includes('2. Visual Clue'),
      'PupilHintDrawer must support both 2. Block Clue (Programming) and 2. Visual Clue (non-programming)'
    );

    // British English Licence (noun) across checked UI/print files
    for (const relPath of [
      'src/components/teacher/ESafetyCompliancePanel.tsx',
      'src/components/teacher/GovernorsExecutiveBriefingPanel.tsx',
      'src/components/pupil/PupilSkillPassportCard.tsx',
      'src/components/pupil/PupilESafetyPledgeModal.tsx',
      'src/utils/parentSuitePrintEngine.ts',
    ]) {
      assert.doesNotMatch(
        readRepoFile(relPath),
        /\bLab Licenses?\b|\bE-Safety Licenses?\b/,
        `Found US spelling "License" in ${relPath}`
      );
    }
  });
});


