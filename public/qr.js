// QR code (modalità byte, correzione M, versioni 1-6: fino a 106 caratteri), per entrare dal telefono.
//             [codeword di correzione, blocchi, codeword dati per blocco]
const SPEC = [null, [10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27]];

const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function ecc(data, n) {
  let gen = [1];
  for (let i = 0; i < n; i++) {
    const next = Array(gen.length + 1).fill(0);
    gen.forEach((g, k) => { next[k] ^= g; next[k + 1] ^= mul(g, EXP[i]); });
    gen = next;
  }
  const r = [...data, ...Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const f = r[i];
    if (f) gen.forEach((g, k) => { r[i + k] ^= mul(g, f); });
  }
  return r.slice(data.length);
}

const MASKS = [
  (r, c) => (r + c) % 2 === 0, r => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
  (r, c) => ((r >> 1) + ((c / 3) | 0)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

export function qr(text) {
  const bytes = new TextEncoder().encode(text);
  const ver = SPEC.findIndex((s, i) => i && bytes.length <= s[1] * s[2] - 2);
  if (ver < 0) throw new Error('testo troppo lungo per il QR');
  const [en, blocks, dn] = SPEC[ver], size = 17 + 4 * ver, total = blocks * dn;

  let bits = '0100' + bytes.length.toString(2).padStart(8, '0');
  for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  bits += '0'.repeat(Math.min(4, total * 8 - bits.length));
  bits += '0'.repeat((8 - (bits.length % 8)) % 8);
  const data = bits.match(/.{8}/g).map(x => parseInt(x, 2));
  for (let i = 0; data.length < total; i++) data.push(i % 2 ? 0x11 : 0xec);

  const D = Array.from({ length: blocks }, (_, i) => data.slice(i * dn, (i + 1) * dn)), E = D.map(d => ecc(d, en));
  const stream = [];
  for (let i = 0; i < dn; i++) for (const d of D) stream.push(d[i]);
  for (let i = 0; i < en; i++) for (const e of E) stream.push(e[i]);

  const m = Array.from({ length: size }, () => Array(size).fill(false));
  const fixed = Array.from({ length: size }, () => Array(size).fill(false));
  const set = (r, c, v) => { if (r >= 0 && c >= 0 && r < size && c < size) { m[r][c] = !!v; fixed[r][c] = true; } };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [y, x] of [[0, 0], [0, size - 7], [size - 7, 0]]) {
    for (let r = -1; r < 8; r++) for (let c = -1; c < 8; c++) {
      const d = Math.max(Math.abs(r - 3), Math.abs(c - 3));
      set(y + r, x + c, d !== 2 && d !== 4);
    }
  }
  if (ver > 1) {
    const p = size - 7;
    for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) set(p + r, p + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  }
  const format = mask => {
    let d = mask << 10; // livello M = 00
    for (let i = 14; i >= 10; i--) if (d & (1 << i)) d ^= 0x537 << (i - 10);
    const f = ((mask << 10) | d) ^ 0x5412, bit = i => (f >> i) & 1;
    for (let i = 0; i < 15; i++) {
      if (i < 6) set(i, 8, bit(i)); else if (i < 8) set(i + 1, 8, bit(i)); else set(size - 15 + i, 8, bit(i));
      if (i < 8) set(8, size - 1 - i, bit(i)); else if (i < 9) set(8, 7, bit(i)); else set(8, 14 - i, bit(i));
    }
    set(size - 8, 8, true);
  };
  format(0);
  let k = 0;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right = 5;
    const up = ((size - 1 - right) >> 1) % 2 === (right < 6 ? 1 : 0);
    for (let i = 0; i < size; i++) for (const c of [right, right - 1]) {
      const r = up ? size - 1 - i : i;
      if (fixed[r][c]) continue;
      m[r][c] = k < stream.length * 8 && ((stream[k >> 3] >> (7 - (k & 7))) & 1) === 1;
      k++;
    }
  }
  const flip = f => { for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (!fixed[r][c] && f(r, c)) m[r][c] = !m[r][c]; };
  let best = 0, low = Infinity;
  MASKS.forEach((f, i) => { flip(f); format(i); const p = penalty(m); if (p < low) { low = p; best = i; } flip(f); });
  flip(MASKS[best]);
  format(best);
  return m;
}

function penalty(m) {
  const n = m.length;
  let p = 0, dark = 0;
  for (const get of [(a, b) => m[a][b], (a, b) => m[b][a]]) {
    for (let a = 0; a < n; a++) for (let b = 1, run = 1; b <= n; b++) {
      if (b < n && get(a, b) === get(a, b - 1)) run++;
      else { if (run >= 5) p += run - 2; run = 1; }
    }
  }
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (m[r][c]) dark++;
    if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) p += 3;
  }
  return p + Math.floor(Math.abs((dark * 100) / (n * n) - 50) / 5) * 10;
}

export function toSvg(text) {
  const m = qr(text), n = m.length + 8;
  let d = '';
  m.forEach((row, r) => row.forEach((v, c) => { if (v) d += `M${c + 4} ${r + 4}h1v1h-1z`; }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#1b2a24" d="${d}"/></svg>`;
}

// Mezzi blocchi: due righe del QR per ogni riga del terminale.
export function toTerminal(text) {
  const m = qr(text), n = m.length, at = (r, c) => r >= 0 && c >= 0 && r < n && c < n && m[r][c];
  const out = [];
  for (let r = -2; r < n + 2; r += 2) {
    let line = '';
    for (let c = -2; c < n + 2; c++) line += [' ', '▄', '▀', '█'][(at(r, c) ? 0 : 2) + (at(r + 1, c) ? 0 : 1)];
    out.push('  \x1b[97;40m' + line + '\x1b[0m');
  }
  return out.join('\n');
}
