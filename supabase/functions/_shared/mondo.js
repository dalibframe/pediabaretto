// La sala su Supabase. In LAN Baretto vive in memoria; qui a ogni comando si carica da Postgres, si gioca,
// si salva e si avvisano gli altri con Realtime, tutto in una transazione e un comando alla volta.
import { Baretto } from './gioco/baretto.js';
import { START_ELO, deltas } from './gioco/elo.js';

const SILENZIO = 75000; // da quanto non deve farsi sentire un browser per considerarlo scollegato
const LETTURE = new Set(['history', 'ranking', 'profile', 'match', 'replay']);
const FUORI = new Set(['login', 'register']); // qui ci pensa Supabase Auth
export const SALA = 'baretto:sala', canale = pid => `baretto:g:${pid}`;

// ---------- archivio: quello che serve a Baretto, già caricato ----------
class Memoria {
  constructor(w = {}) {
    Object.assign(this, { gente: new Map(), live: [], chiacchiere: [], elo: new Map(), conti: new Map(), nextId: 0 }, w);
    this.nuovi = { chat: [], matches: [], ratings: new Map(), badges: [] };
  }
  loadLive() { return this.live.map(r => r.dati); }
  saveLive() {} // si salva tutto insieme alla fine, solo quello che è cambiato
  dropLive() {}
  player(id) { const p = this.gente.get(id); return p && { id: p.id, name: p.name, avatar: p.avatar, created: p.created, seen: p.seen }; }
  players() { return [...this.gente.values()].sort((a, b) => b.seen - a.seen).slice(0, 200); }
  seen(id) { this.gente.get(id).seen = Date.now(); }
  setAvatar(id, avatar) { this.gente.get(id).avatar = avatar; }
  chat() { return this.chiacchiere; }
  say(pid, text) { this.nuovi.chat.push({ pid, text, at: Date.now() }); }

  saveMatch(m) {
    const id = this.nextId++, { seats, game, winner } = m;
    let delta = seats.map(() => 0);
    if (m.ranked) {
      const elo = seats.map(s => this.elo.get(`${s.pid} ${game}`) ?? START_ELO);
      delta = deltas(seats, elo, winner, m.scores.length);
      seats.forEach((s, i) => {
        s.elo = elo[i];
        this.elo.set(`${s.pid} ${game}`, elo[i] + delta[i]);
        this.nuovi.ratings.set(`${s.pid} ${game}`, { pid: s.pid, game, elo: elo[i] + delta[i] });
      });
    }
    const chi = [];
    seats.forEach((s, i) => {
      s.delta = delta[i];
      if (!s.pid) return;
      const won = +(s.team === winner && !s.left), c = this.conti.get(s.pid);
      chi.push({ match_id: id, pid: s.pid, team: s.team, won, delta: s.delta });
      c.ultimi.unshift(winner < 0 ? -1 : won);
      let g = c.games.find(x => x.game === game);
      if (!g) c.games.push(g = { game, played: 0, won: 0 });
      g.played++; g.won += won;
    });
    this.nuovi.matches.push({ id, game, n: m.n, opts: m.opts, started: m.started, ended: Date.now(), winner, scores: m.scores, ranked: m.ranked, forfeit: m.forfeit, seats, rounds: m.rounds, chi });
    return { id, delta };
  }
  award(pid, key) {
    const c = this.conti.get(pid);
    if (c.badges.includes(key)) return false;
    c.badges.push(key);
    this.nuovi.badges.push({ pid, key, at: Date.now() });
    return true;
  }
  // Per le letture la risposta è già pronta; per le medaglie bastano i conti.
  profile(pid) {
    if ('pronto' in this) return this.pronto;
    const { ultimi, games } = this.conti.get(pid);
    return { games, streak: serie(ultimi) };
  }
  history() { return this.pronto; }
  ranking() { return this.pronto; }
  match() { return this.pronto; }
}
const serie = u => { let k = 0; while (k < u.length && u[k] === u[0]) k++; return { won: u[0] === 1, patta: u[0] === -1, count: k }; };

// ---------- la sala ----------
class Sala extends Baretto {
  constructor(store, opts, n) { super(store, { ...opts, manual: true, rate: 0 }); this.n = n; this.cambiata = false; this.posta = []; }
  lobby() { this.cambiata = true; }
  push(t) { if (t && this.tables.has(t.id)) this.rt.get(t.id).pushed = this.n; super.push(t); }
  post(t, msg) { this.rt.get(t.id).pushed = this.n; super.post(t, msg); }
  presa(pid) { return { me: pid, tokens: 9, at: Date.now(), ws: { send: msg => this.posta.push({ pid, msg }), close() {} } }; }
}

const leggiRt = r => ({ ...r, timer: null, watchers: new Set(r.watchers), signed: new Set(r.signed), away: new Map(r.away), last: new Map(r.last) });
const scriviRt = r => ({ turnAt: r.turnAt, due: r.due, emptySince: r.emptySince, hints: r.hints, pushed: r.pushed ?? 0, watchers: [...r.watchers], signed: [...r.signed], away: [...r.away], last: [...r.last] });
const foto = p => `${p.avatar} ${p.seen} ${p.online} ${p.ping}`;

// `db.tx(fn)` apre una transazione e passa q(sql, parametri) → righe. `uid` è l'utente di Supabase Auth, già verificato.
export async function comando(db, uid, m, { speed = 1 } = {}) {
  if (!m || typeof m.t !== 'string' || FUORI.has(m.t)) return { err: 'Comando sconosciuto' };
  return db.tx(q => (LETTURE.has(m.t) ? leggi(q, uid, m) : gioca(q, uid, m, speed)));
}

async function gioca(q, uid, m, speed) {
  const [stato] = await q('select n::float8 as n, inviti from baretto.stato where id = 1 for update');
  const gente = new Map((await q('select id, uid, name, avatar, created::float8 as created, seen::float8 as seen, online, ping::float8 as ping from baretto.players')).map(p => [p.id, p]));
  const io = [...gente.values()].find(p => p.uid === uid);
  if (!io) return { err: 'Non hai ancora un posto al baretto', senzaPosto: true };
  const live = await q('select id, dati, rt from baretto.live'), prima = new Map(live.map(r => [r.id, JSON.stringify([r.dati, scriviRt(leggiRt(r.rt))])]));
  const w = { gente, live };
  const attivi = [...new Set(live.flatMap(r => (r.dati.status === 'play' || r.dati.status === 'between' ? r.dati.seats.map(s => s?.pid).filter(Boolean) : [])))];
  if (attivi.length) Object.assign(w, await conti(q, attivi)); // qualcuna di queste partite potrebbe finire adesso
  if (m.t === 'hello') w.chiacchiere = await q('select * from (select c.id::float8 as id, c.text, c.at::float8 as at, p.id as pid, p.name, p.avatar from baretto.chat c join baretto.players p on p.id = c.pid order by c.id desc limit 60) x order by id');

  const now = Date.now(), n = stato.n + 1, store = new Memoria(w), vecchi = new Map([...gente].map(([id, p]) => [id, foto(p)]));
  const sala = new Sala(store, { speed, rts: new Map(live.map(r => [r.id, leggiRt(r.rt)])) }, n);
  for (const i of stato.inviti) if (sala.tables.has(i.table)) sala.invites.set(i.id, i);
  for (const p of gente.values()) if (p.online) sala.conns.set(p.id, new Set([sala.presa(p.id)]));

  // Chi non si fa più sentire è caduto nel momento dell'ultimo segnale.
  for (const p of gente.values()) {
    if (!p.online || p === io || now - p.ping <= SILENZIO) continue;
    sala.disconnect([...sala.conns.get(p.id)][0], p.ping);
    p.seen = p.ping;
  }
  io.ping = now;
  if (!sala.online(io.id)) sala.enter(sala.presa(io.id), store.player(io.id)); // era dato per disperso
  const c = [...sala.conns.get(io.id)][0];
  sala.sweep();
  for (const t of [...sala.tables.values()]) { const due = sala.rt.get(t.id)?.due; if (due && due <= now) sala.fire(t); }

  let re = { data: null };
  if (m.t === 'hello') re.data = sala.enter(c, store.player(io.id));
  else if (m.t === 'tick') { const due = sala.rt.get(m.table)?.due; if (due) re.data = Math.max(0, due - Date.now()); }
  else if (m.t === 'ping') riallinea(sala, io.id, m);
  else {
    sala.receive(c, JSON.stringify({ ...m, id: 1 }));
    const k = sala.posta.findIndex(x => x.msg.re);
    if (k >= 0) { const { msg } = sala.posta.splice(k, 1)[0]; re = msg.err ? { err: msg.err } : { data: msg.data }; }
  }
  for (const p of gente.values()) p.online = sala.online(p.id);

  const buste = imbusta(sala, n);
  await salva(q, { sala, store, n, prima, vecchi });
  if (buste.length) {
    await q(`select realtime.send(payload => jsonb_build_object('m', x.m), event => 'e', topic => x.topic, private => true)
      from jsonb_to_recordset($1::text::jsonb) as x(topic text, m jsonb)`, [JSON.stringify(buste)]);
  }
  // A chi ha chiesto arrivano subito con la risposta, senza aspettare Realtime.
  return { ...re, events: buste.filter(b => b.topic === SALA || b.topic === canale(io.id)).map(b => b.m) };
}

// Il browser dice l'ultimo stato che ha visto: se si è perso qualcosa glielo si rimanda.
function riallinea(sala, pid, m) {
  if (m.tutto) sala.send(pid, { ev: 'lobby', data: sala.lobbyState() });
  const t = typeof m.table === 'string' ? sala.tables.get(m.table) : sala.tableOf(pid);
  if (t && sala.audience(t).has(pid)) { if ((sala.rt.get(t.id).pushed ?? 0) > (Number(m.n) || 0)) sala.send(pid, { ev: 'table', data: sala.tableView(t, pid) }); }
  else if (m.table) sala.send(pid, { ev: 'closed', data: { id: m.table, reason: 'Il tavolo è stato chiuso' } });
}

// Dalla posta alle buste: la sala una volta per tutti, del tavolo solo l'ultimo stato.
function imbusta(sala, n) {
  const viste = new Set(), out = [];
  if (sala.cambiata) out.push({ topic: SALA, m: { ev: 'lobby', data: sala.lobbyState() } });
  for (const { pid, msg: { ev, data } } of sala.posta.reverse()) {
    if (ev === 'chat') { if (!viste.has(data)) out.push({ topic: SALA, m: { ev, data } }); viste.add(data); continue; }
    const m = { ev, data };
    if (ev === 'table') {
      if (viste.has(`${pid} ${data.id}`)) continue;
      viste.add(`${pid} ${data.id}`);
      const due = sala.rt.get(data.id)?.due;
      m.tra = due ? Math.max(0, due - Date.now()) : null; // tra quanto il browser deve bussare
    }
    out.push({ topic: canale(pid), m });
  }
  out.reverse();
  out.forEach((b, k) => Object.assign(b.m, { id: `${n}.${k}`, n }));
  return out;
}

async function conti(q, pids) {
  const ids = JSON.stringify(pids), di = 'in (select value::int from jsonb_array_elements_text($1::text::jsonb))';
  const games = await q(`select p.pid, m.game, count(*)::int as played, sum(p.won)::int as won from baretto.match_players p join baretto.matches m on m.id = p.match_id where p.pid ${di} group by p.pid, m.game`, [ids]);
  const ultimi = await q(`select pid, won from (select p.pid, case when m.winner < 0 then -1 else p.won end as won, p.match_id, row_number() over (partition by p.pid order by p.match_id desc) as r from baretto.match_players p join baretto.matches m on m.id = p.match_id where p.pid ${di}) x where r <= 100 order by match_id desc`, [ids]);
  const badges = await q(`select pid, key from baretto.badges where pid ${di}`, [ids]), ratings = await q(`select pid, game, elo from baretto.ratings where pid ${di}`, [ids]);
  const [{ id }] = await q('select coalesce(max(id), 0) + 1 as id from baretto.matches');
  return {
    nextId: id, elo: new Map(ratings.map(r => [`${r.pid} ${r.game}`, r.elo])),
    conti: new Map(pids.map(pid => [pid, {
      games: games.filter(g => g.pid === pid).map(({ game, played, won }) => ({ game, played, won })),
      ultimi: ultimi.filter(x => x.pid === pid).map(x => x.won), badges: badges.filter(b => b.pid === pid).map(b => b.key),
    }])),
  };
}

async function salva(q, { sala, store, n, prima, vecchi }) {
  const { nuovi, gente } = store, da = 'jsonb_to_recordset($1::text::jsonb)';
  const righe = async (sql, dati) => { if (dati.length) await q(sql, [JSON.stringify(dati)]); };
  await righe(`update baretto.players p set avatar = x.avatar, seen = x.seen, online = x.online, ping = x.ping from ${da} as x(id int, avatar int, seen bigint, online boolean, ping bigint) where p.id = x.id`,
    [...gente.values()].filter(p => foto(p) !== vecchi.get(p.id)).map(({ id, avatar, seen, online, ping }) => ({ id, avatar, seen, online, ping })));
  await righe(`insert into baretto.live (id, dati, rt) select id, dati, rt from ${da} as x(id text, dati jsonb, rt jsonb) on conflict (id) do update set dati = excluded.dati, rt = excluded.rt`,
    [...sala.tables.values()].map(t => ({ id: t.id, dati: t, rt: scriviRt(sala.rt.get(t.id)) })).filter(r => JSON.stringify([r.dati, r.rt]) !== prima.get(r.id)));
  await righe('delete from baretto.live where id in (select jsonb_array_elements_text($1::text::jsonb))', [...prima.keys()].filter(id => !sala.tables.has(id)));
  await righe(`insert into baretto.chat (pid, text, at) select pid, text, at from ${da} as x(pid int, text text, at bigint)`, nuovi.chat);
  await righe(`insert into baretto.matches select * from ${da} as x(id int, game text, n int, opts jsonb, started bigint, ended bigint, winner int, scores jsonb, ranked boolean, forfeit boolean, seats jsonb, rounds jsonb)`, nuovi.matches.map(({ chi, ...m }) => m));
  await righe(`insert into baretto.match_players select * from ${da} as x(match_id int, pid int, team int, won int, delta int)`, nuovi.matches.flatMap(m => m.chi));
  await righe(`insert into baretto.ratings select * from ${da} as x(pid int, game text, elo int) on conflict (pid, game) do update set elo = excluded.elo`, [...nuovi.ratings.values()]);
  await righe(`insert into baretto.badges select * from ${da} as x(pid int, key text, at bigint)`, nuovi.badges);
  await q('update baretto.stato set n = $1, inviti = $2::text::jsonb where id = 1', [n, JSON.stringify([...sala.invites.values()])]);
}

// ---------- letture: storico, classifica, schede, moviola ----------
const intero = x => (Number.isInteger(x) && Math.abs(x) < 2 ** 31 ? x : null);
const COLONNE = 'm.id, m.game, m.n, m.started::float8 as started, m.ended::float8 as ended, m.winner, m.ranked, m.forfeit, m.opts, m.scores, m.seats';

async function leggi(q, uid, m) {
  const [io] = await q('select id from baretto.players where uid = $1', [uid]);
  if (!io) return { err: 'Non hai ancora un posto al baretto', senzaPosto: true };
  const sala = new Sala(new Memoria({ pronto: await pronto(q, m) }), {}, 0);
  sala.receive(sala.presa(io.id), JSON.stringify({ ...m, id: 1 }));
  const { msg } = sala.posta[0];
  return msg.err ? { err: msg.err } : { data: msg.data };
}

async function pronto(q, m) {
  const pid = intero(m.pid);
  if (m.t === 'history') {
    const top = intero(m.before) ?? 2 ** 31 - 1;
    return pid
      ? q(`select ${COLONNE} from baretto.matches m join baretto.match_players p on p.match_id = m.id where p.pid = $1 and m.id < $2 order by m.id desc limit 20`, [pid, top])
      : q(`select ${COLONNE} from baretto.matches m where m.id < $1 order by m.id desc limit 20`, [top]);
  }
  if (m.t === 'match' || m.t === 'replay') return (await q(`select ${COLONNE}, m.rounds from baretto.matches m where m.id = $1`, [intero(m.match) ?? 0]))[0];
  if (m.t === 'ranking') {
    return q(`select p.id, p.name, p.avatar, r.elo, count(m.id)::int as played, coalesce(sum(mp.won) filter (where m.id is not null), 0)::int as won
      from baretto.ratings r join baretto.players p on p.id = r.pid
      left join baretto.match_players mp on mp.pid = p.id
      left join baretto.matches m on m.id = mp.match_id and m.game = r.game and m.ranked
      where r.game = $1 group by p.id, r.elo order by r.elo desc, won desc limit 100`, [String(m.game)]);
  }
  if (!pid) return null;
  const [p] = await q('select id, name, avatar, created::float8 as created, seen::float8 as seen from baretto.players where id = $1', [pid]);
  if (!p) return null;
  const insieme = (cond, order, limit) => q(`select o.pid as id, pl.name, pl.avatar, count(*)::int as played, sum(p.won)::int as won, count(*) filter (where m.winner < 0)::int as pari
    from baretto.match_players p join baretto.matches m on m.id = p.match_id join baretto.match_players o on o.match_id = p.match_id and ${cond} join baretto.players pl on pl.id = o.pid
    where p.pid = $1 group by o.pid, pl.name, pl.avatar order by ${order} limit ${limit}`, [pid]);
  const c = await conti(q, [pid]), { games, ultimi } = c.conti.get(pid);
  return {
    ...p, games, rivals: await insieme('o.team <> p.team', 'played desc, won desc', 12), mates: await insieme('o.team = p.team and o.pid <> p.pid', 'won desc', 6),
    elo: Object.fromEntries([...c.elo].map(([k, v]) => [k.split(' ')[1], v])), streak: serie(ultimi),
    badges: await q('select key, at::float8 as at from baretto.badges where pid = $1 order by at', [pid]),
  };
}

// ---------- registrazione ----------
const DOMINIO = 'dalibframe.github.io'; // Supabase Auth vuole un'email: è inventata e non riceve mai niente
export async function indirizzo(name) { // la stessa regola è in public/online.js
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(name.trim().replace(/\s+/g, ' ').toLowerCase())));
  return `${[...h.slice(0, 20)].map(b => b.toString(16).padStart(2, '0')).join('')}@${DOMINIO}`;
}

const NUOVI = 30; // nuovi giocatori ogni dieci minuti: la registrazione è aperta a chiunque abbia l'indirizzo
// `auth.crea(email, password)` restituisce l'id del nuovo utente, `auth.togli(id)` lo cancella.
export async function registra(db, auth, m, chiuso = false) {
  const name = typeof m.name === 'string' ? m.name.replace(/\s+/g, ' ').trim().slice(0, 16).trim() : '', password = typeof m.pin === 'string' ? m.pin : '';
  if (chiuso) return { err: 'Le registrazioni sono chiuse' };
  if (name.length < 2) return { err: 'Il nome deve avere almeno 2 lettere' };
  if (password.length < 8 || password.length > 72 || !/\p{L}/u.test(password) || !/\d/.test(password)) return { err: 'La password deve avere almeno 8 caratteri, con lettere e numeri' };
  const now = Date.now();
  const err = await db.tx(async q => {
    if ((await q('select 1 as x from baretto.players where lower(name) = lower($1)', [name])).length) return 'Questo nome è già preso: se sei tu, entra con la tua password';
    const [{ k }] = await q('select count(*)::int as k from baretto.players where created > $1', [now - 600000]);
    return k >= NUOVI ? 'Troppe registrazioni tutte insieme: riprova tra qualche minuto' : null;
  });
  if (err) return { err };
  const uid = await auth.crea(await indirizzo(name), password);
  if (!uid) return { err: 'Non riesco a registrarti: prova con un altro nome o un’altra password' };
  const avatar = Number.isInteger(m.avatar) && m.avatar >= 0 && m.avatar < 12 ? m.avatar : 0;
  try {
    await db.tx(q => q('insert into baretto.players (uid, name, avatar, created, seen) values ($1, $2, $3, $4, $5)', [uid, name, avatar, now, now]));
  } catch (e) { await auth.togli(uid); throw e; }
  return { data: true };
}
