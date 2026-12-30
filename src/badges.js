// Le medaglie. Ogni regola guarda la partita appena finita dal punto di vista di un giocatore.
import { teamOf } from './cards.js';

const wonRounds = (c, g) => c.rounds.filter(r => r.g === g && r.result);
const rowOf = (r, label) => r.result.rows.find(x => x.label === label);

export const BADGES = {
  prima:      { name: 'Battesimo',        text: 'La prima vittoria al baretto', test: c => c.won },
  filotto:    { name: 'Filotto',          text: 'Cinque vittorie di fila', test: c => c.streak.won && c.streak.count >= 5 },
  tris:       { name: 'Tuttofare',        text: 'Vinto almeno una volta a briscola, scopa e tressette', test: c => ['briscola', 'scopa', 'tressette'].every(g => c.wins[g]) },
  trittico:   { name: 'Trittico netto',   text: 'Un Trittico vinto 2 a 0', test: c => c.won && c.game === 'trittico' && c.scores.every((s, t) => t === c.team || s === 0) },
  cappotto:   { name: 'Cappotto',         text: 'Una smazzata di briscola da 120 punti', test: c => wonRounds(c, 'briscola').some(r => r.result.raw[c.team] === 120) },
  corto_muso: { name: 'Di corto muso',    text: 'Una smazzata di briscola vinta 61 a 59', test: c => wonRounds(c, 'briscola').some(r => r.result.raw[c.team] === 61 && r.result.raw.includes(59)) },
  scope:      { name: 'Ramazza',          text: 'Quattro scope in una smazzata', test: c => wonRounds(c, 'scopa').some(r => rowOf(r, 'Scope').values[c.team] >= 4) },
  mazzo:      { name: 'Piglia tutto',     text: 'Carte, denari, settebello e primiera nella stessa smazzata', test: c => wonRounds(c, 'scopa').some(r => r.result.rows.slice(0, 4).every(x => x.points[c.team])) },
  napoletana: { name: 'Napoletana',       text: 'Asso, due e tre serviti a tressette', test: c => c.rounds.some(r => r.g === 'tressette' && r.accuse?.some(a => a.type === 'napoletana' && a.seat === c.seat)) },
  undici:     { name: 'Undici su undici', text: 'Tutti i punti di una smazzata di tressette', test: c => wonRounds(c, 'tressette').some(r => rowOf(r, 'Punti presi').values[c.team] === 11) },
  rimonta:    { name: 'Rimonta',          text: 'Vinto dopo essere stati sotto di metà traguardo', test: c => c.won && c.target >= 11 && c.rounds.some(r => r.result && Math.max(...r.result.scores) - r.result.scores[c.team] >= c.target / 2) },
  gigante:    { name: 'Davide e Golia',   text: 'Battuto qualcuno con 100 punti di classifica in più', test: c => c.won && c.ranked && c.seats.some(s => s.team !== c.team && s.elo - c.seats[c.seat].elo >= 100) },
  spietati:   { name: 'Uomo contro macchina', text: 'Vinto contro soli bot spietati', test: c => c.won && c.seats.every(s => s.team === c.team || (s.bot && s.level === 3)) },
  matto:      { name: 'Scacco matto',     text: 'Una partita a scacchi vinta dando matto', test: c => c.won && c.rounds.some(r => r.g === 'scacchi' && r.result?.motivo === 'Scacco matto') },
  damone:     { name: 'Mangiatutto',      text: 'Una partita a dama vinta senza lasciare pezzi all’avversario', test: c => c.won && c.rounds.some(r => r.g === 'dama' && r.result?.motivo === 'Pezzi finiti') },
  stecca:     { name: 'Stecca d’oro',     text: 'Cinque bilie di fila a biliardo, senza mai lasciare il tavolo', test: c => wonRounds(c, 'biliardo').some(r => rowOf(r, 'Serie migliore').values[c.team] >= 5) },
  ferma:      { name: 'Mano ferma',       text: 'Una partita a biliardo vinta imbucando la 8', test: c => wonRounds(c, 'biliardo').some(r => r.result.motivo === 'La 8 in buca' && r.result.points[c.team]) },
  habitue:    { name: 'Sedia riservata',  text: 'Cinquanta partite giocate', test: c => c.played >= 50 },
};

export function award(store, saved, seat) {
  const me = saved.seats[seat], p = store.profile(me.pid);
  const c = {
    ...saved, seat, team: teamOf(saved.n, seat), won: saved.winner === teamOf(saved.n, seat) && !me.left,
    streak: p.streak, wins: Object.fromEntries(p.games.map(g => [g.game, g.won])), played: p.games.reduce((a, g) => a + g.played, 0),
  };
  if (me.left) return [];
  return Object.entries(BADGES).filter(([key, b]) => b.test(c) && store.award(me.pid, key)).map(([key, b]) => ({ key, name: b.name, text: b.text }));
}
