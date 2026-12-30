// Archivio del baretto: un solo file SQLite in data/.
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';

export const START_ELO = 1200;
const K = 24;
const sha = t => createHash('sha256').update(t).digest('hex');

export class Store {
  constructor(file) {
    const db = this.db = new DatabaseSync(file);
    db.exec(`
      PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS players (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, avatar INTEGER NOT NULL,
        salt TEXT NOT NULL, pin TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, pid INTEGER NOT NULL REFERENCES players(id));
      CREATE TABLE IF NOT EXISTS matches (id INTEGER PRIMARY KEY, game TEXT NOT NULL, n INTEGER NOT NULL, opts TEXT NOT NULL,
        started INTEGER NOT NULL, ended INTEGER NOT NULL, winner INTEGER NOT NULL, scores TEXT NOT NULL,
        ranked INTEGER NOT NULL, forfeit INTEGER NOT NULL, seats TEXT NOT NULL, rounds TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS match_players (match_id INTEGER NOT NULL REFERENCES matches(id), pid INTEGER NOT NULL REFERENCES players(id),
        team INTEGER NOT NULL, won INTEGER NOT NULL, delta INTEGER NOT NULL, PRIMARY KEY (match_id, pid));
      CREATE INDEX IF NOT EXISTS mp_pid ON match_players(pid, match_id);
      CREATE TABLE IF NOT EXISTS ratings (pid INTEGER NOT NULL REFERENCES players(id), game TEXT NOT NULL, elo INTEGER NOT NULL, PRIMARY KEY (pid, game));
      CREATE TABLE IF NOT EXISTS badges (pid INTEGER NOT NULL REFERENCES players(id), key TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (pid, key));
      CREATE TABLE IF NOT EXISTS chat (id INTEGER PRIMARY KEY, pid INTEGER NOT NULL REFERENCES players(id), text TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS live (id TEXT PRIMARY KEY, json TEXT NOT NULL);
    `);
    this.cache = new Map();
  }

  q(sql) {
    let s = this.cache.get(sql);
    if (!s) this.cache.set(sql, s = this.db.prepare(sql));
    return s;
  }

  tx(fn) {
    this.db.exec('BEGIN');
    try { const r = fn(); this.db.exec('COMMIT'); return r; } catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }

  // --- giocatori ---
  hash(pin, salt) { return scryptSync(pin, salt, 32).toString('hex'); }

  createPlayer(name, pin, avatar) {
    const salt = randomBytes(12).toString('hex'), now = Date.now();
    const r = this.q('INSERT INTO players (name, avatar, salt, pin, created, seen) VALUES (?,?,?,?,?,?)').run(name, avatar, salt, this.hash(pin, salt), now, now);
    return this.player(Number(r.lastInsertRowid));
  }
  player(id) { return this.q('SELECT id, name, avatar, created, seen FROM players WHERE id = ?').get(id); }
  byName(name) { return this.q('SELECT id, name, avatar, created, seen FROM players WHERE name = ?').get(name); }
  players() { return this.q('SELECT id, name, avatar, seen FROM players ORDER BY seen DESC LIMIT 200').all(); }

  checkPin(name, pin) {
    const p = this.q('SELECT id, salt, pin FROM players WHERE name = ?').get(name);
    if (!p) return null;
    return timingSafeEqual(Buffer.from(this.hash(pin, p.salt), 'hex'), Buffer.from(p.pin, 'hex')) ? this.player(p.id) : null;
  }
  setPin(id, pin) {
    const salt = randomBytes(12).toString('hex');
    this.q('UPDATE players SET salt = ?, pin = ? WHERE id = ?').run(salt, this.hash(pin, salt), id);
    this.q('DELETE FROM sessions WHERE pid = ?').run(id);
  }
  setAvatar(id, avatar) { this.q('UPDATE players SET avatar = ? WHERE id = ?').run(avatar, id); }
  seen(id) { this.q('UPDATE players SET seen = ? WHERE id = ?').run(Date.now(), id); }

  openSession(pid) {
    const token = randomBytes(24).toString('hex');
    this.q('INSERT INTO sessions VALUES (?,?)').run(sha(token), pid);
    return token;
  }
  session(token) { const r = this.q('SELECT pid FROM sessions WHERE token = ?').get(sha(token)); return r ? this.player(r.pid) : null; }
  closeSession(token) { this.q('DELETE FROM sessions WHERE token = ?').run(sha(token)); }

  // --- partite ---
  elo(pid, game) { return this.q('SELECT elo FROM ratings WHERE pid = ? AND game = ?').get(pid, game)?.elo ?? START_ELO; }

  saveMatch({ game, n, opts, started, winner, scores, rounds, seats, ranked, forfeit }) {
    return this.tx(() => {
      const teams = scores.length, delta = seats.map(() => 0);
      if (ranked) {
        const elo = seats.map(s => this.elo(s.pid, game));
        const avg = Array.from({ length: teams }, (_, t) => { const e = elo.filter((_, i) => seats[i].team === t); return e.reduce((a, b) => a + b, 0) / e.length; });
        seats.forEach((s, i) => {
          let d = 0;
          for (let t = 0; t < teams; t++) {
            if (t === s.team || (s.team !== winner && t !== winner)) continue; // conta solo il confronto con chi ha vinto
            d += (s.team === winner ? 1 : 0) - 1 / (1 + 10 ** ((avg[t] - avg[s.team]) / 400));
          }
          delta[i] = Math.round(K * d);
          this.q('INSERT INTO ratings VALUES (?,?,?) ON CONFLICT DO UPDATE SET elo = excluded.elo').run(s.pid, game, elo[i] + delta[i]);
          s.elo = elo[i];
        });
      }
      seats.forEach((s, i) => { s.delta = delta[i]; });
      const id = Number(this.q('INSERT INTO matches (game,n,opts,started,ended,winner,scores,ranked,forfeit,seats,rounds) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
        .run(game, n, JSON.stringify(opts), started, Date.now(), winner, JSON.stringify(scores), +ranked, +forfeit, JSON.stringify(seats), JSON.stringify(rounds)).lastInsertRowid);
      for (const s of seats) if (s.pid) this.q('INSERT INTO match_players VALUES (?,?,?,?,?)').run(id, s.pid, s.team, +(s.team === winner && !s.left), s.delta);
      return { id, delta };
    });
  }

  row(m) {
    return { id: m.id, game: m.game, n: m.n, started: m.started, ended: m.ended, winner: m.winner, ranked: !!m.ranked, forfeit: !!m.forfeit,
      opts: JSON.parse(m.opts), scores: JSON.parse(m.scores), seats: JSON.parse(m.seats) };
  }
  history({ pid = null, before = null, limit = 20 }) {
    const cols = 'm.id, m.game, m.n, m.opts, m.started, m.ended, m.winner, m.scores, m.ranked, m.forfeit, m.seats', top = before ?? Number.MAX_SAFE_INTEGER;
    const rows = pid
      ? this.q(`SELECT ${cols} FROM matches m JOIN match_players p ON p.match_id = m.id WHERE p.pid = ? AND m.id < ? ORDER BY m.id DESC LIMIT ?`).all(pid, top, limit)
      : this.q(`SELECT ${cols} FROM matches m WHERE m.id < ? ORDER BY m.id DESC LIMIT ?`).all(top, limit);
    return rows.map(r => this.row(r));
  }
  match(id) {
    const m = this.q('SELECT * FROM matches WHERE id = ?').get(id);
    return m && { ...this.row(m), rounds: JSON.parse(m.rounds) };
  }

  ranking(game) {
    return this.q(`SELECT p.id, p.name, p.avatar, r.elo, COUNT(m.id) AS played, COALESCE(SUM(mp.won), 0) AS won
      FROM ratings r JOIN players p ON p.id = r.pid
      LEFT JOIN match_players mp ON mp.pid = p.id AND mp.match_id IN (SELECT id FROM matches WHERE game = r.game AND ranked = 1)
      LEFT JOIN matches m ON m.id = mp.match_id
      WHERE r.game = ? GROUP BY p.id ORDER BY r.elo DESC, won DESC LIMIT 100`).all(game);
  }

  streak(pid) {
    const rows = this.q('SELECT won FROM match_players WHERE pid = ? ORDER BY match_id DESC LIMIT 100').all(pid);
    let k = 0;
    while (k < rows.length && rows[k].won === rows[0].won) k++;
    return { won: !!rows[0]?.won, count: k };
  }

  profile(pid) {
    const p = this.player(pid);
    if (!p) return null;
    const games = this.q('SELECT m.game, COUNT(*) AS played, SUM(p.won) AS won FROM match_players p JOIN matches m ON m.id = p.match_id WHERE p.pid = ? GROUP BY m.game').all(pid);
    const rivals = this.q(`SELECT o.pid AS id, pl.name, pl.avatar, COUNT(*) AS played, SUM(p.won) AS won
      FROM match_players p JOIN match_players o ON o.match_id = p.match_id AND o.team <> p.team JOIN players pl ON pl.id = o.pid
      WHERE p.pid = ? GROUP BY o.pid ORDER BY played DESC, won DESC LIMIT 12`).all(pid);
    const mates = this.q(`SELECT o.pid AS id, pl.name, pl.avatar, COUNT(*) AS played, SUM(p.won) AS won
      FROM match_players p JOIN match_players o ON o.match_id = p.match_id AND o.team = p.team AND o.pid <> p.pid JOIN players pl ON pl.id = o.pid
      WHERE p.pid = ? GROUP BY o.pid ORDER BY won DESC LIMIT 6`).all(pid);
    const elo = Object.fromEntries(this.q('SELECT game, elo FROM ratings WHERE pid = ?').all(pid).map(r => [r.game, r.elo]));
    return { ...p, games, rivals, mates, elo, streak: this.streak(pid), badges: this.badges(pid) };
  }

  badges(pid) { return this.q('SELECT key, at FROM badges WHERE pid = ? ORDER BY at').all(pid); }
  award(pid, key) { return this.q('INSERT OR IGNORE INTO badges VALUES (?,?,?)').run(pid, key, Date.now()).changes > 0; }

  // --- chiacchiere e tavoli aperti ---
  say(pid, text) { this.q('INSERT INTO chat (pid, text, at) VALUES (?,?,?)').run(pid, text, Date.now()); }
  chat() { return this.q('SELECT c.id, c.text, c.at, p.id AS pid, p.name, p.avatar FROM chat c JOIN players p ON p.id = c.pid ORDER BY c.id DESC LIMIT 60').all().reverse(); }
  saveLive(t) { this.q('INSERT INTO live VALUES (?,?) ON CONFLICT DO UPDATE SET json = excluded.json').run(t.id, JSON.stringify(t)); }
  dropLive(id) { this.q('DELETE FROM live WHERE id = ?').run(id); }
  loadLive() { return this.q('SELECT json FROM live').all().map(r => JSON.parse(r.json)); }
}
