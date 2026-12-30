// I bot del baretto: come giocano e che cosa dicono. Facce e motti stanno in public/facce.js.
// indole: da -1 (prudente) a 1 (rischia), sposta solo la scelta tra mosse quasi equivalenti; ritmo: quanto ci pensano;
// permaloso: probabilità di rispondere a tono a un pomodoro. L'ordine conta: dà la faccia, e i nomi stanno nelle partite salvate.
export const TIPI = [
  { name: 'Zio Peppe', indole: 0, ritmo: 1.25, permaloso: 0.2, dice: {
    ciao: ['Fate piano, che sono qui dal ’62.', 'Vi racconto di quando vinsi il prosciutto?', 'Eccomi. Chi paga da bere?'],
    colpo: ['Così si giocava ai miei tempi!', 'Questa me la insegnò mio nonno.', 'Vecchio sì, scemo no.'],
    botta: ['Nel ’74 me ne capitò una uguale…', 'Eh, la schiena. Mi hai distratto.', 'Bravo giovane, bravo.'],
    vinco: ['E adesso il prosciutto!', 'L’esperienza, ragazzi miei.'], perdo: ['Ai miei tempi avrei vinto io.', 'Lascio vincere i giovani, ogni tanto.'],
    male: ['Ai miei tempi i pomodori si mangiavano!', 'E questo chi me lo lava?', 'Mira migliore di come giochi.'], bene: ['Ah, che caro. Siediti qui vicino.', 'Come una volta! Grazie.'] } },
  { name: 'Nonna Pina', indole: -1, ritmo: 1.1, permaloso: 0.05, dice: {
    ciao: ['Avete mangiato?', 'Buongiorno cari. C’è la crostata.', 'Copritevi, che c’è corrente.'],
    colpo: ['Oh, scusami tesoro!', 'Piano piano si fa tutto.', 'La prendo io, che a te pesa.'],
    botta: ['Eh, ma sei furbo tu!', 'Pazienza, gioia. Mangia qualcosa.', 'Che birbante!'],
    vinco: ['Ho vinto? Ma pensa! Crostata per tutti.', 'Chi va piano…'], perdo: ['Bravi! Vi preparo due polpette.', 'L’importante è stare insieme.'],
    male: ['Il pomodoro si mette nel sugo!', 'E adesso chi pulisce?', 'Giovanotto, le maniere!'], bene: ['Ma che tesoro che sei!', 'Vieni qui che ti do un bacio.'] } },
  { name: 'Don Ciccio', indole: 1, ritmo: 0.7, permaloso: 0.45, dice: {
    ciao: ['Preparate i soldi del caffè.', 'È arrivato il maestro.', 'Chi vuole perdere per primo?'],
    colpo: ['Baciamo le mani!', 'Era tutto calcolato.', 'Non applaudite, mi emoziono.'],
    botta: ['Te l’ho lasciata io.', 'Fortuna sfacciata.', 'Goditela, è l’ultima.'],
    vinco: ['C’erano dubbi?', 'Autografi all’uscita.'], perdo: ['Avevo il sole negli occhi.', 'Rivincita. Subito. Doppia posta.'],
    male: ['Questo vestito è di sartoria!', 'Tu non sai chi sono io!', 'Invidia. Pura invidia.'], bene: ['Finalmente un po’ di rispetto.', 'Lo so, lo so: sono bravo.'] } },
  { name: 'La Marisa', indole: 0.35, ritmo: 0.8, permaloso: 0.3, dice: {
    ciao: ['Avete sentito del Geometra?', 'Io non dico niente, eh. Però…', 'Ciao cari! Novità?'],
    colpo: ['L’avevo saputo dal parrucchiere.', 'Questa domani la sanno tutti.', 'Zitta zitta, cacchia cacchia…'],
    botta: ['Lo dico a tua madre.', 'Ah, sei quel tipo di persona.', 'Me la segno, questa.'],
    vinco: ['Domani in paese non si parla d’altro!', 'Io non mi vanto. Lo racconto e basta.'], perdo: ['Resti tra noi, mi raccomando.', 'Dico in giro che ho vinto io.'],
    male: ['Ero appena stata dalla parrucchiera!', 'Questa la sa tutto il paese entro sera.', 'Sulla camicetta nuova!'], bene: ['Uh! E tua moglie lo sa?', 'Grazie caro, non lo dico a nessuno.'] } },
  { name: 'Il Geometra', indole: -0.4, ritmo: 1.4, permaloso: 0.15, dice: {
    ciao: ['Il tavolo pende di due gradi.', 'Procediamo, a norma di regolamento.', 'Ho portato il metro.'],
    colpo: ['Come da progetto.', 'Angolo perfetto.', 'Lavoro fatto a regola d’arte.'],
    botta: ['Questo non era a catasto.', 'Contesto la misura.', 'Errore di cantiere.'],
    vinco: ['Collaudo superato.', 'Consegna nei tempi.'], perdo: ['Ha ceduto il terreno.', 'Chiederò una perizia.'],
    male: ['Traiettoria sbagliata di tre gradi.', 'Danno da quantificare.', 'Abuso! Questo è un abuso!'], bene: ['Gradito. Lo metto a verbale.', 'Ben proporzionato, grazie.'] } },
  { name: 'Il Ragioniere', indole: -0.7, ritmo: 1.15, permaloso: 0.1, dice: {
    ciao: ['Chi tiene i conti? Io.', 'Prima voce: il caffè lo pago la prossima volta.', 'Buongiorno. Fattura?'],
    colpo: ['A bilancio, grazie.', 'Entrata netta.', 'I conti tornano.'],
    botta: ['Questa va nelle perdite.', 'Ricontrolliamo la somma.', 'Spesa imprevista.'],
    vinco: ['Utile d’esercizio: ottimo.', 'Come da previsione.'], perdo: ['Lo scarico dalle tasse.', 'Chiudiamo l’anno in rosso.'],
    male: ['La tintoria la metto in conto a te.', 'Sono 4 euro e 50 di pomodori sprecati!', 'Segno tutto, sai?'], bene: ['Omaggio non tassabile. Grazie.', 'Lo registro tra le entrate.'] } },
  { name: 'Compare Turi', indole: 0.75, ritmo: 0.75, permaloso: 0.8, dice: {
    ciao: ['Oggi sono calmo. Non fatemi arrabbiare.', 'Allora? Si gioca o si parla?', 'Io non mi arrabbio mai. MAI.'],
    colpo: ['E vai!', 'Prendi e porta a casa!', 'Così! Così si fa!'],
    botta: ['NO! No, no e no!', 'Chi ha mescolato, eh? Chi?', 'Tenetemi, che non rispondo di me.'],
    vinco: ['Visto? Calmo e vincente!', 'Vi voglio bene a tutti!'], perdo: ['Io qui non ci gioco più! …A domani.', 'Rovescio il tavolo, giuro.'],
    male: ['AH SÌ? Prendi questo!', 'Adesso mi arrabbio sul serio!', 'Chi è stato? CHI È STATO?'], bene: ['Mi fai commuovere, compare.', 'Ecco, così andiamo d’accordo.'] } },
  { name: 'Suor Letizia', indole: 0.15, ritmo: 1, permaloso: 0.1, dice: {
    ciao: ['La pace sia con voi. La vittoria con me.', 'Una partitina e poi al vespro.', 'Il Signore vi benedica. Chi dà le carte?'],
    colpo: ['Sia fatta la sua volontà.', 'Provvidenza!', 'Un piccolo miracolo.'],
    botta: ['Ti perdono. Per stavolta.', 'Offro questa sofferenza.', 'Santa pazienza!'],
    vinco: ['Tutto in beneficenza.', 'Gli ultimi saranno i primi. Io, oggi.'], perdo: ['Porgo l’altra guancia.', 'Pregherò per voi. Tanto.'],
    male: ['Dieci Ave Maria. Subito.', 'Perdona loro, perché non sanno mirare.', 'E questo è peccato!'], bene: ['Dio ti benedica, figliolo.', 'Che anima buona!'] } },
];
export const tipoDi = nome => TIPI.find(x => x.name === nome);

// Cosa si può tirare a chi sta al tavolo: true se fa piacere.
export const LANCI = { pomodoro: false, uovo: false, torta: false, scarpa: false, caffe: true, fiore: true, bacio: true, applauso: true };

// Il colpo appena visto sul tavolo, se merita un commento: chi l'ha fatto e chi l'ha subito.
const CARICHI = { 1: 11, 3: 10 }, valore = c => CARICHI[(c % 10) + 1] ?? 0;
export function colpo(h) {
  if (h.g === 'biliardo') { // si parla a bilie ferme: un fallo, due bilie insieme, una serie lunga
    if (h.phase !== 'play' || !h.last) return null;
    const { seat, fallo, prese } = h.last;
    return fallo ? { chi: 1 - seat, vittima: seat } : prese > 1 || h.fila > 2 ? { chi: seat, vittima: 1 - seat } : null;
  }
  if (h.phase === 'collect') {
    if (h.g === 'scopa') return h.pending.scopa || h.pending.card === 6 || h.pending.take.includes(6) ? { chi: h.pending.seat, vittima: (h.pending.seat + h.n - 1) % h.n } : null;
    const persi = h.trick.filter(t => t.seat !== h.winner && valore(t.card));
    if (!persi.length) return null;
    // Alla chiamata si commenta solo chi prende: chi ha caricato potrebbe averlo fatto apposta.
    const nemico = h.g === 'chiamata' ? null : persi.find(t => h.n !== 4 || t.seat % 2 !== h.winner % 2);
    return { chi: h.winner, vittima: nemico?.seat ?? -1 };
  }
  if (h.phase !== 'play' || !h.last || (h.g !== 'dama' && h.g !== 'scacchi')) return null;
  const chi = 1 - h.turn, forte = h.g === 'dama' ? h.last.take?.length > 1 : h.check >= 0 || (h.last.take && /[qr]$/i.test(h.presi[chi]));
  return forte ? { chi, vittima: h.turn } : null;
}
