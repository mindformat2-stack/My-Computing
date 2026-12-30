import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { buildHouseStylePrintCss } from '../ipProtection';
import { buildPrimmPredictPrompt } from '../pedagogyUpgradesEngine';
import type { Lesson, Unit } from '../../types/afl';

const rootDir = process.cwd();
const readSource = (relPath: string): string =>
  fs.readFileSync(path.join(rootDir, relPath), 'utf8');

const assertHas = (src: string, pattern: RegExp, label: string): void => {
  assert.ok(pattern.test(src), `Expected ${label} to match ${pattern}`);
};

const assertNotHas = (src: string, pattern: RegExp, label: string): void => {
  assert.ok(!pattern.test(src), `Expected ${label} NOT to match ${pattern}`);
};

test('Wave A P1 #1: DSL SSE stream isolates safeguarding concerns to admin/super_admin only', () => {
  const serverSrc = readSource('server.ts');
  assertHas(serverSrc, /const dslAdminSseClients = new Set<Response>\(\)/, 'dslAdminSseClients set');
  assertHas(serverSrc, /const broadcastDslAdminSseEvent =/, 'broadcastDslAdminSseEvent helper');
  assertHas(serverSrc, /dslAdminSseClients\.add\(res\)/, 'dslAdminSseClients registration');
  assertHas(serverSrc, /staffSession\?\.role === 'admin' \|\| staffSession\?\.role === 'super_admin'/, 'admin/super_admin role gate');
  assertHas(serverSrc, /broadcastDslAdminSseEvent\('pupil-concern'/, 'pupil-concern DSL broadcast');
  assertHas(serverSrc, /broadcastDslAdminSseEvent\('pupil-concern-reviewed'/, 'pupil-concern-reviewed DSL broadcast');
  assertNotHas(serverSrc, /broadcastStaffSseEvent\('pupil-concern'/, 'general staff broadcast for pupil-concern');
  assertNotHas(serverSrc, /broadcastStaffSseEvent\('pupil-concern-reviewed'/, 'general staff broadcast for pupil-concern-reviewed');
});

test('Wave A P1 #2: KCSIE class-scoping enforced across server routes, pupil sync routes, client queries, and Firestore rules', () => {
  const serverSrc = readSource('server.ts');
  const syncSrc = readSource('server/pupilSyncRoutes.ts');
  const rulesSrc = readSource('firestore.rules');
  const dataServiceSrc = readSource('src/services/dataService.ts');

  assertHas(serverSrc, /function getStaffAllowedClasses\(/, 'server getStaffAllowedClasses');
  assertHas(serverSrc, /assignedClasses/, 'server assignedClasses support');
  assertHas(serverSrc, /getStaffAllowedClasses\(staff\)/, 'server route class check');

  assertHas(syncSrc, /getStaffAllowedClasses/, 'pupilSyncRoutes getStaffAllowedClasses');
  assertHas(syncSrc, /allowedClasses/, 'pupilSyncRoutes allowedClasses enforcement');

  assertHas(rulesSrc, /function staffAssignedClasses\(schoolId\)/, 'rules staffAssignedClasses');
  assertHas(rulesSrc, /function canAccessClass\(schoolId, className\)/, 'rules canAccessClass');
  assertHas(rulesSrc, /function canListScopedClassSubcollectionMax\(schoolId, maxLimit\)/, 'rules canListScopedClassSubcollectionMax');
  assertHas(rulesSrc, /canAccessClass\(schoolId, resource\.data\.className\)/, 'rules resource class check');
  assertHas(rulesSrc, /email_verified == true/, 'rules email_verified parity');
  assertHas(rulesSrc, /!\('quickPin' in d\)/, 'rules quickPin exclusion parity');
  assertHas(rulesSrc, /match \/governanceAuditLogs\/\{eventId\}/, 'rules immutable governanceAuditLogs');

  assertHas(dataServiceSrc, /where\('className', 'in', scopedClasses\)/, 'client scoped class query');
});

test('Wave A P1 #3: PDPPL right-to-erasure purges pupilProgress and pupilMessages in sync stores', () => {
  const syncSrc = readSource('server/pupilSyncRoutes.ts');
  const serverSrc = readSource('server.ts');

  assertHas(syncSrc, /eraseStudentFromSyncStores:/, 'eraseStudentFromSyncStores handle');
  assertHas(syncSrc, /async function eraseStudentFromSyncStores\(/, 'eraseStudentFromSyncStores impl');
  assertHas(syncSrc, /return \{ hydrateFromFirestore, eraseStudentFromSyncStores \}/, 'registerPupilSyncRoutes return');
  assertHas(serverSrc, /await eraseStudentFromSyncStores\(code\)/, 'DELETE student calls eraseStudentFromSyncStores');
});

test('Wave A P1 #4: Governance audit trail logs grade edits and staff account changes', () => {
  const dataServiceSrc = readSource('src/services/dataService.ts');
  const requiredMethods = [
    'public savePupilTermMark(',
    'public savePupilTermAchievement(',
    'public savePupilTermEffort(',
    'public upsertStaffAccount(',
    'public setStaffAccountRole(',
    'public toggleStaffAccountActive(',
    'public updateStaffAccountDetails(',
  ];

  for (const sig of requiredMethods) {
    const start = dataServiceSrc.indexOf(sig);
    assert.ok(start >= 0, `Expected ${sig} in dataService.ts`);
    const slice = dataServiceSrc.slice(start, start + 2600);
    assert.ok(
      /this\.recordGovernanceAuditEvent\(/.test(slice),
      `${sig} should record an immutable governance audit event`
    );
  }
});

test('Wave A P1 #5: voiceNotes moved to per-note subcollection to prevent 1 MiB doc overflow', () => {
  const rulesSrc = readSource('firestore.rules');
  const blueprintSrc = readSource('firebase-blueprint.json');
  const dataServiceSrc = readSource('src/services/dataService.ts');

  assertHas(rulesSrc, /function isValidVoiceNote\(d, schoolId, noteId\)/, 'rules isValidVoiceNote');
  assertHas(rulesSrc, /match \/voiceNotes\/\{noteId\}/, 'rules voiceNotes subcollection');
  assertHas(blueprintSrc, /"VoiceNoteDoc"/, 'blueprint VoiceNoteDoc');
  assertHas(blueprintSrc, /"\/schools\/\{schoolId\}\/voiceNotes\/\{noteId\}"/, 'blueprint voiceNotes path');
  assertHas(dataServiceSrc, /const vnPath = `schools\/\$\{uid\}\/voiceNotes`/, 'client voiceNotes listener path');
  assertHas(dataServiceSrc, /this\.upsertDoc\('voiceNotes', note\.id/, 'client per-note voiceNotes upsert');
  assertHas(dataServiceSrc, /this\.removeDoc\('voiceNotes', noteId\)/, 'client per-note voiceNotes delete');
});

test('Wave A P1 #6: Reconnect flushes dirty changes only and schedule uses field-level dot-notation updates', () => {
  const dataServiceSrc = readSource('src/services/dataService.ts');

  assertHas(dataServiceSrc, /private dirtySubcollectionOps = new Map/, 'dirtySubcollectionOps map');
  assertHas(dataServiceSrc, /private dirtyScheduleKeys = new Set<string>\(\)/, 'dirtyScheduleKeys set');
  assertHas(dataServiceSrc, /public async flushDirtyOfflineChanges\(/, 'flushDirtyOfflineChanges method');
  assertHas(dataServiceSrc, /private async flushDirtyScheduleFields\(/, 'flushDirtyScheduleFields method');
  assertHas(dataServiceSrc, /`schedule\.\$\{key\}`/, 'field-level schedule dot-notation');
  assertHas(
    dataServiceSrc,
    /window\.addEventListener\('online',[\s\S]{0,160}flushDirtyOfflineChanges\(\)/,
    'online listener flushes dirty changes'
  );
});

test('Wave A P1 #7: Standalone print stylesheet includes .print-card layout and page-break rules', () => {
  const css = buildHouseStylePrintCss();
  assertHas(css, /\.print-card\s*\{/, '.print-card rule');
  assertHas(css, /break-inside:\s*avoid/, 'break-inside: avoid');
  assertHas(css, /page-break-inside:\s*avoid/, 'page-break-inside: avoid');
  assertHas(css, /\.print-card h2,\s*\.print-card h3/, '.print-card heading break rule');
});

test('Wave A P1 #8: PrismSelect supports Enter/Space selection when open and wires option IDs + aria-activedescendant', () => {
  const selectSrc = readSource('src/components/shared/PrismSelect.tsx');
  assertHas(selectSrc, /const autoListboxId = useId\(\)/, 'PrismSelect useId listboxId');
  assertHas(selectSrc, /aria-activedescendant=\{activeOptionId\}/, 'PrismSelect aria-activedescendant');
  assertHas(selectSrc, /id=\{`\$\{listboxId\}-opt-\$\{idx\}`\}/, 'PrismSelect option IDs');
  assertHas(
    selectSrc,
    /if \(e\.key === 'Enter' \|\| e\.key === ' '\)[\s\S]{0,220}const activeOpt = filteredOptions\[activeIndex\];[\s\S]{0,80}emitSelect\(activeOpt\)/,
    'PrismSelect Enter/Space selects active option when open'
  );
});

test('Wave A P1 #9 & #10: WCAG 2.1 AA contrast, dark-mode surfaces, and mobile popover opacity are enforced', () => {
  const segTabsSrc = readSource('src/components/shared/PrismSegmentedTabs.tsx');
  const expandSrc = readSource('src/components/shared/PrismExpandable.tsx');
  const deckSrc = readSource('src/components/shared/InteractiveVisualAidsDeck.tsx');
  const cssSrc = readSource('src/index.css');
  const loginSrc = readSource('src/components/auth/LoginScreen.tsx');
  const audioSrc = readSource('src/components/shared/AudioControlPill.tsx');

  assertHas(segTabsSrc, /marigold:[\s\S]{0,120}text-slate-950/, 'PrismSegmentedTabs marigold dark ink (slate-950)');
  assertHas(segTabsSrc, /emerald:[\s\S]{0,120}to-emerald-800/, 'PrismSegmentedTabs emerald deep fill');
  assertHas(segTabsSrc, /dark:bg-slate-100 dark:text-slate-950/, 'PrismSegmentedTabs ink dark mode');

  assertHas(expandSrc, /marigold:[\s\S]{0,260}text-slate-950/, 'PrismExpandable marigold dark ink (slate-950)');
  assertHas(expandSrc, /orbBarOpen: 'bg-slate-950'/, 'PrismExpandable marigold dark orb bar');
  assertHas(expandSrc, /bg-red-700/, 'PrismExpandable vermilion deep fill');
  assertHas(expandSrc, /dark:bg-slate-900\/80/, 'PrismExpandable dark closed card');
  assertHas(expandSrc, /dark:bg-slate-100/, 'PrismExpandable dark closed orb bar');

  assertHas(deckSrc, /getAccessibleBadgeColors/, 'InteractiveVisualAidsDeck badge contrast helper');
  assertHas(deckSrc, /#111827/, 'InteractiveVisualAidsDeck marigold dark ink');
  assertHas(deckSrc, /#B2361F/, 'InteractiveVisualAidsDeck vermilion deep fill');
  assertHas(deckSrc, /#0B6650/, 'InteractiveVisualAidsDeck emerald deep fill');
  assertHas(deckSrc, /dark:bg-slate-100 dark:text-slate-950/, 'InteractiveVisualAidsDeck dark active button');
  assertHas(deckSrc, /bg-strand-data text-slate-950/, 'InteractiveVisualAidsDeck Hide Names slate-950 dark contrast');

  assertHas(cssSrc, /\.studio-input\s*\{[\s\S]{0,260}placeholder:text-\[#667085\]/, 'studio-input placeholder contrast');
  assertHas(
    loginSrc,
    /bg-emerald-800[\s\S]{0,120}dark:bg-emerald-400 dark:text-slate-950/,
    'LoginScreen Open Family View dark contrast'
  );
  assertHas(audioSrc, /bg-white\/\[0\.98\] dark:bg-slate-900\/\[0\.98\]/, 'AudioControlPill popover opacity');
  assertNotHas(audioSrc, /liquid-glass-pro overflow-y-auto/, 'AudioControlPill omits unlayered liquid-glass-pro override');
});

test('Wave A P1 #11: PRIMM Predict-Before-Run deterministically shuffles options with correctIndex and shows reflection banner', () => {
  const sampleCases: Array<{ unit: Partial<Unit>; lesson: Partial<Lesson>; expectedSubstring: string }> = [
    {
      unit: { id: 'y3-u3', title: 'Sequencing Sounds' },
      lesson: { id: 'y3-u3-l1', title: 'Playing Music Notes' },
      expectedSubstring: 'top to bottom in order',
    },
    {
      unit: { id: 'y4-u3', title: 'Repetition in Shapes' },
      lesson: { id: 'y4-u3-l2', title: 'Repeat Loops for Polygons' },
      expectedSubstring: 'repeat the same steps cleanly',
    },
    {
      unit: { id: 'y5-u6', title: 'Selection in Quizzes' },
      lesson: { id: 'y5-u6-l3', title: 'IF Condition Branching' },
      expectedSubstring: 'Only when the condition is True',
    },
    {
      unit: { id: 'y6-u3', title: 'Variables in Games' },
      lesson: { id: 'y6-u3-l4', title: 'Updating a Score Variable' },
      expectedSubstring: 'stored value changes and replaces the old value',
    },
    {
      unit: { id: 'y3-u6', title: 'Events & Actions' },
      lesson: { id: 'y3-u6-l1', title: 'Moving a Sprite in a Maze' },
      expectedSubstring: 'follow the instructions step by step',
    },
    {
      unit: { id: 'y4-u6', title: 'Repetition in Games' },
      lesson: { id: 'y4-u6-l5', title: 'Infinite Loop Patterns' },
      expectedSubstring: 'repeat the same steps cleanly',
    },
  ];

  const observedCorrectIndices = new Set<number>();

  for (const sample of sampleCases) {
    const first = buildPrimmPredictPrompt(sample.unit as Unit, sample.lesson as Lesson);
    const second = buildPrimmPredictPrompt(sample.unit as Unit, sample.lesson as Lesson);

    assert.deepEqual(first, second);
    assert.equal(first.options.length, 3);
    assert.ok(
      first.correctIndex >= 0 && first.correctIndex < first.options.length,
      `correctIndex ${first.correctIndex} out of bounds`
    );
    assert.ok(
      first.options[first.correctIndex].toLowerCase().includes(sample.expectedSubstring.toLowerCase()),
      `Expected correct option to contain "${sample.expectedSubstring}", got "${first.options[first.correctIndex]}"`
    );
    observedCorrectIndices.add(first.correctIndex);
  }

  assert.ok(
    observedCorrectIndices.size >= 2,
    `Expected shuffled correctIndex distribution across lessons, only saw: ${[...observedCorrectIndices].join(', ')}`
  );

  const boardSrc = readSource('src/components/shared/LessonVisualConceptBoard.tsx');
  assertHas(boardSrc, /PRIMM · Your Prediction vs\. What Happened/, 'PRIMM reflection banner');
  assertHas(boardSrc, /Reveal & Compare After Running/, 'PRIMM post-run reveal toggle');
  assertHas(boardSrc, /dataService\.logPupilActivity\(/, 'PRIMM prediction activity log');
  assertHas(boardSrc, /primmPrompt\.options\[primmPrompt\.correctIndex\]/, 'PRIMM expected outcome display');
});

test('Re-Audit Catch #1: teacherNotes writes className across save/moderation/sync and rules validate update & delete scoping', () => {
  const dataServiceSrc = readSource('src/services/dataService.ts');
  const rulesSrc = readSource('firestore.rules');
  const typesSrc = readSource('src/types/afl.ts');

  assertHas(typesSrc, /interface TeacherNote \{[\s\S]{0,140}className\?: string;/, 'TeacherNote className type');
  assertHas(
    dataServiceSrc,
    /public saveTeacherNote\([\s\S]{0,600}resolvedClassName[\s\S]{0,400}className: resolvedClassName/,
    'saveTeacherNote writes className'
  );
  assertHas(
    dataServiceSrc,
    /public savePracticalModeration\([\s\S]{0,600}resolvedClassName[\s\S]{0,400}className: resolvedClassName/,
    'savePracticalModeration writes className'
  );
  assertHas(
    dataServiceSrc,
    /const studentClassByCode = new Map\(db\.students\.map/,
    'syncLocalSnapshotToCloud backfills teacherNotes className'
  );
  assertHas(
    rulesSrc,
    /match \/teacherNotes\/\{noteId\}[\s\S]{0,1200}allow update:[\s\S]{0,500}canAccessClass\(schoolId, incoming\(\)\.className\)/,
    'firestore.rules teacherNotes update validates className'
  );
  assertHas(
    rulesSrc,
    /match \/teacherNotes\/\{noteId\}[\s\S]{0,1900}allow delete:[\s\S]{0,180}canAccessStudentByCode\(schoolId, existing\(\)\.studentCode\)/,
    'firestore.rules teacherNotes delete checks student class access'
  );
});

test('Re-Audit Catch #2 & P2 #5: Cold-start staffMembers hydration binds class-scoped listeners without composite indexes', () => {
  const dataServiceSrc = readSource('src/services/dataService.ts');

  assertHas(dataServiceSrc, /private scopedCloudUnsubs: Unsubscribe\[\] = \[\]/, 'scopedCloudUnsubs bucket');
  assertHas(dataServiceSrc, /const bindClassScopedListeners = /, 'bindClassScopedListeners helper');
  assertHas(dataServiceSrc, /doc\(firestoreDb, 'schools', uid, 'staffMembers', user\.uid\)/, 'live staffMembers/{uid} listener before scoped queries');
  // Single-field className filter without redundant ownerUid filter prevents undeployed composite index errors
  assertNotHas(
    dataServiceSrc,
    /where\('ownerUid', '==', uid\),\s*where\('className', 'in'/,
    'no composite ownerUid + className query'
  );
});

test('Re-Audit Catch #3: Permanent student erasure purges voiceNotes subcollection, respects legacy tombstones, and hydrates serverPrivate first', () => {
  const dataServiceSrc = readSource('src/services/dataService.ts');
  const serverSrc = readSource('server.ts');

  assertHas(dataServiceSrc, /const removedVoiceNotes = \(db\.settings\.schedule\.voiceNotes/, 'captures removedVoiceNotes');
  assertHas(dataServiceSrc, /removedVoiceNotes\.forEach\(\(vn\) => void this\.removeDoc\('voiceNotes', vn\.id\)\)/, 'removes voiceNotes subcollection docs');
  assertHas(dataServiceSrc, /const voiceTombstones = this\.getTombstoneKeysFor\('voiceNotes'\)/, 'legacy unsubExt filters voiceNotes tombstones');
  assertHas(
    serverSrc,
    /app\.delete\('\/api\/staff\/students\/:code'[\s\S]{0,750}await ensureServerPrivateHydrated\(\);[\s\S]{0,120}runtimeRosterOverrides\.delete\(code\)/,
    'DELETE student hydrates serverPrivate before deleting sessions/concerns'
  );
});

test('Re-Audit P2 #6 & #7: Offline schedule sync race prevented and primary owner governance actorRole resolves super_admin', () => {
  const dataServiceSrc = readSource('src/services/dataService.ts');

  assertHas(
    dataServiceSrc,
    /this\.scheduleCloudFlushTimer === null &&\s*this\.scheduleCloudWriteInFlight === 0 &&\s*this\.dirtyScheduleKeys\.size === 0/,
    'unsubSchool guards against overwriting pending dirtyScheduleKeys'
  );
  assertHas(
    dataServiceSrc,
    /this\.lastSyncedScheduleSnapshot = this\.sanitiseScheduleForCloudDoc\(nextSettings\.schedule\)/,
    'unsubSchool refreshes lastSyncedScheduleSnapshot'
  );
  assertHas(
    dataServiceSrc,
    /private detachCloudListeners\(\)[\s\S]{0,700}this\.lastSyncedScheduleSnapshot = null;/,
    'detachCloudListeners resets lastSyncedScheduleSnapshot'
  );
  assertHas(
    dataServiceSrc,
    /const isPrimaryOwner = actorUid === uid \|\| actorEmail === 'mind\.format2@gmail\.com';\s*const rawRole = matchedStaff\?\.role \?\? \(isPrimaryOwner \? 'super_admin' : params\.actorRole \|\| 'teacher'\)/,
    'workspace owner governance audit resolves super_admin over fallback actorRole'
  );
});

test('Wave B Polish: Pupil submit lock, Parent AudioControlPill & Arabic badges, Ramadan gate/clubs, SIMS columns, and class-scoped SSE', () => {
  const loginSrc = readSource('src/components/auth/LoginScreen.tsx');
  const parentSrc = readSource('src/components/parent/ParentPortalView.tsx');
  const gradingSrc = readSource('src/components/shared/SchoolGradingKeyTable.tsx');
  const todaySrc = readSource('src/components/teacher/TeacherTodayDashboard.tsx');
  const rotaSrc = readSource('src/components/teacher/MasterBreakDutyRotaPanel.tsx');
  const intelSrc = readSource('src/utils/schoolIntelligenceEngine.ts');
  const inviteSrc = readSource('src/utils/parentSuitePrintEngine.ts');
  const yearbookSrc = readSource('src/utils/yearbookPdfEngine.ts');
  const serverSrc = readSource('server.ts');
  const syncSrc = readSource('server/pupilSyncRoutes.ts');

  assertHas(loginSrc, /const \[verifyingPupil, setVerifyingPupil\] = useState\(false\)/, 'verifyingPupil lock');
  assertHas(parentSrc, /<AudioControlPill compact \/>/, 'ParentPortalView AudioControlPill');
  assertHas(parentSrc, /sm:ms-auto/, 'ParentPortalView RTL sm:ms-auto');
  assertHas(parentSrc, /<AchievementGradeBadge code=\{stats\.achievement\.code\} lang=\{lang\} \/>/, 'ParentPortalView localized achievement badge');
  assertHas(gradingSrc, /lang === 'ar' \? meta\.arLabel/, 'SchoolGradingKeyTable Arabic badge label');
  assertHas(todaySrc, /ramadan \? '12:35–12:50' : '13:30–13:45'/, 'TeacherTodayDashboard Ramadan gate window');
  assertHas(todaySrc, /Club paused \(Ramadan\)/, 'TeacherTodayDashboard Ramadan club pause');
  assertHas(rotaSrc, /mobile weekly club day/, 'MasterBreakDutyRotaPanel mobile Weekly Club controls');
  assertHas(intelSrc, /'AdNo',\s*'UPN',\s*'Surname',\s*'Forename'/, 'SIMS CSV AdNo/UPN/Surname/Forename columns');
  assertHas(inviteSrc, /'Noto Sans Arabic'/, 'Bilingual invite sheet Noto Sans Arabic font');
  assertHas(yearbookSrc, /omitDefaultHeader: true/, 'Yearbook omitDefaultHeader');
  assertHas(serverSrc, /broadcastStaffSseEvent\('silent-hand', payload, className\)/, 'class-scoped staff-only silent-hand SSE');
  assertHas(syncSrc, /deps\.broadcastStaffSseEvent\('pupil-message', record, record\.className\)/, 'class-scoped pupil-message SSE');
});

