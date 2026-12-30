// Mattoncini dell'interfaccia. I testi passano sempre da textContent: niente HTML da altri giocatori.
import { avatarUrl, suitUrl, SUITS } from './cards.js';
import { VOLTI, voltoUrl } from './facce.js';

export function h(tag, props = {}, ...kids) {
  const [name, ...classes] = tag.split('.'), el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += ` ${v}`;
    else if (k === 'style') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k in el && k !== 'list' && k !== 'form') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter(x => x != null && x !== false).map(x => (x instanceof Node ? x : String(x))));
  return el;
}

export const avatar = (i, size = 40, cls = '') => h('span.avatar', { class: cls, 'aria-hidden': 'true', style: { width: `${size}px`, height: `${size}px`, 'background-image': `url("${avatarUrl(i ?? 0)}")` } });
// La faccia di chi sta a un posto: i bot hanno la loro.
export const volto = (s, size, cls = '') => { const el = avatar(s?.avatar, size, cls); if (s?.bot && VOLTI[s.name]) el.style.backgroundImage = `url("${voltoUrl(s.name)}")`; return el; };
export const suitIcon = (s, size = 18) => h('img', { src: suitUrl(s), width: size, height: size, alt: SUITS[s] });

// Icone a tratto, uguali su ogni sistema.
const ICONS = {
  chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.500 9q2 3 0 6M19 6.500q4 5.500 0 11"/>', mute: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9.500l5 5M22 9.500l-5 5"/>',
  radio: '<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M6 9l11-5M14.500 13H18M14.500 16.500H18"/><circle cx="8.500" cy="14.500" r="2.300"/>',
  aspetto: '<rect x="4" y="7" width="9.500" height="13.500" rx="1.500" transform="rotate(-9 9 14)"/><path d="M10.500 4.500l8.800 1.400-2.200 13.600-2-.3"/>',
  last: '<path d="M4 12a8 8 0 1 0 2.500-5.800M4 4v5h5"/>', exit: '<path d="M13 4H5v16h8M10 12h11M17 8l4 4-4 4"/>',
};
export const icon = name => h('img', { width: 23, height: 23, alt: '', src: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#fbf3df" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${ICONS[name]}</svg>`)}` });

const toasts = () => document.getElementById('toasts');
export function toast(content, { ms = 4000, cls = '' } = {}) {
  const el = h('div.toast', { class: cls }, content);
  toasts().append(el);
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 250); };
  if (ms) setTimeout(close, ms);
  return close;
}
export const oops = e => toast(e.message, { cls: 'bad' });

export function dialog(title, ...kids) {
  const d = h('dialog', { onclick: e => { if (e.target === d) d.close(); }, onclose: () => d.remove() },
    h('div.sheet', {}, h('header', {}, h('h2', { tabIndex: -1, autofocus: true }, title), h('button.x', { type: 'button', 'aria-label': 'Chiudi', onclick: () => d.close() }, '×')), kids));
  document.body.append(d);
  d.showModal();
  return d;
}

export const confirmBox = (title, body, yes) => new Promise(ok => {
  const d = dialog(title, h('p', {}, body), h('div.row.end', {},
    h('button.ghost', { type: 'button', onclick: () => d.close() }, 'No, resto'),
    h('button.primary', { type: 'button', onclick: () => { ok(true); d.close(); } }, yes)));
  d.addEventListener('close', () => ok(false));
});

// Scelta tra poche voci: radio veri, disegnati come gettoni.
export function choice(label, name, items, value, onpick) {
  return h('fieldset.choice', {}, h('legend', {}, label), items.map(([v, text]) => h('label', {},
    h('input', { type: 'radio', name, checked: v === value, onchange: () => onpick(v) }), h('span', {}, text))));
}
export const check = (label, hint, value, onpick) => h('label.check', {}, h('input', { type: 'checkbox', checked: value, onchange: e => onpick(e.target.checked) }), h('span', {}, h('b', {}, label), h('small', {}, hint)));

export async function copy(text) {
  try { await navigator.clipboard.writeText(text); } catch { // senza https gli appunti moderni non ci sono
    const a = h('textarea', { value: text, style: { position: 'fixed', opacity: 0 } });
    (document.querySelector('dialog[open]') ?? document.body).append(a);
    a.select();
    document.execCommand('copy');
    a.remove();
  }
  toast('Copiato');
}

export function when(ts) {
  const d = new Date(ts), days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(ts).setHours(0, 0, 0, 0)) / 864e5);
  const time = d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  return days <= 0 ? `oggi, ${time}` : days === 1 ? `ieri, ${time}` : d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: days > 300 ? 'numeric' : undefined });
}
export const signed = x => (x > 0 ? `+${x}` : `${x}`.replace('-', '−'));
export const GAMES = {
  briscola:  { name: 'Briscola',  players: [2, 3, 4], targets: [1, 2, 3],    target: 2,  unit: ['smazzata', 'smazzate'], card: 30, text: 'Carichi, tagli e segni al compagno' },
  scopa:     { name: 'Scopa',     players: [2, 3, 4], targets: [11, 16, 21], target: 11, unit: ['punto', 'punti'],       card: 6,  text: 'Settebello, primiera e tavola pulita' },
  tressette: { name: 'Tressette', players: [2, 4],    targets: [11, 21, 31], target: 21, unit: ['punto', 'punti'],       card: 22, text: 'Busso, striscio e volo' },
  trittico:  { name: 'Trittico',  players: [2, 4],    targets: [2],          target: 2,  unit: ['gioco', 'giochi'],      card: 19, text: 'Uno per gioco: chi ne vince due ha vinto' },
  scopone:   { name: 'Scopone',   players: [4],       targets: [11, 16, 21], target: 11, unit: ['punto', 'punti'],       card: 9,  text: 'Scientifico: dieci carte e memoria' },
  chiamata:  { name: 'Briscola chiamata', players: [5], targets: [3, 5, 10], target: 5,  unit: ['smazzata', 'smazzate'], card: 20, text: 'In cinque, con l’asta e il socio segreto' },
  dama:      { name: 'Dama',      players: [2],       targets: [1],          target: 1,  board: true, pieces: ['D', 'p'], text: 'Italiana: mangiare è obbligatorio' },
  scacchi:   { name: 'Scacchi',   players: [2],       targets: [1],          target: 1,  board: true, pieces: ['K', 'q'], text: 'Con l’orologio, o con calma' },
  biliardo:  { name: 'Biliardo',  players: [2],       targets: [1, 2, 3],    target: 1,  unit: ['partita', 'partite'], bilie: [3, 8, 11], text: 'All’americana: piene, mezze e la 8 per ultima' },
};
export const punti = scores => scores.map(x => (x === 0.5 ? '½' : `${x}`.replace('-', '−'))).join(scores.length > 4 ? ' · ' : ' a ');
export const goal = (game, target) => (GAMES[game].board || (game === 'biliardo' && target === 1) ? 'partita secca' : `${game === 'chiamata' ? 'in' : 'a'} ${target} ${GAMES[game].unit[target === 1 ? 0 : 1]}`);
