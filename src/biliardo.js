// Biliardo all'americana, palla 8: fisica, regole e bot.
// Lo stato è JSON puro. Le posizioni sono interi in decimi di millimetro, con lo zero nell'angolo in alto a sinistra e la cucina
// (da dove si spacca) a sinistra. La bilia 0 è la bianca, 1-7 le piene, 8 la nera, 9-15 le mezze; null: in buca.
// Nella fisica si usano solo + - * / e sqrt, che danno lo stesso risultato ovunque: così la moviola può rifare i tiri.
export const W = 25400, H = 12700, R = 285.75, CUCINA = W / 4;
const U = 1e-4, LW = W * U, LH = H * U, r = R * U, DD = 4 * r * r;

// Le buche: quattro negli angoli e due a metà dei lati lunghi. `x, y` è il fondo, `mx, my` il punto a cui si mira.
const AN = 0.096, ME = 0.071; // mezza bocca: quanto manca di sponda accanto a un angolo e accanto a una buca di mezzo
export const BUCHE = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]].map(([c, l]) => {
  const v = l ? 1 : -1, o = c - 1;
  return c === 1 ? { x: LW / 2, y: l ? LH + 0.04 : -0.04, mx: LW / 2, my: l ? LH : 0, g: 0.054, mezzo: true }
    : { x: o < 0 ? -0.018 : LW + 0.018, y: v < 0 ? -0.018 : LH + 0.018, mx: o < 0 ? 0.018 : LW - 0.018, my: v < 0 ? 0.018 : LH - 0.018, g: 0.062, mezzo: false };
});
// Le sponde, a segmenti: sei tratti dritti e gli inviti delle buche.
const SPONDE = [];
for (const y of [0, LH]) {
  const f = y ? 1 : -1;
  SPONDE.push([AN, y, LW / 2 - ME, y], [LW / 2 + ME, y, LW - AN, y]);
  SPONDE.push([AN, y, AN - 0.06, y + f * 0.072], [LW - AN, y, LW - AN + 0.06, y + f * 0.072]);
  SPONDE.push([LW / 2 - ME, y, LW / 2 - ME + 0.018, y + f * 0.07], [LW / 2 + ME, y, LW / 2 + ME - 0.018, y + f * 0.07]);
}
for (const x of [0, LW]) {
  const f = x ? 1 : -1;
  SPONDE.push([x, AN, x, LH - AN], [x, AN, x + f * 0.072, AN - 0.06], [x, LH - AN, x + f * 0.072, LH - AN + 0.06]);
}

const STRISCIA = 1.96, ROTOLA = 0.18, PERNO = 0.6; // rallentamenti in m/s²: panno mentre striscia, mentre rotola, giro sul posto
const URTO = 0.97, SPONDA = 0.78, GRIP = 0.2, FINE = 30;
export const VMAX = 9;
const velocita = f => 0.25 + (VMAX - 0.25) * (0.35 * f / 100 + 0.65 * (f / 100) * (f / 100));

// Un tiro dall'inizio alla fine. Ogni bilia ha velocità (vx, vy), rotolamento (wx, wy: uguale alla velocità quando rotola
// senza strisciare) ed effetto laterale z. `vie`, se servono, sono i punti in cui il moto cambia: [ms, x, y, vx, vy] in fila;
// tra uno e l'altro l'accelerazione è costante, e il browser la ricava da sé.
export function simula(bilie, { mira: [mx, my], forza, effetto: [ex, ey] = [0, 0] }, tracce = false) {
  const n = bilie.length, x = new Float64Array(n), y = new Float64Array(n), vx = new Float64Array(n), vy = new Float64Array(n);
  const wx = new Float64Array(n), wy = new Float64Array(n), z = new Float64Array(n), giu = new Uint8Array(n), moto = new Uint8Array(n), toccate = new Uint8Array(n);
  const vie = {}, suoni = [], buche = [];
  let t = 0, primo = -1, sponda = false, sponde = 0;
  bilie.forEach((b, i) => { if (b) { x[i] = b[0] * U; y[i] = b[1] * U; } else giu[i] = 1; });
  const segna = i => {
    if (!tracce) return;
    const v = vie[i] ??= [0, bilie[i][0], bilie[i][1], 0, 0], ms = Math.round(t * 1000), p = [ms, Math.round(x[i] / U), Math.round(y[i] / U), Math.round(vx[i] * 1000), Math.round(vy[i] * 1000)];
    if (v[v.length - 5] === ms) v.splice(-5, 5, ...p); else v.push(...p);
  };
  const suona = (tipo, forte) => { if (tracce && suoni.length < 120 && (forte > 0.06 || tipo === 2)) suoni.push([Math.round(t * 1000), tipo, Math.min(9, Math.ceil(forte * 2))]); };

  const l = Math.sqrt(mx * mx + my * my), v0 = velocita(forza), dx = mx / l, dy = my / l;
  vx[0] = dx * v0; vy[0] = dy * v0;
  wx[0] = vx[0] * ey * 0.125; wy[0] = vy[0] * ey * 0.125; // a 8 decimi verso l'alto la bianca parte già rotolando
  z[0] = -v0 * ex * 0.125;
  moto[0] = 1;
  segna(0);

  while (t < FINE) {
    let top = 0, vivi = false;
    for (let i = 0; i < n; i++) if (moto[i]) { vivi = true; const q = vx[i] * vx[i] + vy[i] * vy[i]; if (q > top) top = q; }
    if (!vivi) break;
    const dt = top > 2.25 ? 0.006 / Math.sqrt(top) : 0.004; // mai più di 6 mm a passo
    t += dt;
    for (let i = 0; i < n; i++) {
      if (!moto[i]) continue;
      const ux = vx[i] - wx[i], uy = vy[i] - wy[i], u = Math.sqrt(ux * ux + uy * uy), ax = vx[i], ay = vy[i];
      let cambia = false;
      if (u > 1e-6) {
        const via = Math.min(dt, u / (3.5 * STRISCIA)), k = STRISCIA * via / u;
        vx[i] -= ux * k; vy[i] -= uy * k;
        if (via < dt) { wx[i] = vx[i]; wy[i] = vy[i]; cambia = true; } else { wx[i] += ux * k * 2.5; wy[i] += uy * k * 2.5; }
      } else {
        const v = Math.sqrt(ax * ax + ay * ay), k = v <= ROTOLA * dt ? 0 : 1 - ROTOLA * dt / v;
        vx[i] *= k; vy[i] *= k; wx[i] = vx[i]; wy[i] = vy[i];
        if (!k) { moto[i] = 0; z[i] = 0; cambia = true; }
      }
      z[i] = z[i] > PERNO * dt ? z[i] - PERNO * dt : z[i] < -PERNO * dt ? z[i] + PERNO * dt : 0;
      x[i] += (ax + vx[i]) / 2 * dt; y[i] += (ay + vy[i]) / 2 * dt;
      if (cambia) segna(i);
    }
    // Bilia contro bilia. In un mucchio l'urto passa dall'una all'altra, quindi si ripete finché serve.
    for (let giro = 0, ancora = true; ancora && giro < 24; giro++) {
      ancora = false;
      for (let i = 0; i < n; i++) {
        if (giu[i]) continue;
        for (let j = i + 1; j < n; j++) {
          if (giu[j] || !(moto[i] || moto[j])) continue;
          let ox = x[j] - x[i], oy = y[j] - y[i];
          if (ox > 0.06 || ox < -0.06 || ox * ox + oy * oy >= DD) continue;
          const rx = vx[j] - vx[i], ry = vy[j] - vy[i], a = rx * rx + ry * ry, b = ox * rx + oy * ry;
          if (b >= 0) continue;
          // Si torna all'istante del contatto: conta solo la direzione tra i centri in quel momento.
          const c = ox * ox + oy * oy - DD, tau = (b + Math.sqrt(b * b - a * c)) / a, back = tau < 0 ? 0 : tau > dt ? dt : tau;
          ox -= rx * back; oy -= ry * back;
          const d = Math.sqrt(ox * ox + oy * oy), nx = ox / d, ny = oy / d, f = -(rx * nx + ry * ny) * (1 + URTO) / 2;
          if (f <= 1e-5) continue;
          vx[i] -= f * nx; vy[i] -= f * ny; vx[j] += f * nx; vy[j] += f * ny;
          x[i] -= f * nx * back; y[i] -= f * ny * back; x[j] += f * nx * back; y[j] += f * ny * back;
          moto[i] = moto[j] = 1;
          if (i === 0 && primo < 0) primo = j;
          ancora = true;
          segna(i); segna(j); suona(0, f);
        }
      }
    }
    for (let i = 0; i < n; i++) {
      if (!moto[i] || (x[i] > r && x[i] < LW - r && y[i] > r && y[i] < LH - r)) continue;
      for (const [x1, y1, x2, y2] of SPONDE) {
        const ex1 = x2 - x1, ey1 = y2 - y1, k = Math.max(0, Math.min(1, ((x[i] - x1) * ex1 + (y[i] - y1) * ey1) / (ex1 * ex1 + ey1 * ey1)));
        const ox = x[i] - x1 - ex1 * k, oy = y[i] - y1 - ey1 * k, d2 = ox * ox + oy * oy;
        if (d2 >= r * r || d2 < 1e-12) continue;
        const d = Math.sqrt(d2), nx = ox / d, ny = oy / d, vn = vx[i] * nx + vy[i] * ny;
        if (vn >= 0) continue;
        // La sponda rimanda, e strisciando scambia velocità di lato ed effetto.
        const tx = -ny, ty = nx, vt = vx[i] * tx + vy[i] * ty, lim = -GRIP * (1 + SPONDA) * vn, s = -(vt - z[i]) * 2 / 7, g = s > lim ? lim : s < -lim ? -lim : s;
        const wn = wx[i] * nx + wy[i] * ny, wt = wx[i] * tx + wy[i] * ty;
        vx[i] = -SPONDA * vn * nx + (vt + g) * tx; vy[i] = -SPONDA * vn * ny + (vt + g) * ty;
        z[i] -= 2.5 * g;
        wx[i] = -0.4 * wn * nx + wt * tx; wy[i] = -0.4 * wn * ny + wt * ty;
        x[i] += nx * (r - d); y[i] += ny * (r - d);
        if (primo >= 0) sponda = true;
        if (i && !toccate[i]) { toccate[i] = 1; sponde++; }
        segna(i); suona(1, -vn);
      }
      for (let b = 0; b < 6; b++) {
        const p = BUCHE[b], ox = x[i] - p.x, oy = y[i] - p.y, fuori = x[i] < -0.05 || x[i] > LW + 0.05 || y[i] < -0.05 || y[i] > LH + 0.05;
        if (ox * ox + oy * oy > (fuori ? 0.04 : p.g * p.g)) continue;
        suona(2, Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]));
        segna(i);
        giu[i] = 1; moto[i] = 0; vx[i] = vy[i] = 0;
        buche.push([i, b, Math.round(t * 1000)]);
        break;
      }
    }
  }
  return { ms: Math.round(t * 1000), bilie: bilie.map((_, i) => (giu[i] ? null : [Math.round(x[i] / U), Math.round(y[i] / U)])), vie, suoni, buche, primo, sponda, sponde };
}

// ---------- regole ----------
const PIENE = 'piene', MEZZE = 'mezze';
export const gruppo = b => (b === 0 || b === 8 ? null : b < 8 ? PIENE : MEZZE);
const sue = (bilie, g) => bilie.some((b, i) => b && gruppo(i) === g);
const allaNera = s => !!s.gruppi[s.turn] && !sue(s.bilie, s.gruppi[s.turn]);

// Il triangolo: la nera in mezzo, una piena e una mezza agli angoli in fondo, il resto a caso. Poi piccoli scarti di posizione,
// perché due spaccate uguali non finiscano uguali.
export function mescola() {
  const caso = n => Math.floor(Math.random() * n), pila = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15];
  for (let i = 13; i > 0; i--) { const j = caso(i + 1); [pila[i], pila[j]] = [pila[j], pila[i]]; }
  pila.splice(4, 0, 8);
  if (gruppo(pila[10]) === gruppo(pila[14])) { const k = pila.findIndex((b, i) => i !== 4 && i < 10 && gruppo(b) !== gruppo(pila[10])); [pila[k], pila[14]] = [pila[14], pila[k]]; }
  return [...pila, ...Array.from({ length: 30 }, () => caso(3) - 1)];
}

export function create({ g = 'biliardo', opts = {}, dealer = 0, deck }) {
  const mazzo = deck ?? mescola(), bilie = Array(16).fill(null);
  bilie[0] = [CUCINA, H / 2];
  for (let riga = 0, k = 0; riga < 5; riga++) for (let c = 0; c <= riga; c++, k++) {
    bilie[mazzo[k]] = [W * 0.75 + riga * 498 + (mazzo[15 + k * 2] ?? 0), H / 2 + Math.round((c - riga / 2) * 575) + (mazzo[16 + k * 2] ?? 0)];
  }
  return {
    g, n: 2, opts, dealer, turn: (dealer + 1) % 2, phase: 'play', bilie, gruppi: [null, null], spacca: true,
    mano: 'cucina', // bilia bianca in mano: 'cucina', 'ovunque' o null
    moveNo: 0, last: null, dopo: null, pausa: 0, serie: [0, 0], fila: 0, messe: [0, 0], esito: null,
  };
}

export const legal = () => []; // i tiri possibili sono infiniti: decide clean()

const posto = (bilie, x, y, mano) => x >= R && x <= (mano === 'cucina' ? CUCINA : W - R) && y >= R && y <= H - R &&
  bilie.every((b, i) => !i || !b || (b[0] - x) ** 2 + (b[1] - y) ** 2 >= (2 * R + 2) ** 2);

const intero = (v, max) => Number.isInteger(v) && Math.abs(v) <= max;
const coppia = (v, max) => Array.isArray(v) && v.length === 2 && v.every(k => intero(k, max));

// Il tiro come arriva dal browser, ricontrollato.
export function clean(s, m) {
  if (!m || typeof m !== 'object' || s.phase !== 'play') return null;
  if (!coppia(m.mira, 1e6) || (!m.mira[0] && !m.mira[1]) || !intero(m.forza, 100) || m.forza < 1) return null;
  const effetto = m.effetto ?? [0, 0], out = { mira: [...m.mira], forza: m.forza };
  if (!coppia(effetto, 10) || effetto[0] ** 2 + effetto[1] ** 2 > 100) return null;
  if (effetto[0] || effetto[1]) out.effetto = [...effetto];
  if (m.bianca != null) {
    if (!s.mano || !coppia(m.bianca, W) || !posto(s.bilie, ...m.bianca, s.mano)) return null;
    out.bianca = [...m.bianca];
  }
  if (s.opts.dichiara && allaNera(s)) {
    if (!intero(m.buca, 5) || m.buca < 0) return null;
    out.buca = m.buca;
  }
  return out;
}

// Il punto libero più vicino a (x, y), spostandosi verso destra e poi verso sinistra.
function vicino(bilie, x, y) {
  for (let d = 0; d < W; d += 50) for (const k of [x + d, x - d]) if (posto(bilie, k, y, 'ovunque')) return [k, y];
  return [x, y];
}

// Che cosa vuol dire quello che è successo sul tavolo: fallo, chi continua, fine della partita.
function giudica(s, e, buca) {
  const chi = s.turn, suo = s.gruppi[chi], nera = allaNera(s), giu = e.buche.map(b => b[0]), otto = e.buche.find(b => b[0] === 8);
  const giusta = b => (nera ? b === 8 : suo ? gruppo(b) === suo : b !== 8);
  const fallo = giu.includes(0) ? 'Bianca in buca' : e.primo < 0 ? 'Non ha toccato niente'
    : s.spacca ? (giu.length || e.sponde >= 4 ? null : 'Spaccata troppo debole')
      : !giusta(e.primo) ? (e.primo === 8 ? 'Ha toccato prima la 8' : 'Ha toccato prima una bilia sbagliata')
        : !giu.length && !e.sponda ? 'Nessuna sponda dopo il tocco' : null;
  if (otto && !s.spacca) {
    const male = !nera ? 'La 8 in buca troppo presto' : fallo ? 'La 8 in buca con un fallo' : s.opts.dichiara && otto[1] !== buca ? 'La 8 nella buca sbagliata' : null;
    return { fallo, winner: male ? 1 - chi : chi, motivo: male ?? 'La 8 in buca', prese: male ? 0 : 1 };
  }
  const colorate = giu.filter(b => b && b !== 8), nuovo = !fallo && !s.spacca && !suo && colorate.length ? gruppo(colorate[0]) : null, mio = suo ?? nuovo;
  const prese = fallo ? 0 : s.spacca ? giu.length : colorate.filter(b => gruppo(b) === mio).length;
  return { fallo, nuovo, prese, continua: prese > 0 };
}

export const ANTICIPO = 700, CODA = 450; // la stecca che va indietro prima del tiro, e un respiro alla fine

export function play(s, m) {
  const chi = s.turn, bilie = s.bilie.slice();
  if (m.bianca) bilie[0] = m.bianca;
  const sim = simula(bilie, m, true);
  // L'esito resta scritto con la mossa: se un domani si ritocca la fisica, le partite vecchie finiscono come sono finite.
  const e = m.esito ??= { bilie: sim.bilie, buche: sim.buche, primo: sim.primo, sponda: sim.sponda, sponde: sim.sponde };
  let { ms, vie, suoni } = sim;
  if (JSON.stringify([sim.bilie, sim.buche]) !== JSON.stringify([e.bilie, e.buche])) { // allora si va dritti da dove erano a dove sono arrivate
    ms = 1500; suoni = []; vie = {};
    const meta = i => { const b = BUCHE[e.buche.find(x => x[0] === i)?.[1]]; return e.bilie[i] ?? (b && [Math.round(b.mx / U), Math.round(b.my / U)]); };
    bilie.forEach((b, i) => { const a = b && meta(i); if (a && (a[0] !== b[0] || a[1] !== b[1])) vie[i] = [0, ...b, Math.round((a[0] - b[0]) / 7.5), Math.round((a[1] - b[1]) / 7.5), ms, ...a, 0, 0]; });
  }
  const g = giudica(s, e, m.buca), dopo = { turn: g.continua ? chi : 1 - chi, mano: g.fallo ? 'ovunque' : null };
  if (g.winner !== undefined) dopo.esito = { winner: g.winner, motivo: g.motivo };
  if (g.nuovo) dopo.gruppi = chi ? [g.nuovo === PIENE ? MEZZE : PIENE, g.nuovo] : [g.nuovo, g.nuovo === PIENE ? MEZZE : PIENE];
  s.fila = g.prese ? s.fila + g.prese : 0;
  s.serie[chi] = Math.max(s.serie[chi], s.fila);
  s.messe[chi] += g.prese;
  if (!g.continua) s.fila = 0;
  s.bilie = e.bilie.map(b => b && b.slice());
  s.last = { seat: chi, da: bilie, mira: m.mira, forza: m.forza, buche: e.buche, vie, suoni, ms, fallo: g.fallo, prese: g.prese, nuovo: g.nuovo ?? null, spacca: s.spacca };
  s.dopo = dopo;
  s.pausa = ANTICIPO + ms + CODA;
  s.moveNo++;
  s.phase = 'collect';
}

// Le bilie si sono fermate: si applica quello che è stato deciso.
export function advance(s) {
  const { turn, mano, esito, gruppi } = s.dopo;
  s.dopo = null;
  s.pausa = 0;
  delete s.last.vie; delete s.last.suoni; delete s.last.da; // servivano solo a vederlo
  if (esito) return close(s, esito.winner, esito.motivo);
  if (gruppi) s.gruppi = gruppi;
  if (!s.bilie[8]) s.bilie[8] = vicino(s.bilie, W * 0.75, H / 2); // caduta spaccando: torna sul suo punto
  if (!s.bilie[0]) s.bilie[0] = vicino(s.bilie, CUCINA, H / 2);
  Object.assign(s, { spacca: false, turn, mano, phase: 'play' });
}

export function close(s, winner, motivo) {
  Object.assign(s, { phase: 'over', turn: -1, dopo: null, pausa: 0, esito: { winner, motivo } });
}

export function view(s) {
  return {
    g: s.g, n: 2, turn: s.turn, phase: s.phase, dealer: s.dealer, bilie: s.bilie, gruppi: s.gruppi, mano: s.mano, spacca: s.spacca, last: s.last, moveNo: s.moveNo,
    dichiara: s.phase === 'play' && !!s.opts.dichiara && allaNera(s), legal: [], esito: s.esito,
  };
}

export function result(s) {
  const { winner, motivo } = s.esito, points = [winner === 0 ? 1 : 0, winner === 1 ? 1 : 0];
  return { points, raw: s.messe.slice(), rows: [{ label: 'Bilie imbucate', values: s.messe.slice() }, { label: 'Serie migliore', values: s.serie.slice() }], motivo };
}

// ---------- il bot ----------
// Cerca le bilie imbucabili, prova i tiri con la stessa fisica del gioco e sceglie quello che rende di più, pensando anche
// a dove si ferma la bianca. Poi la mano trema: di quanto, lo decide il livello (in radianti).
const LIVELLI = { 1: { ms: 20, tiri: 12, mano: 0.018, polso: 10 }, 2: { ms: 50, tiri: 60, mano: 0.009, polso: 6 }, 3: { ms: 105, tiri: 400, mano: 0.0028, polso: 3 } };
const dado = () => Math.random() + Math.random() + Math.random() + Math.random() - 2; // una campana, quasi sempre tra -1 e 1

// La strada da a a b è libera per una bilia? `salta` sono quelle da non contare.
function libera(b, ax, ay, bx, by, salta) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  for (let i = 1; i < 16; i++) {
    if (!b[i] || i === salta) continue;
    const k = Math.max(0, Math.min(1, ((b[i][0] - ax) * dx + (b[i][1] - ay) * dy) / l2)), ox = b[i][0] - ax - dx * k, oy = b[i][1] - ay - dy * k;
    if (ox * ox + oy * oy < 4 * R * R) return false;
  }
  return true;
}

// Le bilie che si possono imbucare di prima, dalla più facile. `agio` è l'errore di mira che il tiro perdona, in radianti.
function occasioni(b, buone, bianca = b[0]) {
  const out = [];
  for (const i of buone) for (let p = 0; p < 6; p++) {
    const q = BUCHE[p], px = q.mx / U, py = q.my / U, [x, y] = b[i], l = Math.hypot(px - x, py - y), ux = (px - x) / l, uy = (py - y) / l;
    if (q.mezzo && Math.abs(uy) < 0.5) continue;
    const gx = x - ux * 2 * R, gy = y - uy * 2 * R; // dove deve arrivare la bianca
    if (gx < R || gx > W - R || gy < R || gy > H - R || !libera(b, x, y, px, py, i)) continue;
    if (!bianca) { out.push({ i, p, gx, gy, ux, uy, agio: (300 / l) }); continue; }
    const cx = gx - bianca[0], cy = gy - bianca[1], d = Math.hypot(cx, cy) || 1, cos = (cx * ux + cy * uy) / d;
    if (cos < 0.2 || !libera(b, bianca[0], bianca[1], gx, gy, i)) continue;
    out.push({ i, p, gx, gy, bianca, agio: (300 / l) * (2 * R * cos / Math.max(d, 2 * R)) * (q.mezzo ? Math.abs(uy) : 1) });
  }
  return out.sort((a, c) => c.agio - a.agio);
}
const buone = (b, g, nera) => { const v = []; for (let i = 1; i < 16; i++) if (b[i] && (nera ? i === 8 : g ? gruppo(i) === g : i !== 8)) v.push(i); return v; };

export function choose(s, livello = 2, indole = 0) {
  const L = LIVELLI[livello] ?? LIVELLI[2], fine = performance.now() + L.ms, chi = s.turn, g = s.gruppi[chi], nera = allaNera(s), b = s.bilie;
  const riesce = agio => 1 - Math.exp(-((agio / L.mano) ** 2) / 1.5);
  const trema = ({ mira: [x, y], forza, ...altro }) => {
    const a = dado() * L.mano * 1.7, c = Math.cos(a), k = Math.sin(a), l = Math.hypot(x, y) / 1e5;
    return { ...altro, mira: [Math.round((x * c - y * k) / l), Math.round((x * k + y * c) / l)], forza: Math.max(1, Math.min(100, Math.round(forza + dado() * L.polso))) };
  };
  if (s.spacca) {
    const bianca = [CUCINA, Math.round(H / 2 + (Math.random() - 0.5) * 3000)];
    return trema({ mira: [W * 0.75 - bianca[0], H / 2 - bianca[1]], forza: Math.round(90 + indole * 6), bianca });
  }

  const mie = buone(b, g, nera), tiri = [];
  let scelte = [];
  if (s.mano) { // bianca in mano: la si mette dietro la bilia, dritta o un po' di lato
    for (const o of occasioni(b, mie, null)) for (const d of [1500, 3500]) for (const a of [0, 0.35, -0.35]) {
      const c = Math.cos(a), k = Math.sin(a), x = Math.round(o.gx - (o.ux * c - o.uy * k) * d), y = Math.round(o.gy - (o.ux * k + o.uy * c) * d);
      if (posto(b, x, y, s.mano) && libera(b, x, y, o.gx, o.gy, o.i)) scelte.push({ ...o, bianca: [x, y], agio: o.agio * (2 * R * c / d) });
    }
    scelte.sort((x, y) => y.agio - x.agio);
  } else scelte = occasioni(b, mie);
  for (const o of scelte.slice(0, livello === 1 ? 2 : 7)) {
    const mira = [Math.round((o.gx - o.bianca[0]) * 10), Math.round((o.gy - o.bianca[1]) * 10)];
    for (const [forza, ey] of [[38, 0], [26, 0], [55, 0], [40, 6], [40, -7], [72, 0], [55, -7]]) tiri.push({ o, m: { mira, forza, effetto: [0, ey], ...(s.mano && { bianca: o.bianca }), ...(nera && { buca: o.p }) } });
  }
  tiri.sort((x, y) => (x.m.forza === 38 ? 0 : 1) - (y.m.forza === 38 ? 0 : 1)); // prima un tiro per ogni occasione, poi le varianti
  // Se non c'è niente di facile si cerca almeno di toccare la bilia giusta: di fronte, di striscio, di sponda.
  const difese = [];
  for (const i of mie) for (const k of [0, 1, -1, 1.7, -1.7]) for (const forza of [22, 42]) {
    const dx = b[i][0] - b[0][0], dy = b[i][1] - b[0][1], l = Math.hypot(dx, dy);
    if (libera(b, b[0][0], b[0][1], b[i][0] - dy / l * k * R, b[i][1] + dx / l * k * R, i)) difese.push({ m: { mira: [Math.round((dx - dy / l * k * R) * 10), Math.round((dy + dx / l * k * R) * 10)], forza } });
  }
  for (let k = difese.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [difese[k], difese[j]] = [difese[j], difese[k]]; }
  const facile = tiri.length && riesce(tiri[0].o.agio) > 0.55;
  if (facile) tiri.push(...difese.slice(0, 6)); else tiri.splice(14, 0, ...difese.slice(0, 40));
  for (let k = 0; k < 120; k++) { const a = Math.random() * 6.2832; tiri.push({ caso: true, m: { mira: [Math.round(Math.cos(a) * 1e5), Math.round(Math.sin(a) * 1e5)], forza: 35 + Math.floor(Math.random() * 40) } }); }

  const altro = g && (g === PIENE ? MEZZE : PIENE), audace = 0.35 - 0.2 * indole;
  let top = null, voto = -Infinity, k = 0;
  for (const { m, o, caso } of tiri) {
    if (caso && voto > -0.5) break; // a caso solo per tirarsi fuori dai guai
    if (k++ >= L.tiri || (k > 3 && performance.now() > fine)) break;
    const da = b.slice();
    if (m.bianca) da[0] = m.bianca;
    const e = simula(da, m), q = giudica(s, e, m.buca ?? e.buche.find(x => x[0] === 8)?.[1]);
    let v;
    if (q.winner !== undefined) v = q.winner === chi ? 4 * riesce(o?.agio ?? 0.001) : -4;
    else if (q.fallo) v = -1;
    else {
      const dopo = e.bilie, mio = g ?? q.nuovo;
      if (q.continua) { // imbucata: conta quanto è probabile e che cosa resta per il colpo dopo
        const p = riesce(o?.agio ?? 0.001), resta = buone(dopo, mio, mio && !sue(dopo, mio)), poi = occasioni(dopo, resta)[0];
        v = p * (1 + 0.7 * (poi ? riesce(poi.agio) : 0)) - (1 - p) * audace;
      } else { // difesa: meno occasioni si lasciano, meglio è
        const suo = altro ?? null, resta = buone(dopo, suo, suo && !sue(dopo, suo)), poi = occasioni(dopo, resta)[0];
        v = -audace * (poi ? riesce(poi.agio) : 0);
      }
    }
    if (v > voto) { voto = v; top = m; }
  }
  const m = trema(top);
  if (s.opts.dichiara && nera) m.buca ??= 0; else delete m.buca;
  return m;
}
