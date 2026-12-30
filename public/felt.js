// Il panno: ogni carta è un elemento che si sposta da un posto all'altro. A ogni stato si ricalcola
// dove va ciascuna; le nuove partono dal mazzo o da chi le gioca, quelle prese volano da chi le vince.
import { cardUrl, cardName, suit, rank, SUITS } from './cards.js';
import { h, volto, suitIcon } from './ui.js';
import { play as sound } from './sound.js';

const CALLS = { busso: 'Busso!', striscio: 'Striscio', volo: 'Volo' };
// Briscola chiamata: i valori dell'asta, dal più forte al più debole.
const SCALA = [1, 3, 10, 9, 8, 7, 6, 5, 4, 2];
export const VALORI = { 1: 'Asso', 2: 'Due', 3: 'Tre', 4: 'Quattro', 5: 'Cinque', 6: 'Sei', 7: 'Sette', 8: 'Fante', 9: 'Cavallo', 10: 'Re' };
const lim = (x, a, b) => Math.max(a, Math.min(b, x));

export class Felt {
  constructor({ onPlay = null, onPlate = null } = {}) {
    this.onPlay = onPlay;
    this.onPlate = onPlate;
    this.els = new Map();
    this.bubbles = new Map();
    this.layer = h('div.cards');
    this.plates = h('div.plates');
    this.info = h('div.info');
    this.asta = h('div.asta', { hidden: true });
    this.root = h('div.felt', {}, this.info, this.plates, this.layer, this.asta);
    this.watch = new ResizeObserver(() => { if (this.t) this.render(this.t, true); });
    this.watch.observe(this.root);
    this.riscrivi = () => { if (!this.t) return; this.drawInfo(); this.drawAsta(); if (this.selected != null) this.preview(this.selected); }; // con un altro mazzo cambiano i nomi dei semi
    addEventListener('aspetto', this.riscrivi);
  }
  destroy() { this.watch.disconnect(); removeEventListener('aspetto', this.riscrivi); }
  clear() { this.t = null; this.layer.replaceChildren(); this.els.clear(); this.plates.replaceChildren(); this.info.replaceChildren(); this.asta.hidden = true; }

  // Il giro è antiorario: chi gioca dopo di me sta alla mia destra.
  side(seat) {
    const { n } = this.t, rel = (seat - Math.max(0, this.t.me) + n) % n;
    return { 2: ['bottom', 'top'], 3: ['bottom', 'right', 'left'], 4: ['bottom', 'right', 'top', 'left'], 5: ['bottom', 'right', 'topright', 'topleft', 'left'] }[n][rel];
  }

  measure() {
    const W = this.root.clientWidth, H = this.root.clientHeight, narrow = W < 640;
    const cw = lim(Math.min(W / (narrow ? 5.4 : 9), H / (narrow ? 6.4 : 6)), 46, 118), ch = cw * 1.64;
    return { W, H, narrow, cw, ch };
  }

  // Altezza dei posti ai lati: in cinque sotto i due che stanno in alto.
  get flank() { const { H, narrow } = this.g, open = this.t.hand?.open.some(Boolean); return this.t.n === 5 ? (narrow ? Math.max(H * 0.23, 160) + (open ? 16 : 0) : H * (open ? 0.3 : 0.45)) : H * (narrow ? 0.24 : 0.36); }

  // Punto dove stanno (o arrivano) le carte di un posto.
  spot(seat) {
    const { W, H, narrow, ch } = this.g, side = this.side(seat), high = { top: 0.5, topright: narrow ? 0.74 : 0.68, topleft: narrow ? 0.26 : 0.32 }[side];
    if (side === 'bottom') return { x: W / 2, y: H - ch / 2 - 12 };
    if (high) return { x: W * high, y: narrow ? 92 : 122 };
    const x = narrow ? 38 : this.t.n === 5 ? 72 : 64, y = this.flank + (narrow ? 66 : 96);
    return { x: side === 'left' ? x : W - x, y };
  }

  layout() {
    const { W, H, narrow, cw, ch } = this.g, { hand: v, me, n } = this.t, out = [];
    const put = (id, card, x, y, o = {}) => out.push({ id, card, x, y, rot: 0, k: 1, ...o });
    const bottomSeat = Math.max(0, me), bottom = me >= 0 ? v.hand : v.open[0] ?? [];

    // La mia mano: a ventaglio, su due file se sono tante e lo schermo è stretto.
    const twoRows = narrow && bottom.length > 6, per = twoRows ? Math.ceil(bottom.length / 2) : bottom.length;
    this.handTop = H - ch - 12 - (twoRows ? ch * 0.55 : 0);
    bottom.forEach((c, i) => {
      const row = twoRows && i >= per ? 1 : 0, k = twoRows ? (row ? bottom.length - per : per) : per, j = i - row * per, mid = (k - 1) / 2;
      const gap = Math.min(cw * (k <= 4 ? 1.06 : 0.86), (W - 20 - cw) / Math.max(1, k - 1)), fan = twoRows ? 0 : j - mid;
      put(`c${c}`, c, W / 2 + (j - mid) * gap, H - ch / 2 - 12 - (twoRows && !row ? ch * 0.55 : 0) + fan * fan * (k > 5 ? 0.55 : 2.2), { rot: fan * (k > 5 ? 1.1 : 2.4), mine: me >= 0, z: 40 + i });
    });

    // Chi guarda vede solo i dorsi anche del giocatore in basso.
    if (me < 0 && !v.open[0]) {
      const k = v.counts[0], gap = Math.min(cw * 0.5, (W - 40 - cw) / Math.max(1, k - 1));
      for (let i = 0; i < k; i++) put(`b0-${i}`, -1, W / 2 + (i - (k - 1) / 2) * gap, H - ch / 2 - 12, { k: 0.8, z: 40 + i });
    }

    // Le mani degli altri: dorsi, o carte scoperte nella moviola e per il compagno a fine mazzo.
    for (let s = 0; s < n; s++) {
      if (s === bottomSeat) continue;
      const p = this.spot(s), side = this.side(s), open = v.open[s], count = v.counts[s], mid = (count - 1) / 2;
      for (let i = 0; i < count; i++) {
        if (open) {
          const k = narrow ? 0.52 : 0.55, vertical = !side.startsWith('top');
          const gap = vertical ? Math.min(ch * k * 0.36, n === 5 ? ((narrow ? this.handTop : H) - p.y - ch * k * 0.5 - 20) / Math.max(1, count - 1) : (H * 0.38) / count) : Math.min(cw * k * 1.04, (W * (n === 5 ? (narrow ? 0.36 : 0.28) : 0.8)) / count);
          put(`c${open[i]}`, open[i], vertical ? p.x : p.x + (i - mid) * gap, vertical ? p.y + 10 + i * gap : p.y + 6, { k, z: 10 + i });
        } else {
          const gap = Math.min(narrow ? 11 : 16, (narrow ? 54 : 90) / count);
          put(`b${s}-${i}`, -1, p.x + (i - mid) * gap, p.y + Math.abs(i - mid) * (count > 4 ? 0.8 : 2), { k: narrow ? 0.36 : 0.4, rot: (i - mid) * (count > 4 ? 2.5 : 7), z: 10 + i });
        }
      }
    }

    const cx = W / 2 + (narrow && v.deck && v.g !== 'scopa' ? cw * 0.42 : 0), cy = H * (narrow ? (n > 2 ? 0.37 : 0.42) : n === 5 && v.open.some(Boolean) ? 0.48 : 0.42);
    this.center = { x: cx, y: cy };

    // Mazzo e briscola.
    const dk = v.g === 'scopa' ? (narrow ? 0.5 : 0.62) : narrow ? 0.78 : 0.9;
    this.deckAt = v.g === 'scopa' ? { x: W - cw * dk * 0.5 - (narrow ? 9 : 24), y: H - ch * dk * 0.5 - (narrow ? 12 : 24), k: dk }
      : { x: narrow ? cw * dk * 0.5 + 10 : Math.max(W / 2 - cw * 3.5, n > 2 ? 190 : 90), y: narrow && n > 2 ? H * 0.545 : cy, k: dk };
    if (v.deck) {
      const { x, y } = this.deckAt, layers = Math.min(3, v.g === 'briscola' ? v.deck - 1 : v.deck);
      if (v.g === 'briscola') put(`c${v.trumpCard}`, v.trumpCard, x + cw * dk * 0.52, y, { rot: 90, k: dk, z: 1 });
      for (let i = 0; i < layers; i++) put(`d${i}`, -1, x - i * 1.6, y - i * 1.6, { k: dk, z: 2 + i });
    }

    if (v.g === 'scopa') {
      const margin = n > 2 ? (narrow ? 74 : 150) : 12, free = W - margin * 2, m = v.table.length;
      let k = 1, cols = 1, rows = 1;
      for (k of [1, 0.86, 0.72, 0.6]) {
        cols = Math.max(1, Math.floor(free / (cw * k * 1.1)));
        rows = Math.ceil(m / cols);
        if (rows * ch * k * 1.06 < this.handTop - (n === 3 ? 60 : narrow ? 118 : 140)) break;
      }
      cols = Math.min(cols, rows > 1 ? Math.ceil(m / rows) : cols);
      const taken = v.pending?.take ?? [];
      let first = null;
      v.table.forEach((c, i) => {
        const r = (i / cols) | 0, inRow = r === rows - 1 ? m - r * cols : cols, j = i - r * cols;
        const x = W / 2 + (j - (inRow - 1) / 2) * cw * k * 1.1, y = cy + (r - (rows - 1) / 2) * ch * k * 1.06 + (narrow ? 0 : 10);
        if (taken.includes(c)) first ??= { x, y };
        put(`c${c}`, c, x, y, { k, z: 5 + i, glow: taken.includes(c) });
      });
      if (v.pending) put(`c${v.pending.card}`, v.pending.card, first.x + cw * 0.3, first.y + ch * 0.2, { k: Math.max(k, 0.9), z: 60, rot: 6, glow: true, from: v.pending.seat });
    } else {
      const d = n === 2 ? { bottom: [0.36, 0.12, 5], top: [-0.36, -0.12, -5] }
        : n === 5 ? { bottom: [0, 0.44, 2], right: [narrow ? 0.66 : 1.2, 0.12, 6], topright: [narrow ? 0.38 : 0.52, -0.46, 3], topleft: [narrow ? -0.38 : -0.52, -0.46, -3], left: [narrow ? -0.66 : -1.2, 0.12, -6] }
        : { bottom: [0, 0.36, 2], right: [narrow ? 0.62 : 0.86, 0.02, 7], top: [0, -0.36, -3], left: [narrow ? -0.62 : -0.86, -0.02, -6] };
      v.trick.forEach((t, i) => {
        const [dx, dy, rot] = d[this.side(t.seat)];
        put(`c${t.card}`, t.card, cx + dx * cw * 1.15, cy + dy * ch, { k: n === 5 ? (narrow ? 0.88 : 0.92) : narrow ? 0.96 : 1, rot, z: 20 + i, from: t.seat, glow: v.phase === 'collect' && t.seat === v.winner });
      });
      // A tressette in due la pescata si mostra all'avversario.
      for (const x of v.drawn) if (x.seat !== bottomSeat && !v.open[x.seat]) { const p = this.spot(x.seat); put(`c${x.card}`, x.card, p.x + cw * 1.15, p.y + 8, { k: 0.6, z: 30, rot: 5 }); }
    }
    return out;
  }

  render(t, still = false) {
    const before = this.t;
    this.t = t;
    this.g = this.measure();
    if (!this.g.W) return;
    this.busy = false;
    const v = t.hand, items = v ? this.layout() : [], seen = new Set(), fresh = !before?.hand || before.handNo !== t.handNo;
    const myTurn = !!v && t.me >= 0 && v.turn === t.me && !!this.onPlay, legal = new Set((v?.legal ?? []).map(m => m.card));
    this.root.style.setProperty('--cw', `${this.g.cw}px`);
    if (!items.some(i => i.id === `c${this.selected}` && i.mine)) this.selected = null;

    let deal = 0;
    for (const it of items) {
      seen.add(it.id);
      let el = this.els.get(it.id);
      const isNew = !el;
      if (isNew) {
        el = this.make(it);
        const from = it.from != null ? this.spot(it.from) : v.g === 'scopa' && !fresh && it.id[0] === 'c' && !it.mine && v.last?.card === it.card ? this.spot(v.last.seat) : this.deckAt;
        const down = it.card < 0 || it.from != null || from === this.deckAt;
        this.move(el, { x: from.x, y: from.y, rot: 0, k: it.from != null ? 0.45 : from.k ?? 0.5 }, down);
        this.layer.append(el);
        el.getBoundingClientRect(); // fissa la partenza prima di animare
        el.style.transitionDelay = still ? '0s' : `${it.from != null ? 0 : fresh ? Math.min(deal++ * 0.045, 0.9) : 0.28}s`;
      } else el.style.transitionDelay = '0s';
      el.classList.toggle('still', still);
      el.style.zIndex = it.z ?? 0;
      el.classList.toggle('glow', !!it.glow);
      const playable = !!it.mine && myTurn && legal.has(it.card);
      el.classList.toggle('playable', playable);
      el.classList.toggle('dim', !!it.mine && myTurn && !v.legal.some(m => m.card == null) && !legal.has(it.card));
      el.classList.toggle('mine', !!it.mine);
      el.classList.toggle('picked', this.selected === it.card && !!it.mine);
      el.tabIndex = playable ? 0 : -1;
      if (playable) el.setAttribute('role', 'button'); else el.removeAttribute('role');
      this.move(el, it, it.card < 0);
    }
    for (const [id, el] of this.els) {
      if (seen.has(id)) continue;
      this.els.delete(id);
      const c = Number(id.slice(1)), taker = id[0] === 'c' && v ? this.taker(v, c) : null;
      if (taker == null || still) { el.remove(); continue; }
      const p = this.spot(taker);
      el.classList.add('leaving');
      el.classList.remove('mine', 'playable', 'picked', 'dim', 'glow');
      this.move(el, { x: p.x, y: p.y, rot: 20, k: 0.3 }, false);
      setTimeout(() => el.remove(), 520);
    }
    this.drawPlates();
    this.drawInfo();
    this.drawAsta();
  }

  taker(v, c) {
    const l = v.last;
    if (!l) return null;
    if (l.cards?.some(t => t.card === c) || l.take?.includes(c) || (l.card === c && l.take?.length)) return l.seat;
    return v.phase === 'over' && v.lastTaker >= 0 ? v.lastTaker : null;
  }

  make(it) {
    const el = h('div.card', { 'aria-label': it.card >= 0 ? cardName(it.card) : 'carta coperta' },
      h('div.flip', {}, h('img.front', { src: cardUrl(Math.max(0, it.card)), alt: '', draggable: false }), h('img.back', { src: cardUrl(-1), alt: '', draggable: false })));
    if (it.card >= 0) {
      const c = it.card;
      el.addEventListener('click', e => this.tap(c, e.pointerType ?? 'mouse'));
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.tap(c, 'key'); } });
      el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') this.preview(c); });
      el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') this.preview(null); });
      el.addEventListener('focus', () => this.preview(c));
      el.addEventListener('blur', () => this.preview(null));
    }
    this.els.set(it.id, el);
    return el;
  }

  move(el, { x, y, rot, k }, down) {
    el.style.transform = `translate(${x - this.g.cw / 2}px, ${y - this.g.ch / 2}px) rotate(${rot}deg) scale(${k})`;
    el.classList.toggle('down', down);
  }

  // Mostra cosa si prende con quella carta.
  preview(c) {
    const v = this.t?.hand;
    if (v?.g !== 'scopa' || v.phase !== 'play') return;
    const on = new Set(c == null || this.t.me !== v.turn ? [] : v.legal.filter(m => m.card === c).flatMap(m => m.take));
    for (const x of v.table) this.els.get(`c${x}`)?.classList.toggle('aim', on.has(x));
  }

  tap(c, pointer) {
    const v = this.t.hand, el = this.els.get(`c${c}`);
    if (!this.onPlay || this.busy || !el?.classList.contains('mine') || v.turn !== this.t.me) return;
    const moves = v.legal.filter(m => m.card === c);
    if (!moves.length) { el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); return; }
    if (pointer === 'touch' && this.selected !== c) { // col dito: il primo tocco alza, il secondo gioca
      this.selected = c;
      for (const [id, e] of this.els) e.classList.toggle('picked', id === `c${c}`);
      this.preview(c);
      return;
    }
    if (moves.length > 1) return this.pick(moves);
    this.go(moves[0]);
  }
  go(m) {
    this.busy = true;
    this.selected = null;
    this.preview(null);
    Promise.resolve(this.onPlay(m)).finally(() => { this.busy = false; });
  }
  pick(moves) {
    this.root.querySelector('.pick')?.remove();
    const box = h('div.pick', {}, h('b', {}, 'Cosa prendi?'), h('div.row', {}, moves.map(m => h('button', { type: 'button', 'aria-label': m.take.map(cardName).join(' e '), onclick: () => { box.remove(); this.go(m); } },
      m.take.map(c => h('img', { src: cardUrl(c), alt: '' }))))), h('button.link', { type: 'button', onclick: () => box.remove() }, 'Ci ripenso'));
    this.root.append(box);
    box.querySelector('button').focus();
  }

  bubble(seat, text, cls = '', ms = 3500) {
    clearTimeout(this.bubbles.get(seat)?.timer);
    this.bubbles.set(seat, { text, cls, timer: setTimeout(() => { this.bubbles.delete(seat); this.drawPlates(); }, ms) });
    this.drawPlates();
  }

  volto(seat) { return this.plates.querySelector(`[data-posto="${seat}"] .face`); }
  drawPlates() {
    const { t } = this, v = t.hand;
    this.plates.replaceChildren(...t.seats.map((s, seat) => {
      if (!s) return null;
      const side = this.side(seat), team = t.n === 4 ? seat % 2 : seat, b = this.bubbles.get(seat), turn = !!v && v.turn === seat;
      const bits = [], card = this.onPlate && !s.left && seat !== t.me; // la mia no: è troppo vicina alle carte
      if (v) {
        if (v.won[team]) bits.push(`${v.won[team]} carte`);
        if (v.scope?.[team]) bits.push(v.scope[team] === 1 ? '1 scopa' : `${v.scope[team]} scope`);
      }
      const call = v?.call?.seat === seat ? CALLS[v.call.call] : null;
      const mark = v?.caller === seat && v.called >= 0 ? (v.mate === seat ? 'Da solo' : 'Chiama') : v?.mate === seat ? 'Socio' : null;
      const tag = mark && h('em.mark', { class: mark === 'Socio' ? 'socio' : null }, mark), flank = side === 'left' || side === 'right';
      const said = v?.phase === 'asta' && v.bids.findLast(x => x.seat === seat);
      const el = h('div.plate', { 'data-posto': seat, class: `${side}${turn ? ' turn' : ''}${said && !said.rank ? ' out' : ''}${s.online || s.left ? '' : ' away'}` },
        h(card ? 'button.face' : 'span.face', { type: card ? 'button' : null, title: card ? s.name : null, 'aria-label': card ? `${s.name}: scheda e lanci` : null, onclick: card ? () => this.onPlate(seat) : null }, volto(s, this.g.narrow ? 38 : 48)),
        h('div.who', {}, h('b', {}, s.name), h('small', {}, flank ? null : tag, s.left ? 'gioca un bot' : !s.online ? 'scollegato' : (said ? (said.rank ? `chiama ${VALORI[said.rank].toLowerCase()}` : 'passa') : '') || bits.join(' · ') || (v?.dealer === seat ? 'mazziere' : s.bot ? 'bot' : 'in gioco'))),
        turn && t.turnLeft != null ? h('i.time', { style: { '--from': t.turnMax ? t.turnLeft / t.turnMax : 1, 'animation-duration': `${t.turnLeft}ms` } }) : null,
        flank ? tag : null,
        call || b ? h('div.bubble', { class: b?.cls }, b?.text ?? call) : null);
      if (side === 'bottom' && v?.open.some((o, i) => o && this.side(i) === 'left')) el.style.left = this.g.narrow ? '84px' : '136px';
      if (side === 'bottom') el.style.top = `${this.g.H - (this.g.H - (this.handTop ?? this.g.H - 150)) - (this.g.narrow ? 46 : 62)}px`;
      if (flank) el.style.top = `${this.flank - (this.g.narrow ? 42 : 52)}px`;
      return el;
    }).filter(Boolean));
    // Un fumetto vicino al bordo rientra nel panno.
    const lato = this.root.getBoundingClientRect();
    for (const b of this.plates.querySelectorAll('.bubble')) {
      const r = b.getBoundingClientRect(), c = r.left + r.width / 2, w = b.offsetWidth / 2 + 6, dx = Math.max(0, lato.left + w - c) - Math.max(0, c + w - lato.right);
      if (dx) b.style.translate = `${dx}px 0`;
    }
  }

  drawInfo() {
    const v = this.t.hand;
    if (!v) return this.info.replaceChildren();
    const kids = [];
    if (this.t.game === 'trittico') kids.push(h('span', {}, { briscola: 'Briscola', scopa: 'Scopa', tressette: 'Tressette' }[v.g]));
    if (v.g === 'briscola') kids.push(h('span', {}, suitIcon(v.trump, 22), `Briscola: ${SUITS[v.trump]}`));
    if (v.called >= 0) { // la carta chiamata resta sempre in vista
      const mia = this.t.me >= 0 && v.mate < 0 && v.hand.includes(v.called);
      kids.push(h('div.called', {}, h('img', { src: cardUrl(v.called), alt: '' }), h('div', {}, h('b', {}, cardName(v.called)), h('small', {}, `Briscola: ${SUITS[v.trump]}`),
        mia ? h('small.mia', {}, v.caller === this.t.me ? 'Giochi da solo' : 'Il socio sei tu') : null)));
    }
    if (v.g === 'tressette' && v.trick.length) kids.push(h('span', {}, suitIcon(suit(v.trick[0].card), 22), `Si risponde a ${SUITS[suit(v.trick[0].card)]}`));
    if (v.deck) kids.push(h('span', {}, v.deck === 1 ? 'Ultima nel mazzo' : `${v.deck} nel mazzo`));
    this.info.replaceChildren(...kids);
    this.info.style.top = this.g.narrow ? `${this.handTop - 52 - (v.called >= 0 ? 60 : kids.length * 30)}px` : '';
  }

  // L'asta della chiamata: i valori ancora liberi, chi ha detto cosa, poi la scelta del seme.
  drawAsta() {
    const v = this.t.hand, on = v?.phase === 'asta' || v?.phase === 'seme';
    this.asta.hidden = !on;
    if (!on) return this.asta.replaceChildren();
    this.asta.classList.toggle('low', this.g.W < 860);
    this.asta.classList.toggle('slim', v.open.some(Boolean)); // alla moviola sta in mezzo alle carte scoperte
    this.asta.style.setProperty('--sopra', `${this.g.H - this.handTop + 58}px`);
    const { seats, me } = this.t, mine = v.turn === me && !!this.onPlay, who = seats[v.turn]?.name ?? '—', size = this.g.narrow ? 20 : 24;
    const face = seat => h('span', { title: seats[seat]?.name }, volto(seats[seat], size));
    const last = v.caller >= 0 ? `${v.caller === me ? 'Hai chiamato' : `${seats[v.caller]?.name ?? '—'} chiama`} ${VALORI[v.rank].toLowerCase()}` : 'Nessuno ha ancora chiamato';
    if (v.phase === 'seme') {
      if (!mine) return this.asta.replaceChildren(h('b', {}, `${last}…`), h('small', {}, 'e adesso sceglie il seme'));
      this.asta.replaceChildren(h('b', {}, `Il tuo ${VALORI[v.rank].toLowerCase()}: di che seme?`),
        h('div.semi', {}, SUITS.map((name, su) => {
          const c = su * 10 + v.rank - 1;
          return h('button', { type: 'button', 'aria-label': cardName(c), onclick: () => this.go({ seme: su }) }, h('img', { src: cardUrl(c), alt: '' }), h('span', {}, name), v.hand.includes(c) ? h('small', {}, 'è tua') : null);
        })),
        h('small', {}, `Chi ha la carta è il tuo socio.${v.hand.some(c => rank(c) === v.rank) ? ' Se scegli una carta tua giochi da solo.' : ''}`));
      return;
    }
    const free = new Set(v.legal.map(m => m.chiama)), pass = v.legal.some(m => m.passo);
    this.asta.replaceChildren(h('b', {}, last),
      h('div.scala', {}, SCALA.map(r => {
        const by = v.bids.find(b => b.rank === r), gone = SCALA.indexOf(r) <= SCALA.indexOf(v.rank);
        return h('button', { type: 'button', class: by ? (r === v.rank ? 'top' : 'said') : gone ? 'gone' : null, disabled: !mine || !free.has(r), 'aria-label': `${VALORI[r]}${by ? `, chiamato da ${seats[by.seat]?.name ?? '—'}` : ''}`, onclick: () => this.go({ chiama: r }) }, VALORI[r], by ? face(by.seat) : null);
      }), mine && pass ? h('button.passo', { type: 'button', onclick: () => this.go({ passo: true }) }, 'Passo') : h('small.passo', {}, mine ? 'Tutti passano: devi chiamare' : `Tocca a ${who}`)));
  }

  // Suoni e annunci ricavati dal confronto con lo stato precedente.
  effects(a, b) {
    const x = a?.hand, y = b.hand;
    if (!y || a?.id !== b.id) return;
    const fresh = !x || a.handNo !== b.handNo;
    if (!fresh && y.phase === 'collect' && x.phase !== 'collect') {
      if (y.pending?.scopa) { sound('scopa'); this.shout('Scopa!'); } else sound('card');
      if (y.pending?.take.includes(6) || y.pending?.card === 6) this.bubble(y.pending.seat, 'Settebello!');
    } else if (!fresh && x.phase === 'collect' && y.phase !== 'collect') sound('take');
    else if (!fresh && JSON.stringify(x.counts) !== JSON.stringify(y.counts)) sound('card');
    if (fresh && y.accuse?.length) {
      for (const c of y.accuse) this.bubble(c.seat, c.type === 'napoletana' ? `Napoletana a ${SUITS[c.suit]}!` : `Buongioco: ${c.points} ${['', 'assi', 'due', 'tre'][c.rank]}!`, 'loud', 6000);
    }
    if (!fresh && y.bids?.length > x.bids?.length) {
      const { seat, rank: r } = y.bids.at(-1);
      if (seat !== b.me) this.bubble(seat, r ? `${VALORI[r]}!` : 'Passo', '', 2200);
      sound('card');
    }
    if (!fresh && y.called >= 0 && x.called < 0) { if (y.caller !== b.me) this.bubble(y.caller, `${cardName(y.called)}!`, 'loud', 4500); sound('take'); }
    if (!fresh && y.mate >= 0 && x.mate < 0) { this.shout(y.mate === y.caller ? 'Da solo!' : 'Socio!'); sound('scopa'); }
    if (b.me >= 0 && y.turn === b.me && (fresh || x.turn !== b.me)) sound('turn');
  }
  shout(text) {
    const el = h('div.shout', {}, text);
    this.root.append(el);
    setTimeout(() => el.remove(), 1500);
  }
}
