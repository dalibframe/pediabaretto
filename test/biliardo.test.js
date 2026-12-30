// Biliardo: fisica, regole della palla 8, bot, moviola e una partita vera sul server.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../src/biliardo.js';
import { newMatch, playMove, advance, startHand, chiudi, view, replay } from '../src/match.js';
import { colpo } from '../src/caratteri.js';
import { award } from '../src/badges.js';
import * as P from '../public/bilie.js';
import { open } from './aiuto.js';

const vuoto = (...b) => { const t = Array(16).fill(null); for (const [i, x, y] of b) t[i] = [x, y]; return t; };
// Un tavolo preparato, dopo la spaccata: tocca al posto 0.
const tavolo = (bilie, altro = {}, opts = {}) => Object.assign(B.create({ opts, dealer: 1 }), { bilie, spacca: false, mano: null, ...altro });
const verso = (da, a) => [a[0] - da[0], a[1] - da[1]];
const tira = (s, m) => { const c = B.clean(s, m); assert.ok(c, 'tiro non valido'); B.play(s, c); const { last } = s; B.advance(s); return last; };
const LONTANE = [[12, 3000, 9000], [13, 22000, 9000]], MIE = ['piene', 'mezze'];

test('le misure del browser sono quelle del server', () => {
  assert.deepEqual([P.W, P.H, P.R, P.CUCINA], [B.W, B.H, B.R, B.CUCINA]);
  B.BUCHE.forEach((b, i) => assert.deepEqual([Math.round(b.mx * 1e4), Math.round(b.my * 1e4)], P.BUCHE[i]));
});

test('fisica: segue, si ferma, torna indietro; l’effetto cambia la sponda', () => {
  const urto = ey => B.simula(vuoto([0, 9000, 5000], [1, 12000, 5000]), { mira: [1, 0], forza: 30, effetto: [0, ey] }).bilie[0]?.[0];
  assert.ok(urto(8) > urto(0) + 1000 && urto(0) > urto(-8) + 1000 && urto(-8) < 11000, `${urto(8)} ${urto(0)} ${urto(-8)}`);
  const sponda = ex => B.simula(vuoto([0, 8000, 3000]), { mira: [0, 1], forza: 22, effetto: [ex, 0] }).bilie[0][0];
  assert.ok(sponda(8) < 7900 && sponda(0) === 8000 && sponda(-8) > 8100); // chi tira verso il basso ha la destra a sinistra dello schermo
});

test('fisica: le bilie restano sul tavolo, non si sovrappongono, e i conti sono sempre gli stessi', () => {
  for (let k = 0; k < 60; k++) {
    const s = B.create({}), m = { mira: [1000, Math.round((Math.random() - 0.5) * 300)], forza: 40 + k, effetto: [k % 7 - 3, k % 5 - 2] };
    const a = B.simula(s.bilie, m, true), b = B.simula(JSON.parse(JSON.stringify(s.bilie)), m);
    assert.deepEqual(a.bilie, b.bilie);
    assert.ok(a.ms < 20000);
    a.bilie.forEach((p, i) => {
      assert.equal(!p, a.buche.some(x => x[0] === i));
      if (!p) return;
      assert.ok(p[0] > -400 && p[0] < B.W + 400 && p[1] > -400 && p[1] < B.H + 400, `${i}: ${p}`);
      for (let j = 0; j < i; j++) if (a.bilie[j]) assert.ok(Math.hypot(p[0] - a.bilie[j][0], p[1] - a.bilie[j][1]) > 2 * B.R - 12, `${i} su ${j}`);
    });
    for (const [i, via] of Object.entries(a.vie)) { // le vie finiscono dove dicono le bilie, coi tempi in ordine
      assert.equal(via.length % 5, 0);
      for (let q = 5; q < via.length; q += 5) assert.ok(via[q] > via[q - 5]);
      if (a.bilie[i]) assert.ok(Math.hypot(via.at(-4) - a.bilie[i][0], via.at(-3) - a.bilie[i][1]) <= 2);
    }
  }
});

test('il triangolo: la 8 in mezzo, piene e mezze agli angoli, tutte dentro', () => {
  for (let k = 0; k < 200; k++) {
    const d = B.mescola();
    assert.deepEqual(d.slice(0, 15).sort((a, b) => a - b), Array.from({ length: 15 }, (_, i) => i + 1));
    assert.equal(d[4], 8);
    assert.notEqual(B.gruppo(d[10]), B.gruppo(d[14]));
  }
});

test('i tiri sbagliati si rifiutano', () => {
  const s = B.create({}), ok = { mira: [1, 0], forza: 50 };
  assert.ok(B.clean(s, ok));
  for (const m of [null, {}, { ...ok, mira: [0, 0] }, { ...ok, mira: [1.5, 0] }, { ...ok, mira: ['1', 0] }, { ...ok, mira: [1, 0, 0] }, { ...ok, mira: [1e9, 0] }, { ...ok, forza: 0 }, { ...ok, forza: 101 }, { ...ok, forza: NaN },
    { ...ok, effetto: [9, 9] }, { ...ok, effetto: 3 }, { ...ok, bianca: [B.CUCINA + 1, 6000] }, { ...ok, bianca: [0, 0] }]) assert.equal(B.clean(s, m), null, JSON.stringify(m));
  assert.deepEqual(Object.keys(B.clean(s, { ...ok, esito: { buche: [[8, 0, 0]] }, altro: 1 })), ['mira', 'forza']); // l'esito lo decide il server
  const t = tavolo(vuoto([0, 5000, 5000], [1, 9000, 5000], [8, 20000, 3000]));
  assert.equal(B.clean(t, { ...ok, bianca: [6000, 6000] }), null); // non ha la bianca in mano
  t.mano = 'ovunque';
  assert.ok(B.clean(t, { ...ok, bianca: [20000, 9000] }));
  assert.equal(B.clean(t, { ...ok, bianca: [9100, 5000] }), null); // sopra un'altra
});

test('regole: chi imbuca prende il gruppo e continua, chi sbaglia passa', () => {
  const s = tavolo(vuoto([0, 3000, 3000], [2, 1800, 1800], [8, 20000, 3000], ...LONTANE));
  let l = tira(s, { mira: [-1, -1], forza: 25 });
  assert.deepEqual([l.buche.map(b => b[0]), l.nuovo, l.fallo], [[2], 'piene', null]);
  assert.deepEqual([s.gruppi, s.turn, s.mano], [MIE, 0, null]);
  s.bilie = vuoto([0, 5000, 6000], [3, 9000, 6000], [8, 20000, 3000], ...LONTANE);
  l = tira(s, { mira: [1, 0], forza: 60 });
  assert.deepEqual([l.fallo, l.buche.length, s.turn, s.mano], [null, 0, 1, null]);
});

test('regole: i falli danno la bianca in mano all’altro', () => {
  const base = () => vuoto([0, 5000, 6000], [3, 9000, 6000], [8, 8000, 3000], ...LONTANE), caso = (bilie, mira, forza, altro) => { const s = tavolo(bilie, { gruppi: MIE, ...altro }), l = tira(s, { mira, forza }); return [l.fallo, s.turn, s.mano]; };
  assert.deepEqual(caso(base(), [-1, 0], 10), ['Non ha toccato niente', 1, 'ovunque']);
  assert.deepEqual(caso(base(), verso([5000, 6000], [8000, 3000]), 30), ['Ha toccato prima la 8', 1, 'ovunque']);
  assert.deepEqual(caso(base(), verso([5000, 6000], [3000, 9000]), 30), ['Ha toccato prima una bilia sbagliata', 1, 'ovunque']);
  assert.deepEqual(caso(base(), [1, 0], 14), ['Nessuna sponda dopo il tocco', 1, 'ovunque']);
  const s = tavolo(vuoto([0, 2000, 2000], [3, 9000, 6000], [8, 9000, 3000]), { gruppi: MIE }), l = tira(s, { mira: [-1, -1], forza: 20 });
  assert.equal(l.fallo, 'Bianca in buca');
  assert.ok(s.bilie[0], 'la bianca torna sul tavolo');
  const debole = B.create({ dealer: 1 });
  assert.equal(tira(debole, { mira: [1, 0], forza: 20 }).fallo, 'Spaccata troppo debole');
});

test('regole: la 8 fa vincere alla fine, e perdere prima', () => {
  const otto = (altre, m, altro, opts) => { const s = tavolo(vuoto([0, 3000, 3000], [8, 1800, 1800], ...altre, ...LONTANE), { gruppi: MIE, ...altro }, opts); tira(s, { mira: [-1, -1], forza: 22, effetto: [0, -3], ...m }); assert.equal(s.phase, 'over'); return [s.esito.winner, s.esito.motivo]; };
  assert.deepEqual(otto([]), [0, 'La 8 in buca']);
  assert.deepEqual(otto([[3, 9000, 6000]]), [1, 'La 8 in buca troppo presto']);
  assert.deepEqual(otto([], { buca: 0 }, {}, { dichiara: true }), [0, 'La 8 in buca']);
  assert.deepEqual(otto([], { buca: 5 }, {}, { dichiara: true }), [1, 'La 8 nella buca sbagliata']);
  const s = tavolo(vuoto([0, 3000, 3000], [8, 1800, 1800]), { gruppi: MIE }, { dichiara: true });
  assert.equal(B.clean(s, { mira: [1, 0], forza: 20 }), null); // prima la buca
  assert.ok(view(s, 0).dichiara);
});

test('la 8 che cade spaccando torna sul tavolo', () => {
  const s = tavolo(vuoto([0, 3000, 3000], [8, 1800, 1800], [1, 19050, 6350], ...LONTANE), { spacca: true, mano: 'cucina' });
  tira(s, { mira: [-1, -1], forza: 22, effetto: [0, -3] });
  assert.deepEqual([s.phase, s.turn, s.spacca], ['play', 0, false]);
  assert.ok(s.bilie[8] && Math.hypot(s.bilie[8][0] - 19050, s.bilie[8][1] - 6350) >= 2 * B.R); // il suo punto è occupato: si mette accanto
});

test('partite intere coi bot, tutti i livelli, e la moviola finisce uguale', () => {
  for (const [level, target, dichiara] of [[1, 1, false], [2, 2, true], [3, 1, true]]) {
    const m = newMatch({ game: 'biliardo', n: 2, opts: { target, dichiara } });
    for (let k = 0; !m.over; k++) {
      assert.ok(k < 3000, 'non finisce mai');
      if (m.hand.phase === 'over') { assert.deepEqual(m.hand.dealer, m.dealer); startHand(m); }
      else if (m.hand.phase === 'collect') { assert.ok(m.hand.pausa > 1000 && m.hand.pausa < 25000); advance(m); } else assert.ok(playMove(m, B.choose(m.hand, level, 0.5)));
    }
    assert.equal(m.scores[m.winner], target);
    for (const r of JSON.parse(JSON.stringify(m.rounds))) {
      const f = replay({ ...r, n: 2, opts: m.opts });
      assert.equal(f.at(-1).phase, 'over');
      assert.equal(f.at(-1).esito.motivo, r.result.motivo);
      assert.ok(JSON.stringify(r).length < 60000);
    }
    assert.deepEqual(replay({ ...m.rounds.at(-1), n: 2, opts: m.opts }).at(-1), structuredClone(view(m.hand, -1)));
  }
});

test('moviola: vale l’esito scritto, anche se la fisica un giorno cambia', () => {
  const m = newMatch({ game: 'biliardo', n: 2, opts: { target: 1 }, dealer: 1 });
  playMove(m, { mira: [1, 0], forza: 95 });
  const r = JSON.parse(JSON.stringify(m.rounds[0])), { esito } = r.moves[0];
  esito.buche = [[3, 0, 900], [5, 4, 1200]]; esito.bilie[3] = esito.bilie[5] = null; esito.bilie[0] = [4000, 4000];
  const [, tiro, dopo] = replay({ ...r, n: 2, opts: m.opts });
  assert.deepEqual([dopo.bilie[0], dopo.bilie[3], dopo.bilie[5]], [[4000, 4000], null, null]);
  assert.deepEqual(tiro.last.vie[0].slice(-4, -2), [4000, 4000]);
});

test('resa, commenti e medaglie', () => {
  const m = newMatch({ game: 'biliardo', n: 2, opts: { target: 1 } });
  chiudi(m, 1, 'Abbandono');
  assert.deepEqual([m.over, m.winner, m.rounds[0].result.motivo], [true, 1, 'Abbandono']);
  const h = { g: 'biliardo', n: 2, phase: 'play', turn: 1, fila: 0, last: { seat: 0, fallo: 'Bianca in buca', prese: 0 } };
  assert.deepEqual(colpo(h), { chi: 1, vittima: 0 });
  assert.equal(colpo({ ...h, phase: 'collect' }), null); // a bilie in movimento si tace
  assert.equal(colpo({ ...h, last: { seat: 0, fallo: null, prese: 1 } }), null);
  assert.deepEqual(colpo({ ...h, turn: 0, fila: 3, last: { seat: 0, fallo: null, prese: 1 } }), { chi: 0, vittima: 1 });
  const s = tavolo(vuoto([0, 3000, 3000], [8, 1800, 1800]), { serie: [6, 1], messe: [7, 1] });
  B.close(s, 0, 'La 8 in buca');
  const prese = [], store = { profile: () => ({ streak: { won: true, count: 1 }, games: [] }), award: (_, k) => prese.push(k) };
  award(store, { game: 'biliardo', n: 2, winner: 0, scores: [1, 0], target: 1, rounds: [{ g: 'biliardo', result: { ...B.result(s), scores: [1, 0] } }], seats: [{ pid: 1, team: 0 }, { pid: 2, team: 1 }] }, 0);
  assert.ok(prese.includes('stecca') && prese.includes('ferma'));
});

test('server: due giocatori fino in fondo, con lo stesso tavolo davanti', async () => {
  const s = await open(':memory:', 0.002);
  try {
    const a = await s.client('Ada'), b = await s.client('Bruno'), id = await a.ask('create', { game: 'biliardo', n: 2, opts: { target: 1 } });
    await b.ask('join', { table: id });
    await a.ask('start');
    let tiri = 0;
    while (true) {
      await a.until(() => a.table.status === 'done' || a.table.hand?.phase === 'play');
      if (a.table.status === 'done') break;
      const n = a.table.hand.moveNo;
      await b.until(() => b.table.hand?.moveNo === n && b.table.hand.phase === 'play');
      assert.deepEqual(a.table.hand, b.table.hand);
      const [chi, altro] = a.table.hand.turn === a.table.me ? [a, b] : [b, a], m = B.choose({ ...chi.table.hand, opts: chi.table.opts }, 3);
      if (!tiri++) {
        await assert.rejects(altro.ask('move', m), /Non tocca a te/);
        await assert.rejects(chi.ask('move', { ...m, forza: 500 }), /non si può fare/);
        await assert.rejects(chi.ask('patta'), /Ora non si può/);
      }
      await chi.ask('move', m);
      await a.until(() => a.table.status === 'done' || a.table.hand.moveNo > n);
    }
    assert.ok(a.table.result.motivo && a.table.winner >= 0 && a.table.saved.ranked);
    const r = await a.ask('replay', { match: a.table.saved.id, round: 0 });
    assert.equal(r.frames.at(-1).phase, 'over');
    await a.ask('ready'); await b.ask('ready');
    await a.until(() => a.table.status === 'play' && a.table.hand.moveNo === 0);
    await b.ask('resa');
    await a.until(() => a.table.status === 'done');
    assert.deepEqual([a.table.winner, a.table.result.motivo], [a.table.me, 'Abbandono']);
  } finally { await s.close(); }
});
