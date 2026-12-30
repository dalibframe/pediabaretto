// Connessione a Supabase. I comandi vanno alla funzione "baretto"; gli eventi arrivano con Realtime, su due canali
// privati: la sala e il proprio. Quelli causati da un proprio comando arrivano già con la risposta.
import config from './config.js';

const handlers = new Map(), visti = new Set(), PING = 20000;
let sb, dentro = false, pid = null, canali = [], iscritti = 0, giu = false;
let nTavolo = 0, nSala = 0, tavolo = null, sveglia = null;

export const on = (ev, fn) => handlers.set(ev, fn);
const emit = (ev, data) => handlers.get(ev)?.(data);
export const token = { get: () => dentro, set: () => {} }; // la sessione la tiene supabase-js

async function chiama(t, data = {}) {
  const { data: { session } } = await sb.auth.getSession();
  let r;
  try {
    const headers = { 'Content-Type': 'application/json', apikey: config.key, ...(session && { Authorization: `Bearer ${session.access_token}` }) };
    r = await (await fetch(`${config.url}/functions/v1/baretto`, { method: 'POST', headers, body: JSON.stringify({ ...data, t }) })).json();
  } catch { cade(); throw new Error('Collegamento perso: un attimo…'); }
  r.events?.forEach(arriva);
  if (r.senzaPosto) dentro = false;
  if (r.err || r.data === undefined) throw new Error(r.err ?? 'Qualcosa è andato storto');
  return r.data;
}

// Ogni evento ha un numero: i doppioni si scartano, e uno stato vecchio non copre mai uno nuovo.
function arriva({ id, ev, data, n, tra }) {
  if (visti.has(id)) return;
  visti.add(id);
  if (visti.size > 400) visti.delete(visti.values().next().value);
  if (ev === 'lobby') { if (n < nSala) return; nSala = n; }
  if (ev === 'table') { if (n < nTavolo) return; nTavolo = n; tavolo = data; programma(tra); }
  if (ev === 'closed' && data.id === tavolo?.id) { if (n < nTavolo) return; nTavolo = n; tavolo = null; clearTimeout(sveglia); }
  emit(ev, data);
}

// Supabase non tiene un processo acceso: quando tocca a un bot, o scade un tempo, è un browser del tavolo a bussare.
// Decide comunque il server. Si va in ordine di posto: se il primo non bussa, dopo poco lo fa il secondo.
function programma(tra) {
  clearTimeout(sveglia);
  if (tra == null || !tavolo) return;
  const chi = tavolo.seats.filter(s => s?.pid && s.online && !s.left).findIndex(s => s.pid === pid), { id } = tavolo;
  sveglia = setTimeout(async () => {
    try { const altro = await chiama('tick', { table: id }); if (altro != null) programma(altro); } catch { if (tavolo?.id === id) programma(3000); }
  }, tra + 40 + (chi < 0 ? 4 : chi) * 700);
}

const batti = (tutto = false) => chiama('ping', { n: nTavolo, table: tavolo?.id, tutto });

function cade() {
  if (giu || !dentro) return;
  giu = true;
  emit('down');
  const riprova = () => setTimeout(async () => { try { await batti(); su(); } catch { if (giu) riprova(); } }, 3000);
  riprova();
}
function su() { if (giu && iscritti === canali.length) { giu = false; emit('open'); } }

async function ascolta(id) {
  if (pid === id && canali.length) return;
  await Promise.all(canali.map(c => sb.removeChannel(c)));
  pid = id; iscritti = 0;
  await sb.realtime.setAuth();
  canali = ['baretto:sala', `baretto:g:${id}`].map(nome => {
    let ok = false;
    return sb.channel(nome, { config: { private: true } }).on('broadcast', { event: 'e' }, ({ payload }) => arriva(payload.m)).subscribe(stato => {
      if ((stato === 'SUBSCRIBED') === ok) return;
      ok = !ok;
      iscritti += ok ? 1 : -1;
      if (!ok) return cade();
      if (iscritti === 2) { if (giu) su(); else batti(true).catch(() => {}); } // recupera quello che è successo nel frattempo
    });
  });
}

const DOMINIO = 'dalibframe.github.io'; // Supabase Auth vuole un'email: è inventata e non riceve mai niente
async function indirizzo(name) { // la stessa regola è in supabase/functions/_shared/mondo.js
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(name.trim().replace(/\s+/g, ' ').toLowerCase())));
  return `${[...h.slice(0, 20)].map(b => b.toString(16).padStart(2, '0')).join('')}@${DOMINIO}`;
}

async function entra() {
  const r = await chiama('hello');
  dentro = true;
  await ascolta(r.me.id);
  return r;
}

export async function ask(t, data = {}) {
  if (t === 'hello') return entra().catch(e => { if (dentro) throw e; return sb.auth.signOut({ scope: 'local' }).then(() => null); });
  if (t === 'register') await chiama('register', data);
  if (t === 'register' || t === 'login') {
    const { error } = await sb.auth.signInWithPassword({ email: await indirizzo(data.name), password: data.pin });
    if (error) throw new Error(error.status === 429 ? 'Troppi tentativi: riprova tra un po’' : error.status === 400 ? 'Nome o password sbagliati' : 'Collegamento perso: un attimo…');
    return entra();
  }
  if (t === 'logout') { await chiama('logout').catch(() => {}); return sb.auth.signOut({ scope: 'local' }); }
  return chiama(t, data);
}

export async function connect() {
  await new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src: 'vendor/supabase.js', onload: ok, onerror: no })));
  sb = window.supabase.createClient(config.url, config.key, { auth: { storageKey: 'pediabaretto', detectSessionInUrl: false } });
  dentro = !!(await sb.auth.getSession()).data.session;
  setInterval(() => { if (dentro && !giu) batti().catch(() => {}); }, PING);
  addEventListener('visibilitychange', () => { if (!document.hidden && dentro && !giu) batti(true).catch(() => {}); });
  emit('open');
}
