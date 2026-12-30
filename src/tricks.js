// Motore dei giochi a prese: briscola e tressette.
// Lo stato è JSON puro, così si salva, si clona per i bot e si rigioca nella moviola.
import { suit, rank, card, teamOf, teamCount } from './cards.js';

//                        -  A  2  3  4  5  6  7  F  C  R
const BRISCOLA_VALUE    = [0, 11, 0, 10, 0, 0, 0, 0, 2, 3, 4];
const BRISCOLA_STRENGTH = [0, 10, 1, 9, 2, 3, 4, 5, 6, 7, 8];
// Il tressette si conta in terzi di punto: asso 3, due/tre/figure 1.
const TRESSETTE_VALUE    = [0, 3, 1, 1, 0, 0, 0, 0, 1, 1, 1];
const TRESSETTE_STRENGTH = [0, 8, 9, 10, 1, 2, 3, 4, 5, 6, 7];

export const value = (g, c) => (g === 'briscola' ? BRISCOLA_VALUE : TRESSETTE_VALUE)[rank(c)];
export const strength = (g, c) => (g === 'briscola' ? BRISCOLA_STRENGTH : TRESSETTE_STRENGTH)[rank(c)];

export function create({ g, n, opts = {}, dealer = 0, deck }) {
  deck = deck.slice();
  if (g === 'briscola' && n === 3) deck = deck.filter(c => c !== card(1, 2)); // 39 carte: via il due di coppe
  const size = g === 'briscola' ? 3 : 10;
  const first = (dealer + 1) % n;
  const s = {
    g, n, opts, dealer, turn: first, phase: 'play',
    hands: Array.from({ length: n }, () => []),
    deck, trick: [], winner: -1, last: null,
    won: Array.from({ length: teamCount(n) }, () => []),
    lastTrickTeam: -1,
    trump: g === 'briscola' ? suit(deck[0]) : -1,
    trumpCard: g === 'briscola' ? deck[0] : -1,
    known: Array.from({ length: n }, () => []),           // carte in mano note a tutti
    voids: Array.from({ length: n }, () => [0, 0, 0, 0]), // semi che si sa finiti
    drawn: [], accuse: [], call: null, trickNo: 0,
  };
  for (let i = 0; i < size; i++) for (let k = 0; k < n; k++) s.hands[(first + k) % n].push(deck.pop());
  if (g === 'tressette' && opts.accuse) {
    for (let k = 0; k < n; k++) s.accuse.push(...findAccuse(s.hands[(first + k) % n], (first + k) % n));
  }
  return s;
}

// Napoletana: asso, due e tre dello stesso seme. Buongioco: tre o quattro assi, due o tre.
export function findAccuse(hand, seat) {
  const has = (su, r) => hand.includes(card(su, r));
  const out = [];
  for (let su = 0; su < 4; su++) {
    if (has(su, 1) && has(su, 2) && has(su, 3)) out.push({ seat, type: 'napoletana', suit: su, points: 3 });
  }
  for (const r of [1, 2, 3]) {
    const k = [0, 1, 2, 3].filter(su => has(su, r)).length;
    if (k >= 3) out.push({ seat, type: 'buongioco', rank: r, points: k });
  }
  return out;
}

export function legal(s) {
  if (s.phase !== 'play') return [];
  const hand = s.hands[s.turn];
  if (s.g === 'tressette' && s.trick.length) {
    const lead = suit(s.trick[0].card);
    const follow = hand.filter(c => suit(c) === lead);
    if (follow.length) return follow.map(card => ({ card }));
  }
  return hand.map(card => ({ card }));
}

export function trickWinner(s) {
  let best = s.trick[0];
  for (const t of s.trick) {
    const a = suit(t.card), b = suit(best.card);
    if (a === b ? strength(s.g, t.card) > strength(s.g, best.card) : a === s.trump) best = t;
  }
  return best.seat;
}

export function play(s, move) {
  const seat = s.turn, hand = s.hands[seat];
  hand.splice(hand.indexOf(move.card), 1);
  const k = s.known[seat].indexOf(move.card);
  if (k >= 0) s.known[seat].splice(k, 1);
  if (!s.trick.length) s.call = move.call && s.g === 'tressette' && s.n === 4 ? { seat, call: move.call } : null;
  else if (s.g === 'tressette' && suit(s.trick[0].card) !== suit(move.card)) s.voids[seat][suit(s.trick[0].card)] = 1;
  s.trick.push({ seat, card: move.card });
  s.drawn = [];
  if (s.trick.length === s.n) {
    s.phase = 'collect';
    s.winner = trickWinner(s);
    s.turn = -1;
  } else s.turn = (seat + 1) % s.n;
}

// Raccoglie la presa e fa pescare.
export function advance(s) {
  const w = s.winner, team = teamOf(s.n, w);
  for (const t of s.trick) s.won[team].push(t.card);
  s.last = { seat: w, cards: s.trick };
  s.trick = [];
  s.trickNo++;
  s.call = null;
  if (s.deck.length) {
    for (let k = 0; k < s.n && s.deck.length; k++) {
      const seat = (w + k) % s.n, c = s.deck.pop();
      s.hands[seat].push(c);
      if (s.g === 'tressette') { // in due la pescata si mostra
        s.known[seat].push(c);
        s.voids[seat][suit(c)] = 0;
        s.drawn.push({ seat, card: c });
      } else if (c === s.trumpCard) s.known[seat].push(c);
    }
  }
  s.winner = -1;
  if (s.hands.every(h => !h.length)) {
    s.lastTrickTeam = team;
    s.phase = 'over';
    s.turn = -1;
  } else {
    s.phase = 'play';
    s.turn = w;
  }
}

export function rawPoints(s) {
  const p = s.won.map(cards => { let t = 0; for (const c of cards) t += value(s.g, c); return t; });
  if (s.g === 'tressette' && s.lastTrickTeam >= 0) p[s.lastTrickTeam] += 3;
  return p;
}

export function result(s) {
  const raw = rawPoints(s);
  if (s.g === 'briscola') {
    const max = Math.max(...raw), winners = raw.filter(p => p === max).length;
    return {
      points: raw.map(p => (p === max && winners === 1 ? 1 : 0)),
      rows: [{ label: 'Punti', values: raw }, { label: 'Carte prese', values: s.won.map(w => w.length) }],
      raw,
    };
  }
  const base = raw.map(t => Math.floor(t / 3));
  const acc = raw.map((_, t) => s.accuse.filter(a => teamOf(s.n, a.seat) === t).reduce((x, a) => x + a.points, 0));
  const rows = [
    { label: 'Punti presi', values: base },
    { label: 'Ultima presa', values: raw.map((_, t) => (t === s.lastTrickTeam ? 'sì' : '–')) },
  ];
  if (s.opts.accuse) rows.push({ label: 'Accuse', values: acc });
  return { points: base.map((b, t) => b + acc[t]), rows, raw };
}
