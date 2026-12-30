import test from 'node:test';
import assert from 'node:assert/strict';
import { Baretto } from '../src/baretto.js';
import { TIPI, LANCI, tipoDi, colpo } from '../src/caratteri.js';
import { choose } from '../src/bot.js';
import { newMatch, playMove, advance, startHand } from '../src/match.js';
import { VOLTI } from '../public/facce.js';

// lanci.js è del browser: qui bastano tre finte
Object.assign(globalThis, { localStorage: { getItem: () => null }, addEventListener() {}, matchMedia: () => ({}) });
const { COSE } = await import('../public/lanci.js');

test('ogni bot ha il suo carattere, la sua faccia e tutte le sue battute', () => {
  assert.deepEqual(TIPI.map(x => x.name), Object.keys(VOLTI)); // l'ordine dà anche la faccia di riserva
  for (const x of TIPI) {
    assert.ok(Math.abs(x.indole) <= 1 && x.ritmo > 0.5 && x.ritmo < 1.6 && x.permaloso >= 0 && x.permaloso <= 1, x.name);
    for (const k of ['ciao', 'colpo', 'botta', 'vinco', 'perdo', 'male', 'bene']) assert.ok(x.dice[k].length >= 2 && x.dice[k].every(b => b.length <= 60), `${x.name}: ${k}`);
  }
  assert.deepEqual(Object.keys(LANCI), Object.keys(COSE));
  for (const [k, x] of Object.entries(COSE)) assert.equal(x.bene, LANCI[k], k);
});

test('i colpi da commentare: scope, carichi presi, scacchi', () => {
  const scopa = { g: 'scopa', n: 2, phase: 'collect', pending: { seat: 1, card: 14, take: [4], scopa: true } };
  assert.deepEqual(colpo(scopa), { chi: 1, vittima: 0 });
  assert.equal(colpo({ ...scopa, pending: { ...scopa.pending, scopa: false } }), null);
  assert.deepEqual(colpo({ ...scopa, pending: { seat: 0, card: 16, take: [6], scopa: false } }), { chi: 0, vittima: 1 }); // settebello
  const presa = { g: 'briscola', n: 4, phase: 'collect', winner: 0, trick: [{ seat: 0, card: 9 }, { seat: 1, card: 0 }, { seat: 2, card: 3 }, { seat: 3, card: 4 }] };
  assert.deepEqual(colpo(presa), { chi: 0, vittima: 1 });
  assert.deepEqual(colpo({ ...presa, trick: [{ seat: 0, card: 9 }, { seat: 2, card: 0 }] }), { chi: 0, vittima: -1 }); // l'asso è del compagno
  assert.equal(colpo({ ...presa, trick: [{ seat: 0, card: 0 }, { seat: 1, card: 3 }] }), null); // l'asso è di chi prende
  assert.deepEqual(colpo({ g: 'scacchi', n: 2, phase: 'play', turn: 1, check: 1, last: { from: 1, to: 2 }, presi: ['', ''] }), { chi: 0, vittima: 1 });
  assert.equal(colpo({ g: 'scacchi', n: 2, phase: 'play', turn: 1, check: -1, last: { from: 1, to: 2 }, presi: ['q', ''] }), null); // la donna l'aveva presa prima
  assert.deepEqual(colpo({ g: 'dama', n: 2, phase: 'play', turn: 0, last: { take: [1, 2] } }), { chi: 1, vittima: 0 });
});

test('il carattere non fa giocare mosse sbagliate, in nessun gioco', () => {
  for (const [game, n] of [['briscola', 4], ['scopa', 3], ['tressette', 4], ['scopone', 4], ['chiamata', 5], ['dama', 2], ['scacchi', 2], ['biliardo', 2]]) for (const indole of [-1, 1]) {
    const m = newMatch({ game, n, opts: { target: 1, accuse: true }, dealer: 0 });
    for (let k = 0; k < 60 && !m.over; k++) {
      if (m.hand.phase === 'over') startHand(m);
      else if (m.hand.phase === 'collect') advance(m);
      else assert.ok(playMove(m, choose(m.hand, 2, [], indole)), `${game} ${indole}`);
    }
  }
});

// Una sala con un giocatore vero, il resto bot.
function sala(game = 'briscola', opts = {}) {
  const posta = [], p = { id: 1, name: 'Bruno', avatar: 0, seen: 0 };
  const store = { loadLive: () => [], saveLive() {}, dropLive() {}, player: () => p, players: () => [p], seen() {}, saveMatch: () => ({ id: 1, delta: [] }), award: () => false, profile: () => ({ games: [], streak: { count: 0 }, badges: [] }) };
  const b = new Baretto(store, { manual: true, rate: 0 }), c = { me: 1, tokens: 9, at: 0, ws: { send: x => posta.push(x), close() {} } };
  b.conns.set(1, new Set([c]));
  const ask = (t, m = {}) => { posta.length = 0; c.tokens = 9; b.receive(c, JSON.stringify({ t, id: 1, ...m })); const r = posta.find(x => x.re); if (r.err) throw new Error(r.err); return r.data; };
  return { b, ask, posta, crea: () => { const r = ask('create', { game, n: 2, opts: { level: 2 }, ...opts }); return b.tables.get(r.id ?? r); } };
}

test('si sceglie quale bot far sedere, e un nome sbagliato vale come uno a caso', () => {
  const { ask, crea } = sala('scopa', { n: 4 }), t = crea();
  ask('seat', { seat: 1, nome: 'Don Ciccio' });
  assert.equal(t.seats[1].name, 'Don Ciccio');
  ask('seat', { seat: 2, nome: 'Don Ciccio' }); // è già seduto
  assert.ok(tipoDi(t.seats[2].name) && t.seats[2].name !== 'Don Ciccio');
  ask('seat', { seat: 3, nome: { a: 1 } });
  assert.ok(tipoDi(t.seats[3].name));
});

test('i lanci arrivano al tavolo, il bot risponde e ricambia, e non resta niente in chat', () => {
  const { b, ask, posta, crea } = sala(), t = crea();
  ask('seat', { seat: 1, nome: 'Compare Turi' });
  assert.throws(() => ask('lancia', { a: 1, cosa: 'pomodoro' }), /comincia/);
  ask('start');
  const last = b.rt.get(t.id).last;
  for (const m of [{ a: 0, cosa: 'pomodoro' }, { a: 7, cosa: 'pomodoro' }, { a: '1', cosa: 'pomodoro' }, { a: 1, cosa: 'constructor' }, { a: 1, cosa: ['pomodoro'] }, { a: 1 }]) assert.throws(() => ask('lancia', m), JSON.stringify(m));
  let risposte = 0, rilanci = 0;
  for (let k = 0; k < 60; k++) {
    last.clear();
    ask('lancia', { a: 1, cosa: 'pomodoro' });
    assert.deepEqual(posta.filter(x => x.ev === 'lancio')[0].data, { da: 0, a: 1, cosa: 'pomodoro', dopo: 0 });
    risposte += posta.some(x => x.ev === 'battuta' && x.data.seat === 1 && tipoDi('Compare Turi').dice.male.includes(x.data.text));
    rilanci += posta.some(x => x.ev === 'lancio' && x.data.da === 1 && x.data.a === 0 && !LANCI[x.data.cosa]);
  }
  assert.ok(risposte > 20 && rilanci > 30, `${risposte} risposte, ${rilanci} rilanci`);
  assert.throws(() => ask('lancia', { a: 1, cosa: 'fiore' }), /pazienza/); // uno alla volta
  assert.equal(t.chat.length, 0);
});

test('i bot parlano, ma non troppo', () => {
  const { b, crea, ask, posta } = sala('scopa'), t = crea(), dette = [];
  ask('seat', { seat: 1, nome: 'Nonna Pina' });
  ask('start');
  posta.length = 0;
  for (let k = 0; k < 400 && t.status !== 'done'; k++) {
    if (t.status === 'between') { ask('ready'); continue; }
    if (t.match.hand.phase === 'collect') b.fire(t); else b.botPlays(t, t.match.hand.turn, 1);
    dette.push(...posta.filter(x => x.ev === 'battuta').map(x => x.data));
    posta.length = 0;
  }
  assert.equal(t.status, 'done');
  assert.ok(dette.every(x => x.seat === 1)); // solo il bot
  assert.ok(dette.length >= 1 && dette.length <= 3, `${dette.length}`); // qui la partita dura un lampo: al più il saluto, una battuta e l'ultima parola
  assert.equal(t.chat.length, 0);
});
