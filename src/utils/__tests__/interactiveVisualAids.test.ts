import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createSeedDatabase } from '../../data/seedData';
import {
  INTERACTIVE_VISUAL_AIDS,
  LEGACY_VISUAL_AID_MAP,
  createInitialBoardState,
  disconnectAllBoard,
  getPlacedItemForSlot,
  isEdgeActive,
  isItemEffectivelyConnected,
  removeConnectionById,
  resetBoardConnections,
  resolveVisualAidBoard,
  resolveVisualAidForContext,
  scrambleBoardSlots,
  simulateSystemFlow,
  swapItemSlots,
  toggleConnectionEdge,
  toggleItemDisconnected,
  toggleItemIsolated,
  type LegacyVisualAidId,
} from '../../data/interactiveVisualAidsCatalog';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

describe('Interactive Real-World Visual Aids Catalog & Graph Engine', () => {
  it('defines all 24 KS2 units (y3-u1..y6-u6) with valid real-world photos and descriptions', () => {
    assert.equal(INTERACTIVE_VISUAL_AIDS.length, 24);
    const expectedIds = [3, 4, 5, 6].flatMap((y) => [1, 2, 3, 4, 5, 6].map((u) => `y${y}-u${u}`));
    const actualIds = INTERACTIVE_VISUAL_AIDS.map((b) => b.id);
    assert.deepEqual([...actualIds].sort(), [...expectedIds].sort());

    for (const board of INTERACTIVE_VISUAL_AIDS) {
      assert.ok(board.items.length >= 4, `${board.id} item count should be >= 4`);
      const itemIds = new Set(board.items.map((i) => i.id));
      assert.equal(itemIds.size, board.items.length, `${board.id} duplicate item IDs`);

      for (const item of board.items) {
        assert.ok(item.name.trim().length > 2, `${board.id}/${item.id} name`);
        assert.ok(item.functioning.trim().length > 15, `${board.id}/${item.id} functioning`);
        assert.ok(
          item.disconnectImpact.trim().length > 15,
          `${board.id}/${item.id} disconnectImpact`
        );
        assert.ok(item.imageSrc.startsWith('/assets/visual-aid-items/'), `${board.id}/${item.id} imageSrc prefix`);
        const absImg = path.join(PUBLIC_DIR, item.imageSrc.replace(/^\//, ''));
        assert.ok(fs.existsSync(absImg), `Missing photo: ${absImg}`);
        assert.ok(fs.statSync(absImg).size > 1024, `Empty photo: ${absImg}`);

        const absFallback = path.join(PUBLIC_DIR, item.fallbackImageSrc.replace(/^\//, ''));
        assert.ok(fs.existsSync(absFallback), `Missing fallback: ${absFallback}`);
      }

      for (const conn of board.defaultConnections) {
        assert.ok(itemIds.has(conn.fromId), `${board.id} unknown fromId ${conn.fromId}`);
        assert.ok(itemIds.has(conn.toId), `${board.id} unknown toId ${conn.toId}`);
        assert.notEqual(conn.fromId, conn.toId);
      }
    }
  });

  it('resolves all 144 seeded KS2 lessons to a valid unit board and lesson focus item', () => {
    const db = createSeedDatabase();
    const unitsById = new Map(db.units.map((u) => [u.id, u]));
    assert.ok(db.lessons.length >= 144, `Expected >= 144 lessons, got ${db.lessons.length}`);

    for (const lesson of db.lessons) {
      const unit = unitsById.get(lesson.unitId);
      assert.ok(unit, `Missing unit ${lesson.unitId}`);
      const resolved = resolveVisualAidForContext({ unit, lesson });
      assert.ok(
        resolved.board.items.some((i) => i.id === resolved.lessonFocusItemId),
        `Invalid lessonFocusItemId for ${lesson.id}`
      );
      assert.equal(resolved.lessonFocusBadge, `L${lesson.lessonNumber} Focus`);
      assert.ok(resolved.lessonFocusNote.includes(lesson.title));
    }
  });

  it('maps legacy visual aid IDs cleanly to the new 24-unit boards', () => {
    const legacyIds = Object.keys(LEGACY_VISUAL_AID_MAP) as LegacyVisualAidId[];
    for (const expected of [
      'computer-anatomy',
      'school-network',
      'microbit-hardware',
      'vector-vs-bitmap',
      'coding-constructs',
    ] as LegacyVisualAidId[]) {
      assert.ok(legacyIds.includes(expected), `Missing legacy mapping for ${expected}`);
    }
    for (const legacyId of legacyIds) {
      const board = resolveVisualAidBoard(legacyId);
      assert.equal(board.id, LEGACY_VISUAL_AID_MAP[legacyId]);
    }
  });

  it('supports connect, disconnect, isolate, disconnect all, and reset graph operations', () => {
    const board = resolveVisualAidBoard('y3-u1');
    const [a, b, c] = board.items.map((i) => i.id);

    let state = createInitialBoardState(board, a);
    assert.equal(state.selectedItemId, a);
    assert.equal(state.connections.length, board.defaultConnections.length);
    assert.equal(isItemEffectivelyConnected(state, a), true);

    // Toggle an existing connection off, then back on
    const firstConn = state.connections[0];
    state = toggleConnectionEdge(state, firstConn.fromId, firstConn.toId);
    assert.equal(
      state.connections.some((e) => e.id === firstConn.id),
      false
    );

    state = toggleConnectionEdge(state, firstConn.fromId, firstConn.toId, 'Re-linked');
    assert.equal(
      state.connections.some(
        (e) =>
          (e.fromId === firstConn.fromId && e.toId === firstConn.toId) ||
          (e.fromId === firstConn.toId && e.toId === firstConn.fromId)
      ),
      true
    );

    // Remove a connection by ID
    const targetConn = state.connections[0];
    state = removeConnectionById(state, targetConn.id);
    assert.equal(
      state.connections.some((e) => e.id === targetConn.id),
      false
    );

    // Disconnect a single item: its edges become inactive
    state = toggleItemDisconnected(state, b);
    assert.ok(state.disconnectedItemIds.includes(b));
    assert.equal(isItemEffectivelyConnected(state, b), false);
    for (const edge of state.connections) {
      if (edge.fromId === b || edge.toId === b) {
        assert.equal(isEdgeActive(state, edge), false);
      }
    }

    // Reconnect item
    state = toggleItemDisconnected(state, b);
    assert.equal(state.disconnectedItemIds.includes(b), false);

    // Isolate item c: only c is effectively connected; all edges inactive
    state = toggleItemIsolated(state, c);
    assert.equal(state.isolatedItemId, c);
    assert.equal(isItemEffectivelyConnected(state, c), true);
    assert.equal(isItemEffectivelyConnected(state, a), false);
    for (const edge of state.connections) {
      assert.equal(isEdgeActive(state, edge), false);
    }

    // Toggle isolate off
    state = toggleItemIsolated(state, c);
    assert.equal(state.isolatedItemId, null);

    // Disconnect all
    state = disconnectAllBoard(state, board);
    assert.equal(state.connections.length, 0);
    assert.equal(isItemEffectivelyConnected(state, a), false);

    // Reset all back to default
    state = resetBoardConnections(board, b);
    assert.equal(state.connections.length, board.defaultConnections.length);
    assert.equal(state.disconnectedItemIds.length, 0);
    assert.equal(state.isolatedItemId, null);
    assert.equal(state.selectedItemId, b);
  });

  it('simulates healthy flow, swapped-slot misrouting, disconnected-part breaks, and scramble challenges', () => {
    const board = resolveVisualAidBoard('y3-u1');
    const [slot1, slot2, , slot4] = board.items.map((i) => i.id);

    // 1. Healthy baseline
    let state = createInitialBoardState(board, slot1);
    let report = simulateSystemFlow(board, state);
    assert.equal(report.status, 'healthy');
    assert.equal(report.healthyCount, board.items.length);
    assert.equal(report.misplacedSlotIds.length, 0);

    // 2. Swap Input (slot1) and Output (slot4) — detects misrouting immediately
    state = swapItemSlots(state, board, slot1, slot4);
    assert.equal(getPlacedItemForSlot(board, state, slot1)?.id, slot4);
    assert.equal(getPlacedItemForSlot(board, state, slot4)?.id, slot1);
    report = simulateSystemFlow(board, state);
    assert.equal(report.status, 'misrouted');
    assert.ok(report.misplacedSlotIds.includes(slot1));
    assert.ok(report.misplacedSlotIds.includes(slot4));
    assert.ok(report.headline.includes('Parts Swapped'));

    // 3. Swap back restores healthy signal flow
    state = swapItemSlots(state, board, slot1, slot4);
    report = simulateSystemFlow(board, state);
    assert.equal(report.status, 'healthy');

    // 4. Disconnect CPU (slot2) — stops signal downstream
    state = toggleItemDisconnected(state, slot2);
    report = simulateSystemFlow(board, state);
    assert.equal(report.status, 'broken');
    assert.ok(report.disconnectedSlotIds.includes(slot2));

    // 5. Scramble challenge puts multiple slots out of place and Reset restores everything
    state = resetBoardConnections(board, slot1);
    state = scrambleBoardSlots(state, board);
    report = simulateSystemFlow(board, state);
    assert.equal(report.status, 'misrouted');
    assert.ok(report.misplacedSlotIds.length >= 2);

    state = resetBoardConnections(board, slot1);
    report = simulateSystemFlow(board, state);
    assert.equal(report.status, 'healthy');
  });

  it('hides unit switching from pupils and only exposes the simulator to pupils when pushed by the teacher', () => {
    const root = process.cwd();
    const deckSrc = fs.readFileSync(
      path.join(root, 'src/components/shared/InteractiveVisualAidsDeck.tsx'),
      'utf8'
    );
    const boardSrc = fs.readFileSync(
      path.join(root, 'src/components/shared/LessonVisualConceptBoard.tsx'),
      'utf8'
    );
    const vcBarSrc = fs.readFileSync(
      path.join(root, 'src/components/pupil/PupilVirtualClassroomBar.tsx'),
      'utf8'
    );

    assert.ok(
      deckSrc.includes('{teacherMode && (') && deckSrc.includes('{teacherMode && showUnitSwitcher && ('),
      'Unit switcher must be gated strictly behind teacherMode'
    );
    assert.ok(
      deckSrc.includes('Swap Parts') && deckSrc.includes('Connect Wires') && deckSrc.includes('Test System'),
      'Simulator must expose Swap Parts, Connect Wires, and Test System controls'
    );
    assert.ok(
      boardSrc.includes('{!student && showVisualAid && ('),
      'LessonVisualConceptBoard must only show the visual aid simulator for teachers'
    );
    assert.ok(
      vcBarSrc.includes('teacherPushed'),
      'PupilVirtualClassroomBar must pass teacherPushed when rendering a teacher-pushed simulator'
    );
  });

  it('maps every catalog item to a real procedural 3D hardware model and mounts VisualAid3DSimulator', async () => {
    const { resolveHardwareModelType } = await import(
      '../../components/shared/HardwareModel3DFactory'
    );

    const uniqueModelTypes = new Set<string>();
    for (const board of INTERACTIVE_VISUAL_AIDS) {
      for (const item of board.items) {
        const modelType = resolveHardwareModelType(item.imageSrc);
        assert.ok(modelType.length > 0, `Empty 3D model type for ${item.imageSrc}`);
        uniqueModelTypes.add(modelType);
      }
    }
    assert.equal(uniqueModelTypes.size, 24, 'All 24 distinct 3D hardware models must be mapped');

    const root = process.cwd();
    const deckSrc = fs.readFileSync(
      path.join(root, 'src/components/shared/InteractiveVisualAidsDeck.tsx'),
      'utf8'
    );
    const simSrc = fs.readFileSync(
      path.join(root, 'src/components/shared/VisualAid3DSimulator.tsx'),
      'utf8'
    );

    assert.ok(
      deckSrc.includes('<VisualAid3DSimulator'),
      'InteractiveVisualAidsDeck must render VisualAid3DSimulator'
    );
    assert.equal(
      deckSrc.includes('RealPhotoCardMedia'),
      false,
      'Static 2D photo card renderer must be removed from InteractiveVisualAidsDeck'
    );
    assert.ok(
      deckSrc.includes('Full Screen') &&
        deckSrc.includes('Exit Full Screen') &&
        deckSrc.includes('toggleFullscreen'),
      'InteractiveVisualAidsDeck must provide Full Screen and Exit Full Screen controls'
    );
    assert.ok(
      simSrc.includes('RoomEnvironment') &&
        simSrc.includes('PMREMGenerator') &&
        simSrc.includes('OrbitControls') &&
        simSrc.includes('TubeGeometry') &&
        simSrc.includes('alpha: true') &&
        simSrc.includes('webglcontextlost') &&
        simSrc.includes('visibilitychange') &&
        simSrc.includes('fenceSync') &&
        simSrc.includes('createSciFiDeckTexture') &&
        simSrc.includes('tetherLine') &&
        simSrc.includes('computePresetCameraPosition'),
      'VisualAid3DSimulator must use sci-fi holographic deck, tether beams, portrait-safe framing, RoomEnvironment, OrbitControls, TubeGeometry cables, alpha canvas, software-GL fenceSync, and lifecycle guards'
    );
  });
});
