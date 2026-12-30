// Classifica: Elo per gioco, contano solo le partite tra umani.
export const START_ELO = 1200;
const K = 24;

// Quanto guadagna o perde ogni posto. `elo` e `seats` vanno di pari passo.
export function deltas(seats, elo, winner, teams) {
  const avg = Array.from({ length: teams }, (_, t) => { const e = elo.filter((_, i) => seats[i].team === t); return e.reduce((a, b) => a + b, 0) / e.length; });
  const patta = winner < 0;
  return seats.map(s => {
    let d = 0;
    for (let t = 0; t < teams; t++) {
      if (t === s.team || (!patta && s.team !== winner && t !== winner)) continue; // conta solo il confronto con chi ha vinto
      d += (patta ? 0.5 : s.team === winner ? 1 : 0) - 1 / (1 + 10 ** ((avg[t] - avg[s.team]) / 400));
    }
    return Math.round(K * d);
  });
}
