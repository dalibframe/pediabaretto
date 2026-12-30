// I disegni dei panni e del marmo, generati una volta sola: legno, venature, damasco, formica.
// I colori stanno in aspetto.css; qui ci sono solo le trame, con un caso sempre uguale a sé stesso.
import { svg } from './cards.js';

const caso = seme => () => { seme = (seme * 16807) % 2147483647; return seme / 2147483647; };
const fila = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const n = x => +x.toFixed(1);

// Assi di legno che si ripetono senza giunte: ogni vena finisce all'altezza a cui comincia.
function assi() {
  const r = caso(77), W = 720, A = 92, tinte = ['#8f5d34', '#85552f', '#98653a', '#7f512c'];
  return svg(fila(4, i => {
    const y = i * A, taglio = 90 + r() * 540, nodo = i % 2 ? { x: 60 + r() * 600, y: y + 28 + r() * 36 } : null;
    const vene = fila(9, k => {
      const v = y + 7 + k * 9.6 + r() * 3, d = () => n(v + (r() - 0.5) * 13);
      return `<path d="M0 ${n(v)}C120 ${d()} 200 ${d()} 340 ${n(v)}S600 ${d()} ${W} ${n(v)}" stroke="${r() > 0.35 ? '#5b3618' : '#b98350'}" stroke-opacity="${n(0.2 + r() * 0.3)}" stroke-width="${n(0.8 + r() * 1.6)}"/>`;
    });
    return `<rect y="${y}" width="${W}" height="${A}" fill="${tinte[i]}"/><g fill="none">${vene}${nodo ? fila(4, k => `<ellipse cx="${n(nodo.x)}" cy="${n(nodo.y)}" rx="${5 + k * 7}" ry="${2.5 + k * 3}" stroke="#4d2c12" stroke-opacity="${n(0.6 - k * 0.12)}" stroke-width="${n(2.4 - k * 0.4)}"/>`) : ''}
      <path d="M0 ${y + 1}h${W}M${n(taglio)} ${y}v${A}" stroke="#3a200d" stroke-width="2.4"/><path d="M0 ${y + 3}h${W}" stroke="#c4935f" stroke-opacity=".45"/></g>
      ${[-9, 9].map(d => [18, A - 16].map(q => `<circle cx="${n(taglio + d)}" cy="${y + q}" r="2.2" fill="#3a200d"/>`).join('')).join('')}`;
  }), `0 0 ${W} ${A * 4}`);
}

// Venature di marmo: scendono quasi dritte tutte da una parte, spezzate, con qualche ramo più sottile.
function vene(seme, W, H, quante, tinte, ombre = 9) {
  const r = caso(seme);
  const vena = (x, y, a, passi, w) => {
    let d = `M${n(x)} ${n(y)}`, rami = '';
    for (let i = 0; i < passi; i++) {
      const l = W * (0.02 + r() * 0.06), b = a + (r() - 0.5) * 1.1;
      x += Math.cos(b) * l; y += Math.sin(b) * l;
      d += `L${n(x)} ${n(y)}`;
      if (w > 0.8 && r() > 0.7) rami += vena(x, y, a + (r() > 0.5 ? 0.6 : -0.6), 6, w * 0.4);
    }
    return `<path d="${d}" stroke="${tinte[(r() * tinte.length) | 0]}" stroke-width="${n(w)}" stroke-opacity="${n(0.3 + r() * 0.4)}"/>${rami}`;
  };
  const nubi = fila(ombre, i => `<ellipse cx="${n(r() * W)}" cy="${n(r() * H)}" rx="${n(W * (0.12 + r() * 0.2))}" ry="${n(H * (0.08 + r() * 0.16))}" fill="url(#${i % 2 ? 'a' : 'b'})" transform="rotate(${n(-25 + r() * 15)} ${W / 2} ${H / 2})"/>`);
  return svg(`<radialGradient id="a"><stop stop-color="#fff" stop-opacity=".38"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><radialGradient id="b"><stop stop-color="#3d4a4e" stop-opacity=".26"/><stop offset="1" stop-color="#3d4a4e" stop-opacity="0"/></radialGradient>
    ${nubi}<g fill="none" stroke-linecap="round" stroke-linejoin="round">${fila(quante, i => vena(W * (-0.4 + (1.3 * i) / quante + r() * 0.1), -H * 0.05 + r() * H * 0.3, 0.65 + r() * 0.3, 26, (W / 700) * (0.5 + r() * 2.2)))}</g>`, `0 0 ${W} ${H}`);
}

// Damasco tono su tono, a file sfalsate.
const palma = '<path d="M0-30C9-20 13-12 9-2 18-9 26-6 24 3 22 11 12 12 5 7 7 16 5 24 0 31-5 24-7 16-5 7-12 12-22 11-24 3-26-6-18-9-9-2-13-12-9-20 0-30z"/><path d="M-15 24q15 18 30 0M-11-34q11-10 22 0" fill="none" stroke="#fff" stroke-width="2"/>';
const damasco = svg(`<g fill="#fff" fill-opacity=".085" stroke-opacity=".085">${[[45, 45], [0, 110], [90, 110], [0, -20], [90, -20]].map(([x, y]) => `<g transform="translate(${x} ${y})">${palma}</g>`).join('')}</g>`, '0 0 90 130');

const stelle = svg(`<g fill="#e2b04f">${[16, 48].map(x => `<path transform="translate(${x} ${x})" d="M0-5.500Q.7-.7 5.500 0 .7.7 0 5.500-.7.7-5.500 0-.7-.7 0-5.500z" fill-opacity=".5"/>`).join('')}<g fill-opacity=".32"><circle cx="48" cy="16" r="1.3"/><circle cx="16" cy="48" r="1.3"/></g></g>`, '0 0 64 64');

// La formica dei tavolini anni Cinquanta: boomerang e stelline.
const boomerang = 'M-21 11Q-12-5-3-13 0-16 3-13 12-5 21 11 23 18 16 16 7 7 0 6-7 7-16 16-23 18-21 11z';
const formica = svg(`${[[34, 36, 0, '#f7efd9'], [122, 30, 130, '#e9785a'], [82, 84, 60, '#24615f'], [28, 126, 215, '#f2c14b'], [134, 122, 300, '#f7efd9']].map(([x, y, a, c]) => `<path d="${boomerang}" fill="${c}" fill-opacity=".62" transform="translate(${x} ${y}) rotate(${a})"/>`).join('')}
  <g stroke="#24615f" stroke-opacity=".55" stroke-width="1.7" stroke-linecap="round">${[[80, 26], [138, 74], [30, 82], [82, 138]].map(([x, y]) => `<path d="M${x - 6} ${y}h12M${x} ${y - 6}v12M${x - 4} ${y - 4}l8 8M${x + 4} ${y - 4}l-8 8"/>`).join('')}</g>`, '0 0 160 160');

export const TRAME = { notte: stelle, bordeaux: damasco, tavolaccio: assi(), marmo: vene(4242, 1200, 800, 11, ['#f6f8f6', '#5e6b70', '#808d91']), formica };
export const VENE = vene(91, 240, 240, 8, ['#8c9994', '#fff'], 0); // il grigio si vede sulle case chiare, il bianco su quelle scure
