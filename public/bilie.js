// Le bilie e le misure del biliardo. Le misure sono le stesse di src/biliardo.js (un test controlla che lo restino).
export const W = 25400, H = 12700, R = 285.75, CUCINA = W / 4;
export const BUCHE = [[180, 180], [12700, 0], [25220, 180], [180, 12520], [12700, 12700], [25220, 12520]]; // dove si mira
const AN = 960, ME = 710;
export const FONDO = [[-180, -180], [12700, -400], [25580, -180], [-180, 12880], [12700, 13100], [25580, 12880]]; // dove si vedono

const COLORI = [null, '#e8ae2c', '#27568b', '#c8392a', '#63407f', '#dd742c', '#2f7a3c', '#74293a', '#1f1916'], AVORIO = '#fbf3df';
export const colore = i => (i ? COLORI[i > 8 ? i - 8 : i] : AVORIO);
export const nomeBilia = i => (i ? `la ${i}` : 'la bianca');
const url = svg => `data:image/svg+xml,${encodeURIComponent(svg)}`;

const fatte = new Map();
export function biliaUrl(i) {
  if (!fatte.has(i)) {
    const c = colore(i);
    fatte.set(i, url(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="t"><circle cx="50" cy="50" r="47"/></clipPath><radialGradient id="o" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".28" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#160c04" stop-opacity=".48"/></radialGradient></defs>
      <g clip-path="url(#t)"><path d="M0 0h100v100H0z" fill="${i > 8 ? AVORIO : c}"/>${i > 8 ? `<path d="M0 23Q50 13 100 23V77Q50 87 0 77z" fill="${c}"/>` : ''}${i ? `<circle cx="50" cy="50" r="21" fill="${AVORIO}"/><text x="50" y="60" text-anchor="middle" font-family="DM Sans,Arial,sans-serif" font-weight="800" font-size="${i > 9 ? 25 : 29}" fill="#2a1d14">${i}</text>` : ''}<path d="M0 0h100v100H0z" fill="url(#o)"/></g></svg>`));
  }
  return fatte.get(i);
}

// Sponde, buche e legno, visti dall'alto. Il panno sta sotto ed è quello scelto da chi guarda. MARGINE: il legno tutt'intorno.
export const MARGINE = 1250;
const orlo = 430;
const lungo = (a, b, y, f) => `M${a} ${y}L${b} ${y}L${b === W / 2 - ME ? b + 110 : b + 380} ${y + f * orlo}L${a === AN ? a - 380 : a - 110} ${y + f * orlo}z`;
const corto = (x, f) => `M${x} ${AN}L${x} ${H - AN}L${x + f * orlo} ${H - AN + 380}L${x + f * orlo} ${AN - 380}z`;
export function tavoloUrl(verticale) {
  const m = MARGINE, l = W + 2 * m, a = H + 2 * m;
  const sponde = [0, H].flatMap(y => [[AN, W / 2 - ME], [W / 2 + ME, W - AN]].map(([da, fino]) => lungo(da, fino, y, y ? 1 : -1))).concat(corto(0, -1), corto(W, 1)).join('');
  const tacche = [1, 2, 3, 5, 6, 7].flatMap(k => [-840, H + 840].map(y => [W * k / 8, y])).concat([1, 2, 3].flatMap(k => [-840, W + 840].map(x => [x, H * k / 4])));
  const corpo = `<defs><linearGradient id="l" x2="1" y2="1"><stop stop-color="#7a4d29"/><stop offset=".5" stop-color="#5a3519"/><stop offset="1" stop-color="#6b4222"/></linearGradient><radialGradient id="b"><stop offset=".55" stop-color="#0c0806"/><stop offset="1" stop-color="#231710"/></radialGradient></defs>
    <path fill-rule="evenodd" fill="url(#l)" d="M${700 - m} ${-m}H${W + m - 700}Q${W + m} ${-m} ${W + m} ${700 - m}V${H + m - 700}Q${W + m} ${H + m} ${W + m - 700} ${H + m}H${700 - m}Q${-m} ${H + m} ${-m} ${H + m - 700}V${700 - m}Q${-m} ${-m} ${700 - m} ${-m}zM${-orlo} ${-orlo}V${H + orlo}H${W + orlo}V${-orlo}z"/>
    <path d="M${-orlo} ${-orlo}H${W + orlo}V${H + orlo}H${-orlo}z" fill="none" stroke="#2c190a" stroke-width="70"/>
    <path d="${sponde}" fill="#0a1f16" fill-opacity=".34"/><path d="${sponde}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="40" stroke-linejoin="round"/>
    ${FONDO.map(([x, y], i) => { const r = i % 3 === 1 ? 600 : 670; return `<circle cx="${x}" cy="${y}" r="${r + 90}" fill="#b98a3c"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#b)"/>`; }).join('')}
    ${tacche.map(([x, y]) => `<path d="M${x} ${y - 105}l75 105-75 105-75-105z" fill="#fbf3df"/>`).join('')}
    <path d="M${CUCINA} 0V${H}" stroke="#fff" stroke-opacity=".2" stroke-width="32"/><circle cx="${W * 0.75}" cy="${H / 2}" r="62" fill="#fff" fill-opacity=".34"/>`;
  return url(verticale ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${a} ${l}"><g transform="translate(${m} ${l - m})rotate(-90)">${corpo}</g></svg>` : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-m} ${-m} ${l} ${a}">${corpo}</svg>`);
}
