// La versione Supabase su un Postgres vero incorporato (PGlite). Serve `npm install`; senza, questi test si saltano.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import '../supabase/prepara.js';

const { PGlite } = await import('@electric-sql/pglite').catch(() => ({}));
const { comando, registra, canale, SALA } = await import('../supabase/functions/_shared/mondo.js');
const { choose } = await import('../src/biliardo.js');
const skip = PGlite ? false : 'manca @electric-sql/pglite: npm install';
const wait = ms => new Promise(r => setTimeout(r, ms));

// Quello che Supabase mette di suo, ridotto all'osso.
const SUPABASE = `
  create role authenticated; create schema auth; create schema realtime;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('prova.uid', true), '')::uuid $$;
  create table realtime.messages (id bigint generated always as identity primary key, topic text, extension text, event text, payload jsonb, private boolean);
  alter table realtime.messages enable row level security;
  create function realtime.topic() returns text language sql stable as $$ select current_setting('prova.topic', true) $$;
  create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
    $$ insert into realtime.messages (topic, extension, event, payload, private) values (topic, 'broadcast', event, payload, private) $$;
  grant usage on schema auth, realtime to authenticated; grant select on realtime.messages to authenticated;`;

async function apri(speed = 0.004) {
  const pg = new PGlite();
  await pg.exec(SUPABASE);
  const dir = join(import.meta.dirname, '..', 'supabase', 'migrations');
  for (const f of readdirSync(dir).sort()) await pg.exec(readFileSync(join(dir, f), 'utf8'));
  const db = { tx: fn => pg.transaction(t => fn(async (s, p) => (await t.query(s, p)).rows)) };
  const auth = {
    crea: async email => (await pg.query('insert into auth.users (email) values ($1) on conflict do nothing returning id', [email])).rows[0]?.id ?? null,
    togli: id => pg.query('delete from auth.users where id = $1', [id]),
  };
  const s = {
    pg, db, auth, speed,
    registra: (name, pin = 'password1') => registra(db, auth, { name, pin, avatar: 2 }),
    async client(name) {
      assert.deepEqual(await s.registra(name), { data: true });
      const uid = (await pg.query('select uid from baretto.players where name = $1', [name])).rows[0].uid;
      const c = {
        uid, name, table: null, eventi: [], letti: 0, tra: null,
        async ask(t, m = {}) {
          const r = await comando(db, uid, { ...m, t }, { speed });
          if (r.err) throw new Error(r.err);
          return r.data;
        },
        async posta() { // come farebbe Realtime: solo i propri canali
          const { rows } = await pg.query('select id, payload from realtime.messages where id > $1 and topic in ($2, $3) order by id', [c.letti, SALA, canale(c.id)]);
          for (const { id, payload: { m } } of rows) { c.letti = id; c.eventi.push(m); if (m.ev === 'table') { c.table = m.data; c.tra = m.tra; } }
          return rows.length;
        },
      };
      c.id = (await c.ask('hello')).me.id;
      await c.posta();
      return c;
    },
    // Fa giocare tutti come farebbero i browser, finché il tavolo non è finito.
    async gioca(cs, stop = c => c.table?.status === 'done') {
      for (let i = 0; i < 4000; i++) {
        for (const c of cs) await c.posta();
        if (stop(cs[0])) return;
        for (const c of cs) {
          const t = c.table;
          if (t.status === 'play' && t.hand.legal.length) { await c.ask('move', t.hand.legal[(Math.random() * t.hand.legal.length) | 0]); break; }
          if (t.status === 'play' && t.hand.g === 'biliardo' && t.hand.phase === 'play' && t.hand.turn === t.me) { await c.ask('move', choose({ ...t.hand, opts: t.opts }, 3)); break; }
          if (t.status === 'between' && !t.ready.includes(c.id)) { await c.ask('ready'); break; }
          if (c.tra != null) { await wait(c.tra); await cs[(Math.random() * cs.length) | 0].ask('tick', { table: t.id }); break; }
        }
      }
      throw new Error('la partita non finisce');
    },
  };
  return s;
}

test('supabase: registrazione, password, nomi doppi, troppi insieme, chi non ha un posto', { skip }, async () => {
  const s = await apri();
  for (const pin of ['corta1', '12345678', 'soloLettere', undefined]) assert.match((await registra(s.db, s.auth, { name: 'Ada', pin })).err, /lettere e numeri/);
  assert.match((await registra(s.db, s.auth, { name: 'Ada', pin: 'password1' }, true)).err, /chiuse/);
  assert.deepEqual(await s.registra('Ada'), { data: true });
  assert.match((await s.registra(' ADA ')).err, /già preso/);
  for (let i = 1; i < 30; i++) assert.deepEqual(await s.registra(`Socio ${i}`), { data: true });
  assert.match((await s.registra('Bruno')).err, /Troppe registrazioni/);
  const r = await comando(s.db, '00000000-0000-0000-0000-000000000000', { t: 'hello' });
  assert.equal(r.senzaPosto, true);
  assert.match((await comando(s.db, null, { t: 'register' })).err, /sconosciuto/);
});

test('supabase: invito, partita a due, segreto, storico, classifica, moviola, rivincita', { skip }, async () => {
  const s = await apri(), a = await s.client('Ada'), b = await s.client('Bruno'), c = await s.client('Carla');
  const id = await a.ask('create', { game: 'scopa', n: 2, opts: { target: 11, private: true }, invite: [b.id] });
  await assert.rejects(c.ask('watch', { table: id }), /privato/);
  await b.posta();
  const inv = b.eventi.find(e => e.ev === 'invite').data;
  assert.equal(await b.ask('reply', { invite: inv.id, ok: true }), id);
  await assert.rejects(b.ask('start'), /Comincia chi/);
  await a.ask('start');
  await s.gioca([a, b]);
  for (const x of [a, b]) for (const e of x.eventi.filter(e => e.ev === 'table' && e.data.hand)) {
    assert.deepEqual(e.data.hand.open, [null, null]);
    assert.ok(!JSON.stringify(e.data).includes('"hands"'));
  }
  await c.posta();
  assert.ok(c.eventi.every(e => e.ev === 'lobby')); // agli altri arriva solo la sala
  const [m] = await a.ask('history', {});
  assert.equal(m.ranked, true);
  assert.equal(m.seats[m.winner].delta, 12);
  assert.deepEqual((await a.ask('ranking', { game: 'scopa' })).map(r => [r.elo, r.played, r.won]), [[1212, 1, 1], [1188, 1, 0]]);
  assert.deepEqual(await a.ask('ranking', { game: 'briscola' }), []);
  const p = await a.ask('profile', { pid: m.seats[m.winner].pid });
  assert.ok(p.badges.some(x => x['key'] === 'prima'));
  assert.deepEqual([p.rivals[0].played, p.rivals[0].won, p.elo.scopa, p.streak], [1, 1, 1212, { won: true, patta: false, count: 1 }]);
  const r = await b.ask('replay', { match: m.id, round: 0 });
  assert.equal(r.frames.at(-1).phase, 'over');
  await assert.rejects(b.ask('match', { match: 99 }), /non trovata/);
  await a.ask('ready');
  await b.ask('ready');
  await a.posta();
  assert.equal(a.table.status, 'play');
});

for (const [game, n] of [['briscola', 4], ['tressette', 4], ['trittico', 2], ['scopa', 3]]) {
  test(`supabase: ${game} in ${n}, con i bot`, { skip }, async () => {
    const s = await apri(), a = await s.client('Ada'), b = await s.client('Bruno');
    const id = await a.ask('create', { game, n, opts: { target: game === 'briscola' ? 1 : 11, level: 1, accuse: true } });
    await b.ask('join', { table: id });
    await a.ask('start');
    await s.gioca([a, b]);
    const [m] = await b.ask('history', { pid: b.id });
    assert.equal(m.ranked, n === 2);
    assert.equal((await s.pg.query('select count(*)::int as k from baretto.match_players')).rows[0].k, 2);
  });
}

test('supabase: chi sparisce è sostituito da un bot, poi torna e ritrova il posto', { skip }, async () => {
  const s = await apri(0.01), a = await s.client('Ada'), b = await s.client('Bruno');
  const id = await a.ask('create', { game: 'briscola', n: 2, opts: { target: 3 } });
  await b.ask('join', { table: id });
  await a.ask('start');
  await s.gioca([a, b], c => c.table.status === 'play' && c.table.hand.phase === 'play' && c.table.hand.turn === 1);
  assert.equal(a.tra, null); // si aspetta Bruno, nessuna scadenza
  await s.pg.query('update baretto.players set ping = ping - 80000 where id = $1', [b.id]);
  await a.ask('ping', { n: 1e9, table: id });
  await a.posta();
  assert.equal(a.table.seats[1].online, false);
  assert.ok(a.tra != null);
  await wait(a.tra + 5);
  const prima = a.table.hand.counts[1];
  await a.ask('tick', { table: id });
  await a.posta();
  assert.equal(a.table.hand.counts[1], prima - 1);
  assert.equal((await b.ask('hello')).table, id);
  await a.posta(); await b.posta();
  assert.equal(a.table.seats[1].online, true);
  assert.equal(b.table.me, 1);
});

test('supabase: la radio del tavolo arriva agli altri e resta salvata', { skip }, async () => {
  const s = await apri(1), a = await s.client('Ada'), b = await s.client('Bruno'), c = await s.client('Carla'), stazione = '960cf833-0601-11e8-ae97-52543be04c81';
  const id = await a.ask('create', { game: 'scopa', n: 2, opts: {} });
  await b.ask('join', { table: id });
  await c.ask('watch', { table: id });
  await assert.rejects(b.ask('radio', { stazione, nome: 'No' }), /chi ha aperto/);
  await a.ask('radio', { stazione, nome: 'Radio\u0000 Prova', url: 'https://altrove.example' });
  for (const x of [b, c]) { await x.posta(); assert.deepEqual(x.table.radio, { id: stazione, nome: 'Radio Prova' }); }
  await assert.rejects(a.ask('radio', { stazione: stazione.replace('9', '8'), nome: 'Subito' }), /pazienza/); // il limite passa da un comando all'altro
  assert.deepEqual((await s.pg.query('select dati from baretto.live')).rows[0].dati.radio, { id: stazione, nome: 'Radio Prova' });
  await a.ask('radio', { stazione: null });
  await b.posta();
  assert.equal(b.table.radio, null);
});

test('supabase: un messaggio perso si recupera, i comandi insieme non si pestano', { skip }, async () => {
  const s = await apri(1), a = await s.client('Ada'), b = await s.client('Bruno');
  const id = await a.ask('create', { game: 'scopa', n: 2, opts: {} });
  await a.posta();
  const visto = a.eventi.findLast(e => e.ev === 'table').n;
  await b.ask('join', { table: id });
  const manda = async n => (await comando(s.db, a.uid, { t: 'ping', n, table: id })).events.filter(e => e.ev === 'table');
  const [perso] = await manda(visto);
  assert.equal(perso.data.seats[1].name, 'Bruno');
  assert.equal((await manda(perso.n)).length, 0);
  await Promise.all(Array.from({ length: 12 }, (_, i) => (i % 2 ? a : b).ask('talk', { table: id, text: `ciao ${i}` })));
  await b.posta();
  assert.equal((await b.ask('watch', { table: id })).chat.length, 12);
  assert.equal(new Set(b.eventi.map(e => e.id)).size, b.eventi.length);
  const [via] = (await comando(s.db, a.uid, { t: 'ping', n: 1e9, table: 'sparito' })).events;
  assert.equal(via.ev, 'closed');
});

test('supabase: ognuno può ascoltare solo la sala e il proprio canale', { skip }, async () => {
  const s = await apri(), a = await s.client('Ada'), b = await s.client('Bruno');
  await a.ask('create', { game: 'briscola', n: 2, opts: {}, now: true });
  const sente = (uid, topic) => s.pg.transaction(async t => {
    await t.query("select set_config('prova.uid', $1, true), set_config('prova.topic', $2, true)", [uid, topic]);
    await t.exec('set local role authenticated');
    return (await t.query('select 1 from realtime.messages limit 1')).rows.length === 1;
  });
  assert.equal(await sente(a.uid, SALA), true);
  assert.equal(await sente(a.uid, canale(a.id)), true);
  assert.equal(await sente(b.uid, canale(a.id)), false);
  assert.equal(await sente('', SALA), false);
  for (const tab of ['players', 'live', 'stato']) await assert.rejects(s.pg.transaction(async t => { await t.exec('set local role authenticated'); await t.query(`select * from baretto.${tab}`); }), /permission denied/);
  await assert.rejects(s.pg.transaction(async t => { await t.exec('set local role authenticated'); await t.query("insert into realtime.messages (topic) values ('baretto:sala')"); }), /permission denied/);
});

for (const game of ['dama', 'scacchi']) {
  test(`supabase: ${game}, partita intera, patta d'accordo, resa e tempo scaduto`, { skip }, async () => {
    const s = await apri(), a = await s.client('Ada'), b = await s.client('Bruno');
    const nuova = async clock => {
      const id = await a.ask('create', { game, n: 2, opts: { clock }, invite: [b.id] });
      await b.ask('join', { table: id });
      await a.ask('start');
      await a.posta(); await b.posta();
      return a.table.hand.turn === a.table.me ? [a, b] : [b, a]; // chi muove, chi aspetta
    };
    const fine = async () => { await a.posta(); await b.posta(); assert.equal(a.table.status, 'done'); return a.table; };

    await nuova(0);
    await s.gioca([a, b]);
    assert.ok((await fine()).result.motivo);

    let [chi, altro] = await nuova(0);
    await chi.ask('patta');
    await altro.posta();
    assert.equal(altro.table.hand.patta, chi.table.me);
    await altro.ask('patta');
    const t = await fine();
    assert.deepEqual([t.winner, t.scores, t.result.motivo], [-1, [0.5, 0.5], 'Patta d’accordo']);
    let p = await a.ask('profile', { pid: a.id });
    assert.deepEqual([p.streak.patta, p.streak.count >= 1, p.rivals[0].played, p.rivals[0].pari >= 1], [true, true, 2, true]);

    [chi, altro] = await nuova(0);
    await altro.ask('resa');
    assert.equal((await fine()).winner, chi.table.me);
    const [m] = await a.ask('history');
    assert.equal(m.forfeit, false);
    assert.ok((await a.ask('replay', { match: m.id, round: 0 })).frames.length >= 1);

    [chi, altro] = await nuova(5); // cinque minuti, qui accelerati a poco più di un secondo
    assert.ok(chi.table.clock[chi.table.me] > 0 && chi.tra > 0);
    await wait(chi.tra + 30);
    await altro.ask('tick', { table: altro.table.id });
    const u = await fine();
    assert.deepEqual([u.winner, u.result.motivo], [altro.table.me, 'Tempo scaduto']);
    assert.equal((await a.ask('ranking', { game })).length, 2);
  });
}

test('supabase: biliardo, due persone fino alla 8, poi un bot, resa e moviola', { skip }, async () => {
  const s = await apri(0.001), a = await s.client('Ada'), b = await s.client('Bruno');
  const id = await a.ask('create', { game: 'biliardo', n: 2, opts: { dichiara: true }, invite: [b.id] });
  await b.ask('join', { table: id });
  await a.ask('start');
  await s.gioca([a, b]);
  assert.match(a.table.result.motivo, /^La 8 /);
  const [m] = await b.ask('history'), { frames } = await b.ask('replay', { match: m.id, round: 0 });
  assert.deepEqual([m.game, m.ranked, frames.at(-1).phase], ['biliardo', true, 'over']);
  await b.ask('leave').catch(() => {});
  await a.ask('leave').catch(() => {});
  await a.ask('create', { game: 'biliardo', n: 2, opts: { level: 1 }, now: true });
  await s.gioca([a], c => c.table?.status === 'done' || c.table?.hand?.moveNo >= 4); // il bot tira quando il browser bussa
  if (a.table.status !== 'done') { await a.ask('resa'); await a.posta(); }
  assert.equal(a.table.status, 'done');
});

for (const [game, n] of [['chiamata', 5], ['scopone', 4]]) {
  test(`supabase: ${game}, due persone e i bot fino alla fine, moviola compresa`, { skip }, async () => {
    const s = await apri(0.001), a = await s.client('Ada'), b = await s.client('Bruno');
    const id = await a.ask('create', { game, n, opts: { target: game === 'chiamata' ? 3 : 11, level: 1 } });
    await b.ask('join', { table: id });
    await a.ask('start'); // i posti vuoti li prendono i bot
    await s.gioca([a, b]);
    const [m] = await b.ask('history');
    assert.deepEqual([m.game, m.n, m.scores.length], [game, n, game === 'chiamata' ? 5 : 2]);
    assert.ok(m.winner >= 0);
    if (game === 'chiamata') assert.equal(m.scores.reduce((x, y) => x + y, 0), 0);
    const r = await b.ask('replay', { match: m.id, round: 0 });
    assert.ok(r.frames.length > 40 && r.result);
  });
}
