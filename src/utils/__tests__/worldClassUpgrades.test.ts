import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  isIndexedDbAvailable,
  readIndexedDbSnapshot,
  writeIndexedDbSnapshot,
} from '../../services/storage/indexedDbMirror';

const ROOT = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

describe('World-Class Structural & UX Upgrade Suite', () => {
  it('cleans unreferenced chat screenshots and orphaned pupil component files', () => {
    const aistudioDir = path.join(ROOT, 'public/assets/aistudio');
    const files = fs.existsSync(aistudioDir) ? fs.readdirSync(aistudioDir) : [];
    const leftoverScreenshots = files.filter((f) => /^Screenshot_.*\.jpg$/i.test(f));
    assert.deepEqual(leftoverScreenshots, []);

    assert.equal(fs.existsSync(path.join(ROOT, 'src/components/pupil/PupilBadgeDock.tsx')), false);
    assert.equal(fs.existsSync(path.join(ROOT, 'src/components/pupil/RewardPathwayView.tsx')), false);
  });

  it('ships complete PWA manifest icons and v7 Stale-While-Revalidate service worker', () => {
    const manifest = JSON.parse(readProjectFile('public/manifest.webmanifest')) as {
      id?: string;
      short_name?: string;
      icons?: Array<{ src: string; sizes: string; purpose?: string }>;
    };

    assert.equal(manifest.id, '/');
    assert.ok((manifest.short_name ?? '').length <= 12);
    assert.ok(manifest.icons?.some((i) => i.sizes === '192x192' && i.purpose === 'any'));
    assert.ok(manifest.icons?.some((i) => i.sizes === '512x512' && i.purpose === 'any'));
    assert.ok(manifest.icons?.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'));

    assert.equal(fs.existsSync(path.join(ROOT, 'public/pwa-192x192.png')), true);
    assert.equal(fs.existsSync(path.join(ROOT, 'public/pwa-512x512.png')), true);
    assert.equal(fs.existsSync(path.join(ROOT, 'public/pwa-maskable-512x512.png')), true);
    assert.equal(fs.existsSync(path.join(ROOT, 'public/apple-touch-icon.png')), true);

    const swSource = readProjectFile('public/sw.js');
    assert.ok(swSource.includes('mycomputing-shell-v10'));
    assert.ok(swSource.includes('/offline.html'));
    assert.equal(fs.existsSync(path.join(ROOT, 'public/offline.html')), true);
    assert.ok(swSource.includes("startsWith('/api/')"));
    assert.ok(swSource.includes('fonts.googleapis.com'));
  });

  it('gracefully degrades IndexedDB mirror in non-browser Node runtime without throwing', async () => {
    assert.equal(isIndexedDbAvailable(), false);
    assert.equal(await readIndexedDbSnapshot('test_key'), null);
    assert.equal(await writeIndexedDbSnapshot('test_key', { ok: true }), false);
  });

  it('provides accessible ModalDialog focus trap and keyboard skip links across app shells', () => {
    const modalSource = readProjectFile('src/components/shared/ModalDialog.tsx');
    assert.ok(modalSource.includes('role="dialog"'));
    assert.ok(modalSource.includes('aria-modal="true"'));
    assert.ok(modalSource.includes("e.key !== 'Tab'"));
    assert.ok(modalSource.includes("e.key === 'Escape'"));

    assert.ok(readProjectFile('src/components/auth/LoginScreen.tsx').includes('skip-to-content'));
    assert.ok(readProjectFile('src/components/teacher/TeacherCommandCentre.tsx').includes('skip-to-content'));
    assert.ok(readProjectFile('src/components/pupil/PupilPortal.tsx').includes('skip-to-content'));
  });

  it('wires browser popstate/hashchange history routing in useAppRouter', () => {
    const routerSource = readProjectFile('src/hooks/useAppRouter.ts');
    assert.ok(routerSource.includes("addEventListener('popstate'"));
    assert.ok(routerSource.includes("addEventListener('hashchange'"));
    assert.ok(routerSource.includes('history.pushState'));
  });

  it('integrates Split-Pane Speed-Marking Workbench with keyboard shortcuts in HeatmapTab', () => {
    const workbenchSource = readProjectFile('src/components/teacher/SpeedMarkingWorkbench.tsx');
    assert.ok(workbenchSource.includes("key === 'j'"));
    assert.ok(workbenchSource.includes("key === 'k'"));
    assert.ok(workbenchSource.includes("key === '1'"));
    assert.ok(workbenchSource.includes("key === '2'"));
    assert.ok(workbenchSource.includes("key === '3'"));
    assert.ok(workbenchSource.includes("key === 'v'"));

    const heatmapSource = readProjectFile('src/components/teacher/HeatmapTab.tsx');
    assert.ok(heatmapSource.includes('SpeedMarkingWorkbench'));
    assert.ok(heatmapSource.includes('speed-mark'));
  });

  it('implements authenticated SSE live classroom signals in server.ts and PupilPortal', () => {
    const serverSource = readProjectFile('server.ts');
    assert.ok(serverSource.includes("app.get('/api/classroom/events'"));
    assert.ok(serverSource.includes("app.post('/api/classroom/signal'"));
    assert.ok(serverSource.includes('text/event-stream'));
    assert.ok(serverSource.includes('verifyStaffSessionCookie'));

    const portalSource = readProjectFile('src/components/pupil/PupilPortal.tsx');
    assert.ok(portalSource.includes('useLiveClassroomStream'));

    const planningSource = readProjectFile('src/components/teacher/TeacherPlanningTab.tsx');
    assert.ok(planningSource.includes('Planning hierarchy breadcrumb'));
  });
});
