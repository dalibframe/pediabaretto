// Una carta è un intero 0..39: seme = c/10, valore = c%10+1 (8 fante, 9 cavallo, 10 re).
import { randomInt } from 'node:crypto';

export const SUITS = ['denari', 'coppe', 'spade', 'bastoni'];
export const suit = c => (c / 10) | 0;
export const rank = c => (c % 10) + 1;
export const card = (s, r) => s * 10 + r - 1;
export const SETTEBELLO = card(0, 7);
export const REBELLO = card(0, 10);

// In quattro si gioca a coppie: 0 e 2 contro 1 e 3.
export const teamOf = (n, seat) => (n === 4 ? seat % 2 : seat);
export const teamCount = n => (n === 4 ? 2 : n);

export function shuffled(cards = Array.from({ length: 40 }, (_, i) => i), rnd = randomInt) {
  const a = cards.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
