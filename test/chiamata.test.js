// Briscola chiamata in cinque: asta, socio segreto, punti, bot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { card } from '../src/cards.js';
import { newMatch, startHand, playMove, advance, view, replay, legal } from '../src/match.js';
import * as C from '../src/chiamata.js';
import { choose, callFor } from '../src/bot.js';
import { open } from './aiuto.js';

const sum = a => a.reduce((x, y) => x + y, 0), pick = a => a[(Math.random() * a.length) | 0];
const nuova = (opts = {}, dealer = 4) => newMatch({ game: 'chiamata', n: 5, opts: { target: 3, ...opts }, dealer });
const gioca = (m, ...mosse) => mosse.forEach(x => assert.ok(playMove(m, x), JSON.stringify(x)));
const passo = { passo: true };
// Porta la smazzata in fondo; `scegli` decide le mosse, `guarda` vede ogni stato.
function finisci(m, scegli = h => pick(legal(h)), guarda = () => {}) {
  for (guarda(m.hand); m.hand.phase !== 'over'; guarda(m.hand)) if (m.hand.phase === 'collect') advance(m); else assert.ok(playMove(m, scegli(m.hand)));
}

test('chiamata: si dà tutto, l’asta scende e chi passa è fuori', () => {
  const m = nuova(), h = m.hand;
  assert.deepEqual(h.hands.map(x => x.length), [8, 8, 8, 8, 8]);
  assert.equal(new Set(h.hands.flat()).size, 40);
  assert.deepEqual([h.phase, h.turn], ['asta', 0]);
  assert.equal(legal(h).length, 11);
  gioca(m, { chiama: 3 });
  for (const no of [{ chiama: 1 }, { chiama: 3 }, { chiama: '2' }, { chiama: 11 }, {}, null, 7, { card: h.hands[1][0] }, { seme: 0 }, { passo: 1 }]) assert.equal(playMove(m, no), false);
  gioca(m, passo, { chiama: 10 }, passo, { chiama: 7 });
  assert.equal(h.turn, 0);
  gioca(m, { chiama: 6 });
  assert.equal(h.turn, 2, 'chi ha passato non parla più');
  gioca(m, passo, passo);
  assert.deepEqual([h.phase, h.turn, h.caller, h.rank], ['seme', 0, 0, 6]);
  assert.equal(playMove(m, { seme: 4 }), false);
  gioca(m, { seme: 2 });
  assert.deepEqual([h.phase, h.turn, h.called, h.trump], ['play', 0, card(2, 6), 2]);
  assert.equal(playMove(m, { card: h.hands[1][0] }), false);
});

test('chiamata: il due chiude l’asta, e se passano in quattro il mazziere deve chiamare', () => {
  let m = nuova({}, 1);
  gioca(m, { chiama: 2 });
  assert.deepEqual([m.hand.phase, m.hand.turn], ['seme', 2]);
  gioca(m, { seme: 0 });
  assert.equal(m.hand.turn, 2, 'apre il primo di mano');
  m = nuova({}, 2);
  gioca(m, passo, passo, passo, passo);
  assert.equal(m.hand.turn, 2);
  assert.equal(playMove(m, passo), false);
  assert.ok(legal(m.hand).every(x => x.chiama));
  gioca(m, { chiama: 10 });
  assert.deepEqual([m.hand.phase, m.hand.caller], ['seme', 2]);
});

test('chiamata: punti con il socio e da soli, 61 per vincere', () => {
  const prese = (...won) => ({ caller: 1, mate: 3, called: 0, won });
  const tutte = Array.from({ length: 40 }, (_, i) => i);
  const sessanta = [...[0, 1, 2, 3].map(s => card(s, 1)), card(0, 3), card(0, 10), card(0, 8)], altre = tutte.filter(c => !sessanta.includes(c)); // 44 + 10 + 4 + 2
  let r = C.result(prese(altre, sessanta.slice(0, 3), [], sessanta.slice(3), []));
  assert.deepEqual([r.chiamata.presi, r.points], [60, [1, -2, 1, -1, 1]]);
  r = C.result(prese(altre.filter(c => c !== card(1, 8)), [...sessanta, card(1, 8)], [], [], []));
  assert.deepEqual([r.chiamata.presi, r.points], [62, [-1, 2, -1, 1, -1]]);
  assert.deepEqual(C.result({ ...prese([], tutte, [], [], []), mate: 1 }).points, [-1, 4, -1, -1, -1]);
  assert.deepEqual(C.result({ ...prese(tutte, [], [], [], []), mate: 1 }).points, [1, -4, 1, 1, 1]);
});

test('chiamata: 300 partite casuali, somme giuste e moviola identica', () => {
  let sotto = 0, soli = 0, oltre = 0;
  for (let k = 0; k < 300; k++) {
    const m = nuova({}, k % 5);
    while (true) {
      const foto = [];
      finisci(m, undefined, h => foto.push(structuredClone(view(h, -1, true))));
      const { result: r, ...giro } = m.rounds.at(-1), h = m.hand;
      assert.equal(sum(r.raw), 120);
      assert.equal(sum(r.points), 0);
      assert.equal(sum(m.scores), 0);
      assert.equal(new Set(h.won.flat()).size, 40);
      assert.equal(h.trickNo, 8);
      soli += r.chiamata.caller === r.chiamata.mate;
      assert.deepEqual(replay({ ...giro, n: 5, opts: m.opts }), foto);
      assert.deepEqual(JSON.parse(JSON.stringify(h)), h);
      if (m.over) break;
      startHand(m);
    }
    sotto += Math.min(...m.scores) < 0;
    oltre += m.handNo > 3;
    assert.equal(m.scores.filter(x => x === Math.max(...m.scores)).length, 1);
    assert.equal(m.winner, m.scores.indexOf(Math.max(...m.scores)));
    assert.ok(m.handNo >= 3);
  }
  assert.ok(sotto && soli && oltre, 'capitano punti sotto zero, partite da soli e spareggi');
});

test('chiamata: la vista di ognuno resta uguale chiunque abbia la carta chiamata', () => {
  let prove = 0;
  for (let k = 0; k < 80; k++) {
    const m = nuova({}, k % 5);
    finisci(m, undefined, h => {
      for (let v = -1; v < 5; v++) {
        const io = view(h, v);
        assert.deepEqual(io.open, [null, null, null, null, null]);
        assert.deepEqual(io.hand.slice().sort(), v < 0 ? [] : h.hands[v].slice().sort());
        assert.deepEqual(Object.keys(io).sort(), ['bids', 'called', 'caller', 'counts', 'dealer', 'deck', 'drawn', 'g', 'hand', 'last', 'legal', 'mate', 'n', 'open', 'patta', 'phase', 'rank', 'trick', 'trickNo', 'trump', 'turn', 'winner', 'won']);
      }
      const uscita = h.called >= 0 && !h.hands.some(x => x.includes(h.called));
      if (h.called < 0 || !uscita) assert.equal(h.mate, -1);
      if (h.called < 0 || uscita) return;
      const chi = h.hands.findIndex(x => x.includes(h.called));
      // Si scambia la carta chiamata con una di ogni altro posto: chi non è coinvolto non deve notare niente.
      for (let altro = 0; altro < 5; altro++) {
        if (altro === chi || !h.hands[altro].length) continue;
        const s = structuredClone(h), c = pick(s.hands[altro]);
        s.hands[altro][s.hands[altro].indexOf(c)] = h.called;
        s.hands[chi][s.hands[chi].indexOf(h.called)] = c;
        for (let v = -1; v < 5; v++) if (v !== chi && v !== altro) { assert.deepEqual(view(s, v), view(h, v)); prove++; }
      }
    });
    assert.equal(view(m.hand, -1).mate, m.rounds[0].result.chiamata.mate, 'a carta uscita si vede');
  }
  assert.ok(prove > 5000);
});

test('chiamata: il bot non sbircia, a nessun livello', () => {
  for (const level of [1, 1, 1, 2, 2, 3]) {
    const m = nuova();
    finisci(m, h => {
      // Gli si nascondono le mani degli altri: se le guardasse, qui giocherebbe carte che non esistono o si romperebbe.
      const cieco = structuredClone(h);
      cieco.hands = cieco.hands.map((x, i) => (i === h.turn ? x : new Proxy(x, { get: (o, k) => (k === 'length' ? o.length : assert.fail(`ha guardato ${String(k)}`)) })));
      const mossa = choose(cieco, level);
      assert.equal(callFor(h, mossa), undefined);
      return mossa;
    });
  }
});

test('chiamata: i mondi immaginati sono possibili e il socio è un’ipotesi', () => {
  const m = nuova(), soci = new Set();
  gioca(m, { chiama: 2 });
  const h = m.hand, su = [0, 1, 2, 3].find(x => !h.hands[0].includes(card(x, 2)));
  if (su == null) return;
  gioca(m, { seme: su });
  finisci(m, x => {
    const w = C.imagine(x, x.turn);
    assert.deepEqual(w.hands.flat().sort(), x.hands.flat().sort());
    assert.deepEqual(w.hands.map(y => y.length), x.hands.map(y => y.length));
    assert.deepEqual(w.hands[x.turn].slice().sort(), x.hands[x.turn].slice().sort());
    if (x.mate < 0) assert.ok(w.hands[w.socio].includes(x.called)); else assert.equal(w.socio, x.mate);
    if (x.trickNo === 0 && x.turn === 0) for (let i = 0; i < 200; i++) soci.add(C.imagine(x, 0).socio);
    return pick(legal(x));
  });
  assert.deepEqual([...soci].sort(), [1, 2, 3, 4]);
});

test('chiamata: i bot svegli battono quelli tranquilli, entro i tempi', () => {
  let forte = 0;
  const tempi = { 1: [], 2: [], 3: [] }, K = 400;
  for (let k = 0; k < K; k++) {
    const m = nuova({}, k % 5), chi = ((k / 5) | 0) % 5;
    finisci(m, h => choose(h, h.turn === chi ? 2 : 1));
    forte += m.rounds[0].result.points[chi];
  }
  assert.ok(forte > 0, `punti ${forte}`);
  for (const level of [1, 2, 3]) {
    const m = nuova();
    finisci(m, h => { const da = performance.now(), x = choose(h, level); tempi[level].push(performance.now() - da); return x; });
  }
  const mediana = a => a.sort((x, y) => x - y)[a.length >> 1];
  assert.ok(mediana(tempi[2]) < 40 && mediana(tempi[3]) < 150, `${mediana(tempi[2])} e ${mediana(tempi[3])} ms`);
});

test('chiamata: se l’orologio è fermo il bot si ferma da solo', () => {
  const vero = performance.now, da = Date.now();
  performance.now = () => 0;
  try { finisci(nuova(), h => choose(h, 3)); } finally { performance.now = vero; }
  assert.ok(Date.now() - da < 9000);
});

const NOMI = ['Ada', 'Bruno', 'Carla', 'Dino', 'Elsa'];
async function tavolo(s, opts, quanti = 5) {
  const cs = [];
  for (const nome of NOMI.slice(0, quanti)) cs.push(await s.client(nome));
  const id = await cs[0].ask('create', { game: 'chiamata', n: 5, opts });
  for (const c of cs.slice(1)) await c.ask('join', { table: id });
  return { cs, id };
}
const fine = c => c.until(() => c.table?.status === 'done', 15000, 'fine partita');

test('chiamata: cinque umani e uno spettatore attraverso la sala, il segreto regge', async () => {
  const s = await open(), { cs, id } = await tavolo(s, { target: 3 }), x = await s.client('Franco');
  await x.ask('watch', { table: id });
  cs.forEach(c => { c.auto = true; });
  await cs[0].ask('start');
  await Promise.all([...cs, x].map(fine));
  let coperte = 0;
  for (const c of [...cs, x]) for (const { data: t } of c.events.filter(e => e.ev === 'table' && e.data.hand)) {
    const h = t.hand, viste = [...h.trick, ...(h.last?.cards ?? [])].map(k => k.card);
    assert.ok(!/"(hands|indizi|socio)"/.test(JSON.stringify(t)));
    assert.deepEqual(h.open, [null, null, null, null, null]);
    if (t.status === 'play') assert.equal(t.result, null);
    if (h.mate < 0) { coperte++; assert.ok(!viste.includes(h.called) || h.called < 0); }
  }
  assert.ok(coperte > 50);
  const [m] = await cs[0].ask('history', {});
  assert.equal(m.ranked, true);
  assert.equal(sum(m.scores), 0);
  assert.ok(Math.abs(sum(m.seats.map(p => p.delta))) <= 2);
  assert.ok(m.seats[m.winner].delta > 0);
  const r = await cs[1].ask('replay', { match: m.id, round: 0 });
  assert.equal(r.frames[0].phase, 'asta');
  assert.equal(r.frames.at(-1).phase, 'over');
  assert.deepEqual(r.frames[0].open.map(o => o.length), [8, 8, 8, 8, 8]);
  await s.close();
});

test('chiamata: uno si alza a metà e la partita finisce con un bot al suo posto', async () => {
  const s = await open(), { cs, id } = await tavolo(s, { target: 3, level: 1 });
  await cs[0].ask('start');
  const h = s.baretto.tables.get(id).match.hand;
  while (h.turn) await cs[h.turn].ask('move', { passo: true }); // gli altri passano finché non tocca a lui parlare
  assert.equal(h.phase, 'asta');
  await cs[0].ask('leave', { table: id });
  cs.slice(1).forEach(c => { c.auto = true; c.act(); });
  await fine(cs[1]);
  const [m] = await cs[1].ask('history', {});
  assert.deepEqual([m.forfeit, m.seats[0].left, m.scores.length], [false, true, 5]);
  await s.close();
});

test('chiamata: se scade il tempo o cade la linea nell’asta decide il bot', async () => {
  for (const come of ['tempo', 'linea']) {
    const s = await open(), { cs } = await tavolo(s, { target: 3, timer: 30, level: 1 });
    cs.slice(1).forEach(c => { c.auto = true; });
    await cs[0].ask('start');
    if (come === 'linea') cs[0].ws.close();
    await cs[1].until(() => cs[1].table?.hand?.bids.some(b => b.seat === 0) || cs[1].table?.hand?.phase === 'play' || cs[1].table?.hand?.trickNo > 0);
    await cs[1].until(() => cs[1].table?.status !== 'play', 15000, 'fine smazzata');
    assert.equal(sum(cs[1].table.result.points), 0);
    await s.close();
  }
});
