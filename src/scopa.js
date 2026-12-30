// Motore della scopa.
import { suit, rank, card, teamOf, teamCount, SETTEBELLO, REBELLO } from './cards.js';

//                -  A   2   3   4   5   6   7   F   C   R
const PRIMIERA = [0, 16, 12, 13, 14, 15, 18, 21, 10, 10, 10];

export function create({ n, opts = {}, dealer = 0, deck }) {
  const s = {
    g: 'scopa', n, opts, dealer, first: (dealer + 1) % n, turn: (dealer + 1) % n, phase: 'play',
    hands: Array.from({ length: n }, () => []),
    deck: deck.slice(), table: [], pending: null, last: null,
    won: Array.from({ length: teamCount(n) }, () => []),
    scope: Array(teamCount(n)).fill(0),
    lastTaker: -1,
    known: Array.from({ length: n }, () => []),
  };
  deal(s, opts.scopone ? 10 : 3); // allo scopone scientifico si danno tutte le carte e la tavola parte vuota
  if (!opts.scopone) for (let i = 0; i < 4; i++) s.table.push(s.deck.pop());
  return s;
}

// Con tre o quattro re in tavola la smazzata sarebbe falsata: si rimescola.
export function badDeck(deck, n) {
  const start = deck.length - 3 * n;
  return deck.slice(start - 4, start).filter(c => rank(c) === 10).length >= 3;
}

function deal(s, size = 3) {
  for (let i = 0; i < size; i++) for (let k = 0; k < s.n; k++) s.hands[(s.first + k) % s.n].push(s.deck.pop());
}

export function takes(s, c) {
  const r = rank(c);
  const same = s.table.filter(x => rank(x) === r);
  if (same.length) return same.map(x => [x]); // la carta uguale ha la precedenza sulla somma
  if (r === 1) return s.opts.asso && s.table.length ? [s.table.slice()] : [];
  const low = s.table.filter(x => rank(x) < r), out = [];
  (function go(i, left, acc) {
    if (!left) { out.push(acc); return; }
    for (let j = i; j < low.length; j++) {
      const v = rank(low[j]);
      if (v <= left) go(j + 1, left - v, [...acc, low[j]]);
    }
  })(0, r, []);
  return out;
}

export function legal(s) {
  if (s.phase !== 'play') return [];
  const out = [];
  for (const c of s.hands[s.turn]) {
    const t = takes(s, c);
    if (t.length) for (const take of t) out.push({ card: c, take });
    else out.push({ card: c, take: [] });
  }
  return out;
}

export function play(s, move) {
  const seat = s.turn, hand = s.hands[seat];
  hand.splice(hand.indexOf(move.card), 1);
  if (move.take?.length) {
    const lastCard = !s.deck.length && s.hands.every(h => !h.length);
    const wildAce = s.opts.asso && rank(move.card) === 1 && !(move.take.length === 1 && rank(move.take[0]) === 1);
    s.pending = { seat, card: move.card, take: move.take, scopa: move.take.length === s.table.length && !lastCard && !wildAce };
    s.phase = 'collect';
    s.turn = -1;
  } else {
    s.table.push(move.card);
    s.last = { seat, card: move.card, take: [] };
    next(s, seat);
  }
}

export function advance(s) {
  const { seat, card: c, take, scopa } = s.pending, team = teamOf(s.n, seat);
  s.table = s.table.filter(x => !take.includes(x));
  s.won[team].push(c, ...take);
  if (scopa) s.scope[team]++;
  s.lastTaker = seat;
  s.last = s.pending;
  s.pending = null;
  s.phase = 'play';
  next(s, seat);
}

function next(s, seat) {
  s.turn = (seat + 1) % s.n;
  if (!s.hands.every(h => !h.length)) return;
  if (s.deck.length) { deal(s); return; }
  if (s.lastTaker >= 0) s.won[teamOf(s.n, s.lastTaker)].push(...s.table);
  s.table = [];
  s.phase = 'over';
  s.turn = -1;
}

export function primiera(cards) {
  const best = [0, 0, 0, 0];
  for (const c of cards) best[suit(c)] = Math.max(best[suit(c)], PRIMIERA[rank(c)]);
  return best.every(Boolean) ? best[0] + best[1] + best[2] + best[3] : 0; // senza un seme non si concorre
}

export function napola(cards) {
  let k = 0;
  while (k < 10 && cards.includes(card(0, k + 1))) k++;
  return k >= 3 ? k : 0;
}

export function result(s) {
  const most = vals => {
    const m = Math.max(...vals), alone = vals.filter(x => x === m).length === 1;
    return vals.map(v => (v === m && m > 0 && alone ? 1 : 0));
  };
  const yes = p => p.map(x => (x ? 'sì' : '–'));
  const carte = s.won.map(w => w.length);
  const denari = s.won.map(w => w.filter(c => suit(c) === 0).length);
  const prim = s.won.map(primiera);
  const sette = s.won.map(w => (w.includes(SETTEBELLO) ? 1 : 0));
  const rows = [
    { label: 'Carte', values: carte, points: most(carte) },
    { label: 'Denari', values: denari, points: most(denari) },
    { label: 'Settebello', values: yes(sette), points: sette },
    { label: 'Primiera', values: prim, points: most(prim) },
    { label: 'Scope', values: s.scope.slice(), points: s.scope.slice() },
  ];
  if (s.opts.napola) { const p = s.won.map(napola); rows.push({ label: 'Napola', values: p, points: p }); }
  if (s.opts.rebello) { const p = s.won.map(w => (w.includes(REBELLO) ? 1 : 0)); rows.push({ label: 'Re bello', values: yes(p), points: p }); }
  const points = s.won.map((_, t) => rows.reduce((a, r) => a + r.points[t], 0));
  return { points, rows, raw: points };
}
