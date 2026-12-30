// Scacchi: regole complete e bot. Lo stato `s` è JSON puro (la posizione è una stringa di 64 lettere, '.' se vuota);
// per muovere e per pensare si carica in una scacchiera veloce di interi, una sola, condivisa da tutto il file.
// Caselle 0..63, riga*8+colonna, riga 0 in alto vista dal Bianco (a8=0, h1=63).

const INIZIO = 'rnbqkbnrpppppppp' + '.'.repeat(32) + 'PPPPPPPPRNBQKBNR';
const LETTERE = '.PNBRQK..pnbrqk'; // un pezzo è tipo + 8 se è nero
const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
const TORRI = { 62: [63, 61], 58: [56, 59], 6: [7, 5], 2: [0, 3] }; // arrivo del re → da dove a dove va la torre

// ---------- scacchiera veloce ----------
const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-';
const DIR = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]; // prima le torri, poi gli alfieri
const passi = (salti, volte) => Array.from({ length: 64 }, (_, q) => salti.map(([r, c]) => {
  const via = [];
  for (let k = 1, y = (q >> 3) + r, x = (q & 7) + c; k <= volte && y >= 0 && y < 8 && x >= 0 && x < 8; k++, y += r, x += c) via.push(y * 8 + x);
  return via;
}));
const RAGGI = passi(DIR, 7), RE = passi(DIR, 1).map(v => v.flat());
const CAVALLO = passi([[1, 2], [1, -2], [-1, 2], [-1, -2], [2, 1], [2, -1], [-2, 1], [-2, -1]], 1).map(v => v.flat());
const PEDONE = [passi([[-1, -1], [-1, 1]], 1), passi([[1, -1], [1, 1]], 1)].map(l => l.map(v => v.flat())); // dove mangia, per colore
const DIRITTI = new Uint8Array(64).fill(15); // quali arrocchi restano quando si tocca una casella: 1 K, 2 Q, 4 k, 8 q
DIRITTI[60] = 12; DIRITTI[63] = 14; DIRITTI[56] = 13; DIRITTI[4] = 3; DIRITTI[7] = 11; DIRITTI[0] = 7;

let seme = 0x2545f491;
const caso32 = () => { seme ^= seme << 13; seme ^= seme >>> 17; seme ^= seme << 5; return seme | 0; };
const chiavi = n => Int32Array.from({ length: n }, caso32);
const ZB = chiavi(960), ZA = chiavi(960), ZBarr = chiavi(16), ZAarr = chiavi(16), ZBep = chiavi(64), ZAep = chiavi(64), ZBt = caso32(), ZAt = caso32();

// Valori e tabelle di posizione (PeSTO): apertura e finale, viste dal Bianco.
const VAL_A = [0, 82, 337, 365, 477, 1025, 0], VAL_F = [0, 94, 281, 297, 512, 936, 0], FASE = [0, 0, 1, 1, 2, 4, 0];
const TAB_A = [null, [
  0, 0, 0, 0, 0, 0, 0, 0, 98, 134, 61, 95, 68, 126, 34, -11, -6, 7, 26, 31, 65, 56, 25, -20, -14, 13, 6, 21, 23, 12, 17, -23,
  -27, -2, -5, 12, 17, 6, 10, -25, -26, -4, -4, -10, 3, 3, 33, -12, -35, -1, -20, -23, -15, 24, 38, -22, 0, 0, 0, 0, 0, 0, 0, 0,
], [
  -167, -89, -34, -49, 61, -97, -15, -107, -73, -41, 72, 36, 23, 62, 7, -17, -47, 60, 37, 65, 84, 129, 73, 44, -9, 17, 19, 53, 37, 69, 18, 22,
  -13, 4, 16, 13, 28, 19, 21, -8, -23, -9, 12, 10, 19, 17, 25, -16, -29, -53, -12, -3, -1, 18, -14, -19, -105, -21, -58, -33, -17, -28, -19, -23,
], [
  -29, 4, -82, -37, -25, -42, 7, -8, -26, 16, -18, -13, 30, 59, 18, -47, -16, 37, 43, 40, 35, 50, 37, -2, -4, 5, 19, 50, 37, 37, 7, -2,
  -6, 13, 13, 26, 34, 12, 10, 4, 0, 15, 15, 15, 14, 27, 18, 10, 4, 15, 16, 0, 7, 21, 33, 1, -33, -3, -14, -21, -13, -12, -39, -21,
], [
  32, 42, 32, 51, 63, 9, 31, 43, 27, 32, 58, 62, 80, 67, 26, 44, -5, 19, 26, 36, 17, 45, 61, 16, -24, -11, 7, 26, 24, 35, -8, -20,
  -36, -26, -12, -1, 9, -7, 6, -23, -45, -25, -16, -17, 3, 0, -5, -33, -44, -16, -20, -9, -1, 11, -6, -71, -19, -13, 1, 17, 16, 7, -37, -26,
], [
  -28, 0, 29, 12, 59, 44, 43, 45, -24, -39, -5, 1, -16, 57, 28, 54, -13, -17, 7, 8, 29, 56, 47, 57, -27, -27, -16, -16, -1, 17, -2, 1,
  -9, -26, -9, -10, -2, -4, 3, -3, -14, 2, -11, -2, -5, 2, 14, 5, -35, -8, 11, 2, 8, 15, -3, 1, -1, -18, -9, 10, -15, -25, -31, -50,
], [
  -65, 23, 16, -15, -56, -34, 2, 13, 29, -1, -20, -7, -8, -4, -38, -29, -9, 24, 2, -16, -20, 6, 22, -22, -17, -20, -12, -27, -30, -25, -14, -36,
  -49, -1, -27, -39, -46, -44, -33, -51, -14, -14, -22, -46, -44, -30, -15, -27, 1, 7, -8, -64, -43, -16, 9, 8, -15, 36, 12, -54, 8, -28, 24, 14,
]];
const TAB_F = [null, [
  0, 0, 0, 0, 0, 0, 0, 0, 178, 173, 158, 134, 147, 132, 165, 187, 94, 100, 85, 67, 56, 53, 82, 84, 32, 24, 13, 5, -2, 4, 17, 17,
  13, 9, -3, -7, -7, -8, 3, -1, 4, 7, -6, 1, 0, -5, -1, -8, 13, 8, 8, 10, 13, 0, 2, -7, 0, 0, 0, 0, 0, 0, 0, 0,
], [
  -58, -38, -13, -28, -31, -27, -63, -99, -25, -8, -25, -2, -9, -25, -24, -52, -24, -20, 10, 9, -1, -9, -19, -41, -17, 3, 22, 22, 22, 11, 8, -18,
  -18, -6, 16, 25, 16, 17, 4, -18, -23, -3, -1, 15, 10, -3, -20, -22, -42, -20, -10, -5, -2, -20, -23, -44, -29, -51, -23, -15, -22, -18, -50, -64,
], [
  -14, -21, -11, -8, -7, -9, -17, -24, -8, -4, 7, -12, -3, -13, -4, -14, 2, -8, 0, -1, -2, 6, 0, 4, -3, 9, 12, 9, 14, 10, 3, 2,
  -6, 3, 13, 19, 7, 10, -3, -9, -12, -3, 8, 10, 13, 3, -7, -15, -14, -18, -7, -1, 4, -9, -15, -27, -23, -9, -23, -5, -9, -16, -5, -17,
], [
  13, 10, 18, 15, 12, 12, 8, 5, 11, 13, 13, 11, -3, 3, 8, 3, 7, 7, 7, 5, 4, -3, -5, -3, 4, 3, 13, 1, 2, 1, -1, 2,
  3, 5, 8, 4, -5, -6, -8, -11, -4, 0, -5, -1, -7, -12, -8, -16, -6, -6, 0, 2, -9, -9, -11, -3, -9, 2, 3, -1, -5, -13, 4, -20,
], [
  -9, 22, 22, 27, 27, 19, 10, 20, -17, 20, 32, 41, 58, 25, 30, 0, -20, 6, 9, 49, 47, 35, 19, 9, 3, 22, 24, 45, 57, 40, 57, 36,
  -18, 28, 19, 47, 31, 34, 39, 23, -16, -27, 15, 6, 9, 17, 10, 5, -22, -23, -30, -16, -16, -23, -36, -32, -33, -28, -22, -43, -5, -32, -20, -41,
], [
  -74, -35, -18, -18, -11, 15, 4, -17, -12, 17, 14, 17, 17, 38, 23, 11, 10, 17, 23, 15, 20, 45, 44, 13, -8, 22, 24, 27, 26, 33, 26, 3,
  -18, -4, 21, 24, 27, 23, 9, -11, -19, -3, 11, 21, 23, 16, 7, -9, -27, -11, 4, 13, 14, 4, -5, -17, -53, -34, -21, -11, -28, -14, -24, -43,
]];
const PA = new Int16Array(960), PF = new Int16Array(960); // [pezzo*64+casella], negativi per il Nero
for (let t = P; t <= K; t++) for (let q = 0; q < 64; q++) {
  PA[t * 64 + q] = VAL_A[t] + TAB_A[t][q]; PF[t * 64 + q] = VAL_F[t] + TAB_F[t][q];
  PA[(t + 8) * 64 + q] = -VAL_A[t] - TAB_A[t][q ^ 56]; PF[(t + 8) * 64 + q] = -VAL_F[t] - TAB_F[t][q ^ 56];
}

const b = new Uint8Array(64), re = [60, 4];
let lato = 0, arr = 0, ep = -1, mezze = 0, zb = 0, za = 0, va = 0, vf = 0, fase = 0;
// Pila per tornare indietro; le chiavi di tutte le posizioni passate servono anche per le ripetizioni.
const PILA = 512, pB = new Int32Array(PILA), pA = new Int32Array(PILA), pInfo = new Int32Array(PILA * 8);
let alto = 0;

function metti(p, q) { b[q] = p; const i = p * 64 + q; zb ^= ZB[i]; za ^= ZA[i]; va += PA[i]; vf += PF[i]; fase += FASE[p & 7]; }
function leva(q) { const p = b[q], i = p * 64 + q; b[q] = 0; zb ^= ZB[i]; za ^= ZA[i]; va -= PA[i]; vf -= PF[i]; fase -= FASE[p & 7]; }

function carica(pos, turno, diritti, casella, mezzeMosse, storia = '') {
  zb = za = va = vf = fase = alto = 0;
  for (let q = 0; q < 64; q++) {
    b[q] = 0;
    if (pos[q] === '.') continue;
    const p = LETTERE.indexOf(pos[q]);
    metti(p, q);
    if ((p & 7) === K) re[p >> 3] = q;
  }
  lato = turno; ep = casella; mezze = mezzeMosse;
  arr = [...'KQkq'].reduce((a, c, i) => a | (diritti.includes(c) ? 1 << i : 0), 0);
  zb ^= ZBarr[arr] ^ (lato ? ZBt : 0) ^ (ep >= 0 ? ZBep[ep] : 0);
  za ^= ZAarr[arr] ^ (lato ? ZAt : 0) ^ (ep >= 0 ? ZAep[ep] : 0);
  // La storia sono solo mosse reversibili: disfacendole si ritrovano le chiavi delle posizioni di prima.
  const n = storia.length / 2, prova = b.slice();
  let x = zb, y = za;
  for (let i = n - 1; i >= 0; i--) {
    const da = ALFABETO.indexOf(storia[2 * i]), a = ALFABETO.indexOf(storia[2 * i + 1]), p = prova[a] * 64;
    prova[da] = prova[a]; prova[a] = 0;
    x ^= ZB[p + da] ^ ZB[p + a] ^ ZBt; y ^= ZA[p + da] ^ ZA[p + a] ^ ZAt;
    pB[i] = x; pA[i] = y;
  }
  alto = n;
}

function attaccata(q, da) { // la casella q è battuta dal colore `da`?
  const c = da << 3;
  let l = PEDONE[da ^ 1][q];
  for (let i = 0; i < l.length; i++) if (b[l[i]] === c + P) return true;
  l = CAVALLO[q];
  for (let i = 0; i < l.length; i++) if (b[l[i]] === c + N) return true;
  l = RE[q];
  for (let i = 0; i < l.length; i++) if (b[l[i]] === c + K) return true;
  const raggi = RAGGI[q];
  for (let d = 0; d < 8; d++) {
    const v = raggi[d], tipo = c + (d < 4 ? R : B);
    for (let i = 0; i < v.length; i++) {
      const p = b[v[i]];
      if (!p) continue;
      if (p === tipo || p === c + Q) return true;
      break;
    }
  }
  return false;
}
const scacco = () => attaccata(re[lato], lato ^ 1);

// Una mossa è un intero: da | a<<6 | promozione<<12. Qui possono lasciare il re sotto scacco: decide muovi().
function genera(out, soloPrese) {
  const c = lato << 3, avanti = lato ? 8 : -8;
  let n = 0;
  for (let q = 0; q < 64; q++) {
    const p = b[q];
    if (!p || p >> 3 !== lato) continue;
    const t = p & 7;
    if (t === P) {
      const riga = q >> 3, ultima = riga === (lato ? 6 : 1), l = PEDONE[lato][q];
      for (let i = 0; i < l.length; i++) {
        const a = l[i];
        if (!(b[a] ? b[a] >> 3 !== lato : a === ep)) continue;
        if (ultima) for (let k = Q; k >= N; k--) out[n++] = q | a << 6 | k << 12;
        else out[n++] = q | a << 6;
      }
      const a = q + avanti;
      if (b[a]) continue;
      if (ultima) for (let k = Q; k >= (soloPrese ? Q : N); k--) out[n++] = q | a << 6 | k << 12;
      else if (!soloPrese) {
        out[n++] = q | a << 6;
        if (riga === (lato ? 1 : 6) && !b[a + avanti]) out[n++] = q | (a + avanti) << 6;
      }
    } else if (t === N || t === K) {
      const l = t === N ? CAVALLO[q] : RE[q];
      for (let i = 0; i < l.length; i++) {
        const x = b[l[i]];
        if (x ? x >> 3 !== lato : !soloPrese) out[n++] = q | l[i] << 6;
      }
    } else {
      const raggi = RAGGI[q];
      for (let d = t === B ? 4 : 0, fine = t === R ? 4 : 8; d < fine; d++) {
        const v = raggi[d];
        for (let i = 0; i < v.length; i++) {
          const x = b[v[i]];
          if (!x) { if (!soloPrese) out[n++] = q | v[i] << 6; continue; }
          if (x >> 3 !== lato) out[n++] = q | v[i] << 6;
          break;
        }
      }
    }
  }
  const d = lato ? arr >> 2 : arr & 3;
  if (d && !soloPrese) { // il re non parte da sotto scacco e non attraversa caselle battute; l'arrivo lo controlla muovi()
    const q = lato ? 4 : 60, altro = lato ^ 1;
    if (!attaccata(q, altro)) {
      if (d & 1 && b[q + 3] === c + R && !b[q + 1] && !b[q + 2] && !attaccata(q + 1, altro)) out[n++] = q | (q + 2) << 6;
      if (d & 2 && b[q - 4] === c + R && !b[q - 1] && !b[q - 2] && !b[q - 3] && !attaccata(q - 1, altro)) out[n++] = q | (q - 2) << 6;
    }
  }
  return n;
}

function muovi(m) {
  const da = m & 63, a = m >> 6 & 63, promo = m >> 12, p = b[da], t = p & 7, i = alto * 8;
  const mangiata = t === P && a === ep ? a + (lato ? -8 : 8) : a, preso = b[mangiata];
  pB[alto] = zb; pA[alto] = za; alto++;
  pInfo[i] = m; pInfo[i + 1] = preso; pInfo[i + 2] = mangiata; pInfo[i + 3] = arr; pInfo[i + 4] = ep; pInfo[i + 5] = mezze;
  if (preso) leva(mangiata);
  leva(da);
  metti(promo ? p - P + promo : p, a);
  mezze = preso || t === P ? 0 : mezze + 1;
  if (ep >= 0) { zb ^= ZBep[ep]; za ^= ZAep[ep]; ep = -1; }
  if (t === K) {
    re[lato] = a;
    if (a - da === 2 || da - a === 2) { const [x, y] = TORRI[a]; leva(x); metti((lato << 3) + R, y); }
  } else if (t === P && (a - da === 16 || da - a === 16)) {
    // La casella dell'en passant si segna solo se c'è un pedone pronto a mangiare.
    const dietro = (a + da) >> 1, nemico = ((lato ^ 1) << 3) + P;
    if (((a & 7) > 0 && b[a - 1] === nemico) || ((a & 7) < 7 && b[a + 1] === nemico)) { ep = dietro; zb ^= ZBep[ep]; za ^= ZAep[ep]; }
  }
  const nuovi = arr & DIRITTI[da] & DIRITTI[a];
  if (nuovi !== arr) { zb ^= ZBarr[arr] ^ ZBarr[nuovi]; za ^= ZAarr[arr] ^ ZAarr[nuovi]; arr = nuovi; }
  lato ^= 1; zb ^= ZBt; za ^= ZAt;
  if (!attaccata(re[lato ^ 1], lato)) return true;
  disfa();
  return false;
}

function disfa() {
  const i = --alto * 8, m = pInfo[i], da = m & 63, a = m >> 6 & 63;
  lato ^= 1;
  const p = m >> 12 ? (lato << 3) + P : b[a];
  leva(a);
  metti(p, da);
  if (pInfo[i + 1]) metti(pInfo[i + 1], pInfo[i + 2]);
  if ((p & 7) === K) {
    re[lato] = da;
    if (a - da === 2 || da - a === 2) { const [x, y] = TORRI[a]; leva(y); metti((lato << 3) + R, x); }
  }
  arr = pInfo[i + 3]; ep = pInfo[i + 4]; mezze = pInfo[i + 5]; zb = pB[alto]; za = pA[alto];
}

const FILE = Array.from({ length: 80 }, () => new Int32Array(256)), PESI = Array.from({ length: 80 }, () => new Int32Array(256)); // una lista per profondità
function legali() {
  const out = [], l = FILE[79], n = genera(l, false);
  for (let i = 0; i < n; i++) if (muovi(l[i])) { disfa(); out.push(l[i]); }
  return out;
}

// ---------- stato della partita ----------
const bianco = s => (s.dealer + 1) % 2; // il posto che ha i bianchi
const posto = (s, colore) => (colore ? 1 - bianco(s) : bianco(s));
const coloreDi = (s, p) => (p === bianco(s) ? 0 : 1);
const leggi = s => carica(s.pos, coloreDi(s, s.turn), s.arrocco, s.ep, s.mezze, s.storia);
const scrivi = () => Array.from(b, p => LETTERE[p]).join('');

// pos: scacchiera; arrocco: diritti rimasti; ep: casella dell'en passant, solo se si può davvero prendere; mezze: semimosse
// senza prese né pedoni; storia: le ultime mosse reversibili, due lettere l'una, per contare le ripetizioni; presi: per posto.
export function create({ g = 'scacchi', opts = {}, dealer = 0 } = {}) {
  return { g, n: 2, opts, dealer, turn: (dealer + 1) % 2, phase: 'play', pos: INIZIO, arrocco: 'KQkq', ep: -1, mezze: 0, mosse: 0, storia: '', last: null, check: -1, presi: ['', ''], vince: -1, motivo: null };
}

// Una posizione qualunque in notazione FEN: serve alle prove.
export function daFen(fen, dealer = 1) {
  const [pezzi, turno = 'w', diritti = '-', ep = '-', mezze = 0] = fen.trim().split(/\s+/);
  const s = create({ dealer }), pos = pezzi.replaceAll('/', '').replace(/\d/g, k => '.'.repeat(+k)), nero = turno === 'b';
  const re = (c, r) => pos[r] === c, ok = { K: re('K', 60) && re('R', 63), Q: re('K', 60) && re('R', 56), k: re('k', 4) && re('r', 7), q: re('k', 4) && re('r', 0) };
  Object.assign(s, { pos, arrocco: [...'KQkq'].filter(c => diritti.includes(c) && ok[c]).join(''), mezze: +mezze, turn: posto(s, nero ? 1 : 0), mosse: nero ? 1 : 0 });
  if (ep !== '-') s.ep = (8 - ep[1]) * 8 + 'abcdefgh'.indexOf(ep[0]);
  verifica(s);
  return s;
}

const mangia = m => { // la casella del pezzo preso, o -1
  const da = m & 63, a = m >> 6 & 63;
  return b[a] ? a : (b[da] & 7) === P && a === ep ? a + (lato ? -8 : 8) : -1;
};
function esterna(m) {
  const x = mangia(m), out = { from: m & 63, to: m >> 6 & 63 };
  if (x >= 0) out.take = [x];
  if (m >> 12) out.promo = LETTERE[m >> 12];
  return out;
}
const trova = mossa => legali().find(m => (m & 63) === mossa.from && (m >> 6 & 63) === mossa.to && (m >> 12 ? LETTERE[m >> 12] === mossa.promo : true));

export function legal(s) {
  if (s.phase === 'over') return [];
  leggi(s);
  return legali().map(esterna);
}

export function clean(s, mossa) {
  if (s.phase === 'over' || !mossa || typeof mossa !== 'object') return null;
  leggi(s);
  const m = trova(mossa);
  return m === undefined ? null : esterna(m);
}

export function play(s, mossa) {
  leggi(s);
  const m = trova(mossa);
  if (m === undefined) throw new Error('mossa non valida');
  const { from, to, take } = esterna(m), pedone = (b[from] & 7) === P, chi = s.turn;
  if (take) s.presi[chi] += LETTERE[b[take[0]]];
  s.last = take ? { from, to, take } : { from, to };
  muovi(m);
  const diritti = [...'KQkq'].filter((_, i) => arr >> i & 1).join('');
  // Dopo una presa, un pedone, un arrocco perso o un en passant possibile, le posizioni di prima non tornano più.
  s.storia = take || pedone || diritti !== s.arrocco || s.ep >= 0 ? '' : s.storia + ALFABETO[from] + ALFABETO[to];
  Object.assign(s, { pos: scrivi(), arrocco: diritti, ep, mezze, mosse: s.mosse + 1, turn: 1 - chi });
  verifica(s);
}

// Scacco, matto, stallo e patte automatiche nella posizione appena raggiunta.
function verifica(s) {
  leggi(s);
  const mosse = legali(), sotto = scacco();
  if (s.ep >= 0 && !mosse.some(m => (m >> 6 & 63) === s.ep && (b[m & 63] & 7) === P)) s.ep = -1;
  s.check = sotto ? re[lato] : -1;
  if (!mosse.length) close(s, sotto ? 1 - s.turn : -1, sotto ? 'Scacco matto' : 'Stallo');
  else if (senzaMatto(s.pos, 0) && senzaMatto(s.pos, 1)) close(s, -1, 'Materiale insufficiente');
  else if (ripetizioni(s) >= 3) close(s, -1, 'Posizione ripetuta tre volte');
  else if (s.mezze >= 100) close(s, -1, 'Cinquanta mosse senza catture');
}

function ripetizioni(s) {
  const pos = [...s.pos];
  let quante = 1;
  for (let i = s.storia.length / 2 - 1, k = 1; i >= 0; i--, k++) {
    const da = ALFABETO.indexOf(s.storia[2 * i]), a = ALFABETO.indexOf(s.storia[2 * i + 1]);
    pos[da] = pos[a]; pos[a] = '.';
    if (k % 2 === 0 && pos.join('') === s.pos) quante++;
  }
  return quante;
}

// Il colore non può dare matto nemmeno con l'aiuto dell'altro.
function senzaMatto(pos, colore) {
  const tutti = [...pos].map((c, q) => ({ t: c.toUpperCase(), mio: (c === c.toUpperCase()) === !colore, tinta: (q >> 3) + q & 1 })).filter(x => x.t !== '.' && x.t !== 'K');
  const miei = tutti.filter(x => x.mio).map(x => x.t);
  if (!miei.length) return true;
  if (miei.some(t => 'PRQ'.includes(t))) return false;
  if (miei.includes('N')) return miei.length === 1 && tutti.every(x => x.mio || x.t === 'Q'); // serve un pezzo altrui che tolga una via di fuga
  return tutti.every(x => x.t !== 'P' && x.t !== 'N') && new Set(tutti.filter(x => x.t === 'B').map(x => x.tinta)).size === 1; // solo alfieri su un colore
}

export function close(s, vincitore, motivo) {
  if (motivo === 'Tempo scaduto' && vincitore >= 0 && senzaMatto(s.pos, coloreDi(s, vincitore))) vincitore = -1;
  Object.assign(s, { phase: 'over', turn: -1, vince: vincitore, motivo });
}

export function view(s, seat) {
  return {
    g: s.g, n: 2, turn: s.turn, phase: s.phase, dealer: s.dealer, first: bianco(s), board: [...s.pos].map(c => (c === '.' ? '' : c)),
    legal: seat === s.turn ? legal(s) : [], last: s.last, check: s.check, taken: s.presi.map(x => [...x]), moveNo: s.mosse,
  };
}

export function result(s) {
  const points = s.vince < 0 ? [0.5, 0.5] : [0, 1].map(p => (p === s.vince ? 1 : 0));
  return { points, raw: points.slice(), rows: [], motivo: s.motivo };
}

// Quante posizioni si raggiungono in `prof` semimosse: serve alle prove.
export function perft(s, prof) {
  const conta = k => {
    const l = FILE[k], n = genera(l, false);
    let tot = 0;
    for (let i = 0; i < n; i++) if (muovi(l[i])) { tot += k > 1 ? conta(k - 1) : 1; disfa(); }
    return tot;
  };
  leggi(s);
  return conta(prof);
}

// ---------- bot ----------
// ms e nodi sono due freni: su Edge l'orologio può stare fermo durante il calcolo. rumore: centesimi di pedone tirati a caso.
export const LIVELLI = {
  1: { ms: 15, nodi: 1500, prof: 1, rumore: 70, svista: 0.22 },
  2: { ms: 30, nodi: 12000, prof: 4, rumore: 14, svista: 0 },
  3: { ms: 120, nodi: 120000, prof: 40, rumore: 0, svista: 0 },
};
const MATTO = 30000, TT = 1 << 16;
let tt = null, nodi = 0, limite = 0, scadenza = 0, stop = false;
const storico = new Int32Array(8192), killer = new Int32Array(160);

// Pochi passi di teoria, per non giocare sempre la stessa partita.
const APERTURE = ['e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1', 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6', 'e2e4 e7e5 g1f3 g8f6 f3e5 d7d6 e5f3 f6e4 d2d4 d6d5',
  'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6', 'e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e5', 'e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7', 'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6',
  'e2e4 d7d5 e4d5 d8d5 b1c3 d5a5 d2d4 g8f6', 'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8', 'd2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4 a2a4 c8f5', 'd2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8',
  'd2d4 g8f6 c2c4 e7e6 b1c3 f8b4 e2e3 e8g8 f1d3 d7d5', 'd2d4 d7d5 g1f3 g8f6 c1f4 e7e6 e2e3 f8d6', 'c2c4 e7e5 b1c3 g8f6 g1f3 b8c6 g2g3 d7d5 c4d5 f6d5', 'g1f3 d7d5 g2g3 g8f6 f1g2 e7e6 e1g1 f8e7 d2d4 e8g8'];
let libro = null;
function apertura(s) {
  const nome = q => (8 - (q[1] | 0)) * 8 + 'abcdefgh'.indexOf(q[0]), chiave = x => `${x.pos}${x.turn}`;
  if (!libro) {
    libro = new Map();
    for (const riga of APERTURE) {
      const x = create({ dealer: 1 });
      for (const m of riga.split(' ')) {
        const mossa = { from: nome(m.slice(0, 2)), to: nome(m.slice(2)) }, k = chiave(x), l = libro.get(k) ?? [];
        libro.set(k, l);
        if (!l.some(y => y.from === mossa.from && y.to === mossa.to)) l.push(mossa);
        play(x, mossa);
      }
    }
  }
  const l = s.mosse < 12 ? libro.get(`${s.pos}${coloreDi(s, s.turn)}`) : null;
  return l ? clean(s, l[(Math.random() * l.length) | 0]) : null;
}

// Quanto sta bene chi deve muovere: materiale e posto dei pezzi, pedoni, torri, re, e nei finali vinti il re all'angolo.
const minB = new Int8Array(10), maxB = new Int8Array(10), minN = new Int8Array(10), maxN = new Int8Array(10), PASSATO_A = [0, 60, 40, 22, 10, 5, 5, 0], PASSATO_F = [0, 130, 85, 50, 28, 14, 10, 0];
function valuta() {
  let a = va, f = vf, pedB = 0, pedN = 0, alfB = 0, alfN = 0, faseB = 0, grossi = 0;
  minB.fill(8); minN.fill(8); maxB.fill(-1); maxN.fill(-1); // righe dei pedoni per colonna, con un bordo per parte
  for (let q = 8; q < 56; q++) {
    const p = b[q];
    if (p === P) { const c = (q & 7) + 1, r = q >> 3; pedB++; if (r < minB[c]) minB[c] = r; if (r > maxB[c]) maxB[c] = r; }
    else if (p === 8 + P) { const c = (q & 7) + 1, r = q >> 3; pedN++; if (r < minN[c]) minN[c] = r; if (r > maxN[c]) maxN[c] = r; }
  }
  for (let q = 0; q < 64; q++) {
    const p = b[q];
    if (!p) continue;
    const c = (q & 7) + 1, r = q >> 3;
    if (p < 8) faseB += FASE[p];
    if (p === P) {
      if (minN[c - 1] >= r && minN[c] > r && minN[c + 1] >= r) { a += PASSATO_A[r]; f += PASSATO_F[r]; }
      if (maxB[c - 1] < 0 && maxB[c + 1] < 0) { a -= 12; f -= 12; }
      if (minB[c] !== r) { a -= 8; f -= 16; }
    } else if (p === 8 + P) {
      if (maxB[c - 1] <= r && maxB[c] < r && maxB[c + 1] <= r) { a -= PASSATO_A[7 - r]; f -= PASSATO_F[7 - r]; }
      if (maxN[c - 1] < 0 && maxN[c + 1] < 0) { a += 12; f += 12; }
      if (maxN[c] !== r) { a += 8; f += 16; }
    } else if (p === B) alfB++;
    else if (p === 8 + B) alfN++;
    else if (p === R) { grossi = 1; if (maxB[c] < 0) a += maxN[c] < 0 ? 24 : 12; }
    else if (p === 8 + R) { grossi = 1; if (maxN[c] < 0) a -= maxB[c] < 0 ? 24 : 12; }
    else if (p === Q || p === 8 + Q) grossi = 1;
  }
  if (alfB > 1) { a += 25; f += 40; }
  if (alfN > 1) { a -= 25; f -= 40; }
  if (fase > 10) for (let k = 0; k < 2; k++) { // davanti al re servono pedoni
    const c = (re[k] & 7) + 1, mie = k ? maxN : maxB;
    let buchi = 0;
    for (let x = Math.max(1, c - 1); x <= Math.min(8, c + 1); x++) if (mie[x] < 0) buchi++;
    a += (k ? 1 : -1) * buchi * 16;
  }
  const faseN = fase - faseB, w = Math.min(24, fase);
  let v = ((a * w + f * (24 - w)) / 24) | 0;
  const forte = v > 0 ? 0 : 1, pedForte = forte ? pedN : pedB, pedDebole = forte ? pedB : pedN, scarto = forte ? faseN - faseB : faseB - faseN;
  if (!pedForte && scarto <= 1) v = (v / 8) | 0; // senza pedoni un pezzo leggero in più non basta
  else if (!pedDebole && !(forte ? faseB : faseN) && (grossi || (forte ? alfN : alfB) > 1)) { // re solo: spingerlo al bordo e avvicinare il proprio
    const x = re[forte ^ 1], y = re[forte], rx = x >> 3, cx = x & 7;
    const bordo = Math.max(3 - rx, rx - 4) + Math.max(3 - cx, cx - 4), lontani = Math.abs(rx - (y >> 3)) + Math.abs(cx - (y & 7));
    v += (forte ? -1 : 1) * (200 + bordo * 20 + (14 - lontani) * 8);
  }
  return lato ? -v : v;
}

function basta() {
  if (nodi >= limite || (!(nodi & 255) && performance.now() >= scadenza)) stop = true;
  return stop;
}

// Prima la mossa ricordata, poi le prese (vittima grossa, aggressore piccolo), poi le mosse che hanno già funzionato.
function pesa(l, w, n, prima, ply) {
  for (let i = 0; i < n; i++) {
    const m = l[i], a = m >> 6 & 63, preso = b[a];
    w[i] = m === prima ? 1e9 : preso || m >> 12 ? 1e7 + VAL_A[preso & 7] * 16 - VAL_A[b[m & 63] & 7] + (m >> 12 === Q ? 16000 : 0)
      : m === killer[2 * ply] ? 9e6 : m === killer[2 * ply + 1] ? 8e6 : storico[lato << 12 | m & 4095];
  }
}
function scegli(l, w, i, n) {
  let k = i;
  for (let j = i + 1; j < n; j++) if (w[j] > w[k]) k = j;
  if (k !== i) { const m = l[i], x = w[i]; l[i] = l[k]; w[i] = w[k]; l[k] = m; w[k] = x; }
  return l[i];
}

function quiete(al, be, ply) { // solo prese, finché la posizione non si calma
  nodi++;
  if (basta()) return 0;
  const fermo = valuta();
  if (fermo >= be || ply > 76) return fermo;
  if (fermo > al) al = fermo;
  let meglio = fermo;
  const l = FILE[ply], w = PESI[ply], n = genera(l, true);
  pesa(l, w, n, 0, ply);
  for (let i = 0; i < n; i++) {
    const m = scegli(l, w, i, n), a = m >> 6 & 63, vittima = VAL_F[b[a] & 7] || VAL_F[P], mio = VAL_F[b[m & 63] & 7];
    if (!(m >> 12)) {
      if (fermo + vittima + 150 <= al) continue;
      if (mio > vittima + 50) { // non si dà un pezzo grosso per uno piccolo difeso da un pedone
        const c = PEDONE[lato][a], nemico = ((lato ^ 1) << 3) + P;
        if ((c.length && b[c[0]] === nemico) || (c.length > 1 && b[c[1]] === nemico)) continue;
      }
    }
    if (!muovi(m)) continue;
    const v = -quiete(-be, -al, ply + 1);
    disfa();
    if (stop) return 0;
    if (v > meglio) { meglio = v; if (v > al) al = v; if (v >= be) break; }
  }
  return meglio;
}

function ripetuta() {
  for (let i = alto - 4, fine = Math.max(0, alto - mezze); i >= fine; i -= 2) if (pB[i] === zb && pA[i] === za) return true;
  return false;
}

function cerca(prof, al, be, ply, nulla) {
  const sotto = scacco();
  if (sotto) prof++;
  if (prof <= 0 || ply > 60) return quiete(al, be, ply);
  nodi++;
  if (basta()) return 0;
  if (ripetuta() || (mezze >= 100 && !sotto)) return 0;
  const pv = be - al > 1, i0 = za & (TT - 1);
  let prima = 0;
  if (tt.b[i0] === zb && tt.f[i0]) {
    prima = tt.m[i0];
    let v = tt.v[i0];
    if (v > MATTO - 200) v -= ply; else if (v < 200 - MATTO) v += ply;
    if (!pv && tt.p[i0] >= prof && (tt.f[i0] === 1 || (tt.f[i0] === 2 ? v >= be : v <= al))) return v;
  }
  const fermo = sotto ? -MATTO : valuta();
  if (!pv && !sotto && be > 200 - MATTO && be < MATTO - 200) {
    if (prof <= 3 && fermo - 90 * prof >= be) return fermo;
    if (nulla && prof >= 3 && fermo >= be && (lato ? pezziNeri() : pezziBianchi())) { // passare la mano: se va bene lo stesso, basta così
      const e = ep, k = mezze, x = zb, y = za;
      pB[alto] = zb; pA[alto] = za; alto++;
      if (ep >= 0) { zb ^= ZBep[ep]; za ^= ZAep[ep]; ep = -1; }
      lato ^= 1; zb ^= ZBt; za ^= ZAt; mezze = 0;
      const v = -cerca(prof - 3 - (prof > 6 ? 1 : 0), -be, 1 - be, ply + 1, false);
      alto--; lato ^= 1; ep = e; mezze = k; zb = x; za = y;
      if (stop) return 0;
      if (v >= be) return v > MATTO - 200 ? be : v;
    }
  }
  const l = FILE[ply], w = PESI[ply], n = genera(l, false), base = al;
  pesa(l, w, n, prima, ply);
  let meglio = -MATTO * 2, mossa = 0, fatte = 0;
  for (let i = 0; i < n; i++) {
    const m = scegli(l, w, i, n), quieta = !b[m >> 6 & 63] && !(m >> 12);
    if (quieta && fatte && !pv && !sotto && prof <= 2 && fermo + 110 * prof <= al && meglio > 200 - MATTO) continue;
    if (!muovi(m)) continue;
    fatte++;
    let v;
    if (fatte === 1) v = -cerca(prof - 1, -be, -al, ply + 1, true);
    else {
      const meno = quieta && !sotto && prof >= 3 && fatte > 3 ? 1 + (fatte > 10 ? 1 : 0) + (prof > 6 ? 1 : 0) : 0;
      v = -cerca(prof - 1 - meno, -al - 1, -al, ply + 1, true);
      if (v > al && meno && !stop) v = -cerca(prof - 1, -al - 1, -al, ply + 1, true);
      if (v > al && v < be && !stop) v = -cerca(prof - 1, -be, -al, ply + 1, true);
    }
    disfa();
    if (stop) return 0;
    if (v <= meglio) continue;
    meglio = v; mossa = m;
    if (v > al) al = v;
    if (v < be) continue;
    if (quieta) {
      if (killer[2 * ply] !== m) { killer[2 * ply + 1] = killer[2 * ply]; killer[2 * ply] = m; }
      storico[lato << 12 | m & 4095] += prof * prof;
    }
    break;
  }
  if (!fatte) return sotto ? ply - MATTO : 0;
  tt.b[i0] = zb; tt.m[i0] = mossa; tt.p[i0] = prof; tt.f[i0] = meglio >= be ? 2 : meglio > base ? 1 : 3;
  tt.v[i0] = meglio > MATTO - 200 ? meglio + ply : meglio < 200 - MATTO ? meglio - ply : meglio;
  return meglio;
}
const pezziBianchi = () => { for (let q = 0; q < 64; q++) if (b[q] >= N && b[q] <= Q) return true; return false; };
const pezziNeri = () => { for (let q = 0; q < 64; q++) if (b[q] >= 8 + N && b[q] <= 8 + Q) return true; return false; };

// Approfondisce un passo alla volta finché ha tempo e nodi; la posizione è già caricata.
function pensa({ ms, nodi: max, prof, rumore, indole = 0 }) {
  tt ??= { b: new Int32Array(TT), m: new Int32Array(TT), v: new Int16Array(TT), p: new Int8Array(TT), f: new Uint8Array(TT) };
  tt.f.fill(0); storico.fill(0); killer.fill(0);
  const via = performance.now();
  nodi = 0; limite = max; scadenza = via + ms; stop = false;
  let ordine = legali().map(m => ({ m, v: 0, extra: (rumore ? Math.round((Math.random() - 0.5) * 2 * rumore) : 0) + (mangia(m) >= 0 ? Math.round(indole * 12) : 0) })); // chi rischia cerca gli scambi
  let scelta = ordine[0].m, punti = 0, arrivo = 0;
  const l = FILE[0], w = PESI[0];
  ordine.forEach((x, i) => { l[i] = x.m; });
  pesa(l, w, ordine.length, 0, 0);
  ordine.forEach((x, i) => { x.v = w[i]; });
  ordine.sort((x, y) => y.v - x.v);
  for (let d = 1; d <= prof && !stop; d++) {
    let al = -MATTO * 2, prima = null;
    for (const x of ordine) {
      muovi(x.m);
      let v;
      if (!prima) v = x.extra - cerca(d - 1, -MATTO * 2, MATTO * 2, 1, true);
      else {
        v = x.extra - cerca(d - 1, x.extra - al - 1, x.extra - al, 1, true);
        if (v > al && !stop) v = x.extra - cerca(d - 1, -MATTO * 2, x.extra - al, 1, true);
      }
      disfa();
      if (stop) break;
      if (v > al) { al = v; prima = x; scelta = x.m; punti = v; }
    }
    if (!prima) break;
    ordine = [prima, ...ordine.filter(x => x !== prima)];
    if (stop) break;
    arrivo = d;
    if (Math.abs(al) > MATTO - 200 || performance.now() - via > ms * 0.85) break;
  }
  return { m: scelta, punti, prof: arrivo, nodi, ms: performance.now() - via };
}

export function choose(s, livello = 2, indole = 0, conti = null) { // `conti` raccoglie nodi e profondità, per le prove
  const l = LIVELLI[livello] ?? LIVELLI[2], teoria = livello > 1 && apertura(s);
  if (teoria) return teoria;
  leggi(s);
  const mosse = legali();
  if (mosse.length === 1) return esterna(mosse[0]);
  if (Math.random() < l.svista) return esterna(mosse[(Math.random() * mosse.length) | 0]);
  const r = pensa({ ...l, indole, rumore: s.mosse < 10 ? Math.max(l.rumore, 10) : l.rumore, prof: livello === 2 && fase < 7 ? 8 : l.prof }); // con pochi pezzi si vede più lontano
  if (conti) Object.assign(conti, r);
  return esterna(r.m);
}

// Il bot accetta la patta se non sta meglio, e solo quando la partita è avviata.
export function accetta(s, seat) {
  if (s.phase === 'over' || s.mosse < 20) return false;
  leggi(s);
  const { punti } = pensa({ ms: 40, nodi: 12000, prof: 6, rumore: 0 });
  return (seat === s.turn ? punti : -punti) <= 10;
}
