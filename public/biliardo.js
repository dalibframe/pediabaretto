// Il tavolo da biliardo: stessa interfaccia del panno (Felt) e della scacchiera (Board). Il server fa i conti e manda, per ogni
// bilia, i punti in cui il moto cambia; qui si disegna quello che c'è in mezzo. Il legno è un SVG, bilie e stecca un canvas.
import { h, volto, toast } from './ui.js';
import { W, H, R, CUCINA, BUCHE, FONDO, MARGINE, colore, biliaUrl, tavoloUrl, nomeBilia } from './bilie.js';
import { play as sound } from './sound.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const ANTICIPO = 700; // la stecca prima del tiro: come in src/biliardo.js
const NOMI = { piene: 'Piene', mezze: 'Mezze' }, DI = { piene: [1, 2, 3, 4, 5, 6, 7], mezze: [9, 10, 11, 12, 13, 14, 15] };
const IN_PIEDI = ['in basso a sinistra', 'di mezzo a sinistra', 'in alto a sinistra', 'in basso a destra', 'di mezzo a destra', 'in alto a destra'];
const DI_TRAVERSO = ['in alto a sinistra', 'di mezzo in alto', 'in alto a destra', 'in basso a sinistra', 'di mezzo in basso', 'in basso a destra'];
const FRECCE = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
const FUORI = 70; // quanto il canvas esce dal legno, in pixel: la stecca sporge
const stringi = (x, a, b) => Math.max(a, Math.min(b, x));

export class Biliardo {
  constructor({ onPlay = null, onPlate = null } = {}) {
    // vis: dove si vedono le bilie adesso; anim: il tiro in corso; mira: in radianti, sul tavolo; tiro: quanto è indietro la stecca.
    Object.assign(this, { onPlay, onPlate, t: null, v: null, vis: [], pose: [], anim: null, mira: 0, forza: 45, effetto: [0, 0], tiro: 0, buca: null, attesa: false, vert: false, bubbles: new Map(), dito: null });
    this.tela = h('canvas');
    this.legno = h('div.sponde');
    this.buche = BUCHE.map((_, i) => h('button.buca', { type: 'button', hidden: true, onclick: () => { this.buca = i; this.vesti(); } }));
    this.campo = h('div.tavolo', { tabIndex: 0, role: 'group', 'aria-label': 'Tavolo da biliardo', onkeydown: e => this.tasto(e), onpointerdown: e => this.giu(e), onpointermove: e => this.muovi(e), onpointerup: e => this.su(e), onpointercancel: () => { this.dito = null; } },
      h('div.tappeto'), this.legno, this.tela, this.buche);
    this.quanto = h('b.quanto');
    this.leva = h('div.leva', { tabIndex: 0, role: 'slider', 'aria-label': 'Forza: tira indietro la stecca e lasciala', 'aria-valuemin': 1, 'aria-valuemax': 100, onkeydown: e => this.tasto(e), onpointerdown: e => this.prendi(e), onpointermove: e => this.tira(e), onpointerup: () => this.lascia(true), onpointercancel: () => this.lascia(false) }, h('i.manico'), this.quanto);
    this.punto = h('i');
    this.giro = h('button.giro', { type: 'button', title: 'Effetto: sposta il punto', onpointerdown: e => { this.giro.setPointerCapture(e.pointerId); this.dai(e); }, onpointermove: e => { if (this.giro.hasPointerCapture(e.pointerId)) this.dai(e); }, ondblclick: () => this.metti([0, 0]), onkeydown: e => this.tastoGiro(e) }, this.punto);
    this.comandi = h('div.comandi', {}, this.leva, h('div.lato', {}, this.giro, h('small', {}, 'Effetto')));
    this.voce = h('p.voce', { 'aria-live': 'polite' });
    this.targhe = [h('div.targa.sopra'), h('div.targa.sotto')];
    this.root = h('div.felt.biliardo', {}, this.targhe[0], this.campo, this.comandi, this.targhe[1], this.voce);
    this.watch = new ResizeObserver(() => requestAnimationFrame(() => this.misura()));
    this.watch.observe(this.root);
    this.orologio = setInterval(() => this.batti(), 250);
    this.metti([0, 0]);
    this.vesti();
  }
  destroy() { this.watch.disconnect(); clearInterval(this.orologio); this.ferma(); for (const b of this.bubbles.values()) clearTimeout(b.timer); }
  clear() {
    this.ferma();
    Object.assign(this, { t: null, v: null, vis: [], attesa: false, visto: null });
    this.targhe.forEach(x => { x.replaceChildren(); x.classList.remove('turno', 'via'); });
    this.vesti();
    this.disegna();
  }

  // Il tavolo sta di traverso se lo schermo è largo, in piedi (con la cucina in basso) se è alto.
  misura() {
    const w = this.root.clientWidth, a = this.root.clientHeight;
    if (!w || !a) return;
    const L = W + 2 * MARGINE, A = H + 2 * MARGINE, orlo = Math.min(w, a) < 640 ? 20 : 48;
    const largo = Math.min((w - orlo - 224) / L, (a - orlo) / A), alto = Math.min((w - orlo - 66) / A, (a - orlo - 124) / L);
    this.vert = alto > largo;
    const k = Math.max(0.008, this.vert ? alto : largo), px = Math.round(L * k), py = Math.round(A * k), dpr = Math.min(3, devicePixelRatio || 1), segno = `${px} ${py} ${this.vert} ${dpr} ${a}`;
    this.root.classList.toggle('basso', !this.vert && a < 460);
    if (segno === this.segno) return;
    Object.assign(this, { segno, dpr, k: px / L, lw: this.vert ? py : px, lh: this.vert ? px : py });
    this.root.classList.toggle('largo', !this.vert);
    this.root.style.setProperty('--tw', `${this.lw}px`);
    this.root.style.setProperty('--th', `${this.lh}px`);
    this.root.style.setProperty('--orlo', `${Math.max(0, Math.floor((a - this.lh) / 2))}px`);
    this.root.style.setProperty('--legno', `${MARGINE * this.k}px`);
    this.legno.style.backgroundImage = `url("${tavoloUrl(this.vert)}")`;
    this.tela.width = (this.lw + 2 * FUORI) * dpr;
    this.tela.height = (this.lh + 2 * FUORI) * dpr;
    this.buche.forEach((el, i) => { const [x, y] = this.P(...FONDO[i]); el.style.left = `${x}px`; el.style.top = `${y}px`; el.setAttribute('aria-label', `Buca ${(this.vert ? IN_PIEDI : DI_TRAVERSO)[i]}`); });
    this.disegna();
  }
  P(x, y) { return this.vert ? [(y + MARGINE) * this.k, (W - x + MARGINE) * this.k] : [(x + MARGINE) * this.k, (y + MARGINE) * this.k]; } // dal tavolo allo schermo
  Q(x, y) { return this.vert ? [W + MARGINE - y / this.k, x / this.k - MARGINE] : [x / this.k - MARGINE, y / this.k - MARGINE]; } // e ritorno
  dove(e) { const r = this.campo.getBoundingClientRect(); return this.Q(e.clientX - r.left, e.clientY - r.top); }

  // ---------- stato ----------
  get mioTurno() { return !!this.onPlay && !this.anim && !this.attesa && this.v?.phase === 'play' && this.t.me >= 0 && this.v.turn === this.t.me; }
  // Le bilie da colpire per chi è di turno.
  get buone() {
    const { v } = this, g = v.gruppi[v.turn], c = i => v.bilie[i];
    if (!g) return [...DI.piene, ...DI.mezze].filter(c);
    const mie = DI[g].filter(c);
    return mie.length ? mie : [8].filter(c);
  }

  render(t) {
    const prima = this.v, v = t.hand, stesso = prima && this.t.id === t.id && this.t.handNo === t.handNo && v.moveNo >= prima.moveNo, passo = stesso ? v.moveNo - prima.moveNo : -1;
    Object.assign(this, { t, v, scade: t.turnLeft == null ? null : performance.now() + t.turnLeft });
    if (passo === 1 && v.last?.vie && !this.fermo && !calm.matches) this.avvia(v.last);
    else if (passo !== 0 || !this.anim) this.posa();
    this.misura();
    this.tutto();
  }
  tutto() { this.vesti(); this.drawPlates(); this.disegna(); }
  // Le bilie ferme, come dice lo stato.
  posa() {
    const { v } = this;
    this.ferma();
    const nuovo = `${this.t.id} ${this.t.handNo} ${v.moveNo} ${v.phase} ${v.turn}`;
    if (nuovo === this.visto) return; // niente di nuovo: mira e bianca in mano restano dove le ho messe
    this.visto = nuovo;
    this.disponi(v.bilie);
    Object.assign(this, { attesa: false, mia: null, buca: null, tiro: 0, presa: null, dito: null });
    if (v.phase === 'play') this.punta();
  }
  disponi(bilie) {
    this.vis = bilie.map(b => b && b.slice());
    this.vis.forEach((_, i) => { this.pose[i] ??= posa(i); });
  }
  ferma() { this.anim = null; cancelAnimationFrame(this.quadro); }
  // All'inizio del turno la stecca guarda già la bilia giusta più vicina.
  punta() {
    const [x, y] = this.vis[0], d = i => Math.hypot(this.vis[i][0] - x, this.vis[i][1] - y), [i] = this.buone.sort((a, b) => d(a) - d(b));
    this.mira = this.v.spacca || !i ? 0 : Math.atan2(this.vis[i][1] - y, this.vis[i][0] - x);
    this.metti([0, 0]);
  }

  // ---------- il tiro ----------
  avvia(last) {
    const mio = this.mia === last.mira.join(); // la mia stecca l'ho già mossa io
    this.ferma();
    this.disponi(last.da);
    this.anim = { last, mio, inizio: performance.now() + (mio ? 60 : ANTICIPO), suoni: 0, vie: Object.entries(last.vie).map(([i, via]) => ({ i: +i, via, k: 0 })), giu: new Map(last.buche.map(([i, p, ms]) => [i, { p, ms }])) };
    if (!mio) this.mira = Math.atan2(last.mira[1], last.mira[0]);
    Object.assign(this, { attesa: false, mia: null, tiro: 0, presa: null, dito: null });
    const passo = () => { if (!this.anim) return; this.avanza(performance.now() - this.anim.inizio); if (this.anim) this.quadro = requestAnimationFrame(passo); };
    this.quadro = requestAnimationFrame(passo);
  }
  avanza(ms) {
    const { last, vie, giu, mio } = this.anim;
    if (ms < 0) { // la stecca va indietro e poi colpisce
      const q = 1 + ms / ANTICIPO, corsa = 0.25 + last.forza / 130;
      this.tiro = mio ? 0 : corsa * (q < 0.75 ? Math.sin(q / 0.75 * 1.5708) : 1 - (q - 0.75) * 4);
      return this.disegna();
    }
    if (!this.anim.via) { this.anim.via = true; this.tiro = 0; sound('stecca', last.forza / 100); }
    while (last.suoni[this.anim.suoni]?.[0] <= ms) { const [, tipo, forte] = last.suoni[this.anim.suoni++]; sound(['bilia', 'sponda', 'buca'][tipo], forte / 9); }
    let cadute = false;
    for (const o of vie) {
      const { i, via } = o, buca = giu.get(i);
      if (o.finita) continue;
      if (buca && ms >= buca.ms) { // cade: scivola verso il fondo e sparisce
        const q = (ms - buca.ms) / 170, [x, y] = via.slice(-4), [bx, by] = BUCHE[buca.p];
        if (q >= 1) { this.vis[i] = null; o.finita = cadute = true; continue; }
        this.sposta(i, x + (bx + Math.sign(bx - W / 2) * 330 - x) * q, y + (by + Math.sign(by - H / 2) * 330 - y) * q);
        this.vis[i][2] = 1 - q * 0.55;
        continue;
      }
      while (o.k + 5 < via.length && via[o.k + 5] <= ms) o.k += 5;
      const [t0, x0, y0, vx, vy, t1, x1, y1] = via.slice(o.k, o.k + 8);
      if (t1 === undefined) { this.sposta(i, x0, y0); o.finita = !buca; continue; }
      // Accelerazione costante: si parte da (x0, y0) con velocità (vx, vy), e in t1 si deve essere in (x1, y1).
      const T = t1 - t0, s = ms - t0, q = (s / T) ** 2, ux = vx / 100, uy = vy / 100; // da mm/s a decimi di mm al millisecondo
      this.sposta(i, x0 + ux * s + (x1 - x0 - ux * T) * q, y0 + uy * s + (y1 - y0 - uy * T) * q);
    }
    if (cadute) this.drawPlates();
    if (ms < last.ms + 180) return this.disegna();
    this.posa();
    this.tutto();
    const f = this.poi;
    this.poi = null;
    f?.();
  }
  sposta(i, x, y) {
    const b = this.vis[i], [ax, ay] = this.P(b[0], b[1]), [bx, by] = this.P(x, y);
    b[0] = x; b[1] = y;
    rotola(this.pose[i], (bx - ax) / (R * this.k), (by - ay) / (R * this.k));
  }

  async gioca() {
    if (!this.mioTurno) return;
    this.tiro = 0;
    if (this.v.dichiara && this.buca == null) { this.vesti(); this.disegna(); return toast('Prima tocca la buca in cui mandi la 8'); }
    const m = { mira: [Math.round(Math.cos(this.mira) * 1e6), Math.round(Math.sin(this.mira) * 1e6)], forza: Math.round(this.forza), effetto: this.effetto.slice() };
    if (this.v.mano) m.bianca = this.vis[0].slice(0, 2).map(Math.round);
    if (this.v.dichiara) m.buca = this.buca;
    const mia = this.mia = m.mira.join();
    this.attesa = true;
    this.tutto();
    // Se il server lo rifiuta non arriva un nuovo stato: si può riprovare.
    await this.onPlay(m);
    setTimeout(() => { if (this.attesa && this.mia === mia) { this.attesa = false; this.mia = null; this.tutto(); } }, 1500);
  }

  // ---------- mira ----------
  giu(e) {
    if (e.button || !e.isPrimary || !this.mioTurno || e.target.closest('.buca')) return;
    const [x, y] = this.dove(e), [bx, by] = this.vis[0];
    this.campo.setPointerCapture(e.pointerId);
    this.dito = this.v.mano && Math.hypot(bx - x, by - y) < Math.max(R * 1.6, 24 / this.k) ? { bianca: true, dx: bx - x, dy: by - y } : { a: Math.atan2(y - by, x - bx), x: e.clientX, y: e.clientY };
  }
  muovi(e) {
    const d = this.dito;
    if (!d || !this.mioTurno) return;
    const [x, y] = this.dove(e), [bx, by] = this.vis[0];
    if (d.bianca) { const p = this.libero(x + d.dx, y + d.dy); if (p) { this.sposta(0, ...p); this.disegna(); } return; }
    if (!d.via && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
    d.via = true;
    // Trascinando, la stecca gira la metà del dito: così si mira fine.
    const a = Math.atan2(y - by, x - bx);
    this.mira += Math.atan2(Math.sin(a - d.a), Math.cos(a - d.a)) * 0.5;
    d.a = a;
    this.disegna();
  }
  su(e) {
    const d = this.dito;
    this.dito = null;
    if (!d || d.bianca || d.via || !this.mioTurno) return;
    const [x, y] = this.dove(e), [bx, by] = this.vis[0]; // un tocco: si mira lì
    if (Math.hypot(x - bx, y - by) > R) { this.mira = Math.atan2(y - by, x - bx); this.disegna(); }
  }
  // Dove si può posare la bianca: nel tavolo (o in cucina), senza toccare le altre.
  libero(x, y) {
    x = Math.round(stringi(x, R + 1, this.v.mano === 'cucina' ? CUCINA : W - R - 1)); y = Math.round(stringi(y, R + 1, H - R - 1));
    return this.vis.every((b, i) => !i || !b || Math.hypot(b[0] - x, b[1] - y) >= 2 * R + 3) ? [x, y] : null;
  }
  tasto(e) {
    const d = FRECCE[e.key];
    if (e.target.closest('.buca') || (!d && e.key !== 'Enter') || !this.mioTurno) return;
    e.preventDefault();
    if (!d) return this.gioca();
    this.mira += d[0] * (e.shiftKey ? 0.0015 : 0.0175);
    this.forza = stringi(this.forza + d[1] * (e.shiftKey ? 1 : 5), 1, 100);
    this.vesti(); this.disegna();
  }

  // ---------- stecca ed effetto ----------
  prendi(e) {
    if (e.button || !this.mioTurno) return;
    this.leva.setPointerCapture(e.pointerId);
    this.presa = { y: e.clientY, h: this.leva.clientHeight * 0.74, q: 0 };
  }
  tira(e) {
    if (!this.presa) return;
    this.tiro = this.presa.q = stringi((e.clientY - this.presa.y) / this.presa.h, 0, 1);
    if (this.tiro > 0.03) this.forza = Math.max(1, Math.round(this.tiro * 100));
    this.vesti(); this.disegna();
  }
  lascia(vale) {
    const p = this.presa;
    this.presa = null;
    if (!p) return;
    if (vale && p.q > 0.03) return this.gioca(); // riportata in cima, non si tira
    this.tiro = 0;
    this.vesti(); this.disegna();
  }
  dai(e) {
    const r = this.giro.getBoundingClientRect();
    this.metti([((e.clientX - r.left) / r.width - 0.5) * 26, (0.5 - (e.clientY - r.top) / r.height) * 26]);
  }
  metti([x, y]) {
    const l = Math.hypot(x, y), k = l > 9 ? 9 / l : 1, a = Math.round(x * k), b = Math.round(y * k);
    this.effetto = [a, b];
    const dice = [b > 0 ? 'sopra' : b < 0 ? 'sotto' : '', a > 0 ? 'a destra' : a < 0 ? 'a sinistra' : ''].filter(Boolean).join(' ');
    this.punto.style.left = `${50 + a * 3.8}%`;
    this.punto.style.top = `${50 - b * 3.8}%`;
    this.giro.setAttribute('aria-label', `Effetto: si colpisce ${dice || 'al centro'}. Si cambia con le frecce`);
    this.giro.classList.toggle('dato', !!(a || b));
  }
  tastoGiro(e) {
    const d = FRECCE[e.key];
    if (!d) return;
    e.preventDefault();
    this.metti([this.effetto[0] + d[0], this.effetto[1] + d[1]]);
  }

  vesti() {
    const mia = this.mioTurno, scegli = mia && this.v.dichiara;
    this.campo.classList.toggle('mia', mia);
    this.comandi.classList.toggle('spenti', !mia);
    this.leva.setAttribute('aria-valuenow', this.forza);
    this.leva.setAttribute('aria-disabled', String(!mia));
    this.leva.style.setProperty('--q', this.presa ? this.tiro : 0);
    this.quanto.textContent = mia ? (this.tiro > 0.03 ? this.forza : 'Tira') : '';
    this.buche.forEach((el, i) => { el.hidden = !scegli; el.classList.toggle('scelta', this.buca === i); el.setAttribute('aria-pressed', String(this.buca === i)); });
  }

  // ---------- disegno ----------
  disegna() {
    const c = this.tela.getContext('2d'), { k, vis, dpr } = this;
    if (!k) return;
    c.setTransform(dpr, 0, 0, dpr, FUORI * dpr, FUORI * dpr);
    c.clearRect(-FUORI, -FUORI, this.lw + 2 * FUORI, this.lh + 2 * FUORI);
    if (!this.v) return;
    const r = R * k, mia = this.mioTurno && !!vis[0];
    if (mia && this.v.mano === 'cucina') { // la striscia in cui si posa la bianca quando si spacca
      const [a, b] = this.P(0, 0), [x, y] = this.P(CUCINA, H);
      c.fillStyle = 'rgb(255 240 200 / .1)';
      c.fillRect(Math.min(a, x), Math.min(b, y), Math.abs(x - a), Math.abs(y - b));
    }
    c.fillStyle = 'rgb(0 0 0 / .3)';
    for (const b of vis) if (b) { const [x, y] = this.P(b[0], b[1]); c.beginPath(); c.arc(x + r * 0.28, y + r * 0.36, r * 1.03, 0, 7); c.fill(); }
    if (mia) this.guida(c, r);
    vis.forEach((b, i) => {
      if (!b) return;
      const [x, y] = this.P(b[0], b[1]), q = b[2] ?? 1, foto = this.foto(i), l = foto.width / dpr * q;
      c.globalAlpha = q;
      c.drawImage(foto, x - l / 2, y - l / 2, l, l);
      c.globalAlpha = 1;
    });
    if (mia && this.v.mano) { c.strokeStyle = '#e2a52f'; c.lineWidth = 2; c.setLineDash([4, 3]); c.beginPath(); c.arc(...this.P(vis[0][0], vis[0][1]), r + 5, 0, 7); c.stroke(); c.setLineDash([]); }
    if (mia || (this.anim && !this.anim.via && !this.anim.mio)) this.stecca(c, r);
  }
  // La linea di mira: fino al primo contatto, e poi un accenno di dove vanno le due bilie.
  guida(c, r) {
    const [x, y] = this.vis[0], dx = Math.cos(this.mira), dy = Math.sin(this.mira);
    let l = Math.min(dx > 0 ? (W - R - x) / dx : dx < 0 ? (R - x) / dx : Infinity, dy > 0 ? (H - R - y) / dy : dy < 0 ? (R - y) / dy : Infinity), chi = 0;
    this.vis.forEach((b, i) => {
      if (!i || !b) return;
      const ox = b[0] - x, oy = b[1] - y, s = ox * dx + oy * dy, d2 = ox * ox + oy * oy - s * s;
      if (s <= 0 || d2 >= 4 * R * R) return;
      const q = s - Math.sqrt(4 * R * R - d2);
      if (q < l) { l = q; chi = i; }
    });
    const gx = x + dx * l, gy = y + dy * l, [px, py] = this.P(gx, gy);
    const linea = (a, b, stile, w) => { c.strokeStyle = stile; c.lineWidth = w; c.beginPath(); c.moveTo(...this.P(...a)); c.lineTo(...this.P(...b)); c.stroke(); };
    const giusta = !chi || this.v.spacca || this.buone.includes(chi), tinta = giusta ? 'rgb(255 250 235 / .85)' : 'rgb(255 120 95 / .95)';
    c.lineCap = 'round';
    linea([x, y], [gx, gy], 'rgb(0 0 0 / .25)', 3.4);
    linea([x, y], [gx, gy], tinta, 1.6);
    c.beginPath(); c.arc(px, py, r, 0, 7); c.stroke();
    if (!chi) return;
    const b = this.vis[chi], nx = (b[0] - gx) / (2 * R), ny = (b[1] - gy) / (2 * R), cos = nx * dx + ny * dy, tx = dx - nx * cos, ty = dy - ny * cos, via = R * (1 + 6 * cos);
    linea([b[0] + nx * R, b[1] + ny * R], [b[0] + nx * via, b[1] + ny * via], tinta, 2.2);
    linea([gx + tx * R, gy + ty * R], [gx + tx * R * 4, gy + ty * R * 4], 'rgb(255 250 235 / .45)', 1.6);
    if (giusta) return;
    const q = r * 0.5; // non solo il colore: su una bilia sbagliata c'è anche una croce
    c.strokeStyle = tinta; c.lineWidth = 2;
    c.beginPath(); c.moveTo(px - q, py - q); c.lineTo(px + q, py + q); c.moveTo(px + q, py - q); c.lineTo(px - q, py + q); c.stroke();
  }
  stecca(c, r) {
    const da = r * (1.5 + this.tiro * 11), l = r * 46, w = q => r * (0.2 + 0.24 * q);
    const pezzo = (q0, q1, stile) => { c.fillStyle = stile; c.beginPath(); c.moveTo(da + l * q0, -w(q0)); c.lineTo(da + l * q1, -w(q1)); c.lineTo(da + l * q1, w(q1)); c.lineTo(da + l * q0, w(q0)); c.fill(); };
    c.save();
    c.translate(...this.P(this.vis[0][0], this.vis[0][1]));
    c.rotate(this.mira + (this.vert ? Math.PI / 2 : Math.PI));
    c.shadowColor = 'rgb(0 0 0 / .45)'; c.shadowBlur = r * 0.7; c.shadowOffsetX = c.shadowOffsetY = r * 0.5 * this.dpr;
    pezzo(0, 1, '#d9ac78');
    c.shadowColor = 'transparent';
    pezzo(0, 0.008, '#27568b'); pezzo(0.008, 0.028, '#fbf3df');
    pezzo(0.62, 1, '#4a2414'); pezzo(0.62, 0.635, '#e2a52f'); pezzo(0.9, 0.915, '#e2a52f');
    c.restore();
  }
  // Una bilia vista dall'alto con la sua rotazione, punto per punto. Si rifà solo se ha girato.
  foto(i) {
    const p = this.pose[i], r = R * this.k * this.dpr, n = Math.ceil(r * 2) + 3;
    if (p.foto?.width === n && !p.mossa) return p.foto;
    if (p.foto?.width !== n) { p.foto = Object.assign(document.createElement('canvas'), { width: n, height: n }); p.img = p.foto.getContext('2d').createImageData(n, n); }
    const d = p.img.data, [ax, ay, az, bx, by, bz, cx, cy, cz] = p.m, tinta = rgb(colore(i)), cifre = i ? numero(i) : null;
    for (let y = 0, o = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) {
      const nx = (x + 0.5 - n / 2) / r, ny = (y + 0.5 - n / 2) / r, q = nx * nx + ny * ny, bordo = (1 - Math.sqrt(q)) * r + 0.5;
      if (bordo <= 0) { d[o + 3] = 0; continue; }
      const nz = Math.sqrt(Math.max(0, 1 - q)), lx = nx * ax + ny * ay + nz * az, ly = nx * bx + ny * by + nz * bz, lz = nx * cx + ny * cy + nz * cz;
      let t = AVORIO;
      if (!i) { if (Math.abs(lx) > 0.975 || Math.abs(ly) > 0.975 || Math.abs(lz) > 0.975) t = ROSSO; } // i puntini fanno vedere che gira
      else if (Math.abs(lz) > 0.87) { if (cifre[((ly * 2 + 1) * 32 | 0) * 64 + ((lx * Math.sign(lz) * 2 + 1) * 32 | 0)]) t = NERO; }
      else if (i < 9 || Math.abs(ly) < 0.56) t = tinta;
      const luce = 0.5 + 0.56 * Math.max(0, -0.42 * nx - 0.5 * ny + 0.76 * nz), lampo = Math.max(0, -0.3 * nx - 0.36 * ny + 0.883 * nz) ** 60 * 190;
      for (let k = 0; k < 3; k++) d[o + k] = t[k] * luce + lampo;
      d[o + 3] = Math.min(1, bordo) * 255;
    }
    p.foto.getContext('2d').putImageData(p.img, 0, 0);
    p.mossa = false;
    return p.foto;
  }

  // ---------- targhe ----------
  get posti() { const giu = this.t.me >= 0 ? this.t.me : 0; return [1 - giu, giu]; }
  bubble(seat, text, cls = '', ms = 3500) {
    clearTimeout(this.bubbles.get(seat)?.timer);
    this.bubbles.set(seat, { text, cls, timer: setTimeout(() => { this.bubbles.delete(seat); this.drawPlates(); }, ms) });
    this.drawPlates();
  }
  stato(s, seat) {
    const { v, t } = this;
    if (s.left) return 'gioca un bot';
    if (!s.online) return 'scollegato';
    if (v.phase !== 'play' || v.turn !== seat || this.attesa || this.anim) return s.bot ? 'bot' : null;
    if (seat === t.me) return v.mano ? 'bianca in mano' : 'tocca a te';
    return 'prende la mira';
  }
  volto(seat) { return this.targhe[this.posti.indexOf(seat)]?.querySelector('.face'); }
  drawPlates() {
    const { t, v } = this;
    if (!v) return;
    this.posti.forEach((seat, k) => {
      const s = t.seats[seat], el = this.targhe[k], b = this.bubbles.get(seat), g = v.gruppi[seat];
      if (!s) return el.replaceChildren();
      const card = this.onPlate && !s.left && seat !== t.me, resta = g ? DI[g].filter(i => this.vis[i]) : [];
      el.classList.toggle('turno', v.phase === 'play' && v.turn === seat && !this.anim && !this.attesa);
      el.classList.toggle('via', !s.online && !s.left);
      el.replaceChildren(...[
        h(card ? 'button.face' : 'span.face', { type: card ? 'button' : null, title: card ? s.name : null, 'aria-label': card ? `${s.name}: scheda e lanci` : null, onclick: card ? () => this.onPlate(seat) : null }, volto(s, 42)),
        h('div.chi', {}, h('b', {}, s.name), h('small', {}, [this.stato(s, seat), g ? NOMI[g] : v.spacca ? (v.turn === seat ? 'spacca' : null) : 'tavolo aperto'].filter(Boolean).join(' · '))),
        h('div.tempo', { role: 'timer', hidden: true }),
        h('div.resta', g ? { role: 'img', 'aria-label': resta.length ? `Da imbucare: ${resta.join(', ')}` : 'Manca solo la 8' } : {}, g ? (resta.length ? DI[g] : [8]).map(i => h('img', { src: biliaUrl(i), alt: '', class: this.vis[i] ? null : 'giu' })) : null),
        b ? h('div.bubble', { class: b.cls }, b.text) : null].filter(Boolean));
    });
    this.batti();
  }
  // I secondi rimasti per tirare, se il tavolo li conta.
  batti() {
    const { v, scade } = this;
    if (!v) return;
    this.posti.forEach((seat, k) => {
      const el = this.targhe[k].querySelector('.tempo'), corre = scade != null && v.phase === 'play' && v.turn === seat && !this.anim, s = corre ? Math.max(0, Math.ceil((scade - performance.now()) / 1000)) : 0;
      if (!el) return;
      el.hidden = !corre;
      el.textContent = s;
      el.classList.toggle('poco', s <= 10);
    });
  }

  // Annunci: se il tiro si sta ancora vedendo, si aspetta che finisca.
  effects(a, b) {
    const x = a?.hand, y = b.hand;
    if (!y || a?.id !== b.id) return;
    const f = () => {
      const nuova = !x || a.handNo !== b.handNo || y.moveNo < x.moveNo, { last } = y;
      if (!nuova && x.phase === 'collect' && y.phase !== 'collect' && last) {
        if (last.fallo) { this.bubble(last.seat, last.fallo, 'loud', 3200); if (last.seat === b.me) sound('fallo'); }
        else if (last.nuovo) this.bubble(last.seat, last.nuovo === 'piene' ? 'Ho le piene!' : 'Ho le mezze!', 'loud', 2600);
        this.voce.textContent = this.racconta(b, last);
      }
      if (b.me >= 0 && y.phase === 'play' && y.turn === b.me && (nuova || x.turn !== b.me || x.phase === 'collect')) sound('turn');
    };
    if (this.anim) this.poi = f; else f();
  }
  racconta(t, last) {
    const giu = last.buche.map(([i]) => nomeBilia(i)), nome = seat => t.seats[seat]?.name ?? 'Chi si è alzato';
    return `${nome(last.seat)}: ${giu.length ? `in buca ${giu.join(', ')}` : 'nessuna bilia in buca'}${last.fallo ? `. Fallo: ${last.fallo}` : ''}.${t.hand.phase === 'play' ? ` Tocca a ${t.hand.turn === t.me ? 'te' : nome(t.hand.turn)}.` : ''}`;
  }
  // Un consiglio: la stecca si mette da sola, a tirare ci pensi tu.
  hint(m) {
    if (!this.mioTurno) return;
    const p = m.bianca && this.libero(...m.bianca);
    if (p) this.sposta(0, ...p);
    this.mira = Math.atan2(m.mira[1], m.mira[0]);
    this.metti(m.effetto ?? [0, 0]);
    if (m.buca != null) this.buca = m.buca;
    this.vesti(); this.disegna();
    toast(`Io tirerei così, con forza ${m.forza}`);
  }
  // Per la moviola: quanto dura quello che si sta vedendo.
  durata(v) { return v.last?.vie && !calm.matches ? ANTICIPO + v.last.ms + 250 : 550; }
}

// ---------- bilie che rotolano ----------
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), AVORIO = rgb('#fbf3df'), ROSSO = rgb('#c33b2b'), NERO = rgb('#2a1d14');

// `m` sono i tre assi della bilia (x, y e quello che passa per il numero) visti dallo schermo.
function posa(i) {
  const p = { m: [1, 0, 0, 0, 1, 0, 0, 0, 1], mossa: true };
  rotola(p, ((i * 7) % 5 - 2) * 0.16, ((i * 11) % 7 - 3) * 0.12);
  return p;
}
function rotola(p, dx, dy) {
  const a = Math.hypot(dx, dy);
  if (a < 1e-4) return;
  const ex = dx / a, ey = dy / a, c = Math.cos(a), s = Math.sin(a), { m } = p;
  for (let k = 0; k < 9; k += 3) {
    const q = m[k] * ex + m[k + 1] * ey, z = m[k + 2], nuovo = q * c + z * s;
    m[k] += (nuovo - q) * ex; m[k + 1] += (nuovo - q) * ey; m[k + 2] = z * c - q * s;
  }
  p.mossa = true;
}
// Le cifre come una mascherina di 64 per 64 punti.
const maschere = new Map();
function numero(i) {
  if (!maschere.has(i)) {
    const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }).getContext('2d', { willReadFrequently: true });
    c.font = `800 ${i > 9 ? 38 : 46}px "DM Sans", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(i, 32, 35);
    const d = c.getImageData(0, 0, 64, 64).data;
    maschere.set(i, Uint8Array.from({ length: 4096 }, (_, k) => +(d[k * 4 + 3] > 110)));
  }
  return maschere.get(i);
}
