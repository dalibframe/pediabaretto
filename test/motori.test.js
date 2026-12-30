import test from 'node:test';
import assert from 'node:assert/strict';
import { card } from '../src/cards.js';
import * as T from '../src/tricks.js';
import * as S from '../src/scopa.js';
import * as M from '../src/match.js';
import { choose, imagine } from '../src/bot.js';

const D = r => card(0, r), C = r => card(1, r), P = r => card(2, r), B = r => card(3, r);
const sum = a => a.reduce((x, y) => x + y, 0);

test('briscola: chi vince la presa', () => {
  const s = { g: 'briscola', trump: 3, trick: [] };
  const w = (...cs) => { s.trick = cs.map((card, seat) => ({ seat, card })); return T.trickWinner(s); };
  assert.equal(w(D(3), D(1)), 1, "l'asso batte il tre");
  assert.equal(w(D(10), D(3)), 1, 'il tre batte il re');
  assert.equal(w(D(1), B(2)), 1, 'la briscola più bassa taglia');
  assert.equal(w(D(2), C(1)), 0, 'un altro seme non prende');
  assert.equal(w(B(2), D(1), B(4)), 2);
});

test('tressette: ordine e obbligo di risposta', () => {
  const s = { g: 'tressette', trump: -1, trick: [{ seat: 0, card: D(1) }, { seat: 1, card: D(2) }] };
  assert.equal(T.trickWinner(s), 1);
  s.trick.push({ seat: 2, card: D(3) }, { seat: 3, card: C(3) });
  assert.equal(T.trickWinner(s), 2);
  const st = { g: 'tressette', phase: 'play', turn: 1, trick: [{ seat: 0, card: D(4) }], hands: [[], [D(7), C(1), D(2)]] };
  assert.deepEqual(T.legal(st).map(m => m.card), [D(7), D(2)]);
  st.hands[1] = [C(1), P(4)];
  assert.equal(T.legal(st).length, 2);
});

test('tressette: accuse', () => {
  const a = T.findAccuse([D(1), D(2), D(3), C(3), P(3), B(5)], 0);
  assert.deepEqual(a.map(x => [x.type, x.points]), [['napoletana', 3], ['buongioco', 3]]);
  assert.equal(T.findAccuse([D(3), C(3), P(3), B(3)], 0)[0].points, 4);
});

test('scopa: precedenza alla carta uguale, poi le somme', () => {
  const s = { table: [D(7), D(3), C(4)], opts: {} };
  assert.deepEqual(S.takes(s, C(7)), [[D(7)]]);
  s.table = [D(3), C(4), P(2), B(5)];
  assert.equal(S.takes(s, C(7)).length, 2);
  s.table = [D(2)];
  assert.deepEqual(S.takes(s, C(1)), []);
  s.opts.asso = true;
  assert.deepEqual(S.takes(s, C(1)), [[D(2)]]);
});

test("scopa: vale, ma non con l'ultima carta né con l'asso pigliatutto", () => {
  const base = () => ({ g: 'scopa', n: 2, opts: {}, turn: 0, phase: 'play', hands: [[C(5)], [C(9)]], deck: [], table: [D(5)], won: [[], []], scope: [0, 0], lastTaker: -1, first: 0 });
  const go = (s, c) => { S.play(s, { card: c, take: [D(5)] }); S.advance(s); return s.scope; };
  assert.deepEqual(go(base(), C(5)), [1, 0]);
  const last = base(); last.hands[1] = [];
  assert.deepEqual(go(last, C(5)), [0, 0]);
  const ace = base(); ace.opts.asso = true; ace.hands[0] = [C(1)];
  assert.deepEqual(go(ace, C(1)), [0, 0]);
});

test('scopa: conteggio dei punti, primiera e napola', () => {
  assert.equal(S.primiera([D(7), C(7), P(7), B(6)]), 81);
  assert.equal(S.primiera([D(7), C(7), P(7)]), 0);
  assert.equal(S.napola([D(1), D(2), D(3), D(4), D(6)]), 4);
  assert.equal(S.napola([D(2), D(3), D(4)]), 0);
  const all = Array.from({ length: 40 }, (_, i) => i);
  const r = S.result({ won: [all.slice(0, 25), all.slice(25)], scope: [0, 2], opts: { napola: true, rebello: true } });
  assert.deepEqual(r.points, [1 + 1 + 1 + 10 + 1, 2], 'carte, denari, settebello, napola intera, re bello; primiera a nessuno');
});

for (const [game, ns] of [['briscola', [2, 3, 4]], ['scopa', [2, 3, 4]], ['tressette', [2, 4]], ['trittico', [2, 4]]]) {
  for (const n of ns) {
    test(`${game} in ${n}: 60 partite casuali rispettano gli invarianti`, () => {
      for (let k = 0; k < 60; k++) {
        const m = M.newMatch({ game, n, opts: { target: M.GAMES[game].target, accuse: k % 2, napola: k % 2, asso: k % 3 === 0 } });
        let guard = 0;
        while (true) {
          assert.ok(++guard < 20000);
          const h = m.hand;
          if (h.phase === 'over') {
            const { raw, rows } = m.rounds.at(-1).result;
            if (h.g === 'briscola') assert.equal(sum(raw), 120);
            if (h.g === 'tressette') { assert.equal(sum(raw), 35); assert.equal(sum(rows[0].values), 11); }
            assert.equal(new Set(h.won.flat()).size, h.g === 'briscola' && n === 3 ? 39 : 40);
            if (m.winner >= 0) break;
            M.startHand(m);
          } else if (h.phase === 'collect') M.advance(m);
          else {
            const l = M.legal(h);
            assert.ok(l.length);
            assert.ok(M.playMove(m, l[(Math.random() * l.length) | 0]));
          }
        }
        const frames = M.replay({ ...m.rounds.at(-1), n, opts: m.opts });
        assert.equal(frames.at(-1).phase, 'over');
        assert.deepEqual(frames.at(-1).won, m.hand.won.map(w => w.length));
      }
    });
  }
}

test('la vista non rivela le carte degli altri', () => {
  for (const game of ['briscola', 'scopa', 'tressette']) {
    const m = M.newMatch({ game, n: 4, opts: { target: 1 } });
    const v = M.view(m.hand, 0);
    assert.deepEqual(v.open, [null, null, null, null]);
    assert.equal(typeof v.deck, 'number');
    assert.ok(!('hands' in v) && !('voids' in v) && !('known' in v));
    assert.deepEqual(M.view(m.hand, -1).hand, []);
  }
});

test('mosse non valide rifiutate', () => {
  const m = M.newMatch({ game: 'scopa', n: 2, opts: { target: 11 } });
  const mine = m.hand.hands[m.hand.turn][0], other = m.hand.hands[(m.hand.turn + 1) % 2][0];
  assert.equal(M.playMove(m, { card: other, take: [] }), false);
  assert.equal(M.playMove(m, { card: 'x' }), false);
  assert.equal(M.playMove(m, { card: mine, take: [99] }), false);
});

test('il bot immagina mondi coerenti e gioca sempre mosse valide', () => {
  const by = (a, b) => a - b;
  for (const g of ['briscola', 'scopa', 'tressette']) for (const n of [2, 4]) {
    const m = M.newMatch({ game: g, n, opts: { target: 1 } });
    while (m.hand.phase !== 'over') {
      if (m.hand.phase === 'collect') { M.advance(m); continue; }
      const w = imagine(m.hand, m.hand.turn), all = x => [...x.hands.flat(), ...x.deck].sort(by);
      assert.deepEqual(all(w), all(m.hand));
      assert.deepEqual(w.hands.map(h => h.length), m.hand.hands.map(h => h.length));
      assert.deepEqual([...w.hands[m.hand.turn]].sort(by), [...m.hand.hands[m.hand.turn]].sort(by));
      assert.ok(M.playMove(m, choose(m.hand, 1)));
    }
  }
});

test('il bot spietato batte quello tranquillo', { concurrency: true }, () => {
  let won = 0;
  for (let k = 0; k < 30; k++) {
    const m = M.newMatch({ game: 'briscola', n: 2, opts: { target: 1 }, dealer: k % 2 });
    while (m.hand.phase !== 'over') {
      if (m.hand.phase === 'collect') M.advance(m);
      else M.playMove(m, choose(m.hand, m.hand.turn === 0 ? 3 : 1));
    }
    const [a, b] = m.rounds[0].result.raw;
    won += a > b ? 1 : a === b ? 0.5 : 0;
  }
  assert.ok(won >= 16, `vinte ${won} su 30`);
});
