// Briscola chiamata in cinque: l'asta, il seme, poi otto prese con un socio che nessuno conosce.
// Fasi: 'asta' → 'seme' → 'play' e 'collect' a turno → 'over'. Le mosse: { chiama: valore }, { passo: true }, { seme }, { card }.
import { suit, rank, card } from './cards.js';
import { value, strength, trickWinner } from './tricks.js';

export const SCALA = [1, 3, 10, 9, 8, 7, 6, 5, 4, 2]; // dal più forte al più debole: chi rilancia scende
const N = 5;
const val = c => value('briscola', c), str = c => strength('briscola', c);

export function create({ g = 'chiamata', n = N, opts = {}, dealer = 0, deck }) {
  const first = (dealer + 1) % n, hands = Array.from({ length: n }, () => []);
  deck = deck.slice();
  for (let i = 0; i < 8; i++) for (let k = 0; k < n; k++) hands[(first + k) % n].push(deck.pop());
  return {
    g, n, opts, dealer, turn: first, phase: 'asta', hands,
    bids: [],                          // { seat, rank }, 0 per chi passa
    caller: -1, rank: 0, called: -1, trump: -1,
    mate: -1,                          // il socio, solo da quando la carta chiamata è uscita (il chiamante stesso, se è solo)
    trick: [], winner: -1, last: null, trickNo: 0,
    won: hands.map(() => []),
    indizi: hands.map(() => 0),        // quanto ognuno sembra il socio, da come ha giocato: solo cose viste da tutti
  };
}

const passed = (s, seat) => s.bids.some(b => b.seat === seat && !b.rank);
// Se gli altri quattro hanno passato, chi resta (il mazziere) deve chiamare.
const forced = s => s.caller < 0 && s.bids.length === s.n - 1;

export function legal(s) {
  if (s.phase === 'asta') return [...SCALA.slice(SCALA.indexOf(s.rank) + 1).map(chiama => ({ chiama })), ...(forced(s) ? [] : [{ passo: true }])];
  if (s.phase === 'seme') return [0, 1, 2, 3].map(seme => ({ seme }));
  return s.phase === 'play' ? s.hands[s.turn].map(card => ({ card })) : [];
}

export function clean(s, move) {
  const k = { asta: move?.passo === true ? 'passo' : 'chiama', seme: 'seme', play: 'card' }[s.phase];
  return legal(s).find(l => k in l && l[k] === move?.[k]) ?? null;
}

export function play(s, move) {
  const seat = s.turn;
  if (s.phase === 'asta') return bid(s, seat, move.chiama ?? 0);
  if (s.phase === 'seme') {
    s.trump = move.seme;
    s.called = card(move.seme, s.rank);
    s.phase = 'play';
    s.turn = (s.dealer + 1) % s.n;
    return;
  }
  hint(s, seat, move.card);
  s.hands[seat].splice(s.hands[seat].indexOf(move.card), 1);
  s.trick.push({ seat, card: move.card });
  if (move.card === s.called) s.mate = seat;
  if (s.trick.length === s.n) {
    s.phase = 'collect';
    s.winner = best(s);
    s.turn = -1;
  } else s.turn = (seat + 1) % s.n;
}

function bid(s, seat, r) {
  s.bids.push({ seat, rank: r });
  if (r) { s.caller = seat; s.rank = r; }
  const left = s.hands.map((_, i) => i).filter(i => !passed(s, i));
  if (s.caller >= 0 && (left.length === 1 || s.rank === 2)) { s.phase = 'seme'; s.turn = s.caller; return; }
  do s.turn = (s.turn + 1) % s.n; while (!left.includes(s.turn));
}

const best = x => trickWinner({ g: 'briscola', trick: x.trick, trump: x.trump });

// Chi carica le prese del chiamante è sospetto, chi gliele porta via o carica gli altri lo è meno.
function hint(s, seat, c) {
  if (s.mate >= 0 || seat === s.caller || !s.trick.length) return;
  const w = best(s), top = s.trick.find(t => t.seat === w).card, v = val(c);
  const beats = suit(c) === suit(top) ? str(c) > str(top) : suit(c) === s.trump;
  if (w === s.caller) s.indizi[seat] += beats ? -1 : v >= 10 ? 1.5 : v ? 0.4 : -0.2;
  else if (!beats && v >= 10) s.indizi[seat] -= 0.8;
}

export function advance(s) {
  for (const t of s.trick) s.won[s.winner].push(t.card);
  s.last = { seat: s.winner, cards: s.trick };
  s.trick = [];
  s.trickNo++;
  s.turn = s.winner;
  s.winner = -1;
  s.phase = 'play';
  if (!s.hands[0].length) { s.phase = 'over'; s.turn = -1; }
}

export function result(s) {
  const raw = s.won.map(w => w.reduce((t, c) => t + val(c), 0)), { caller, mate, called } = s, solo = mate === caller;
  const presi = raw[caller] + (solo ? 0 : raw[mate]), vinta = presi >= 61, k = vinta ? 1 : -1;
  return {
    points: raw.map((_, i) => k * (i === caller ? (solo ? 4 : 2) : i === mate ? 1 : -1)),
    rows: [{ label: 'Punti di carte', values: raw }],
    raw, chiamata: { caller, mate, called, presi, vinta },
  };
}

const sorted = (hand, trump) => hand.slice().sort((a, b) => (suit(a) === trump) - (suit(b) === trump) || suit(a) - suit(b) || str(a) - str(b));

// Il socio non compare in nessun campo finché la carta chiamata non è stata giocata: chi ce l'ha lo vede dalla propria mano.
export function view(s, seat, reveal = false) {
  return {
    g: s.g, n: s.n, turn: s.turn, phase: s.phase, dealer: s.dealer, deck: 0, drawn: [],
    counts: s.hands.map(h => h.length),
    hand: seat >= 0 ? sorted(s.hands[seat], s.trump) : [],
    open: s.hands.map(h => (reveal ? sorted(h, s.trump) : null)),
    won: s.won.map(w => w.length), last: s.last, trick: s.trick, winner: s.winner, trickNo: s.trickNo,
    bids: s.bids, caller: s.caller, rank: s.rank, called: s.called, trump: s.trump, mate: s.mate,
    legal: seat >= 0 && seat === s.turn ? legal(s) : [],
  };
}

// ---------- il bot ----------
// Delle mani degli altri usa solo quante carte hanno: immagina mani compatibili con quello che ha visto e le gioca fino in fondo.
const LEVELS = { 1: { worlds: 0, bids: 0, ms: 0, soglia: 3 }, 2: { worlds: 24, bids: 24, ms: 28, soglia: 0.6 }, 3: { worlds: 500, bids: 200, ms: 95, soglia: 0.35 } };
// `soglia`: quanto deve promettere la mano perché il bot rilanci.
const rand = k => (Math.random() * k) | 0;

// Una distribuzione possibile vista da `seat`: { hands, socio }, dove socio è chi ha (o ha giocato) la carta chiamata.
export function imagine(s, seat, called = s.called, caller = s.caller) {
  const mine = s.hands[seat], seen = new Set([...mine, ...s.won.flat(), ...s.trick.map(t => t.card)]);
  const pool = [], need = s.hands.map((h, i) => (i === seat ? 0 : h.length)), hands = s.hands.map((_, i) => (i === seat ? mine.slice() : []));
  for (let c = 0; c < 40; c++) if (!seen.has(c)) pool.push(c);
  for (let i = pool.length - 1; i > 0; i--) { const j = rand(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  let socio = mine.includes(called) ? seat : s.mate;
  if (called >= 0 && socio < 0) { // il socio è un'ipotesi: chi chiama raramente ce l'ha in mano, gli altri secondo gli indizi
    const w = need.map((k, i) => (!k ? 0 : i === caller ? 0.08 : Math.exp(s.indizi[i])));
    let x = Math.random() * w.reduce((a, b) => a + b, 0);
    socio = w.findLastIndex(k => k > 0);
    for (let i = 0; i < s.n; i++) { if (w[i] && x < w[i]) { socio = i; break; } x -= w[i]; }
    hands[socio].push(called);
    pool.splice(pool.indexOf(called), 1);
  }
  need.forEach((k, i) => { while (hands[i].length < k) hands[i].push(pool.pop()); });
  return { hands, socio };
}

// Quanto `me` si fida di `other`, da -1 a 1, con quello che sa lui (x.socio conta solo per il socio stesso).
function trust(x, me, other) {
  const { caller, mate } = x, socio = me === x.socio;
  if (mate >= 0) return (me === caller || me === mate) === (other === caller || other === mate) ? 1 : -1;
  if (me === caller) return socio ? -1 : -0.4;
  if (other === caller) return socio ? 1 : -1;
  return socio ? -1 : 0.4;
}

// Giocata istintiva: serve nelle simulazioni e al bot tranquillo.
const TIENE = [1, 0.6, 0.45, 0.33, 0.2]; // quanto regge una carta non di briscola se devono ancora giocare in 0, 1, 2…
function instinct(x, me) {
  const hand = x.hands[me], { trick, trump } = x, after = N - 1 - trick.length;
  if (hand.length === 1) return hand[0];
  let pot = 0, top = -1, f = 0;
  if (trick.length) {
    const w = best(x);
    for (const t of trick) { pot += val(t.card); if (t.seat === w) top = t.card; }
    f = trust(x, me, w) * (after ? 0.7 : 1);
  }
  let out = hand[0], max = -Infinity;
  for (const c of hand) {
    const v = val(c), k = str(c), isT = suit(c) === trump, beats = top < 0 || (suit(c) === suit(top) ? k > str(top) : isT);
    let p = Math.random() * 1.5;
    if (beats) p += (pot + v) * (2 * (isT ? 1 - (1 - k / 10) * 0.16 * after : TIENE[after]) - 1);
    else p += (pot + v) * f;
    p -= isT ? 2.5 + k * 0.7 : v * 0.2;
    if (p > max) { max = p; out = c; }
  }
  return out;
}

// Gioca fino in fondo; `first` è la prima carta, se già scelta. Restituisce i punti di carte di chiamante e socio.
function finish(x, first = -1) {
  while (true) {
    const seat = x.turn, h = x.hands[seat], c = first >= 0 ? first : instinct(x, seat);
    first = -1;
    h.splice(h.indexOf(c), 1);
    x.trick.push({ seat, card: c });
    if (c === x.called) x.mate = seat;
    if (x.trick.length < N) { x.turn = (seat + 1) % N; continue; }
    const w = best(x);
    if (w === x.caller || w === x.socio) for (const t of x.trick) x.presi += val(t.card);
    if (!h.length) return x.presi;
    x.trick = [];
    x.turn = w;
  }
}
const world = (s, w, over = {}) => ({ hands: w.hands.map(h => h.slice()), socio: w.socio, trick: s.trick.slice(), turn: s.turn, trump: s.trump, called: s.called, caller: s.caller, mate: s.mate, presi: 0, ...over });

// Quanto rende, in punti di partita, chiamare quelle carte con questa mano.
function worth(s, seat, cards, { bids, ms }) {
  const sum = cards.map(() => 0), end = performance.now() + ms;
  let k = 0;
  for (; k < bids && (k < 8 || performance.now() < end); k++) {
    const w = imagine(s, seat, -1, seat);
    cards.forEach((called, i) => {
      const socio = w.hands.findIndex(h => h.includes(called));
      const presi = finish(world(s, { hands: w.hands, socio }, { turn: (s.dealer + 1) % s.n, trump: suit(called), called, caller: seat }));
      sum[i] += (presi >= 61 ? 1 : -1) * (socio === seat ? 4 : 2) + (presi - 60) / 200;
    });
  }
  return sum.map(x => x / k);
}
// A occhio, senza simulare: briscole lunghe e alte, qualche carico, e la carta chiamata in mano a un altro.
function glance(hand, called) {
  let v = hand.includes(called) ? -6 : 0;
  for (const c of hand) v += suit(c) === suit(called) ? 2 + str(c) * 0.35 : val(c) >= 10 ? 0.8 : 0;
  return v - 10.5;
}

export function choose(s, level = 2, indole = 0) { // chi ama il rischio chiama con meno, il prudente aspetta la mano buona
  const L = LEVELS[level] ?? LEVELS[2], seat = s.turn, hand = s.hands[seat], moves = legal(s);
  if (moves.length === 1) return moves[0];
  const rate = cards => (L.bids ? worth(s, seat, cards, L) : cards.map(c => glance(hand, c) + Math.random()));
  if (s.phase === 'seme') {
    const v = rate([0, 1, 2, 3].map(su => card(su, s.rank)));
    return { seme: v.indexOf(Math.max(...v)) };
  }
  if (s.phase === 'asta') {
    // Si guardano i due prossimi valori, ciascuno nei semi dove la mano è più forte.
    const next = moves.filter(m => m.chiama).slice(0, 2).map(m => m.chiama);
    const cards = next.flatMap(r => [0, 1, 2, 3].map(su => card(su, r)).sort((a, b) => glance(hand, b) - glance(hand, a)).slice(0, 2));
    const v = cards.length ? rate(cards) : [], top = Math.max(...v);
    return top > L.soglia - indole * 0.4 || forced(s) ? { chiama: rank(cards[v.indexOf(top)]) } : { passo: true };
  }
  const own = { ...s, socio: hand.includes(s.called) ? seat : s.mate };
  if (!L.worlds) return Math.random() < 0.2 ? moves[rand(moves.length)] : { card: instinct(own, seat) };
  const score = moves.map(() => 0), end = performance.now() + L.ms;
  const base = team => s.won.reduce((t, w, i) => t + (team(i) ? w.reduce((a, c) => a + val(c), 0) : 0), 0);
  for (let k = 0; k < L.worlds && (k < 6 || performance.now() < end); k++) {
    const w = imagine(s, seat), before = base(i => i === s.caller || i === w.socio), side = seat === s.caller || seat === w.socio ? 1 : -1;
    moves.forEach((m, i) => {
      const presi = before + finish(world(s, w), m.card);
      score[i] += side * (2 * presi - 120 + (presi >= 61 ? 40 : -40));
    });
  }
  return moves[score.indexOf(Math.max(...score))];
}
