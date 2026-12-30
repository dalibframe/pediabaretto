// Scopone, pareggi e classifica.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newMatch, startHand, playMove, advance, view, replay } from '../src/match.js';
import { choose } from '../src/bot.js';
import { deltas } from '../src/elo.js';

test('scopone: dieci carte a testa, tavola vuota, tutte le carte contate', () => {
  const m = newMatch({ game: 'scopone', n: 4, opts: { scopone: true, target: 11 } });
  assert.deepEqual(m.hand.hands.map(h => h.length), [10, 10, 10, 10]);
  assert.equal(m.hand.table.length + m.hand.deck.length, 0);
  while (!m.over) {
    while (m.hand.phase !== 'over') if (m.hand.phase === 'collect') advance(m); else assert.ok(playMove(m, choose(m.hand, 1)));
    assert.equal(m.hand.won.flat().length, 40);
    const r = m.rounds.at(-1), frames = replay({ ...r, n: 4, opts: m.opts });
    assert.deepEqual(frames.at(-1), view(m.hand, -1, true));
    if (!m.over) startHand(m);
  }
  assert.ok(m.winner >= 0 && m.scores[m.winner] >= 11);
});

test('la patta sposta punti solo tra giocatori di forza diversa', () => {
  const seats = [{ team: 0 }, { team: 1 }];
  assert.deepEqual(deltas(seats, [1200, 1200], -1, 2), [0, 0]);
  const [forte, debole] = deltas(seats, [1400, 1200], -1, 2);
  assert.ok(forte < 0 && debole === -forte);
  assert.deepEqual(deltas(seats, [1200, 1200], 0, 2), [12, -12]);
});
