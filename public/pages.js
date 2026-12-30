// Le stanze del baretto: ingresso, sala, classifica, storico, schede, regole.
import { ask, token, online } from './net.js';
import { h, avatar, toast, oops, dialog, choice, check, when, signed, GAMES, goal, punti, volto } from './ui.js';
import { VOLTI } from './facce.js';
import { cardUrl, AVATARS, SUITS } from './cards.js';
import { pieceUrl } from './pieces.js';
import { biliaUrl } from './bilie.js';
import { resultTable, shareBox, teamName, SIGNS } from './table.js';
import { apri as apriAspetto, seme } from './aspetto.js';

const pct = (won, played) => (played ? `${Math.round((won / played) * 100)}%` : '–');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// ---------- ingresso ----------
export function Login(done) {
  let isNew = !localStorage.getItem('circolo.nome'), face = Math.floor(Math.random() * AVATARS);
  const root = h('main.login');
  const draw = () => {
    const name = h('input', { type: 'text', maxLength: 16, required: true, autocomplete: 'username', value: localStorage.getItem('circolo.nome') ?? '' });
    const pin = h('input', { type: 'password', ...(online ? { minLength: 8, maxLength: 72, ...(isNew && { pattern: '(?=.*\\p{L})(?=.*[0-9]).*', title: 'Almeno 8 caratteri, con lettere e numeri' }) } : { inputMode: 'numeric', pattern: '[0-9]{4,8}', minLength: 4, maxLength: 8 }), required: true, autocomplete: isNew ? 'new-password' : 'current-password' });
    const submit = async e => {
      e.preventDefault();
      try {
        const r = await ask(isNew ? 'register' : 'login', { name: name.value, pin: pin.value, avatar: face });
        localStorage.setItem('circolo.nome', r.me.name);
        token.set(r.token);
        done(r);
      } catch (err) { oops(err); }
    };
    root.replaceChildren(
      h('div.fan', { 'aria-hidden': 'true' }, [0, 10, 20, 30].map((c, i) => h('img', { src: cardUrl(c), alt: '', style: { '--r': `${(i - 1.5) * 13}deg`, '--x': `${(i - 1.5) * 52}px`, '--y': `${Math.abs(i - 1.5) * 13}px` } }))),
      h('h1.sign', {}, 'PediaBaretto'), h('p.motto', {}, 'Carte, dama, scacchi e biliardo'),
      h('form.panel', { onsubmit: submit },
        h('div.tabs', { role: 'tablist' }, [[true, 'Sono nuovo'], [false, 'Ho già un posto']].map(([v, l]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(v === isNew), onclick: () => { isNew = v; draw(); } }, l))),
        h('label.field', {}, 'Nome', name),
        h('label.field', {}, online ? (isNew ? 'Scegli una password: almeno 8 caratteri, lettere e numeri' : 'Password') : isNew ? 'Scegli un PIN di almeno 4 cifre' : 'PIN', pin),
        isNew ? h('fieldset.faces', {}, h('legend', {}, 'Che faccia hai?'), Array.from({ length: AVATARS }, (_, i) => h('label', {}, h('input', { type: 'radio', name: 'face', checked: i === face, 'aria-label': `Figura ${i + 1}`, onchange: () => { face = i; } }), avatar(i, 46)))) : null,
        h('button.primary.big', {}, isNew ? 'Entra nel baretto' : 'Bentornato'),
        isNew ? null : h('small.muted', {}, online ? 'Password dimenticata? La può cambiare chi gestisce il baretto.' : 'PIN dimenticato? Lo può cambiare chi ospita il baretto.')));
  };
  draw();
  return { root };
}

// ---------- sala ----------
export class Lobby {
  constructor(state, go) {
    this.state = state; this.go = go;
    this.tables = h('div.tables'); this.people = h('ul.people'); this.lines = h('div.lines'); this.back = h('div');
    const input = h('input', { type: 'text', maxLength: 240, placeholder: 'Di’ qualcosa a tutti', 'aria-label': 'Messaggio per la sala', autocomplete: 'off' });
    this.root = h('main.lobby', {}, h('div.main', {}, this.back,
      h('section', {}, h('h2', {}, 'Apri un tavolo'), h('div.games', {}, Object.entries(GAMES).map(([k, g]) => h('button.game', { type: 'button', class: k, onclick: () => createBox(state, go, k) },
        h('span.art', { 'aria-hidden': 'true' }, g.board ? g.pieces.map(p => h('img.piece', { src: pieceUrl(k, p), alt: '' })) : g.bilie ? g.bilie.map(i => h('img.bilia', { src: biliaUrl(i), alt: '' })) : (k === 'trittico' ? [30, 6, 22] : [g.card, g.card === 6 || g.card === 9 ? g.card + 10 : g.card + 1]).map(c => h('img', { src: cardUrl(c), alt: '' }))), h('b', {}, g.name), h('small', {}, g.text))))),
      h('section', {}, h('h2', {}, 'Tavoli'), this.tables)),
    h('aside', {}, h('section.panel', {}, h('div.row.between', {}, h('h2', {}, 'Al baretto'), h('button.link', { type: 'button', onclick: () => shareBox(state) }, 'Fai entrare qualcuno')), this.people),
      h('section.panel.chat', {}, h('h2', {}, 'Chiacchiere'), this.lines, h('form', { onsubmit: e => { e.preventDefault(); const text = input.value.trim(); if (text) ask('say', { text }).catch(oops); input.value = ''; } }, input, h('button.primary', {}, 'Invia')))));
    this.lines.replaceChildren(...state.chat.map(m => this.line(m)));
    this.update();
    requestAnimationFrame(() => { this.lines.scrollTop = 1e6; });
  }
  line(m) { return h('p', {}, h('b', {}, m.name), ' ', m.text, h('time', {}, new Date(m.at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }))); }
  said(m) { this.lines.append(this.line(m)); this.lines.scrollTop = 1e6; }

  update() {
    const { lobby, me } = this.state, mine = lobby.players.find(p => p.id === me.id)?.table, my = lobby.tables.find(t => t.id === mine);
    this.back.replaceChildren(my ? h('button.resume', { type: 'button', onclick: () => this.go('tavolo') }, h('b', {}, my.status === 'wait' ? 'Il tuo tavolo ti aspetta' : 'Hai una partita in corso'), h('span', {}, `Torna a ${my.name}`)) : '');
    const open = lobby.tables.filter(t => t.id !== mine).sort((a, b) => (a.status !== 'wait') - (b.status !== 'wait'));
    this.tables.replaceChildren(...(open.length ? open.map(t => this.row(t)) : [h('p.none', {}, my ? 'Nessun altro tavolo aperto.' : 'Nessun tavolo aperto. Scegli un gioco qui sopra: se manca gente, si siedono i bot.')]));
    const players = lobby.players.slice().sort((a, b) => b.online - a.online || (b.id === me.id) - (a.id === me.id) || b.seen - a.seen);
    this.people.replaceChildren(...players.slice(0, 40).map(p => h('li', { class: p.online ? 'on' : 'off' }, h('button.who', { type: 'button', onclick: () => this.go(`p/${p.id}`) }, avatar(p.avatar, 36, p.online ? '' : 'off'), h('span', {}, h('b', {}, p.name), h('small', {}, p.id === me.id ? 'sei tu' : !p.online ? `visto ${when(p.seen)}` : p.playing ? 'sta giocando' : p.table ? 'a un tavolo' : 'libero'))),
      p.id !== me.id && !p.playing ? h('button.link', { type: 'button', onclick: () => (my?.status === 'wait' ? ask('invite', { pid: p.id }).then(() => toast(`Invito mandato a ${p.name}`)).catch(oops) : createBox(this.state, this.go, 'briscola', p)) }, my?.status === 'wait' ? 'Invita' : 'Sfida') : null)));
  }
  row(t) {
    const free = t.seats.filter(s => !s || s.bot).length, wait = t.status === 'wait';
    const enter = () => ask('join', { table: t.id }).then(() => this.go('tavolo')).catch(oops);
    return h('article.trow', {}, h('div', {}, h('b', {}, t.name), h('small', {}, `${GAMES[t.game].name} in ${t.n}, ${goal(t.game, t.opts.target)}${t.opts.private ? ' · privato' : ''}${t.scores && !GAMES[t.game].board ? ` · ${punti(t.scores)}` : ''}`)),
      h('div.faces', {}, t.seats.map(s => (s ? h('span', { title: s.name }, volto(s, 34)) : h('span.avatar.hole', { style: { width: '34px', height: '34px' } }, '?')))),
      wait && free ? h('button.primary', { type: 'button', onclick: enter }, 'Siediti') : t.opts.private ? null : h('button.ghost', { type: 'button', onclick: () => this.go(`guarda/${t.id}`) }, 'Guarda'));
  }
}

function createBox(state, go, game, guest = null) {
  const saved = JSON.parse(localStorage.getItem('circolo.scelte') ?? '{}');
  const o = { n: 2, level: 2, timer: 0, clock: 10, private: false, accuse: true, ...saved };
  const pick = new Set(guest ? [guest.id] : []);
  const body = h('div.create'), d = dialog(guest ? `Sfida ${guest.name}` : 'Apri un tavolo', body);
  const draw = () => {
    const g = GAMES[game];
    if (!g.players.includes(o.n)) o.n = g.players[0];
    if (!g.targets.includes(o.target)) o.target = g.target;
    const others = state.lobby.players.filter(p => p.online && p.id !== state.me.id);
    const send = now => {
      const { n, ...opts } = o;
      localStorage.setItem('circolo.scelte', JSON.stringify(o));
      ask('create', { game, n, opts, invite: now ? [] : [...pick], now }).then(() => { d.close(); go('tavolo'); }).catch(oops);
    };
    body.replaceChildren(...[
      choice('Gioco', 'game', Object.entries(GAMES).map(([k, x]) => [k, x.name]), game, v => { game = v; draw(); }),
      g.players.length > 1 && choice('Giocatori', 'n', g.players.map(n => [n, n === 4 ? '4, a coppie' : String(n)]), o.n, v => { o.n = v; draw(); }),
      g.targets.length > 1 ? choice(game === 'briscola' || game === 'biliardo' ? 'Vince chi arriva a' : game === 'chiamata' ? 'Quanto dura' : 'Si gioca a', 'target', g.targets.map(t => [t, `${t} ${g.unit[t === 1 ? 0 : 1]}`]), o.target, v => { o.target = v; }) : game === 'trittico' && h('p.muted', {}, 'Una smazzata di briscola, una di scopa, una di tressette. Chi vince due giochi vince il Trittico.'),
      g.board ? choice('Orologio', 'clock', [[0, 'Con calma'], [15, '15 minuti a testa'], [10, '10 minuti'], [5, '5 minuti']], o.clock, v => { o.clock = v; })
        : choice(game === 'biliardo' ? 'Tempo per tiro' : 'Tempo per mossa', 'timer', [[0, 'Con calma'], [60, '60 secondi'], [30, '30 secondi']], o.timer, v => { o.timer = v; }),
      choice(g.board || game === 'biliardo' ? 'Se giochi col bot' : 'Bot', 'level', [[1, 'Tranquilli'], [2, 'Svegli'], [3, 'Spietati']], o.level, v => { o.level = v; }),
      h('details', {}, h('summary', {}, 'Varianti'),
        game === 'tressette' || game === 'trittico' ? check('Accuse', 'Napoletana e buongioco valgono punti', o.accuse, v => { o.accuse = v; }) : null,
        game === 'scopa' || game === 'trittico' || game === 'scopone' ? [check('Napola', `Asso, due e tre di ${SUITS[0]}: 3 punti, e uno in più per ogni carta di seguito`, o.napola, v => { o.napola = v; }), check('Re bello', `Il re di ${SUITS[0]} vale un punto`, o.rebello, v => { o.rebello = v; }), game !== 'scopone' && check('Asso pigliatutto', 'L’asso prende tutta la tavola, ma non fa scopa', o.asso, v => { o.asso = v; })] : null,
        game === 'biliardo' ? check('Dichiara la buca', 'Prima di tirare la 8 si dice in quale buca va: se cade in un’altra si perde', o.dichiara, v => { o.dichiara = v; }) : null,
        check('Tavolo privato', 'Si entra solo con invito o codice', o.private, v => { o.private = v; })),
      others.length ? h('fieldset.choice', {}, h('legend', {}, 'Invita subito'), others.map(p => h('label', {}, h('input', { type: 'checkbox', checked: pick.has(p.id), onchange: e => (e.target.checked ? pick.add(p.id) : pick.delete(p.id)) }), h('span', {}, avatar(p.avatar, 22), p.name)))) : null,
      h('div.row.end', {}, guest ? null : h('button.ghost', { type: 'button', onclick: () => send(true) }, 'Gioca subito coi bot'), h('button.primary', { type: 'button', onclick: () => send(false) }, guest ? 'Manda la sfida' : 'Apri il tavolo'))].filter(Boolean));
  };
  draw();
}

// ---------- storico ----------
function matchRow(m, go, pid = null) {
  const teams = m.scores.map((_, t) => t), seat = m.seats.find(s => s.pid === pid);
  const note = m.forfeit ? 'a tavolino' : m.ranked ? (m.winner < 0 ? 'patta' : null) : m.winner < 0 ? 'patta, amichevole coi bot' : 'amichevole coi bot';
  return h('button.match', { type: 'button', class: seat && m.winner >= 0 ? (seat.team === m.winner && !seat.left ? 'won' : 'lost') : null, onclick: () => matchBox(m.id, go) },
    h('span.when', {}, h('b', {}, `${GAMES[m.game].name}${m.n === 2 ? '' : ` in ${m.n}`}`), h('small', {}, [when(m.ended), note].filter(Boolean).join(' · '))),
    h('span.sides', {}, teams.map(t => h('span', { class: t === m.winner ? 'winner' : null }, h('span.faces', {}, m.seats.filter(s => s.team === t).map(s => volto(s, 26))), h('span', {}, teamName(m.seats, m.n, t)), h('b', {}, punti([m.scores[t]]))))),
    seat && m.ranked ? h('span.delta', { class: seat.delta >= 0 ? 'up' : 'down' }, signed(seat.delta)) : h('span'));
}
async function matchBox(id, go) {
  try {
    const m = await ask('match', { match: id }), names = m.scores.map((_, t) => teamName(m.seats, m.n, t)), min = Math.max(1, Math.round((m.ended - m.started) / 60000));
    const d = dialog(`${GAMES[m.game].name} · ${when(m.ended)}`, h('p', {}, `${m.winner < 0 ? 'Patta' : `${m.n === 4 ? 'Vincono' : 'Vince'} ${names[m.winner]}`}${m.game === 'chiamata' ? ` con ${punti([m.scores[m.winner]])} punti` : `, ${punti(m.scores)}`}. Durata: ${plural(min, 'minuto', 'minuti')}.`),
      m.rounds.map((r, i) => h('details', { open: m.rounds.length === 1 }, h('summary', {}, r.result.motivo ?? `${i + 1}ª smazzata${m.game === 'trittico' ? `, ${GAMES[r.g].name.toLowerCase()}` : ''}`, h('span', {}, r.result.chiamata ? `${r.result.chiamata.presi} a ${120 - r.result.chiamata.presi}` : punti(r.result.scores))), r.result.rows.length ? resultTable(r.result, names) : null,
        h('button.ghost', { type: 'button', onclick: () => { d.close(); go(`moviola/${id}/${i}`); } }, 'Guarda alla moviola'))));
  } catch (e) { oops(e); }
}
function matchList(pid, go) {
  const list = h('div.matches'), more = h('button.ghost', { type: 'button', hidden: true, onclick: () => load() }, 'Partite più vecchie');
  let before = null;
  const load = async () => {
    try {
      const rows = await ask('history', { pid, before });
      if (!rows.length && before == null) list.append(h('p.none', {}, 'Ancora nessuna partita finita.'));
      list.append(...rows.map(m => matchRow(m, go, pid)));
      before = rows.at(-1)?.id ?? before;
      more.hidden = rows.length < 20;
    } catch (e) { oops(e); }
  };
  load();
  return h('div', {}, list, more);
}
export function History(state, go) {
  const body = h('div');
  const show = mine => {
    tabs.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-selected', String((i === 1) === mine)));
    body.replaceChildren(matchList(mine ? state.me.id : null, go));
  };
  const tabs = h('div.tabs', { role: 'tablist' }, h('button', { type: 'button', role: 'tab', onclick: () => show(false) }, 'Di tutti'), h('button', { type: 'button', role: 'tab', onclick: () => show(true) }, 'Le mie'));
  show(false);
  return { root: h('main.page', {}, h('h1', {}, 'Storico'), h('div.panel', {}, tabs, body)) };
}

// ---------- classifica ----------
export function Ranking(state, go) {
  const body = h('div'), tabs = h('div.tabs', { role: 'tablist' }, Object.entries(GAMES).map(([k, g]) => h('button', { type: 'button', role: 'tab', id: `r-${k}`, onclick: () => show(k) }, g.name)));
  const show = async game => {
    tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b.id === `r-${game}`)));
    try {
      const rows = await ask('ranking', { game });
      body.replaceChildren(rows.length ? h('table.rank', {}, h('thead', {}, h('tr', {}, ['', 'Giocatore', 'Punti', 'Partite', 'Vinte'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, rows.map((r, i) => h('tr', { class: r.id === state.me.id ? 'me' : null }, h('td.pos', {}, i + 1), h('td', {}, h('button.who', { type: 'button', onclick: () => go(`p/${r.id}`) }, avatar(r.avatar, 34), h('b', {}, r.name))), h('td.elo', {}, r.elo), h('td', {}, r.played), h('td', {}, pct(r.won, r.played))))))
        : h('p.none', {}, `Nessuno ha ancora finito una partita di ${GAMES[game].name.toLowerCase()} tra soli umani: le partite coi bot non fanno classifica.`));
    } catch (e) { oops(e); }
  };
  show('briscola');
  return { root: h('main.page', {}, h('h1', {}, 'Classifica'), h('div.panel', {}, tabs, body, h('p.muted', {}, 'Si parte da 1200. Battere chi sta più in alto vale di più.'))) };
}

// ---------- scheda del giocatore ----------
export function Profile(state, go, pid) {
  const root = h('main.page');
  ask('profile', { pid }).then(p => {
    const me = p.id === state.me.id, played = p.games.reduce((a, g) => a + g.played, 0), won = p.games.reduce((a, g) => a + g.won, 0), got = new Map(p.badges.map(b => [b.key, b.at]));
    const vs = (list, empty) => (list.length ? h('ul.vs', {}, list.map(r => h('li', {}, h('button.who', { type: 'button', onclick: () => go(`p/${r.id}`) }, avatar(r.avatar, 32), h('b', {}, r.name)), h('span', { class: r.won * 2 > r.played - r.pari ? 'up' : r.won * 2 < r.played - r.pari ? 'down' : null }, `${r.won} a ${r.played - r.won - r.pari}`)))) : h('p.none', {}, empty));
    const face = avatar(p.avatar, 96);
    root.replaceChildren(
      h('header.hero', {}, face, h('div', {}, h('h1', {}, p.name), h('p', {}, played ? `${plural(played, 'partita', 'partite')}, ${plural(won, 'vinta', 'vinte')} (${pct(won, played)})${p.streak.count > 1 && !p.streak.patta ? `. ${p.streak.won ? 'Ha vinto' : 'Ha perso'} le ultime ${p.streak.count}` : ''}.` : 'Non ha ancora finito una partita.'), h('small', {}, `Socio dal ${new Date(p.created).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}`)),
        me ? h('div.row', {}, h('button.ghost', { type: 'button', onclick: () => {
          const d = dialog('Cambia faccia', h('div.faces.wrap', {}, Array.from({ length: AVATARS }, (_, i) => h('button.face', { type: 'button', 'aria-label': `Figura ${i + 1}`, onclick: () => ask('avatar', { avatar: i }).then(() => { state.me.avatar = i; d.close(); go(`p/${pid}`, true); }).catch(oops) }, avatar(i, 60)))));
        } }, 'Cambia faccia'), h('button.ghost', { type: 'button', onclick: apriAspetto }, 'Aspetto'), h('button.ghost', { type: 'button', onclick: () => ask('logout', { token: token.get() }).finally(() => { token.set(null); location.hash = ''; location.reload(); }) }, 'Esci')) : null),
      h('div.stats', {}, Object.entries(GAMES).map(([k, g]) => { const x = p.games.find(y => y.game === k); return h('div.stat', {}, h('small', {}, g.name), h('b', {}, p.elo[k] ?? '–'), h('span', {}, x ? `${x.won} su ${x.played} vinte` : 'mai giocata')); })),
      h('div.cols', {}, h('section.panel', {}, h('h2', {}, 'Testa a testa'), vs(p.rivals, 'Nessun avversario in carne e ossa, per ora.')), h('section.panel', {}, h('h2', {}, 'Compagni'), vs(p.mates, 'Nessuna partita a coppie con altri giocatori.'))),
      h('section.panel', {}, h('h2', {}, `Medaglie, ${got.size} su ${state.badges.length}`), h('ul.badges', {}, state.badges.map(b => h('li', { class: got.has(b.key) ? 'got' : null }, h('b', {}, b.name), h('small', {}, b.text), got.has(b.key) ? h('time', {}, when(got.get(b.key))) : null)))),
      h('section.panel', {}, h('h2', {}, 'Partite'), matchList(p.id, go)));
  }).catch(e => { oops(e); go(''); });
  return { root };
}

// ---------- regole ----------
export function Rules() {
  const order = (cards, vals) => h('div.order', {}, cards.map((c, i) => h('figure', {}, h('img', { src: cardUrl(c), alt: '' }), h('figcaption', {}, vals[i]))));
  return { root: h('main.page.rules', {}, h('h1', {}, 'Regole'),
    h('section.panel', {}, h('h2', {}, 'Briscola'), h('p', {}, 'Tre carte a testa e una scoperta che dà la briscola. Si gioca quello che si vuole: vince la carta più alta del primo seme giocato, o la briscola più alta. Chi prende pesca per primo e riapre. In tutto ci sono 120 punti: con 61 si vince la smazzata.'),
      order([30, 32, 39, 38, 37, 36], ['11', '10', '4', '3', '2', '0']), h('p', {}, 'In tre si toglie il due di ', seme(1), '. In quattro si gioca a coppie, e quando il mazzo finisce i compagni si guardano le carte.'),
      h('h3', {}, 'I segni'), h('p', {}, 'A coppie puoi dire al compagno che briscola hai. Ogni avversario ha una possibilità su cinque di accorgersene, e nessuno ti obbliga a dire la verità.'), h('ul.signlist', {}, Object.values(SIGNS).map(([i, n, how]) => h('li', {}, h('span', {}, i), h('b', {}, n), ` ${how}`)))),
    h('section.panel', {}, h('h2', {}, 'Briscola chiamata'), h('p', {}, 'In cinque, otto carte a testa e niente mazzo. Prima c’è l’asta: a turno si chiama una carta per valore, dall’asso al due, e chi rilancia deve scendere. Chi passa è fuori, e chi arriva al due ha chiuso. Se i primi quattro passano, il mazziere, che parla per ultimo, deve chiamare lui: le carte non si ridanno.'),
      order([30, 32, 39, 38, 37, 36, 35, 34, 33, 31], ['Asso', 'Tre', 'Re', 'Cavallo', 'Fante', '7', '6', '5', '4', '2']),
      h('p', {}, 'Chi vince l’asta sceglie il seme: diventa la briscola, e chi ha quella carta è il suo socio. Il socio non si dichiara: gli altri lo scoprono quando la carta esce. Se chiami una carta che hai in mano, giochi da solo contro quattro.'),
      h('p', {}, 'Si gioca come a briscola e apre il primo di mano, cioè chi siede dopo il mazziere. Chiamante e socio vincono con almeno 61 punti su 120; a 60 pari vincono gli altri.'),
      h('table.points.paga', {}, h('thead', {}, h('tr', {}, ['', 'Chiamante', 'Socio', 'Ognuno degli altri'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, [['Vince la chiamata', 2, 1, -1], ['Perde la chiamata', -2, -1, 1], ['Da solo, vince', 4, '–', -1], ['Da solo, perde', -4, '–', 1]].map(([l, ...v]) => h('tr', {}, h('th', { scope: 'row' }, l), v.map(x => h('td', {}, x === '–' ? x : signed(x))))))),
      h('p', {}, 'La partita dura 3, 5 o 10 smazzate e i punti possono andare sotto zero. Vince chi ne ha di più; se in testa c’è un pari si continua.')),
    h('section.panel', {}, h('h2', {}, 'Scopa'), h('p', {}, 'Tre carte a testa, quattro in tavola. Con una carta prendi quella uguale o un gruppo che faccia la stessa somma; se in tavola c’è la carta uguale devi prendere quella. Se svuoti la tavola è scopa, tranne che con l’ultima carta della smazzata.'),
      h('p', {}, 'A fine smazzata si conta un punto per: più carte, più ', seme(0), ', il settebello, la primiera e ogni scopa. A pari carte, ', seme(0), ' o primiera il punto non va a nessuno.'), order([6, 5, 0, 4, 3, 2, 1, 9], ['21', '18', '16', '15', '14', '13', '12', '10']), h('p.muted', {}, 'Valori per la primiera: conta la carta migliore di ogni seme, e chi resta senza un seme non concorre.')),
    h('section.panel', {}, h('h2', {}, 'Tressette'), h('p', {}, 'Dieci carte a testa, niente briscola, e si deve rispondere al seme. In due si pesca dopo ogni presa, mostrando la carta. L’asso vale un punto; due, tre e figure un terzo; l’ultima presa un punto. In tutto sono undici.'),
      order([22, 21, 20, 29, 28, 27, 26, 25, 24, 23], ['⅓', '⅓', '1', '⅓', '⅓', '⅓', '0', '0', '0', '0']),
      h('p', {}, h('b', {}, 'Accuse: '), 'asso, due e tre dello stesso seme (napoletana) valgono 3 punti; tre o quattro assi, due o tre (buongioco) ne valgono 3 o 4.'),
      h('p', {}, h('b', {}, 'Chi apre a coppie può dire: '), 'busso (gioca la tua più alta e torna sul seme), striscio (ne ho altre di questo seme), volo (era l’ultima).')),
    h('section.panel', {}, h('h2', {}, 'Trittico'), h('p', {}, 'La sfida della casa: una smazzata di briscola, una di scopa, una di tressette. Ogni smazzata vinta è un gioco; chi ne vince due porta a casa il Trittico. Se una finisce pari si va avanti col gioco dopo.')),
    h('section.panel', {}, h('h2', {}, 'Scopone scientifico'), h('p', {}, 'La scopa in quattro, a coppie, con tutte e quaranta le carte in mano dall’inizio: dieci a testa e tavola vuota. Prese e punti sono quelli della scopa. Vince chi si ricorda che cosa è uscito.')),
    h('section.panel', {}, h('h2', {}, 'Dama'), h('p', {}, 'La dama italiana, con le regole della Federazione. Si gioca sulle caselle scure, dodici pedine a testa, e comincia il Bianco. La pedina va avanti di una casella in diagonale; quando arriva in fondo diventa dama e la mossa finisce lì. La dama va di una casella alla volta, avanti e indietro.'),
      h('p', {}, h('b', {}, 'Mangiare è obbligatorio. '), 'La pedina mangia solo in avanti e non può mangiare la dama; la dama mangia tutto e in ogni direzione. Dopo una presa si continua finché c’è da mangiare.'),
      h('p', {}, h('b', {}, 'Se puoi mangiare in più modi: '), 'prendi più pezzi possibile; a parità, mangia con la dama; poi dalla parte dove ci sono più dame; poi dove la dama si incontra prima. Se è ancora pari scegli tu.'),
      h('p', {}, 'Perde chi resta senza pezzi o senza mosse. È patta se vi mettete d’accordo, se la stessa posizione torna per la terza volta con lo stesso turno, o dopo quaranta mosse a testa senza prese né mosse di pedina.')),
    h('section.panel', {}, h('h2', {}, 'Scacchi'), h('p', {}, 'Il Bianco muove per primo; vince chi dà scacco matto, cioè attacca il re senza lasciargli scampo. La torre va dritta, l’alfiere in diagonale, la donna in tutti e due i modi, il re di una casella, il cavallo a elle saltando gli altri pezzi. Il pedone avanza di una casella (due, volendo, dalla partenza) e mangia in diagonale.'),
      h('p', {}, h('b', {}, 'Arrocco: '), 'il re fa due passi verso una torre, che gli passa accanto. Si può se nessuno dei due si è mai mosso, in mezzo non c’è niente e il re non è sotto scacco, non attraversa e non raggiunge caselle attaccate.'),
      h('p', {}, h('b', {}, 'En passant: '), 'se un pedone avanza di due e si ferma accanto a un tuo pedone, puoi mangiarlo come se avesse fatto un passo solo, ma subito. ', h('b', {}, 'Promozione: '), 'il pedone che arriva in fondo diventa donna, torre, alfiere o cavallo, a scelta.'),
      h('p', {}, h('b', {}, 'Patta: '), 'per accordo, per stallo (chi deve muovere non può, ma non è sotto scacco), se i pezzi rimasti non bastano a dare matto, alla terza volta della stessa posizione, dopo cinquanta mosse a testa senza mangiare né muovere pedoni.'),
      h('p', {}, h('b', {}, 'Orologio e resa: '), 'con l’orologio ognuno ha i suoi minuti per tutta la partita e chi li finisce perde, a meno che all’altro non restino pezzi per dare matto: allora è patta. Chi si arrende o si alza dal tavolo perde.')),
    h('section.panel', {}, h('h2', {}, 'Biliardo'), h('p', {}, 'All’americana, con quindici bilie numerate: le piene dall’1 al 7, le mezze dal 9 al 15 e la 8, nera. Chi spacca mette la bianca dove vuole dietro la linea. Il primo che imbuca una bilia dopo la spaccata prende quel gruppo, e all’altro va l’altro. Chi imbuca una delle sue continua; finite le sue, tira alla 8 e se la imbuca vince.'),
      h('p', {}, h('b', {}, 'È fallo '), 'se la bianca va in buca, se non tocca niente o tocca per prima una bilia che non è tua (o la 8, quando non è ora), e se dopo il tocco nessuna bilia va in buca né arriva a una sponda. Anche una spaccata troppo debole è fallo: ci vuole una bilia in buca o quattro alla sponda. Dopo un fallo l’altro mette la bianca dove vuole.'),
      h('p', {}, h('b', {}, 'La 8: '), 'se cade spaccando torna sul tavolo. Se la imbuchi prima del tempo, o insieme a un fallo, hai perso. Con la variante «Dichiara la buca» devi anche dire prima dove va.'),
      h('p', {}, h('b', {}, 'Come si tira: '), 'tocca il tavolo per mirare e trascina per aggiustare; poi tira indietro la stecca e lasciala. Riportandola in cima non si tira. Sulla bilia dell’effetto scegli dove colpire: sopra la bianca segue, sotto torna indietro, di lato cambia il rimbalzo sulle sponde. Da tastiera: frecce per mira e forza (con Maiusc più fini), Invio per tirare.')),
    h('section.panel', {}, h('h2', {}, 'I bot'), h('p', {}, 'Alle carte non vedono le tue: immaginano centinaia di mani possibili con quello che è uscito e scelgono la mossa che in media rende di più. Il carattere conta quando due mosse si equivalgono, o quasi: chi è prudente prende la più sicura, chi ama il rischio l’altra. Quanto sono forti lo decidi tu aprendo il tavolo.'),
      h('ul.tipi', {}, Object.entries(VOLTI).map(([name, x]) => h('li', {}, volto({ bot: true, name }, 58), h('div', {}, h('b', {}, name), h('small', {}, x.tipo), h('p', {}, x.motto))))),
      h('p', {}, 'Se ti alzi o cade la linea, un bot gioca al tuo posto finché non torni.')),
    h('section.panel', {}, h('h2', {}, 'Pomodori e fiori'), h('p', {}, 'Tocca la faccia di chi è al tavolo, o «Tira!» accanto alle frasi, e scegli: pomodori, uova, torte e scarpe, oppure caffè, fiori, baci e applausi. Li vedono tutti, non cambiano la partita e non resta niente. I bot rispondono, e qualcuno se la lega al dito.'))) };
}
