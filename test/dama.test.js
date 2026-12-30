// Dama italiana. Nei test le caselle hanno i numeri della Federazione: da 1 a 32, dall'alto a sinistra, solo le scure.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../src/dama.js';
import { newMatch, playMove, chiudi, view, replay } from '../src/match.js';
import { choose } from '../src/bot.js';
import { open } from './aiuto.js';

const q = n => { const r = (n - 1) >> 2; return r * 8 + ((n - 1) % 4) * 2 + (r % 2); };
const num = x => (x >> 3) * 4 + ((x & 7) >> 1) + 1;
const inizio = () => D.create({ g: 'dama', n: 2, opts: {}, dealer: 1 }); // il Bianco è il posto 0

// pos('P22 D30 / p18 d9') : pezzi bianchi e neri con la loro casella
function pos(pezzi, turn = 0) {
  const s = inizio();
  s.board.fill('');
  for (const x of pezzi.split(/[\s/]+/).filter(Boolean)) s.board[q(+x.slice(1))] = x[0];
  s.turn = turn;
  return s;
}
const scritta = m => [m.from, ...(m.path ?? [m.to])].map(num).join(m.take ? 'x' : '-');
const mosse = s => D.legal(s).map(scritta).sort();
const vai = (s, da, a) => { const m = D.clean(s, { from: q(da), to: q(a) }); assert.ok(m, `${da}-${a}`); D.play(s, m); return s; };

test('posizione iniziale: dodici pezzi a testa, casella scura in basso a destra, comincia il Bianco', () => {
  for (const dealer of [0, 1]) {
    const s = D.create({ g: 'dama', n: 2, opts: {}, dealer }), v = D.view(s, s.turn);
    assert.equal(s.turn, (dealer + 1) % 2);
    assert.equal(v.first, s.turn);
    assert.deepEqual([1, 12, 13, 20, 21, 32].map(n => v.board[q(n)]), ['p', 'p', '', '', 'P', 'P']);
    assert.equal(q(32), 63);
    assert.equal(v.board.filter(x => x === 'P').length, 12);
    assert.equal(v.board.filter(x => x === 'p').length, 12);
    assert.equal(v.legal.length, 7);
    assert.deepEqual(D.view(s, 1 - s.turn).legal, []);
    assert.deepEqual(D.view(s, -1).legal, []);
    assert.equal(v.check, -1);
  }
});

test('la pedina va solo avanti, la dama ovunque ma di una casella', () => {
  assert.deepEqual(mosse(pos('P18 / p1')), ['18-14', '18-13'].sort());
  assert.deepEqual(mosse(pos('P32 / p14', 1)), ['14-18', '14-19']);
  assert.deepEqual(mosse(pos('D18 / p1')), ['18-13', '18-14', '18-21', '18-22']);
});

test('la presa è obbligatoria, la pedina non mangia indietro e non mangia la dama', () => {
  assert.deepEqual(mosse(pos('P22 P32 / p18')), ['22x13']);
  assert.deepEqual(mosse(pos('P14 / p18')), ['14-10', '14-11'], 'indietro no');
  assert.deepEqual(mosse(pos('P22 / d18')), ['22-19'], 'la dama no');
  assert.deepEqual(mosse(pos('D22 / d18')), ['22x13']);
  assert.deepEqual(mosse(pos('D14 / p18')), ['14x21'], 'la dama anche indietro');
  assert.deepEqual(mosse(pos('P22 / p18 p13')), ['22-19'], 'casella dietro occupata');
  assert.deepEqual(mosse(pos('D4 / p11')), ['4-7', '4-8'], 'la dama non vola');
});

test('la presa multipla va finita', () => {
  const s = pos('P30 / p26 p18 p10 p1'), v = mosse(s);
  assert.deepEqual(v, ['30x21x14x5']);
  vai(s, 30, 5);
  assert.deepEqual(s.taken, [['p', 'p', 'p'], []]);
  assert.deepEqual(s.last, { from: q(30), to: q(5), path: [q(21), q(14), q(5)], take: [q(26), q(18), q(10)] });
  assert.deepEqual(s.board.filter(Boolean).sort(), ['P', 'p']);
});

test('precedenza 1: più pezzi possibile, anche con la pedina invece che con la dama', () => {
  assert.deepEqual(mosse(pos('P22 D32 / p18 p10 d28')), ['22x13x6']);
});
test('precedenza 2: a parità di pezzi mangia la dama', () => {
  assert.deepEqual(mosse(pos('P22 D32 / p18 p28')), ['32x23']);
});
test('precedenza 3: a parità, più dame', () => {
  assert.deepEqual(mosse(pos('D22 / p18 d19')), ['22x15']);
  assert.deepEqual(mosse(pos('D22 / d18 p10 d19 d12')), ['22x15x8'], 'due dame meglio di una, anche se tutte e due cominciano con una dama');
});
test('precedenza 4: a parità, dove la dama si incontra prima', () => {
  assert.deepEqual(mosse(pos('D22 / d18 p10 p19 d12')), ['22x13x6']);
  assert.deepEqual(mosse(pos('D22 / p18 d10 d19 p12')), ['22x15x8']);
  assert.deepEqual(mosse(pos('D22 / d18 p10 p19 d11')), ['22x13x6x15x22'], 'stesso giro: nel verso dama, pedina, dama');
});
test('a parità di tutto si sceglie', () => {
  assert.deepEqual(mosse(pos('D22 / d18 d19')), ['22x13', '22x15']);
  assert.deepEqual(mosse(pos('P22 P32 / p18 p28')), ['22x13', '32x23']);
});

test('un pezzo non si salta due volte, ma si può ripassare dalla casella di partenza', () => {
  const s = pos('D22 / p18 p10 p11 p19');
  const v = mosse(s);
  assert.equal(v.length, 2, 'il giro nei due versi');
  assert.ok(v.every(x => x.startsWith('22x') && x.endsWith('x22')));
  assert.equal(D.clean(s, { from: q(22), to: q(22) }), null, 'senza percorso è ambigua');
  for (const m of D.legal(s)) {
    assert.deepEqual(D.clean(s, { from: m.from, to: m.to, path: m.path }), m);
    assert.deepEqual(D.clean(s, { from: m.from, to: m.to, take: m.take }), m);
  }
  D.play(s, D.legal(s)[0]);
  assert.equal(s.board[q(22)], 'D');
  assert.equal(D.result(s).motivo, 'Pezzi finiti');
});

test('la promozione chiude la mossa, anche a metà presa', () => {
  const s = pos('P18 / p14 p6 p5 p24');
  assert.deepEqual(mosse(s), ['18x11x2'], 'una dama potrebbe continuare su 5');
  vai(s, 18, 2);
  assert.equal(s.board[q(2)], 'D');
  assert.equal(s.board[q(5)], 'p');
  assert.equal(s.turn, 1, 'la dama nuova aspetta il prossimo turno');
  const n = pos('D13 / p26', 1);
  vai(n, 26, 30);
  assert.equal(n.board[q(30)], 'd');
});

test('fine: senza pezzi e senza mosse', () => {
  const a = vai(pos('P22 / p18'), 22, 13);
  assert.equal(a.phase, 'over');
  assert.equal(a.turn, -1);
  assert.deepEqual(D.legal(a), []);
  assert.deepEqual(D.result(a), { points: [1, 0], raw: [1, 0], rows: [], motivo: 'Pezzi finiti' });
  const c = vai(pos('P21 P22 P25 / p17'), 22, 18); // la pedina in 17 ha davanti 21, con 26 libera dietro
  assert.equal(c.phase, 'play');
  const d = vai(pos('P21 P26 P31 / p17'), 31, 27);
  assert.equal(d.phase, 'over');
  assert.deepEqual([D.result(d).points, D.result(d).motivo], [[1, 0], 'Nessuna mossa possibile']);
});

test('patta alla terza ripetizione con lo stesso turno', () => {
  const s = pos('D32 / d1');
  const giro = () => { vai(s, 32, 28); vai(s, 1, 5); vai(s, 28, 32); vai(s, 5, 1); };
  giro();
  assert.equal(s.phase, 'play', 'seconda volta');
  vai(s, 32, 28); vai(s, 1, 5); vai(s, 28, 32);
  assert.equal(s.phase, 'play');
  vai(s, 5, 1);
  assert.equal(s.phase, 'over');
  assert.deepEqual(D.result(s), { points: [0.5, 0.5], raw: [0.5, 0.5], rows: [], motivo: 'Posizione ripetuta tre volte' });
});

test('patta dopo quaranta mosse a testa senza prese né mosse di pedina', () => {
  // Due dame girano in tondo, su anelli di 6 e 8 caselle: la stessa posizione torna ogni 24 mosse, quindi mai tre volte.
  const B = [29, 26, 22, 18, 21, 25], N = [6, 11, 15, 20, 16, 12, 7, 3];
  const s = pos('D29 / d6');
  for (let i = 0; i < 40; i++) {
    assert.equal(s.phase, 'play', `mossa ${i + 1}`);
    vai(s, B[i % 6], B[(i + 1) % 6]);
    assert.equal(s.phase, 'play');
    vai(s, N[i % 8], N[(i + 1) % 8]);
  }
  assert.equal(D.result(s).motivo, 'Quaranta mosse senza prese');
  assert.deepEqual(D.result(s).points, [0.5, 0.5]);
  const t = pos('D32 P25 / d1 p4');
  t.quiete = Array(79).fill(0); // una mossa di pedina azzera il conteggio
  vai(t, 25, 21);
  assert.equal(t.phase, 'play');
  assert.deepEqual(t.quiete, []);
});

test('clean: dalla rete può arrivare di tutto', () => {
  const s = inizio(), prima = JSON.stringify(s), ok = D.legal(s)[0];
  const ciclo = {}; ciclo.path = ciclo;
  for (const m of [null, undefined, 0, 7, '', 'ciao', true, [], {}, [ok.from, ok.to], { from: ok.from }, { from: String(ok.from), to: ok.to }, { from: [ok.from], to: [ok.to] },
    { from: NaN, to: NaN }, { from: -1, to: 70 }, { from: 1e9, to: ok.to }, { from: ok.to, to: ok.from }, { from: '__proto__', to: 'constructor' }, ciclo,
    { ...ok, path: 'x' }, { ...ok, path: {} }, { ...ok, path: { length: 1, 0: ok.to } }, { ...ok, path: [ok.to, ok.to] }, { ...ok, path: Array(1e5).fill(ok.to) }, { ...ok, take: [1] }, { ...ok, take: 5 },
    { from: q(9), to: q(13) }]) assert.equal(D.clean(s, m), null, JSON.stringify(m === ciclo ? 'ciclo' : m)?.slice(0, 80));
  assert.deepEqual(D.clean(s, { ...ok, board: [], turn: 1, promo: 'D', t: 'move', call: 'busso' }), ok, 'solo i campi giusti');
  assert.deepEqual(D.clean(s, { ...ok, path: [ok.to], take: [] }), ok);
  assert.equal(JSON.stringify(s), prima);
  D.close(s, 0, 'Abbandono');
  assert.equal(D.clean(s, ok), null);
});

// Generatore ingenuo, scritto da capo su righe e colonne: tutte le sequenze, poi una precedenza alla volta.
function ingenuo(s) {
  const B = Array.from({ length: 8 }, (_, r) => s.board.slice(r * 8, r * 8 + 8)), bianco = s.turn === (s.dealer + 1) % 2;
  const mio = x => x && (x === x.toUpperCase()) === bianco, dama = x => x.toUpperCase() === 'D', dentro = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  let prese = [];
  const semplici = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const io = B[r][c];
    if (!mio(io)) continue;
    const versi = [[-1, -1], [-1, 1], [1, -1], [1, 1]].filter(([dr]) => dama(io) || dr === (bianco ? -1 : 1));
    for (const [dr, dc] of versi) if (dentro(r + dr, c + dc) && !B[r + dr][c + dc]) semplici.push(`${r * 8 + c}>${(r + dr) * 8 + c + dc}`);
    const segui = (y, x, fatti, via) => {
      for (const [dr, dc] of versi) {
        const my = y + dr, mx = x + dc, ay = my + dr, ax = mx + dc;
        if (!dentro(ay, ax)) continue;
        const altro = B[my][mx], arrivo = B[ay][ax];
        if (!altro || mio(altro) || fatti.some(f => f.my === my && f.mx === mx) || (dama(altro) && !dama(io))) continue;
        if (arrivo && !(ay === r && ax === c)) continue; // i pezzi presi restano sulla damiera fino alla fine
        const f = [...fatti, { my, mx, dama: dama(altro) }], v = [...via, ay * 8 + ax];
        prese.push({ dama: dama(io), valori: f.map(z => z.dama), testo: `${r * 8 + c}>${v.join('>')}` });
        segui(ay, ax, f, v);
      }
    };
    segui(r, c, [], []);
  }
  if (!prese.length) return semplici.sort();
  const tieni = f => { const top = Math.max(...prese.map(f)); prese = prese.filter(p => f(p) === top); };
  tieni(p => p.valori.length);
  tieni(p => +p.dama);
  tieni(p => p.valori.filter(Boolean).length);
  for (let i = 0; i < prese[0].valori.length; i++) tieni(p => +p.valori[i]);
  return prese.map(p => p.testo).sort();
}
const testi = s => D.legal(s).map(m => [m.from, ...(m.path ?? [m.to])].join('>')).sort();

test('conteggio dei nodi (perft) uguale al generatore ingenuo', () => {
  const conta = (s, d) => {
    const L = D.legal(s);
    assert.deepEqual(testi(s), ingenuo(s));
    if (d === 1) return L.length;
    return L.reduce((n, m) => { const c = structuredClone(s); D.play(c, m); return n + conta(c, d - 1); }, 0);
  };
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(d => conta(inizio(), d)), [7, 49, 302, 1469, 7361, 36473]);
});

test('posizioni a caso, piene di dame: stesse mosse del generatore ingenuo', () => {
  let prese = 0, doppie = 0;
  for (let k = 0; k < 30000; k++) {
    const s = pos('', k % 2);
    for (let i = 4 + (Math.random() * 16) | 0; i > 0; i--) {
      const n = 1 + (Math.random() * 32) | 0, x = 'PDpd'[(Math.random() * 4) | 0];
      if (!(x === 'P' && n < 5) && !(x === 'p' && n > 28)) s.board[q(n)] = x;
    }
    const L = D.legal(s);
    if (L[0]?.take) { prese++; if (L[0].take.length > 1) doppie++; }
    assert.deepEqual(testi(s), ingenuo(s), s.board.join('.'));
  }
  assert.ok(prese > 5000 && doppie > 1000, `${prese} prese, ${doppie} multiple`);
});

test('partite a caso: invarianti, stato JSON piccolo, moviola identica', () => {
  const motivi = new Set();
  for (let k = 0; k < 150; k++) {
    const m = newMatch({ game: 'dama', n: 2, opts: { target: 1 }, dealer: k % 2 }), visti = [structuredClone(view(m.hand, -1, true))];
    while (!m.over) {
      const h = m.hand, L = D.legal(h);
      assert.ok(L.length && h.phase === 'play' && h.moveNo < 1500);
      assert.ok(playMove(m, JSON.parse(JSON.stringify(L[(Math.random() * L.length) | 0]))));
      assert.deepEqual(JSON.parse(JSON.stringify(h)), h, 'JSON puro');
      assert.equal(h.board.filter(Boolean).length + h.taken.flat().length, 24);
      assert.ok(h.board.every((x, i) => !x || ((i >> 3) + i) % 2 === 0));
      visti.push(structuredClone(view(h, -1, true)));
    }
    assert.ok(JSON.stringify(m.hand).length < 1500);
    const r = m.rounds[0];
    motivi.add(r.result.motivo);
    assert.deepEqual(replay({ ...JSON.parse(JSON.stringify(r)), n: 2, opts: m.opts }), visti);
    assert.equal(r.result.points[0] + r.result.points[1], 1);
    assert.equal(m.winner, r.result.points.indexOf(1));
  }
  assert.ok(motivi.has('Pezzi finiti'));
});

test('resa, tempo e patta d’accordo chiudono la partita', () => {
  for (const [chi, motivo, points] of [[1, 'Abbandono', [0, 1]], [0, 'Tempo scaduto', [1, 0]], [-1, 'Patta d’accordo', [0.5, 0.5]]]) {
    const m = newMatch({ game: 'dama', n: 2, opts: {}, dealer: 0 });
    playMove(m, D.legal(m.hand)[0]);
    chiudi(m, chi, motivo);
    assert.equal(m.over, true);
    assert.equal(m.winner, chi);
    assert.deepEqual([m.hand.phase, m.hand.turn, m.rounds[0].result.motivo, m.rounds[0].result.points], ['over', -1, motivo, points]);
  }
});

test('il bot gioca mosse valide e resta nei limiti di tempo e nodi', () => {
  const s = inizio();
  let lento = 0;
  for (const livello of [1, 2, 3]) for (let k = 0; k < 6; k++) {
    const c = structuredClone(s);
    for (let i = 0; i < 10 + k * 4 && c.phase === 'play'; i++) { const L = D.legal(c); D.play(c, L[(Math.random() * L.length) | 0]); }
    if (c.phase !== 'play') continue;
    const prima = JSON.stringify(c), t = performance.now(), m = choose(c, livello);
    lento = Math.max(lento, performance.now() - t);
    assert.equal(JSON.stringify(c), prima, 'pensare non cambia la partita');
    assert.deepEqual(D.clean(c, m), m);
  }
  assert.ok(lento < 400, `${lento} ms`);
  const { nodi } = D.pensa(s, { ms: 1e6, nodi: 5000, fondo: 40 });
  assert.ok(nodi <= 5000, 'il tetto dei nodi basta anche se l’orologio è fermo');
  const finale = pos('D32 D28 D19 / d1 d5');
  assert.ok(D.pensa(finale, { ms: 1e6, nodi: 70000, fondo: 40 }).valore > 200);
});

test('il bot accetta la patta solo se non sta meglio, e non all’inizio', () => {
  assert.equal(D.accetta(inizio(), 0), false);
  assert.equal(D.accetta(inizio(), 1), false);
  const avanti = turn => Object.assign(pos('D18 D19 P29 / d4', turn), { moveNo: 60 });
  for (const turn of [0, 1]) {
    assert.equal(D.accetta(avanti(turn), 0), false, 'chi vince continua');
    assert.equal(D.accetta(avanti(turn), 1), true, 'chi perde accetta');
  }
  const pari = Object.assign(pos('D32 / d1'), { moveNo: 60 });
  assert.equal(D.accetta(pari, 0), true);
  assert.equal(D.accetta(pari, 1), true);
  D.close(pari, -1, 'Patta d’accordo');
  assert.equal(D.accetta(pari, 0), false);
});

test('il livello 3 batte il livello 1 in modo netto', { timeout: 60000 }, () => {
  let punti = 0;
  const partite = 6;
  for (let k = 0; k < partite; k++) {
    const m = newMatch({ game: 'dama', n: 2, opts: {}, dealer: k % 2 });
    while (!m.over) assert.ok(playMove(m, choose(m.hand, m.hand.turn === 0 ? 3 : 1)));
    punti += m.scores[0];
  }
  assert.ok(punti >= partite - 1, `${punti} su ${partite}`);
});

test('in sala: partita intera col bot', async () => {
  const s = await open();
  try {
    const a = await s.client('Anna');
    a.auto = true;
    await a.ask('create', { game: 'dama', n: 2, opts: { level: 2, clock: 5 }, now: true });
    const t = await a.until(c => c.table?.status === 'done' && c.table, 18000, 'fine partita');
    assert.equal(t.hand.phase, 'over');
    assert.equal(t.hand.board.length, 64);
  } finally { await s.close(); }
});

async function coppia(opts = {}, speed = 1) {
  const s = await open(':memory:', speed), a = await s.client('Anna'), b = await s.client('Bruno');
  const id = await a.ask('create', { game: 'dama', n: 2, opts });
  await b.ask('join', { table: id });
  if (a.table?.status !== 'play') await a.ask('start').catch(() => {});
  await a.until(c => c.table?.status === 'play', 5000, 'inizio');
  await b.until(c => c.table?.status === 'play', 5000, 'inizio');
  const fine = () => a.until(c => c.table.status === 'done' && c.table, 8000, 'fine');
  const chi = () => [a, b][a.table.hand.turn];
  return { s, a, b, fine, chi };
}

test('in sala: due persone, mosse sbagliate rifiutate, partita fino in fondo', async () => {
  const { s, a, b, fine, chi } = await coppia({}, 0.004);
  try {
    const c = chi(), altro = c === a ? b : a;
    await assert.rejects(altro.ask('move', { from: q(21), to: q(17) }), /Non tocca a te/);
    await assert.rejects(c.ask('move', { from: q(1), to: q(5) }), /non si può fare/);
    await assert.rejects(c.ask('move', { path: 'x' }), /non si può fare/);
    a.auto = b.auto = true;
    a.act(); b.act();
    const t = await fine();
    assert.ok(t.saved);
  } finally { await s.close(); }
});

test('in sala: patta d’accordo, resa e tempo scaduto', async () => {
  for (const come of ['patta', 'resa', 'tempo']) {
    const { s, a, b, fine } = await coppia(come === 'tempo' ? { clock: 5 } : {}, come === 'tempo' ? 0.001 : 1);
    try {
      const tocca = a.table.hand.turn;
      if (come === 'patta') {
        await a.ask('patta');
        await b.until(c => c.table.hand.patta === 0, 5000, 'offerta');
        await b.ask('patta');
      } else if (come === 'resa') await b.ask('resa');
      // e per il tempo nessuno muove: cinque minuti accelerati
      await fine();
      const m = s.baretto.tables.values().next().value.match;
      assert.equal(m.rounds[0].result.motivo, { patta: 'Patta d’accordo', resa: 'Abbandono', tempo: 'Tempo scaduto' }[come]);
      assert.equal(m.winner, { patta: -1, resa: 0, tempo: 1 - tocca }[come]);
    } finally { await s.close(); }
  }
});
