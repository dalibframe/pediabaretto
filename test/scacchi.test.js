// Scacchi: regole contate con il perft, fini partita, input dalla rete, bot e partite vere attraverso la sala.
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, legal, clean, play, close, view, result, choose, accetta, daFen, perft } from '../src/scacchi.js';
import { newMatch, playMove, chiudi, view as vista, replay } from '../src/match.js';
import { open } from './aiuto.js';

const q = nome => (8 - nome[1]) * 8 + 'abcdefgh'.indexOf(nome[0]);
const mossa = m => ({ from: q(m), to: q(m.slice(2)), ...(m[4] && { promo: m[4] }) }); // 'e7e8Q'
const gioca = (s, mosse) => { for (const m of mosse.split(' ')) play(s, clean(s, mossa(m)) ?? assert.fail(`${m} non vale`)); return s; };
const vale = (s, m) => !!clean(s, mossa(m));
const VUOTA = '4k3/8/8/8/8/8/8/4K3 w - - 0 1', KIWI = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';
const finita = (s, vince, motivo) => {
  assert.deepEqual([s.phase, s.turn, s.motivo], ['over', -1, motivo]);
  assert.deepEqual(legal(s), []);
  const p = vince < 0 ? [0.5, 0.5] : [vince === 0 ? 1 : 0, vince === 1 ? 1 : 0];
  assert.deepEqual(result(s), { points: p, raw: p, rows: [], motivo });
};

test('perft: il numero di posizioni è quello noto', () => {
  const note = [
    ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 20, 400, 8902, 197281],
    [KIWI, 48, 2039, 97862],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 14, 191, 2812, 43238], // en passant inchiodati
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 6, 264, 9467], // promozioni e arrocchi
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 44, 1486, 62379],
  ];
  for (const [fen, ...attesi] of note) attesi.forEach((n, i) => assert.equal(perft(daFen(fen), i + 1), n, `${fen} a ${i + 1}`));
});

test('perft attraverso legal, clean e play: lo stato JSON dice le stesse cose', () => {
  const conta = (s, k) => {
    const l = legal(s);
    if (k === 1) return l.length;
    return l.reduce((tot, m) => { const x = JSON.parse(JSON.stringify(s)); assert.deepEqual(clean(x, m), m); play(x, m); return tot + conta(x, k - 1); }, 0);
  };
  assert.equal(conta(create({ dealer: 0 }), 3), 8902);
  assert.equal(conta(daFen(KIWI), 2), 2039);
  assert.equal(conta(daFen('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1'), 2), 264);
});

test('il Bianco è il posto dopo il mazziere e muove per primo', () => {
  for (const dealer of [0, 1]) {
    const s = create({ g: 'scacchi', n: 2, opts: {}, dealer }), v = view(s, 1 - dealer);
    assert.deepEqual([s.turn, v.first, v.board[0], v.board[60], v.board[30], v.legal.length], [1 - dealer, 1 - dealer, 'r', 'K', '', 20]);
    assert.deepEqual(view(s, dealer).legal, []);
    assert.deepEqual(view(s, -1).legal, []);
    gioca(s, 'e2e4 d7d5 e4d5');
    const w = view(s, dealer);
    assert.deepEqual([w.turn, w.moveNo, w.last], [dealer, 3, { from: q('e4'), to: q('d5'), take: [q('d5')] }]);
    assert.deepEqual(w.taken[1 - dealer], ['p']);
    assert.deepEqual(w.taken[dealer], []);
  }
});

test('arrocco: la torre segue il re, e i divieti', () => {
  const base = 'r3k2r/8/8/8/8/8/8/R3K2R';
  let v = view(gioca(daFen(`${base} w KQkq - 0 1`), 'e1g1 e8c8'), 0);
  assert.deepEqual(['e1', 'f1', 'g1', 'h1', 'a8', 'c8', 'd8', 'e8'].map(x => v.board[q(x)]), ['', 'R', 'K', '', '', 'k', 'r', '']);
  assert.deepEqual(v.last, { from: q('e8'), to: q('c8') });
  v = view(gioca(daFen(`${base} w KQkq - 0 1`), 'e1c1 e8g8'), 0);
  assert.deepEqual(['a1', 'c1', 'd1', 'f8', 'g8', 'h8'].map(x => v.board[q(x)]), ['', 'K', 'R', 'r', 'k', '']);
  const prova = (fen, corto, lungo, perche) => { const s = daFen(fen); assert.deepEqual([vale(s, 'e1g1'), vale(s, 'e1c1')], [corto, lungo], perche); };
  prova('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', true, true, 'liberi');
  prova('4k3/8/8/8/8/8/8/R3K2R w - - 0 1', false, false, 'senza diritti');
  prova('4k3/8/8/8/4r3/8/8/R3K2R w KQ - 0 1', false, false, 'sotto scacco');
  prova('4k3/8/8/8/5r2/8/8/R3K2R w KQ - 0 1', false, true, 'attraversa una casella battuta');
  prova('4k3/8/8/8/6r1/8/8/R3K2R w KQ - 0 1', false, true, 'arriva su una casella battuta');
  prova('4k3/8/8/8/1r6/8/8/R3K2R w KQ - 0 1', true, true, 'la casella b1 battuta non conta');
  prova('4k3/8/8/8/8/8/8/RN2K1NR w KQ - 0 1', false, false, 'pezzi in mezzo');
  const s = gioca(daFen(`${base} w KQkq - 0 1`), 'h1h2 a8a7 h2h1 a7a8'); // la torre torna a casa, il diritto no
  assert.deepEqual([vale(s, 'e1g1'), vale(s, 'e1c1'), s.arrocco], [false, true, 'Qk']);
  const p = gioca(daFen(`${base} w KQkq - 0 1`), 'h1h8'); // chi perde la torre perde l'arrocco
  assert.equal(p.arrocco, 'Qq');
});

test('en passant: solo subito, solo se non scopre il re', () => {
  const s = gioca(create({ dealer: 1 }), 'e2e4 a7a6 e4e5 d7d5');
  assert.deepEqual(clean(s, mossa('e5d6')), { from: q('e5'), to: q('d6'), take: [q('d5')] });
  const tardi = gioca(structuredClone(s), 'a2a3 a6a5');
  assert.equal(vale(tardi, 'e5d6'), false);
  gioca(s, 'e5d6');
  const v = view(s, 1);
  assert.deepEqual([v.board[q('d5')], v.board[q('d6')], v.taken[0]], ['', 'P', ['p']]);
  assert.deepEqual(v.last, { from: q('e5'), to: q('d6'), take: [q('d5')] });
  const legata = gioca(daFen('4k3/3p4/8/K3P2r/8/8/8/8 b - - 0 1'), 'd7d5'); // presi tutti e due, la torre vede il re
  assert.equal(vale(legata, 'e5d6'), false);
  assert.equal(legata.ep, -1);
});

test('promozione: quattro mosse distinte, anche mangiando', () => {
  const s = daFen('1r2k3/P7/8/8/8/8/8/4K3 w - - 0 1'), di = a => legal(s).filter(m => m.from === q('a7') && m.to === q(a)).map(m => m.promo).sort();
  assert.deepEqual(di('a8'), ['B', 'N', 'Q', 'R']);
  assert.deepEqual(di('b8'), ['B', 'N', 'Q', 'R']);
  assert.equal(clean(s, { from: q('a7'), to: q('a8') }), null);
  assert.equal(clean(s, { from: q('a7'), to: q('a8'), promo: 'q' }), null);
  assert.equal(clean(s, { from: q('a7'), to: q('a8'), promo: 'K' }), null);
  gioca(s, 'a7b8N');
  assert.equal(view(s, 0).board[q('b8')], 'N');
  const nero = gioca(daFen('4k3/8/8/8/8/8/p7/4K3 b - - 0 1'), 'a2a1Q');
  assert.deepEqual([view(nero, 0).board[q('a1')], nero.check], ['q', q('e1')]);
});

test('scacco matto e stallo', () => {
  let s = gioca(create({ dealer: 1 }), 'f2f3 e7e5 g2g4 d8h4');
  finita(s, 1, 'Scacco matto');
  assert.equal(view(s, 0).check, q('e1'));
  s = gioca(create({ dealer: 0 }), 'e2e4 e7e5 f1c4 b8c6 d1h5 g8f6 h5f7');
  finita(s, 1, 'Scacco matto'); // qui il Bianco è il posto 1
  finita(gioca(daFen('6k1/5ppp/8/8/8/8/8/R3K3 w Q - 0 1'), 'a1a8'), 0, 'Scacco matto');
  finita(gioca(daFen('6rk/6pp/8/6N1/8/8/8/4K3 w - - 0 1'), 'g5f7'), 0, 'Scacco matto'); // affogato
  finita(gioca(daFen('7k/8/8/6Q1/8/8/8/4K3 w - - 0 1'), 'g5g6'), -1, 'Stallo');
  finita(gioca(daFen('k7/P7/2K5/8/8/8/8/8 w - - 0 1'), 'c6b6'), -1, 'Stallo');
  s = gioca(daFen('8/8/8/3k4/3p4/8/2P5/4K3 w - - 0 1'), 'c2c4'); // il pedone che dà scacco si può prendere en passant
  assert.deepEqual([s.check, vale(s, 'd4c3'), vale(s, 'd4d3')], [q('d5'), true, false]);
});

test('patta per materiale insufficiente', () => {
  const ferma = fen => daFen(fen).motivo;
  assert.equal(ferma(VUOTA), 'Materiale insufficiente');
  assert.equal(ferma('4k3/8/8/8/8/8/8/4KB2 w - - 0 1'), 'Materiale insufficiente');
  assert.equal(ferma('4kn2/8/8/8/8/8/8/4K3 w - - 0 1'), 'Materiale insufficiente');
  assert.equal(ferma('4kb2/8/8/8/8/8/8/2B1K3 w - - 0 1'), 'Materiale insufficiente'); // alfieri sullo stesso colore
  for (const fen of ['2b1k3/8/8/8/8/8/8/2B1K3 w - - 0 1', '4kn2/8/8/8/8/8/8/4KN2 w - - 0 1', '4k3/8/8/8/8/8/8/3NKN2 w - - 0 1', '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', '4k3/8/8/8/8/8/8/R3K3 w - - 0 1']) assert.equal(ferma(fen), null, fen);
  finita(gioca(daFen('4k3/8/8/8/8/8/4p3/4K3 w - - 0 1'), 'e1e2'), -1, 'Materiale insufficiente');
});

test('patta alla terza ripetizione, contando turno, arrocchi ed en passant', () => {
  const giro = 'g1f3 g8f6 f3g1 f6g8';
  let s = gioca(create({ dealer: 1 }), `${giro} g1f3 g8f6 f3g1`);
  assert.equal(s.phase, 'play');
  finita(gioca(s, 'f6g8'), -1, 'Posizione ripetuta tre volte');
  // Muovendo le torri si perdono gli arrocchi: la posizione di partenza era un'altra.
  s = gioca(daFen('r3k3/8/8/8/8/8/8/4K2R w Kq - 0 1'), 'h1h2 a8a7 h2h1 a7a8 h1h2 a8a7 h2h1 a7a8 h1h2');
  assert.equal(s.phase, 'play');
  finita(gioca(s, 'a8a7'), -1, 'Posizione ripetuta tre volte');
  // Con un en passant possibile la prima posizione non conta; se non si può prendere, conta.
  const cavalli = 'b8c6 g1f3 c6b8 f3g1';
  s = gioca(create({ dealer: 1 }), `e2e4 a7a6 e4e5 d7d5 g1f3 b8c6 f3g1 c6b8 g1f3 b8c6 f3g1 c6b8`);
  assert.equal(s.phase, 'play');
  finita(gioca(s, 'g1f3'), -1, 'Posizione ripetuta tre volte');
  finita(gioca(create({ dealer: 1 }), `e2e4 ${cavalli} ${cavalli}`), -1, 'Posizione ripetuta tre volte');
});

test('patta dopo cinquanta mosse per parte senza prese né pedoni; il matto viene prima', () => {
  finita(gioca(daFen('4k3/8/8/8/8/8/4P3/R3K3 w - - 99 80'), 'a1a2'), -1, 'Cinquanta mosse senza catture');
  assert.equal(gioca(daFen('4k3/8/8/8/8/8/4P3/R3K3 w - - 98 80'), 'a1a2').phase, 'play');
  assert.equal(gioca(daFen('4k3/8/8/8/8/8/4P3/R3K3 w - - 99 80'), 'e2e4').mezze, 0);
  finita(gioca(daFen('6k1/5ppp/8/8/8/8/8/R3K3 w - - 99 80'), 'a1a8'), 0, 'Scacco matto');
});

test('resa, patta d’accordo e tempo scaduto', () => {
  const chiusa = (fen, vince, motivo) => { const s = fen ? daFen(fen) : create({ dealer: 1 }); close(s, vince, motivo); return s; };
  finita(chiusa(null, 1, 'Abbandono'), 1, 'Abbandono');
  finita(chiusa(null, -1, 'Patta d’accordo'), -1, 'Patta d’accordo');
  finita(chiusa(null, 0, 'Tempo scaduto'), 0, 'Tempo scaduto');
  const nero = [['4k3/8/8/8/8/8/8/Q3K3', -1, 'solo il re'], ['4kn2/8/8/8/8/8/8/Q3K3', -1, 'cavallo contro donna'], ['4kn2/8/8/8/8/8/8/R3K3', 1, 'cavallo contro torre'],
    ['4kb2/8/8/8/8/8/8/R3K3', -1, 'alfiere contro torre'], ['4kb2/8/8/8/8/8/P7/4K3', 1, 'alfiere contro pedone'], ['4k3/p7/8/8/8/8/8/Q3K3', 1, 'un pedone può promuovere'], ['3nkn2/8/8/8/8/8/8/Q3K3', 1, 'due cavalli']];
  for (const [fen, vince, perche] of nero) assert.equal(chiusa(`${fen} w - - 0 1`, 1, 'Tempo scaduto').vince, vince, perche);
  assert.equal(chiusa('4k3/8/8/8/8/8/8/Q3K3 w - - 0 1', 1, 'Abbandono').vince, 1); // vale solo per il tempo
});

test('clean: dalla rete può arrivare qualunque cosa', () => {
  const s = create({ dealer: 1 }), prima = JSON.stringify(s), da = q('e2'), a = q('e4');
  const male = [undefined, null, 0, 1, '', 'e2e4', true, [], [da, a], {}, { from: da }, { to: a }, { from: String(da), to: String(a) }, { from: da, to: 28.5 }, { from: -1, to: a }, { from: 64, to: a }, { from: NaN, to: NaN },
    { from: da + 64, to: a }, { from: da, to: a + 64 }, { from: { valueOf: () => da }, to: a }, { from: [da], to: [a] }, { from: q('e7'), to: q('e5') }, { from: q('e1'), to: q('e2') }, { from: 1e99, to: -1e99 }, { card: 3 }, { __proto__: null, from: 'x' }];
  for (const m of male) assert.equal(clean(s, m), null, JSON.stringify(m));
  assert.deepEqual(clean(s, { from: da, to: a, promo: 'Q', take: [3], path: 'x', call: 'busso', extra: { a: 1 } }), { from: da, to: a });
  assert.equal(JSON.stringify(s), prima);
  gioca(s, 'e2e4 d7d5');
  assert.deepEqual(clean(s, { from: a, to: q('d5'), take: 'niente' }), { from: a, to: q('d5'), take: [q('d5')] });
  close(s, 0, 'Abbandono');
  assert.equal(clean(s, { from: a, to: q('d5') }), null);
});

test('partite a caso: stato JSON puro e piccolo, moviola identica', () => {
  const motivi = new Set();
  let peso = 0;
  for (let i = 0; i < 25; i++) {
    const m = newMatch({ game: 'scacchi', n: 2, opts: { target: 1, clock: 0 }, dealer: i % 2 }), viste = [vista(m.hand, -1, true)];
    while (!m.over) {
      const l = legal(m.hand), copia = JSON.parse(JSON.stringify(m.hand));
      assert.deepEqual(copia, m.hand);
      assert.ok(playMove(m, l[(Math.random() * l.length) | 0]));
      if (m.hand.mosse === 100) peso = Math.max(peso, JSON.stringify(m.hand).length);
      viste.push(structuredClone(vista(m.hand, -1, true)));
    }
    motivi.add(m.rounds[0].result.motivo);
    const pezzi = vista(m.hand, -1).board.filter(Boolean).length + m.hand.presi.join('').length;
    assert.equal(pezzi, 32);
    assert.deepEqual(replay({ ...m.rounds[0], n: 2, opts: m.opts }).map(({ patta, ...v }) => v), viste.map(({ patta, ...v }) => v));
    assert.equal(m.winner, m.hand.vince);
  }
  assert.ok(peso > 0 && peso < 700, `lo stato pesa ${peso}`);
});

test('patta offerta e accettata passano da match.js', () => {
  const m = newMatch({ game: 'scacchi', n: 2, opts: { target: 1 }, dealer: 1 });
  m.hand.patta = 1;
  assert.ok(playMove(m, mossa('e2e4')));
  assert.equal(vista(m.hand, 0).patta, -1); // muovere rifiuta l'offerta dell'altro, non la propria
  m.hand.patta = 1;
  assert.ok(playMove(m, mossa('e7e5')));
  assert.equal(vista(m.hand, 0).patta, 1);
  chiudi(m, -1, 'Patta d’accordo');
  assert.deepEqual([m.over, m.winner, m.scores], [true, -1, [0.5, 0.5]]);
});

// ---------- bot ----------
test('il bot vede matti e prese, resta nei limiti e gioca solo mosse valide', () => {
  for (let i = 0; i < 5; i++) {
    for (const l of [2, 3]) {
      assert.deepEqual(choose(daFen('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 30'), l), mossa('a1a8'));
      assert.deepEqual(choose(daFen('4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 30'), l), { ...mossa('e4d5'), take: [q('d5')] });
    }
  }
  const conti = {}, fermo = performance.now;
  performance.now = () => 0; // contano solo i nodi: così l'esito non dipende da quanto è carico il PC
  try { choose(daFen('2rr3k/pp3pp1/1nnqbN1p/3pN3/2pP4/2P3Q1/PPB4P/R4RK1 w - - 0 1'), 3, 0, conti) /* Dg6: matto in tre */; } finally { performance.now = fermo; }
  assert.ok(conti.punti > 29000, `non vede il matto: ${JSON.stringify(conti)}`);
  for (const [l, nodi] of [[1, 1500], [2, 12000], [3, 120000]]) {
    const c = {};
    while (!c.nodi) choose(daFen(KIWI), l, 0, c);
    assert.ok(c.nodi <= nodi, `livello ${l}: ${c.nodi} nodi`);
  }
  // Su Edge l'orologio può stare fermo: bastano i nodi.
  performance.now = () => 0;
  try { const c = {}; assert.ok(clean(daFen(KIWI), choose(daFen(KIWI), 3, 0, c))); assert.ok(c.nodi <= 120000); } finally { performance.now = fermo; }
});

test('il bot varia le prime mosse', () => {
  const prime = new Set(Array.from({ length: 40 }, () => { const s = create({ dealer: 1 }); return JSON.stringify(choose(s, 3)); }));
  assert.ok(prime.size >= 3);
});

const partita = (a, b, s = create({ dealer: 1 })) => { while (s.phase === 'play') play(s, clean(s, choose(s, s.turn ? b : a)) ?? assert.fail('mossa non valida')); return s; };

test('il bot sa dare matto con re e donna e con re e torre', () => {
  for (const l of [2, 3]) for (const fen of ['8/8/8/3k4/8/8/8/3QK3 w - - 0 60', '8/8/8/3k4/8/8/8/R3K3 w - - 0 60']) finita(partita(l, 2, daFen(fen)), 0, 'Scacco matto');
});

const vittorie = (forte, quante) => Array.from({ length: quante }, (_, i) => (i % 2 ? partita(1, forte).vince === 1 : partita(forte, 1).vince === 0)).filter(Boolean).length;
test('il livello 3 batte nettamente l’1', () => assert.ok(vittorie(3, 4) >= 3));
test('il livello 2 batte nettamente l’1', () => assert.ok(vittorie(2, 10) >= 8));

test('il bot accetta la patta solo se non sta meglio, e mai all’inizio', () => {
  assert.equal(accetta(create({ dealer: 1 }), 0), false);
  const s = daFen('3qk3/pppp1ppp/8/8/8/8/PPPP1PPP/4K3 b - - 0 30'); // il Nero, posto 1, ha una donna in più
  s.mosse = 60;
  assert.deepEqual([accetta(s, 0), accetta(s, 1)], [true, false]);
});

// ---------- attraverso la sala ----------
const aperta = c => c.until(() => c.table?.status === 'play', 8000, 'inizio');
const fine = c => c.until(() => c.table?.status === 'done', 15000, 'fine partita');
const due = async (s, opts = {}) => {
  const a = await s.client('Ada'), b = await s.client('Bruno'), id = await a.ask('create', { game: 'scacchi', n: 2, opts });
  await b.ask('join', { table: id });
  await a.ask('start');
  await Promise.all([aperta(a), aperta(b)]);
  return a.table.hand.first === a.table.me ? [a, b] : [b, a]; // prima il Bianco
};
const muove = async (chi, altro, m) => {
  const n = chi.table.hand.moveNo;
  await chi.ask('move', mossa(m));
  await Promise.all([chi, altro].map(c => c.until(() => c.table.hand.moveNo > n || c.table.status === 'done')));
};

test('sala: partita contro il bot fino alla fine, consiglio compreso', async () => {
  const s = await open(), a = await s.client('Ada');
  await a.ask('create', { game: 'scacchi', n: 2, opts: { level: 1 }, now: true });
  await aperta(a);
  await a.until(() => a.table.hand.turn === a.table.me);
  const c = await a.ask('hint');
  assert.ok(a.table.hand.legal.some(m => m.from === c.from && m.to === c.to));
  await assert.rejects(a.ask('patta'), /vuole giocare/);
  a.auto = true;
  a.act();
  await fine(a);
  assert.ok(a.table.result.motivo);
  const [m] = await a.ask('history', {}), r = await a.ask('replay', { match: m.id, round: 0 });
  assert.deepEqual(r.frames.at(-1).board, a.table.hand.board);
  assert.equal(r.frames.length, a.table.hand.moveNo + 1);
  await s.close();
});

test('sala: due persone, matto, storico e punteggi', async () => {
  const s = await open(), [w, n] = await due(s);
  await assert.rejects(n.ask('move', mossa('e7e5')), /Non tocca a te/);
  await assert.rejects(w.ask('move', mossa('e2e5')), /non si può fare/);
  assert.deepEqual(n.table.hand.legal, []);
  for (const [i, m] of ['f2f3', 'e7e5', 'g2g4', 'd8h4'].entries()) await muove(i % 2 ? n : w, i % 2 ? w : n, m);
  await Promise.all([fine(w), fine(n)]);
  assert.deepEqual([n.table.winner, n.table.result.motivo], [n.table.me, 'Scacco matto']);
  await n.event('badge');
  assert.ok((await n.ask('profile', { pid: n.me.me.id })).badges.some(x => Object.values(x).includes('matto')));
  await s.close();
});

test('sala: patta d’accordo, resa e tempo scaduto', async () => {
  let s = await open(), [w, n] = await due(s);
  await muove(w, n, 'e2e4');
  await w.ask('patta');
  await n.until(() => n.table.hand.patta === w.table.me);
  await n.ask('patta');
  await Promise.all([fine(w), fine(n)]);
  assert.deepEqual([w.table.winner, w.table.result.points, w.table.result.motivo], [-1, [0.5, 0.5], 'Patta d’accordo']);
  await s.close();

  s = await open(); [w, n] = await due(s);
  await muove(w, n, 'e2e4');
  await w.ask('resa');
  await fine(n);
  assert.deepEqual([n.table.winner, n.table.result.motivo], [n.table.me, 'Abbandono']);
  await s.close();

  s = await open(':memory:', 0.001); [w, n] = await due(s, { clock: 5 }); // cinque minuti diventano 300 ms
  await fine(n);
  assert.deepEqual([n.table.winner, n.table.result.motivo], [n.table.me, 'Tempo scaduto']);
  await s.close();
});
