import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LessonSlidesRequestSchema,
  SmartReplyRequestSchema,
  StudyCoachRequestSchema,
  TtsRequestSchema,
  VerifyPinRequestSchema,
  WordQuestRequestSchema,
} from '../../server/schemas';
import {
  deepStripUndefinedValue,
  mergeByKey,
  mergeScheduleFromCloud,
  sanitiseScheduleForCloudDoc,
  toFirestoreId,
} from '../../services/storage/firestoreHelpers';
import type { AdaptiveRagPack, ScheduleSettings } from '../../types/afl';
import { renderPrintBlocks } from '../printDocument';

test('Layer 1 Zod API schemas validate, normalise, and reject invalid payloads safely', () => {
  // VerifyPinRequestSchema
  const pinOk = VerifyPinRequestSchema.safeParse({ pin: ' 2361 ', role: 'slt' });
  assert.equal(pinOk.success, true);
  if (pinOk.success) {
    assert.equal(pinOk.data.pin, '2361');
    assert.equal(pinOk.data.role, 'slt');
  }
  const pinRoleFallback = VerifyPinRequestSchema.safeParse({ pin: '2361', role: 'unknown' });
  assert.equal(pinRoleFallback.success, true);
  if (pinRoleFallback.success) {
    assert.equal(pinRoleFallback.data.role, 'admin');
  }
  const pinEmpty = VerifyPinRequestSchema.safeParse({ pin: '   ', role: 'admin' });
  assert.equal(pinEmpty.success, false);

  // LessonSlidesRequestSchema
  const slidesOk = LessonSlidesRequestSchema.safeParse({
    lessonTitle: 'Stop-Frame Storyboards',
    steps: ['Step 1', 123, '  Step 2  '],
    wordWall: [
      { term: 'Frame', definition: 'One still picture in an animation' },
      { term: 'Incomplete' },
    ],
  });
  assert.equal(slidesOk.success, true);
  if (slidesOk.success) {
    assert.equal(slidesOk.data.yearGroup, 'Year 4');
    assert.deepEqual(slidesOk.data.steps, ['Step 1', 'Step 2']);
    assert.deepEqual(slidesOk.data.wordWall, ['Frame: One still picture in an animation']);
    assert.equal(slidesOk.data.forceRefresh, false);
  }
  assert.equal(LessonSlidesRequestSchema.safeParse({ lessonTitle: '' }).success, false);

  // WordQuestRequestSchema
  assert.equal(
    WordQuestRequestSchema.safeParse({
      wordWall: [{ term: 'Loop', definition: 'Repeat instructions' }],
    }).success,
    false
  );
  const wqOk = WordQuestRequestSchema.safeParse({
    wordWall: [
      { term: 'Loop', definition: 'Repeat instructions' },
      { term: 'Sprite', definition: 'A character in Scratch' },
    ],
  });
  assert.equal(wqOk.success, true);

  // StudyCoachRequestSchema
  assert.equal(StudyCoachRequestSchema.safeParse({ mode: 'ask', question: '   ' }).success, false);
  assert.equal(
    StudyCoachRequestSchema.safeParse({ mode: 'ask', question: 'What is a variable?' }).success,
    true
  );
  assert.equal(StudyCoachRequestSchema.safeParse({ mode: 'invalid' }).success, false);

  // TtsRequestSchema
  const ttsOk = TtsRequestSchema.safeParse({ text: 'Hello Year 4!', voice: 'NotAVoice' });
  assert.equal(ttsOk.success, true);
  if (ttsOk.success) {
    assert.equal(ttsOk.data.voice, 'Kore');
  }
  assert.equal(TtsRequestSchema.safeParse({ text: '' }).success, false);

  // SmartReplyRequestSchema
  const srOk = SmartReplyRequestSchema.safeParse({ pupilMessage: 'I am stuck on loops' });
  assert.equal(srOk.success, true);
  if (srOk.success) {
    assert.equal(srOk.data.studentName, 'Pupil');
    assert.equal(srOk.data.yearGroup, 'Year 4');
  }
  assert.equal(SmartReplyRequestSchema.safeParse({ pupilMessage: '' }).success, false);
});

test('Layer 2 Firestore helpers strip undefined while preserving Date/sentinel objects and subcollection isolation', () => {
  assert.equal(toFirestoreId('S301 / lesson:1'), 'S301___lesson_1');
  assert.equal(toFirestoreId(''), 'item');

  class FakeFieldValueSentinel {
    readonly _methodName = 'serverTimestamp';
  }
  const now = new Date('2026-12-23T08:00:00Z');
  const sentinel = new FakeFieldValueSentinel();

  const cleaned = deepStripUndefinedValue({
    a: 1,
    b: undefined,
    nested: { keep: 'ok', drop: undefined, date: now, sentinel },
    arr: [1, undefined, { x: 2, y: undefined }],
  }) as Record<string, unknown>;

  assert.equal('b' in cleaned, false);
  const nested = cleaned.nested as Record<string, unknown>;
  assert.equal(nested.date, now);
  assert.equal(nested.sentinel, sentinel);
  assert.equal('drop' in nested, false);
  assert.deepEqual(cleaned.arr, [1, { x: 2 }]);

  const mockSchedule = {
    academicYearLabel: '2026–2027',
    pupilSubmissions: [{ id: 'sub-1' }],
    behaviourRecords: [{ id: 'beh-1' }],
    lessonFeedback: [{ id: 'fb-1' }],
    labObservations: [{ id: 'obs-1' }],
    bugJournalEntries: [{ id: 'bug-1' }],
  } as unknown as ScheduleSettings;

  const cloudDoc = sanitiseScheduleForCloudDoc(mockSchedule);
  assert.equal(cloudDoc.academicYearLabel, '2026–2027');
  assert.equal('pupilSubmissions' in cloudDoc, false);
  assert.equal('behaviourRecords' in cloudDoc, false);
  assert.equal('lessonFeedback' in cloudDoc, false);
  assert.equal('labObservations' in cloudDoc, false);
  assert.equal('bugJournalEntries' in cloudDoc, false);

  const merged = mergeByKey(
    [
      { id: '1', v: 'local-1' },
      { id: '2', v: 'local-2' },
    ],
    [
      { id: '2', v: 'cloud-2' },
      { id: '3', v: 'cloud-3' },
    ],
    (item) => item.id,
    2
  );
  assert.deepEqual(merged, [
    { id: '1', v: 'local-1' },
    { id: '2', v: 'cloud-2' },
  ]);
});

test('Layer 3 declarative printDocument escapes HTML payloads safely across all block types', () => {
  const html = renderPrintBlocks([
    { kind: 'note', label: 'Note <Teacher>', text: '<script>alert(1)</script>' },
    { kind: 'card', text: 'A & B "quoted"' },
    { kind: 'steps', items: ['Open Scratch', 'Drag <block>'] },
    { kind: 'tip', label: 'Reminder', text: 'Save work!' },
  ]);

  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('A &amp; B &quot;quoted&quot;'));
  assert.ok(html.includes('<span class="print-step-num">2</span><span>Drag &lt;block&gt;</span>'));
  assert.ok(html.includes('<div class="print-tip"><strong>Reminder:</strong> Save work!</div>'));
});

test('mergeScheduleFromCloud preserves freshly generated Green RAG adaptive packs against stale cloud snapshots', () => {
  const defaults = {
    activeTerm: 'Term 1',
    unlockMode: 'calendar-auto',
    simulatedDate: null,
    manualUnlockedWeekByTerm: {},
    weekOverrides: {},
    weeklyLessonOrder: {},
  } as ScheduleSettings;

  const greenPack: AdaptiveRagPack = {
    id: 'rag_S501_u2-l6',
    studentCode: 'S501',
    unitId: 'y5-u2',
    lessonId: 'u2-l6',
    rag: 'green',
    explanation: 'Superb mastery, Maya!',
    activityTitle: 'Greater Depth Stretch Mission — Unit 2 · Video Production',
    activitySteps: ['Step 1', 'Step 2', 'Step 3'],
    recommendedAction: 'studio',
    createdAt: '2026-12-24T06:20:44.000Z',
  };

  const localSchedule: ScheduleSettings = {
    ...defaults,
    mutePupilAudio: true,
    adaptiveRagPacks: [greenPack],
  };

  // Simulate an older cloud snapshot arriving without the newly created adaptiveRagPacks
  const mergedAfterStale = mergeScheduleFromCloud(defaults, localSchedule, {
    activeTerm: 'Term 1',
    adaptiveRagPacks: [],
  });
  assert.equal(mergedAfterStale.adaptiveRagPacks?.length, 1);
  assert.equal(mergedAfterStale.adaptiveRagPacks?.[0].id, 'rag_S501_u2-l6');
  assert.equal(mergedAfterStale.adaptiveRagPacks?.[0].rag, 'green');
  assert.equal(mergedAfterStale.mutePupilAudio, true);

  // Completion flag set locally must never be lost if cloud has an older incomplete copy
  const completedLocal: ScheduleSettings = {
    ...localSchedule,
    adaptiveRagPacks: [{ ...greenPack, completedByPupil: true, completedAt: '2026-12-24T06:21:00.000Z' }],
  };
  const mergedAfterComplete = mergeScheduleFromCloud(defaults, completedLocal, {
    adaptiveRagPacks: [{ ...greenPack, completedByPupil: false }],
  });
  assert.equal(mergedAfterComplete.adaptiveRagPacks?.[0].completedByPupil, true);
});

test('Audit fixes: cloud schedule keeps live classroom controls while isolating subcollections and preserving local data', () => {
  const defaults = {
    activeTerm: 'Term 1',
    unlockMode: 'calendar-auto',
    simulatedDate: null,
    manualUnlockedWeekByTerm: {},
    weekOverrides: {},
    weeklyLessonOrder: {},
  } as ScheduleSettings;

  const fullSchedule = {
    ...defaults,
    mutePupilAudio: true,
    examLockdownClasses: { '5A': { active: true, lockedAt: '2026-12-24T08:00:00Z', message: 'Exam' } },
    schoolDriveFolderId: 'folder-abc',
    schoolExtraResourceLinks: [{ id: 'r1', title: 'Scratch', url: 'https://scratch.mit.edu' }],
    staffAccounts: [{ id: 'st-1', email: 'teacher@nis.edu.qa', displayName: 'Ms A', role: 'teacher', active: true, assignedClasses: ['5A'], assignedYearGroups: ['Year 5'], createdBy: 'admin', createdAt: '2026-12-24T00:00:00Z' }],
    savedExams: [{ id: 'ex-1' }],
    actionPlans: [{ id: 'ap-1' }],
    safeguardingAlerts: [{ id: 'sg-1' }],
    pupilGamification: { S501: { studentCode: 'S501', coins: 250, streakDays: 4, unlockedBirdIds: ['b1'], badges: [] } },
  } as unknown as ScheduleSettings;

  const cloudDoc = sanitiseScheduleForCloudDoc(fullSchedule);
  // Lightweight live controls MUST stay in root schedule doc
  assert.equal(cloudDoc.mutePupilAudio, true);
  assert.ok('examLockdownClasses' in cloudDoc);
  assert.equal(cloudDoc.schoolDriveFolderId, 'folder-abc');
  assert.ok('schoolExtraResourceLinks' in cloudDoc);
  // High-volume subcollection-backed stores MUST be stripped from root schedule doc
  assert.equal('staffAccounts' in cloudDoc, false);
  assert.equal('savedExams' in cloudDoc, false);
  assert.equal('actionPlans' in cloudDoc, false);
  assert.equal('safeguardingAlerts' in cloudDoc, false);
  assert.equal('pupilGamification' in cloudDoc, false);

  // Merging a root cloud snapshot that omits subcollection-backed fields must preserve local copies
  const merged = mergeScheduleFromCloud(defaults, fullSchedule, {
    activeTerm: 'Term 2',
    mutePupilAudio: false,
  });
  assert.equal(merged.activeTerm, 'Term 2');
  assert.equal(merged.mutePupilAudio, false);
  assert.equal(merged.staffAccounts?.length, 1);
  assert.equal(merged.savedExams?.length, 1);
  assert.equal(merged.actionPlans?.length, 1);
  assert.equal(merged.safeguardingAlerts?.length, 1);
  assert.equal(merged.pupilGamification?.S501?.coins, 250);
});

test('Audit fixes: cleanPdfText preserves Arabic script and hasArabicText detects bilingual content', async () => {
  const { cleanPdfText, hasArabicText } = await import('../whitePdfPrinter');
  const bilingual = 'Algorithm — الخوارزمية (خطوات مرتبة لحل المشكلة) ✓';
  const cleaned = cleanPdfText(bilingual);
  assert.equal(hasArabicText(cleaned), true);
  assert.ok(cleaned.includes('Algorithm'));
  assert.ok(cleaned.includes('الخوارزمية'));
  assert.ok(cleaned.includes('خطوات مرتبة لحل المشكلة'));
  assert.ok(cleaned.includes('[OK]'));
  assert.equal(hasArabicText('Pure English Year 5 Computing'), false);
});

test('Audit fixes: isSchoolInSessionNow respects passed live timestamp across bell transitions', async () => {
  const { isSchoolInSessionNow } = await import('../schoolTimetableEngine');
  // Sunday 2026-12-20 09:30 local time (in school hours) vs 16:30 local time (after school)
  const duringSchool = new Date(2026, 11, 20, 9, 30, 0);
  const afterSchool = new Date(2026, 11, 20, 16, 30, 0);
  assert.equal(isSchoolInSessionNow(undefined, duringSchool).inSchoolHours, true);
  assert.equal(isSchoolInSessionNow(undefined, afterSchool).inSchoolHours, false);
});


