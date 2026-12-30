// Le facce e i caratteri dei bot, come li vede chi gioca. Come si comportano sta in src/caratteri.js.
const INK = '#2a1d14', PELLE = '#f0c79c', ROSA = '#c33b2b';
const tratto = (d, w = 2.4, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const pieno = (d, c, w = 2.2) => `<path d="${d}" fill="${c}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`;
const tondo = (x, y, r, c, w = 2.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${INK}" stroke-width="${w}"/>`;
const occhi = (y = 48, r = 2.6) => `<circle cx="40" cy="${y}" r="${r}" fill="${INK}"/><circle cx="60" cy="${y}" r="${r}" fill="${INK}"/>`;
const guance = (y = 57, o = 0.32) => `<ellipse cx="33" cy="${y}" rx="5" ry="3.6" fill="${ROSA}" opacity="${o}"/><ellipse cx="67" cy="${y}" rx="5" ry="3.6" fill="${ROSA}" opacity="${o}"/>`;
const testa = (pelle = PELLE, orecchie = true) => `${orecchie ? tondo(26, 51, 5, pelle) + tondo(74, 51, 5, pelle) : ''}<path d="M26 44q0-22 24-22t24 22v9q0 23-24 23T26 53z" fill="${pelle}" stroke="${INK}" stroke-width="2.2"/>`;
const busto = (c, sotto = '') => `${pieno('M8 104q2-25 28-28l14 7 14-7q26 3 28 28z', c)}${sotto}`;

export const VOLTI = {
  'Zio Peppe': { tipo: 'il veterano', motto: 'Gioca dal ’62 e ve lo racconta.', sfondo: '#cfe0b8', disegno: // coppola e baffi bianchi
    busto('#6b4a2b', pieno('M40 78l10 8 10-8-2 24H42z', '#fbf3df')) + testa() + pieno('M26 52q-4-10 1-15l4 1v13zM74 52q4-10-1-15l-4 1v13z', '#f4f0e6') + occhi(49) + tratto('M35 41q5-3 9 0M56 41q4-3 9 0', 3.4, '#f4f0e6') + tratto('M33 54q4 2 8 0M59 54q4 2 8 0', 1.4)
    + pieno('M46 48q4-3 8 0l1 8q-5 4-10 0z', '#e6b384', 1.6) + pieno('M50 59q-7-4-17 5 9 5 17 0 8 5 17 0-10-9-17-5z', '#f4f0e6') + pieno('M20 37q2-20 30-20 29 0 31 17l6 5q-3 4-10 2-26-8-52 0-6 1-5-4z', '#7d7461') + tratto('M36 20l-3 14M52 17v14M67 21l3 13', 1.2, '#5a5243') },
  'Nonna Pina': { tipo: 'la prudente', motto: 'Non rischia niente e vi trova sciupati.', sfondo: '#f2c4b4', disegno: // crocchia e scialle
    tondo(50, 15, 11, '#dcd8d0') + busto('#7a5a8c', pieno('M30 79q20 14 40 0l5 6q-25 18-50 0z', '#e7dcef')) + testa() + pieno('M25 47q-3-28 25-28t25 28q-6-3-10-14-15 6-30 0-4 11-10 14z', '#dcd8d0') + tratto('M34 26q15 6 32 0', 1.2, '#a8a39a')
    + guance(60, 0.45) + `<g fill="#fff" fill-opacity=".45" stroke="${INK}" stroke-width="2"><circle cx="39" cy="50" r="8"/><circle cx="61" cy="50" r="8"/></g>` + tratto('M47 49q3-2 6 0M31 49l-5-2M69 49l5-2', 2) + tratto('M36 51q3-4 6 0M58 51q3-4 6 0') + tratto('M42 65q8 7 16 0', 2.4, ROSA) },
  'Don Ciccio': { tipo: 'lo sbruffone', motto: 'Rischia tutto, sempre, e la chiama strategia.', sfondo: '#f3d9a0', disegno: // borsalino, baffetti, dente d'oro
    busto('#f7f1e1', pieno('M42 79l8 6 8-6 4 25H38z', '#a5281d') + pieno('M34 78l-6 12 14 14 6-19zM66 78l6 12-14 14-6-19z', '#f7f1e1')) + testa('#e4b184') + tratto('M34 45l10 1M56 43l10-4', 3.2) + occhi(50) + tratto('M35 46q5-2 9 1', 1.4) + tratto('M50 49l-3 8h5', 2)
    + pieno('M50 60q-5-3-12 1 7 3 12 1 5 2 12-1-7-4-12-1z', INK, 1) + pieno('M41 65q10 3 19-2-2 9-10 9-6 0-9-7z', '#fff', 1.8) + `<path d="M46 66.500h4v3.500h-4z" fill="#e2a52f"/>` + pieno('M14 34q36 13 72-2-2 9-9 11-27 7-56 1-6-3-7-10z', '#2f2a35') + pieno('M27 36q0-25 14-26 9 5 18 0 14 1 15 25-22 7-47 1z', '#2f2a35') + tratto('M27.500 31q23 7 46 0', 5, '#c33b2b') },
  'La Marisa': { tipo: 'la pettegola', motto: 'Sa tutto di tutti, anche le vostre carte. Quasi.', sfondo: '#bcd6de', disegno: // cotonatura rossa e orecchini
    pieno('M20 66Q8 50 17 36 16 10 50 8t33 28q9 14-3 30-6 8-14 2H34q-8 6-14-2z', '#b5432a') + busto('#1f7a78', tratto('M36 80q14 12 28 0', 4, '#fbf3df')) + testa(PELLE, false) + pieno('M26 48q-3-24 16-27 22-4 31 10 3 7 1 17-6-8-8-14-16 4-28-1-8 5-12 15z', '#b5432a')
    + pieno('M33 48q7-7 14 0-7 5-14 0zM53 48q7-7 14 0-7 5-14 0z', '#fff', 1.8) + occhi(48, 2.5) + tratto('M33 47l-4-3M67 47l4-3', 2) + tratto('M33 39q6-4 12-1M55 38q6-3 12 1', 2) + guance(58, 0.4) + pieno('M42 64q4-4 8-1 4-3 8 1-3 8-8 8t-8-8z', '#d2253a', 1.6) + `<circle cx="59" cy="59" r="1.200" fill="${INK}"/>` + tondo(24, 65, 4.5, '#e2a52f') + tondo(76, 65, 4.5, '#e2a52f') },
  'Il Geometra': { tipo: 'il pignolo', motto: 'Misura due volte e gioca una.', sfondo: '#f6cf87', disegno: // caschetto da cantiere e matita
    busto('#5c7f9e', pieno('M36 78l14 9 14-9 4 6-13 11-5-7-5 7-13-11z', '#fbf3df')) + testa() + `<g fill="#dff0f5" fill-opacity=".55" stroke="${INK}" stroke-width="2.400"><path d="M31 44h15v11H31zM54 44h15v11H54z"/></g>` + tratto('M46 48h8M31 47l-5-1M69 47l5-1') + occhi(49, 2.3) + tratto('M50 53v6h-3', 1.8) + tratto('M43 67h14') + tratto('M33 39l11-1M56 38l11 1', 2.6)
    + pieno('M24 34q1-22 26-22t26 22z', '#f2b91d') + pieno('M44 13q6-3 12 0v21H44z', '#f9d04b') + pieno('M17 33h66v6H17z', '#f2b91d') + `<g transform="rotate(-62 80 54)">${pieno('M66 51h20v5H66z', '#c33b2b', 1.6)}${pieno('M86 51l7 2.500-7 2.500z', '#f0c79c', 1.6)}</g>` },
  'Il Ragioniere': { tipo: 'il contabile', motto: 'Conta le carte, i punti e i centesimi.', sfondo: '#d9d2e6', disegno: // riporto, visiera verde, cravatta
    busto('#4a4e5c', pieno('M37 78l13 8 13-8-4 26H41z', '#fbf3df') + pieno('M46 85h8l-1 6 3 13H44l3-13z', '#27568b')) + testa() + tratto('M27 40q1-8 6-12M73 40q-1-8-6-12', 5, '#4b3a2c') + tratto('M31 25q20-9 38 2M33 22q18-7 33 1', 1.6, '#4b3a2c') + pieno('M22 41q28-15 56 0l3 6q-31-11-62 0z', '#3f7d3a') + tratto('M26 37q24-11 48 0', 2.6)
    + tondo(40, 53, 6.5, '#fff', 2) + tondo(60, 53, 6.5, '#fff', 2) + tratto('M46.500 52q3.500-2 7 0', 2) + occhi(54, 2.2) + tratto('M44 67q6-2 12 1') + tratto('M50 58v3', 1.8) },
  'Compare Turi': { tipo: 'il fumantino', motto: 'Buono come il pane, finché non perde.', sfondo: '#f0b39c', disegno: // barba nera, faccia rossa, fumo dalle orecchie
    busto('#fbf3df', tratto('M20 88l12 12M33 80l14 20M67 80l-14 20M80 88l-12 12', 3, '#c33b2b')) + testa('#e58f6a') + pieno('M25 48q0 32 25 34 25-2 25-34-5 9-13 9-12-5-24 0-8 0-13-9z', '#2b211c') + pieno('M41 63q9-6 18 0-1 8-9 8t-9-8z', '#fff', 1.8) + tratto('M42 65.500h16M46 63v6M50 62v8M54 63v6', 1.2)
    + pieno('M25 42q-3-23 25-24 28 1 25 24-7-8-9-13-16 4-32 0-2 5-9 13z', '#2b211c') + occhi(49) + tratto('M32 39l13 5M68 39l-13 5', 4.4) + tratto('M50 47q-5 7-3 9h6', 2) + `<g fill="#fbf3df" stroke="${INK}" stroke-width="1.600"><path d="M20 50q-9 2-9-6-7-1-4-8 3-5 8-2 6-3 8 3 4 5-3 13zM80 50q9 2 9-6 7-1 4-8-3-5-8-2-6-3-8 3-4 5 3 13z"/></g>` },
  'Suor Letizia': { tipo: 'la santa', motto: 'Prega per voi, poi vi prende tutto.', sfondo: '#cbdcf0', disegno: // velo, soggolo e aureola
    `<ellipse cx="50" cy="9" rx="20" ry="5" fill="none" stroke="#e2a52f" stroke-width="4"/>` + pieno('M14 104q2-24 8-42-3-46 28-46t28 46q6 18 8 42z', '#2f3645') + pieno('M24 52q0-27 26-27t26 27q2 34-26 36-28-2-26-36z', '#fbf3df') + `<path d="M31 51q0-18 19-18t19 18q0 24-19 24T31 51z" fill="${PELLE}" stroke="${INK}" stroke-width="2.200"/>`
    + tratto('M36 51q4-5 8 0M56 51q4-5 8 0') + tratto('M36 43q4-2 7 0M57 41q4-3 7-1', 1.8) + guance(58, 0.42) + tratto('M50 52v5h-2', 1.6) + tratto('M43 64q8 5 15-1', 2.4, ROSA) + pieno('M48 88h4v5h5v4h-5v8h-4v-8h-5v-4h5z', '#e2a52f', 1.4) },
};

const pronte = new Map();
export function voltoUrl(nome) {
  if (!pronte.has(nome)) pronte.set(nome, `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="${VOLTI[nome].sfondo}"/>${VOLTI[nome].disegno}</svg>`)}`);
  return pronte.get(nome);
}
