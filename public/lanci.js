// Quello che si tira al tavolo: disegni, volo e arrivo in faccia.
import { h } from './ui.js';
import { play as sound } from './sound.js';

const INK = '#2a1d14', P = (d, c, w = 2) => `<path d="${d}" fill="${c}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`, L = (d, c = INK, w = 2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const petali = Array.from({ length: 6 }, (_, i) => `<ellipse cx="24" cy="10" rx="5" ry="7" fill="#e8576a" stroke="${INK}" stroke-width="1.600" transform="rotate(${i * 60} 24 18)"/>`).join('');
// disegno: 48×48; macchia: il colore che resta in faccia; bene: se fa piacere (come in src/caratteri.js).
export const COSE = {
  pomodoro: { nome: 'Pomodoro', bene: false, suono: 'splat', macchia: '#cf3324', disegno: P('M24 13c13-5 20 3 20 13S35 44 24 44 4 36 4 26 11 8 24 13z', '#d63a2a') + P('M24 14l-8-5 7 1 1-7 3 7 7-2-6 6-4 5-3-4z', '#3f7d3a', 1.6) + L('M10 24q1-6 6-7', '#f59a8c', 3) },
  uovo: { nome: 'Uovo', bene: false, suono: 'splat', macchia: '#fdf6e3', disegno: P('M24 4c9 0 16 14 16 24a16 16 0 0 1-32 0C8 18 15 4 24 4z', '#fbeed6') + L('M14 24q1-8 6-13', '#fff', 3) },
  torta: { nome: 'Torta in faccia', bene: false, suono: 'splat', macchia: '#fffaf0', disegno: P('M5 28h38l-5 13H10z', '#d59a4e') + L('M14 30l2 10M24 30v10M34 30l-2 10', '#9a6428', 1.8) + P('M4 28q-1-7 7-7 1-8 9-6 5-6 11 0 8-1 7 6 8 0 6 7-20 4-40 0z', '#fffaf0') + P('M24 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8z', '#d2253a', 1.6) },
  scarpa: { nome: 'Scarpa', bene: false, suono: 'tonfo', disegno: P('M5 14q7 3 14 0l5 10 14 5q6 2 6 9H5z', '#7a4a26') + P('M3 37h42v5H3z', '#2f2622') + L('M20 22l7-3M23 27l7-3', '#fbf3df', 2.2) },
  caffe: { nome: 'Caffè', bene: true, suono: 'tazzina', disegno: P('M34 22h5q6 0 6 6t-8 6h-4', '#fbf3df') + P('M7 19h28v10q0 11-11 11h-6Q7 40 7 29z', '#fbf3df') + P('M10 19h22q-2 6-11 6t-11-6z', '#4a2a17', 1.4) + P('M3 41h36q-3 4-9 4H12q-6 0-9-4z', '#f0e2c0', 1.6) + L('M15 14q-3-4 0-7t0-5M26 14q-3-4 0-7t0-5', '#fff', 2.4) },
  fiore: { nome: 'Fiore', bene: true, suono: 'bacio', disegno: L('M24 20v25', '#3f7d3a', 4) + P('M24 38q-12 1-13-9 11 0 13 9z', '#4f9a48', 1.6) + petali + `<circle cx="24" cy="18" r="5.500" fill="#f2b91d" stroke="${INK}" stroke-width="1.600"/>` },
  bacio: { nome: 'Bacio', bene: true, suono: 'bacio', disegno: P('M3 22q8-13 15-11 4 0 6 4 2-4 6-4 7-2 15 11-7 17-21 17T3 22z', '#d2253a') + P('M9 22q8-3 15 0 7-3 15 0-6 6-15 6T9 22z', '#6d0f1c', 1.4) + L('M14 15q2-1 4 0', '#ff9aa8', 2.6) },
  applauso: { nome: 'Applauso', bene: true, suono: 'applauso', disegno: `<g transform="rotate(-14 24 24)">${P('M12 44V22q0-3 3-3t3 3V9q0-3 3-3t3 3v-2q0-3 3-3t3 3v4q0-3 3-3t3 3v20q0 12-12 12z', '#f0c79c')}${L('M24 9v13M30 11v11', INK, 1.4)}</g>` + L('M5 14l-3-4M9 9L8 4M42 12l4-4M44 19h4', '#f2b91d', 2.8) },
};
const svg = d => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${d}</svg>`)}`;
export const cosaUrl = k => svg(COSE[k].disegno);

// Una macchia con gli schizzi e le colature, sempre diversa.
function macchia(k) {
  const c = COSE[k].macchia, n = 11, r = () => Math.random();
  const p = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, d = i % 2 ? 12 + r() * 3 : 17 + r() * 6; return [24 + Math.cos(a) * d, 22 + Math.sin(a) * d]; });
  const mezzo = (a, b) => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
  const orlo = `M${mezzo(p[n - 1], p[0])}${p.map((x, i) => `Q${x[0].toFixed(1)} ${x[1].toFixed(1)} ${mezzo(x, p[(i + 1) % n])}`).join('')}z`;
  const cola = [15, 25, 33].map(x => `<rect x="${x}" y="26" width="${3 + r() * 2}" height="${10 + r() * 10}" rx="2.500" fill="${c}"/>`).join('');
  const dentro = k === 'uovo' ? `<circle cx="25" cy="22" r="7.500" fill="#f2b021" stroke="#d58d0c"/>` : k === 'pomodoro' ? `<g fill="#f6cf87">${[[18, 18], [29, 17], [24, 27], [31, 26], [16, 27]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.500" ry="2.300"/>`).join('')}</g>` : `<circle cx="29" cy="12" r="4" fill="#d2253a" stroke="${INK}"/>`;
  return svg(`${cola}<path d="${orlo}" fill="${c}" stroke="${INK}" stroke-opacity=".35" stroke-width="1"/>${dentro}`);
}

const calmo = matchMedia('(prefers-reduced-motion: reduce)');
const centro = el => { const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width }; };
// `volto(posto)` dà l'elemento con la faccia di chi sta lì: si chiede ogni volta, perché le targhe si ridisegnano.
export async function lancia(strato, volto, { da, a, cosa }) {
  const x = COSE[cosa], via = volto(da), dove = volto(a);
  if (!x || !via || !dove || document.hidden) return;
  const p = centro(via), q = centro(dove), base = strato.getBoundingClientRect(), k = Math.max(44, q.r * 1.05);
  const pezzo = (src, lato, cls) => { const el = h('img', { class: cls, src, alt: '', width: lato, height: lato, style: { left: `${q.x - base.left - lato / 2}px`, top: `${q.y - base.top - lato / 2}px` } }); strato.append(el); return el; };
  const fine = async (el, passi, opz) => { try { await el.animate(passi, { fill: 'forwards', ...opz }).finished; } catch { /* tavolo chiuso */ } el.remove(); };
  if (!calmo.matches) {
    const dx = p.x - q.x, dy = p.y - q.y, alto = Math.min(150, 50 + Math.hypot(dx, dy) * 0.25), giri = cosa === 'caffe' ? 0 : (x.bene ? 1 : 2) * 360 * (dx > 0 ? -1 : 1);
    const volo = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return { transform: `translate(${dx * (1 - t)}px, ${dy * (1 - t) - alto * 4 * t * (1 - t)}px) rotate(${giri * t}deg) scale(${0.75 + Math.sin(Math.PI * t) * 0.5 + t * 0.25})` }; });
    sound('lancio');
    await fine(pezzo(cosaUrl(cosa), k * 0.8, ''), volo, { duration: 420 + Math.hypot(dx, dy) * 0.45, easing: 'linear' });
  }
  if (!strato.isConnected) return;
  sound(x.suono);
  (volto(a) ?? dove).animate(x.bene ? [{ scale: 1 }, { scale: 1.18 }, { scale: 1 }] : [0, -7, 6, -4, 3, 0].map(i => ({ translate: `${i}px 0`, rotate: `${i}deg` })), { duration: x.bene ? 500 : 420 });
  if (x.macchia) return fine(pezzo(macchia(cosa), k * 1.35, ''), [{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1.12)', opacity: 1, offset: 0.06 }, { transform: 'scale(1)', opacity: 1, offset: 0.1 }, { transform: 'translateY(4px)', opacity: 1, offset: 0.75 }, { transform: 'translateY(12px)', opacity: 0 }], { duration: 2800 });
  if (!x.bene) return fine(pezzo(cosaUrl(cosa), k * 0.8, ''), [{ transform: 'none', opacity: 1 }, { transform: 'translate(14px, -26px) rotate(120deg)', opacity: 1, offset: 0.35 }, { transform: 'translate(34px, 90px) rotate(300deg)', opacity: 0 }], { duration: 750, easing: 'ease-in' });
  // Le cose belle si aprono a ventaglio attorno alla faccia.
  await Promise.all(Array.from({ length: 6 }, (_, i) => {
    const an = (i / 6) * Math.PI * 2 - Math.PI / 2, d = k * (0.75 + Math.random() * 0.35);
    return fine(pezzo(cosaUrl(cosa), k * 0.42, ''), [{ transform: 'scale(.2)', opacity: 1 }, { transform: `translate(${Math.cos(an) * d}px, ${Math.sin(an) * d}px) scale(1.1)`, opacity: 1, offset: 0.45 }, { transform: `translate(${Math.cos(an) * d}px, ${Math.sin(an) * d - 22}px) scale(.9)`, opacity: 0 }], { duration: 1500, delay: i * 45, easing: 'ease-out' });
  }));
}
