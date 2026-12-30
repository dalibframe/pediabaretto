// I mazzi regionali: piacentine, siciliane e toscane. Stesse 40 carte, disegnate da capo in SVG
// prendendo dai mazzi veri solo lo spirito: semi, cornice, assi, figure, colori e dorso.
import { svg, suit, rank } from './cards.js';

const gira = (t, x) => `<g transform="${t}">${x}</g>`;
const metti = (x, y, k, che, rot = 0) => gira(`translate(${x} ${y})${rot ? ` rotate(${rot})` : ''} scale(${k})`, che);
const penna = (ink, w, x) => `<g stroke="${ink}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round">${x}</g>`;
const p = (d, fill = 'none', extra = '') => `<path d="${d}" fill="${fill}"${extra && ` ${extra}`}/>`;
const tondo = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${extra && ` ${extra}`}/>`;
const giro = (n, f) => Array.from({ length: n }, (_, i) => gira(`rotate(${(360 / n) * i})`, f(i))).join('');
const fila = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const doppio = x => x + gira('scale(-1 1)', x); // metà disegno e il suo specchio
const fine = x => x.replace(/stroke-width="[\d.]+"/, 'stroke-width=".6"'); // ingrandito tre volte, il contorno di un seme sarebbe troppo grosso
const capovolta = x => gira('rotate(180 50 82)', x);
// L'alone tiene leggibile il numero anche quando sotto c'è una figura.
const testo = (x, y, n, size, fill, alone) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="${size}" fill="${fill}"${alone ? ` stroke="${alone}" stroke-width="4" stroke-linejoin="round" paint-order="stroke"` : ''}>${n}</text>`;

// Un viso centrato in 0,0 e largo una ventina.
const viso = (ink, { barba, baffi, pelle = '#f3cda4', bocca = '#c9302c' } = {}) => `${penna(ink, 1, p('M-9.500-4Q-10 5-5.500 9.500 0 13.500 5.500 9.500 10 5 9.500-4 8-12 0-12T-9.500-4z', pelle))}
  ${tondo(-5.800, 4.200, 2, bocca, 'opacity=".28"')}${tondo(5.800, 4.200, 2, bocca, 'opacity=".28"')}
  ${barba ? penna(ink, 0.9, p('M-9.800-1Q-11 14-3 20 0 22 3 20 11 14 9.800-1 7 5 3.500 4.600 0 3.600-3.500 4.600-7 5-9.800-1z', barba)) : ''}
  <g fill="none" stroke="${ink}" stroke-linecap="round">${p('M-7-4.600q2.300-1.600 4.600-.2M2.400-4.800q2.300-1.400 4.600.2', 'none', 'stroke-width="1.100"')}${p('M.3-2.500-1.200 2.300q1 .9 2.300.3', 'none', 'stroke-width=".9"')}</g>
  ${tondo(-4.300, -1.700, 1.350, ink)}${tondo(4.300, -1.700, 1.350, ink)}
  ${p('M-2.900 7q2.900 2.600 5.800 0-2.900-1.300-5.800 0z', bocca)}${baffi ? p('M0 4.200q-3.500-.6-6.500 2.300 4 .6 6.500-.8 2.500 1.400 6.500.8-3-2.900-6.500-2.300z', baffi) : ''}`;

// ---------- piacentine: strette nella cornice, colori pieni, figure a due teste ----------
const P = { n: '#1d1712', r: '#d5321f', g: '#f3b91d', b: '#1d5aa3', v: '#2e8540', c: '#fffaf0' };
const pSemi = [
  `${penna(P.n, 1.2, tondo(0, 0, 14.800, P.g))}${giro(14, () => p('M-1.500-13.800 0-10.300 1.500-13.800z', P.n))}${tondo(0, 0, 9.900, P.c, `stroke="${P.n}" stroke-width=".9"`)}${penna(P.n, 0.9, tondo(0, 0, 8, P.r))}
    ${tondo(-2.900, -1.800, 1.250, P.c)}${tondo(2.900, -1.800, 1.250, P.c)}${p('M-4.600-4.300h3M1.600-4.300h3M0-2v3.300M-3 3.700q3 2.500 6 0', 'none', `stroke="${P.c}" stroke-width="1.100" stroke-linecap="round"`)}`,
  penna(P.n, 1.1, `${p('M-8.500 16.500q0-3.500 5.500-4.500l1-4h4l1 4q5.500 1 5.500 4.500z', P.g)}<ellipse cy="6" rx="4.600" ry="2.700" fill="${P.b}"/>${p('M-11.500-11.500Q-12 1-4.500 3.600h9Q12 1 11.500-11.500z', P.r)}<ellipse cy="-11.500" rx="11.500" ry="3.800" fill="${P.g}"/><ellipse cy="-11.500" rx="8" ry="2" fill="${P.b}"/>`) + p('M-5.500-6q0 5.500 2.500 8M5.500-6q0 5.500-2.500 8M0-5.500v8', 'none', `stroke="${P.g}" stroke-width="1.700" stroke-linecap="round"`),
  penna(P.n, 1.1, `${p('M0-20 3-15V5h-6v-20z', '#d9e8f2')}${p('M0-20 3-15V5H0z', P.b)}${p('M-9.500 2Q-9 8.500-3 8.500h6Q9 8.500 9.500 2q-3 2.600-6 2.600h-7Q-6.500 4.600-9.500 2z', P.g)}${p('M-2 8.500h4v7h-4z', P.r)}${tondo(0, 17.300, 2.800, P.g)}`),
  penna(P.n, 1.1, `${p('M-4.200-7l-5-3.400 2-3 4.600 3zM4.300 0l5-3.400-2-3-4.600 3zM-3.800 7.500l-4.200-2.200 1.500-2.800 4 2z', P.g)}${p('M-2.700 17.500C-2.800 9-4.900 4-4.500-4c.2-5-1.600-8 1.300-12q3.200-2.500 6.400 0C6.100-12 4.300-9 4.500-4 4.900 4 2.800 9 2.700 17.500z', P.v)}${p('M-3 12.500q3 1.500 6 0l-.3 5.500h-5.400z', P.r)}<ellipse cy="-16" rx="3.200" ry="1.700" fill="${P.g}"/>`) + [[-0.8, -9], [1.200, -1.500], [-0.6, 6]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.200" ry="2.300" fill="${P.g}"/>`).join(''),
];
const P_POSTI = {
  2: [[50, 45], [50, 119]], 3: [[50, 36], [50, 82], [50, 128]], 4: [[31, 50], [69, 50], [31, 114], [69, 114]],
  5: [[31, 47], [69, 47], [50, 82], [31, 117], [69, 117]], 6: [[31, 43], [69, 43], [31, 82], [69, 82], [31, 121], [69, 121]],
  7: [[28, 44], [72, 44], [50, 64], [28, 87], [72, 87], [28, 127], [72, 127]],
};
const putto = `${penna(P.n, 1, `${doppio(p('M4 3Q12-6 17-1 15 6 5 8z', P.b))}${p('M-5 3q5-3 10 0l1 11q-6 3-12 0z', '#f3cda4')}${p('M-5 13l-2 9h4l3-7 3 7h4l-2-9q-5 2-10 0z', '#f3cda4')}${p('M-6.500 11q6.500 4 13 0l.5 4q-7 3-14 0z', P.r)}`)}${metti(0, -5, 0.72, viso(P.n))}${penna(P.n, 1, p('M-7.500-7q-1-7 3.500-7 4-3.500 8 0 4.500 0 3.500 7-2-4-7.500-4t-7.500 4z', P.g))}`;
const rametto = (a, b) => `${p('M0 0q4-9 1-19', 'none', `stroke="${a}" stroke-width="1.700"`)}${fila(3, i => p(`M${2.500 - i * 0.4} ${-6 - i * 5}q6-1 7-6-6 0-7 6zM${2.200 - i * 0.4} ${-4 - i * 5}q-6-1-7-6 6 0 7 6z`, a))}${tondo(0.8, -21, 2.600, b)}`;
const pAquila = `${penna(P.n, 1.1, `${doppio(p('M5-15C12-19 17-30 19-44c4 3 6 7 6 12 3-3 5-6 6-10 4 5 5 11 3 17 3-1 5-3 7-6 1 8-1 14-6 18 2 1 4 0 6-1-2 9-9 15-17 16 1 2 3 3 5 3C23 13 13 13 5 9z', P.n))}
    ${p('M-7-16h14C14-4 13 14 0 25-13 14-14-4-7-16z', P.n)}${p('M-3 22l-10 19q6 1 8-2 1 5 5 5t5-5q2 3 8 2L3 22z', P.n)}${p('M-5-15C-7-24-7-34 1-35c7 0 9 6 7 11-1 4-2 6-1 9z', P.n)}${p('M-3-31q-7-1-9 5 5-2 9 0z', P.g)}${p('M-7-37l-2-9 5 3 4-6 4 6 5-3-2 9q-7-2-14 0z', P.g)}`)}
  ${doppio(p('M11-13Q19-20 21-34M15-7q10-5 14-18M17 0q9-1 14-7', 'none', `stroke="${P.g}" stroke-width="1.500" stroke-linecap="round"`))}${tondo(0, -30, 1.300, P.c)}${doppio(p('M7 21l5 6m-5-6l0 8m0-8l7 2', 'none', `stroke="${P.g}" stroke-width="2" stroke-linecap="round"`))}`;
const pAssi = [
  `${metti(50, 82, 0.95, pAquila)}${metti(50, 85, 0.98, pSemi[0])}`,
  `${doppioA(metti(24, 118, 1.350, rametto(P.v, P.r), -12))}${metti(50, 84, 2.650, fine(pSemi[1]))}${metti(50, 40, 0.75, putto)}`,
  `${metti(50, 82, 3, fine(pSemi[2]))}${metti(27, 104, 1.150, putto)}${metti(76, 140, 1.350, rametto(P.v, P.r), 10)}`,
  `${doppioA(metti(21, 124, 1.150, rametto(P.v, P.r), -6))}${metti(50, 82, 2.950, fine(pSemi[3]))}${penna(P.n, 1.2, `${p('M36 104q14 8 28-2l1 7q-15 9-30 2z', P.r)}${p('M36 107l-10 16 7-1 2 6 8-17zM64 106l10 15-7 0-3 6-7-17z', P.r)}`)}`,
];
function doppioA(x) { return x + gira('translate(100 0) scale(-1 1)', x); }

// Mezza figura: spalle, maniche, collo e testa cambiano col grado; la mano a destra regge il seme.
const P_ABITI = [
  { a: P.r, b: P.g, c: P.b, h: '#6a3a18' }, { a: P.b, b: P.r, c: P.g, h: '#c5702a' },
  { a: P.g, b: P.b, c: P.r, h: '#2b211b' }, { a: P.v, b: P.g, c: P.r, h: '#8a4a20' },
];
const mano = (x, y, ink) => tondo(x, y, 4, '#f3cda4', `stroke="${ink}" stroke-width="1"`);
const pManica = (a, b) => `${p('M64 57q9 0 11 6l2-8 9 3q0 19-10 22-9 0-14-8z', a)}${p('M75.500 59l9.800 3 1-5-9.800-3z', b)}`;
const P_FIGURE = {
  8: (s, { a, b, c, h }) => `${penna(P.n, 1.1, `
      ${p('M19 84Q19 60 34 55h30q15 5 15 29z', a)}${fila(4, i => p(`M${36 + i * 8} 57h4l${(i - 1.500) * 0.8} 27h-4.500z`, i % 2 ? c : b))}
      ${p('M32 57Q19 60 16 84h11q1-10 9-14z', b)}${pManica(b, c)}${p('M34 57q14 10 28 0l3-4q-17-6-34 0z', P.c)}${fila(5, i => p(`M${35 + i * 6} 57l2.500 5 3-5`, P.c))}
      ${p('M35 32q-2 16 1 22 5 2 7-1V30zM61 32q2 16-1 22-5 2-7-1V30z', h)}`)}${metti(48, 40, 1.120, viso(P.n))}
    ${penna(P.n, 1.1, `${p('M35 33q0-6 13-6t13 6q3-2 5-7-3-12-19-12-17 0-19 11 2 6 7 8z', c)}${p('M35 33q13-6 26 0l2-4q-15-7-30 0z', b)}${p('M32 20Q24 10 27 9q9 1 14 8z', P.c)}`)}`,
  9: (s, { a, b, c, h }) => `${penna(P.n, 1.1, `
      ${p('M30 84Q30 62 42 57h24q14 5 14 27z', a)}${p('M46 58h17l3 26H43z', b)}${fila(3, i => p(`M45 ${66 + i * 7}h19`, 'none', `stroke="${c}" stroke-width="2.200"`))}${pManica(a, b)}
      ${p('M40 57q15 9 27 0l2-4q-16-5-31 0z', c)}${p('M42 36h24v17q-12 5-24 0z', h)}`)}${metti(54, 40, 1.080, viso(P.n, { baffi: h }))}
    ${penna(P.n, 1.1, `${p('M42 34q-1-16 12-17 13 1 12 17-12-6-24 0z', '#c9d8e2')}${p('M39 36q15-9 30 0l1-4.500q-16-9-32 0z', b)}${p('M54 18q-3-11-17-9-6 2-7 8 6-3 11 0 6 4 13 1z', c)}
      ${p('M43 84Q47 66 36 54q-2-5-4-9l-4 6q-8 2-13 12l-7 9q-1 5 4 6 6 0 9-4l6-2q3 5 0 12z', '#f4efe4')}${p('M36 54Q50 62 47 84h-8Q43 66 33 53z', h)}${p('M20 62l4 9M26 72q6 2 13-5', 'none', `stroke="${P.r}" stroke-width="2.200"`)}`)}${tondo(24, 60, 1.500, P.n)}${p('M10 72l3 1', 'none', `stroke="${P.n}" stroke-width="1.200"`)}`,
  10: (s, { a, b, c, h }) => `${penna(P.n, 1.1, `
      ${[p('M22 84L18 36l2.600-.4L25 84z', b) + p('M20 36Q8 34 9 48q5-3 12-1zM17 37q-1-7 2-9l2 9z', '#c9d8e2'), p('M22 84L19 48h3l4 36z', b) + tondo(20, 42, 7, P.b) + p('M13.500 40q6.500 4 13 0M20 35v-6M17 31.500h6', 'none', `stroke="${P.g}" stroke-width="2"`),
        p('M22 84L18 40h3l5 44z', P.g) + p('M19.500 42q-8-6-4-9 3-1 4 3 1-4 4-3 4 3-4 9zM19.500 33v-5', P.r), p('M22 84L18 42h3l5 42z', P.r) + p('M19.500 44L13 36l5 1 1.500-7 1.500 7 5-1z', P.g)][s]}
      ${p('M15 84Q17 60 34 54h30q18 6 20 30z', a)}${p('M40 56h20l4 28H36z', b)}${p('M47 60h6l1.500 24h-9z', c)}
      ${p('M33 56Q18 60 16 84h12q1-9 9-13z', a)}${pManica(a, P.c)}${p('M29 58Q50 74 71 58l-5-6q-16 8-32 0z', P.c)}${p('M36 30h28q2 16-1 23H37q-3-7-1-23z', h)}`)}${mano(22, 72, P.n)}
    ${[[35, 60.500], [42, 64], [50, 65.500], [58, 64], [65, 60.500]].map(([x, y]) => p(`M${x} ${y - 2}l1.300 4h-2.600z`, P.n)).join('')}${metti(50, 39, 1.120, viso(P.n, { barba: h }))}
    ${penna(P.n, 1.1, `${p('M36 31L32 12l9.500 7L50 9l8.500 10L68 12l-4 19q-14-6-28 0z', P.g)}${p('M36 31q14-6 28 0l.8-4q-14.800-6-29.600 0z', c)}${tondo(50, 9.500, 2.300, P.r)}${tondo(32, 12.500, 2, P.b)}${tondo(68, 12.500, 2, P.b)}`)}`,
};
const pFigura = (s, r) => {
  const mezza = `<g clip-path="url(#m)">${P_FIGURE[r](s, P_ABITI[s])}${metti(80, 35, s === 2 ? 0.88 : 0.8, pSemi[s])}${mano(81, 53, P.n)}</g>`;
  return `<clipPath id="m"><path d="M6 6h88v76H6z"/></clipPath>${mezza}${capovolta(mezza)}${penna(P.n, 1, p('M7.500 78.500h85v7h-85z', P.g))}${fila(10, i => p(`M${11.700 + i * 8.500} 79.300l3 2.700-3 2.700-3-2.700z`, i % 2 ? P.b : P.r))}`;
};
const pIndice = r => `${p('M5 5h15.500v15q0 3-3 3H5z', P.c, `stroke="${P.n}" stroke-width="1"`)}${testo(12.600, 18.700, r, r === 10 ? 12.500 : 15, P.n)}`;
function piacentina(c) {
  const s = suit(c), r = rank(c), k = [0, 1, s === 2 ? 1.150 : 1.250, [1.250, 1.130, 0.98, 1.100][s], 1, s === 2 ? 0.86 : 0.95, s === 2 ? 0.86 : 0.95, s ? 0.8 : 0.88][r] ?? 1;
  const extra = r === 4 && s === 3 ? metti(50, 80, 1.050, putto) : r === 5 && s === 2 ? doppioA(metti(31, 96, 0.85, rametto(P.v, P.r), -10)) : r === 4 && s === 0 ? metti(50, 95, 1.100, rametto(P.v, P.b)) : r === 2 ? doppioA(metti(24, 92, 0.95, rametto(P.v, s === 1 ? P.b : P.r), -14)) : '';
  const corpo = r === 1 ? pAssi[s] : r > 7 ? pFigura(s, r) : extra + P_POSTI[r].map(([x, y]) => metti(x, y, k, pSemi[s])).join('');
  return svg(`<rect width="100" height="164" rx="8" fill="${P.c}"/>${corpo}<rect x="5" y="5" width="90" height="154" fill="none" stroke="${P.n}" stroke-width="1.500"/><rect x="7.500" y="7.500" width="85" height="149" fill="none" stroke="${P.n}" stroke-width=".5"/>${pIndice(r)}${capovolta(pIndice(r))}`);
}
const pDorso = svg(`<rect width="100" height="164" rx="8" fill="${P.c}"/><rect x="5" y="5" width="90" height="154" rx="3" fill="${P.b}"/><clipPath id="d"><path d="M10 10h80v144H10z"/></clipPath><g clip-path="url(#d)">${fila(13, y => fila(8, x => metti(10 + x * 11.430, 10 + y * 12, 1, `${p('M0-6 5.700 0 0 6-5.700 0z', 'none', `stroke="${P.c}" stroke-width="1"`)}${tondo(0, 0, 1.700, P.g)}`)))}</g><rect x="8" y="8" width="84" height="148" fill="none" stroke="${P.g}" stroke-width="1.500"/><circle cx="50" cy="82" r="17" fill="${P.b}" stroke="${P.g}" stroke-width="1.500"/>${metti(50, 82, 0.95, pSemi[0])}`);

// ---------- siciliane: figure intere e tozze su un prato colorato, ruote di carretto e disegnini ----------
const Z = { n: '#1b2c58', r: '#d9302a', g: '#f8c630', b: '#2f93cc', v: '#3f9d47', c: '#fdf4dc', a: '#f08a24' };
const zSemi = [
  `${penna(Z.n, 1.1, tondo(0, 0, 14.500, Z.r))}${giro(8, i => p('M0 0-3.600-10.600A11.200 11.200 0 0 1 3.600-10.600z', i % 2 ? Z.g : Z.c))}${tondo(0, 0, 11.200, 'none', `stroke="${Z.n}" stroke-width=".9"`)}${giro(16, () => tondo(0, -12.900, 0.8, Z.g))}${penna(Z.n, 0.9, tondo(0, 0, 4.200, Z.v))}${tondo(0, 0, 1.500, Z.g)}`,
  penna(Z.n, 1.1, `${doppio(p('M8-8q9-2 8 5-1 6-8 5', 'none', `stroke="${Z.n}" stroke-width="4"`) + p('M8-8q9-2 8 5-1 6-8 5', 'none', `stroke="${Z.g}" stroke-width="2"`))}${p('M-7 15.500q0-3 4-4l1-3.500h4l1 3.500q4 1 4 4z', Z.g)}${p('M-8.500-11.500q-4 9 .5 15 3.500 5 8 5t8-5q4.500-6 .5-15z', Z.b)}${p('M-10.200-4q10.200 4 20.400 0l0 4.500q-10.200 4-20.400 0z', Z.r)}${p('M-9.500-15h19v4h-19z', Z.g)}`) + fila(5, i => tondo(-7 + i * 3.500, -0.6 + (i % 4 ? 0.9 : 0), 1, Z.g)),
  penna(Z.n, 1.1, `${p('M-4.200-4h8.400l-1 14L0 17.500-3.200 10z', '#cfe6f3')}${p('M0-4h4.200l-1 14L0 17.500z', Z.b)}${p('M-10-7.500q0 5.500 5 5.500H5q5 0 5-5.500l-3.500 2.300h-13z', Z.g)}${p('M-2.300-13.500h4.600v8h-4.600z', Z.r)}${tondo(0, -15.300, 3, Z.g)}`),
  penna(Z.n, 1.1, `${p('M-2.800 16.500Q-3.500 4-6.500-6-8.500-16.500 0-17T6.500-6Q3.500 4 2.800 16.500z', Z.g)}${p('M-7-9.500q7 4 14-1L6.200-5Q0-1-6.200-4.500zM-4.700 1.500q5 2 9.400-1L4 5.500Q0 8-3.800 6z', Z.v)}${p('M-3.100 11q3 1.500 6.200 0l-.3 5.500h-5.600z', Z.r)}`),
];
const Z_POSTI = {
  2: [[50, 40], [50, 124]], 3: [[50, 33], [50, 82], [50, 131]], 4: [[29, 46], [71, 46], [29, 118], [71, 118]],
  5: [[29, 43], [71, 43], [50, 82], [29, 121], [71, 121]], 6: [[28, 39], [72, 39], [28, 82], [72, 82], [28, 125], [72, 125]],
  7: [[27, 37], [73, 37], [50, 58], [27, 84], [73, 84], [27, 130], [73, 130]],
};
// I disegnini tra i semi, centrati in 0,0 e larghi una trentina.
const limone = penna(Z.n, 1, `${p('M-1-13Q10-12 13-4 4-3-1-13zM-1-13Q-12-13-15-6-6-3-1-13z', Z.v)}${p('M0-9q10 2 9 10-1 6-7 8l-2 3-2-3q-6-2-7-8-1-8 9-10z', Z.g)}`) + p('M-5 1q0-4 3-6', 'none', `stroke="${Z.c}" stroke-width="1.500" stroke-linecap="round"`);
const barca = penna(Z.n, 1, `${p('M-1-14v19', 'none')}${p('M1-13Q12-6 11 3H1z', Z.c)}${p('M-3-10Q-10-3-9 3h6z', Z.r)}${p('M-14 5h28q-2 8-7 8H-7q-5 0-7-8z', Z.b)}${p('M-13 8h26', 'none', `stroke="${Z.g}" stroke-width="1.600"`)}`) + p('M-16 15q4-3 8 0t8 0 8 0 8 0', 'none', `stroke="${Z.b}" stroke-width="1.700" stroke-linecap="round"`);
const spadone = penna(Z.n, 1, `${p('M-20-1L-6-3Q4-9 12-2l7-6q0 6-2 9 2 3 2 8l-7-5Q2 9-6 1z', Z.b)}${p('M1-6l4-6 3 7zM0 4l1 6 5-5z', Z.b)}`) + tondo(-3, -2, 1, Z.c) + p('M0 1q6 2 11-1', 'none', `stroke="${Z.c}" stroke-width="1.300"`);
const etna = penna(Z.n, 1, `${p('M-19 13Q-9 8-4-5h8q5 13 15 18z', Z.v)}${p('M-6.500 0L-4-5h8L6.500 0 3-1.500 0 3-3-1z', Z.r)}${p('M0-6q-6-3-2-7-1-5 5-5 6 1 4 6 2 5-7 6z', '#dfe6ea')}`);
const fico = penna(Z.n, 1, `<ellipse cy="5" rx="7" ry="9" fill="${Z.v}"/><ellipse cx="-8" cy="-6" rx="5" ry="7" fill="${Z.v}" transform="rotate(-28 -8 -6)"/><ellipse cx="8" cy="-6" rx="5" ry="7" fill="${Z.v}" transform="rotate(28 8 -6)"/>${tondo(-12, -14, 2.600, Z.r)}${tondo(-6, -14, 2.400, Z.a)}${tondo(11, -14, 2.600, Z.r)}${tondo(1, -5, 2.600, Z.r)}`) + [[-2, 2], [3, 5], [-2, 9], [-9, -6], [9, -6]].map(([x, y]) => tondo(x, y, 0.8, Z.g)).join('');
const uva = penna(Z.n, 1, `${p('M0-9q-3-7 3-9', 'none', `stroke="${Z.v}" stroke-width="2.200"`)}${p('M1-10q11-6 14 2-9 5-14-2z', Z.v)}${[[-7, -5], [0, -6], [7, -5], [-3.500, 1], [3.500, 1], [0, 7]].map(([x, y]) => tondo(x, y, 4.100, '#8b3f8f')).join('')}`);
const trinacria = `${penna(Z.n, 0.9, giro(3, () => p('M-3.500-2Q-5-11 3-14.500 9-16.500 12-12L17-4l3.500-1.500.8 2.600-6 3.400L8-8.500Q4-9.500 3.500-3z', '#f3cda4')))}${penna(Z.n, 0.9, tondo(0, 0, 8.300, Z.v))}${metti(0, 0.5, 0.6, viso(Z.n))}`;
const DISEGNINI = { '0-2': [limone, 1.300], '1-2': [uva, 1.300], '2-2': [spadone, 1.500], '3-2': [fico, 1.250], '0-4': [fico, 1.050], '1-4': [barca, 1.080], '2-4': [etna, 1.080], '3-4': [limone, 1.150] };
const zAquila = penna(Z.n, 1.1, `${doppio(p('M4-17C14-28 27-28 34-18q3 6 1 12l5 0q-2 9-6 14l4 1q-3 9-9 13l2 3q-8 5-13 1l-1 4Q9 18 4 6z', Z.n) + p('M9-13q12-10 21-2M10-6q13-6 22 3M11 2q9-3 17 5M13 9q6-1 11 5', 'none', `stroke="${Z.g}" stroke-width="1.700"`))}
  ${p('M-7-18H7Q15-2 8 14L0 24-8 14Q-15-2-7-18z', Z.n)}${p('M-4 20l-9 20 7-2 6 6 6-6 7 2-9-20z', Z.n)}${p('M-6-16Q-9-34 1-35q9 1 7 10l-1 9z', Z.n)}${p('M-4-30q-8-1-9 6 5-2 9-1z', Z.g)}`) + tondo(0, -29, 1.400, Z.c) + penna(Z.g, 2.200, doppio(p('M7 22l4 8m-4-8l9 4', 'none')));
const rosa = (x, y, k, c) => metti(x, y, k, `${penna(Z.n, 0.9, giro(5, () => `<ellipse cy="-4" rx="3.200" ry="3.700" fill="${c}"/>`))}${tondo(0, 0, 2, Z.g)}`);
const zAssi = [
  `${metti(50, 80, 1.060, zAquila)}${metti(50, 82, 1.050, zSemi[0])}`,
  `${penna(Z.v, 2.200, p('M50 48V28M44 50Q36 40 34 34M56 50q8-10 10-16M40 52q-12-4-15-9M60 52q12-4 15-9', 'none'))}${rosa(50, 25, 1.550, Z.r)}${rosa(33, 32, 1.350, Z.a)}${rosa(67, 32, 1.350, Z.a)}${rosa(23, 43, 1.100, Z.r)}${rosa(77, 43, 1.100, Z.r)}${metti(50, 97, 2.450, fine(zSemi[1]))}`,
  `${doppioA(metti(23, 60, 1.050, limone, -14))}${metti(50, 82, 3.250, fine(zSemi[2]))}${penna(Z.n, 1.1, p('M34 107q16 8 32 0l1 7q-17 8-34 0zM35 111l-9 17 8-2 3 7 7-18zM65 111l9 17-8-2-3 7-7-18z', Z.r))}`,
  `${doppioA(metti(24, 118, 1.250, fico))}${metti(50, 78, 3.250, fine(zSemi[3]))}`,
];

const Z_ABITI = [
  { a: Z.r, b: Z.g, c: Z.v, h: '#6b3a1c' }, { a: Z.b, b: Z.r, c: Z.g, h: '#33241d' },
  { a: Z.v, b: Z.a, c: Z.r, h: '#8a4b1f' }, { a: Z.a, b: Z.b, c: Z.v, h: '#3a2a22' },
];
const prato = (fill, ciuffo) => `${penna(Z.n, 1, p('M4.500 139q12-7 26-3t30-1 34.500 3V154q0 5-5 5H9.500q-5 0-5-5z', fill))}${[[16, 150], [36, 154], [64, 153], [85, 149]].map(([x, y]) => p(`M${x - 4} ${y}l1.500-5 2 5 2-6 1.500 6`, 'none', `stroke="${ciuffo}" stroke-width="1.400" stroke-linejoin="round" stroke-linecap="round"`)).join('')}`;
const Z_FIGURE = {
  8: (s, { a, b, c, h }) => `${prato('#e0533f', Z.g)}${penna(Z.n, 1.1, `
      ${p('M36 143h10l1 5H33q0-3 3-5zM54 143h10q3 2 3 5H53z', Z.n)}${p('M37 82h26q10 30 14 60-27 7-54 0 4-30 14-60z', a)}${p('M24.300 134q26 7 51.400 0l1.300 8q-27 7-54 0z', b)}${p('M41 88h18q5 24 6 46-15 4-30 0 1-22 6-46z', Z.c)}${p('M36 122q14 4 28 0l.5 5q-14.500 4-29 0z', c)}
      ${p('M36 56h28q3 14-1 28-13 4-26 0-4-14-1-28z', c)}${p('M50 60l-7 22h14z', Z.c)}${p('M45 66h10M44 72h12M43 78h14', 'none', `stroke="${b}" stroke-width="1.500"`)}
      ${p('M37 57q-13 1-15 13-1 11 9 19l5-6q-6-5-4-11 2-4 6-5z', Z.c)}${p('M63 57q9-1 13 7l3 3 4-6-4-7q-7-6-14-3z', Z.c)}
      ${p('M34 34q-3 20 2 27 6 3 8-3l-1-24zM66 34q3 20-2 27-6 3-8-3l1-24z', h)}`)}${mano(33, 87, Z.n)}${metti(50, 42, 1.280, viso(Z.n))}
    ${penna(Z.n, 1.1, `${p('M35 41Q33 21 50 20.500T65 41q-5-10-15-10t-15 10z', h)}${p('M34 33q16-13 32 0l-2-9q-14-10-28 0z', b)}`)}${rosa(38, 27, 0.95, Z.r)}${rosa(62, 27, 0.95, Z.r)}${rosa(50, 22, 1.100, Z.c)}`,
  9: (s, { a, b, c, h }) => { const m = '#b9c4cc', o = '#6f7f8d'; return `${prato(Z.g, Z.v)}<g transform="translate(1.500 6.500) scale(.955)">${penna(Z.n, 1.1, `
      ${p('M17 100Q5 102 7 130q7-3 9-14z', o)}${p('M60 112l3 30h8l-2-5-2-24zM36 114l-2 28h8l0-27z', '#97a5b0')}
      ${p('M23 108l-6 16 5 18h8l-4-17 9-12zM68 108l12 5-1 15-6-1 0-8-12-3z', m)}
      ${p('M15 104Q16 92 32 94h28q9-1 11-12 1-14 13-18l2-5 4 6q6 8 7 17-1 5-6 4l-6-3Q83 92 79 103q-3 15-17 15H31Q14 118 15 104z', m)}${p('M69 88q0-18 14-24l-1-4Q66 64 63 86z', o)}
      ${p('M34 92h27l3 20q-16 6-33 0z', b)}`)}${fila(6, i => tondo(35 + i * 5, 109 + (i % 5 ? 1 : 0), 1.300, Z.c))}${tondo(87, 71, 1.300, Z.n)}${p('M92 81l3-1M82 66q-2 10 6 17M83 80Q72 92 60 88', 'none', `stroke="${Z.r}" stroke-width="1.700"`)}
    ${penna(Z.n, 1.1, `${p('M41 90h13l1 20-1 8 6 3v4H46l1-14-6-8z', c)}${p('M35 58h25l2 32q-14 5-28 0z', a)}${p('M34 82q14 5 28 0l.3 5q-14 5-28.600 0z', Z.g)}${p('M59 58q9 3 11 14l-2 14-6-1 1-11-6-5z', a)}
      ${p('M36 58q-9 0-13 8l-2 2-4-6 4-6q7-6 14-4z', a)}${p('M33 57Q24 74 27 96q8 0 10-5z', c)}${p('M35 57q12 8 25 0l-2-5H37z', Z.c)}${p('M35 34h26v18q-13 4-26 0z', h)}`)}${mano(66, 87, Z.n)}${metti(48, 41, 1.250, viso(Z.n, { baffi: h }))}
    ${penna(Z.n, 1.1, `${p('M34 35q0-17 14-18 14 1 14 18-14-7-28 0z', b)}${p('M31 37q17-10 34 0l1-5q-18-10-36 0z', Z.g)}${p('M50 18q4-11 16-8 5 3 4 10-5-4-9-1-5 3-11-1z', Z.r)}`)}</g>`; },
  10: (s, { a, b, c, h }) => `${prato('#57ab52', Z.g)}${penna(Z.n, 1.1, `
      ${p('M33 143h13l1 6H30q0-4 3-6zM54 143h13q3 2 3 6H53z', Z.r)}${p('M33 58Q50 50 67 58q17 20 20 82-9 6-17 4H30q-8 2-17-4 3-62 20-82z', a)}${p('M37 60h26l7 83q-20 4-40 0z', b)}
      ${p('M13 140q8 6 17 4l.6-7q-9 1-17-4zM87 140q-8 6-17 4l-.6-7q9 1 17-4z', Z.c)}${p('M45 62h10l2.500 83h-15z', c)}${p('M36 98q14 4 28 0l1 6q-15 4-30 0z', Z.g)}
      ${p('M35 59Q21 63 20 80q1 10 9 14l5-6q-5-3-4-10 1-6 6-8z', a)}${p('M65 59q10 1 14 10l4-2 3-6-5-5q-8-6-15-3z', a)}
      ${p('M23 142L20 74h3.500L28 142z', Z.g)}${p('M21.700 74l-6-7 4 0 2-6 2 6 4 0z', Z.r)}${p('M29 61q21 14 42 0l-3-7q-18-6-36 0z', Z.c)}${p('M34 34h32v18q-16 5-32 0z', h)}`)}${mano(24, 91, Z.n)}
    ${fila(5, i => p(`M${35 + i * 7.500} ${61 + [0, 3, 4, 3, 0][i]}l1.300 3.600h-2.600z`, Z.n))}${fila(5, i => tondo(50, 72 + i * 15 + (i > 1 ? 4 : 0), 1.900, Z.g))}${metti(50, 42, 1.280, viso(Z.n, { barba: h }))}
    ${penna(Z.n, 1.1, `${p('M34 33q-3-9-1-16l8 5q0-8 9-13 9 5 9 13l8-5q2 7-1 16-16-6-32 0z', Z.g)}${p('M34 33q16-6 32 0l.6-4q-16.600-7-33.200 0z', Z.r)}${tondo(50, 9, 2.300, Z.r)}`)}${tondo(50, 18, 2.300, Z.b)}${tondo(39, 24.500, 1.500, Z.v)}${tondo(61, 24.500, 1.500, Z.v)}`,
};
const zIndice = r => testo(r === 10 ? 14.500 : 11.500, 19, r, 15.500, Z.n, r > 7 && Z.c);
function siciliana(c) {
  const s = suit(c), r = rank(c), k = (r === 7 ? 0.95 : r < 4 ? 1.250 : 1.080) * (s === 1 ? 0.88 : 1), d = DISEGNINI[`${s}-${r}`];
  const numero = () => (d ? metti(50, 82, d[1], d[0]) : '') + Z_POSTI[r].map(([x, y], i) => metti(x, y, k, zSemi[s]) + (s === 0 && r === 3 && i === 1 ? tondo(x, y, 22, Z.r, `stroke="${Z.n}" stroke-width="1.200"`) + tondo(x, y, 19, Z.g, `stroke="${Z.n}"`) + metti(x, y, 0.88, trinacria) : '')).join('');
  const corpo = r === 1 ? zAssi[s] : r < 8 ? numero() : Z_FIGURE[r](s, Z_ABITI[s]) + metti(r === 9 ? 20 : 80, 45, s === 1 ? 0.8 : 0.92, zSemi[s]) + mano(r === 9 ? 19 : 81, 62, Z.n);
  return svg(`<rect width="100" height="164" rx="8" fill="${Z.c}"/>${corpo}<rect x="4" y="4" width="92" height="156" rx="5" fill="none" stroke="${Z.b}" stroke-width="1.300"/>${zIndice(r)}${capovolta(zIndice(r))}`);
}
// Il dorso è un pavimento di maioliche.
const mattonella = `<path d="M-13-13h26v26h-26z" fill="${Z.c}"/>${giro(4, () => `${p('M-13-13h9Q-4-4-13-4z', Z.b)}${p('M0-2Q-5-8 0-12.500 5-8 0-2z', Z.g)}${p('M1.500-1.500Q3-7 8-8 7-3 1.500-1.500z', Z.v)}`)}${tondo(0, 0, 2.400, Z.r)}`;
const zDorso = svg(`<rect width="100" height="164" rx="8" fill="${Z.c}"/>${fila(6, y => fila(3, x => metti(24 + x * 26, 17 + y * 26, 1, mattonella)))}<path d="M24 4v156M50 4v156M76 4v156${fila(6, i => `M11 ${4 + 26 * i}h78`)}" stroke="none"/><rect x="11" y="4" width="78" height="156" fill="none" stroke="${Z.n}" stroke-width="1.500"/><rect x="5" y="4" width="6" height="156" fill="${Z.n}"/><rect x="89" y="4" width="6" height="156" fill="${Z.n}"/>${fila(12, i => tondo(8, 10.500 + i * 13, 1.500, Z.g) + tondo(92, 10.500 + i * 13, 1.500, Z.g))}`);

// ---------- toscane: semi francesi, niente cornice, figure intere in abito rinascimentale ----------
const T = { n: '#1c1a1f', r: '#c4202b', g: '#efb43c', b: '#27479a', v: '#2f6b4a', c: '#fffdf6', w: '#fff' };
const T_FORME = [ // quadri, cuori, picche, fiori
  'M0-16Q5-7 12 0 5 7 0 16-5 7-12 0-5-7 0-16z',
  'M0 15.500C-3 9-14 3-14-6.500-14-12-10.500-15-7-15-3.500-15-1-13 0-9.500 1-13 3.500-15 7-15 10.500-15 14-12 14-6.500 14 3 3 9 0 15.500z',
  'M0-16C3-9.500 14-4 14 4.500 14 9.500 10.500 12 7 12 4.500 12 2.500 11 1.300 9 1.500 12.500 3 15 6 16H-6C-3 15-1.500 12.500-1.300 9-2.500 11-4.500 12-7 12-10.500 12-14 9.500-14 4.500-14-4-3-9.500 0-16z',
  'M0-15.500a7 7 0 0 1 5.500 11.300A7 7 0 1 1 1.400 7.200Q1.700 13 6 16H-6Q-1.700 13-1.400 7.200A7 7 0 1 1-5.500-4.200 7 7 0 0 1 0-15.500z',
];
const tInk = s => (s < 2 ? T.r : T.n);
const tSeme = (s, fill = tInk(s), extra = '') => p(T_FORME[s], fill, extra);
const giglio = c => `${doppio(p('M2 5Q3-4 9-7q6-2 6 4-1 5-6 4 1-3-1-4-3 1-4 6z', c))}${p('M0-17Q6-9 3 5h-6Q-6-9 0-17z', c)}${p('M-7 5.500H7v3.500H-7z', c)}${p('M-2.500 9h5L4 16 0 13-4 16z', c)}`;
const tFregio = [ // dentro l'asso: giglio, corona, rosa dei venti, rosone
  giglio(T.c), `${p('M-11 7l-2-15 7 6 6-10 6 10 7-6-2 15z', T.c)}${p('M-11 9h22v3h-22z', T.c)}`,
  `${giro(4, () => p('M0-15L2.600-2.600H-2.600z', T.c))}${gira('rotate(45)', giro(4, () => p('M0-10L2-2H-2z', T.g)))}${tondo(0, 0, 2, T.r)}`,
  `${giro(8, () => `<ellipse cy="-8" rx="2.600" ry="5" fill="${T.c}"/>`)}${tondo(0, 0, 3, T.g)}`,
];
const alloro = c => `${p('M0 34Q-34 30-33-6-32-20-24-30', 'none', `stroke="${c}" stroke-width="1.500"`)}${[[-12, 32, 80], [-22, 25, 55], [-29.500, 14, 30], [-33, 1, 8], [-32, -12, -10], [-27, -25, -25]].map(([x, y, r]) => metti(x, y, 1, p('M0 0Q-7-3-8-11-1-8 0 0zM0 0Q6-4 5-12-1-8 0 0z', c), -r)).join('')}`;
const tAsso = s => `${metti(50, 85, 1.060, doppio(alloro(s < 2 ? T.b : T.v)))}${metti(50, 123.500, 0.75, p('M0 0Q-12-9-15-2-15 5 0 0 12-9 15-2 15 5 0 0zM0 0L-8 11M0 0l8 11', T.g, `stroke="${T.n}" stroke-width="1"`))}${metti(50, 80, 1.850, tSeme(s))}${metti(50, [80, 75, 87, 78][s], [0.72, 0.8, 0.85, 0.62][s], tFregio[s])}`;

const T_ABITI = [
  { a: T.r, b: T.g, c: T.b, h: '#6d3d1b' }, { a: T.b, b: T.r, c: T.g, h: '#c98a3c' },
  { a: T.n, b: T.g, c: T.r, h: '#2a201c' }, { a: T.v, b: T.r, c: T.g, h: '#7d4620' },
];
const T_POSTI = {
  ...Z_POSTI, 2: [[50, 38], [50, 126]], 3: [[50, 35], [50, 82], [50, 129]], 4: [[33, 40], [67, 40], [33, 124], [67, 124]], 5: [[33, 40], [67, 40], [50, 82], [33, 124], [67, 124]],
  6: [[33, 40], [67, 40], [33, 82], [67, 82], [33, 124], [67, 124]], 7: [[33, 37], [67, 37], [50, 59.500], [33, 82], [67, 82], [33, 127], [67, 127]],
};
// Il pavimento a scacchi, in prospettiva.
const pavimento = `<clipPath id="p"><rect y="137" width="100" height="27"/></clipPath><g clip-path="url(#p)"><rect width="100" height="164" rx="8" fill="#efe6d2"/><g fill="#5b5563">${fila(3, r => fila(9, i => { const y = [138, 144, 152, 164], x = (k, q) => 50 + (k - 4.500) * (13 + (y[q] - 138) * 0.32); return (r + i) % 2 ? '' : `<path d="M${x(i, r)} ${y[r]}H${x(i + 1, r)}L${x(i + 1, r + 1)} ${y[r + 1]}H${x(i, r + 1)}z"/>`; }))}</g>${p('M0 138h100', 'none', `stroke="${T.n}" stroke-width="1.200"`)}</g>`;
const sbuffo = (x, y, a, b, rot) => metti(x, y, 1, `<ellipse rx="8.500" ry="9.500" fill="${a}"/>${p('M-3.500-8.600Q-6 0-3.500 8.600M3.500-8.600Q6 0 3.500 8.600M0-9.500v19', 'none', `stroke="${b}" stroke-width="2"`)}<ellipse rx="8.500" ry="9.500" fill="none"/>`, rot);
const T_FIGURE = {
  8: (s, { a, b, c, h }) => `${pavimento}${penna(T.n, 0.9, `
      ${p('M20.500 150L17.500 62h2.600L24 150z', '#a8743c')}${p('M18 66l-1-19 2.500-8L21 66zM18 61q-9-1-9-13 5 3 9 4zM20.500 61q6-1 6-7l-6 0z', '#dfe5ea')}
      ${p('M38 108h9l0 34h-8zM54 108h9l-2 34h-7z', T.c)}${p('M54 108h9l-2 34h-7z', c)}${p('M38 141h9.500v6H32q0-4 6-6zM53.500 141H61q7 2 7 6H53.500z', T.n)}
      ${p('M38 116h9v3.500h-9zM53.800 116h8.700v3.500h-8.700z', b)}
      ${p('M36 92q14-5 28 0 9 6 6 17-4 6-13 5l-7-6-7 6q-9 1-13-5-3-11 6-17z', a)}${p('M37 93l-3 19M42.500 92l-1 21M57.500 92l1 21M63 93l3 19', 'none', `stroke="${b}" stroke-width="2.200"`)}
      ${p('M36 60h28l1 30q-15 6-30 0z', a)}${p('M44 61h12l1 31q-7 2-14 0z', T.c)}${fila(4, i => p(`M44 ${66 + i * 6}l12 4m0-4l-12 4`, 'none', `stroke="${b}" stroke-width="1"`))}${p('M35 88q15 5 30 0v5q-15 5-30 0z', T.n)}
      ${p('M29 74q-5 8-6 14l5 3q7-6 9-14z', c)}${sbuffo(33, 68, a, b, 18)}${p('M69 74l8-6 5 4-10 12-8-4z', c)}${sbuffo(67, 68, a, b, -28)}
      ${p('M37 36q-3 13 0 20h7V34zM63 36q3 13 0 20h-7V34z', h)}`)}${mano(24, 91, T.n)}${metti(50, 43, 1.150, viso(T.n, { bocca: T.r }))}
    ${penna(T.n, 0.9, `${giro(1, () => fila(7, i => p(`M${36 + i * 4} 58q2 5 4 0z`, T.w)))}${p('M36 35q-3-13 14-14t14 14q-14-5-28 0z', a)}${p('M31 37q19-10 38 0l-2-5q-17-7-34 0z', T.n)}${p('M60 24Q66 10 80 14 76 25 63 29z', c)}`)}`,
  9: (s, { a, b, c, h }) => `${pavimento}${penna(T.n, 0.9, `
      ${p('M78 98q15 3 12 38-8-5-10-22z', '#cdbf9d')}${p('M66 118l8 9-3 19h-7l1-17-9-9zM38 118l-1 28h-7l0-29zM75 116l5 12 0 18h-7l1-17-7-9z', '#e6dcc6')}${p('M33 112l-13 5 2 13-6 1-3-17 18-11z', '#f6f0e2')}
      ${p('M27 98Q31 89 46 94h24q13 1 13 13t-12 13H42q-16 0-15-22z', '#f6f0e2')}${p('M29 113Q17 100 21 86l-10 7q-5 0-5-6l12-15 3-8 5 6q11 7 14 26z', '#f6f0e2')}${p('M25 69q15 4 17 26l-7 1Q34 82 22 73z', '#cdbf9d')}
      ${p('M40 92h34q8 14 6 40-10 6-19 1-9 5-19-1-6-18-2-40z', a)}${p('M41.500 126q9 7 19.500 1 10 5 19-1v6q-10 6-19 1-9 5-19-1z', b)}${p('M50 94q-5 18-3 34M61 94v34M70 94q5 16 4 35', 'none', `stroke="${b}" stroke-width="1.300"`)}`)}
    ${tondo(16.500, 80, 1.400, T.n)}${p('M7 89l4-2M19 86q0 12 25 8', 'none', `stroke="${T.r}" stroke-width="1.700"`)}${penna(T.n, 0.9, `
      ${p('M44 60h22l4 34q-14 5-28 0z', a)}${p('M50 61h11l2 34q-8 2-15 0z', T.c)}${p('M55.500 70v24M51 74l9 3M51 80l10 3M50 86l12 3', 'none', `stroke="${b}" stroke-width="1.200"`)}
      ${p('M39 74q-4 8-3 16l6 1 4-12z', c)}${sbuffo(42, 68, a, b, 14)}${p('M70 74l7-6 6 4-10 12-7-3z', c)}${sbuffo(69, 68, a, b, -28)}
      ${p('M41 36q-4 20-1 27 5 3 8-3V34zM69 36q4 20 1 27-5 3-8-3V34z', h)}${p('M46 58q9 7 18 0l-2-4H48z', '#f3cda4')}`)}${mano(39, 91, T.n)}${metti(55, 43, 1.150, viso(T.n, { bocca: T.r }))}
    ${penna(T.n, 0.9, `${p('M42 42Q39 22 55 21.500T68 42q-4-11-13-11T42 42z', h)}${p('M43 31l-2-12 7 6 7-9 7 9 7-6-2 12q-12-6-24 0z', T.g)}`)}${tondo(55, 16.500, 1.900, T.r)}${tondo(41, 19, 1.500, T.b)}${tondo(69, 19, 1.500, T.b)}${fila(5, i => tondo(47.500 + i * 3.800, 60 + [0, 1.800, 2.500, 1.800, 0][i], 1.200, T.w, `stroke="${T.n}" stroke-width=".5"`))}`,
  10: (s, { a, b, c, h }) => `${pavimento}${penna(T.n, 0.9, `
      ${p('M36 60Q18 66 12 143q8 5 17 3l8-60zM64 60q18 6 24 83-8 5-17 3L63 86z', a)}${p('M36 60Q28 80 29 146l-6 .5Q24 84 31 62zM64 60q8 20 7 86l6 .5Q76 84 69 62z', T.c)}
      ${p('M36 60h28l7 84q-21 5-42 0z', b)}${p('M45 62h10l4 84q-9 1-18 0z', c)}${p('M29.500 137q21 5 41 0l.7 7q-21 5-42 0z', T.g)}${p('M35 94q15 5 30 0l.6 5.500q-15.600 5-31.200 0z', T.n)}
      ${p('M28 74q-5 8-5 16l6 2q6-6 8-14z', T.c)}${sbuffo(32, 68, a, b, 18)}${p('M70 74l8-6 5 4-10 12-8-4z', T.c)}${sbuffo(68, 68, a, b, -28)}
      ${p('M22 128L23 52h2.600L26 128z', T.g)}${metti(24.300, 45, 0.55, giglio(T.g))}${p('M32 63q18 12 36 0l-3-8q-15-4-30 0z', T.c)}${p('M36 34h28v20q-14 5-28 0z', h)}`)}${mano(25, 90, T.n)}
    ${[[27, 78], [26, 94], [25.500, 110], [25.500, 126], [73, 78], [74, 94], [74.500, 110], [74.500, 126], [37, 62.500], [44, 66], [50, 67], [56, 66], [63, 62.500]].map(([x, y]) => p(`M${x} ${y - 2}l1.200 3.800h-2.400z`, T.n)).join('')}
    ${fila(4, i => metti(50, 78 + i * 16 + (i > 0 ? 6 : 0), 0.24, giglio(T.g)))}${fila(3, i => tondo(37.500 - i * 1.200, 108 + i * 11, 1.500, T.g) + tondo(62.500 + i * 1.200, 108 + i * 11, 1.500, T.g))}${metti(50, 43, 1.150, viso(T.n, { barba: h, bocca: T.r }))}
    ${penna(T.n, 0.9, `${p('M37 34q-2-17 13-18 15 1 13 18-13-5-26 0z', a)}${p('M36 35l-3-17 7.500 6L50 14l9.500 10L67 18l-3 17q-14-6-28 0z', T.g)}${p('M50 14V7M47 10h6', 'none', 'stroke-width="1.800"')}`)}${tondo(50, 27, 2.200, T.r)}${tondo(42, 29, 1.500, T.b)}${tondo(58, 29, 1.500, T.b)}`,
};
const tIndice = (s, r) => { const x = r === 10 ? 13 : 11.500, alone = r > 7 && T.c; return `${metti(x, 27.500, 0.42, tSeme(s, tInk(s), alone ? `stroke="${alone}" stroke-width="9" stroke-linejoin="round" paint-order="stroke"` : ''))}${testo(x, 18.500, r, 16, tInk(s), alone)}`; };
function toscana(c) {
  const s = suit(c), r = rank(c);
  const corpo = r === 1 ? tAsso(s) : r < 8 ? T_POSTI[r].map(([x, y], i) => metti(x, y, r < 4 ? 1.180 : r === 7 ? 0.88 : 0.96, tSeme(s), y > 83 ? 180 : 0)).join('') : `${T_FIGURE[r](s, T_ABITI[s])}${metti(83, 48, 0.86, tSeme(s))}${mano(81, 67, T.n)}`;
  return svg(`<rect width="100" height="164" rx="8" fill="${T.c}"/>${corpo}${tIndice(s, r)}${capovolta(tIndice(s, r))}`);
}
// Il dorso riprende le tarsie di marmo delle chiese fiorentine.
const tarsia = `<path d="M-14-14h28v28h-28z" fill="#f4ecdc"/><path d="M-12-12h24v24h-24z" fill="#24503f"/>${p('M0-11 11 0 0 11-11 0z', '#f4ecdc')}${p('M0-8 8 0 0 8-8 0z', '#b5483f')}${metti(0, 0, 0.36, giglio('#f4ecdc'))}`;
const tDorso = svg(`<rect width="100" height="164" rx="8" fill="${T.c}"/><rect x="5" y="5" width="90" height="154" rx="3" fill="#24503f"/>${fila(5, y => fila(3, x => metti(22 + x * 28, 26 + y * 28, 1, tarsia)))}<rect x="8" y="8" width="84" height="148" fill="none" stroke="#f4ecdc" stroke-width="1.200"/>`);
// Sulle targhe scure il nero sparirebbe: il segno sta su un gettone chiaro.
const tSegno = s => svg(`${tondo(0, 0, 18.500, T.c)}${gira('scale(.86)', tSeme(s))}`, '-19 -19 38 38');

const LATINI = ['denari', 'coppe', 'spade', 'bastoni'];
export const MAZZI = {
  piacentine: { id: 'piacentine', semi: LATINI, dorso: pDorso, fronte: piacentina, segno: s => svg(pSemi[s], '-21.500 -21.500 43 43') },
  siciliane: { id: 'siciliane', semi: LATINI, dorso: zDorso, fronte: siciliana, segno: s => svg(zSemi[s], '-19 -19 38 38') },
  toscane: { id: 'toscane', semi: ['quadri', 'cuori', 'picche', 'fiori'], dorso: tDorso, fronte: toscana, segno: tSegno },
};
