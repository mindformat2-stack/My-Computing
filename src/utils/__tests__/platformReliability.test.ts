import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  LOWER_RULES,
  UPPER_RULES,
  buildPixelForgeTokenSet,
} from '../../components/pupil/games/PixelForgeRacerGame';
import { KS2_TOOL_GUIDES } from '../../data/ks2ToolsLibrary';
import { dataService } from '../../services/dataService';
import { HOUSE_COLORS, RAG_HOUSE_HEX } from '../houseStyleColors';

const ROOT = process.cwd();

function readText(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('Pixel Forge Racer token generator guarantees 6 unique non-overlapping tokens and >= 2 matches for every rule', () => {
  const allRules = [...LOWER_RULES, ...UPPER_RULES];
  assert.equal(allRules.length, 8);

  let nextId = 1;
  const allocateId = () => nextId++;

  for (let rIdx = 0; rIdx < allRules.length; rIdx++) {
    const rule = allRules[rIdx];
    for (let run = 0; run < 30; run++) {
      const exclude = { x: (run + rIdx) % 6, y: (run * 2 + rIdx) % 6 };
      const rng = makeSeededRng(1000 + rIdx * 97 + run * 13);
      const tokens = buildPixelForgeTokenSet(rule, exclude, allocateId, rng);

      assert.equal(tokens.length, 6, `Rule "${rule.label}" run ${run} must place 6 tokens`);

      const coordSet = new Set<string>();
      for (const token of tokens) {
        assert.ok(token.x >= 0 && token.x < 6 && token.y >= 0 && token.y < 6);
        assert.ok(
          !(token.x === exclude.x && token.y === exclude.y),
          `Token must not overlap Logic Bot at (${exclude.x},${exclude.y})`
        );
        const key = `${token.x},${token.y}`;
        assert.ok(!coordSet.has(key), `Duplicate token cell ${key} for rule "${rule.label}"`);
        coordSet.add(key);
      }

      const matching = tokens.filter((t) => rule.check(t));
      assert.ok(
        matching.length >= 2,
        `Rule "${rule.label}" run ${run} had only ${matching.length} matching token(s)`
      );
    }
  }
});

test('Firestore rules allowlist every TeacherPlatformControls and LivePlenaryRace field and lock serverPrivate', () => {
  const rules = readText('firestore.rules');
  const blueprint = JSON.parse(readText('firebase-blueprint.json')) as {
    firestore?: Record<string, unknown>;
  };

  assert.match(
    rules,
    /match\s+\/serverPrivate\/\{docId\}\s*\{\s*allow read, write: if false;\s*\}/,
    'firestore.rules must explicitly deny client SDK access to /serverPrivate/{docId}'
  );

  const requiredTeacherControlKeys = [
    'allowGames',
    'requireLessonBeforeGames',
    'allowMagicalEgg',
    'allowBirdTrading',
    'allowMarketShop',
    'allowStudentMessages',
    'allowPrintingCertificates',
    'allowPastLearning',
    'allowWordWallAndTools',
    'allowAbilityTierSwitch',
    'lockedAbilityTier',
    'maxPupilResources',
    'guidedStepPacing',
    'requireStepOrder',
    'showArabicSupportDefault',
    'quietModeEnabled',
    'progressiveGameUnlock',
    'preventCodeSharing',
    'deviceLockMode',
    'classOverrides',
  ];

  const tcBlockMatch = rules.match(/function isValidTeacherControls\(tc\)\s*\{[\s\S]*?\n\s*\}/);
  assert.ok(tcBlockMatch, 'isValidTeacherControls helper must exist in firestore.rules');
  for (const key of requiredTeacherControlKeys) {
    assert.ok(
      tcBlockMatch[0].includes(`'${key}'`),
      `isValidTeacherControls must allowlist "${key}"`
    );
  }

  const prBlockMatch = rules.match(/function isValidPlenaryRace\(pr\)\s*\{[\s\S]*?\n\s*\}/);
  assert.ok(prBlockMatch, 'isValidPlenaryRace helper must exist in firestore.rules');
  for (const key of ['targetScope', 'targetYearGroup', 'targetClassName', 'questionTimeLimitSec']) {
    assert.ok(prBlockMatch[0].includes(`'${key}'`), `isValidPlenaryRace must allowlist "${key}"`);
  }

  // Multi-teacher colleagues must not be blocked by request.resource.data.ownerUid == request.auth.uid
  assert.ok(
    !rules.includes('request.resource.data.ownerUid == request.auth.uid') &&
      !rules.includes('data.ownerUid == request.auth.uid || isAdmin())\n        &&'),
    'Subcollection validators should verify data.ownerUid == schoolId so active staff colleagues can collaborate'
  );
  assert.ok(
    rules.includes('data.ownerUid == schoolId'),
    'Subcollection validators must verify data.ownerUid == schoolId'
  );
  assert.ok(
    rules.includes('isSchoolStaff(schoolId)'),
    'School document updates must allow active colleagues to update schedule/updatedAt'
  );
  assert.ok(
    blueprint.firestore && '/serverPrivate/{docId}' in blueprint.firestore,
    'firebase-blueprint.json must document /serverPrivate/{docId}'
  );
});

test('dataService unifies quietModeEnabled with mutePupilAudio and preserves all teacher controls per class', () => {
  dataService.updateTeacherControls({
    quietModeEnabled: true,
    guidedStepPacing: 'step-3',
    requireStepOrder: true,
    showArabicSupportDefault: true,
    progressiveGameUnlock: true,
    preventCodeSharing: true,
    deviceLockMode: '45',
  });

  const dbAfterEnable = dataService.getSnapshot();
  assert.equal(dbAfterEnable.settings.schedule.mutePupilAudio, true);
  assert.equal(dbAfterEnable.settings.schedule.teacherControls?.quietModeEnabled, true);

  const effective = dataService.getEffectiveControlsForClass('4A');
  assert.equal(effective.quietModeEnabled, true);
  assert.equal(effective.guidedStepPacing, 'step-3');
  assert.equal(effective.requireStepOrder, true);
  assert.equal(effective.showArabicSupportDefault, true);
  assert.equal(effective.progressiveGameUnlock, true);
  assert.equal(effective.preventCodeSharing, true);
  assert.equal(effective.deviceLockMode, '45');

  dataService.setTeacherSilentLab(false);
  const dbAfterDisable = dataService.getSnapshot();
  assert.equal(dbAfterDisable.settings.schedule.mutePupilAudio, false);
  assert.equal(dbAfterDisable.settings.schedule.teacherControls?.quietModeEnabled, false);
});

test('Server auth, session policy, unlock rate limiting, and upload checks are enforced server-side', () => {
  const serverCode = readText('server.ts');

  assert.ok(serverCode.includes('scryptSync'), 'PIN hashing must use salted scrypt');
  assert.ok(serverCode.includes('serverPrivate/schoolAuthState'), 'Auth state must persist to serverPrivate/schoolAuthState');
  assert.ok(serverCode.includes('serverPrivate/pupilSessions'), 'Pupil sessions must persist to serverPrivate/pupilSessions');
  assert.ok(serverCode.includes('/api/staff/session-policy'), 'Server must expose staff-gated session policy endpoint');
  assert.ok(
    serverCode.includes('user.emailVerified === false'),
    'Firebase session exchange must reject unverified emails'
  );
  assert.ok(
    !serverCode.includes("const requestedRole = String(req.body?.role || 'teacher')"),
    'Firebase session exchange must never trust client-supplied role'
  );
  assert.ok(
    serverCode.includes('resolveServerLockMinutes(runtimeSessionPolicy.deviceLockMode)'),
    '/api/pupil/verify-code must enforce server-side session policy'
  );
  assert.ok(
    serverCode.includes('pinFailureBuckets.set(ip') &&
      serverCode.includes('isValidTeacherOrCoverPin(body.pin)') &&
      serverCode.includes("app.post('/api/pupil/session/unlock'"),
    '/api/pupil/session/unlock must enforce PIN rate limiting'
  );
  assert.ok(
    serverCode.includes('getMergedServerRosterAsync()') && serverCode.includes("app.post('/api/pupil/upload-work'"),
    '/api/pupil/upload-work must verify studentCode against active roster'
  );
});

test('Client auth, GameHub hooks/quests, heartbeat eviction, and legacy cleanup invariants hold', () => {
  const gameHub = readText('src/components/pupil/GameHubView.tsx');
  const orderedIdx = gameHub.indexOf('const orderedGames = useMemo');
  const earlyReturnIdx = gameHub.indexOf('if (!controls.allowGames && !isTeacherPreview)');
  assert.ok(orderedIdx > 0 && earlyReturnIdx > 0 && orderedIdx < earlyReturnIdx, 'All GameHubView hooks must run before early return');
  assert.ok(gameHub.includes("weeklyQuest.gameId === 'packet-dash'"), 'Weekly Challenge must support packet-dash');
  assert.ok(gameHub.includes("weeklyQuest.gameId === 'pixel-racer'"), 'Weekly Challenge must support pixel-racer');

  const router = readText('src/hooks/useAppRouter.ts');
  assert.ok(router.includes('logoutStaffSession()'), 'logout() must clear HttpOnly staff cookie');
  assert.ok(router.includes('verifyPupilCode('), 'QR quick-login must verify pupil code and anti-sharing lock');

  const portal = readText('src/components/pupil/PupilPortal.tsx');
  assert.ok(portal.includes('res.data?.valid === false'), 'Pupil heartbeat must evict invalidated sessions');

  const removedLegacyFiles = [
    'src/components/pupil/AviaryAndMarketView.tsx',
    'src/components/pupil/PupilMissionControlView.tsx',
    'src/components/pupil/PupilTrophyRoom.tsx',
    'src/components/pupil/games/SkyDashGame.tsx',
    'src/components/pupil/games/TreasureHuntGame.tsx',
    'src/components/pupil/games/VaultHeistGame.tsx',
    'src/components/teacher/TeacherQuickActionsRail.tsx',
    'src/components/teacher/WeeklyPlannerAidsTab.tsx',
  ];
  for (const file of removedLegacyFiles) {
    assert.equal(fs.existsSync(path.join(ROOT, file)), false, `Legacy file ${file} must be removed`);
  }
});

test('House-style colour system, daylight lock, strand-linked tools/charts, and zero off-house UI classes hold', () => {
  // 1. Official 4-colour House-Style tokens & RAG mapping
  assert.equal(HOUSE_COLORS.cobalt.hex, '#2554D4');
  assert.equal(HOUSE_COLORS.vermilion.hex, '#E04E32');
  assert.equal(HOUSE_COLORS.emerald.hex, '#0F8B6D');
  assert.equal(HOUSE_COLORS.marigold.hex, '#D98A16');
  assert.deepEqual(RAG_HOUSE_HEX, {
    green: '#0F8B6D',
    amber: '#D98A16',
    red: '#E04E32',
  });

  // 2. CSS daylight colour-scheme lock (prevents mobile dark-mode colour inversion)
  const css = readText('src/index.css');
  assert.match(css, /color-scheme:\s*only light;/, 'src/index.css must lock color-scheme: only light');

  // 3. Every KS2 tool guide matches its Computing Strand House-Style hex
  const expectedGroupHex = {
    systems: '#2554D4',
    media: '#E04E32',
    'coding-3d': '#0F8B6D',
    data: '#D98A16',
  } as const;
  for (const tool of KS2_TOOL_GUIDES) {
    assert.equal(
      tool.accentHex,
      expectedGroupHex[tool.group],
      `Tool ${tool.id} (${tool.group}) must use strand hex ${expectedGroupHex[tool.group]}`
    );
  }

  // 4. Recharts RAG charts use exact House-Style RAG hexes
  for (const chartPath of [
    'src/components/teacher/StrandRagBreakdownChart.tsx',
    'src/components/teacher/YearGroupRagChart.tsx',
  ]) {
    const chartCode = readText(chartPath);
    assert.ok(chartCode.includes('fill="#0F8B6D"'), `${chartPath} Green bar must use #0F8B6D`);
    assert.ok(chartCode.includes('fill="#D98A16"'), `${chartPath} Amber bar must use #D98A16`);
    assert.ok(chartCode.includes('fill="#E04E32"'), `${chartPath} Red bar must use #E04E32`);
  }

  // 5. Zero off-house Tailwind palette families outside authentic Scratch block renderers
  const offHouseRe =
    /\b(?:purple|violet|fuchsia|pink|cyan|teal|lime|orange|indigo|rose|sky)-[0-9]{2,3}\b/g;
  const violations: string[] = [];
  const walk = (dir: string) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/\.(ts|tsx)$/.test(ent.name)) {
        const rel = path.relative(ROOT, full);
        if (rel === 'src/data/scratchVisualLibrary.ts') continue;
        if (rel.startsWith('src/utils/__tests__/')) continue;
        const lines = fs.readFileSync(full, 'utf8').split('\n');
        lines.forEach((line, idx) => {
          // Allow authentic Scratch 3.0 block category palette in VisualCodePreview.tsx
          if (rel === 'src/components/pupil/VisualCodePreview.tsx' && idx + 1 >= 165 && idx + 1 <= 176) {
            return;
          }
          const matches = line.match(offHouseRe);
          if (matches) {
            violations.push(`${rel}:${idx + 1} (${matches.join(', ')})`);
          }
        });
      }
    }
  };
  walk(path.join(ROOT, 'src'));
  assert.deepEqual(violations, [], `Off-house colour classes found:\n${violations.join('\n')}`);
});
