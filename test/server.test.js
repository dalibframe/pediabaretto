import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { open } from './aiuto.js';

const done = c => c.until(() => c.table?.status === 'done', 8000, 'fine partita');

test('registrazione, PIN, blocco dei tentativi, sessione', async () => {
  const s = await open(), a = await s.client('Ada'), b = await s.client();
  await assert.rejects(b.ask('ranking', { game: 'scopa' }), /Prima devi entrare/);
  await assert.rejects(b.ask('register', { name: 'ADA', pin: '9999' }), /già preso/);
  await assert.rejects(b.ask('register', { name: 'Bo', pin: '12' }), /PIN/);
  assert.equal(await b.ask('hello', { token: 'falso' }), null);
  assert.equal((await b.ask('hello', { token: a.token })).me.name, 'Ada');
  const c = await s.client();
  for (let i = 0; i < 5; i++) await assert.rejects(c.ask('login', { name: 'Ada', pin: '0000' }), /sbagliato/);
  await assert.rejects(c.ask('login', { name: 'Ada', pin: '1234' }), /Troppi tentativi/);
  await assert.rejects(c.ask('constructor'), /sconosciuto/);
  await s.close();
});

test('invito, partita a due, storico, classifica, moviola, rivincita', async () => {
  const s = await open(), a = await s.client('Ada'), b = await s.client('Bruno');
  const id = await a.ask('create', { game: 'scopa', n: 2, opts: { target: 11, private: true }, invite: [b.me.me.id] });
  const inv = await b.event('invite');
  assert.equal(inv.from.name, 'Ada');
  assert.equal(await b.ask('reply', { invite: inv.id, ok: true }), id);
  await assert.rejects(b.ask('start'), /Comincia chi/);
  a.auto = b.auto = true;
  await a.ask('start');
  await Promise.all([done(a), done(b)]);
  for (const c of [a, b]) for (const e of c.events.filter(e => e.ev === 'table' && e.data.hand)) {
    assert.deepEqual(e.data.hand.open, [null, null]);
    assert.ok(!JSON.stringify(e.data).includes('"hands"'));
  }
  const [m] = await a.ask('history', {});
  assert.equal(m.ranked, true);
  assert.equal(m.seats[0].delta + m.seats[1].delta, 0);
  assert.equal(m.seats[m.winner].delta, 12);
  const rank = await a.ask('ranking', { game: 'scopa' });
  assert.deepEqual(rank.map(r => [r.elo, r.played, r.won]), [[1212, 1, 1], [1188, 1, 0]]);
  const p = await a.ask('profile', { pid: m.seats[m.winner].pid });
  assert.ok(p.badges.map(x => x['key']).includes('prima'));
  assert.equal(p.rivals[0].played, 1);
  const r = await b.ask('replay', { match: m.id, round: 0 });
  assert.equal(r.frames.at(-1).phase, 'over');
  assert.equal(r.frames[0].open[0].length, 3);
  await a.ask('ready');
  await b.ask('ready');
  await a.until(() => a.table.status !== 'done');
  await s.close();
});

test('invito rifiutato, tavolo pieno, privato, mosse di altri, resa', async () => {
  const s = await open(':memory:', 1), a = await s.client('Ada'), b = await s.client('Bruno'), c = await s.client('Carla');
  const id = await a.ask('create', { game: 'briscola', n: 2, opts: { private: true } });
  await assert.rejects(b.ask('join', { table: id }), /privato/);
  await assert.rejects(b.ask('watch', { table: id }), /privato/);
  await a.ask('invite', { pid: b.me.me.id });
  await assert.rejects(a.ask('invite', { pid: b.me.me.id }), /Già invitato/);
  await b.ask('reply', { invite: (await b.event('invite')).id, ok: false });
  assert.match(await a.event('note'), /passa/);
  await b.ask('join', { code: a.table.code });
  await assert.rejects(c.ask('join', { code: a.table.code }), /pieno/);
  await a.ask('start');
  await Promise.all([a, b].map(x => x.until(() => x.table?.hand)));
  const [on, off] = a.table.hand.turn === a.table.me ? [a, b] : [b, a];
  await assert.rejects(off.ask('move', { card: off.table.hand.hand[0] }), /Non tocca a te/);
  await assert.rejects(on.ask('move', { card: off.table.hand.hand[0] }), /non si può/);
  await assert.rejects(c.ask('move', { card: 1 }), /Non sei seduto/);
  await assert.rejects(on.ask('hint'), /solo contro i bot/);
  await b.ask('leave', { table: id });
  await done(a);
  const [m] = await a.ask('history', {});
  assert.equal(m.forfeit, true);
  assert.equal(m.winner, a.table.me);
  await s.close();
});

test('coppie con bot, segni, spettatore, chi si alza lascia il posto a un bot', async () => {
  const s = await open(), a = await s.client('Ada'), b = await s.client('Bruno'), c = await s.client('Carla');
  const id = await a.ask('create', { game: 'briscola', n: 4, opts: { target: 3, level: 1 } });
  await b.ask('join', { table: id });
  await b.ask('sit', { seat: 2 });
  await a.ask('start');
  const seen = await c.ask('watch', { table: id });
  assert.equal(seen.me, -1);
  assert.deepEqual(seen.hand.hand, []);
  await a.ask('sign', { sign: 'asso' });
  assert.deepEqual(await b.event('sign'), { seat: 0, sign: 'asso', spotted: false });
  await assert.rejects(a.ask('sign', { sign: 'tre' }), /pazienza/);
  await assert.rejects(c.ask('sign', { sign: 'tre' }), /Non sei seduto/);
  a.auto = true;
  a.act();
  await b.ask('leave', { table: id });
  await done(a);
  const [m] = await a.ask('history', {});
  assert.equal(m.ranked, false);
  assert.equal(m.seats[2].left, true);
  await s.close();
});

test("le accuse restano nella chat del tavolo", async () => {
  const s = await open(':memory:', 1), a = await s.client('Ada'), b = await s.client('Bruno');
  const id = await a.ask('create', { game: 'tressette', n: 4, opts: { accuse: true }, now: true });
  const t = s.baretto.tables.get(id), prima = t.chat.length;
  t.match.hand.accuse = [{ seat: 0, type: 'napoletana', suit: 1, points: 3 }, { seat: 1, type: 'buongioco', rank: 1, points: 4 }];
  s.baretto.newHand(t);
  await a.until(() => a.events.filter(e => e.ev === 'talk').length >= prima + 2 || t.chat.length > prima && a.events.some(e => e.ev === 'talk' && /4 assi/.test(e.data.text)));
  const visto = (await b.ask('watch', { table: id })).chat.slice(-2); // chi arriva dopo le trova
  assert.deepEqual(visto.map(m => [m.name, m.text, m.kind]), [['Ada', 'accusa la napoletana a coppe: 3 punti', 'accusa'], [t.seats[1].name, 'accusa buongioco con 4 assi: 4 punti', 'accusa']]);
  await s.close();
});

test('il server si riavvia e la partita riprende', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'baretto-')), file = join(dir, 'c.db');
  let s = await open(file, 1);
  const a = await s.client('Ada');
  const id = await a.ask('create', { game: 'tressette', n: 4, opts: { target: 11 }, now: true });
  assert.equal(new Set(a.table.seats.map(s => s.name)).size, 4, 'i bot hanno nomi diversi');
  await a.until(() => a.table?.hand?.legal.length, 9000);
  const hand = a.table.hand.hand, token = a.token;
  await s.close();
  s = await open(file);
  const c = await s.client();
  c.me = await c.ask('hello', { token });
  assert.equal(c.me.table, id);
  await c.until(() => c.table);
  assert.deepEqual(c.table.hand.hand, hand);
  c.auto = true;
  c.act();
  await done(c);
  await s.close();
  rmSync(dir, { recursive: true });
});

for (const [game, n] of [['trittico', 4], ['tressette', 4], ['scopa', 3], ['briscola', 3]]) {
  test(`${game} in ${n}: tutti umani fino in fondo`, async () => {
    const s = await open(), cs = [];
    for (const name of ['Ada', 'Bruno', 'Carla', 'Dino'].slice(0, n)) cs.push(await s.client(name));
    const id = await cs[0].ask('create', { game, n, opts: { accuse: true, napola: true, asso: true, target: 11 } });
    for (const c of cs.slice(1)) await c.ask('join', { table: id });
    cs.forEach(c => { c.auto = true; });
    await cs[0].ask('start');
    await Promise.all(cs.map(done));
    const [m] = await cs[0].ask('history', {});
    assert.ok(Math.abs(m.seats.reduce((x, p) => x + p.delta, 0)) <= 2);
    assert.ok(m.seats.filter(p => p.team === m.winner).every(p => p.delta > 0));
    await s.close();
  });
}
