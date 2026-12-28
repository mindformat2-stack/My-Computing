import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import type { AfLDatabase } from '../../types/afl';
import { buildBsoGovernorExecutiveSummary } from '../bsoExecutiveSummaryEngine';
import { computeLiveClassMisconceptions } from '../misconceptionRadarEngine';
import type { Ks2StrandMasteryReport } from '../strandMasteryEngine';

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

describe('Wave 4 Responsive Teaching, Executive Reporting, Audio Vocabulary & Power-User Upgrades', () => {
  it('1. Live Class Misconception Radar ranks shared Bug Journal clusters per class and generates a 60s mini-plenary script', () => {
    const mockDb = {
      students: [
        { code: 'Y5A01', displayName: 'Omar Ali', className: '5A', yearGroup: 'Year 5', active: true },
        { code: 'Y5A02', displayName: 'Noor Zaki', className: '5A', yearGroup: 'Year 5', active: true },
        { code: 'Y5A03', displayName: 'Kareem Sami', className: '5A', yearGroup: 'Year 5', active: true },
        { code: 'Y5A04', displayName: 'Lina Tariq', className: '5A', yearGroup: 'Year 5', active: true },
        { code: 'Y5B01', displayName: 'Zaid Hassan', className: '5B', yearGroup: 'Year 5', active: true },
      ],
      settings: {
        schedule: {
          bugJournalEntries: [
            {
              id: 'b1',
              studentCode: 'Y5A01',
              unitId: 'y5-u6-quizzes',
              lessonId: 'l1',
              lessonTitle: 'Selection in Quizzes',
              questionPrompt: 'Why use IF–THEN–ELSE instead of two separate IF blocks?',
              options: ['Runs exactly one branch cleanly', 'Deletes variables'],
              correctIndex: 0,
              explanation: 'ELSE guarantees the fallback runs only when the condition is false.',
              missedAt: '2026-10-08T08:00:00Z',
            },
            {
              id: 'b2',
              studentCode: 'Y5A02',
              unitId: 'y5-u6-quizzes',
              lessonId: 'l1',
              lessonTitle: 'Selection in Quizzes',
              questionPrompt: 'Why use IF–THEN–ELSE instead of two separate IF blocks?',
              options: ['Runs exactly one branch cleanly', 'Deletes variables'],
              correctIndex: 0,
              explanation: 'ELSE guarantees the fallback runs only when the condition is false.',
              missedAt: '2026-10-08T08:05:00Z',
            },
            {
              id: 'b3',
              studentCode: 'Y5A03',
              unitId: 'y5-u6-quizzes',
              lessonId: 'l1',
              lessonTitle: 'Selection in Quizzes',
              questionPrompt: 'Fixed bug should be excluded',
              options: ['A', 'B'],
              correctIndex: 0,
              explanation: 'Already fixed',
              missedAt: '2026-10-08T08:00:00Z',
              fixedAt: '2026-10-08T08:10:00Z',
            },
            {
              id: 'b4',
              studentCode: 'Y5B01',
              unitId: 'y5-u6-quizzes',
              lessonId: 'l1',
              lessonTitle: 'Selection in Quizzes',
              questionPrompt: 'Other class bug should be excluded',
              options: ['A', 'B'],
              correctIndex: 0,
              explanation: 'Other class',
              missedAt: '2026-10-08T08:00:00Z',
            },
          ],
        },
      },
    } as unknown as AfLDatabase;

    const radar = computeLiveClassMisconceptions(mockDb, '5A', 3);
    assert.equal(radar.openBugCount, 2);
    assert.equal(radar.topClusters.length, 1);
    assert.equal(radar.topClusters[0].affectedPupilCount, 2);
    assert.equal(radar.topClusters[0].classSharePct, 50);
    assert.deepEqual(radar.topClusters[0].affectedPupilNames, ['Noor', 'Omar']);
    assert.ok(radar.whiteboardPlenaryScript.includes('60-Second Mini-Plenary · Class 5A'));

    const dashSrc = readText('src/components/teacher/TeacherTodayDashboard.tsx');
    assert.ok(dashSrc.includes('Live Class Misconception Radar'));
    assert.ok(dashSrc.includes('Copy 60s Mini-Plenary'));
  });

  it('2. BSO / Governor Executive Summary synthesises attainment, 4-strand mastery, and value-added progress cleanly', () => {
    const strandReport: Ks2StrandMasteryReport = {
      strands: [
        {
          strand: 'Programming',
          shortLabel: 'Programming',
          colorHex: '#0F8B6D',
          unitCount: 8,
          lessonCount: 48,
          quizSubmissions: 100,
          assessedRecords: 100,
          avgQuizPct: 86,
          greenRatePct: 82,
          verifiedGreenPct: 80,
          masteryIndexPct: 84,
        },
        {
          strand: 'Data & Information',
          shortLabel: 'Data & Info',
          colorHex: '#D98A16',
          unitCount: 4,
          lessonCount: 24,
          quizSubmissions: 50,
          assessedRecords: 50,
          avgQuizPct: 72,
          greenRatePct: 68,
          verifiedGreenPct: 64,
          masteryIndexPct: 70,
        },
      ],
      overallMasteryPct: 77,
      strongestStrand: {
        strand: 'Programming',
        shortLabel: 'Programming',
        colorHex: '#0F8B6D',
        unitCount: 8,
        lessonCount: 48,
        quizSubmissions: 100,
        assessedRecords: 100,
        avgQuizPct: 86,
        greenRatePct: 82,
        verifiedGreenPct: 80,
        masteryIndexPct: 84,
      },
      focusStrand: {
        strand: 'Data & Information',
        shortLabel: 'Data & Info',
        colorHex: '#D98A16',
        unitCount: 4,
        lessonCount: 24,
        quizSubmissions: 50,
        assessedRecords: 50,
        avgQuizPct: 72,
        greenRatePct: 68,
        verifiedGreenPct: 64,
        masteryIndexPct: 70,
      },
      hasEvidence: true,
    };

    const summary = buildBsoGovernorExecutiveSummary({
      schoolName: 'Newton International School West Bay',
      scopeLabel: 'All KS2 · Term 1',
      dateLabel: '28 December 2026',
      totalPupils: 483,
      meanMark25: 20.4,
      expectedPlusPct: 86,
      greaterDepthPct: 31,
      strandMastery: strandReport,
      valueAddedAvgDeltaPct: 24,
      valueAddedImprovedPct: 88,
    });

    assert.ok(summary.includes('483 active KS2 pupils'));
    assert.ok(summary.includes('20.4/25'));
    assert.ok(summary.includes('86% working at Expected Standard or above'));
    assert.ok(summary.includes('Programming (84%)'));
    assert.ok(summary.includes('Data & Information (70%)'));
    assert.ok(summary.includes('+24% (88% of paired pupils improved)'));

    const sltSrc = readText('src/components/teacher/SltReportsTab.tsx');
    assert.ok(sltSrc.includes('Copy BSO / Governor Summary'));
  });

  it('3. PupilWordWallView ships Audio-Match Vocabulary Drill with TTS and screen-reader feedback', () => {
    const src = readText('src/components/pupil/PupilWordWallView.tsx');
    assert.ok(src.includes('Audio-Match Drill'));
    assert.ok(src.includes('Audio-Match Vocabulary Drill'));
    assert.ok(src.includes('announceToScreenReader('));
    assert.ok(src.includes('Hear definition read aloud'));
  });

  it('4. TeacherShortcutsModal uses ModalDialog and is wired to ? shortcut in TeacherCommandCentre', () => {
    const modalSrc = readText('src/components/teacher/TeacherShortcutsModal.tsx');
    assert.ok(modalSrc.includes('<ModalDialog'));
    assert.ok(modalSrc.includes('Teacher Keyboard Shortcuts'));

    const hubSrc = readText('src/components/teacher/TeacherCommandCentre.tsx');
    assert.ok(hubSrc.includes("e.key === '?'"));
    assert.ok(hubSrc.includes('Shortcuts (?)'));
    assert.ok(hubSrc.includes('<TeacherShortcutsModal'));
  });

  it('5. Remaining arbitrary hex Tailwind utilities across src/components stay tightly bounded (<= 105)', () => {
    const files = listTsxFiles(path.join(ROOT, 'src/components'));
    const hexUtilityRe =
      /(?:[a-z0-9-]+:)*(?:bg|text|border|ring|from|via|to|fill|stroke|accent|divide|outline|shadow)-\[#[0-9A-Fa-f]{3,8}(?:\/[0-9]+)?\]/g;
    let remaining = 0;
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const hits = content.match(hexUtilityRe);
      if (hits) remaining += hits.length;
    }
    assert.ok(
      remaining <= 105,
      `Expected <= 105 arbitrary hex Tailwind utilities across src/components, got ${remaining}`
    );
  });
});
