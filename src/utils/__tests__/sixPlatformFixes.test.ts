import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createDefaultScheduleSettings, createSeedDatabase } from '../../data/seedData';
import {
  mergeDirectMessages,
  mergeNotifications,
  mergeSafeguardingAlerts,
  mergeScheduleFromCloud,
} from '../../services/storage/firestoreHelpers';
import type { AppNotification, DirectMessage, SafeguardingAlert } from '../../types/afl';
import { buildPrintableSkillPassportHtml } from '../finalEightFeaturesEngine';
import { buildHouseStyleCertificateHtml } from '../ipProtection';
import {
  buildDigitalLeaderLanyardHtml,
  buildParentCertificateHtml,
  buildTransitionPassportHtml,
} from '../ks2ExcellenceEngine';
import { getMaxAllowedStepIndex } from '../sequencedLearningEngine';

const ROOT = process.cwd();
const readRepoFile = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Fix 1: Teaching presentation provides Finish button on final slide and advances to next milestone', () => {
  const deck = readRepoFile('src/components/shared/LessonPresentationDeck.tsx');
  assert.match(deck, /onFinish\?:\s*\(\)\s*=>\s*void/);
  assert.match(deck, /finishLabel\?:\s*string/);
  assert.match(deck, /slideIdx >= slides\.length - 1/);

  const pupilPortal = readRepoFile('src/components/pupil/PupilPortal.tsx');
  assert.match(pupilPortal, /finishLabel="Finish & Continue"/);
  assert.match(pupilPortal, /setRequestedJourneyStep\(\{\s*step:\s*3/);

  const projectorPanel = readRepoFile('src/components/teacher/ProjectorLessonResourcesPanel.tsx');
  assert.match(projectorPanel, /setActiveStep\('demo-lab'\)/);
  assert.match(projectorPanel, /finishLabel="Finish/);
});

test('Fix 2: Microphone permission is enabled and student audio recordings upload to per-student Google Drive work folder', () => {
  const metadata = JSON.parse(readRepoFile('metadata.json')) as { requestFramePermissions?: string[] };
  assert.ok(
    Array.isArray(metadata.requestFramePermissions) &&
      metadata.requestFramePermissions.includes('microphone'),
    'metadata.json must request microphone permission'
  );

  const server = readRepoFile('server.ts');
  assert.match(server, /microphone=\(self\)/);
  assert.doesNotMatch(server, /microphone=\(\)/);
  assert.match(server, /'\.webm'/);
  assert.match(server, /'\.m4a'/);
  assert.match(server, /studentFolderName/);

  const recorder = readRepoFile('src/components/shared/VoiceNoteRecorder.tsx');
  assert.match(recorder, /getUserMedia/);
  assert.match(recorder, /uploadPupilWorkFileToDrive/);
  assert.match(recorder, /NotAllowedError/);
});

test('Fix 3: End-of-lesson quiz is strictly mandatory before Step 6 (Lesson Complete)', () => {
  assert.equal(
    getMaxAllowedStepIndex({
      isHomeMode: false,
      requireStepOrder: true,
      completedSteps: [1, 2, 3, 4],
      quizCompleted: false,
    }),
    5,
    'Ordered mode stops at Step 5 until quiz is completed'
  );

  assert.equal(
    getMaxAllowedStepIndex({
      isHomeMode: false,
      requireStepOrder: false,
      completedSteps: [],
      quizCompleted: false,
    }),
    5,
    'Even when step order is relaxed, Step 6 cannot be opened before completing the quiz'
  );

  assert.equal(
    getMaxAllowedStepIndex({
      isHomeMode: false,
      requireStepOrder: false,
      completedSteps: [1, 2, 3, 4],
      quizCompleted: true,
    }),
    6,
    'Completing the quiz unlocks Step 6'
  );

  assert.equal(
    getMaxAllowedStepIndex({
      isHomeMode: false,
      requireStepOrder: true,
      completedSteps: [1, 2, 3, 4, 5],
      quizCompleted: true,
    }),
    6,
    'Completing steps 1..5 with quiz unlocks Step 6'
  );
});

test('Fix 4: Certificates and printouts strictly follow NIS West Bay House Style with zero legacy indigo hexes', () => {
  const seedDb = createSeedDatabase();
  const sampleStudent = seedDb.students[0];

  const cert = buildHouseStyleCertificateHtml({
    recipientName: 'Amina Al-Mansoor',
    className: '5A',
    yearGroup: 'Year 5',
    categoryLabel: 'KS2 Computing Mastery',
    awardTitle: 'Selection in Physical Computing',
    citation: 'For outstanding algorithmic thinking and safe digital collaboration.',
    dateLabel: '12 October 2026',
    signedBy: 'Mr. Tariq',
    certificateRef: 'NIS-WB-2026-5A',
    progressMetrics: [
      { label: 'Unit', value: 'Selection in Physical Computing' },
      { label: 'Score', value: '95%', accent: 'emerald' },
    ],
  });
  assert.match(cert, /print-certificate-page/);
  assert.match(cert, /#1E3A8A/);
  assert.match(cert, /#2554D4/);
  assert.match(cert, /hs-cert-table/);

  const parentCert = buildParentCertificateHtml({
    studentName: 'Omar Al-Kuwari',
    className: '6B',
    yearGroup: 'Year 6',
    masteryPct: 94,
    greenCount: 11,
    typingBestWpm: 34,
    bebrasSolved: 8,
    esafetyLicensed: true,
    signedBy: 'Mr. Tariq',
  });
  assert.match(parentCert, /print-certificate-page/);
  assert.match(parentCert, /#1E3A8A/);
  assert.doesNotMatch(parentCert, /#312e81|#1e1b4b/i);

  const passport = buildPrintableSkillPassportHtml(seedDb, sampleStudent);
  assert.match(passport, /#2554D4/);
  assert.match(passport, /#1E3A8A/);
  assert.doesNotMatch(passport, /#312e81|#1e1b4b/i);

  const transition = buildTransitionPassportHtml(
    seedDb,
    [sampleStudent],
    { [sampleStudent.code]: 'Strong decomposition and debugging.' },
    'Ms. Nadia'
  );
  assert.match(transition, /#2554D4/);
  assert.match(transition, /#1E3A8A/);
  assert.doesNotMatch(transition, /#312e81|#4338ca|#1e1b4b/i);

  const lanyard = buildDigitalLeaderLanyardHtml([
    {
      id: 'dl_1',
      kind: 'leader',
      studentCode: sampleStudent.code,
      studentName: 'Hana Al-Thani',
      className: '5C',
      yearGroup: 'Year 5',
      roleTitle: 'E-Safety Ambassador',
      appointedAt: '2026-09-10T08:00:00.000Z',
      createdAt: '2026-09-10T08:00:00.000Z',
      active: true,
    },
  ]);
  assert.match(lanyard, /#2554D4/);
  assert.match(lanyard, /#1E3A8A/);
  assert.doesNotMatch(lanyard, /#312e81|#1e1b4b/i);
});

test('Fix 5: Teacher notification & message read states persist monotonically across cloud syncs', () => {
  const localNotifs: AppNotification[] = [
    {
      id: 'ntf_1',
      audience: 'teacher',
      kind: 'silent-hand',
      title: 'Hand Raised',
      body: 'Need help on Step 3',
      createdAt: '2026-10-12T08:00:00.000Z',
      readByIds: ['teacher'],
    },
  ];
  const staleCloudNotifs: AppNotification[] = [
    {
      id: 'ntf_1',
      audience: 'teacher',
      kind: 'silent-hand',
      title: 'Hand Raised',
      body: 'Need help on Step 3',
      createdAt: '2026-10-12T08:00:00.000Z',
      readByIds: [],
    },
    {
      id: 'ntf_dismissed',
      audience: 'teacher',
      kind: 'announcement',
      title: 'Old Notice',
      body: 'Dismissed earlier',
      createdAt: '2026-10-11T08:00:00.000Z',
      readByIds: [],
    },
  ];

  const mergedNotifs = mergeNotifications(
    localNotifs,
    staleCloudNotifs,
    new Set(['ntf_dismissed'])
  );
  assert.equal(mergedNotifs.length, 1);
  assert.ok(mergedNotifs[0].readByIds.includes('teacher'), 'Read state must never revert to unread');

  const localMsgs: DirectMessage[] = [
    {
      id: 'dm_1',
      studentCode: 'W00101',
      studentName: 'Zaid',
      className: '5A',
      yearGroup: 'Year 5',
      sender: 'student',
      body: 'Can you check my Scratch loop?',
      createdAt: '2026-10-12T08:05:00.000Z',
      readByTeacher: true,
      readByStudent: true,
    },
  ];
  const staleCloudMsgs: DirectMessage[] = [
    {
      ...localMsgs[0],
      readByTeacher: false,
    },
  ];
  const mergedMsgs = mergeDirectMessages(localMsgs, staleCloudMsgs);
  assert.equal(mergedMsgs[0].readByTeacher, true, 'readByTeacher must stay true after stale cloud sync');

  const defaults = createDefaultScheduleSettings();
  const mergedSchedule = mergeScheduleFromCloud(
    defaults,
    {
      ...defaults,
      notifications: localNotifs,
      directMessages: localMsgs,
      dismissedNotificationIds: ['ntf_dismissed'],
    },
    {
      notifications: staleCloudNotifs,
      directMessages: staleCloudMsgs,
    }
  );
  assert.equal(mergedSchedule.notifications?.length, 1);
  assert.ok(mergedSchedule.notifications?.[0].readByIds.includes('teacher'));
  assert.equal(mergedSchedule.directMessages?.[0].readByTeacher, true);

  const inboxModal = readRepoFile('src/components/teacher/TeacherInboxAndNotifications.tsx');
  assert.match(inboxModal, /markAllNotificationsRead\('teacher', unreadIds\)/);
  assert.match(inboxModal, /markAllThreadsReadByTeacher/);
});

test('Fix 6: Student concerns route via confidential staff-only SSE + server API and merge cleanly into DSL log', () => {
  const localAlert: SafeguardingAlert = {
    id: 'sg_test_1',
    studentCode: 'W00109',
    studentName: 'Salma',
    className: '4B',
    source: 'pupil-worry',
    severity: 'tier2_dsl_urgent',
    reasons: ['Pupil-initiated Digital Worry report', 'Someone was unkind online'],
    redactedExcerpt: 'Someone was unkind online — Pupil note: "In chat"',
    createdAt: '2026-10-12T09:10:00.000Z',
    reviewedByDslAt: '2026-10-12T09:15:00.000Z',
    dslNote: 'Spoke with pupil privately.',
  };
  const unreviewedServerCopy: SafeguardingAlert = {
    ...localAlert,
    reviewedByDslAt: undefined,
    dslNote: undefined,
  };
  const newRemoteAlert: SafeguardingAlert = {
    id: 'sg_test_2',
    studentCode: 'W00222',
    studentName: 'Karim',
    className: '6A',
    source: 'pupil-worry',
    severity: 'tier2_dsl_urgent',
    reasons: ['Pupil-initiated Digital Worry report', 'Saw something upsetting'],
    redactedExcerpt: 'Saw something upsetting on PC 12',
    createdAt: '2026-10-12T09:20:00.000Z',
  };

  const merged = mergeSafeguardingAlerts([localAlert], [unreviewedServerCopy, newRemoteAlert]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'sg_test_2', 'Newest concern appears first');
  assert.equal(
    merged[1].reviewedByDslAt,
    '2026-10-12T09:15:00.000Z',
    'DSL review timestamp is preserved monotonically'
  );

  const server = readRepoFile('server.ts');
  assert.match(server, /app\.post\('\/api\/pupil\/concern'/);
  assert.match(server, /app\.get\('\/api\/teacher\/concerns'/);
  assert.match(server, /app\.post\('\/api\/teacher\/concerns\/:id\/review'/);
  assert.match(server, /broadcastDslAdminSseEvent\('pupil-concern'/);

  const worryModal = readRepoFile('src/components/pupil/PupilReportWorryModal.tsx');
  assert.match(worryModal, /apiClient\.submitPupilConcern/);

  const teacherView = readRepoFile('src/components/teacher/TeacherCommandCentre.tsx');
  assert.match(teacherView, /apiClient\s*\.getTeacherConcerns/);
  assert.match(teacherView, /onPupilConcern:\s*handleLivePupilConcern/);
  assert.match(teacherView, /Review in DSL Log/);
});
