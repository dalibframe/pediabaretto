// La schermata del tavolo: attesa, gioco, conteggio, fine partita. E la moviola, che usa lo stesso panno.
import { ask, online } from './net.js';
import { toSvg } from './qr.js';
import { h, avatar, volto, icon, toast, oops, dialog, confirmBox, copy, signed, GAMES, goal, punti } from './ui.js';
import { Felt, VALORI } from './felt.js';
import { Board } from './board.js';
import { Biliardo } from './biliardo.js';
import { biliaUrl } from './bilie.js';
import { cardUrl, cardName, suitUrl, SUITS } from './cards.js';
import { play as sound, isMuted, toggleMute } from './sound.js';
import { bottone as radio } from './radio.js';
import { VOLTI } from './facce.js';
import { COSE, cosaUrl, lancia } from './lanci.js';
import { bottone as aspetto, apri as apriAspetto, seme } from './aspetto.js';

const PHRASES = ['Bella!', 'Mannaggia!', 'Muoviti!', 'Che fortuna…', 'Carico!', 'Te l’avevo detto', 'Ci sto', 'Offri tu'], MOSSE = ['Bella mossa!', 'Mannaggia!', 'Muoviti!', 'Non l’avevo vista', 'Te l’avevo detto', 'Ci penso…', 'Tutto calcolato', 'Offri tu'], TIRI = ['Bel colpo!', 'Mannaggia!', 'Muoviti!', 'Che fortuna…', 'Tutto calcolato', 'Te l’avevo detto', 'Passami il gesso', 'Offri tu'];
const superficie = game => (game === 'biliardo' ? Biliardo : GAMES[game].board ? Board : Felt);
export const SIGNS = {
  asso: ['😗', 'Asso', 'labbra strette'], tre: ['😏', 'Tre', 'bocca storta'], re: ['🙄', 'Re', 'occhi al cielo'],
  cavallo: ['🤷', 'Cavallo', 'alzata di spalle'], fante: ['😛', 'Fante', 'punta della lingua'], niente: ['😐', 'Niente', 'faccia da funerale'],
};
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export const teamName = (seats, n, team, me = null) => {
  const names = seats.filter((s, i) => (n === 4 ? i % 2 : i) === team).map(s => (!s ? '—' : me != null && s.pid === me ? 'Tu' : s.name));
  return names.sort((a, b) => (b === 'Tu') - (a === 'Tu')).join(' e ');
};

// Tabella dei punti di una smazzata, usata anche nello storico.
export function resultTable(result, names) {
  if (result.chiamata) return calledTable(result, names);
  const pts = result.gamePoints ?? result.points;
  return h('table.points', {},
    h('thead', {}, h('tr', {}, h('th'), names.map(n => h('th', { scope: 'col' }, n)))),
    h('tbody', {}, result.rows.map(r => h('tr', {}, h('th', { scope: 'row' }, r.label === 'Denari' ? seme(0, true) : r.label), r.values.map((v, t) => h('td', { class: r.points?.[t] ? 'got' : null }, v, r.points?.[t] ? h('em', {}, `+${r.points[t]}`) : null))))),
    h('tfoot', {}, result.gamePoints ? null : h('tr', {}, h('th', { scope: 'row' }, 'Guadagnati'), pts.map(p => h('td', {}, `+${p}`))),
      result.scores ? h('tr.total', {}, h('th', { scope: 'row' }, 'Totale'), result.scores.map(p => h('td', {}, p))) : null));
}

// Briscola chiamata: i giocatori sono cinque, quindi stanno sulle righe.
const conSocio = ({ caller, mate, called, presi }, names) => `${names[caller] === 'Tu' ? 'Hai' : `${names[caller]} ha`} chiamato ${called % 10 ? 'il ' : 'l’'}${cardName(called).toLowerCase()} ${mate === caller ? (names[caller] === 'Tu' ? 'e giocavi da solo' : 'e giocava da solo') : names[mate] === 'Tu' ? 'e il socio eri tu' : `e il socio era ${names[mate]}`}: ${presi} a ${120 - presi}.`;
function calledTable(r, names) {
  const c = r.chiamata, solo = c.mate === c.caller, row = i => (i === c.caller ? 0 : i === c.mate ? 1 : 2);
  return h('div.called-result', {}, h('p', {}, conSocio(c, names)), h('table.points.five', {},
    h('thead', {}, h('tr', {}, h('th'), ['Carte', 'Partita', r.scores ? 'Totale' : null].filter(Boolean).map(x => h('th', { scope: 'col' }, x)))),
    h('tbody', {}, names.map((n, i) => [n, i]).sort((a, b) => row(a[1]) - row(b[1])).map(([n, i]) => h('tr', { class: row(i) < 2 ? 'side' : null },
      h('th', { scope: 'row' }, n, row(i) < 2 ? h('em.mark', { class: row(i) ? 'socio' : null }, row(i) ? 'Socio' : solo ? 'Da solo' : 'Chiamante') : null),
      h('td', {}, r.raw[i]), h('td', { class: r.points[i] > 0 ? 'up' : 'down' }, signed(r.points[i])), r.scores ? h('td.tot', {}, signed(r.scores[i]).replace('+', '')) : null)))));
}

export class TableScreen {
  constructor(state, go) {
    this.state = state;
    this.go = go;
    this.game = state.table.game;
    this.board = !!GAMES[this.game].board;
    this.biliardo = this.game === 'biliardo';
    const frasi = this.biliardo ? TIRI : this.board ? MOSSE : PHRASES;
    this.felt = new (superficie(this.game))({ game: state.table.game, onPlay: m => ask('move', { ...m, call: this.call }).then(() => { this.call = null; }).catch(oops), onPlate: seat => this.targa(seat) });
    this.score = h('div.score');
    this.title = h('div.tname');
    this.tools = h('div.tools');
    this.actions = h('div.actions');
    this.over = h('div.over', { hidden: true });
    this.lines = h('div.lines');
    this.chatInput = h('input', { type: 'text', maxLength: 160, placeholder: 'Scrivi al tavolo', 'aria-label': 'Messaggio al tavolo', autocomplete: 'off' });
    this.drawer = h('aside.drawer', { hidden: true }, h('header', {}, h('h2', {}, 'Al tavolo'), h('button.link', { type: 'button', onclick: apriAspetto }, 'Aspetto'), h('button.x', { type: 'button', 'aria-label': 'Chiudi', onclick: () => this.toggleChat(false) }, '×')),
      this.lines, h('div.chips', {}, frasi.map(p => h('button', { type: 'button', onclick: () => this.talk(p) }, p))),
      h('form', { onsubmit: e => { e.preventDefault(); const x = this.chatInput.value.trim(); if (x) this.talk(x); this.chatInput.value = ''; } }, this.chatInput, h('button.primary', {}, 'Invia')));
    this.quick = h('div.quick', { hidden: true, role: 'group', 'aria-label': 'Frasi veloci' }, h('button.tira', { type: 'button', onclick: () => this.targa() }, h('img', { src: cosaUrl('pomodoro'), alt: '', width: 24, height: 24 }), 'Tira!'), frasi.map(p => h('button', { type: 'button', onclick: () => this.talk(p) }, p)));
    this.felt.root.append(this.actions, this.over);
    this.strato = h('div.lanci', { 'aria-hidden': 'true' });
    this.root = h('section.table', {}, h('header.bar', {}, h('button.back', { type: 'button', onclick: () => go('') }, '‹ Sala'), this.title, this.score, this.tools), h('div.stage', {}, this.felt.root, this.quick, this.drawer), this.strato);
  }
  destroy() { this.via = true; this.felt.destroy(); clearInterval(this.count); clearTimeout(this.showTimer); }

  talk(text) { ask('talk', { table: this.t.id, text }).catch(oops); }
  toggleChat(open = this.drawer.hidden) { this.drawer.hidden = !open; this.quick.hidden = open || !this.t.hand; this.unread = 0; this.drawTools(); if (open) this.lines.scrollTop = 1e6; }

  update(t) {
    if (t.game !== this.game) return this.go('tavolo', true); // altro gioco, altro panno
    const old = this.t;
    this.t = t;
    this.root.classList.toggle('playing', !!t.hand);
    this.quick.hidden = !t.hand || !this.drawer.hidden; // la chat aperta ha già le stesse frasi
    this.title.replaceChildren(h('b', {}, t.name), h('small', {}, `${GAMES[t.game].name}, ${goal(t.game, t.target)}${t.watchers ? ` · ${t.watchers} a guardare` : ''}`));
    this.score.replaceChildren(...(this.board || (this.biliardo && t.target === 1) ? [] : t.scores ?? []).map((s, team) => h('span', { class: this.mine(team) ? 'us' : null }, h('small', {}, teamName(t.seats, t.n, team, this.state.me.id)), h('b', {}, `${s}`.replace('-', '−')))));
    this.score.classList.toggle('five', t.n === 5);
    if (!t.hand) this.felt.clear(); else this.felt.render(t);
    if (old) this.felt.effects(old, t);
    if (!old) this.lines.replaceChildren(...t.chat.map(m => this.line(m)));
    if (t.hand?.turn !== t.me || t.hand?.trick?.length) this.call = null;
    this.drawTools();
    this.drawActions();
    this.drawOver(old);
    document.title = t.status === 'play' && t.hand.turn === t.me && t.me >= 0 ? '● Tocca a te · PediaBaretto' : 'PediaBaretto';
  }
  mine(team) { return this.t.me >= 0 && (this.t.n === 4 ? this.t.me % 2 : this.t.me) === team; }

  line(m) { return h('p', { class: m.kind }, h('b', {}, m.name), ' ', m.text); }
  said(m) {
    this.lines.append(this.line(m));
    this.lines.scrollTop = 1e6;
    if (m.seat >= 0 && this.t.hand && !m.kind) this.felt.bubble(m.seat, m.text);
    if (this.drawer.hidden && m.pid !== this.state.me.id) { this.unread = (this.unread ?? 0) + 1; this.drawTools(); }
  }
  // Battute dei bot e lanci: `dopo` è il ritardo in millisecondi, così la risposta arriva dopo il pomodoro.
  poi(ms, fn) { setTimeout(() => { if (!this.via && this.t?.hand) fn(); }, ms); }
  battuta({ seat, text, dopo }) { this.poi(dopo, () => { if (this.t.seats[seat]?.bot) this.felt.bubble(seat, text, 'bot', 3800); }); }
  lancio(x) { this.poi(x.dopo, () => lancia(this.strato, seat => this.felt.volto(seat), x)); }
  // Chi sta al tavolo: chi è, la sua scheda, e qualcosa da tirargli.
  targa(seat) {
    const { t } = this, altri = t.seats.map((_, i) => i).filter(i => i !== t.me && t.seats[i] && !t.seats[i].left);
    if (seat === undefined && !altri.length) return toast('Al tavolo non c’è nessun altro');
    let a = seat ?? (altri.includes(this.bersaglio) ? this.bersaglio : altri[0]);
    const chi = h('div.bersagli'), s = () => this.t.seats[a], puo = t.me >= 0 && t.hand;
    const tira = cosa => { d.close(); this.bersaglio = a; ask('lancia', { a, cosa }).catch(oops); };
    const disegna = () => chi.replaceChildren(...(seat === undefined && altri.length > 1 ? altri.map(i => h('button', { type: 'button', 'aria-pressed': String(i === a), onclick: () => { a = i; disegna(); } }, volto(t.seats[i], 52), h('small', {}, t.seats[i].name)))
      : [h('div.carta-tipo', {}, volto(s(), 76), h('div', {}, h('b', {}, s().name), h('small', {}, s().bot ? VOLTI[s().name]?.tipo ?? 'bot' : s().online ? 'al tavolo' : 'scollegato'), s().bot ? h('p', {}, VOLTI[s().name]?.motto) : h('button.link', { type: 'button', onclick: () => { d.close(); this.go(`p/${s().pid}`); } }, 'Vedi la scheda')))]));
    const d = dialog(puo ? 'Cosa tiri?' : 'Chi è', chi, puo ? h('div.cose', {}, Object.entries(COSE).map(([k, x]) => h('button', { type: 'button', class: x.bene ? 'bene' : null, onclick: () => tira(k) }, h('img', { src: cosaUrl(k), alt: '', width: 46, height: 46 }), h('small', {}, x.nome)))) : null);
    disegna();
  }
  scegliBot(seat) {
    const seduti = this.t.seats.filter(s => s?.bot).map(s => s.name), metti = nome => { d.close(); ask('seat', { seat, nome }).catch(oops); };
    const d = dialog('Chi fai sedere?', h('button.primary.big', { type: 'button', onclick: () => metti() }, 'Uno a caso'),
      h('ul.tipi', {}, Object.entries(VOLTI).map(([name, x]) => h('li', {}, h('button', { type: 'button', disabled: seduti.includes(name), onclick: () => metti(name) }, volto({ bot: true, name }, 58), h('div', {}, h('b', {}, name), h('small', {}, seduti.includes(name) ? 'è già seduto' : x.tipo), h('p', {}, x.motto)))))));
  }
  signed({ seat, sign, spotted }) {
    const [face, name] = SIGNS[sign];
    this.felt.bubble(seat, `${face} ${name}`, spotted ? 'spotted' : 'secret', 5000);
    if (spotted) toast(`Hai beccato un segno di ${this.t.seats[seat].name}!`);
  }

  drawTools() {
    const { t } = this, b = (img, label, fn, extra) => h('button', { type: 'button', title: label, 'aria-label': label, onclick: fn }, img, extra);
    this.tools.replaceChildren(
      !this.board && t.hand?.last && (t.hand.last.cards || t.hand.last.take?.length) ? b(icon('last'), 'Ultima presa', () => this.lastTrick()) : '',
      b(icon('chat'), 'Chat', () => this.toggleChat(), this.unread ? h('i', {}, this.unread) : null),
      b(icon(isMuted() ? 'mute' : 'sound'), isMuted() ? 'Riaccendi i suoni' : 'Togli i suoni', () => { toggleMute(); this.drawTools(); }),
      radio(),
      aspetto(),
      b(icon('exit'), t.me < 0 ? 'Smetti di guardare' : 'Alzati dal tavolo', () => this.exit()));
  }
  async exit() {
    const { t } = this, playing = t.me >= 0 && (t.status === 'play' || t.status === 'between');
    if (playing && !await confirmBox('Ti alzi dal tavolo?', t.n === 2 ? 'In due, chi si alza perde la partita.' : 'Un bot giocherà al tuo posto e la partita per te vale come persa.', 'Mi alzo')) return;
    await ask('leave', { table: t.id }).catch(oops);
    this.state.table = null;
    this.go('');
  }
  lastTrick() {
    const l = this.t.hand.last, cards = l.cards ?? [{ seat: l.seat, card: l.card }, ...l.take.map(card => ({ card }))];
    dialog('Ultima presa', h('p', {}, `L’ha fatta ${this.t.seats[l.seat]?.name ?? 'chi si è alzato'}.`),
      h('div.row.center', {}, cards.map(c => h('figure', {}, h('img', { src: cardUrl(c.card), alt: cardName(c.card), width: 84 }), h('figcaption', {}, c.seat != null ? this.t.seats[c.seat]?.name ?? '—' : 'in tavola')))));
  }

  drawActions() {
    const { t } = this, v = t.hand, kids = [];
    if (t.status === 'play' && v && t.me >= 0) {
      const rotola = this.biliardo && v.phase !== 'play', mine = v.turn === t.me && !rotola;
      if (mine) kids.push(h('span.yours', {}, 'Tocca a te'));
      if (mine && v.g === 'tressette' && t.n === 4 && !v.trick.length) {
        for (const [k, tip] of [['busso', 'gioca la tua più alta'], ['striscio', 'ne ho altre'], ['volo', 'è l’ultima']]) {
          kids.push(h('button.chip', { type: 'button', 'aria-pressed': String(this.call === k), title: tip, onclick: () => { this.call = this.call === k ? null : k; this.drawActions(); } }, k[0].toUpperCase() + k.slice(1)));
        }
      }
      if (v.g === 'briscola' && t.n === 4) kids.push(h('button.chip', { type: 'button', onclick: () => this.signMenu() }, 'Fai un segno'));
      if (mine && t.canHint) kids.push(h('button.chip', { type: 'button', onclick: () => ask('hint').then(m => this.hint(m)).catch(oops) }, 'Cosa faresti?'));
      if (this.board || this.biliardo) {
        const offerta = v.patta === 1 - t.me;
        if (this.board) kids.push(h('button.chip', { type: 'button', disabled: v.patta === t.me, class: offerta ? 'offer' : null, onclick: () => ask('patta').catch(oops) }, offerta ? 'Accetta la patta' : v.patta === t.me ? 'Patta proposta' : 'Proponi patta'));
        kids.push(h('button.chip', { type: 'button', onclick: async () => { if (await confirmBox('Ti arrendi?', 'La partita vale come persa.', 'Mi arrendo')) ask('resa').catch(oops); } }, 'Arrenditi'));
      }
      const s = t.seats[v.turn];
      if (!mine && s?.pid && !s.left && s.online && v.phase !== 'over' && !rotola) kids.push(h('button.chip', { type: 'button', onclick: () => ask('wake').then(() => sound('knock')).catch(oops) }, `Sveglia ${s.name}`));
    }
    this.actions.replaceChildren(...kids);
    this.actions.style.bottom = this.board || this.biliardo ? '' : `${this.felt.g ? this.felt.g.H - (this.felt.handTop ?? 0) + 14 : 0}px`;
  }
  hint(m) {
    if (this.board || this.biliardo) return this.felt.hint(m);
    if (m.card == null) return toast(m.passo ? 'Io passerei' : m.chiama ? `Io chiamerei ${VALORI[m.chiama].toLowerCase()}` : `Io direi ${SUITS[m.seme]}`);
    const el = this.felt.els.get(`c${m.card}`);
    el?.classList.add('advice');
    m.take?.forEach(c => this.felt.els.get(`c${c}`)?.classList.add('aim'));
    setTimeout(() => el?.classList.remove('advice'), 2500);
    toast(`Io giocherei ${cardName(m.card).toLowerCase()}`);
  }
  signMenu() {
    const d = dialog('Fai un segno al compagno', h('p', {}, 'Lo vede il compagno, ma ogni avversario ha una possibilità su cinque di accorgersene. Bluffare è permesso.'),
      h('div.signs', {}, Object.entries(SIGNS).map(([k, [face, name, how]]) => h('button', { type: 'button', onclick: () => { d.close(); ask('sign', { sign: k }).then(() => this.felt.bubble(this.t.me, face, 'secret', 2000)).catch(oops); } },
        h('span', {}, face), h('b', {}, name), h('small', {}, how)))));
  }

  drawOver(old) {
    const { t } = this;
    clearInterval(this.count);
    clearTimeout(this.showTimer);
    const show = (...kids) => { this.over.replaceChildren(h('div.panel', {}, kids)); this.over.hidden = false; };
    if (t.status === 'play') { this.medals = []; this.over.hidden = true; this.over.replaceChildren(); return; }
    if (t.status === 'wait') return show(...this.waiting());
    // Lascia vedere l'ultima presa prima di coprire il panno.
    const draw = () => (t.status === 'between' ? show(...this.between()) : show(...this.done(old?.status !== 'done')));
    if (old && old.status === 'play') { this.over.hidden = true; this.showTimer = setTimeout(draw, calm.matches ? 300 : 1100); } else draw();
  }

  waiting() {
    const { t } = this, owner = t.owner === this.state.me.id, free = t.seats.filter(s => !s).length;
    const seat = i => {
      const s = t.seats[i];
      return h('li.seat', { class: s ? '' : 'empty' }, s ? volto(s, 52, s.online ? '' : 'off') : h('span.avatar.hole', {}, '?'),
        h('b', {}, s ? s.name : 'Posto libero'),
        s?.pid === this.state.me.id ? h('small', {}, 'sei tu') : s?.bot ? h('small', {}, VOLTI[s.name]?.tipo) : null,
        !s && t.me >= 0 ? h('button.link', { type: 'button', onclick: () => ask('sit', { seat: i }).catch(oops) }, 'Siediti qui') : null,
        owner && s?.pid !== this.state.me.id ? h('button.link', { type: 'button', onclick: () => (s ? ask('seat', { seat: i }).catch(oops) : this.scegliBot(i)) }, s ? (s.bot ? 'Togli il bot' : 'Fallo alzare') : 'Metti un bot') : null);
    };
    const seats = t.n === 4 ? h('div.teams', {}, [0, 1].map(k => h('div', {}, h('h3', {}, k ? 'Seconda coppia' : 'Prima coppia'), h('ul.seats', {}, seat(k), seat(k + 2))))) : h('ul.seats', {}, t.seats.map((_, i) => seat(i)));
    const others = this.state.lobby.players.filter(p => p.id !== this.state.me.id && !t.seats.some(s => s?.pid === p.id)).sort((a, b) => b.online - a.online).slice(0, 12);
    const variants = [t.opts.accuse && 'accuse', t.opts.dichiara && 'la buca della 8 dichiarata', t.opts.napola && 'napola', t.opts.rebello && 're bello', t.opts.asso && 'asso pigliatutto', t.opts.timer && `${t.opts.timer} secondi a mossa`, t.opts.clock && `${t.opts.clock} minuti a testa`, t.opts.private && 'tavolo privato'].filter(Boolean);
    this.sent ??= new Set();
    return [
      h('h2', {}, t.me < 0 ? 'Si aspetta che comincino' : free ? 'Chi si siede?' : 'Ci siete tutti'),
      variants.length ? h('p.muted', {}, `Con ${variants.join(', ')}.`) : null,
      seats,
      t.me >= 0 && others.length ? h('div.invite', {}, h('h3', {}, 'Invita'), h('div.chips', {}, others.map(p => h('button', {
        type: 'button', disabled: this.sent.has(p.id), title: p.online ? 'È nel baretto' : 'Troverà l’invito quando entra',
        onclick: e => { const b = e.currentTarget; ask('invite', { pid: p.id }).then(() => { this.sent.add(p.id); b.disabled = true; toast(p.online ? `Invito mandato a ${p.name}` : `${p.name} troverà l’invito appena entra`); }).catch(oops); },
      }, avatar(p.avatar, 24, p.online ? '' : 'off'), p.name)))) : null,
      t.code ? h('button.link', { type: 'button', onclick: () => shareBox(this.state, t.code) }, `Fai entrare qualcuno col codice ${t.code}`) : null,
      owner ? h('button.primary.big', { type: 'button', onclick: () => ask('start').catch(oops) }, free ? (free === 1 ? 'Metti un bot e comincia' : `Metti ${free} bot e comincia`) : this.board || this.biliardo ? 'Comincia' : 'Dai le carte') : h('p.muted', {}, this.board || this.biliardo ? 'Comincia chi ha aperto il tavolo.' : 'Le carte le dà chi ha aperto il tavolo.'),
    ];
  }

  readyButton(label) {
    const { t } = this;
    if (t.me < 0) return null;
    const me = t.ready.includes(this.state.me.id), left = t.seats.filter(s => s?.pid && !s.left && s.online && !t.ready.includes(s.pid)).map(s => s.name);
    return me ? h('p.muted', {}, `Si aspetta ${left.join(', ')}…`) : h('button.primary.big', { type: 'button', onclick: () => ask('ready').catch(oops) }, label);
  }

  names() { return Array.from({ length: this.t.n === 4 ? 2 : this.t.n }, (_, k) => teamName(this.t.seats, this.t.n, k, this.state.me.id)); }

  between() {
    const { t } = this, r = t.result, best = r.points.indexOf(Math.max(...r.points)), tie = r.points.filter(p => p === r.points[best]).length > 1;
    const left = h('small.muted'), end = Date.now() + t.turnLeft, tick = () => { left.textContent = `Si riparte tra ${Math.max(0, Math.ceil((end - Date.now()) / 1000))} secondi`; };
    tick();
    this.count = setInterval(tick, 500);
    const c = r.chiamata, noi = c && t.me >= 0 && r.points[t.me] > 0;
    if (c) return [h('h2', {}, t.me < 0 ? (c.vinta ? 'Chiamata riuscita' : 'Chiamata battuta') : noi ? 'Smazzata vinta' : 'Smazzata persa'), resultTable(r, this.names()), this.readyButton('Avanti'), left];
    if (this.biliardo) return [h('h2', {}, this.mine(best) ? 'Partita tua' : `Partita a ${this.names()[best]}`), h('p', {}, `${r.motivo}.`), resultTable(r, this.names()), this.readyButton('Avanti'), left];
    return [h('h2', {}, tie ? (t.hand.g === 'briscola' ? 'Pari e patta' : 'Smazzata pari') : this.mine(best) ? 'Smazzata vostra'.replace('vostra', t.n === 4 ? 'vostra' : 'tua') : `Smazzata a ${this.names()[best]}`), resultTable(r, this.names()), this.readyButton('Avanti'), left];
  }

  done(first) {
    const { t } = this, patta = t.winner < 0, won = !patta && this.mine(t.winner), names = this.names(), delta = t.me >= 0 && t.saved?.ranked ? t.saved.delta[t.me] : null;
    if (first && t.me >= 0) { if (!patta) sound(won ? 'win' : 'lose'); if (won) this.party(); }
    return [
      h('h2.end', {}, patta ? 'Patta' : t.me < 0 ? `Vince ${names[t.winner]}` : won ? 'Avete vinto!'.replace('Avete', t.n === 4 ? 'Avete' : 'Hai') : `Vince ${names[t.winner]}`),
      t.result?.forfeit ? h('p', {}, `${t.result.forfeit} si è alzato dal tavolo: partita vinta a tavolino.`) : null,
      t.result?.motivo ? h('p', {}, `${t.result.motivo}.`) : null,
      t.result?.rows?.length ? resultTable(t.result, names) : null,
      delta != null ? h('p.delta', { class: delta >= 0 ? 'up' : 'down' }, `${signed(delta)} in classifica`) : null,
      this.medals?.length ? h('ul.medals', {}, this.medals.map(m => h('li', {}, h('b', {}, `Medaglia: ${m.name}`), h('small', {}, m.text)))) : null,
      this.readyButton('Rivincita'),
      h('div.row.center', {}, t.saved && !t.result?.forfeit ? h('button.ghost', { type: 'button', onclick: () => this.go(`moviola/${t.saved.id}/0`) }, 'Rivedila alla moviola') : null, h('button.ghost', { type: 'button', onclick: () => this.exit() }, 'Torna in sala')),
    ];
  }
  party() {
    if (calm.matches) return;
    const box = h('div.party', {}, Array.from({ length: 46 }, (_, i) => h('img', { src: this.biliardo ? biliaUrl(1 + (i % 15)) : suitUrl(i % 4), alt: '', style: { left: `${Math.random() * 100}%`, width: `${18 + Math.random() * 26}px`, 'animation-delay': `${Math.random() * 1.6}s`, 'animation-duration': `${2.4 + Math.random() * 2}s`, '--spin': `${Math.random() * 720 - 360}deg` } })));
    this.felt.root.append(box);
    setTimeout(() => box.remove(), 6500);
  }
}

export function shareBox(state, code = null) {
  const basi = online ? [location.origin + location.pathname.replace(/\/(index\.html)?$/, '')] : state.lobby.urls;
  const urls = basi.map(u => (code ? `${u}/#/t/${code}` : u)), img = h('img.qr', { alt: 'Codice QR con l’indirizzo', width: 220, height: 220 });
  const show = u => { img.src = `data:image/svg+xml,${encodeURIComponent(toSvg(u))}`; };
  show(urls[0]);
  dialog(code ? 'Vieni al tavolo' : 'Fai entrare qualcuno', h('p', {}, online ? 'Inquadra il codice col telefono, o manda l’indirizzo a chi vuoi.' : 'Inquadra il codice col telefono, o apri l’indirizzo da un computer sulla stessa rete.'), h('div.center', {}, img),
    urls.map(u => h('div.url', {}, h('code', { onclick: () => show(u) }, u), h('button.ghost', { type: 'button', onclick: () => copy(u) }, 'Copia'))));
}

// ---------- moviola ----------
export class Replay {
  constructor(match, round, go) {
    this.match = match; this.round = round; this.go = go; this.i = 0;
    this.stage = h('div.stage');
    this.label = h('small.muted');
    this.range = h('input', { type: 'range', min: 0, max: 0, value: 0, 'aria-label': 'Momento della smazzata', oninput: () => { this.pause(); this.show(Number(this.range.value)); } });
    this.playBtn = h('button.primary', { type: 'button', onclick: () => (this.timer ? this.pause() : this.start()) }, 'Avvia');
    this.rounds = h('div.chips');
    this.root = h('section.table.playing.replay', {}, h('header.bar', {}, h('button.back', { type: 'button', onclick: () => go('storico') }, '‹ Storico'), h('div.tname', {}, h('b', {}, 'Moviola'), this.label), this.rounds, h('div.tools', {}, radio(), aspetto())),
      this.stage,
      h('footer.controls', {}, h('button.ghost', { type: 'button', 'aria-label': 'Indietro', onclick: () => { this.pause(); this.show(this.i - 1); } }, '‹'), this.playBtn, h('button.ghost', { type: 'button', 'aria-label': 'Avanti', onclick: () => { this.pause(); this.show(this.i + 1); } }, '›'), this.range));
    this.load();
  }
  async load() {
    try {
      this.d = await ask('replay', { match: this.match, round: this.round });
    } catch (e) { oops(e); return this.go('storico'); }
    if (this.gone) return;
    this.felt = new (superficie(this.d.game))();
    this.stage.append(this.felt.root);
    this.range.max = this.d.frames.length - 1;
    this.label.textContent = GAMES[this.d.game].board ? GAMES[this.d.game].name : `${GAMES[this.d.game].name}, ${this.d.game === 'biliardo' ? 'partita' : 'smazzata'} ${this.round + 1} di ${this.d.rounds}`;
    if (this.d.rounds > 1) this.rounds.replaceChildren(...Array.from({ length: this.d.rounds }, (_, i) => h('button', { type: 'button', 'aria-pressed': String(i === this.round), onclick: () => this.go(`moviola/${this.match}/${i}`) }, i + 1)));
    this.show(0);
    this.start();
  }
  show(i) {
    if (!this.d) return;
    this.i = Math.max(0, Math.min(this.d.frames.length - 1, i));
    this.range.value = this.i;
    const hand = this.d.frames[this.i], t = { id: 'moviola', n: this.d.n, me: -1, game: this.d.game, handNo: 1, hand, turnLeft: null, seats: this.d.seats.map(s => ({ ...s, online: true, left: false })) }, old = this.felt.t;
    this.felt.fermo = !this.timer; // scorrendo a mano, i tiri del biliardo non si rivedono
    this.felt.render(t);
    if (this.timer && old) this.felt.effects(old, t);
  }
  start() {
    if (this.i >= this.d.frames.length - 1) this.show(0);
    this.playBtn.textContent = 'Pausa';
    const attende = () => { this.timer = setTimeout(() => { if (this.i >= this.d.frames.length - 1) return this.pause(); this.show(this.i + 1); attende(); }, this.felt.durata?.(this.d.frames[this.i]) ?? 1050); };
    attende();
  }
  pause() { clearTimeout(this.timer); this.timer = null; this.playBtn.textContent = 'Avvia'; }
  destroy() { this.gone = true; this.pause(); this.felt?.destroy(); }
}
