// La scacchiera di dama e scacchi: stessa interfaccia del panno (Felt). Le case sono 64 bottoni,
// i pezzi stanno in uno strato sopra e scivolano da una casa all'altra seguendo l'ultima mossa.
import { h, volto, toast } from './ui.js';
import { pieceUrl, pieceName, isWhite } from './pieces.js';
import { play as sound } from './sound.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const VALORE = { scacchi: { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 }, dama: { P: 1, D: 3 } };
const PASSO = 190; // millisecondi per ogni passo di un pezzo
const FRECCE = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const riga = q => q >> 3, col = q => q & 7;
const passi = m => (m.path?.length ? m.path : [m.to]);
const via = m => passi(m).join();
const tempo = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export class Board {
  constructor({ onPlay = null, onPlate = null, game = 'scacchi' } = {}) {
    // sel: casa del pezzo scelto; fatti: passi già fatti di una presa multipla; attesa: la mia mossa in viaggio.
    Object.assign(this, { onPlay, onPlate, game, t: null, v: null, flip: false, els: new Map(), bubbles: new Map(), sel: null, fatti: [], attesa: null, fuoco: 0 });
    this.case = Array.from({ length: 64 }, (_, i) => h('button.casa', { type: 'button', tabIndex: -1, onclick: e => { if (!e.detail) this.tocca(this.sq(i)); }, onfocus: () => this.sposta(i) }));
    this.vie = h('div.vie');
    this.pezzi = h('div.pezzi', { 'aria-hidden': 'true' });
    this.voce = h('p.voce', { 'aria-live': 'polite' });
    this.campo = h('div.campo', { role: 'group', 'aria-label': 'Scacchiera', onkeydown: e => this.tasto(e), onpointerdown: e => this.giu(e), onpointermove: e => this.muovi(e), onpointerup: e => this.su(e), onpointercancel: () => this.molla() },
      this.case, this.vie, this.pezzi);
    this.legno = h('div.legno', {}, this.campo);
    this.targhe = [h('div.targa.sopra'), h('div.targa.sotto')];
    this.root = h('div.felt.board', {}, this.targhe[0], this.legno, this.targhe[1], this.voce);
    this.watch = new ResizeObserver(() => this.misura());
    this.watch.observe(this.root);
    this.orologio = setInterval(() => this.batti(), 200);
    this.vesti();
  }
  destroy() { this.watch.disconnect(); clearInterval(this.orologio); clearTimeout(this.guida); for (const b of this.bubbles.values()) clearTimeout(b.timer); }
  clear() {
    this.t = this.v = this.attesa = null;
    this.lascia();
    this.vuota();
    this.targhe.forEach(x => { x.replaceChildren(); x.classList.remove('turno', 'via'); });
    this.vesti();
  }
  vuota() { this.pezzi.replaceChildren(); this.els.clear(); }

  // Quanto può essere grande: con le targhe di fianco se lo schermo è largo, sopra e sotto se è alto.
  misura() {
    const W = this.root.clientWidth, H = this.root.clientHeight;
    if (!W || !H) return;
    const bordo = Math.min(W, H) < 640 ? 34 : 58, fianco = Math.min(H - bordo, W - bordo - 262), pila = Math.min(W - bordo, H - 216); // 216: due targhe, comandi e margini
    const lato = Math.max(160, Math.floor(Math.max(fianco, pila) / 8) * 8); // case di pixel interi
    this.root.classList.toggle('largo', fianco >= pila);
    this.root.classList.toggle('basso', fianco >= pila && lato < 530);
    this.root.style.setProperty('--lato', `${lato}px`);
    this.root.style.setProperty('--orlo', `${Math.max(0, (H - lato - 18) / 2)}px`);
  }

  // ---------- case ----------
  sq(i) { return this.flip ? 63 - i : i; } // da posizione sullo schermo a casa, e viceversa
  casa(q) { return this.case[this.sq(q)]; }
  nome(q) { return this.game === 'dama' ? ((riga(q) + col(q)) % 2 ? 'casella chiara' : `casella ${(q >> 1) + 1}`) : `${'abcdefgh'[col(q)]}${8 - riga(q)}`; }
  get mioTurno() { return !!this.onPlay && this.v?.phase === 'play' && this.t.me >= 0 && this.v.turn === this.t.me && !this.attesa; }
  get obbligo() { return this.mioTurno && this.game === 'dama' && this.v.legal.some(m => m.take?.length); }
  mosse(q) { return this.mioTurno ? this.v.legal.filter(m => m.from === q) : []; }

  // Ridisegna evidenziazioni ed etichette di tutte le case.
  vesti() {
    const { v, game } = this, last = this.attesa ?? v?.last, qui = this.fatti.at(-1) ?? this.sel, mete = this.mete(), scura = game === 'dama' ? 0 : 1;
    const segnate = new Set(last ? [last.from, ...passi(last)] : []), devono = new Set(this.obbligo ? v.legal.map(m => m.from) : []), scacco = this.attesa ? -1 : v?.check ?? -1;
    this.campo.classList.toggle('mia', this.mioTurno);
    this.case.forEach((el, i) => {
      const q = this.sq(i), p = this.pezzoIn(q), meta = mete.get(q);
      const on = { ultima: segnate.has(q), scelta: q === qui, meta, mangia: meta && (p || meta.take), scacco: q === scacco, deve: devono.has(q) && this.sel == null, mossa: this.mosse(q).length };
      el.className = ['casa', (riga(q) + col(q)) % 2 === scura ? 'nera' : 'chiara', ...Object.keys(on).filter(k => on[k])].join(' ');
      if (game === 'scacchi' && v) {
        if (i % 8 === 0) el.dataset.riga = 8 - riga(q);
        if (i > 55) el.dataset.col = 'abcdefgh'[col(q)];
      }
      el.setAttribute('aria-label', [p ? `${pieceName(game, p)} in ${this.nome(q)}` : `${this.nome(q)}, vuota`, on.scelta && 'pezzo scelto', on.meta && (on.mangia ? 'qui mangi' : 'qui puoi andare'), on.deve && 'deve mangiare', on.scacco && 'sotto scacco'].filter(Boolean).join(', '));
    });
    this.disegnaVie();
    this.sposta(this.fuoco);
  }
  // Il pezzo che si vede in una casa, anche a metà di una presa multipla.
  pezzoIn(q) {
    if (!this.fatti.length) return this.els.get(q)?.p;
    return q === this.fatti.at(-1) ? this.els.get(this.sel).p : q === this.sel ? undefined : this.els.get(q)?.p;
  }
  sposta(i) { this.fuoco = i; this.case.forEach((el, k) => { el.tabIndex = k === i ? 0 : -1; }); }
  tasto(e) {
    if (e.key === 'Escape' && (this.sel != null || this.box)) { e.preventDefault(); return this.annulla(); }
    const d = FRECCE[e.key];
    if (!d) return;
    e.preventDefault();
    if (this.box) { // nella scelta della promozione le frecce passano da un pezzo all'altro
      const b = [...this.box.querySelectorAll('button')];
      return b[(b.indexOf(document.activeElement) + d[0] + d[1] + b.length) % b.length].focus();
    }
    const x = (this.fuoco & 7) + d[0], y = (this.fuoco >> 3) + d[1];
    if (x >= 0 && x < 8 && y >= 0 && y < 8) this.case[y * 8 + x].focus();
  }

  // ---------- scelta della mossa ----------
  // Le mosse ancora possibili con il pezzo scelto e i passi già fatti.
  resta() { return this.sel == null ? [] : this.mosse(this.sel).filter(m => this.fatti.every((q, i) => passi(m)[i] === q)); }
  // Se una meta si raggiunge per vie diverse, o è anche un passaggio di un'altra presa, si sceglie un passo alla volta.
  ambigue(mm) { return mm.some(a => a.to === a.from || mm.some(b => via(a) !== via(b) && passi(b).includes(a.to))); }
  mete() {
    const mm = this.resta(), k = this.fatti.length, dubbio = this.ambigue(mm);
    return new Map(mm.map(m => [dubbio ? passi(m)[k] : m.to, { take: !!m.take?.length }]));
  }

  tocca(q) {
    if (!this.mioTurno || this.box) return;
    const mm = this.resta(), k = this.fatti.length;
    if (mm.length) {
      const passo = mm.filter(m => passi(m)[k] === q), fine = this.ambigue(mm) ? [] : mm.filter(m => m.to === q), u = [...new Set([...passo, ...fine])];
      if (u.length && u.every(m => via(m) === via(u[0]))) return u.length > 1 ? this.promuovi(u) : this.gioca(u[0]);
      if (passo.length) return this.avanza(q, passo);
    }
    const stesso = q === (this.fatti.at(-1) ?? this.sel);
    if (this.sel != null) this.annulla();
    if (stesso) return;
    if (this.mosse(q).length) return this.scegli(q);
    const x = this.els.get(q);
    if (x && isWhite(x.p) === this.bianco(this.t.me) && !calm.matches) x.el.firstChild.animate([{ translate: '0' }, { translate: '-7%' }, { translate: '7%' }, { translate: '0' }], 260);
  }
  scegli(q) { this.lascia(); this.sel = q; this.vesti(); }
  // Un passo di una presa multipla ancora da decidere: il pezzo si sposta, il mangiato sbiadisce.
  avanza(q, mm) {
    const da = this.fatti.at(-1) ?? this.sel, preso = mm[0].take?.[this.fatti.length];
    this.fatti.push(q);
    this.scivola(this.els.get(this.sel).el, this.posato === q ? [q] : [da, q]);
    if (preso != null) this.els.get(preso)?.el.classList.add('preso');
    sound('mangia');
    this.vesti();
    this.casa(q).focus({ preventScroll: true });
  }
  lascia() { this.sel = null; this.fatti = []; this.box?.remove(); this.box = null; }
  annulla() {
    const era = this.sel, mossi = this.fatti.length;
    this.lascia();
    if (mossi) this.rimetti(this.v.board);
    this.vesti();
    if (era != null && this.root.contains(document.activeElement)) this.casa(era).focus({ preventScroll: true });
  }

  promuovi(mm) {
    const ord = 'QRBN', w = isWhite(this.els.get(this.sel).p), i = this.sq(mm[0].to);
    const bott = mm.map(m => ({ m, p: m.promo.toUpperCase() })).sort((a, b) => ord.indexOf(a.p) - ord.indexOf(b.p)).map(({ m, p }) => {
      const nome = pieceName('scacchi', p, false);
      return h('button', { type: 'button', 'aria-label': nome, title: nome, onclick: () => this.gioca(m) }, h('img', { src: pieceUrl('scacchi', w ? p : p.toLowerCase()), alt: '' }));
    });
    this.box = h('div.promo', { role: 'dialog', 'aria-label': 'Promozione: scegli il pezzo', onpointerdown: e => { e.stopPropagation(); if (e.target === this.box) this.annulla(); } }, h('div', { style: { '--c': i % 8 } }, bott));
    this.campo.append(this.box);
    bott[0].focus();
  }

  // La mossa si vede subito, senza aspettare il server.
  gioca(m) {
    const { fatti, v } = this, attesa = this.attesa = m;
    this.lascia();
    sound(this.applica(m, fatti) ? 'mangia' : 'legno');
    this.zitto = v.moveNo + 1; // questo suono è già stato fatto
    this.vesti();
    this.drawPlates();
    this.casa(m.to).focus({ preventScroll: true });
    // Se il server la rifiuta non arriva un nuovo stato: il pezzo torna dov'era.
    Promise.resolve(this.onPlay(m)).finally(() => setTimeout(() => {
      if (this.attesa !== attesa || !this.v) return;
      this.attesa = this.zitto = null;
      this.rimetti(this.v.board);
      this.vesti();
      this.drawPlates();
    }, 1500));
  }

  // ---------- dito e mouse ----------
  dove(e) {
    const r = this.campo.getBoundingClientRect(), x = Math.floor(((e.clientX - r.left) / r.width) * 8), y = Math.floor(((e.clientY - r.top) / r.height) * 8);
    return x < 0 || y < 0 || x > 7 || y > 7 ? null : this.sq(y * 8 + x);
  }
  giu(e) {
    if (e.button || this.box || !e.isPrimary) return;
    const q = this.dove(e), qui = this.fatti.at(-1) ?? this.sel;
    if (q == null) return;
    this.dito = { q, x: e.clientX, y: e.clientY, era: q === qui };
    if (q !== qui) {
      if (!this.mosse(q).length || this.mete().has(q)) return; // decide il tocco, quando si alza il dito
      if (this.fatti.length) this.annulla();
      this.scegli(q);
    }
    this.dito.el = this.els.get(this.sel)?.el;
    this.campo.setPointerCapture(e.pointerId);
  }
  muovi(e) {
    const d = this.dito;
    if (!d?.el || (!d.via && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6)) return;
    d.via = true;
    const r = this.campo.getBoundingClientRect(), z = r.width / 8, q = this.dove(e), su = q != null && this.mete().has(q) ? this.casa(q) : null;
    d.el.classList.add('trascina');
    d.el.style.transform = `translate(${e.clientX - r.left - z / 2}px, ${e.clientY - r.top - z / 2}px)`;
    this.case.forEach(c => c.classList.toggle('mira', c === su));
  }
  su(e) {
    const d = this.dito, q = this.dove(e);
    if (!d) return;
    if (!d.via) { this.dito = null; if (q === d.q && (!d.el || d.era)) this.tocca(q); return; }
    this.molla();
    if (q == null || !this.mete().has(q)) return;
    this.posato = q; // il dito l'ha già portato fin qui: si anima solo quello che resta
    this.tocca(q);
    this.posato = null;
  }
  molla() {
    const d = this.dito;
    this.dito = null;
    if (!d?.via) return;
    d.el.classList.remove('trascina');
    this.case.forEach(c => c.classList.remove('mira'));
    if (this.sel != null) this.metti(d.el, this.fatti.at(-1) ?? this.sel);
  }

  // ---------- pezzi ----------
  xy(q) { const i = this.sq(q); return `translate(${(i & 7) * 100}%, ${(i >> 3) * 100}%)`; }
  metti(el, q) { el.getAnimations().forEach(a => a.cancel()); el.style.zIndex = ''; el.style.transform = this.xy(q); }
  scivola(el, giro, dopo) {
    this.metti(el, giro.at(-1));
    if (calm.matches || giro.length < 2) return dopo?.();
    el.style.zIndex = 3;
    el.animate(giro.map(q => ({ transform: this.xy(q), easing: 'cubic-bezier(.3, .1, .3, 1)' })), this.passo * (giro.length - 1)).onfinish = () => { el.style.zIndex = ''; dopo?.(); };
  }
  get passo() { return this.game === 'dama' ? PASSO + 40 : PASSO; }
  togli(q, ritardo) {
    const x = this.els.get(q);
    if (!x) return;
    this.els.delete(q);
    if (calm.matches) return x.el.remove();
    x.el.firstChild.animate([{ scale: 1, opacity: 1 }, { scale: 0.5, opacity: 0 }], { duration: 170, delay: ritardo, fill: 'both' }).onfinish = () => x.el.remove();
  }
  // Sposta i pezzi secondo una mossa: chi muove, i mangiati, la torre dell'arrocco. Dice quanti ne ha mangiati.
  applica(m, fatti = []) {
    const x = this.els.get(m.from), giro = [m.from, ...passi(m)];
    if (!x) return 0;
    // I passi già visti: quelli scelti uno a uno, più quelli fatti trascinando il pezzo.
    const k = this.posato == null ? fatti.length : this.posato === m.to ? giro.length - 1 : giro.indexOf(this.posato, 1);
    const prese = m.take?.length ? m.take : m.to !== m.from && this.els.has(m.to) ? [m.to] : [];
    prese.forEach((q, i) => this.togli(q, i < k ? 0 : (i - k + 0.55) * this.passo));
    this.els.delete(m.from);
    this.els.set(m.to, x);
    const nuovo = this.game === 'scacchi' ? m.promo : x.p.toUpperCase() === 'P' && riga(m.to) === (isWhite(x.p) ? 0 : 7) ? 'D' : null;
    if (nuovo) x.p = isWhite(x.p) ? nuovo.toUpperCase() : nuovo.toLowerCase();
    const { game } = this; // quando l'animazione finisce il tavolo può essere già un altro
    this.scivola(x.el, giro.slice(k), () => { x.el.firstChild.src = pieceUrl(game, x.p); });
    if (this.game === 'scacchi' && x.p.toUpperCase() === 'K' && Math.abs(m.to - m.from) === 2) {
      const corto = m.to > m.from, da = m.from + (corto ? 3 : -4), a = m.from + (corto ? 1 : -1), torre = this.els.get(da);
      if (torre) { this.els.delete(da); this.els.set(a, torre); this.scivola(torre.el, [da, a]); }
    }
    return prese.length;
  }
  // Rimette i pezzi come dice lo stato, senza disturbare quelli già giusti.
  rimetti(board) {
    for (const [q, x] of [...this.els]) {
      x.el.classList.remove('preso');
      if (!board[q]) { x.el.remove(); this.els.delete(q); }
      else {
        if (x.p !== board[q]) { x.p = board[q]; x.el.firstChild.src = pieceUrl(this.game, x.p); }
        if (x.el.style.transform !== this.xy(q)) this.metti(x.el, q);
      }
    }
    board.forEach((p, q) => {
      if (!p || this.els.has(q)) return;
      const el = h('div.pezzo', {}, h('img', { src: pieceUrl(this.game, p), alt: '', draggable: false }));
      this.metti(el, q);
      this.pezzi.append(el);
      this.els.set(q, { el, p });
    });
  }

  // ---------- stato ----------
  render(t) {
    const prima = this.v, v = t.hand, stesso = this.t?.id === t.id && this.t.game === v.g, flip = t.me >= 0 && t.me !== v.first;
    Object.assign(this, { t, v, game: v.g, arrivo: performance.now() });
    if (!stesso || flip !== this.flip) { Object.assign(this, { flip, attesa: null }); this.lascia(); this.vuota(); }
    if (!stesso || !prima || prima.moveNo !== v.moveNo || prima.turn !== v.turn || !this.els.size) { // la scelta in corso non vale più
      const mia = this.attesa, segue = stesso && prima && v.last && v.moveNo === prima.moveNo + 1;
      this.molla();
      if (this.fatti.length) this.rimetti(prima.board);
      this.lascia();
      this.attesa = null;
      if (segue && !(mia && mia.from === v.last.from && mia.to === v.last.to)) this.applica(this.game === 'scacchi' && this.els.get(v.last.from)?.p !== v.board[v.last.to] ? { ...v.last, promo: v.board[v.last.to] } : v.last);
      if (segue) this.voce.textContent = this.racconta(v);
      this.rimetti(v.board);
    }
    this.vesti();
    this.drawPlates();
    this.misura();
  }
  racconta({ last, board, check }) {
    return board[last.to] ? `${pieceName(this.game, board[last.to])} da ${this.nome(last.from)} a ${this.nome(last.to)}${last.take?.length ? ', mangia' : ''}${check >= 0 ? ', scacco' : ''}` : '';
  }

  // Le vie delle prese multiple, tratteggiate sopra la scacchiera.
  disegnaVie(vie = this.resta().filter(m => passi(m).length > 1)) {
    const punto = q => { const i = this.sq(q); return `${(i & 7) * 10 + 5} ${(i >> 3) * 10 + 5}`; };
    const linee = [...new Set(vie.map(m => [m.from, ...passi(m)].slice(this.fatti.length).map(punto).join('L')))];
    this.vie.style.backgroundImage = linee.length ? `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><g fill="none" stroke-linecap="round" stroke-linejoin="round">${linee.map(l => `<path d="M${l}" stroke="#2a1d14" stroke-opacity=".6" stroke-width="1.500"/><path d="M${l}" stroke="#ffd573" stroke-width=".8" stroke-dasharray="1.600 1.700"/>`).join('')}</g></svg>`)}")` : '';
  }
  hint(m) {
    if (this.sel != null) this.annulla();
    const case_ = [this.casa(m.from), this.casa(m.to)], p = this.pezzoIn(m.from);
    case_.forEach(el => el.classList.add('consiglio'));
    this.disegnaVie([m]);
    clearTimeout(this.guida);
    this.guida = setTimeout(() => { this.case.forEach(el => el.classList.remove('consiglio')); this.disegnaVie(); }, 2800);
    if (p) toast(`Io giocherei ${pieceName(this.game, p, false).toLowerCase()} da ${this.nome(m.from)} ${m.to === m.from ? 'e ritorno' : `a ${this.nome(m.to)}`}`);
  }

  // ---------- targhe ----------
  bianco(seat) { return seat === this.v.first; }
  get posti() { const giu = this.t.me >= 0 ? this.t.me : this.v.first; return [1 - giu, giu]; }
  bubble(seat, text, cls = '', ms = 3500) {
    clearTimeout(this.bubbles.get(seat)?.timer);
    this.bubbles.set(seat, { text, cls, timer: setTimeout(() => { this.bubbles.delete(seat); this.drawPlates(); }, ms) });
    this.drawPlates();
  }
  vantaggio(seat) { return this.v.board.reduce((a, p) => a + (p ? VALORE[this.game][p.toUpperCase()] * (isWhite(p) === this.bianco(seat) ? 1 : -1) : 0), 0); }
  stato(s, seat) {
    const { v, t } = this;
    if (s.left) return 'gioca un bot';
    if (!s.online) return 'scollegato';
    if (v.phase === 'play' && v.patta === seat) return 'propone patta';
    if (v.phase !== 'play' || v.turn !== seat || this.attesa) return s.bot ? 'bot' : null;
    if (v.check >= 0) return 'sotto scacco';
    if (seat === t.me) return this.obbligo ? 'devi mangiare' : 'tocca a te';
    return this.onPlay ? 'sta pensando' : 'muove';
  }
  volto(seat) { return this.targhe[this.posti.indexOf(seat)]?.querySelector('.face'); }
  drawPlates() {
    const { t, v } = this;
    if (!v) return;
    this.posti.forEach((seat, k) => {
      const s = t.seats[seat], el = this.targhe[k], b = this.bubbles.get(seat);
      if (!s) return el.replaceChildren();
      const card = this.onPlate && !s.left && seat !== t.me, meglio = this.vantaggio(seat), ord = 'PDNBRQ';
      const presi = [...(v.taken?.[seat] ?? [])].sort((x, y) => ord.indexOf(x.toUpperCase()) - ord.indexOf(y.toUpperCase()));
      el.classList.toggle('turno', v.phase === 'play' && v.turn === seat && !this.attesa);
      el.classList.toggle('via', !s.online && !s.left);
      el.replaceChildren(...[
        h(card ? 'button.face' : 'span.face', { type: card ? 'button' : null, title: card ? s.name : null, 'aria-label': card ? `${s.name}: scheda e lanci` : null, onclick: card ? () => this.onPlate(seat) : null }, volto(s, 42)),
        h('div.chi', {}, h('b', {}, s.name), h('small', {}, [this.bianco(seat) ? 'Bianco' : 'Nero', this.stato(s, seat)].filter(Boolean).join(' · '))),
        t.clock ? h('div.tempo', { role: 'timer', 'aria-label': `Tempo di ${s.name}` }) : null,
        h('div.presi', presi.length ? { role: 'img', 'aria-label': `Ha mangiato: ${presi.map(p => pieceName(this.game, p, false).toLowerCase()).join(', ')}` } : {},
          presi.map((p, i) => h('img', { src: pieceUrl(this.game, p), alt: '', class: i && presi[i - 1] !== p ? 'altro' : null })), meglio > 0 ? h('b', { title: 'Vantaggio di materiale' }, `+${meglio}`) : null),
        b ? h('div.bubble', { class: b.cls }, b.text) : null].filter(Boolean));
    });
    this.batti();
  }
  // L'orologio scende da solo tra uno stato e l'altro.
  batti() {
    const { t, v } = this;
    if (!t?.clock || !v) return;
    this.posti.forEach((seat, k) => {
      const el = this.targhe[k].querySelector('.tempo');
      if (!el) return;
      const corre = v.phase === 'play' && v.turn === seat, ms = Math.max(0, t.clock[seat] - (corre ? performance.now() - this.arrivo : 0)), testo = tempo(ms);
      if (el.textContent !== testo) el.textContent = testo;
      el.classList.toggle('corre', corre);
      el.classList.toggle('poco', ms < 30000);
    });
  }

  // Suoni e annunci ricavati dal confronto con lo stato precedente.
  effects(a, b) {
    const x = a?.hand, y = b.hand;
    if (!y || a?.id !== b.id) return;
    const nuova = !x || y.moveNo < x.moveNo;
    if (!nuova && y.moveNo > x.moveNo && y.last) {
      if (this.zitto !== y.moveNo) sound(y.last.take?.length ? 'mangia' : 'legno');
      this.zitto = null;
      const chi = isWhite(y.board[y.last.to]) ? y.first : 1 - y.first;
      if (y.check >= 0) { if (y.phase === 'over') this.shout('Scacco matto!'); else this.bubble(chi, 'Scacco!', 'loud', 2200); }
      if (y.g === 'dama' && y.board[y.last.to].toUpperCase() === 'D' && x.board[y.last.from].toUpperCase() === 'P') this.bubble(chi, 'Dama!', 'loud', 2200);
    }
    if (y.phase === 'play' && y.patta >= 0 && y.patta !== x?.patta) { this.bubble(y.patta, 'Facciamo patta?', '', 5000); if (y.patta !== b.me) sound('invite'); }
    if (b.me >= 0 && y.phase === 'play' && y.turn === b.me && (nuova || x.turn !== b.me)) sound('turn');
  }
  shout(text) {
    const el = h('div.shout', {}, text);
    this.root.append(el);
    setTimeout(() => el.remove(), 1500);
  }
}
