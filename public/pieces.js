// I pezzi di scacchi e dama, disegnati in SVG con i colori del mazzo.
// `p` è la lettera del pezzo: maiuscola per il Bianco, minuscola per il Nero.
const INK = '#2a1d14', CREAM = '#fbf3df', RED = '#c33b2b', GOLD = '#e2a52f';
const TINTE = [ // f = legno, o = ombra del legno, k = contorno, a = fasce, d = dettagli
  { f: CREAM, o: '#e6d3a8', k: INK, a: RED, d: INK },
  { f: '#46332a', o: '#2f211a', k: '#150d08', a: GOLD, d: '#f0d9a8' },
];
export const isWhite = p => p < 'a';

// Piede e fasce uguali per tutti: cambiano il corpo e la testa.
const piede = ({ f, o, a }) => `<path d="M21 91v-4q0-7 8-8h42q8 1 8 8v4z" fill="${f}"/><path d="M60 79h11q8 1 8 8v4H64q1-7-4-12z" fill="${o}" stroke="none"/><path d="M21 91v-4q0-7 8-8h42q8 1 8 8v4z" fill="none"/><rect x="29" y="72" width="42" height="8" rx="4" fill="${a}"/>`;
const fascia = (y, w, { a }) => `<rect x="${50 - w / 2}" y="${y}" width="${w}" height="7" rx="3.5" fill="${a}"/>`;
const corpo = (d, ombra, { f, o }) => `<path d="${d}" fill="${f}"/><path d="${ombra}" fill="${o}" stroke="none"/><path d="${d}" fill="none"/>`;

const SCACCHI = {
  P: t => `${corpo('M35 73q9-9 9-24h12q0 15 9 24z', 'M54 49h2q0 15 9 24h-9q-1-12-2-24z', t)}<circle cx="50" cy="33" r="13.5" fill="${t.f}"/><path d="M55 21.500a13 13 0 0 1-4 24.500q10-11 4-24.500z" fill="${t.o}" stroke="none"/><circle cx="50" cy="33" r="13.5" fill="none"/>${fascia(45, 27, t)}`,
  R: t => `${corpo('M33 73l4-34h26l4 34z', 'M57 39h6l4 34h-8z', t)}${corpo('M28 38V17h11v7h6v-7h10v7h6v-7h11v21q0 3-4 3H32q-4 0-4-3z', 'M64 17h8v21q0 3-4 3h-6q3-10 2-24z', t)}<path d="M42 73V60q0-7 8-7t8 7v13z" fill="${t.d}" stroke="none" opacity=".8"/>${fascia(38, 40, t)}`,
  N: t => `${corpo('M32 73c0-12 9-16 11-27-5 5-10 6-13 11-2 4-9 4-11-1-1-3-1-6 1-9l12-18c1-6 4-9 8-11l1-9 9 8c21 3 29 26 21 56z', 'M50 17c21 3 29 26 21 56h-9c8-26 5-46-12-56z', t)}
    <path d="M50 17q17 9 16 35" fill="none" stroke="${t.a}" stroke-width="4.500"/><circle cx="41" cy="33" r="3" fill="${t.d}" stroke="none"/><path d="M25 50l3 2" stroke="${t.d}" stroke-width="2.600"/><path d="M43 46q5-3 6-8" fill="none" stroke="${t.d}" stroke-width="2.400"/>`,
  B: t => `${corpo('M35 73q10-8 10-22h10q0 14 10 22z', 'M54 51h1q0 14 10 22h-9q0-12-2-22z', t)}${corpo('M50 17q17 13 15 27-2 8-15 8t-15-8q-2-14 15-27z', 'M50 17q17 13 15 27-2 8-15 8 14-14 0-35z', t)}<path d="M57 27 47 41" stroke="${t.d}" stroke-width="3.600"/><circle cx="50" cy="14" r="5" fill="${t.a}"/>${fascia(49, 30, t)}`,
  Q: t => `${corpo('M34 73q8-10 9-23h14q1 13 9 23z', 'M55 50h2q1 13 9 23h-9q0-12-2-23z', t)}${corpo('M24 24l12 13 3-21 11 18 11-18 3 21 12-13-9 28H33z', 'M61 16l3 21 12-13-9 28h-9q6-16 3-36z', t)}
    ${[[24, 23], [39, 14], [61, 14], [76, 23]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.500" fill="${t.a}"/>`).join('')}<circle cx="50" cy="30" r="4.500" fill="${t.a}"/>${fascia(49, 38, t)}`,
  K: t => `${corpo('M34 73q8-10 9-23h14q1 13 9 23z', 'M55 50h2q1 13 9 23h-9q0-12-2-23z', t)}<path d="M50 28V7M42 14h16" stroke="${t.k}" stroke-width="9.500"/><path d="M50 28V7M42 14h16" stroke="${t.a}" stroke-width="4"/>
    ${corpo('M34 52q-14-14-9-23 8-9 21 0l4 4 4-4q13-9 21 0 5 9-9 23z', 'M64 25q8 0 11 4 5 9-9 23h-8q12-13 6-27z', t)}<path d="M50 33v17" stroke="${t.d}" stroke-width="2.600"/>${fascia(49, 38, t)}`,
};

// Le pedine si guardano dall'alto, con lo spessore in basso.
const disco = (y, { f, o }) => `<path d="M12 ${y}v9a38 34 0 0 0 76 0v-9z" fill="${o}"/><path d="M27 ${y + 32}v6M42 ${y + 36.500}v6.500M58 ${y + 36.500}v6.500M73 ${y + 32}v6" stroke-width="2"/><ellipse cx="50" cy="${y}" rx="38" ry="34" fill="${f}"/>`;
const DAMA = {
  P: t => `${disco(47, t)}<ellipse cx="50" cy="47" rx="28" ry="24.500" fill="none" stroke="${t.a}" stroke-width="4"/><ellipse cx="50" cy="47" rx="16" ry="14" fill="${t.o}" stroke-width="2.200"/>`,
  D: t => `${disco(54, t)}${disco(40, t)}<ellipse cx="50" cy="40" rx="30" ry="26" fill="${t.a}" stroke-width="2.200"/><path d="M31 31l10 7 9-14 9 14 10-7-5 23H36z" fill="${t.a === RED ? CREAM : INK}" stroke-width="2.200"/>`,
};

const cache = new Map();
export function pieceUrl(game, p) {
  const k = game + p;
  if (!cache.has(k)) {
    const t = TINTE[isWhite(p) ? 0 : 1], draw = (game === 'dama' ? DAMA : SCACCHI)[p.toUpperCase()];
    cache.set(k, `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g stroke="${t.k}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">${game === 'dama' ? '' : piede(t)}${draw(t)}</g></svg>`)}`);
  }
  return cache.get(k);
}

const NOMI = {
  scacchi: { P: ['Pedone', 'o'], N: ['Cavallo', 'o'], B: ['Alfiere', 'o'], R: ['Torre', 'a'], Q: ['Donna', 'a'], K: ['Re', 'o'] },
  dama: { P: ['Pedina', 'a'], D: ['Dama', 'a'] },
};
export const pieceName = (game, p, colore = true) => {
  const [nome, fine] = NOMI[game][p.toUpperCase()];
  return colore ? `${nome} ${isWhite(p) ? `bianc${fine}` : `ner${fine}`}` : nome;
};
