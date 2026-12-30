// Il mazzo del baretto: 40 carte disegnate in SVG, sullo stile delle napoletane.
// Gli altri mazzi stanno in mazzi.js e si scelgono da aspetto.js: qui c'è quello in uso.
export const SUITS = ['denari', 'coppe', 'spade', 'bastoni'];
export const suit = c => (c / 10) | 0;
export const rank = c => (c % 10) + 1;
const RANKS = ['', 'Asso', 'Due', 'Tre', 'Quattro', 'Cinque', 'Sei', 'Sette', 'Fante', 'Cavallo', 'Re'];
export const cardName = c => `${RANKS[rank(c)]} di ${SUITS[suit(c)]}`;

const RED = '#c33b2b', GOLD = '#e2a52f', BLUE = '#27568b', GREEN = '#3f7d3a', TEAL = '#1f7a78', INK = '#2a1d14', CREAM = '#fbf3df', SKIN = '#f0c79c', BROWN = '#8a5a2b';

// Simboli dei semi, centrati in 0,0 e alti circa 30.
const petals = (n, r, fill, rx = 2.6, ry = 5) => Array.from({ length: n }, (_, i) => `<ellipse cy="${-r}" rx="${rx}" ry="${ry}" fill="${fill}" transform="rotate(${(360 / n) * i})"/>`).join('');
const PIP = [
  `<circle r="14" fill="${GOLD}" stroke="${INK}" stroke-width="1.3"/><circle r="11" fill="none" stroke="${INK}" stroke-width=".7"/>${petals(8, 6, RED, 1.9, 3.6)}<circle r="3" fill="${BLUE}" stroke="${CREAM}" stroke-width=".9"/>`,
  `<g stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"><path d="M-7 14h14l-2.5-4h-9z" fill="${BLUE}"/><path d="M-2 4h4v6h-4z" fill="${GOLD}"/><path d="M-11-9C-11 1-6 5.500 0 5.500S11 1 11-9z" fill="${RED}"/><path d="M-12-13h24v4.500h-24z" fill="${GOLD}"/></g><path d="M-8.500-4.500q8.500 5 17 0" fill="none" stroke="${GOLD}" stroke-width="1.700"/><circle cy="1.600" r="1.500" fill="${GOLD}"/>`,
  `<g stroke="${INK}" stroke-width="1.100" stroke-linejoin="round"><path d="M0-17 3.600-11V7h-7.200v-18z" fill="#8fb7d4"/><path d="M-9 5.500h18v3.800h-18z" fill="${GOLD}"/><path d="M-2 9.300h4v5h-4z" fill="${RED}"/><circle cy="15.500" r="2.400" fill="${GOLD}"/></g><path d="M0-13V5" stroke="${BLUE}" stroke-width="1"/>`,
  `<g stroke="${INK}" stroke-width="1.100" stroke-linejoin="round"><path d="M-2.600 16C-3 6-6-3-6-10c0-5 3-7 6-7s6 2 6 7C6-3 3 6 2.600 16z" fill="${GREEN}"/><path d="M-5.200-5-9-8.500M5-3 9-6.500M-4 3-7 1" stroke-width="2.200" stroke-linecap="round"/><path d="M-3.300 11.500h6.600V16h-6.600z" fill="${GOLD}"/></g><g fill="${GOLD}"><circle cx="-1.800" cy="-11" r="1.300"/><circle cx="2" cy="-6" r="1.300"/><circle cx="-1" cy="0" r="1.200"/></g>`,
];
const at = (x, y, s, k = 1, rot = 0) => `<g transform="translate(${x} ${y})${rot ? ` rotate(${rot})` : ''} scale(${k})">${PIP[s]}</g>`;

const SPOTS = {
  2: [[50, 46], [50, 118]], 3: [[50, 34], [50, 82], [50, 130]],
  4: [[29, 46], [71, 46], [29, 118], [71, 118]], 5: [[29, 42], [71, 42], [50, 82], [29, 122], [71, 122]],
  6: [[29, 36], [71, 36], [29, 82], [71, 82], [29, 128], [71, 128]],
  7: [[27, 34], [73, 34], [50, 58], [27, 84], [73, 84], [27, 131], [73, 131]],
};

const ACE = [
  `<g transform="translate(50 82)"><circle r="34" fill="${GOLD}" stroke="${INK}" stroke-width="1.600"/><circle r="29" fill="${CREAM}" stroke="${INK}"/>${petals(16, 24.500, BLUE, 1.700, 3.200)}<circle r="19" fill="${RED}" stroke="${INK}"/>${petals(8, 10.500, GOLD, 3.200, 7)}<circle r="5" fill="${BLUE}" stroke="${CREAM}" stroke-width="1.500"/></g><path d="M50 26v14M50 124v14" stroke="${RED}" stroke-width="2"/><circle cx="50" cy="24" r="3" fill="${BLUE}"/><circle cx="50" cy="140" r="3" fill="${BLUE}"/>`,
  `<path d="M24 60q-12-20 6-26M76 60q12-20-6-26" fill="none" stroke="${GREEN}" stroke-width="2.500"/><circle cx="31" cy="33" r="4" fill="${RED}"/><circle cx="69" cy="33" r="4" fill="${RED}"/>${at(50, 88, 1, 2.900)}`,
  `<path d="M28 122q-14-26 6-44M72 122q14-26-6-44" fill="none" stroke="${GREEN}" stroke-width="2.500"/><circle cx="35" cy="76" r="3.500" fill="${RED}"/><circle cx="65" cy="76" r="3.500" fill="${RED}"/>${at(50, 82, 2, 3.300)}`,
  `<path d="M26 58q-8 24 6 44M74 58q8 24-6 44" fill="none" stroke="${RED}" stroke-width="2"/><circle cx="26" cy="55" r="3.500" fill="${GOLD}" stroke="${INK}"/><circle cx="74" cy="55" r="3.500" fill="${GOLD}" stroke="${INK}"/>${at(50, 82, 3, 3.200)}`,
];

// Figure: a = colore principale, b = secondario, c = accento, h = capelli.
const DRESS = [
  { a: RED, b: BLUE, c: GOLD, h: '#5b3216' }, { a: BLUE, b: RED, c: GOLD, h: '#b5662a' },
  { a: TEAL, b: RED, c: GOLD, h: '#2f2622' }, { a: GREEN, b: GOLD, c: RED, h: '#7a4420' },
];
const face = (x, y, beard) => `<circle cx="${x}" cy="${y}" r="10.500" fill="${SKIN}" stroke="${INK}" stroke-width="1.100"/>
  ${beard ? `<path d="M${x - 10.500} ${y + 1}Q${x - 10} ${y + 17} ${x} ${y + 20}Q${x + 10} ${y + 17} ${x + 10.500} ${y + 1}Q${x + 5} ${y + 6} ${x} ${y + 4.500}Q${x - 5} ${y + 6} ${x - 10.500} ${y + 1}z" fill="${beard}" stroke="${INK}"/>` : `<circle cx="${x - 6}" cy="${y + 3.500}" r="1.800" fill="${RED}" opacity=".35"/><circle cx="${x + 6}" cy="${y + 3.500}" r="1.800" fill="${RED}" opacity=".35"/>`}
  <path d="M${x - 6} ${y - 4.500}h4M${x + 2} ${y - 4.500}h4" stroke="${INK}" stroke-width="1" stroke-linecap="round"/><circle cx="${x - 4}" cy="${y - 1.500}" r="1.250" fill="${INK}"/><circle cx="${x + 4}" cy="${y - 1.500}" r="1.250" fill="${INK}"/>
  <path d="M${x} ${y - 1}l-1.300 3.600h2" fill="none" stroke="${INK}" stroke-width=".8"/><path d="M${x - 2.800} ${y + (beard ? 8 : 6)}q2.800 1.800 5.600 0" fill="none" stroke="${beard ? CREAM : RED}" stroke-width="1.300" stroke-linecap="round"/>`;
const dots = (x1, x2, y, n, fill) => Array.from({ length: n }, (_, i) => `<circle cx="${x1 + ((x2 - x1) * i) / (n - 1)}" cy="${y}" r="1.500" fill="${fill}"/>`).join('');

const FIGURE = {
  8: (s, { a, b, c, h }) => `
    <g stroke="${INK}" stroke-width="1.100" stroke-linejoin="round">
      <path d="M38 108h10v36h-9z" fill="${b}"/><path d="M52 108h10l-1 36h-9z" fill="${c}"/>
      <path d="M31 147q1-6 8-6h9v6zM52 147v-6h9q7 0 8 6z" fill="${INK}"/>
      <path d="M36 64h28l7 48q-21 9-42 0z" fill="${a}"/><path d="M45 64h10l2 52q-7 1-14 0z" fill="${c}"/>
      <path d="M32 89q18 5 36 0l.7 5.500q-18.700 5-37.400 0z" fill="${b}"/>
      <path d="M37 64q-13 2-12 14t9 14l4-4q-6-5-4-11z" fill="${b}"/><circle cx="35" cy="91" r="3.300" fill="${SKIN}"/>
      <path d="M63 64q11-1 15 9l-6 5q-4-5-10-4z" fill="${b}"/><circle cx="77" cy="76.500" r="3.500" fill="${SKIN}"/>
      <path d="M41 63q9 7 18 0l-2-5H43z" fill="${CREAM}"/>
      <path d="M36.500 45q-1-15 13.500-15t13.500 15l1 13q-14 4-29 0z" fill="${h}"/>
    </g>${face(50, 46)}
    <g stroke="${INK}" stroke-width="1.100"><path d="M34 37q-1-12 17-12t15 10q-7 3.500-16 3-10 1-16-1z" fill="${a}"/><path d="M61 28q5-14 17-11-2 10-14 15z" fill="${c}"/></g><path d="M36 36q14 3 29-1" stroke="${c}" stroke-width="2" fill="none"/>
    ${at(80, 58, s, 1.050)}`,
  9: (s, { a, b, c, h }) => `
    <g stroke="${INK}" stroke-width="1.100" stroke-linejoin="round">
      <path d="M78 104q14 4 10 34-8-4-8-20z" fill="${h}"/>
      <path d="M70 118l8 10-3 19h-7l1-16-9-10zM58 120l3 27h-7l-5-25z" fill="#d9c3a0"/>
      <path d="M36 118l-2 29h-7l1-30zM32 112l-14 6 2 14-6 1-4-19 18-12z" fill="#efe0c4"/>
      <path d="M28 98Q32 90 46 96h24q13 1 13 13t-13 14H42q-16 0-18-14z" fill="#efe0c4"/>
      <path d="M29 114Q18 100 21 88l-11 6q-5-1-4-7l13-13 4-6 4 5q12 6 15 26z" fill="#efe0c4"/>
      <path d="M27 73q14 4 16 25l-6 1Q35 84 24 76z" fill="${h}"/>
      <path d="M42 95h26l3 21q-15 6-31 0z" fill="${b}"/>
    </g>${dots(43, 68, 114, 6, c)}<circle cx="17" cy="82" r="1.300" fill="${INK}"/><path d="M9 90l4-2M20 88q-2 14 24 16" stroke="${RED}" stroke-width="1.500" fill="none"/>
    <g stroke="${INK}" stroke-width="1.100" stroke-linejoin="round">
      <path d="M48 98h12l-2 24 1 7H46l3-9z" fill="${c}"/><path d="M45 128h14l-1 6H42q0-4 3-6z" fill="${INK}"/>
      <path d="M41 62h24l3 38q-14 5-28 0z" fill="${a}"/><path d="M41 88q13 4 26 0l.4 5q-13 4-27 0z" fill="${c}"/>
      <path d="M42 62q-9 4-9 14l3 14 5-2-1-11z" fill="${b}"/><circle cx="38" cy="90" r="3.200" fill="${SKIN}"/>
      <path d="M64 62q10-1 14 8l-6 5q-4-4-9-3z" fill="${b}"/><circle cx="77" cy="74" r="3.400" fill="${SKIN}"/>
      <path d="M44 61q9 6 18 0l-2-5H46z" fill="${CREAM}"/>
      <path d="M40 43q0-13 13-13t13 13v12q-13 4-26 0z" fill="${h}"/>
    </g>${face(53, 44)}
    <g stroke="${INK}" stroke-width="1.100" stroke-linejoin="round"><path d="M40 36l3-15q10-5 20 0l3 15q-13-5-26 0z" fill="${b}"/><path d="M36 38q17-9 34 0l-2-6q-15-6-30 0z" fill="${c}"/><path d="M43 21q-12-8-18 3 9 7 18 3z" fill="${CREAM}"/></g>
    ${at(80, 55, s, 1.050)}`,
  10: (s, { a, b, c, h }) => `
    <g stroke="${INK}" stroke-width="1.100" stroke-linejoin="round">
      <path d="M33 62Q50 54 67 62l15 83q-32 8-64 0z" fill="${a}"/>
      <path d="M40 64h20l9 83q-19 3-38 0z" fill="${b}"/><path d="M46 64h8l3 84h-14z" fill="${c}"/>
      <path d="M18 145q32 8 64 0l-1.500-8q-31 8-61 0z" fill="${CREAM}"/>
      <path d="M37 98q13 4 26 0l.8 6q-14 4-27.600 0z" fill="${INK}"/>
      <path d="M34 64q-12 5-12 19t10 15l5-5q-6-4-5-14z" fill="${a}"/><circle cx="35" cy="96" r="3.500" fill="${SKIN}"/>
      <path d="M65 63q11 1 15 11l-7 5q-4-6-9-6z" fill="${a}"/><circle cx="78" cy="78" r="3.700" fill="${SKIN}"/>
      <path d="M31 66q19-13 38 0l-3 8q-16-10-32 0z" fill="${CREAM}"/>
      <path d="M38 42h24v14H38z" fill="${h}"/>
    </g>${dots(24, 76, 143.500, 7, INK)}${dots(37, 63, 68, 5, INK)}${face(50, 45, h)}
    <g stroke="${INK}" stroke-width="1.100" stroke-linejoin="round"><path d="M37 38l-4-19 9 7 8-11 8 11 9-7-4 19q-13-4-26 0z" fill="${GOLD}"/></g>${dots(41, 59, 33, 4, RED)}<circle cx="50" cy="14" r="2.200" fill="${RED}" stroke="${INK}"/><circle cx="33" cy="18" r="1.800" fill="${BLUE}" stroke="${INK}"/><circle cx="67" cy="18" r="1.800" fill="${BLUE}" stroke="${INK}"/>
    ${at(81, 58, s, 1.050)}`,
};

export const svg = (inner, box = '0 0 100 164') => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${inner}</svg>`)}`;

function front(c) {
  const s = suit(c), r = rank(c);
  const body = r === 1 ? ACE[s] : r < 8 ? SPOTS[r].map(([x, y]) => at(x, y, s, r === 2 || r === 3 ? 1.250 : r === 7 ? 0.950 : 1.050)).join('') : FIGURE[r](s, DRESS[s]);
  const n = `<text x="${r === 10 ? 13 : 10.500}" y="17" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="14" fill="${INK}">${r}</text>`;
  return svg(`<rect width="100" height="164" rx="8" fill="${CREAM}"/><rect x="3.500" y="3.500" width="93" height="157" rx="5" fill="none" stroke="${INK}" stroke-opacity=".28"/>${body}${n}<g transform="rotate(180 50 82)">${n}</g>`);
}

const BACK = (() => {
  let d = '';
  for (let y = 0; y < 9; y++) for (let x = 0; x < 5; x++) d += `<g transform="translate(${18 + x * 16} ${18 + y * 16})"><path d="M0-7 7 0 0 7-7 0z" fill="${(x + y) % 2 ? CREAM : GOLD}"/><circle r="2" fill="${RED}"/></g>`;
  return svg(`<rect width="100" height="164" rx="8" fill="${CREAM}"/><rect x="5" y="5" width="90" height="154" rx="5" fill="${RED}"/>${d}<rect x="8" y="8" width="84" height="148" rx="3" fill="none" stroke="${CREAM}"/>`);
})();

const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
// Un mazzo: nomi dei semi, dorso, fronte di ogni carta e segno di ogni seme, già come indirizzi di immagini.
export const NAPOLETANE = { id: 'napoletane', semi: [...SUITS], dorso: BACK, fronte: front, segno: s => svg(PIP[s], '-19 -19 38 38') };
let mazzo = NAPOLETANE;
export function usaMazzo(m) { mazzo = m; SUITS.splice(0, 4, ...m.semi); } // i nomi cambiano per tutti quelli che usano SUITS
export const cardUrl = (c, m = mazzo) => (c < 0 ? m.dorso : memo(`${m.id}${c}`, () => m.fronte(c)));
export const suitUrl = (s, m = mazzo) => memo(`${m.id}s${s}`, () => m.segno(s));

// I ritratti dei giocatori sono le dodici figure delle napoletane, con qualunque mazzo.
export const AVATARS = 12;
export const avatarUrl = i => memo(`a${i}`, () => {
  const s = i % 4, r = 8 + ((i / 4) | 0), bg = ['#f3d9a0', '#f2c4b4', '#bcd6de', '#cfe0b8'][s];
  const box = r === 9 ? '29 14 48 48' : '26 14 48 48';
  return svg(`<rect width="100" height="164" fill="${bg}"/>${FIGURE[r](s, DRESS[s])}`, box);
});
