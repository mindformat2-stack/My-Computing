import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dataService } from '../../services/dataService';

describe('Pupil S301/S401 login integrity, year-group alignment, section scrolling & UI symmetry', () => {
  it('authenticates S301 as Year 3 and S401 as Year 4 even if stale/deactivated or mismatched rows exist', () => {
    // Simulate a corrupted/stale local roster where S301 was deactivated and S401 had Year 3 metadata
    const staleS301 = dataService.upsertAuthenticatedPupil({
      code: 'S301',
      firstName: 'Wrong',
      lastName: 'User',
      displayName: 'Wrong User',
      className: '3B',
      yearGroup: 'Year 6',
      active: false,
    });
    assert.equal(staleS301.code, 'S301');
    assert.equal(staleS301.yearGroup, 'Year 3');
    assert.equal(staleS301.active, true);

    const auth301 = dataService.authenticatePupil('s301');
    assert.ok(auth301, 'S301 must always authenticate cleanly');
    assert.equal(auth301.code, 'S301');
    assert.equal(auth301.yearGroup, 'Year 3');
    assert.equal(auth301.displayName, 'Nadia Karim');
    assert.equal(auth301.active, true);

    const staleS401 = dataService.upsertAuthenticatedPupil({
      code: 'S401',
      firstName: 'Nadia',
      lastName: 'Karim',
      displayName: 'Nadia Karim',
      className: 'DEMO-4',
      yearGroup: 'Year 3',
      active: true,
    });
    assert.equal(staleS401.code, 'S401');
    assert.equal(staleS401.yearGroup, 'Year 4');
    assert.equal(staleS401.displayName, 'Omar Haddad');

    const auth401 = dataService.authenticatePupil('S401');
    assert.ok(auth401, 'S401 must always authenticate cleanly');
    assert.equal(auth401.code, 'S401');
    assert.equal(auth401.yearGroup, 'Year 4');
    assert.equal(auth401.displayName, 'Omar Haddad');

    // Verify S401's classState activeUnitId belongs strictly to Year 4
    const snap = dataService.getSnapshot();
    const cs401 = snap.classStates.find((c) => c.className === auth401.className);
    assert.ok(cs401, 'Expected classState for S401 class');
    assert.equal(cs401.yearGroup, 'Year 4');
    const unit401 = snap.units.find((u) => u.id === cs401.activeUnitId);
    assert.equal(unit401?.yearGroup, 'Year 4');
  });

  it('resolves canonical S301-S601 first in server.ts and keys PupilPortal by activePupil.code in App.tsx', () => {
    const root = process.cwd();
    const serverSrc = fs.readFileSync(path.join(root, 'server.ts'), 'utf8');
    const fnStart = serverSrc.indexOf('function findPupilInRosterOrDemo');
    assert.ok(fnStart > 0);
    const fnBody = serverSrc.slice(fnStart, fnStart + 900);
    assert.ok(
      fnBody.indexOf('BUILTIN_DEMO_STUDENTS.find') < fnBody.indexOf('roster.find'),
      'Canonical BUILTIN_DEMO_STUDENTS lookup must precede roster lookup for S301-S601'
    );

    const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
    assert.ok(
      appSrc.includes('key={activePupil.code}'),
      'PupilPortal must be keyed by activePupil.code so switching students resets year-group state'
    );
  });

  it('scrolls to active content on student nav clicks, scrolls to detail card on visual aid photo click, and scopes visual aids to student year group', () => {
    const root = process.cwd();
    const portalSrc = fs.readFileSync(path.join(root, 'src/components/pupil/PupilPortal.tsx'), 'utf8');
    assert.ok(
      !portalSrc.includes('useScrollToTop([activeTab])'),
      'PupilPortal must not scroll up to top when clicking Today’s Lesson or Word Wall'
    );
    assert.ok(portalSrc.includes('activeSectionRef'));
    assert.ok(portalSrc.includes('scrollToActiveSection()'));
    assert.ok(
      portalSrc.includes('grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'),
      'Quick section launcher must be a symmetrical 6-card grid'
    );

    const deckSrc = fs.readFileSync(
      path.join(root, 'src/components/shared/InteractiveVisualAidsDeck.tsx'),
      'utf8'
    );
    assert.ok(deckSrc.includes('detailPanelRef'));
    assert.ok(deckSrc.includes('scrollToDetailPanel()'));
    assert.ok(deckSrc.includes('restrictYearGroup'));

    const vcBarSrc = fs.readFileSync(
      path.join(root, 'src/components/pupil/PupilVirtualClassroomBar.tsx'),
      'utf8'
    );
    assert.ok(vcBarSrc.includes('restrictYearGroup={student.yearGroup}'));
    assert.ok(vcBarSrc.includes('pushedUnitMatchesYear'));
  });

  it('renders Phish or Safe sender and URL cleanly stacked on mobile without vertical character squeezing', () => {
    const root = process.cwd();
    const gamesSrc = fs.readFileSync(
      path.join(root, 'src/components/pupil/games/ExtraComputingGames.tsx'),
      'utf8'
    );
    assert.ok(
      gamesSrc.includes(
        'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-white/10 pb-3.5'
      ),
      'Phish or Safe header must stack cleanly on mobile to prevent squished vertical labels'
    );
    assert.ok(
      gamesSrc.includes('w-full sm:w-auto sm:max-w-[48%]'),
      'Phish or Safe URL pill must size cleanly without squeezing the sender column'
    );
  });

  it('delivers profile unlock alerts as a single non-blocking auto-dismissing toast instead of repeated blocking modals', () => {
    const root = process.cwd();
    const toastSrc = fs.readFileSync(
      path.join(root, 'src/components/pupil/CinematicRewardModal.tsx'),
      'utf8'
    );
    assert.ok(toastSrc.includes('role="status"'), 'Unlock notification must use non-blocking role="status"');
    assert.ok(toastSrc.includes('pointer-events-none'), 'Outer notification container must not block clicks on page');
    assert.ok(!toastSrc.includes('aria-modal="true"'), 'Unlock notification must not be a blocking modal dialog');
    assert.ok(!toastSrc.includes('playVictoryFanfare'), 'Unlock notification must not auto-play jarring fanfare');

    const portalSrc = fs.readFileSync(path.join(root, 'src/components/pupil/PupilPortal.tsx'), 'utf8');
    assert.ok(portalSrc.includes('perkToastBatch'), 'PupilPortal must batch unlocks into one notification');
    assert.ok(
      portalSrc.includes('handleMarkFeaturesSeen'),
      'Dismissing or auto-hiding the toast must mark all batched unlocks seen'
    );
  });

  it('mounts PupilPortal immediately after code submit without AnimatePresence mode="wait" stalls and closes all sessions on app close or login retry', () => {
    const root = process.cwd();
    const motionSrc = fs.readFileSync(
      path.join(root, 'src/components/shared/MotionPrimitives.tsx'),
      'utf8'
    );
    assert.ok(
      !motionSrc.includes('mode="wait"'),
      'StageReveal must not use AnimatePresence mode="wait" which can stall React.lazy login transitions until refresh'
    );

    const routerSrc = fs.readFileSync(path.join(root, 'src/hooks/useAppRouter.ts'), 'utf8');
    assert.ok(
      routerSrc.includes('terminateAllActiveSessions'),
      'useAppRouter must terminate all client, Firebase, and server sessions on app close and login entry'
    );
    assert.ok(
      routerSrc.includes("window.addEventListener('pagehide', handleAppClose)"),
      'useAppRouter must close sessions on pagehide when closing the app'
    );
    assert.ok(
      routerSrc.includes('window.localStorage.removeItem(LOCAL_SESSION_FALLBACK_KEY)'),
      'useAppRouter must remove persistent localStorage session fallback keys rather than keeping closed sessions alive'
    );
    assert.ok(
      routerSrc.includes('authenticatedPupil'),
      'useAppRouter must expose authenticatedPupil so App.tsx never drops back to LoginScreen for a frame'
    );
    assert.ok(
      routerSrc.includes('readSavedSession()') && routerSrc.includes('restoredPupil'),
      'useAppRouter must restore active tab-scoped sessions across refreshes and dark/light mode changes'
    );
    assert.ok(
      !routerSrc.includes('terminateAllActiveSessions({ keepalive: true })'),
      'useAppRouter must not terminate active sessions on pagehide/beforeunload reloads'
    );

    const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
    assert.ok(appSrc.includes('loadPupilPortal'), 'App.tsx must preload PupilPortal chunk');
    assert.ok(appSrc.includes('storePupil ??'), 'App.tsx must fall back to authenticatedPupil');

    const toggleSrc = fs.readFileSync(
      path.join(root, 'src/components/shared/ColorModeToggle.tsx'),
      'utf8'
    );
    assert.ok(toggleSrc.includes('e.stopPropagation()'), 'ColorModeToggle must stop click propagation');

    const portalSrc = fs.readFileSync(path.join(root, 'src/components/pupil/PupilPortal.tsx'), 'utf8');
    assert.ok(
      portalSrc.includes('SAMPLE_STUDENT_CODES.has(liveStudent.code.trim().toUpperCase())'),
      'PupilPortal heartbeat must skip anti-sharing kickout for built-in demo accounts'
    );
  });
});


