// Una partita è una serie di smazzate fino al traguardo. Anche questo è JSON puro.
import * as T from './tricks.js';
import * as S from './scopa.js';
import { shuffled, teamOf, teamCount, suit, rank } from './cards.js';

export const GAMES = {
  briscola:  { name: 'Briscola',  players: [2, 3, 4], targets: [1, 2, 3],    target: 2 },
  scopa:     { name: 'Scopa',     players: [2, 3, 4], targets: [11, 16, 21], target: 11 },
  tressette: { name: 'Tressette', players: [2, 4],    targets: [11, 21, 31], target: 21 },
  trittico:  { name: 'Trittico',  players: [2, 4],    targets: [2],          target: 2 },
};
const TRITTICO = ['briscola', 'scopa', 'tressette'];

export const engine = g => (g === 'scopa' ? S : T);

export function newMatch({ game, n, opts, dealer = 0 }) {
  const m = { game, n, opts, scores: Array(teamCount(n)).fill(0), handNo: 0, dealer, hand: null, rounds: [], winner: -1, started: Date.now() };
  startHand(m);
  return m;
}

export function startHand(m, deck) {
  const g = m.game === 'trittico' ? TRITTICO[m.handNo % 3] : m.game;
  if (!deck) do { deck = shuffled(); } while (g === 'scopa' && S.badDeck(deck, m.n));
  if (m.handNo) m.dealer = (m.dealer + 1) % m.n;
  m.handNo++;
  m.hand = engine(g).create({ g, n: m.n, opts: m.opts, dealer: m.dealer, deck });
  m.rounds.push({ g, dealer: m.dealer, deck, moves: [], result: null });
}

export const legal = s => engine(s.g).legal(s);

const same = (a, b) => {
  a ??= []; b = Array.isArray(b) ? b : [];
  return a.length === b.length && a.every(x => b.includes(x));
};

export function playMove(m, move) {
  const ok = legal(m.hand).find(l => l.card === move.card && same(l.take, move.take));
  if (!ok) return false;
  const clean = ok.take ? { card: ok.card, take: ok.take } : { card: ok.card };
  if (['busso', 'striscio', 'volo'].includes(move.call) && m.hand.g === 'tressette' && m.n === 4 && !m.hand.trick.length) clean.call = move.call;
  engine(m.hand.g).play(m.hand, clean);
  m.rounds.at(-1).moves.push(clean);
  settle(m);
  return true;
}

export function advance(m) {
  engine(m.hand.g).advance(m.hand);
  settle(m);
}

function settle(m) {
  if (m.hand.phase !== 'over') return;
  const res = engine(m.hand.g).result(m.hand);
  if (m.game === 'trittico') { // ogni gioco vale una vittoria
    const max = Math.max(...res.points), alone = res.points.filter(p => p === max).length === 1;
    res.gamePoints = res.points;
    res.points = res.points.map(p => (alone && p === max ? 1 : 0));
  }
  res.points.forEach((p, t) => { m.scores[t] += p; });
  res.scores = m.scores.slice();
  m.rounds.at(-1).result = res;
  const top = Math.max(...m.scores), target = m.opts.target ?? GAMES[m.game].target;
  if (top >= target && m.scores.filter(x => x === top).length === 1) m.winner = m.scores.indexOf(top);
}

const sorted = (hand, g) => hand.slice().sort((a, b) => suit(a) - suit(b) ||
  (g === 'scopa' ? rank(a) - rank(b) : T.strength(g, a) - T.strength(g, b)));

// Quello che può vedere chi siede in `seat` (-1: spettatore). Le carte degli altri non escono mai dal server.
export function view(s, seat, reveal = false) {
  const n = s.n, partner = n === 4 && seat >= 0 ? (seat + 2) % 4 : -1;
  // A mazzo finito, nella briscola a coppie, i compagni si guardano le carte.
  const showPartner = partner >= 0 && s.g === 'briscola' && !s.deck.length && s.phase !== 'over';
  const v = {
    g: s.g, n, turn: s.turn, phase: s.phase, dealer: s.dealer, deck: s.deck.length,
    counts: s.hands.map(h => h.length),
    hand: seat >= 0 ? sorted(s.hands[seat], s.g) : [],
    open: s.hands.map((h, i) => (reveal || (showPartner && i === partner) ? sorted(h, s.g) : null)),
    won: s.won.map(w => w.length), last: s.last,
    legal: seat >= 0 && seat === s.turn ? legal(s) : [],
  };
  if (s.g === 'scopa') Object.assign(v, { table: s.table, pending: s.pending, scope: s.scope, lastTaker: s.lastTaker });
  else Object.assign(v, { trick: s.trick, winner: s.winner, trump: s.trump, trumpCard: s.trumpCard, call: s.call, accuse: s.accuse, drawn: s.drawn, trickNo: s.trickNo });
  return v;
}

// Moviola: rigioca la smazzata registrata e restituisce ogni fotogramma a carte scoperte.
export function replay({ g, n, opts, dealer, deck, moves }) {
  const E = engine(g), s = E.create({ g, n, opts, dealer, deck }), frames = [];
  const frame = () => frames.push(structuredClone(view(s, -1, true)));
  frame();
  for (const mv of moves) {
    E.play(s, mv); frame();
    if (s.phase === 'collect') { E.advance(s); frame(); }
  }
  return frames;
}

export { teamOf, teamCount };
