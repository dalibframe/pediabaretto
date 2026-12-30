// Dama italiana, secondo il Regolamento Tecnico della Federazione Italiana Dama (gennaio 2025, capitolo 1.1).
// Lo stato è JSON puro; le caselle sono 0..63, riga*8+colonna, riga 0 in alto vista dal Bianco. `P` pedina, `D` dama, minuscole per il Nero.
const N = 8, QUARANTA = 80; // quaranta mosse a testa, in semimosse
const CASELLE = Array.from({ length: 64 }, (_, q) => q).filter(q => ((q >> 3) + q) % 2 === 0);
// Le quattro diagonali di ogni casella: prima le due in avanti per il Bianco, poi le due per il Nero. -1: fuori.
const passo = k => Int8Array.from({ length: 256 }, (_, i) => {
  const r = (i >> 5) + (i & 2 ? k : -k), c = ((i >> 2) & 7) + (i & 1 ? k : -k);
  return r >= 0 && r < N && c >= 0 && c < N ? r * 8 + c : -1;
});
const VICINA = passo(1), OLTRE = passo(2);

// Dentro i conti la damiera è un Int8Array: 1 pedina, 2 dama, negativi per il Nero. Il lato è 1 o -1.
const NUMERO = { '': 0, P: 1, D: 2, p: -1, d: -2 };
const numeri = board => Int8Array.from(board, x => NUMERO[x]);
const bianco = s => (s.dealer + 1) % 2;
const lato = s => (s.turn === bianco(s) ? 1 : -1);

// Tutte le mosse possibili. Le precedenze di presa stanno in un numero solo: quanti pezzi, se prende la dama,
// quante dame prende, e la sequenza (un bit a pezzo, 1 se dama) che a parità premia chi incontra prima una dama.
let migliore, prese;
const strada = [], presi = [];
function salta(b, da, q, p, dame, sequenza) {
  const dama = p === 2 || p === -2;
  let finita = true;
  for (let d = dama || p > 0 ? 0 : 2, fine = dama || p < 0 ? 4 : 2; d < fine; d++) {
    const a = OLTRE[q * 4 + d];
    if (a < 0 || b[a]) continue;
    const x = VICINA[q * 4 + d], v = b[x];
    if (v * p >= 0 || (!dama && (v === 2 || v === -2))) continue;
    const vd = v === 2 || v === -2 ? 1 : 0;
    finita = false;
    b[x] = 0; // un pezzo non si salta due volte; e sulla sua casella non si può atterrare, per parità
    strada.push(a); presi.push(x);
    salta(b, da, a, p, dame + vd, sequenza * 2 + vd);
    strada.pop(); presi.pop();
    b[x] = v;
  }
  if (!finita || !presi.length) return;
  const valore = (presi.length << 18) | ((dama ? 1 : 0) << 17) | (dame << 13) | sequenza;
  if (valore < migliore) return;
  if (valore > migliore) { migliore = valore; prese = []; }
  prese.push({ from: da, to: q, path: strada.slice(), take: presi.slice() });
}
function genera(b, l) {
  migliore = 0; prese = [];
  for (const q of CASELLE) {
    const p = b[q];
    if (p * l <= 0) continue;
    b[q] = 0;
    salta(b, q, q, p, 0, 0);
    b[q] = p;
  }
  if (prese.length) return prese;
  const mosse = [];
  for (const q of CASELLE) {
    const p = b[q];
    if (p * l <= 0) continue;
    for (let d = p * l === 2 || l > 0 ? 0 : 2, fine = p * l === 2 || l < 0 ? 4 : 2; d < fine; d++) {
      const a = VICINA[q * 4 + d];
      if (a >= 0 && !b[a]) mosse.push({ from: q, to: a });
    }
  }
  return mosse;
}

export function create({ g = 'dama', opts = {}, dealer = 0 }) {
  const board = Array(64).fill('');
  for (const q of CASELLE) if (q < 24) board[q] = 'p'; else if (q >= 40) board[q] = 'P';
  return {
    g, n: 2, opts, dealer, turn: (dealer + 1) % 2, phase: 'play', board, moveNo: 0, last: null, taken: [[], []],
    quiete: [], // le mosse di dama dall'ultima presa o mossa di pedina (from*64+to): bastano per ripetizioni e conteggio
    esito: null,
  };
}

export const legal = s => (s.phase === 'over' ? [] : genera(numeri(s.board), lato(s)));

const uguali = (a, b) => Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]);

// `path` e `take` possono mancare, ma solo se la mossa resta una sola.
export function clean(s, m) {
  if (!m || typeof m !== 'object') return null;
  const ok = legal(s).filter(l => l.from === m.from && l.to === m.to &&
    (m.path == null || uguali(l.path ?? [l.to], m.path)) && (m.take == null || uguali(l.take ?? [], m.take)));
  return ok.length === 1 ? ok[0] : null;
}

export function play(s, { from, to, path, take }) {
  const chi = s.turn, p = s.board[from], riga = to >> 3;
  s.board[from] = '';
  for (const x of take ?? []) { s.taken[chi].push(s.board[x]); s.board[x] = ''; }
  s.board[to] = p === 'P' && riga === 0 ? 'D' : p === 'p' && riga === 7 ? 'd' : p;
  s.last = take ? { from, to, path, take } : { from, to };
  s.moveNo++;
  if (take || p === 'P' || p === 'p') s.quiete = []; else s.quiete.push(from * 64 + to);
  s.turn = 1 - chi;
  const b = numeri(s.board), l = lato(s);
  if (!b.some(x => x * l > 0)) close(s, chi, 'Pezzi finiti');
  else if (!genera(b, l).length) close(s, chi, 'Nessuna mossa possibile');
  else if (ripetuta(s) >= 3) close(s, -1, 'Posizione ripetuta tre volte');
  else if (s.quiete.length >= QUARANTA) close(s, -1, 'Quaranta mosse senza prese');
}

// Torna indietro di mossa in mossa e conta quante volte c'è stata questa posizione, con lo stesso turno.
function ripetuta(s) {
  const b = s.board.slice();
  let volte = 1;
  for (let i = s.quiete.length - 1, k = 1; i >= 0; i--, k++) {
    const from = s.quiete[i] >> 6, to = s.quiete[i] & 63;
    b[from] = b[to]; b[to] = '';
    if (k % 2 === 0 && uguali(b, s.board)) volte++;
  }
  return volte;
}

export function close(s, winner, motivo) {
  s.phase = 'over';
  s.turn = -1;
  s.esito = { winner, motivo };
}

export function view(s, seat) {
  return {
    g: s.g, n: 2, turn: s.turn, phase: s.phase, dealer: s.dealer, first: bianco(s), board: s.board,
    legal: seat >= 0 && seat === s.turn ? legal(s) : [], last: s.last, check: -1, taken: s.taken, moveNo: s.moveNo,
  };
}

export function result(s) {
  const { winner, motivo } = s.esito, points = winner < 0 ? [0.5, 0.5] : [winner === 0 ? 1 : 0, winner === 1 ? 1 : 0];
  return { points, raw: points.slice(), rows: [], motivo };
}

// ---- Il bot: alfa-beta con approfondimento iterativo; dove c'è una presa si guarda sempre oltre.
const LIVELLI = { 1: { ms: 20, nodi: 2000, fondo: 1 }, 2: { ms: 35, nodi: 12000, fondo: 6 }, 3: { ms: 100, nodi: 70000, fondo: 40 } };
const VITTORIA = 10000, PIANI = 96;

// Impronte delle posizioni (Zobrist), con un generatore a seme fisso.
let seme = 20250101;
const a32 = () => { seme = (seme + 0x6d2b79f5) | 0; let t = Math.imul(seme ^ (seme >>> 15), 1 | seme); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return t ^ (t >>> 14); };
const Z1 = Int32Array.from({ length: 321 }, a32), Z2 = Int32Array.from({ length: 321 }, a32); // casella*5 + pezzo+2; l'ultima è il turno
const impronta = (h1, h2) => (h1 >>> 0) * 0x200000 + (h2 >>> 11);

const RAM = 1 << 15; // la memoria delle posizioni già viste
const mKey = new Float64Array(RAM), mVal = new Int16Array(RAM), mMove = new Int16Array(RAM), mDepth = new Int8Array(RAM), mTipo = new Int8Array(RAM);
const tavole = Array.from({ length: PIANI + 1 }, () => new Int8Array(64)), storia = new Float64Array(QUARANTA + PIANI + 2), utile = new Int32Array(4096);
let nodi, tetto, scade, ferma;

const centro = q => { const r = q >> 3, c = q & 7; return Math.min(r, 7 - r) + Math.min(c, 7 - c); }; // 0 negli angoli, 6 in mezzo
const CENTRO = Int8Array.from({ length: 64 }, (_, q) => centro(q));

// Quanto sta meglio il Bianco, in centesimi di pedina.
function valuta(b) {
  let v = 0, pb = 0, pn = 0, db = 0, dn = 0, casaB = 0, casaN = 0, kb = -1, kn = -1;
  for (const q of CASELLE) {
    const p = b[q], r = q >> 3;
    if (p === 1) { pb++; v += (7 - r) * 3 + CENTRO[q] * 2; if (r === 7) casaB++; }
    else if (p === -1) { pn++; v -= r * 3 + CENTRO[q] * 2; if (r === 0) casaN++; }
    else if (p === 2) { db++; v += CENTRO[q] * 4; kb = q; }
    else if (p === -2) { dn++; v -= CENTRO[q] * 4; kn = q; }
  }
  if (pn) v += casaB * 9; // l'ultima riga ferma le pedine che vogliono andare a dama
  if (pb) v -= casaN * 9;
  const mat = (pb - pn) * 100 + (db - dn) * 270, tot = pb + pn + 2 * (db + dn);
  v += mat + (mat * 6 / tot | 0); // chi è avanti vuole cambiare i pezzi
  if (kb >= 0 && kn >= 0 && mat) { // e andare a stanare la dama avversaria
    const d = Math.max(Math.abs((kb >> 3) - (kn >> 3)), Math.abs((kb & 7) - (kn & 7)));
    v -= Math.sign(mat) * d * 4;
  }
  return v;
}

// `quiete`: semimosse di dama di fila; `base`: dove sta in `storia` la posizione della radice.
function cerca(piano, l, fondo, alfa, beta, h1, h2, quiete, base) {
  if (++nodi >= tetto || (!(nodi & 255) && performance.now() > scade)) { ferma = true; return 0; }
  const b = tavole[piano], key = impronta(h1, h2), qui = base + piano;
  storia[qui] = key;
  for (let i = 2; i <= quiete && i <= qui; i += 2) if (storia[qui - i] === key) return 0;
  const mosse = genera(b, l);
  if (!mosse.length) return piano - VITTORIA;
  if (quiete >= QUARANTA) return 0;
  if ((fondo <= 0 && !mosse[0].take) || piano >= PIANI) return valuta(b) * l;
  const k = h2 & (RAM - 1), nota = mKey[k] === key;
  if (nota && mDepth[k] >= fondo) {
    const v = mVal[k], tipo = mTipo[k];
    if (tipo === 0 || (tipo > 0 ? v >= beta : v <= alfa)) return v;
  }
  if (mosse.length > 1) ordina(mosse, nota ? mMove[k] : -1);
  let top = -Infinity, scelta = 0;
  const alfa0 = alfa;
  for (const m of mosse) {
    const v = -prova(piano, l, m, fondo - 1, -beta, -alfa, h1, h2, quiete, base);
    if (ferma) return 0;
    if (v > top) { top = v; scelta = m.from * 64 + m.to; }
    if (v > alfa) alfa = v;
    if (alfa >= beta) { if (!m.take) utile[scelta] += fondo * fondo + 1; break; }
  }
  if (Math.abs(top) < VITTORIA - 200) { // le vittorie dipendono da quanto sono lontane: non si ricordano
    mKey[k] = key; mVal[k] = top; mMove[k] = scelta; mDepth[k] = Math.max(fondo, 0); mTipo[k] = top >= beta ? 1 : top <= alfa0 ? -1 : 0;
  }
  return top;
}

const ordina = (mosse, prima) => mosse.sort((x, y) => {
  const a = x.from * 64 + x.to, b = y.from * 64 + y.to;
  return (b === prima) - (a === prima) || utile[b] - utile[a];
});

// Gioca `m` sulla tavola del piano dopo e continua la ricerca da lì.
function prova(piano, l, m, fondo, alfa, beta, h1, h2, quiete, base) {
  const b = tavole[piano], c = tavole[piano + 1], p = b[m.from], q = m.to, r = q >> 3;
  c.set(b);
  const cambia = (x, v) => { h1 ^= Z1[x * 5 + v + 2]; h2 ^= Z2[x * 5 + v + 2]; };
  cambia(m.from, p); c[m.from] = 0;
  if (m.take) for (const x of m.take) { cambia(x, c[x]); c[x] = 0; }
  const np = (p === 1 && r === 0) || (p === -1 && r === 7) ? p * 2 : p;
  c[q] = np; cambia(q, np);
  return cerca(piano + 1, -l, fondo, alfa, beta, h1 ^ Z1[320], h2 ^ Z2[320], m.take || p * l === 1 ? 0 : quiete + 1, base);
}

// Pensa alla posizione: { mossa, valore per chi muove, fondo raggiunto, nodi }.
export function pensa(s, { ms, nodi: max, fondo }, indole = 0) {
  const l = lato(s), b = tavole[0];
  b.set(numeri(s.board));
  nodi = 0; tetto = max; scade = performance.now() + ms; ferma = false;
  mKey.fill(-1); utile.fill(0);
  // Le posizioni già passate, per riconoscere le ripetizioni: si torna indietro come in `ripetuta`.
  const base = s.quiete.length, prima = b.slice(), impronte = (t, turno) => {
    let h1 = 0, h2 = 0;
    for (const q of CASELLE) if (t[q]) { h1 ^= Z1[q * 5 + t[q] + 2]; h2 ^= Z2[q * 5 + t[q] + 2]; }
    return turno > 0 ? [h1, h2] : [h1 ^ Z1[320], h2 ^ Z2[320]];
  };
  const [h1, h2] = impronte(b, l);
  storia[base] = impronta(h1, h2);
  for (let i = base - 1, turno = -l; i >= 0; i--, turno = -turno) {
    const from = s.quiete[i] >> 6, to = s.quiete[i] & 63;
    prima[from] = prima[to]; prima[to] = 0;
    storia[i] = impronta(...impronte(prima, turno));
  }
  const mosse = genera(b, l);
  for (let i = mosse.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [mosse[i], mosse[j]] = [mosse[j], mosse[i]]; } // a pari merito varia…
  // …ma chi rischia prova prima ad avanzare le pedine, il prudente a tenerle indietro.
  const avanza = m => (Math.abs(b[m.from]) === 1 ? l * ((m.from >> 3) - (m.to >> 3)) : 0);
  if (indole) mosse.sort((x, y) => indole * (avanza(y) - avanza(x)));
  let migliore = mosse[0], valore = 0, visto = 0;
  for (let f = 1; f <= fondo && !ferma; f++) {
    let alfa = -Infinity, top = null;
    for (const m of mosse) {
      const v = -prova(0, l, m, f - 1, -Infinity, -alfa, h1, h2, base, base);
      if (ferma) break;
      if (v > alfa) { alfa = v; top = m; }
    }
    if (!top) break;
    migliore = top; valore = alfa; if (!ferma) visto = f; // anche a metà giro: la prima provata era la migliore di prima
    mosse.splice(mosse.indexOf(top), 1); mosse.unshift(top);
    if (Math.abs(alfa) > VITTORIA - 200) break;
  }
  return { mossa: migliore, valore, fondo: visto, nodi };
}

export function choose(s, livello = 2, indole = 0) {
  const mosse = legal(s);
  if (mosse.length === 1) return mosse[0];
  // Il più tranquillo guarda solo la risposta immediata, e ogni tanto si distrae.
  if (livello === 1 && Math.random() < 0.25) return mosse[(Math.random() * mosse.length) | 0];
  return pensa(s, LIVELLI[livello] ?? LIVELLI[2], indole).mossa;
}

// La patta si accetta se non si sta meglio, e mai nelle prime dieci mosse a testa.
export function accetta(s, seat) {
  if (s.phase === 'over' || s.moveNo < 20) return false;
  const { valore } = pensa(s, LIVELLI[2]);
  return (seat === s.turn ? valore : -valore) <= 25;
}
