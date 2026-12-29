import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildNonRepeatingPhishRound,
  PHISH_SCENARIO_DECK,
} from '../phishDeckEngine';

describe('Phish or Safe Non-Repeating Scenario Deck Engine', () => {
  it('provides at least 36 unique KS2 scenarios balanced across Waves 1, 2, and 3', () => {
    assert.ok(PHISH_SCENARIO_DECK.length >= 36);
    const ids = new Set(PHISH_SCENARIO_DECK.map((c) => c.id));
    assert.equal(ids.size, PHISH_SCENARIO_DECK.length);

    const w1 = PHISH_SCENARIO_DECK.filter((c) => c.wave === 1);
    const w2 = PHISH_SCENARIO_DECK.filter((c) => c.wave === 2);
    const w3 = PHISH_SCENARIO_DECK.filter((c) => c.wave === 3);
    assert.ok(w1.length >= 10);
    assert.ok(w2.length >= 10);
    assert.ok(w3.length >= 10);

    const phishCount = PHISH_SCENARIO_DECK.filter((c) => c.isPhish).length;
    const safeCount = PHISH_SCENARIO_DECK.filter((c) => !c.isPhish).length;
    assert.equal(phishCount, safeCount);
  });

  it('delivers 3 consecutive rounds of 10 cards (30 total) with zero repeated questions', () => {
    let seen: string[] = [];
    const playedIds = new Set<string>();

    for (let round = 0; round < 3; round++) {
      const res = buildNonRepeatingPhishRound(seen, 10);
      assert.equal(res.cards.length, 10);
      assert.equal(res.cycledDeck, false);

      // Verify ascending wave progression within each round
      for (let i = 1; i < res.cards.length; i++) {
        assert.ok(res.cards[i].wave >= res.cards[i - 1].wave);
      }

      for (const card of res.cards) {
        assert.equal(
          playedIds.has(card.id),
          false,
          `Card ${card.id} should not repeat across consecutive rounds`
        );
        playedIds.add(card.id);
      }
      seen = res.nextSeenIds;
    }

    assert.equal(playedIds.size, 30);
  });

  it('cleanly cycles the deck once unseen cards drop below roundSize', () => {
    const almostAllSeen = PHISH_SCENARIO_DECK.slice(0, 32).map((c) => c.id);
    const res = buildNonRepeatingPhishRound(almostAllSeen, 10);
    assert.equal(res.cards.length, 10);
    assert.equal(res.cycledDeck, true);
    assert.equal(res.nextSeenIds.length, 10);
  });
});
