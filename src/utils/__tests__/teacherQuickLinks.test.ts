import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  ADMIN_DEFAULT_PINS,
  canStaffAccessClass,
  filterRecentHistoryForStaff,
  formatCompactUnitLabel,
  formatRelativeMarkingTime,
  formatResumePillLabel,
  getAvailableQuickTools,
  getDefaultPinnedQuickLinks,
  getQuickToolsByHub,
  MAX_PINNED_QUICK_LINKS,
  MAX_RECENT_MARKING_HISTORY,
  recordRecentMarkingInHistory,
  resolveFirstAssignedClass,
  sanitisePinnedQuickLinks,
  STANDARD_TEACHER_DEFAULT_PINS,
  togglePinnedQuickLink,
} from '../teacherQuickLinks';
import type { RecentMarkingContext } from '../../types/afl';

const ROOT = process.cwd();

describe('Teacher Pinned Quick Links & Recent Class Quick-Resume Pill', () => {
  it('provides exact smart role defaults for standard teachers vs admins', () => {
    assert.deepEqual(getDefaultPinnedQuickLinks(false), [
      'spotlight-lock',
      'speed-mark',
      'todays-duties',
    ]);
    assert.deepEqual(getDefaultPinnedQuickLinks(true), [
      'spotlight-lock',
      'master-duty-rota',
      'sims-csv-export',
    ]);
    assert.equal(STANDARD_TEACHER_DEFAULT_PINS.length, MAX_PINNED_QUICK_LINKS);
    assert.equal(ADMIN_DEFAULT_PINS.length, MAX_PINNED_QUICK_LINKS);
  });

  it('filters admin-only tools out of hubs for standard teachers', () => {
    const teacherTools = getAvailableQuickTools(false);
    const adminTools = getAvailableQuickTools(true);

    assert.ok(adminTools.length > teacherTools.length);
    assert.equal(
      teacherTools.some((t) => t.id === 'master-duty-rota' || t.id === 'sims-csv-export' || t.id === 'slt-reports'),
      false
    );
    assert.equal(
      adminTools.some((t) => t.id === 'master-duty-rota') &&
        adminTools.some((t) => t.id === 'sims-csv-export'),
      true
    );

    const teacherHubs = getQuickToolsByHub(false).map((g) => g.hub);
    const adminHubs = getQuickToolsByHub(true).map((g) => g.hub);
    assert.deepEqual(teacherHubs, ['Teach Live', 'Assess & Markbook', 'Timetable & Duties']);
    assert.deepEqual(adminHubs, [
      'Teach Live',
      'Assess & Markbook',
      'Timetable & Duties',
      'Reports & Admin',
    ]);
  });

  it('enforces max 3 active pins, allows unpin/re-pin swaps, and blocks disallowed admin pins', () => {
    const start = getDefaultPinnedQuickLinks(false);
    const blocked = togglePinnedQuickLink(start, 'pupil-profiles', false);
    assert.equal(blocked.status, 'max-reached');
    assert.deepEqual(blocked.next, start);

    const disallowed = togglePinnedQuickLink(['spotlight-lock'], 'sims-csv-export', false);
    assert.equal(disallowed.status, 'disallowed');
    assert.deepEqual(disallowed.next, ['spotlight-lock']);

    const unpinned = togglePinnedQuickLink(start, 'todays-duties', false);
    assert.equal(unpinned.status, 'unpinned');
    assert.deepEqual(unpinned.next, ['spotlight-lock', 'speed-mark']);

    const pinned = togglePinnedQuickLink(unpinned.next, 'pupil-profiles', false);
    assert.equal(pinned.status, 'pinned');
    assert.deepEqual(pinned.next, ['spotlight-lock', 'speed-mark', 'pupil-profiles']);
  });

  it('sanitises stored pin arrays safely while honouring intentional empty lists', () => {
    assert.deepEqual(
      sanitisePinnedQuickLinks(
        ['spotlight-lock', 'sims-csv-export', 'spotlight-lock', 'speed-mark', 'bad-id', 'my-timetable', 'lab-magic'],
        false
      ),
      ['spotlight-lock', 'speed-mark', 'my-timetable']
    );
    assert.deepEqual(sanitisePinnedQuickLinks([], false), []);
    assert.deepEqual(sanitisePinnedQuickLinks(undefined, true), getDefaultPinnedQuickLinks(true));
  });

  it('maintains a rolling deduplicated history of the last 3 marked class/unit pairs', () => {
    const makeCtx = (className: string, unitId: string, unitTitle: string, minsAgo: number): RecentMarkingContext => ({
      className,
      yearGroup: 'Year 4',
      unitId,
      unitTitle,
      tabTarget: 'speed-mark',
      updatedAt: new Date(Date.now() - minsAgo * 60_000).toISOString(),
    });

    let history: RecentMarkingContext[] = [];
    history = recordRecentMarkingInHistory(history, makeCtx('4T', 'u1', 'Unit 1: Systems', 30));
    history = recordRecentMarkingInHistory(history, makeCtx('4C', 'u2', 'Unit 2: Media', 20));
    history = recordRecentMarkingInHistory(history, makeCtx('4E', 'u3', 'Unit 3: Coding', 10));
    history = recordRecentMarkingInHistory(history, makeCtx('5R', 'u4', 'Unit 4: Data', 5));

    assert.equal(history.length, MAX_RECENT_MARKING_HISTORY);
    assert.deepEqual(
      history.map((h) => h.className),
      ['5R', '4E', '4C']
    );

    // Re-marking 4E/u3 promotes it to the top without creating a duplicate
    history = recordRecentMarkingInHistory(history, makeCtx('4E', 'u3', 'Unit 3: Coding', 1));
    assert.equal(history.length, 3);
    assert.deepEqual(
      history.map((h) => `${h.className}:${h.unitId}`),
      ['4E:u3', '5R:u4', '4C:u2']
    );
  });

  it('strictly enforces KCSIE class scoping on Recent Class history and Start Marking fallback', () => {
    const sampleHistory: RecentMarkingContext[] = [
      {
        className: '4T',
        yearGroup: 'Year 4',
        unitId: 'y4-u3',
        unitTitle: 'Unit 3: Coding with Scratch',
        tabTarget: 'speed-mark',
        updatedAt: '2027-01-01T10:00:00.000Z',
      },
      {
        className: '6S',
        yearGroup: 'Year 6',
        unitId: 'y6-u2',
        unitTitle: 'Unit 2: Spreadsheets',
        tabTarget: 'heatmap',
        updatedAt: '2027-01-01T09:00:00.000Z',
      },
    ];

    assert.equal(canStaffAccessClass('4T', { isAdmin: false, assignedClasses: ['4T'] }), true);
    assert.equal(canStaffAccessClass('6S', { isAdmin: false, assignedClasses: ['4T'] }), false);
    assert.equal(canStaffAccessClass('6S', { isAdmin: true, assignedClasses: ['4T'] }), true);

    const scoped = filterRecentHistoryForStaff(sampleHistory, {
      isAdmin: false,
      assignedClasses: ['4T'],
    });
    assert.deepEqual(
      scoped.map((s) => s.className),
      ['4T']
    );

    const adminScoped = filterRecentHistoryForStaff(sampleHistory, {
      isAdmin: true,
      assignedClasses: ['4T'],
    });
    assert.equal(adminScoped.length, 2);

    assert.equal(
      resolveFirstAssignedClass({
        isAdmin: false,
        assignedClasses: ['4T', '5C'],
        allClassNames: ['3R', '4T', '5C'],
      }),
      '4T'
    );
    assert.equal(
      resolveFirstAssignedClass({
        isAdmin: true,
        assignedClasses: [],
        allClassNames: ['3R', '4T'],
      }),
      '3R'
    );
  });

  it('formats Resume Pill labels and British English relative timestamps accurately', () => {
    assert.equal(formatCompactUnitLabel('Unit 3: Coding with Scratch'), 'Unit 3 (Coding)');
    assert.equal(formatCompactUnitLabel('Unit 2: Data Logging'), 'Unit 2 (Data Logging)');
    const pill = formatResumePillLabel({
      className: '4T',
      yearGroup: 'Year 4',
      unitId: 'y4-u3',
      unitTitle: 'Unit 3: Coding with Scratch',
      tabTarget: 'speed-mark',
      updatedAt: '2027-01-01T10:00:00.000Z',
    });
    assert.match(pill, /Unit 3 \(Coding\)$/);

    const now = Date.parse('2027-01-01T10:12:00.000Z');
    assert.equal(formatRelativeMarkingTime('2027-01-01T10:11:45.000Z', now), 'Last marked just now');
    assert.equal(formatRelativeMarkingTime('2027-01-01T10:11:00.000Z', now), 'Last marked 1 min ago');
    assert.equal(formatRelativeMarkingTime('2027-01-01T10:00:00.000Z', now), 'Last marked 12 mins ago');
    assert.equal(formatRelativeMarkingTime('2027-01-01T08:12:00.000Z', now), 'Last marked 2 hrs ago');
    assert.equal(formatRelativeMarkingTime('2026-12-31T10:12:00.000Z', now), 'Last marked yesterday');
  });

  it('keeps firestore.rules, firebase-blueprint.json, and QuickAccessBar house-style compliant', () => {
    const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
    const blueprint = fs.readFileSync(path.join(ROOT, 'firebase-blueprint.json'), 'utf8');
    const quickBar = fs.readFileSync(
      path.join(ROOT, 'src/components/teacher/TeacherQuickAccessBar.tsx'),
      'utf8'
    );

    assert.match(rules, /match \/staffPreferences\/\{staffId\}/);
    assert.match(rules, /request\.auth\.uid == staffId/);
    assert.match(rules, /d\.pinnedQuickLinks\.size\(\) <= 3/);
    assert.match(rules, /d\.recentMarkingHistory\.size\(\) <= 3/);

    assert.match(blueprint, /"\/schools\/\{schoolId\}\/staffPreferences\/\{staffId\}"/);
    assert.match(blueprint, /"StaffPreferences"/);

    // Zero off-brand Tailwind palettes & British English "Customise"
    assert.equal(
      /\b(?:bg|text|border|ring|from|to|via)-(?:indigo|sky|purple|violet|fuchsia|pink|cyan|teal|rose)-/.test(
        quickBar
      ),
      false,
      'TeacherQuickAccessBar must use only canonical house-style colours'
    );
    assert.match(quickBar, /Customise/);
    assert.equal(/\bCustomize\b/.test(quickBar), false);
  });
});
