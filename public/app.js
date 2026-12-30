// Avvio, navigazione ed eventi dal server.
import { ask, connect, on, token } from './net.js';
import { h, avatar, toast, oops, GAMES, goal } from './ui.js';
import { Login, Lobby, History, Ranking, Profile, Rules } from './pages.js';
import { TableScreen, Replay } from './table.js';
import { play as sound } from './sound.js';
import * as radio from './radio.js';
import * as aspetto from './aspetto.js';

const app = document.getElementById('app'), state = { me: null, lobby: { players: [], tables: [], urls: [] }, chat: [], badges: [], table: null };
let screen = null, route = null;
const invites = new Map();

const go = (to, force = false) => {
  if (location.hash.replace(/^#\/?/, '') === to) { if (force || !screen) draw(true); return; }
  location.hash = `#/${to}`;
};

function mount(s, bare = false) {
  screen?.destroy?.();
  screen = s;
  radio.tavolo(state.table, state.me?.id);
  const nav = [['', 'Sala'], ['classifica', 'Classifica'], ['storico', 'Storico'], ['regole', 'Regole']], here = route?.split('/')[0];
  app.replaceChildren(...(bare || !state.me ? [] : [h('header.awning', {}, h('a.logo', { href: '#/' }, 'PediaBaretto'), h('nav', {}, nav.map(([k, l]) => h('a', { href: `#/${k}`, 'aria-current': here === k ? 'page' : null }, l))), radio.bottone(),
    h('a.mechip', { href: `#/p/${state.me.id}`, title: 'La tua scheda' }, avatar(state.me.avatar, 32), h('b', {}, state.me.name)))]), s.root);
  document.title = 'PediaBaretto';
  if (!bare) scrollTo(0, 0);
}

async function draw(force = false) {
  const to = location.hash.replace(/^#\/?/, '');
  if (!state.me) { route = null; return mount(Login(enter)); }
  if (to === route && !force) return;
  // Chi smette di guardare un tavolo se ne va davvero.
  if (route?.startsWith('guarda/') && state.table?.me === -1 && to !== route) { ask('leave', { table: state.table.id }).catch(() => {}); state.table = null; }
  route = to;
  const [page, a, b] = to.split('/');
  if (page === 't') return ask('join', { code: a }).then(() => go('tavolo')).catch(e => { oops(e); go(''); });
  if (page === 'guarda') {
    try { state.table = await ask('watch', { table: a }); } catch (e) { oops(e); return go(''); }
    if (state.table.me >= 0) return go('tavolo');
    return openTable();
  }
  if (page === 'tavolo') return state.table && state.table.me >= 0 ? openTable() : go('');
  if (page === 'moviola') return mount(new Replay(Number(a), Number(b) || 0, go), true);
  if (page === 'storico') return mount(History(state, go));
  if (page === 'classifica') return mount(Ranking(state, go));
  if (page === 'regole') return mount(Rules());
  if (page === 'p') return mount(Profile(state, go, Number(a)));
  mount(new Lobby(state, go));
}
function openTable() {
  mount(new TableScreen(state, go), true);
  screen.update(state.table);
}

function enter(r) {
  Object.assign(state, { me: r.me, lobby: r.lobby, chat: r.chat, badges: r.badges });
  aspetto.entra(state);
  invites.forEach(close => close());
  invites.clear();
  r.invites.forEach(showInvite);
  const to = location.hash.replace(/^#\/?/, '');
  route = null;
  if (r.table && (!to || to === 'tavolo')) go('tavolo', true); else draw(true);
}

function showInvite(i) {
  sound('invite');
  const answer = ok => ask('reply', { invite: i.id, ok }).then(() => { if (ok) go('tavolo'); }).catch(e => { oops(e); drop(i.id); });
  invites.set(i.id, toast(h('div.inv', {}, avatar(i.from.avatar, 46), h('div', {}, h('b', {}, `${i.from.name} ti invita`), h('p', {}, `${GAMES[i.table.game].name} in ${i.table.n}, ${goal(i.table.game, i.table.target)}. ${i.table.name}.`),
    h('div.row', {}, h('button.primary', { type: 'button', onclick: () => answer(true) }, 'Mi siedo'), h('button.ghost', { type: 'button', onclick: () => answer(false) }, 'Stavolta passo')))), { ms: 0, cls: 'wide' }));
}
const drop = id => { invites.get(id)?.(); invites.delete(id); };

const isTable = () => screen instanceof TableScreen;
on('open', async () => {
  document.body.classList.remove('down');
  try {
    const r = token.get() ? await ask('hello', { token: token.get() }) : null;
    if (r) return enter(r);
    token.set(null);
    state.me = null;
    draw(true);
  } catch { /* si riprova alla prossima connessione */ }
});
on('down', () => document.body.classList.add('down'));
on('lobby', d => { state.lobby = d; if (screen instanceof Lobby) screen.update(); else if (isTable() && state.table?.status === 'wait') screen.drawOver(state.table); });
on('chat', m => { state.chat = [...state.chat, m].slice(-60); if (screen instanceof Lobby) screen.said(m); });
on('table', t => {
  const old = state.table;
  state.table = t;
  radio.tavolo(t, state.me?.id);
  if (isTable()) return screen.update(t);
  if (t.status === 'play' && t.me >= 0 && t.hand.turn === t.me && old?.hand?.turn !== t.me) toast(h('span', {}, 'Tocca a te! ', h('a', { href: '#/tavolo' }, 'Torna al tavolo')));
});
on('closed', ({ id, reason }) => {
  if (state.table?.id !== id) return;
  state.table = null;
  radio.tavolo(null);
  if (isTable()) { toast(reason); go(''); }
});
on('talk', m => { state.table?.chat.push(m); if (isTable()) screen.said(m); }); // anche se sono in un'altra pagina
on('battuta', x => { if (isTable()) screen.battuta(x); });
on('lancio', x => { if (isTable()) screen.lancio(x); });
on('sign', s => { if (isTable()) screen.signed(s); });
on('wake', name => { sound('knock'); toast(`${name} bussa sul tavolo: tocca a te!`, { cls: 'loud' }); navigator.vibrate?.([80, 60, 80]); });
on('note', text => toast(text));
on('invite', showInvite);
on('uninvite', drop);
on('badge', b => (isTable() ? (screen.medals ??= []).push(b) : toast(h('div.medal', {}, h('span', {}, '🏅'), h('div', {}, h('b', {}, `Medaglia: ${b.name}`), h('p', {}, b.text))), { ms: 7000, cls: 'wide' })));

addEventListener('hashchange', () => draw());
connect();
