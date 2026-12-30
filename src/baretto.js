// La sala: chi c'è, i tavoli, gli inviti e il ritmo delle partite. Il server decide tutto, il browser disegna.
import { randomBytes, randomInt } from 'node:crypto';
import { GAMES, engine, newMatch, startHand, playMove, chiudi, advance, view, replay, teamOf } from './match.js';
import { choose, callFor } from './bot.js';
import { card, SUITS } from './cards.js';
import { BADGES, award } from './badges.js';
import { TIPI, LANCI, tipoDi, colpo } from './caratteri.js';

const BOTS = TIPI.map(x => x.name);
const TABLES = ['Tavolo del Nonno', 'Bar Sport', 'Sotto il Pergolato', 'Il Dopolavoro', 'La Bocciofila', 'Tavolo in Fondo', 'Da Gino', 'La Veranda', 'Il Retrobottega', 'Tavolo del Prete'];
export const SIGNS = { asso: 1, tre: 3, re: 10, cavallo: 9, fante: 8, niente: 0 };

class Oops extends Error {}
const fail = msg => { throw new Oops(msg); };
const pick = a => a[randomInt(a.length)];
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const text = (x, max) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, max) : '');

export class Baretto {
  constructor(store, { speed = 1, urls = [], rate = 20, manual = false, rts = new Map() } = {}) {
    this.store = store;
    this.speed = speed;
    this.urls = urls;
    this.rate = rate; // messaggi al secondo per connessione
    this.manual = manual; // niente timer: le scadenze (rt.due) le fa scattare chi usa la classe
    this.conns = new Map();   // pid → Set di connessioni
    this.tables = new Map();
    this.rt = new Map();      // dati volatili dei tavoli: timer, spettatori, segni
    this.invites = new Map();
    this.locks = new Map();
    for (const t of store.loadLive()) { this.tables.set(t.id, t); this.rt.set(t.id, rts.get(t.id) ?? this.newRt()); }
    if (manual) return;
    this.sweeper = setInterval(() => this.sweep(), 10000);
    this.sweeper.unref();
  }
  newRt() { return { timer: null, due: null, turnAt: Date.now(), watchers: new Set(), away: new Map(), emptySince: Date.now(), hints: [], signed: new Set(), last: new Map() }; }
  stop() { this.stopped = true; clearInterval(this.sweeper); clearTimeout(this.lobbyTimer); for (const r of this.rt.values()) clearTimeout(r.timer); }

  // ---------- connessioni ----------
  connect(ws) {
    const c = { ws, me: null, tokens: 40, at: Date.now() };
    ws.on('message', raw => this.receive(c, raw));
    ws.on('close', () => this.disconnect(c));
  }

  receive(c, raw) {
    const now = Date.now();
    c.tokens = Math.min(40, c.tokens + ((now - c.at) * this.rate) / 1000);
    c.at = now;
    if (--c.tokens < 0) return c.ws.close(1008);
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
    try {
      const fn = Object.hasOwn(API, m.t) && API[m.t];
      if (!fn) fail('Comando sconosciuto');
      if (!c.me && !OPEN.has(m.t)) fail('Prima devi entrare nel baretto');
      c.ws.send({ re: m.id, data: fn.call(this, c, m) ?? null });
    } catch (e) {
      if (!(e instanceof Oops)) console.error(e);
      c.ws.send({ re: m.id, err: e instanceof Oops ? e.message : 'Qualcosa è andato storto' });
    }
  }

  enter(c, player) {
    c.me = player.id;
    if (!this.conns.has(player.id)) this.conns.set(player.id, new Set());
    this.conns.get(player.id).add(c);
    this.store.seen(player.id);
    const t = this.tableOf(player.id);
    if (t) { this.rt.get(t.id).away.delete(player.id); this.push(t); this.schedule(t); }
    this.lobby();
    return { me: { id: player.id, name: player.name, avatar: player.avatar }, table: t?.id ?? null, lobby: this.lobbyState(), chat: this.store.chat(),
      invites: [...this.invites.values()].filter(i => i.to === player.id).map(i => this.inviteView(i)), badges: Object.entries(BADGES).map(([key, b]) => ({ key, name: b.name, text: b.text })) };
  }

  disconnect(c, at = Date.now()) {
    const set = c.me && this.conns.get(c.me);
    if (!set || this.stopped) return;
    set.delete(c);
    if (set.size) return;
    this.conns.delete(c.me);
    this.store.seen(c.me);
    for (const [id, rt] of this.rt) if (rt.watchers.delete(c.me)) this.push(this.tables.get(id));
    const t = this.tableOf(c.me);
    if (t) { this.rt.get(t.id).away.set(c.me, at); this.push(t); this.schedule(t); }
    this.lobby();
  }

  online(pid) { return this.conns.has(pid); }
  send(pid, msg) { for (const c of this.conns.get(pid) ?? []) c.ws.send(msg); }

  // ---------- sala ----------
  lobbyState() {
    const where = new Map();
    for (const t of this.tables.values()) for (const s of t.seats) if (s?.pid && !s.left) where.set(s.pid, t);
    return {
      urls: this.urls,
      players: this.store.players().map(p => {
        const t = where.get(p.id);
        return { id: p.id, name: p.name, avatar: p.avatar, seen: p.seen, online: this.online(p.id), table: t?.id ?? null, playing: !!t && (t.status === 'play' || t.status === 'between') };
      }),
      tables: [...this.tables.values()].map(t => ({
        id: t.id, name: t.name, game: t.game, n: t.n, opts: t.opts, status: t.status, scores: t.match?.scores ?? null,
        seats: t.seats.map(s => s && { name: s.name, avatar: s.avatar, bot: !!s.bot, pid: s.pid ?? null }),
      })),
    };
  }
  lobby() {
    this.lobbyTimer ??= setTimeout(() => {
      this.lobbyTimer = null;
      const state = this.lobbyState();
      for (const pid of this.conns.keys()) this.send(pid, { ev: 'lobby', data: state });
    }, 40);
  }

  // ---------- tavoli ----------
  tableOf(pid) { for (const t of this.tables.values()) if (t.seats.some(s => s?.pid === pid && !s.left)) return t; return null; }
  seatOf(t, pid) { return t.seats.findIndex(s => s?.pid === pid && !s.left); }
  mine(c) { return this.tableOf(c.me) ?? fail('Non sei seduto a nessun tavolo'); }
  humans(t) { return t.seats.filter(s => s?.pid && !s.left); }

  tableView(t, pid) {
    const seat = this.seatOf(t, pid), m = t.match, rt = this.rt.get(t.id);
    const limit = t.status === 'between' ? BETWEEN : t.status === 'play' && !['collect', 'over'].includes(m.hand.phase) ? t.opts.timer * 1000 : 0;
    return {
      id: t.id, code: seat >= 0 ? t.code : null, name: t.name, game: t.game, n: t.n, opts: t.opts, status: t.status, owner: t.owner, me: seat,
      seats: t.seats.map(s => s && { name: s.name, avatar: s.avatar, bot: !!s.bot, pid: s.pid ?? null, left: !!s.left, online: !!s.bot || this.online(s.pid) }),
      ready: t.ready, watchers: rt.watchers.size, radio: t.radio ?? null,
      scores: m?.scores ?? null, handNo: m?.handNo ?? 0, winner: m?.winner ?? -1, target: m?.opts.target ?? t.opts.target,
      hand: m ? view(m.hand, seat) : null, result: t.status === 'between' || t.status === 'done' ? t.forfeit ?? m?.rounds.at(-1)?.result : null,
      saved: t.status === 'done' ? t.saved : null, chat: t.chat, turnLeft: limit ? Math.max(0, rt.turnAt + limit * this.speed - Date.now()) : null, turnMax: limit * this.speed, clock: m ? this.clock(t) : null,
      canHint: seat >= 0 && t.status === 'play' && t.seats.every((s, i) => i === seat || s.bot),
    };
  }
  // Il tempo rimasto a ciascuno, contando quello che chi deve muovere sta usando adesso.
  clock(t) { return t.match.clock?.map((ms, i) => (t.status === 'play' && i === t.match.hand.turn ? Math.max(0, ms - (Date.now() - this.rt.get(t.id).turnAt)) : ms)) ?? null; }
  audience(t) { return new Set([...this.humans(t).map(s => s.pid), ...this.rt.get(t.id).watchers]); }
  push(t) { if (t && this.tables.has(t.id)) for (const pid of this.audience(t)) this.send(pid, { ev: 'table', data: this.tableView(t, pid) }); }

  changed(t, { lobby = true } = {}) {
    this.store.saveLive(t);
    this.push(t);
    this.schedule(t);
    if (lobby) this.lobby();
  }

  drop(t, reason) {
    const rt = this.rt.get(t.id);
    clearTimeout(rt.timer);
    for (const pid of this.audience(t)) this.send(pid, { ev: 'closed', data: { id: t.id, reason } });
    this.tables.delete(t.id);
    this.rt.delete(t.id);
    this.store.dropLive(t.id);
    for (const [id, i] of this.invites) if (i.table === t.id) this.cancelInvite(id);
    this.lobby();
  }

  bot(t, chi) {
    const used = t.seats.filter(s => s?.bot).map(s => s.name), free = BOTS.filter(b => !used.includes(b)), name = free.includes(chi) ? chi : pick(free);
    return { bot: true, name, avatar: BOTS.indexOf(name) % 12, level: t.opts.level };
  }

  fill(t) { t.seats.forEach((s, i) => { if (!s) t.seats[i] = this.bot(t); }); }

  begin(t) {
    const dealer = t.match ? (t.match.dealer + 1) % t.n : randomInt(t.n);
    t.match = newMatch({ game: t.game, n: t.n, opts: t.opts, dealer });
    if (t.opts.clock) t.match.clock = t.seats.map(() => t.opts.clock * 60000 * this.speed);
    Object.assign(t, { status: 'play', ready: [], saved: null, forfeit: null, ranked: t.seats.every(s => s.pid) });
    for (const [id, i] of this.invites) if (i.table === t.id) this.cancelInvite(id);
    this.newHand(t);
    this.changed(t);
    t.seats.map((s, i) => (s.bot ? i : -1)).filter(i => i >= 0 && randomInt(3)).slice(0, 2).forEach((i, k) => this.dice(t, i, 'ciao', { dopo: 900 + k * 4000 }));
  }
  newHand(t) {
    const rt = this.rt.get(t.id), m = t.match;
    rt.turnAt = Date.now(); rt.hints = []; rt.signed.clear();
    if (!m.hand.accuse?.length) return;
    m.rounds.at(-1).accuse = m.hand.accuse;
    for (const a of m.hand.accuse) { // le accuse restano scritte nella chat del tavolo
      const s = t.seats[a.seat], what = a.type === 'napoletana' ? `la napoletana a ${SUITS[a.suit]}` : `buongioco con ${a.points} ${['', 'assi', 'due', 'tre'][a.rank]}`;
      this.post(t, { pid: s.pid ?? null, name: s.name, seat: a.seat, text: `accusa ${what}: ${a.points} punti`, at: Date.now(), kind: 'accusa' });
    }
  }

  post(t, msg) {
    t.chat = [...t.chat, msg].slice(-50);
    for (const pid of this.audience(t)) this.send(pid, { ev: 'talk', data: msg });
  }

  // ---------- battute e lanci ----------
  // Durano un attimo: non restano in chat né nell'archivio, chi non c'è se li perde.
  tutti(t, ev, data) { for (const pid of this.audience(t)) this.send(pid, { ev, data }); }
  dice(t, seat, quando, { dopo = 0, ogni = 0 } = {}) { // parla solo un bot, e non più spesso di `ogni`
    const tipo = this.tipo(t, seat), last = this.rt.get(t.id)?.last;
    if (!tipo || Date.now() - (last.get('battuta') ?? 0) < ogni * this.speed) return false;
    last.set('battuta', Date.now());
    this.tutti(t, 'battuta', { seat, text: pick(tipo.dice[quando]), dopo });
    return true;
  }
  tipo(t, seat) { const s = t.seats[seat]; return s?.bot ? tipoDi(s.name) : undefined; }
  commenta(t) {
    const c = colpo(t.match.hand);
    if (!c) return;
    const parla = [c.vittima, c.chi].filter(i => this.tipo(t, i)), chi = parla[randomInt(parla.length || 1)];
    if (chi === undefined || !randomInt(2) || !this.dice(t, chi, chi === c.chi ? 'colpo' : 'botta', { dopo: 500, ogni: 9000 })) return;
    if (chi === c.vittima && randomInt(100) < this.tipo(t, chi).permaloso * 50) this.tutti(t, 'lancio', { da: chi, a: c.chi, cosa: 'pomodoro', dopo: 1300 });
  }

  // ---------- ritmo ----------
  schedule(t) {
    const rt = this.rt.get(t.id);
    if (!rt || this.stopped) return;
    clearTimeout(rt.timer);
    rt.timer = rt.due = null;
    const here = this.humans(t).some(s => this.online(s.pid));
    if (here) rt.emptySince = null; else rt.emptySince ??= Date.now();
    if (!here || (t.status !== 'play' && t.status !== 'between')) return; // senza nessuno la partita aspetta
    const ms = this.delay(t, rt);
    if (ms === null) return;
    rt.due = Date.now() + Math.max(0, ms);
    if (!this.manual) rt.timer = setTimeout(() => { try { this.fire(t); } catch (e) { console.error(e); } }, Math.max(0, ms));
  }

  // Tra quanto deve succedere qualcosa a questo tavolo, o null se si aspetta una persona.
  delay(t, rt) {
    const since = Date.now() - rt.turnAt, h = t.match.hand;
    if (t.status === 'between') return BETWEEN * this.speed - since;
    if (h.phase === 'collect') return (h.pausa || (h.g === 'scopa' ? 1400 : 1300)) * this.speed;
    const s = t.seats[h.turn];
    if (s.bot || s.left) return (650 + randomInt(700)) * (this.tipo(t, h.turn)?.ritmo ?? 1) * this.speed;
    const waits = [];
    if (t.match.clock) waits.push(t.match.clock[h.turn] - since);
    if (t.opts.timer) waits.push(t.opts.timer * 1000 * this.speed - since);
    if (!this.online(s.pid)) waits.push(Math.max(1200 * this.speed, (rt.away.get(s.pid) ?? rt.turnAt) + AWAY * this.speed - Date.now()));
    return waits.length ? Math.min(...waits) : null;
  }

  // La scadenza è arrivata.
  fire(t) {
    const h = t.match.hand;
    this.rt.get(t.id).due = null;
    if (t.status === 'between') return this.nextHand(t);
    if (h.phase === 'collect') { advance(t.match); return this.after(t); }
    const s = t.seats[h.turn];
    if (t.match.clock && s.pid && this.clock(t)[h.turn] <= 0) return this.end(t, 1 - h.turn, 'Tempo scaduto');
    this.botPlays(t, h.turn, s.level ?? 2);
  }

  botPlays(t, seat, level) {
    const h = t.match.hand, rt = this.rt.get(t.id);
    this.botSign(t, seat);
    const move = choose(h, level, t.n === 4 ? rt.hints.filter(x => x.seat === (seat + 2) % 4) : [], this.tipo(t, seat)?.indole);
    this.tick(t);
    playMove(t.match, { ...move, call: level > 1 ? callFor(h, move) : undefined });
    this.after(t);
  }

  tick(t) { if (t.match.clock) t.match.clock = this.clock(t); } // ferma l'orologio di chi ha mosso
  end(t, winner, motivo) { this.tick(t); chiudi(t.match, winner, motivo); this.after(t); }

  after(t) {
    const m = t.match;
    this.rt.get(t.id).turnAt = Date.now();
    if (m.hand.phase !== 'over') { this.changed(t, { lobby: false }); return this.commenta(t); }
    t.ready = [];
    if (m.over) this.finish(t); else t.status = 'between';
    this.changed(t);
    if (m.over && m.winner >= 0) { // l'ultima parola
      const bot = t.seats.map((_, i) => i).filter(i => this.tipo(t, i)), i = bot[randomInt(bot.length || 1)];
      if (i !== undefined) this.dice(t, i, teamOf(t.n, i) === m.winner ? 'vinco' : 'perdo', { dopo: 1300 });
    }
  }

  nextHand(t) {
    startHand(t.match);
    t.status = 'play';
    t.ready = [];
    this.newHand(t);
    this.changed(t);
  }

  finish(t, forfeit = false) {
    const m = t.match;
    t.status = 'done';
    const record = {
      game: t.game, n: t.n, opts: m.opts, started: m.started, winner: m.winner, scores: m.scores, ranked: t.ranked, forfeit,
      rounds: m.rounds.filter(r => r.result),
      seats: t.seats.map((s, i) => ({ pid: s.pid ?? null, name: s.name, avatar: s.avatar, bot: !!s.bot, level: s.level, left: !!s.left, team: teamOf(t.n, i) })),
    };
    const { id, delta } = this.store.saveMatch(record);
    t.saved = { id, delta, ranked: t.ranked };
    record.seats.forEach((s, i) => {
      if (!s.pid) return;
      for (const b of award(this.store, { ...record, target: m.opts.target }, i)) this.send(s.pid, { ev: 'badge', data: b });
    });
  }

  leave(t, pid) {
    const rt = this.rt.get(t.id), seat = this.seatOf(t, pid);
    if (seat < 0) { if (rt.watchers.delete(pid)) this.push(t); return; }
    if (t.status === 'wait' || t.status === 'done') {
      t.seats[seat] = null;
      t.ready = t.ready.filter(x => x !== pid);
      const left = this.humans(t);
      if (!left.length) return this.drop(t, 'Il tavolo è stato chiuso');
      if (t.owner === pid) t.owner = left[0].pid;
      return this.changed(t);
    }
    t.seats[seat].left = true;
    const left = this.humans(t);
    if (t.n === 2 && left.length) { // in due chi si alza perde
      if (GAMES[t.game].board) { chiudi(t.match, 1 - seat, 'Abbandono'); this.finish(t); } else {
        t.match.winner = teamOf(t.n, 1 - seat);
        t.forfeit = { forfeit: t.seats[seat].name };
        this.finish(t, true);
      }
      t.seats[seat] = null;
      if (t.owner === pid) t.owner = left[0].pid;
      t.ready = [];
      return this.changed(t);
    }
    if (!left.length) return this.drop(t, 'Partita interrotta');
    if (t.owner === pid) t.owner = left[0].pid;
    this.changed(t); // in tre o quattro continua un bot al suo posto
    this.checkReady(t);
  }

  checkReady(t) {
    const here = this.humans(t).filter(s => this.online(s.pid));
    if (!here.length || !here.every(s => t.ready.includes(s.pid))) return;
    if (t.status === 'between') this.nextHand(t);
    else if (t.status === 'done') {
      t.seats = t.seats.map(s => (s?.left ? null : s));
      if (t.seats.every(Boolean)) this.begin(t);
      else { t.status = 'wait'; t.ready = []; t.match = null; this.changed(t); }
    }
  }

  sweep() {
    const now = Date.now();
    for (const t of [...this.tables.values()]) {
      const rt = this.rt.get(t.id);
      if (t.status === 'wait' || t.status === 'done') {
        for (const s of this.humans(t)) if (!this.online(s.pid) && now - (rt.away.get(s.pid) ?? rt.emptySince ?? now) > 120000 && this.tables.has(t.id)) this.leave(t, s.pid);
      } else if (rt.emptySince && now - rt.emptySince > 12 * 3600e3) this.drop(t, 'Partita abbandonata');
    }
  }

  // ---------- segni e inviti ----------
  sign(t, seat, sign) {
    this.humans(t).forEach(s => {
      const to = this.seatOf(t, s.pid), partner = to === (seat + 2) % 4;
      // Il compagno vede sempre il segno; ogni avversario ha una possibilità su cinque di accorgersene.
      if (partner || (to % 2 !== seat % 2 && randomInt(5) === 0)) this.send(s.pid, { ev: 'sign', data: { seat, sign, spotted: !partner } });
    });
  }
  botSign(t, seat) {
    const h = t.match.hand, rt = this.rt.get(t.id);
    if (h.g !== 'briscola' || t.n !== 4 || !t.seats[(seat + 2) % 4].pid) return;
    const best = [[1, 'asso'], [3, 'tre'], [10, 're']].find(([r]) => h.hands[seat].includes(card(h.trump, r)));
    if (!best || rt.signed.has(seat + best[1])) return;
    rt.signed.add(seat + best[1]);
    this.sign(t, seat, best[1]);
  }

  inviteView(i) {
    const p = this.store.player(i.from), t = this.tables.get(i.table);
    return { id: i.id, from: { id: p.id, name: p.name, avatar: p.avatar }, table: { id: t.id, name: t.name, game: t.game, n: t.n, target: t.opts.target } };
  }
  cancelInvite(id) {
    const i = this.invites.get(id);
    this.invites.delete(id);
    if (i) this.send(i.to, { ev: 'uninvite', data: id });
  }
  invite(t, from, to) {
    if (to === from) fail('Non puoi invitare te stesso');
    if (!Number.isInteger(to) || !this.store.player(to)) fail('Giocatore non trovato');
    if (this.seatOf(t, to) >= 0) fail('È già al tavolo');
    if ([...this.invites.values()].some(i => i.table === t.id && i.to === to)) fail('Già invitato: aspetta che risponda');
    const i = { id: randomBytes(6).toString('hex'), from, to, table: t.id };
    this.invites.set(i.id, i);
    this.send(to, { ev: 'invite', data: this.inviteView(i) });
    return { online: this.online(to) };
  }

  sit(t, pid, seat = -1) {
    if (t.status !== 'wait') fail('La partita è già cominciata');
    const old = this.tableOf(pid), p = this.store.player(pid);
    if (old && old !== t) {
      if (old.status === 'play' || old.status === 'between') fail('Hai già una partita in corso');
      this.leave(old, pid);
    }
    if (seat < 0) { if (this.seatOf(t, pid) >= 0) return; seat = t.seats.findIndex(s => !s); }
    if (seat < 0) seat = t.seats.findIndex(s => s.bot); // un bot cede sempre il posto
    if (seat < 0) fail('Il tavolo è pieno');
    if (t.seats[seat] && !t.seats[seat].bot) fail('Posto occupato');
    const from = this.seatOf(t, pid);
    if (from >= 0) t.seats[from] = t.seats[seat];
    t.seats[seat] = { pid, name: p.name, avatar: p.avatar };
    this.rt.get(t.id).watchers.delete(pid);
    for (const [id, i] of this.invites) if (i.to === pid && i.table === t.id) this.cancelInvite(id);
  }

  canSee(t, pid) { return !t.opts.private || this.seatOf(t, pid) >= 0 || [...this.invites.values()].some(i => i.to === pid && i.table === t.id); }
  limit(t, key, ms) {
    const last = this.rt.get(t.id).last, now = Date.now();
    if (now - (last.get(key) ?? 0) < ms) fail('Un attimo di pazienza…');
    last.set(key, now);
  }
}

const BETWEEN = 25000, AWAY = 25000;
const OPEN = new Set(['hello', 'login', 'register']);

function options(game, n, o = {}) {
  const g = Object.hasOwn(GAMES, game) ? GAMES[game] : fail('Gioco sconosciuto');
  if (!g.players.includes(n)) fail('Numero di giocatori non valido');
  const out = { target: g.targets.includes(o.target) ? o.target : g.target, timer: [0, 30, 60].includes(o.timer) ? o.timer : 0, level: [1, 2, 3].includes(o.level) ? o.level : 2, private: !!o.private };
  if (game === 'scopa' || game === 'trittico') Object.assign(out, { napola: !!o.napola, rebello: !!o.rebello, asso: !!o.asso });
  if (game === 'scopone') Object.assign(out, { scopone: true, napola: !!o.napola, rebello: !!o.rebello });
  if (game === 'tressette' || game === 'trittico') out.accuse = !!o.accuse;
  if (game === 'biliardo') out.dichiara = !!o.dichiara;
  if (g.board) Object.assign(out, { timer: 0, clock: [0, 5, 10, 15].includes(o.clock) ? o.clock : 0 }); // minuti a testa per tutta la partita
  return out;
}

// Ogni comando riceve la connessione e il messaggio; quello che restituisce è la risposta.
const API = {
  hello(c, m) {
    const p = typeof m.token === 'string' && this.store.session(m.token);
    return p ? this.enter(c, p) : null;
  },
  register(c, m) {
    const name = text(m.name, 16), pin = String(m.pin ?? '');
    if (name.length < 2) fail('Il nome deve avere almeno 2 lettere');
    if (!/^\d{4,8}$/.test(pin)) fail('Il PIN deve avere da 4 a 8 cifre');
    if (this.store.byName(name)) fail('Questo nome è già preso: se sei tu, entra con il tuo PIN');
    const p = this.store.createPlayer(name, pin, Number.isInteger(m.avatar) && m.avatar >= 0 && m.avatar < 12 ? m.avatar : 0);
    return { token: this.store.openSession(p.id), ...this.enter(c, p) };
  },
  login(c, m) {
    const name = text(m.name, 16), key = name.toLowerCase(), lock = this.locks.get(key) ?? { fails: 0, until: 0 };
    if (Date.now() < lock.until) fail('Troppi tentativi: riprova tra un minuto');
    const p = this.store.checkPin(name, String(m.pin ?? '').slice(0, 8));
    if (!p) {
      if (!this.store.byName(name)) fail('Nessuno con questo nome: registrati');
      if (++lock.fails >= 5) { lock.fails = 0; lock.until = Date.now() + 60000; }
      this.locks.set(key, lock);
      fail('PIN sbagliato');
    }
    this.locks.delete(key);
    return { token: this.store.openSession(p.id), ...this.enter(c, p) };
  },
  logout(c, m) { if (typeof m.token === 'string') this.store.closeSession(m.token); this.disconnect(c); c.me = null; },
  avatar(c, m) {
    if (!Number.isInteger(m.avatar) || m.avatar < 0 || m.avatar > 11) fail('Figura non valida');
    this.store.setAvatar(c.me, m.avatar);
    const t = this.tableOf(c.me);
    if (t) { t.seats[this.seatOf(t, c.me)].avatar = m.avatar; this.push(t); }
    this.lobby();
  },
  say(c, m) {
    const s = text(m.text, 240) || fail('Messaggio vuoto');
    this.store.say(c.me, s);
    const p = this.store.player(c.me), msg = { pid: p.id, name: p.name, avatar: p.avatar, text: s, at: Date.now() };
    for (const pid of this.conns.keys()) this.send(pid, { ev: 'chat', data: msg });
  },

  create(c, m) {
    const n = m.n, opts = options(m.game, n, m.opts), old = this.tableOf(c.me);
    if (old && (old.status === 'play' || old.status === 'between')) fail('Hai già una partita in corso');
    if (old) this.leave(old, c.me);
    const used = [...this.tables.values()], free = TABLES.filter(x => !used.some(t => t.name === x));
    let code;
    do { code = Array.from({ length: 4 }, () => pick('ABCDEFGHJKLMNPQRSTUVWXYZ')).join(''); } while (used.some(t => t.code === code));
    const t = { id: randomBytes(6).toString('hex'), code, name: text(m.name, 28) || (free.length ? pick(free) : `Tavolo ${code}`), game: m.game, n, opts, owner: c.me,
      seats: Array(n).fill(null), status: 'wait', match: null, ready: [], chat: [], radio: null, saved: null, forfeit: null };
    this.tables.set(t.id, t);
    this.rt.set(t.id, this.newRt());
    this.sit(t, c.me, 0);
    this.changed(t);
    for (const pid of (Array.isArray(m.invite) ? m.invite : []).slice(0, 10)) try { this.invite(t, c.me, pid); } catch (e) { if (!(e instanceof Oops)) throw e; }
    if (m.now) { this.fill(t); this.begin(t); }
    return t.id;
  },
  join(c, m) {
    const code = text(m.code, 4).toUpperCase();
    const t = code ? [...this.tables.values()].find(t => t.code === code) : this.tables.get(m.table);
    if (!t) fail('Questo tavolo non c’è più');
    if (!code && !this.canSee(t, c.me)) fail('Tavolo privato: serve un invito o il codice');
    if (this.seatOf(t, c.me) < 0) { this.sit(t, c.me); this.changed(t); }
    return t.id;
  },
  watch(c, m) {
    const t = this.tables.get(m.table) ?? fail('Questo tavolo non c’è più');
    if (this.seatOf(t, c.me) < 0) {
      if (!this.canSee(t, c.me)) fail('Tavolo privato');
      this.rt.get(t.id).watchers.add(c.me);
      this.push(t);
    }
    return this.tableView(t, c.me);
  },
  leave(c, m) { const t = this.tables.get(m.table); if (t) this.leave(t, c.me); },
  sit(c, m) {
    const t = this.mine(c);
    if (!Number.isInteger(m.seat) || m.seat < 0 || m.seat >= t.n) fail('Posto non valido');
    if (m.seat !== this.seatOf(t, c.me)) { this.sit(t, c.me, m.seat); this.changed(t); }
  },
  seat(c, m) { // il padrone di casa mette o toglie un bot, o fa alzare qualcuno
    const t = this.mine(c), s = t.seats[m.seat];
    if (t.owner !== c.me) fail('Lo decide chi ha aperto il tavolo');
    if (t.status !== 'wait' || !Number.isInteger(m.seat) || m.seat < 0 || m.seat >= t.n) fail('Ora non si può');
    if (s?.pid === c.me) fail('Quello sei tu');
    if (s?.pid) this.send(s.pid, { ev: 'closed', data: { id: t.id, reason: 'Ti hanno fatto alzare dal tavolo' } });
    t.seats[m.seat] = s ? null : this.bot(t, m.nome);
    this.changed(t);
  },
  start(c) {
    const t = this.mine(c);
    if (t.owner !== c.me) fail('Comincia chi ha aperto il tavolo');
    if (t.status !== 'wait') fail('Già cominciata');
    this.fill(t);
    this.begin(t);
  },
  move(c, m) {
    const t = this.mine(c), seat = this.seatOf(t, c.me);
    if (t.status !== 'play' || t.match.hand.turn !== seat) fail('Non tocca a te');
    if (t.match.clock && this.clock(t)[seat] <= 0) return this.end(t, 1 - seat, 'Tempo scaduto');
    const { t: _, id, ...mossa } = m, prima = t.match.clock;
    this.tick(t);
    if (!playMove(t.match, mossa)) { t.match.clock = prima; fail(GAMES[t.game].board || m.card === undefined ? 'Questa mossa non si può fare' : 'Questa carta non si può giocare'); }
    this.after(t);
  },
  resa(c) {
    const t = this.mine(c);
    if (t.status !== 'play' || !(GAMES[t.game].board || GAMES[t.game].resa)) fail('Ora non si può');
    this.end(t, 1 - this.seatOf(t, c.me), 'Abbandono');
  },
  patta(c) { // si propone; se l'ha già proposta l'altro, si accetta
    const t = this.mine(c), seat = this.seatOf(t, c.me), h = t.match?.hand, altro = t.seats[1 - seat];
    if (t.status !== 'play' || !GAMES[t.game].board) fail('Ora non si può');
    if (h.patta === 1 - seat) return this.end(t, -1, 'Patta d’accordo');
    if (h.patta === seat) fail('L’hai già proposta: aspetta la risposta');
    this.limit(t, `patta${seat}`, 10000);
    if (altro.bot) { if (engine(h.g).accetta(h, 1 - seat)) return this.end(t, -1, 'Patta d’accordo'); fail(`${altro.name} vuole giocare`); }
    h.patta = seat;
    this.changed(t, { lobby: false });
  },
  ready(c) {
    const t = this.mine(c);
    if (t.status !== 'between' && t.status !== 'done') return;
    if (!t.ready.includes(c.me)) t.ready.push(c.me);
    this.push(t);
    this.checkReady(t);
  },
  hint(c) {
    const t = this.mine(c), seat = this.seatOf(t, c.me);
    if (!this.tableView(t, c.me).canHint) fail('I consigli valgono solo contro i bot');
    if (t.match.hand.turn !== seat) fail('Non tocca a te');
    return choose(t.match.hand, 3);
  },
  sign(c, m) {
    const t = this.mine(c), seat = this.seatOf(t, c.me), h = t.match?.hand;
    if (!Object.hasOwn(SIGNS, m.sign)) fail('Segno sconosciuto');
    if (t.status !== 'play' || h.g !== 'briscola' || t.n !== 4) fail('Qui i segni non servono');
    this.limit(t, `sign${seat}`, 2500);
    this.sign(t, seat, m.sign);
    // Anche un bot compagno legge i segni, e ci crede.
    if (SIGNS[m.sign]) this.rt.get(t.id).hints.push({ seat, card: card(h.trump, SIGNS[m.sign]) });
  },
  talk(c, m) {
    const t = this.tables.get(m.table) ?? fail('Questo tavolo non c’è più'), s = text(m.text, 160) || fail('Messaggio vuoto');
    if (!this.audience(t).has(c.me)) fail('Non sei a questo tavolo');
    const p = this.store.player(c.me);
    this.post(t, { pid: p.id, name: p.name, seat: this.seatOf(t, c.me), text: s, at: Date.now() });
  },
  // Si tira qualcosa a chi sta al tavolo. Un bot risponde, e se è permaloso ricambia.
  lancia(c, m) {
    const t = this.mine(c), da = this.seatOf(t, c.me), { a, cosa } = m;
    if (!t.match) fail('Prima si comincia a giocare');
    if (typeof cosa !== 'string' || !Object.hasOwn(LANCI, cosa)) fail('Questo non si può tirare');
    if (!Number.isInteger(a) || a === da || !t.seats[a] || t.seats[a].left) fail('Lì non c’è nessuno');
    this.limit(t, `lancio${da}`, 1200 * this.speed);
    this.tutti(t, 'lancio', { da, a, cosa, dopo: 0 });
    const tipo = this.tipo(t, a);
    if (!tipo) return;
    if (randomInt(10) < 7) this.dice(t, a, LANCI[cosa] ? 'bene' : 'male', { dopo: 900, ogni: 2500 });
    if (LANCI[cosa] ? randomInt(4) === 0 : randomInt(100) < tipo.permaloso * 100) this.tutti(t, 'lancio', { da: a, a: da, cosa: LANCI[cosa] ? pick(['fiore', 'bacio', 'caffe']) : pick(['pomodoro', 'uovo', 'scarpa']), dopo: 1600 });
  },
  // La radio del tavolo: solo l'identificativo su Radio Browser e un nome. L'indirizzo lo cerca ogni browser da sé.
  radio(c, m) {
    const t = this.mine(c), id = typeof m.stazione === 'string' ? m.stazione.toLowerCase() : m.stazione;
    if (t.owner !== c.me) fail('La radio la sceglie chi ha aperto il tavolo');
    if (id !== null && (typeof id !== 'string' || !UUID.test(id))) fail('Stazione non valida');
    if (id === (t.radio?.id ?? null)) return;
    if (id) this.limit(t, 'radio', 5000);
    t.radio = id && { id, nome: [...text(typeof m.nome === 'string' ? m.nome.slice(0, 400).replace(/\p{C}/gu, ' ') : '', 400)].slice(0, 60).join('').trim() || 'Radio senza nome' };
    this.store.saveLive(t); // non è una mossa: tempi e scadenze restano come sono
    this.push(t);
  },
  wake(c) {
    const t = this.mine(c), s = t.seats[t.match?.hand.turn];
    if (t.status !== 'play' || !s?.pid || s.pid === c.me) fail('Nessuno da svegliare');
    this.limit(t, 'wake', 8000);
    this.send(s.pid, { ev: 'wake', data: t.seats[this.seatOf(t, c.me)].name });
  },
  invite(c, m) {
    const t = this.mine(c);
    if (t.status !== 'wait') fail('La partita è già cominciata');
    return this.invite(t, c.me, m.pid);
  },
  reply(c, m) {
    const i = this.invites.get(m.invite);
    if (!i || i.to !== c.me) fail('Questo invito non vale più');
    const t = this.tables.get(i.table), p = this.store.player(c.me);
    if (m.ok) { this.sit(t, c.me); this.changed(t); }
    this.cancelInvite(i.id);
    this.send(i.from, { ev: 'note', data: m.ok ? `${p.name} si siede al tavolo` : `${p.name} stavolta passa` });
    return m.ok ? t.id : null;
  },

  history(c, m) { return this.store.history({ pid: Number.isInteger(m.pid) ? m.pid : null, before: Number.isInteger(m.before) ? m.before : null }); },
  ranking(c, m) { return Object.hasOwn(GAMES, m.game) ? this.store.ranking(m.game) : fail('Gioco sconosciuto'); },
  profile(c, m) { return (Number.isInteger(m.pid) && this.store.profile(m.pid)) || fail('Giocatore non trovato'); },
  match(c, m) {
    const x = (Number.isInteger(m.match) && this.store.match(m.match)) || fail('Partita non trovata');
    return { ...x, rounds: x.rounds.map(r => ({ g: r.g, result: r.result })) };
  },
  replay(c, m) {
    const x = (Number.isInteger(m.match) && this.store.match(m.match)) || fail('Partita non trovata'), r = x.rounds[m.round] ?? fail('Smazzata non trovata');
    return { frames: replay({ ...r, n: x.n, opts: x.opts }), result: r.result, rounds: x.rounds.length, seats: x.seats, game: x.game, n: x.n };
  },
};
