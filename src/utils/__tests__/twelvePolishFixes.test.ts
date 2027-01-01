import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const read = (relPath: string) => fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');

test('Companion rig removes body slicing & Spider-Man grapple wire', () => {
  const walker = read('src/components/shared/BitBotBottomWalker.tsx');
  assert.match(walker, /BITBOT_SEQUENCES:\s*readonly\s*BitBotSequenceId\[\]\s*=\s*\['walk',\s*'jetpack',\s*'peek'\]/);
  assert.doesNotMatch(walker, /companion-grapple-wire/);

  const rig = read('src/utils/companionRigEngine.ts');
  assert.match(rig, /NEVER slices legs\/arms\/heads apart/);
  assert.match(rig, /ZERO broken limbs/);
  assert.doesNotMatch(rig, /drawImage\(image,\s*splitX/);
});

test('Colourful ambient waves broadcast across pupil, teacher, and parent portals', () => {
  const teacher = read('src/components/teacher/TeacherCommandCentre.tsx');
  const parent = read('src/components/parent/ParentPortalView.tsx');
  const bg = read('src/components/shared/UnitAmbientBackground.tsx');
  const css = read('src/index.css');

  assert.match(teacher, /setGlobalAmbientUnit\(hint,\s*hint/);
  assert.match(parent, /setGlobalAmbientUnit\(hint,\s*hint/);
  assert.match(bg, /opacity-85[\s\S]*opacity-100/);
  assert.match(css, /rgba\(9,\s*15,\s*30,\s*0\.72\)/);
});

test('Explainer video fixes fullscreen void, removes red square/blue circle, and slides reset video mode', () => {
  const video = read('src/components/shared/LessonExplainerVideoPlayer.tsx');
  const deck = read('src/components/shared/LessonPresentationDeck.tsx');

  assert.match(video, /isFullscreen\s*\?\s*'flex flex-col h-screen w-screen/);
  assert.match(video, /STEREO MIX · 44\.1 kHz/);
  assert.doesNotMatch(video, /fill="rgba\(251,113,133,0\.32\)"/);
  assert.match(deck, /const navigateToSlide =[\s\S]*setViewMode\('slides'\)/);
});

test('Vocabulary buttons are high contrast 44px and keyword cards use lesson-themed artwork', () => {
  const vocab = read('src/components/shared/InteractiveVocabularyExplorer.tsx');
  const journey = read('src/components/pupil/SequencedLessonJourney.tsx');

  assert.match(vocab, /min-h-\[48px\][\s\S]*Flip Card/);
  assert.match(vocab, /border-strand-data-deep bg-strand-data text-slate-950/);
  assert.doesNotMatch(vocab, /bg-strand-data\/12 text-ink-primary/);
  assert.match(journey, /renderTermMotif/);
  assert.match(journey, /Key Term · \{unit\.strand/);
});

test('Audio studio diagram uses realistic SVG waveforms and Essential Shortcuts are interactive', () => {
  const studio = read('src/components/shared/ComputingToolStudio.tsx');
  assert.match(studio, /Auto-Duck ON/);
  assert.match(studio, /Red line = Playhead/);
  assert.match(studio, /InteractiveShortcutsGrid/);
  assert.match(studio, /<kbd/);
});

test('Practical Task and Green RAG Stretch require/support proof upload (link or file)', () => {
  const uploader = read('src/components/shared/TaskProofUploader.tsx');
  const home = read('src/components/pupil/HomeLearningPackView.tsx');
  const feedback = read('src/components/pupil/PupilAdaptiveFeedbackPanel.tsx');

  assert.match(uploader, /Add Project Link/);
  assert.match(uploader, /Upload File \/ Photo/);
  assert.match(home, /<TaskProofUploader/);
  assert.match(feedback, /<TaskProofUploader/);
  assert.match(feedback, /disabled=\{!hasProof\}/);
});

test('End-of-lesson quiz shows fancy Score Pop-up Modal and week selector opens chosen week', () => {
  const game = read('src/components/pupil/MiniGameEngine.tsx');
  const portal = read('src/components/pupil/PupilPortal.tsx');

  assert.match(game, /scorePopupOpen/);
  assert.match(game, /CelebrationBurst/);
  assert.match(game, /playVictoryFanfare/);
  assert.match(game, /Mastery Champion!/);
  assert.match(portal, /explicitWeekId/);
  assert.match(portal, /openLessonMaterial\(\{\s*weekId,\s*subTab,\s*scrollTarget:\s*'stage'\s*\}\)/);
});
