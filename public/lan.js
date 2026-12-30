// Connessione al server in LAN: domande con risposta (ask) ed eventi (on). Si ricollega da sola.
const waiting = new Map(), handlers = new Map();
let ws, n = 0, delay = 400;

export const on = (ev, fn) => handlers.set(ev, fn);
const emit = (ev, data) => handlers.get(ev)?.(data);

export function ask(t, data = {}) {
  return new Promise((ok, no) => {
    if (ws?.readyState !== 1) return no(new Error('Collegamento perso: un attimo…'));
    const id = ++n;
    waiting.set(id, { ok, no });
    ws.send(JSON.stringify({ ...data, t, id }));
  });
}

export function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.onopen = () => { delay = 400; emit('open'); };
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (!m.re) return emit(m.ev, m.data);
    const w = waiting.get(m.re);
    waiting.delete(m.re);
    if (m.err) w?.no(new Error(m.err)); else w?.ok(m.data);
  };
  ws.onclose = () => {
    for (const w of waiting.values()) w.no(new Error('Collegamento perso'));
    waiting.clear();
    emit('down');
    setTimeout(connect, delay);
    delay = Math.min(delay * 1.6, 5000);
  };
}

export const token = {
  get: () => localStorage.getItem('circolo.token'),
  set: v => (v ? localStorage.setItem('circolo.token', v) : localStorage.removeItem('circolo.token')),
};
