// La radio. Le stazioni vengono da Radio Browser (api.radio-browser.info), l'elenco libero della comunità.
// Dal tavolo arriva solo l'identificativo di una stazione: l'indirizzo lo cerca ogni browser per conto suo.
import { ask } from './net.js';
import { h, icon, toast, dialog } from './ui.js';

// ---------- l'elenco ----------
const PORTE = ['all', 'de1', 'fi1'].map(x => `${x}.api.radio-browser.info`), HOST = /^[a-z0-9-]+\.api\.radio-browser\.info$/;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const TIPI = { MP3: 'audio/mpeg', AAC: 'audio/aac', 'AAC+': 'audio/aac', OGG: 'audio/ogg', OPUS: 'audio/ogg; codecs=opus', FLAC: 'audio/flac' };
const MUTO = 'Radio Browser non risponde: per la radio serve internet. Il gioco va avanti lo stesso.';
const GENERI = [['Italia', { countrycode: 'IT' }], ['Jazz', { tag: 'jazz' }], ['Lo-fi', { tag: 'lofi' }], ['Anni 80', { tag: '80s' }], ['Classica', { tag: 'classical' }], ['Rock', { tag: 'rock' }]];
let server = [];

async function chiedi(host, path, ms) {
  const r = await fetch(`https://${host}/json/${path}`, { signal: AbortSignal.timeout(ms), credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!r.ok) throw new Error(`risposta ${r.status}`);
  return r.json();
}
// Prima l'elenco dei server, poi uno a caso; se non risponde si passa al successivo.
async function api(path) {
  for (const p of server.length ? [] : PORTE) {
    try { server = [...new Set((await chiedi(p, 'servers', 5000)).map(s => s?.name))].filter(n => HOST.test(n)).sort(() => Math.random() - 0.5); } catch { continue; }
    if (server.length) break;
  }
  for (const s of server) {
    try {
      const r = await chiedi(s, path, 8000);
      if (Array.isArray(r)) return r;
    } catch { /* si prova il prossimo */ }
    server = [...server.filter(x => x !== s), s];
  }
  server = [];
  throw new Error(MUTO);
}

const pulito = x => [...String(x ?? '').replace(/\p{C}/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, 80).join('');
const paese = c => { try { return new Intl.DisplayNames('it', { type: 'region' }).of(c); } catch { return ''; } };
const suona = tipo => !!document.createElement('audio').canPlayType(tipo);
const sicuro = x => { try { const u = new URL(x); return u.protocol === 'https:' && !u.username && !/\.(m3u8?|pls|asx|xspf)$/i.test(u.pathname); } catch { return false; } };

// Tiene solo le stazioni che un <audio> normale sa suonare da una pagina sicura: in HTTPS, non guaste, niente HLS.
function stazioneDa(x) {
  const id = String(x?.stationuuid).toLowerCase(), tipo = Object.hasOwn(TIPI, x?.codec) && TIPI[x.codec];
  if (!UUID.test(id) || Number(x.hls) !== 0 || Number(x.lastcheckok) !== 1 || !sicuro(x.url_resolved) || !tipo || !suona(tipo)) return null;
  return { id, nome: pulito(x.name) || 'Radio senza nome', sotto: [paese(x.countrycode), x.bitrate > 0 && `${Number(x.bitrate)} kbps`].filter(Boolean).join(' · '), url: x.url_resolved };
}
export async function cerca(filtro) {
  const p = new URLSearchParams({ ...filtro, is_https: 'true', hidebroken: 'true', order: 'clickcount', reverse: 'true', limit: '100' }), visti = new Set();
  return (await api(`stations/search?${p}`)).map(stazioneDa).filter(s => s && !visti.has(s.url) && visti.add(s.url)).slice(0, 40);
}
export async function trova(id) {
  const [x] = await api(`stations/byuuid?uuids=${encodeURIComponent(id)}`), s = stazioneDa(x);
  if (!s) throw new Error(x ? 'Questa stazione al momento non si può ascoltare da qui.' : 'Questa stazione non è più nell’elenco.');
  return s;
}

// ---------- quello che ricorda il browser ----------
const CASSETTO = 'circolo.radio';
const ricordi = (() => {
  let r = {};
  try { r = JSON.parse(localStorage.getItem(CASSETTO)) ?? {}; } catch { /* si parte da capo */ }
  const buona = s => (UUID.test(s?.id) ? { id: s.id, nome: pulito(s.nome), sotto: pulito(s.sotto) } : null);
  return { volume: r.volume >= 0 && r.volume <= 1 ? r.volume : 0.5, preferite: (Array.isArray(r.preferite) ? r.preferite : []).map(buona).filter(Boolean).slice(0, 50), ultima: buona(r.ultima) };
})();
const ricorda = () => { try { localStorage.setItem(CASSETTO, JSON.stringify(ricordi)); } catch { /* niente memoria */ } };
const appunto = ({ id, nome, sotto }) => ({ id, nome, sotto });
const preferita = s => ricordi.preferite.some(x => x.id === s.id);
function segna(s) {
  ricordi.preferite = preferita(s) ? ricordi.preferite.filter(x => x.id !== s.id) : [appunto(s), ...ricordi.preferite].slice(0, 50);
  ricorda();
  aggiorna();
}

// ---------- l'audio: un solo elemento, che resta mentre si cambia pagina ----------
let audio, stazione = ricordi.ultima, stato = 'spenta', errore = '', giro = 0, attesa, bassa; // stato: spenta, carico, accesa, guasta
let segue = false; // sto ascoltando la radio del tavolo, e la seguo se cambia
const contate = new Set();

function apparecchio() {
  if (audio) return audio;
  audio = document.createElement('audio');
  audio.volume = ricordi.volume;
  audio.addEventListener('playing', () => { if (stato !== 'carico') return; clearTimeout(attesa); stato = 'accesa'; conta(); aggiorna(); });
  audio.addEventListener('waiting', () => { if (stato === 'accesa') { stato = 'carico'; pazienta('La stazione si è interrotta.'); aggiorna(); } });
  for (const ev of ['error', 'ended']) audio.addEventListener(ev, () => { if (stato === 'accesa' || stato === 'carico') guasto(stato === 'accesa' ? 'La stazione si è interrotta.' : 'Questa stazione non parte: prova con un’altra.'); });
  audio.addEventListener('pause', () => { if (stato === 'accesa' && audio.paused && !audio.ended) spegni(); }); // cuffie staccate, telefonata
  if ('mediaSession' in navigator) {
    for (const [a, fn] of [['play', () => stazione && accendi(stazione, segue)], ['pause', () => spegni()], ['stop', () => spegni()]]) try { navigator.mediaSession.setActionHandler(a, fn); } catch { /* azione non prevista */ }
  }
  return audio;
}
function zitto() { clearTimeout(attesa); audio.pause(); audio.removeAttribute('src'); audio.load(); }
const pazienta = msg => { clearTimeout(attesa); attesa = setTimeout(() => guasto(msg), 20000); };
function guasto(msg) { giro++; stato = 'guasta'; errore = msg; zitto(); aggiorna(); if (!pannello) toast(msg, { cls: 'bad' }); }

export async function accendi(s, conIlTavolo = false) {
  const mio = ++giro;
  apparecchio();
  stato = 'carico'; errore = ''; stazione = s; segue = conIlTavolo;
  zitto(); // il load() dentro al tocco è anche quello che su iPhone sblocca l'audio
  aggiorna();
  try {
    if (!s.url) s = await trova(s.id);
    if (mio !== giro) return;
    stazione = s;
    ricordi.ultima = appunto(s);
    ricorda();
    pazienta('Questa stazione non risponde: prova con un’altra.');
    audio.src = s.url;
    await audio.play();
  } catch (e) {
    if (mio !== giro) return;
    guasto(e.name === 'NotAllowedError' ? 'Il browser vuole un altro tocco: premi di nuovo Accendi.' : e instanceof DOMException ? 'Questa stazione non parte: prova con un’altra.' : e.message);
  }
}
export function spegni() {
  giro++; stato = 'spenta'; errore = ''; segue = false;
  if (audio) zitto();
  aggiorna();
}
// Radio Browser chiede di dirgli quando una stazione parte: è così che ordina le più ascoltate.
function conta() {
  if (!server.length || contate.has(stazione.id)) return;
  contate.add(stazione.id);
  chiedi(server[0], `url/${stazione.id}`, 8000).catch(() => {});
}
// Sotto gli effetti del gioco la radio si fa piccola per un attimo.
export function abbassa() {
  if (stato !== 'accesa') return;
  audio.volume = ricordi.volume * 0.35;
  clearTimeout(bassa);
  bassa = setTimeout(() => { audio.volume = ricordi.volume; }, 900);
}

// ---------- la radio del tavolo ----------
let posto = null, via = null; // il tavolo che ho davanti: { id, mio, radio }; `via` chiude l'avviso

export function tavolo(t, io) {
  const prima = posto?.id === t?.id ? posto : null;
  if (!t && !posto) return;
  posto = t ? { id: t.id, mio: t.owner === io, radio: t.radio } : null;
  if (!prima) segue = false;
  if (posto?.radio?.id !== prima?.radio?.id) {
    const r = posto?.radio;
    via?.();
    via = null;
    if (segue && r) { if (r.id !== stazione.id) accendi(r, true); if (!posto.mio) toast(`Al tavolo ora c’è ${r.nome}`); }
    else if (segue) { spegni(); if (!posto.mio) toast('La radio del tavolo è stata tolta'); }
    else if (r && posto.mio) segue = attiva() && stazione.id === r.id;
    else if (r) via = toast(h('div.r-avviso', {}, h('span', {}, `Al tavolo c’è ${r.nome}`), h('button.ghost', { type: 'button', onclick: () => { via?.(); via = null; accendi(r, true); } }, 'Ascolta')), { ms: 9000 });
  }
  aggiorna();
}
const attiva = () => stato === 'accesa' || stato === 'carico';
const manda = dati => ask('radio', dati).catch(e => { if (pannello) pannello.nota(e.message); else toast(e.message, { cls: 'bad' }); });

// ---------- pulsante e riquadro ----------
let pannello = null;
const inAttesa = () => !!posto?.radio && !posto.mio && !segue; // al tavolo c'è una radio che non ho acceso
function vesti(b) {
  const testo = attiva() ? `Radio: ${stazione.nome}` : inAttesa() ? `Radio: al tavolo c’è ${posto.radio.nome}` : 'Radio';
  b.classList.toggle('on', attiva());
  b.classList.toggle('nuova', inAttesa());
  b.title = testo;
  b.setAttribute('aria-label', testo);
}
export function bottone() {
  const b = h('button.radiobtn', { type: 'button', onclick: apri }, icon('radio'));
  vesti(b);
  return b;
}
function aggiorna() {
  document.querySelectorAll('.radiobtn').forEach(vesti);
  pannello?.disegna();
  if (!('mediaSession' in navigator) || !audio) return;
  navigator.mediaSession.metadata = attiva() ? new MediaMetadata({ title: stazione.nome, artist: 'PediaBaretto' }) : null;
  navigator.mediaSession.playbackState = attiva() ? 'playing' : 'none';
}

// Ridisegna una parte del riquadro senza perdere il fuoco di chi usa la tastiera.
function metti(el, ...kids) {
  const f = el.contains(document.activeElement) && document.activeElement.dataset.f;
  el.replaceChildren(...kids.flat().filter(Boolean));
  if (f) [...el.querySelectorAll('[data-f]')].find(x => x.dataset.f === f)?.focus();
}

export function apri() {
  if (pannello) return;
  const onda = h('div.r-onda', { role: 'status' }), comune = h('div.r-tavolo'), lista = h('div.r-lista'), nota = h('p.r-nota', { role: 'alert', hidden: true });
  const campo = h('input', { type: 'text', maxLength: 60, placeholder: 'Nome della radio', 'aria-label': 'Cerca una radio per nome', autocomplete: 'off', enterKeyHint: 'search' });
  const volume = h('input', { type: 'range', min: 0, max: 100, value: Math.round(ricordi.volume * 100), oninput: () => { ricordi.volume = volume.value / 100; apparecchio().volume = ricordi.volume; }, onchange: ricorda });
  const prova = document.createElement('audio');
  prova.volume = 0.5; // su iPhone il volume lo comandano solo i tasti
  const manopola = h('label.r-volume', {}, h('span', {}, 'Volume'), prova.volume === 0.5 ? volume : h('small', {}, 'usa i tasti del telefono'));
  let titolo = '', esito = null, turno = 0; // esito: null (preferite), 'cerco', un errore, un elenco

  const avvia = async (nome, filtro) => {
    const mio = ++turno;
    titolo = nome; esito = 'cerco';
    disegna();
    let r;
    try { r = await cerca(filtro); } catch (e) { r = e; }
    if (mio === turno) { esito = r; disegna(); lista.scrollTop = 0; }
  };
  const mostra = s => attiva() && stazione.id === s.id;
  const riga = s => h('li', { class: mostra(s) ? 'on' : null },
    h('button.r-voce', { type: 'button', 'data-f': `v${s.id}`, 'aria-pressed': String(mostra(s)), onclick: () => (mostra(s) ? spegni() : accendi(s)) }, h('b', {}, s.nome), h('small', {}, mostra(s) ? (stato === 'accesa' ? 'In onda' : 'Si accende…') : s.sotto)),
    stella(s, 's'));
  const stella = (s, p) => h('button.r-stella', { type: 'button', 'data-f': p + s.id, 'aria-pressed': String(preferita(s)), 'aria-label': `${preferita(s) ? 'Togli dalle' : 'Metti tra le'} preferite: ${s.nome}`, onclick: () => segna(s) }, preferita(s) ? '★' : '☆');

  function disegna() {
    metti(onda, stazione
      ? [h('div.r-chi', {}, h('small', {}, { spenta: 'Spenta', carico: 'Si accende…', accesa: segue ? 'In onda dal tavolo' : 'In onda', guasta: 'Non va' }[stato]), h('b', {}, stazione.nome)),
        stella(stazione, 'o'),
        h('button', { type: 'button', class: attiva() ? 'ghost' : 'primary', 'data-f': 'interruttore', onclick: () => (attiva() ? spegni() : accendi(stazione, stazione.id === posto?.radio?.id && segue)) }, attiva() ? 'Spegni' : 'Accendi')]
      : h('p.muted', {}, 'Scegli un genere o cerca una radio, poi toccala per accenderla.'));
    const r = posto?.radio, daMettere = posto?.mio && stato === 'accesa' && stazione.id !== r?.id;
    comune.hidden = !posto || (!r && !posto.mio);
    metti(comune, h('p', {}, r ? ['Al tavolo c’è ', h('b', {}, r.nome)] : daMettere ? 'La senti solo tu.' : 'Accendi una radio e potrai metterla per tutto il tavolo.'),
      r && !(segue && attiva()) && !daMettere ? h('button.ghost', { type: 'button', 'data-f': 'ascolta', onclick: () => accendi(r, true) }, 'Ascolta') : null,
      daMettere ? h('button.primary', { type: 'button', 'data-f': 'metti', onclick: () => { nota.hidden = true; manda({ stazione: stazione.id, nome: stazione.nome }); } }, r ? 'Cambia per tutti' : 'Metti per tutti') : null,
      r && posto.mio ? h('button.ghost', { type: 'button', 'data-f': 'togli', onclick: () => { nota.hidden = true; manda({ stazione: null }); } }, 'Togli') : null);
    if (stato === 'guasta') pannello.nota(errore); else if (nota.dataset.guasto) nota.hidden = true;
    const voci = esito ?? ricordi.preferite;
    metti(lista, h('div.r-testa', {}, h('h3', {}, esito === null ? 'Le tue preferite' : titolo), esito === null ? null : h('button.link', { type: 'button', onclick: () => { turno++; esito = null; campo.value = ''; disegna(); } }, 'Torna alle preferite')),
      esito === 'cerco' ? h('p.muted', { role: 'status' }, 'Cerco…')
        : esito instanceof Error ? h('p.r-nota', { role: 'alert' }, esito.message)
          : voci.length ? h('ul', {}, voci.map(riga)) : h('p.muted', {}, esito === null ? 'Ancora nessuna: tocca la stella accanto a una radio per ritrovarla qui.' : 'Nessuna radio trovata che si possa ascoltare da qui.'));
  }

  pannello = { disegna, nota: msg => { nota.textContent = msg; nota.hidden = false; nota.dataset.guasto = stato === 'guasta' ? '1' : ''; } };
  if (stato === 'guasta') { stato = 'spenta'; errore = ''; } // un guasto già visto non si ripete
  disegna();
  const d = dialog('Radio', onda, nota, manopola, comune,
    h('form.r-cerca', { onsubmit: e => { e.preventDefault(); const x = campo.value.trim(); if (x) avvia(`«${x}»`, { name: x }); } }, campo, h('button.primary', {}, 'Cerca')),
    h('div.chips', {}, GENERI.map(([nome, filtro]) => h('button', { type: 'button', onclick: () => avvia(nome, filtro) }, nome))),
    lista,
    h('small.muted', {}, 'Chi trasmette vede l’indirizzo di rete di chi ascolta. L’elenco è di Radio Browser, che riceve le ricerche ma non il tuo nome.'));
  d.classList.add('radio');
  d.addEventListener('close', () => { pannello = null; });
}
