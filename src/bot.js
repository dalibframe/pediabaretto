// I bot non sbirciano: immaginano distribuzioni compatibili con quello che si è visto al tavolo,
// giocano fino in fondo ogni mossa in ciascuna e scelgono quella che in media rende di più.
import * as T from './tricks.js';
import * as S from './scopa.js';
import { suit, rank, teamOf, SETTEBELLO } from './cards.js';
import { engine, legal } from './match.js';

export const LEVELS = { 1: { worlds: 0, ms: 0 }, 2: { worlds: 8, ms: 40 }, 3: { worlds: 400, ms: 110 } };

const AZZARDO = 0.12; // quanto pesa l'indole: di più si vedrebbe meglio, ma il bot giocherebbe peggio
const rand = k => (Math.random() * k) | 0;

function clone(s) {
  const c = { ...s, hands: s.hands.map(h => h.slice()), deck: s.deck.slice(), won: s.won.map(w => w.slice()), known: s.known.map(k => k.slice()) };
  if (s.g === 'scopa') { c.table = s.table.slice(); c.scope = s.scope.slice(); }
  else { c.trick = s.trick.slice(); c.voids = s.voids.map(v => v.slice()); }
  return c;
}

export function imagine(s, seat, signs = []) {
  const w = clone(s), pool = [], counts = s.hands.map(h => h.length);
  const partner = s.g === 'briscola' && s.n === 4 && !s.deck.length ? (seat + 2) % 4 : -1;
  const keep = s.hands.map((h, i) => (i === seat || i === partner ? h.slice() : h.filter(c => s.known[i].includes(c))));
  const bottom = s.g === 'briscola' && s.deck.length ? s.deck[0] : -1;
  s.hands.forEach((h, i) => { for (const c of h) if (!keep[i].includes(c)) pool.push(c); });
  for (const c of s.deck) if (c !== bottom) pool.push(c);
  for (let i = pool.length - 1; i > 0; i--) { const j = rand(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  for (const h of signs) { // i segni del compagno: ci si fida
    const k = pool.indexOf(h.card);
    if (k >= 0 && keep[h.seat].length < counts[h.seat]) keep[h.seat].push(pool.splice(k, 1)[0]);
  }
  // Prima chi ha più vincoli (semi finiti), poi gli altri.
  const bound = i => (s.voids ? s.voids[i].reduce((a, b) => a + b, 0) : 0);
  for (const i of counts.map((_, i) => i).sort((a, b) => bound(b) - bound(a))) {
    const h = keep[i];
    for (let k = 0; k < pool.length && h.length < counts[i];) {
      if (s.voids && s.voids[i][suit(pool[k])]) k++;
      else h.push(pool.splice(k, 1)[0]);
    }
    while (h.length < counts[i]) h.push(pool.pop());
    w.hands[i] = h;
  }
  w.deck = bottom >= 0 ? [bottom, ...pool] : pool;
  return w;
}

// Giocata istintiva, veloce: serve nelle simulazioni e al bot più tranquillo.
export function instinct(s) {
  const moves = legal(s);
  if (moves.length === 1) return moves[0];
  let best = moves[0], top = -Infinity;
  if (s.g === 'scopa') {
    for (const m of moves) {
      let v = Math.random();
      if (m.take.length) {
        v += 3 + m.take.length;
        for (const c of [m.card, ...m.take]) v += c === SETTEBELLO ? 12 : (suit(c) === 0 ? 1.5 : 0) + (rank(c) === 7 ? 2.5 : rank(c) === 6 ? 1 : 0);
        if (m.take.length === s.table.length) v += 9;
      } else {
        let sum = rank(m.card);
        for (const c of s.table) sum += rank(c);
        v += (sum > 10 ? 2 : 0) - (rank(m.card) === 7 ? 3 : 0) - (m.card === SETTEBELLO ? 8 : 0) - (suit(m.card) === 0 ? 1 : 0);
      }
      if (v > top) { top = v; best = m; }
    }
    return best;
  }
  const { g, trick, trump } = s;
  const lead = !trick.length, me = s.turn;
  const w = lead ? -1 : T.trickWinner(s), winCard = lead ? -1 : trick.find(t => t.seat === w).card;
  const friend = !lead && teamOf(s.n, w) === teamOf(s.n, me), isLast = trick.length === s.n - 1;
  let pot = 0;
  for (const t of trick) pot += T.value(g, t.card);
  for (const m of moves) {
    const c = m.card, val = T.value(g, c), str = T.strength(g, c), isT = suit(c) === trump;
    let v = Math.random() * (g === 'briscola' ? 2 : 1);
    const beats = !lead && (suit(c) === suit(winCard) ? str > T.strength(g, winCard) : isT);
    if (g === 'briscola') {
      const cost = val + (isT ? 5 + str : 0);
      if (lead) v -= cost;
      else if (friend) v += isT ? -cost : val * (isLast ? 1 : 0.4);
      else if (beats) v += pot + (isT ? -cost * 0.8 : val * (isLast ? 1 : 0.2));
      else v -= cost + val;
    } else if (lead) v += str >= 9 ? 4 : str === 8 ? -3 : 1;
    else if (friend) v += val * (isLast || T.strength(g, winCard) === 10 ? 3 : 0.5) - str * 0.1;
    else if (beats) v += 3 + pot + (isLast ? val - str * 0.1 : str * 0.3 - (val === 3 ? 3 : 0));
    else v -= val * 3 + str * 0.1;
    if (v > top) { top = v; best = m; }
  }
  return best;
}

function finish(s) {
  const E = engine(s.g);
  while (s.phase !== 'over') {
    if (s.phase === 'collect') E.advance(s);
    else E.play(s, instinct(s));
  }
}

function utility(s, team) {
  const p = s.g === 'scopa' ? S.result(s).points : T.rawPoints(s);
  let other = 0;
  p.forEach((x, t) => { if (t !== team && x > other) other = x; });
  const d = p[team] - other;
  return s.g === 'briscola' ? d + 40 * Math.sign(d) : d;
}

// `indole` va da -1 (prudente) a 1 (rischia): a parità o quasi di resa media, sceglie le mosse più sicure o più azzardate.
export function choose(s, level = 2, signs = [], indole = 0) {
  const E = engine(s.g);
  if (E.choose) return E.choose(s, level, indole); // chiamata, dama e scacchi hanno il loro bot
  const moves = legal(s), seat = s.turn;
  if (moves.length === 1) return moves[0];
  // Il compagno ha bussato: si gioca la più alta del seme.
  if (s.g === 'tressette' && s.call?.call === 'busso' && s.call.seat === (seat + 2) % 4 && suit(moves[0].card) === suit(s.trick[0].card)) {
    return moves.reduce((a, b) => (T.strength(s.g, b.card) > T.strength(s.g, a.card) ? b : a));
  }
  const { worlds, ms } = LEVELS[level] ?? LEVELS[2];
  if (!worlds) return Math.random() < 0.25 ? moves[rand(moves.length)] : instinct(s);
  const score = moves.map(() => 0), quadrati = moves.map(() => 0), team = teamOf(s.n, seat), end = performance.now() + ms;
  let k = 0;
  for (; k < worlds && (k < 4 || performance.now() < end); k++) {
    const w = imagine(s, seat, signs);
    moves.forEach((m, i) => {
      const x = clone(w);
      E.play(x, m);
      finish(x);
      const u = utility(x, team);
      score[i] += u; quadrati[i] += u * u;
    });
  }
  const voto = score.map((x, i) => x / k + indole * AZZARDO * Math.sqrt(Math.max(0, quadrati[i] / k - (x / k) ** 2)));
  return moves[voto.indexOf(Math.max(...voto))];
}

// Quando apre, il bot parla al compagno come si fa al tavolo.
export function callFor(s, move) {
  if (s.g !== 'tressette' || s.n !== 4 || s.trick.length) return undefined;
  const same = s.hands[s.turn].filter(c => suit(c) === suit(move.card));
  if (same.length === 1) return 'volo';
  if (T.strength(s.g, move.card) < 8 && same.some(c => rank(c) === 3 || rank(c) === 2)) return 'busso';
  return same.length >= 4 ? 'striscio' : undefined;
}
