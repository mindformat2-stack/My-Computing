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
  sanitiseScheduleForCloudDoc,
  toFirestoreId,
} from '../../services/storage/firestoreHelpers';
import type { ScheduleSettings } from '../../types/afl';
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
