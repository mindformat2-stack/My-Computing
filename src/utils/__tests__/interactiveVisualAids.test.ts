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
  isEdgeActive,
  isItemEffectivelyConnected,
  removeConnectionById,
  resetBoardConnections,
  resolveVisualAidBoard,
  resolveVisualAidForContext,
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
});
