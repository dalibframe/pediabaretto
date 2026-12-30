// Client di prova: lo stesso protocollo del browser.
import { createServer } from 'node:http';
import { once } from 'node:events';
import { attach } from '../src/ws.js';
import { Store } from '../src/db.js';
import { Baretto } from '../src/baretto.js';

export async function open(file = ':memory:', speed = 0.004) {
  const store = new Store(file), baretto = new Baretto(store, { speed, rate: 1e5 }), http = createServer();
  attach(http, '/ws', ws => baretto.connect(ws));
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const clients = [];
  return {
    store, baretto,
    async client(name) {
      const c = new Client(`ws://127.0.0.1:${http.address().port}/ws`);
      clients.push(c);
      await c.ready;
      if (name) c.token = (c.me = await c.ask('register', { name, pin: '1234', avatar: 3 })).token;
      return c;
    },
    async close() {
      clients.forEach(c => c.ws.close());
      baretto.stop();
      http.close();
      await new Promise(r => setTimeout(r, 30));
      store.db.close();
    },
  };
}

export class Client {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.n = 0;
    this.wait = new Map();
    this.events = [];
    this.watch = new Set();
    this.table = null;
    this.auto = false;
    this.ready = once(this.ws, 'open');
    this.ws.addEventListener('message', e => {
      const m = JSON.parse(e.data);
      if (m.re) {
        const w = this.wait.get(m.re);
        this.wait.delete(m.re);
        if (m.err) w.no(new Error(m.err)); else w.ok(m.data);
        return;
      }
      this.events.push(m);
      if (m.ev === 'table') { this.table = m.data; if (this.auto) this.act(); }
      for (const f of this.watch) f();
    });
  }
  ask(t, data = {}) {
    return new Promise((ok, no) => {
      const id = ++this.n;
      this.wait.set(id, { ok, no });
      this.ws.send(JSON.stringify({ t, id, ...data }));
    });
  }
  act() {
    const h = this.table.hand;
    if (this.table.status === 'play' && h?.legal.length) this.ask('move', h.legal[(Math.random() * h.legal.length) | 0]).catch(() => {});
    if (this.table.status === 'between' && !this.table.ready.includes(this.me.me.id)) this.ask('ready').catch(() => {});
  }
  until(test, ms = 15000, what = 'condizione') {
    return new Promise((ok, no) => {
      const f = () => { const r = test(this); if (r) { this.watch.delete(f); clearTimeout(k); ok(r); } };
      const k = setTimeout(() => { this.watch.delete(f); no(new Error(`tempo scaduto: ${what}`)); }, ms);
      this.watch.add(f);
      f();
    });
  }
  event(name) { return this.until(() => this.events.find(e => e.ev === name)?.data, 5000, `evento ${name}`); }
}
