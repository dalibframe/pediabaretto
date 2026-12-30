// Suoni generati al volo, senza file audio.
import { abbassa } from './radio.js';

let ctx, muted = localStorage.getItem('circolo.muto') === '1';
const audio = () => { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return ctx; };
addEventListener('pointerdown', () => audio(), { once: true });

export const isMuted = () => muted;
export const toggleMute = () => { muted = !muted; localStorage.setItem('circolo.muto', muted ? '1' : '0'); return muted; };

function noise(at, dur, freq, vol) {
  const a = audio(), buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8; g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination);
  src.start(a.currentTime + at);
}
function tone(at, freq, dur, vol = 0.12, type = 'triangle') {
  const a = audio(), o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + dur + 0.05);
}
const S = {
  card: () => noise(0, 0.09, 1900, 0.5),
  take: () => { noise(0, 0.12, 1200, 0.4); noise(0.07, 0.1, 1700, 0.3); },
  legno: () => { noise(0, 0.05, 900, 0.9); tone(0, 190, 0.08, 0.3, 'sine'); },
  mangia: () => { noise(0, 0.05, 700, 0.9); tone(0, 150, 0.09, 0.3, 'sine'); noise(0.09, 0.05, 1100, 0.7); tone(0.09, 220, 0.07, 0.25, 'sine'); },
  stecca: v => { noise(0, 0.045, 1500, 0.35 + v * 0.7); tone(0, 260, 0.06, 0.1 + v * 0.2, 'sine'); },
  bilia: v => { noise(0, 0.03, 3100, 0.15 + v * 1.1); tone(0, 1650, 0.035, 0.03 + v * 0.13, 'sine'); },
  sponda: v => { noise(0, 0.07, 330, 0.25 + v * 1.1); tone(0, 105, 0.09, 0.06 + v * 0.2, 'sine'); },
  buca: v => { noise(0, 0.08, 300, 1); tone(0.02, 120, 0.12, 0.28, 'sine'); for (const t of [0.12, 0.2, 0.31]) noise(t, 0.04, 700, 0.3 + v * 0.2); },
  fallo: () => { tone(0, 233, 0.22, 0.1); tone(0.16, 185, 0.35, 0.1); },
  lancio: () => { noise(0, 0.32, 520, 0.35); tone(0, 330, 0.28, 0.05, 'sine'); },
  splat: () => { noise(0, 0.16, 420, 1.5); noise(0.03, 0.22, 900, 0.7); tone(0, 130, 0.14, 0.3, 'sine'); },
  tonfo: () => { noise(0, 0.08, 260, 1.7); tone(0, 95, 0.16, 0.4, 'sine'); },
  tazzina: () => { tone(0, 2093, 0.22, 0.09); tone(0.07, 2637, 0.3, 0.07); noise(0, 0.04, 4200, 0.4); },
  bacio: () => { noise(0, 0.05, 2600, 0.8); tone(0.04, 880, 0.16, 0.12, 'sine'); tone(0.13, 1319, 0.3, 0.1, 'sine'); },
  applauso: () => { for (let i = 0; i < 18; i++) noise(i * 0.065 + Math.random() * 0.03, 0.05, 1300 + Math.random() * 900, 0.55); },
  turn: () => { tone(0, 587, 0.25); tone(0.1, 784, 0.35); },
  knock: () => { for (const t of [0, 0.16, 0.42]) { noise(t, 0.07, 240, 1.6); tone(t, 110, 0.09, 0.35, 'sine'); } },
  invite: () => [523, 659, 784].forEach((f, i) => tone(i * 0.09, f, 0.3)),
  scopa: () => { noise(0, 0.3, 3200, 0.5); [784, 988, 1319].forEach((f, i) => tone(0.05 + i * 0.07, f, 0.4)); },
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(i * 0.13, f, 0.45, 0.14)),
  lose: () => [392, 349, 294].forEach((f, i) => tone(i * 0.2, f, 0.5, 0.1)),
};
export const play = (name, forte = 1) => { if (!muted) try { abbassa(); S[name](forte); } catch { /* audio non disponibile */ } };
