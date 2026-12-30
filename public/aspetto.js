// L'aspetto del gioco: mazzo, panno e scacchiera. È una scelta di chi guarda: resta nel suo browser
// e vale subito, anche a partita in corso, perché si aggiornano le immagini che ci sono già.
import { ask } from './net.js';
import { h, dialog, icon } from './ui.js';
import { cardUrl, suitUrl, usaMazzo, NAPOLETANE, SUITS } from './cards.js';
import { MAZZI } from './mazzi.js';
import { TRAME, VENE } from './panni.js';
import { pieceUrl } from './pieces.js';

const CHIAVE = 'circolo.aspetto', html = document.documentElement;
// La prima voce di ogni gruppo è quella di partenza. `medaglia` è la medaglia di src/badges.js che apre la voce.
const GRUPPI = {
  mazzo: { titolo: 'Mazzo', voci: {
    napoletane: { nome: 'Napoletane', testo: 'Quelle di casa' },
    piacentine: { nome: 'Piacentine', testo: 'Figure a due teste' },
    siciliane: { nome: 'Siciliane', testo: 'Carretti, limoni e fichi d’India', medaglia: 'prima' },
    toscane: { nome: 'Toscane', testo: 'Quadri, cuori, picche e fiori', medaglia: 'tris' },
  } },
  panno: { titolo: 'Panno', voci: {
    verde: { nome: 'Verde', testo: 'Il classico' },
    notte: { nome: 'Blu notte', testo: 'Con le stelle' },
    tavolaccio: { nome: 'Tavolaccio', testo: 'Assi da osteria' },
    tovaglia: { nome: 'Tovaglia', testo: 'A quadri, da trattoria' },
    bordeaux: { nome: 'Bordeaux', testo: 'Damasco da circolo', medaglia: 'filotto' },
    marmo: { nome: 'Marmo', testo: 'Il tavolino del bar', medaglia: 'scope' },
    formica: { nome: 'Formica', testo: 'Come negli anni Cinquanta', medaglia: 'habitue' },
  } },
  scacchiera: { titolo: 'Scacchiera', voci: {
    legno: { nome: 'Legno', testo: 'Noce e acero' },
    torneo: { nome: 'Da torneo', testo: 'Verde e panna' },
    ardesia: { nome: 'Ardesia', testo: 'Grigio e blu' },
    marmo: { nome: 'Marmo', testo: 'Con il filo d’oro', medaglia: 'matto' },
  } },
};
const gruppi = Object.keys(GRUPPI), base = g => Object.keys(GRUPPI[g].voci)[0], mazzo = k => MAZZI[k] ?? NAPOLETANE;
const perGruppo = f => Object.fromEntries(gruppi.map(g => [g, f(g)]));

let io = null, uso = perGruppo(base);

// Quello che c'è in memoria può essere rovinato o di un'altra versione: ciò che non si riconosce torna di partenza.
function salvate() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(CHIAVE)); } catch { /* illeggibile: si riparte */ }
  return perGruppo(g => (Object.hasOwn(GRUPPI[g].voci, s?.[g]) ? s[g] : base(g)));
}

// Dà a un elemento (tutta la pagina o un'anteprima) i colori di una voce, con la trama se ce l'ha.
function vesti(el, g, k) {
  el.setAttribute(`data-${g}`, k);
  if (g === 'panno' && TRAME[k]) el.style.setProperty('--trama', `url("${TRAME[k]}")`);
  if (g === 'scacchiera' && k === 'marmo') el.style.setProperty('--vene', `url("${VENE}")`);
}

function applica(scelte) {
  const prima = uso;
  uso = scelte;
  for (const g of ['panno', 'scacchiera']) if (uso[g] === base(g)) html.removeAttribute(`data-${g}`); else vesti(html, g, uso[g]);
  if (prima.mazzo === uso.mazzo) return;
  const da = mazzo(prima.mazzo), a = mazzo(uso.mazzo), nuova = new Map(), nomi = new RegExp(`\\b(${da.semi.join('|')})\\b`, 'g');
  for (let c = -1; c < 40; c++) nuova.set(cardUrl(c, da), cardUrl(c, a));
  for (let s = 0; s < 4; s++) nuova.set(suitUrl(s, da), suitUrl(s, a));
  usaMazzo(a);
  const immagini = [...document.images].filter(i => nuova.has(i.src) && !i.closest('.a-fermo')), cambia = x => x.replace(nomi, n => a.semi[da.semi.indexOf(n)]);
  for (const img of immagini) { img.src = nuova.get(img.src); if (img.alt) img.alt = cambia(img.alt); }
  for (const el of document.querySelectorAll('.card, .pick button, .semi button')) if (el.ariaLabel) el.ariaLabel = cambia(el.ariaLabel);
  for (const el of document.querySelectorAll('[data-seme]')) el.textContent = nome(el.dataset.seme, 'grande' in el.dataset);
  dispatchEvent(new Event('aspetto')); // il panno riscrive briscola e asta
}

// Il nome di un seme dentro un testo: cambia da solo quando si cambia mazzo.
const nome = (s, grande) => (grande ? SUITS[s][0].toUpperCase() + SUITS[s].slice(1) : SUITS[s]);
export const seme = (s, grande = false) => h('span', { 'data-seme': s, 'data-grande': grande }, nome(s, grande));

const mie = async () => new Set((await ask('profile', { pid: io.me.id })).badges.map(b => b.key));
// Appena entrati si controlla che le voci chiuse siano davvero di chi gioca. La scelta salvata resta dov'è:
// sullo stesso computer può essere di qualcun altro, che quando torna la ritrova.
export function entra(state) {
  io = state;
  const s = salvate(), pid = state.me.id, serve = g => GRUPPI[g].voci[s[g]].medaglia;
  applica(s);
  if (gruppi.some(serve)) mie().then(m => { if (io.me?.id === pid) applica(perGruppo(g => (uso[g] === s[g] && serve(g) && !m.has(serve(g)) ? base(g) : uso[g]))); }).catch(() => {});
}

// ---------- il riquadro ----------
const LUCCHETTO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#fbf3df" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3M12 14.500v2"/></svg>')}`;
const POSIZIONE = { 6: 'r', 8: 'q', 9: 'k', 13: 'p', 14: 'N', 16: 'p', 19: 'P', 20: 'K' }; // un angolo di partita, sei case per quattro
const ANTEPRIME = {
  mazzo: k => h('span.a-mostra.a-fermo', {}, h('span.a-carte', {}, [0, 16, 29, -1].map(c => h('img', { src: cardUrl(c, mazzo(k)), alt: '' })))),
  panno: k => h('span.a-mostra.a-panno', {}, h('span.a-targa', {}, 'Tocca a te'), h('span.a-carte', {}, [39, 6].map(c => h('img', { src: cardUrl(c), alt: '' })))),
  scacchiera: () => h('span.a-mostra.a-scacchi', {}, h('span.legno', {}, h('span.campo', {}, Array.from({ length: 24 }, (_, i) => {
    const r = (i / 6) | 0, c = i % 6;
    return h('span.casa', { class: `${(r + c) % 2 ? 'nera' : 'chiara'}${i === 14 || i === 10 ? ' ultima' : ''}`, 'data-riga': c ? null : 4 - r, 'data-col': r === 3 ? 'abcdef'[c] : null },
      POSIZIONE[i] ? h('img', { src: pieceUrl('scacchi', POSIZIONE[i]), alt: '' }) : null);
  })))),
};

export function apri() {
  let medaglie = null; // finché non arrivano, le voci chiuse aspettano
  const corpo = h('div.a-gruppi'), d = dialog('Aspetto', h('p.muted', {}, 'Lo vedi solo tu, su questo browser. Cambia subito, anche a metà partita.'), corpo);
  d.classList.add('aspetto');
  const scegli = (g, k) => {
    applica({ ...uso, [g]: k });
    try { localStorage.setItem(CHIAVE, JSON.stringify({ ...salvate(), [g]: k })); } catch { /* memoria piena o vietata: vale per questa volta */ }
  };
  const voce = (g, k, v) => {
    const chiusa = !!v.medaglia && !medaglie?.has(v.medaglia) && uso[g] !== k, b = chiusa && medaglie && io.badges.find(x => x.key === v.medaglia), mostra = ANTEPRIME[g](k);
    if (g !== 'mazzo') vesti(mostra, g, k);
    if (chiusa) mostra.append(h('span.a-lucchetto', {}, h('img', { src: LUCCHETTO, width: 22, height: 22, alt: '' })));
    return h('label.a-voce', { class: chiusa ? 'a-chiuso' : null }, h('input', { type: 'radio', name: `a-${g}`, value: k, checked: uso[g] === k, disabled: chiusa, onchange: () => scegli(g, k) }), mostra,
      h('b', {}, v.nome), h('small', {}, b ? `Serve la medaglia «${b.name}»: ${b.text[0].toLowerCase()}${b.text.slice(1)}` : v.testo));
  };
  const disegna = () => {
    const fuoco = corpo.contains(document.activeElement) ? document.activeElement : null;
    corpo.replaceChildren(...gruppi.map(g => h('fieldset.a-gruppo', {}, h('legend', {}, GRUPPI[g].titolo), Object.entries(GRUPPI[g].voci).map(([k, v]) => voce(g, k, v)))));
    if (fuoco) corpo.querySelector(`input[name="${fuoco.name}"][value="${fuoco.value}"]`)?.focus();
  };
  disegna();
  mie().catch(() => new Set()).then(m => { medaglie = m; disegna(); });
}
export const bottone = () => h('button.a-bottone', { type: 'button', title: 'Aspetto', 'aria-label': 'Aspetto: mazzo, panno e scacchiera', onclick: apri }, icon('aspetto'));

applica(salvate());
