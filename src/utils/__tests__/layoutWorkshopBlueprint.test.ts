import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const readSrc = (relPath: string) =>
  fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');

test('Layout Workshop — Student Portal enforces 4 focused button-navigated screens, Read to Me, 3-step hints, 15m lab safety & finish sign-out', () => {
  const journeySrc = readSrc('src/components/pupil/SequencedLessonJourney.tsx');
  const pupilSrc = readSrc('src/components/pupil/PupilPortal.tsx');
  const ragSrc = readSrc('src/components/pupil/RagControls.tsx');

  // 4 separate focused lesson screens
  assert.match(journeySrc, /1\. Mission & WALT/);
  assert.match(journeySrc, /2\. Explore & Vocab/);
  assert.match(journeySrc, /3\. Build & Practice/);
  assert.match(journeySrc, /4\. Quick Check & AfL/);

  // Symmetric bottom Step Navigation Bar + keyboard arrows
  assert.match(journeySrc, /StepNavigationFooter/);
  assert.match(journeySrc, /backLabel=/);
  assert.match(journeySrc, /nextLabel=/);
  assert.match(journeySrc, /ArrowLeft/);
  assert.match(journeySrc, /ArrowRight/);

  // Read to Me + 3-Step Hint inside Step 3 + Early Finisher + Finish & Sign Out for Next Class
  assert.match(journeySrc, /Read to Me/);
  assert.match(journeySrc, /Need a Hint\? \(3 Steps\)/);
  assert.match(journeySrc, /Finish &amp; Sign Out for Next Class/);

  // No bird mascots/references introduced in unit mascot stage
  assert.doesNotMatch(journeySrc, /\b(bird|owl|parrot|falcon|feather|egg)\b/i);

  // 15-minute idle auto-signout timer & SharedLabSafetyBanner
  assert.match(ragSrc, /INACTIVITY_LIMIT_SECONDS = 15 \* 60/);
  assert.match(ragSrc, /SharedLabSafetyBanner/);
  assert.match(ragSrc, /I&apos;m Still Here/);

  // PupilPortal: 56px min-height top bar (min-h-14), 1-tap Mute button, wrap-up SSE jump to Step 4
  assert.match(pupilSrc, /studio-header min-h-14/);
  assert.match(pupilSrc, /aria-label=\{audioMuted \? 'Unmute all sound' : 'Mute all sound'\}/);
  assert.match(pupilSrc, /activePushedFocusSignal\?\.mode === 'wrap-up'/);
  assert.match(pupilSrc, /setRequestedJourneyStep\(\{ step: 4, nonce: Date\.now\(\) \}\)/);
});

test('Layout Workshop — Teacher Live Lesson Control Strip ships KCSIE class scope, step hold buttons, Wrap-Up Lock (3m), and SSE contract', () => {
  const stripSrc = readSrc('src/components/teacher/LiveLessonControlStrip.tsx');
  const teacherSrc = readSrc('src/components/teacher/TeacherCommandCentre.tsx');
  const serverSrc = readSrc('server.ts');
  const apiSrc = readSrc('src/services/apiClient.ts');

  assert.match(teacherSrc, /<LiveLessonControlStrip/);
  assert.match(stripSrc, /PrismSelect/);
  assert.doesNotMatch(stripSrc, /<select\b/);
  assert.match(stripSrc, /Hold Step 1/);
  assert.match(stripSrc, /Hold Step 4/);
  assert.match(stripSrc, /Eyes on Board/);
  assert.match(stripSrc, /Wrap-Up Lock \(3m\)/);
  assert.match(stripSrc, /mode: 'wrap-up'/);
  assert.match(serverSrc, /'wrap-up'/);
  assert.match(apiSrc, /'wrap-up'/);
});

test('Layout Workshop — Bilingual Parent Portal splits below hero into 3 symmetric tabbed cards with RTL support and FAM- verification', () => {
  const parentSrc = readSrc('src/components/parent/ParentPortalView.tsx');
  const loginSrc = readSrc('src/components/auth/LoginScreen.tsx');

  assert.match(parentSrc, /id="parent-tabpanel-grades"/);
  assert.match(parentSrc, /id="parent-tabpanel-feedback"/);
  assert.match(parentSrc, /id="parent-tabpanel-key"/);
  assert.match(parentSrc, /Grades & Effort/);
  assert.match(parentSrc, /التقديرات والجهد/);
  assert.match(parentSrc, /Teacher Feedback/);
  assert.match(parentSrc, /Official Grading Key/);
  assert.match(parentSrc, /min-h-\[48px\]/);

  // Parent login requires FAM- code + child's name verification
  assert.match(loginSrc, /!cleaned\.startsWith\('FAM-'\)/);
  assert.match(loginSrc, /cleanedName\.length < 2/);
  assert.match(loginSrc, /<PrivacyNoticeModal/);
});

test('Language Gate — Arabic translations remain hidden until Arabic is selected from the Globe language icon', () => {
  const privacySrc = readSrc('src/components/shared/PrivacyNoticeModal.tsx');
  const parentSrc = readSrc('src/components/parent/ParentPortalView.tsx');
  const journeySrc = readSrc('src/components/pupil/SequencedLessonJourney.tsx');
  const pupilSrc = readSrc('src/components/pupil/PupilPortal.tsx');
  const loginSrc = readSrc('src/components/auth/LoginScreen.tsx');

  // PrivacyNoticeModal only shows Arabic when lang === 'ar'
  assert.match(privacySrc, /const isAr = lang === 'ar';/);
  assert.match(privacySrc, /\{!isAr \? \(/);

  // ParentPortalView family keyword chips omit Arabic in English mode and pass lang to PrivacyNoticeModal
  assert.match(parentSrc, /lang === 'ar' \? `\$\{kw\.ar\} \(\$\{kw\.en\}\)` : kw\.en/);
  assert.match(parentSrc, /<PrivacyNoticeModal[\s\S]*?open=\{showPrivacyNotice\}[\s\S]*?onClose=\{\(\) => setShowPrivacyNotice\(false\)\}[\s\S]*?lang=\{lang\}/);
  assert.match(parentSrc, /<span>\{lang === 'en' \? 'EN' : 'العربية'\}<\/span>/);

  // SequencedLessonJourney gates Arabic key words heading & badge on showArabicGlossary
  assert.match(journeySrc, /showArabicGlossary = false/);
  assert.match(journeySrc, /showArabicGlossary \? 'Audio-First Key Words · كلمات الدرس الأساسية' : 'Audio-First Key Words'/);
  assert.match(journeySrc, /\{showArabicGlossary && card\.arabic && \(/);

  // PupilPortal defaults arabicGlossary off unless toggled by user and provides a header Globe button
  assert.match(pupilSrc, /arabicGlossary: Boolean\(saved\?\.arabicGlossary\)/);
  assert.match(pupilSrc, /showArabicGlossary=\{Boolean\(accessibilityPrefs\.arabicGlossary\)\}/);
  assert.match(pupilSrc, /\{accessibilityPrefs\.arabicGlossary \? 'العربية' : 'EN'\}/);

  // LoginScreen uses loginLang state (default 'en') with Globe toggle and gates Arabic modal & labels
  assert.match(loginSrc, /const \[loginLang, setLoginLang\] = useState<'en' \| 'ar'>\('en'\)/);
  assert.match(loginSrc, /\{loginLang === 'en' \? 'EN' : 'العربية'\}/);
  assert.match(loginSrc, /<PrivacyNoticeModal open=\{showPrivacyNotice\} onClose=\{\(\) => setShowPrivacyNotice\(false\)\} lang=\{loginLang\} \/>/);
});

test('High-Craft EdTech Visual Elevation — tactile 3D depth, house hero banner & spotlight mascot, Scratch callouts, Exceeding gold card, and slide-over hint drawer', () => {
  const cssSrc = readSrc('src/index.css');
  const journeySrc = readSrc('src/components/pupil/SequencedLessonJourney.tsx');
  const packSrc = readSrc('src/components/pupil/HomeLearningPackView.tsx');
  const hintSrc = readSrc('src/components/PupilHintDrawer.tsx');
  const ragSrc = readSrc('src/components/pupil/RagControls.tsx');
  const teacherSrc = readSrc('src/components/teacher/TeacherTodayDashboard.tsx');
  const parentSrc = readSrc('src/components/parent/ParentPortalView.tsx');

  // CSS tokens for tactile 3D buttons, surface elevation, house hero, float, Scratch callouts & confetti
  assert.match(cssSrc, /\.tactile-btn-primary/);
  assert.match(cssSrc, /\.surface-elevated/);
  assert.match(cssSrc, /\.hero-mission-banner/);
  assert.match(cssSrc, /\.mascot-float/);
  assert.match(cssSrc, /\.scratch-callout-events/);
  assert.match(cssSrc, /\.exceeding-gold-card/);
  assert.match(cssSrc, /\.confetti-burst-piece/);

  // Step 1 Hero Banner with circuit watermark SVG + frosted spotlight + non-bird 3D mascot
  assert.match(journeySrc, /hero-mission-banner/);
  assert.match(journeySrc, /opacity-\[0\.07\]/);
  assert.match(journeySrc, /backdrop-blur-md bg-white\/10 ring-4 ring-amber-400\/30/);
  assert.match(journeySrc, /<AnimatedPlatformCharacter/);

  // AnimatedPlatformCharacter renders project HD 3D portraits instead of flat 2D SVG cartoons
  const charSrc = readSrc('src/components/shared/AnimatedPlatformCharacter.tsx');
  assert.match(charSrc, /HD_CHARACTER_PORTRAITS/);
  assert.match(charSrc, /avatar_pixelina_1797232371278\.jpg/);
  assert.match(charSrc, /maze_rover_hero_1797479097346\.jpg/);
  assert.match(charSrc, /object-cover/);
  assert.doesNotMatch(charSrc, /<svg\b/);

  // Mobile floating BitBot pill clears the mobile bottom navigation dock
  const bitbotModalSrc = readSrc('src/components/shared/BitBotPreviewModal.tsx');
  assert.match(bitbotModalSrc, /bottom-20 right-3 lg:bottom-4 lg:right-4/);

  // Step 3 Scratch callouts, Exceeding gold challenge card, and slide-over 3-step hint drawer
  assert.match(packSrc, /scratch-callout-events/);
  assert.match(packSrc, /exceeding-gold-card/);
  assert.match(packSrc, /Exceeding Challenge/);
  assert.match(hintSrc, /1\. Nudge/);
  assert.match(hintSrc, /2\. Block Clue/);
  assert.match(hintSrc, /3\. Worked Example/);

  // Step 4 tactile RAG choice cards + Teacher/Parent tactile surface upgrades
  assert.match(ragSrc, /min-h-\[64px\][\s\S]{0,40}rounded-2xl border-2 border-b-4/);
  assert.match(teacherSrc, /tactile-btn-primary/);
  assert.match(teacherSrc, /surface-elevated/);
  assert.match(parentSrc, /hero-mission-banner/);
  assert.match(parentSrc, /tactile-btn-primary/);
});

test('Live class sync (5C vs 3B) & lower-bar-safe ambient characters regression guards', () => {
  const stripSrc = readSrc('src/components/teacher/LiveLessonControlStrip.tsx');
  const teacherSrc = readSrc('src/components/teacher/TeacherCommandCentre.tsx');
  const heatmapSrc = readSrc('src/components/teacher/HeatmapTab.tsx');
  const ambientSrc = readSrc('src/components/shared/UnitAmbientBackground.tsx');

  // LiveLessonControlStrip follows timetable, accepts synced selectedClass, and filters sample codes when real roster exists
  assert.match(stripSrc, /resolveLiveRoomTimetableState/);
  assert.match(stripSrc, /SAMPLE_STUDENT_CODES/);
  assert.match(stripSrc, /selectedClass: syncedSelectedClass/);
  assert.match(stripSrc, /Hold Mission/);
  assert.match(stripSrc, /Hold Explore/);
  assert.match(stripSrc, /Hold Build/);
  assert.match(stripSrc, /Hold Check/);
  assert.match(stripSrc, /Mission:\{classMetrics\.step1\}/);
  assert.match(stripSrc, /Check:\{classMetrics\.step4OrDone\}/);
  assert.match(teacherSrc, /selectedClass=\{activeLiveClass\}/);
  assert.match(heatmapSrc, /syncedClass=\{?activeLiveClass\}?|syncedClass\?: string/);

  // UnitAmbientBackground renders fewer characters (2), clears fixed bottom nav bars & BitBot pill, and is non-blocking without side gutters
  assert.match(ambientSrc, /MAX_AMBIENT_CHARACTERS = 2/);
  assert.match(ambientSrc, /bottomBarHeight/);
  assert.match(ambientSrc, /bitBotPillLeft/);
  assert.match(ambientSrc, /hasSideGutters \? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'/);
});

test('Platform Improvements — BitBot scoping, full house colours, mobile collapsible strip, stage filters, and code splitting', async () => {
  const appSrc = readSrc('src/App.tsx');
  const stripSrc = readSrc('src/components/teacher/LiveLessonControlStrip.tsx');
  const teacherSrc = readSrc('src/components/teacher/TeacherCommandCentre.tsx');
  const heatmapSrc = readSrc('src/components/teacher/HeatmapTab.tsx');
  const pupilSrc = readSrc('src/components/pupil/PupilPortal.tsx');
  const journeySrc = readSrc('src/components/pupil/SequencedLessonJourney.tsx');
  const classNamesModule = await import('../classHouseNames');

  // 1. Floating BitBot pill removed from App.tsx while multi-character roaming walker remains pupil-gated
  assert.doesNotMatch(appSrc, /<BitBotPreviewModal/);
  assert.match(appSrc, /<BitBotBottomWalker[\s\S]{0,120}enabled=\{route\.kind === 'pupil' && Boolean\(activePupil\)\}/);

  // 2. Class house colour mapping (5C -> 5 Crimson, 3B -> 3 Bronze)
  assert.equal(classNamesModule.getClassColourName('5C'), 'Crimson');
  assert.equal(classNamesModule.getClassColourName('3B'), 'Bronze');
  assert.equal(classNamesModule.formatClassDisplayName('5C'), '5C · 5 Crimson');
  assert.equal(classNamesModule.formatClassDisplayName('3B'), '3B · 3 Bronze');
  assert.equal(classNamesModule.formatClassOptionLabel('5C', 'Year 5'), '5C · 5 Crimson (Year 5)');

  // 3. Mobile collapsible LiveLessonControlStrip
  assert.match(stripSrc, /mobileExpanded/);
  assert.match(stripSrc, /ChevronUp/);
  assert.match(stripSrc, /ChevronDown/);
  assert.match(stripSrc, /formatClassDisplayName/);

  // 4. Interactive stage counters & Heatmap filtering
  assert.match(stripSrc, /onSelectStepFilter/);
  assert.match(stripSrc, /stepFilter === 'mission'/);
  assert.match(teacherSrc, /heatmapStepFilter/);
  assert.match(heatmapSrc, /stepFilter && \(/);
  assert.match(heatmapSrc, /Show All Pupils/);

  // 5. Unified Modern SequencedLessonJourney progress bar without duplicate 6-node pathway
  assert.match(journeySrc, /\{!isModern && \(\s*<nav\s*aria-label="3D lesson learning pathway"/);
  assert.match(journeySrc, /Screen \{activePhaseNumber\} of 4/);
  assert.match(journeySrc, /Math\.round\(\(activePhaseNumber \/ 4\) \* 100\)/);

  // 6. Code splitting secondary views
  assert.match(pupilSrc, /const GameHubView = lazyWithRetry/);
  assert.match(pupilSrc, /const PupilUnitJourneyView = lazyWithRetry/);
  assert.match(pupilSrc, /const PupilWordWallView = lazyWithRetry/);
  assert.match(pupilSrc, /const PupilToolsHubView = lazyWithRetry/);
  assert.match(pupilSrc, /const BlockCodingSandbox = lazyWithRetry/);
  assert.match(pupilSrc, /const PupilHelpHubView = lazyWithRetry/);
  assert.match(heatmapSrc, /const SpeedMarkingWorkbench = lazyWithRetry/);
  assert.match(heatmapSrc, /const LiveLabCockpitPanel = lazyWithRetry/);
  assert.match(heatmapSrc, /const MarkingGalleryAndGroupsPanel = lazyWithRetry/);
});

test('Extreme Product Elevation Squad — 3D flip vocab cards, animated hint drawer, tactile controls & RTL parent polish', () => {
  const cssSrc = readSrc('src/index.css');
  const journeySrc = readSrc('src/components/pupil/SequencedLessonJourney.tsx');
  const pupilSrc = readSrc('src/components/pupil/PupilPortal.tsx');
  const hintSrc = readSrc('src/components/PupilHintDrawer.tsx');
  const stripSrc = readSrc('src/components/teacher/LiveLessonControlStrip.tsx');
  const parentSrc = readSrc('src/components/parent/ParentPortalView.tsx');
  const ragSrc = readSrc('src/components/pupil/RagControls.tsx');

  // CSS: dark variant supports both .dark and data-color-mode="dark", plus 3D flip & tactile pill tokens
  assert.match(cssSrc, /@custom-variant dark[\s\S]*?\.dark[\s\S]*?data-color-mode="dark"/);
  assert.match(cssSrc, /\.vocab-flip-scene/);
  assert.match(cssSrc, /\.vocab-flip-inner\.is-flipped/);
  assert.match(cssSrc, /\.tactile-pill/);
  assert.match(cssSrc, /\.mascot-speech-bubble/);

  // Pupil Portal & SequencedLessonJourney: true 3D flip vocab cards, interactive mascot & Step 6 celebration mascot, tactile pills & Web Audio chimes
  assert.match(pupilSrc, /tactile-pill/);
  assert.match(pupilSrc, /magicSoundFx\.playTabSwitch\(\)/);
  assert.match(journeySrc, /vocab-flip-scene/);
  assert.match(journeySrc, /vocab-flip-inner/);
  assert.match(journeySrc, /magicSoundFx\.playFlip\(\)/);
  assert.match(journeySrc, /magicSoundFx\.playVictoryFanfare\(\)/);
  assert.match(journeySrc, /mascot-speech-bubble/);
  assert.match(journeySrc, /action="dance"/);
  assert.match(ragSrc, /active:border-b-0 active:translate-y-\[3px\]/);

  // Hint Drawer: smooth motion.aside slide-over, quick starter chips, Read to Me speech & shimmer chime
  assert.match(hintSrc, /<motion\.aside/);
  assert.match(hintSrc, /QUICK_STUCK_PROMPTS/);
  assert.match(hintSrc, /<SpeechButton/);
  assert.match(hintSrc, /magicSoundFx\.playHintShimmer\(\)/);

  // Teacher LiveLessonControlStrip: tactile 3D pacing buttons + surface-elevated depth
  assert.match(stripSrc, /tactile-pill/);
  assert.match(stripSrc, /surface-elevated/);
  assert.match(stripSrc, /magicSoundFx\.playToggle/);

  // Parent Portal: animated tab transitions, surface-elevated KPIs, tactile-btn-emerald & <bdi dir="ltr"> RTL isolation
  assert.match(parentSrc, /<motion\.div/);
  assert.match(parentSrc, /tactile-btn-emerald/);
  assert.match(parentSrc, /<bdi dir="ltr">\{student\.className\}<\/bdi>/);
  assert.match(parentSrc, /<bdi dir="ltr" className="font-mono font-bold">M \/ WD \/ P \/ C \/ D<\/bdi>/);
});

test('Quiz Fairness & Liquid Glass Buttons — unbiased shuffled answers across all quizzes plus universal Liquid Glass styling', async () => {
  const cssSrc = readSrc('src/index.css');
  const codeDoctorSrc = readSrc('src/components/pupil/CreativeStudioHub.tsx');
  const safetySrc = readSrc('src/components/shared/Year3OnlineSafetyCharter.tsx');
  const liveQuizSrc = readSrc('src/components/teacher/LiveQuizArenaPanel.tsx');
  const examRunnerSrc = readSrc('src/components/pupil/PupilOnlineExamRunner.tsx');
  const deckSrc = readSrc('src/components/shared/LessonPresentationDeck.tsx');
  const spiralSrc = readSrc('src/utils/spiralWarmUpEngine.ts');

  // Liquid Glass button rules applied globally and across tactile/studio buttons
  assert.match(cssSrc, /\.liquid-glass-btn/);
  assert.match(cssSrc, /button:not\(\[class\*='bg-transparent'\]\):not\(\.no-glass\)/);
  assert.match(cssSrc, /backdrop-filter: blur\(14px\) saturate\(175%\)/);

  // Shuffling wired across all quiz engines
  assert.match(codeDoctorSrc, /shuffleQuestionOptionsDeterministic/);
  assert.match(safetySrc, /shuffleQuestionOptionsDeterministic/);
  assert.match(liveQuizSrc, /shuffleQuestionOptions/);
  assert.match(examRunnerSrc, /shuffleQuestionOptionsDeterministic/);
  assert.match(deckSrc, /shuffleQuestionOptionsDeterministic/);
  assert.match(spiralSrc, /shuffleQuestionOptionsDeterministic/);

  // Bebras puzzles: balanced positions (not stuck at index 0) and zero length bias
  const { BEBRAS_PUZZLES } = await import('../ks2ExcellenceEngine');
  const bebrasIndex0 = BEBRAS_PUZZLES.filter((p) => p.correctIndex === 0).length;
  const bebrasStrictlyLongest = BEBRAS_PUZZLES.filter((p) => {
    const correctLen = p.options[p.correctIndex].length;
    const maxDistractorLen = Math.max(
      ...p.options.filter((_, idx) => idx !== p.correctIndex).map((opt) => opt.length)
    );
    return correctLen > maxDistractorLen;
  }).length;
  assert.ok(bebrasIndex0 <= Math.ceil(BEBRAS_PUZZLES.length * 0.4), `Bebras index-0 count too high: ${bebrasIndex0}`);
  assert.ok(
    bebrasStrictlyLongest <= Math.ceil(BEBRAS_PUZZLES.length * 0.25),
    `Bebras longest-answer bias too high: ${bebrasStrictlyLongest}/${BEBRAS_PUZZLES.length}`
  );

  // PRIMM trace tasks across all units: shuffled across indices (not all index 0)
  const { getPrimmTraceForUnit } = await import('../../data/unitParsonsAndTraceBank');
  const sampleUnits = [
    'y3-u1-connecting', 'y3-u2-animation', 'y3-u3-sequencing', 'y3-u4-branching', 'y3-u5-dtp', 'y3-u6-events',
    'y4-u1-internet', 'y4-u2-audio', 'y4-u3-logo', 'y4-u4-datalogging', 'y4-u5-photo', 'y4-u6-rep-games',
  ];
  const primmIndices = new Set(
    sampleUnits.map((id) => {
      const trace = getPrimmTraceForUnit(id);
      assert.ok(trace, `Expected PRIMM trace for ${id}`);
      return trace.correctIndex;
    })
  );
  assert.ok(primmIndices.size >= 3, `Expected PRIMM trace correct indices spread across >=3 positions, got ${[...primmIndices].join(',')}`);
});




