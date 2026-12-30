# PediaBaretto

Carte, dama, scacchi e biliardo nel browser, anche dal telefono. Si gioca in due modi, con lo stesso codice:

- **in LAN**: uno ospita sul suo PC con Node, gli altri entrano dalla stessa rete. Non serve internet.
- **online**: le pagine stanno su GitHub Pages, il resto su Supabase. Nessun PC da tenere acceso.

![Una partita di tressette in quattro](docs/tavolo.png)

- [Giocare in LAN](#giocare-in-lan)
- [Metterlo online](#metterlo-online)
- [Che framework usa](#che-framework-usa)
- [Architettura](#architettura)
- [Come funziona, pezzo per pezzo](#come-funziona-pezzo-per-pezzo)
- [Sicurezza e limiti](#sicurezza-e-limiti)
- [Metterci le mani](#metterci-le-mani)

## Giocare in LAN

Serve [Node.js](https://nodejs.org) 22.13 o successivo.

- Linux e Mac: `./avvia.sh`
- Windows: doppio clic su `avvia.bat`
- ovunque: `node server.js`

Il terminale mostra l'indirizzo da dare agli altri e un codice QR da inquadrare. Tutti devono stare sulla stessa rete.

Se gli altri non riescono a entrare, quasi sempre è il firewall del PC che ospita: va aperta la porta 4040 (TCP).

- Linux con ufw: `sudo ufw allow 4040/tcp`
- Windows: al primo avvio consenti l'accesso a Node sulle reti private

| Comando | Cosa fa |
| --- | --- |
| `node server.js --port 8080` | usa un'altra porta |
| `node server.js --data /percorso` | sposta l'archivio (predefinito: `data/`) |
| `node server.js --reset-pin Nome --pin 1234` | cambia il PIN a chi l'ha dimenticato |

Cosa c'è:

- **Sei giochi di carte**: briscola e scopa in 2, 3 o 4; tressette in 2 o 4; scopone scientifico in 4; briscola chiamata in 5, con l'asta e il socio segreto; e il Trittico, una smazzata per gioco, vince chi ne prende due.
- **Dama italiana e scacchi**, con orologio facoltativo, patta d'accordo e resa.
- **Biliardo all'americana** (la palla 8), con l'effetto, la bianca in mano dopo un fallo e, a scelta, la buca da dichiarare per la 8.
- **Tavoli**: pubblici o privati, con codice e QR, inviti anche a chi non è collegato, spettatori, tempo per mossa, varianti (accuse, napola, re bello, asso pigliatutto), rivincita.
- **Bot** su tre livelli, per riempire i posti o sostituire chi se ne va o perde la linea.
- **Come al bar**: i segni al compagno nella briscola a coppie, busso, striscio e volo a tressette, il pugno sul tavolo per chi dorme.
- **Storico**: partite, testa a testa, classifica per gioco (contano solo le partite tra umani), medaglie e moviola a carte scoperte.
- **Aspetto**: quattro mazzi (napoletane, piacentine, siciliane, toscane), sette panni e quattro scacchiere, dalla propria scheda o dal tavolo, anche a partita in corso. Alcuni si aprono vincendo una medaglia. È una scelta di ciascuno e resta nel suo browser.
- **Radio**: migliaia di stazioni dall'elenco libero di [Radio Browser](https://www.radio-browser.info), cercate per nome o per genere, con le preferite e il volume ricordati nel browser. Chi ha aperto il tavolo può metterne una per tutti; ognuno decide se accenderla. È l'unica cosa che vuole internet: senza, il gioco resta uguale. Ci sono solo le stazioni in HTTPS che un browser suona da solo, quindi non quelle in HLS (tra le italiane, per esempio, Radio Deejay e RDS).
- **Pomodori e fiori**: tocca la faccia di chi è al tavolo e tiragli un pomodoro, un uovo, una torta o una scarpa, oppure un caffè, un fiore, un bacio o un applauso. Lo vedono tutti e non resta salvato niente.
- **Bot con un carattere**: otto personaggi, dal prudente (Nonna Pina) a chi rischia tutto (Don Ciccio). Hanno la loro faccia, commentano le giocate, rispondono ai lanci e si può scegliere chi far sedere.

## Metterlo online

Serve un progetto [Supabase](https://supabase.com) (basta il piano gratuito) e Node sul PC da cui si pubblica.

**1. Supabase.** Il codice del progetto è nell'indirizzo della dashboard (`supabase.com/dashboard/project/<codice>`).

```sh
npx supabase@3 login
npx supabase@3 link <codice>
npx supabase@3 db push --remote                              # crea le tabelle
npm run supabase                                             # pubblica la funzione
```

Chiunque abbia l'indirizzo del sito può registrarsi. Quando ci siete tutti, puoi chiudere le registrazioni con `npx supabase@3 secrets set BARETTO_CHIUSO=si` e riaprirle con `npx supabase@3 secrets unset BARETTO_CHIUSO`.

Nella dashboard, poi:

- *Authentication → Sign In / Providers*: spegni **Allow new users to sign up**
- *Realtime → Settings*: spegni **Allow public access to channels**

**2. GitHub.** In *Settings → Pages* scegli **GitHub Actions** come sorgente. In *Settings → Secrets and variables → Actions → Variables* aggiungi:

| Variabile | Valore |
| --- | --- |
| `SUPABASE_URL` | `https://<codice>.supabase.co` |
| `SUPABASE_KEY` | la chiave **publishable** (*Settings → API Keys*) |

Sono valori pubblici, che finiscono nel browser. La chiave *secret* invece non va messa da nessuna parte: la funzione la riceve già da Supabase.

**3. Pubblica.** *Actions → Pages → Run workflow*. Da lì in poi le pagine si aggiornano a ogni push su `main`; la funzione con `npm run supabase`, le tabelle con `npx supabase@3 db push --remote`.

Cose da sapere:

- un progetto gratuito **va in pausa dopo una settimana senza attività**: si riattiva dalla dashboard
- una partita di tressette in quattro, con due persone e due bot, fa tra 130 e 170 chiamate alla funzione; il piano gratuito ne comprende 500.000 al mese
- lo storico della LAN e quello online sono separati
- password dimenticata: dall'editor SQL di Supabase

```sql
update auth.users set encrypted_password = extensions.crypt('nuova-password', extensions.gen_salt('bf'))
where id = (select uid from baretto.players where lower(name) = lower('Nome'));
```

## Che framework usa

Nessuno. In LAN non ci sono dipendenze: niente `npm install`, niente build, niente `node_modules`. Si clona e si avvia. Online si aggiungono solo la libreria di Supabase, inclusa in `public/vendor/`, e il driver Postgres della funzione.

| Serve per | Di solito | Qui |
| --- | --- | --- |
| Server HTTP | Express, Fastify | `node:http` |
| Tempo reale | Socket.IO, ws | WebSocket scritto a mano, `src/ws.js` |
| Database | PostgreSQL, un ORM | SQLite incluso in Node, `node:sqlite` |
| Interfaccia | Angular, React | moduli ES nativi e una funzione `h()` che crea gli elementi |
| Build | webpack, Vite | nessuna: il browser carica i sorgenti |
| Codici QR | una libreria | `public/qr.js` |
| Grafica e suoni | immagini e file audio | SVG generati dal codice, WebAudio |
| Test | Jest, Karma | `node:test` |

**Perché.** Chi ospita deve poterlo avviare in un minuto, anche senza internet, e un gioco così piccolo non ha bisogno di altro. Niente dipendenze vuol dire anche niente aggiornamenti da inseguire.

**Quanto costa.** WebSocket e QR sono codice nostro da mantenere, e l'interfaccia aggiorna il DOM a mano. Per un prodotto vero, con più persone al lavoro, sceglieremmo un framework e librerie collaudate.

## Architettura

### In LAN

Un solo processo Node serve le pagine, tiene le partite in memoria e scrive su un file SQLite. **Il server decide tutto; il browser disegna e chiede.**

```mermaid
flowchart LR
  subgraph lan["Rete locale"]
    B1["Browser su PC"]
    B2["Browser su telefono"]
  end
  subgraph host["PC che ospita: un processo Node"]
    HTTP["server.js<br/>pagine e QR"]
    WS["ws.js<br/>WebSocket"]
    SALA["baretto.js<br/>sala, tavoli, inviti, tempi"]
    MATCH["match.js<br/>partita e viste"]
    REGOLE["un motore per gioco<br/>regole"]
    BOT["bot.js"]
    DB["db.js"]
    FILE[("data/circolo.db")]
  end
  B1 -->|HTTP| HTTP
  B2 -->|HTTP| HTTP
  B1 <-->|JSON| WS
  B2 <-->|JSON| WS
  WS <--> SALA
  SALA --> MATCH
  SALA --> BOT
  SALA --> DB
  MATCH --> REGOLE
  BOT --> REGOLE
  DB --> FILE
```

Tre livelli, ognuno ignaro di quello sopra:

1. **Regole** (`cards.js`, `tricks.js`, `scopa.js`, `chiamata.js`, `dama.js`, `scacchi.js`, `biliardo.js`): funzioni che lavorano sullo stato di una smazzata. Non sanno niente di rete, tempi o giocatori.
2. **Partita** (`match.js`): mette in fila le smazzate fino al traguardo e prepara quello che ciascuno può vedere.
3. **Sala** (`baretto.js`): persone, tavoli, inviti, timer, bot, salvataggi.

### Online

```mermaid
flowchart LR
  B["Browser"]
  P["GitHub Pages<br/>public/"]
  subgraph sb["Supabase"]
    AUTH["Auth<br/>nome e password"]
    F["funzione baretto<br/>mondo.js + src/"]
    PG[("Postgres<br/>schema baretto")]
    RT["Realtime<br/>canali privati"]
  end
  P -->|pagine| B
  B -->|accesso| AUTH
  B -->|comandi| F
  F <--> PG
  PG --> RT
  RT -->|eventi| B
```

Supabase non tiene acceso un processo, quindi la sala non può vivere in memoria. A ogni comando la funzione carica giocatori e tavoli da Postgres, li passa alla **stessa** classe `Baretto` della LAN, salva quello che è cambiato e avvisa gli altri. È tutto in una transazione, e una riga bloccata fa passare i comandi uno alla volta.

- **I tempi**: quando tocca a un bot o scade un turno, è il browser di chi è al tavolo a bussare (`tick`). Il server controlla che sia davvero ora e decide lui la mossa. Se non c'è nessuno la partita aspetta, come in LAN.
- **Gli eventi**: due canali privati a testa, la sala e il proprio. Una regola sul database impedisce di ascoltare quello degli altri, dove passano le loro carte.
- **I messaggi persi**: Realtime non garantisce la consegna. Ogni stato è numerato e ogni 20 secondi il browser dice l'ultimo che ha visto; se gliene manca uno, il server glielo rimanda.
- **Chi cade**: è considerato scollegato dopo 75 secondi di silenzio, contro i pochi istanti della LAN.

### I file

| File | Contenuto |
| --- | --- |
| `server.js` | avvio, opzioni, file statici, indirizzi di rete |
| `src/ws.js` | WebSocket (RFC 6455), solo messaggi di testo |
| `src/baretto.js` | la sala e tutti i comandi che il browser può mandare (oggetto `API`) |
| `src/match.js` | punteggio, vista di ciascun giocatore, moviola |
| `src/tricks.js`, `src/scopa.js` | regole: briscola e tressette, scopa e scopone |
| `src/chiamata.js`, `src/dama.js`, `src/scacchi.js` | regole e bot di briscola chiamata, dama e scacchi |
| `src/biliardo.js` | fisica, regole e bot del biliardo |
| `src/bot.js` | i bot degli altri giochi di carte |
| `src/caratteri.js` | carattere e battute dei bot, e che cosa si può lanciare |
| `src/db.js` | archivio SQLite, per la LAN |
| `src/elo.js`, `src/badges.js` | classifica e medaglie |
| `supabase/migrations/` | tabelle e permessi, per la versione online |
| `supabase/functions/_shared/mondo.js` | la sala su Postgres: carica, gioca, salva, avvisa |
| `supabase/functions/baretto/index.ts` | la funzione: accessi, limiti, connessione al database |
| `public/app.js` | navigazione e stato |
| `public/net.js` | sceglie la connessione secondo `config.js`: `lan.js` o `online.js` |
| `public/qr.js` | codici QR, in SVG e per il terminale |
| `public/pages.js`, `public/table.js` | le pagine; il tavolo e la moviola |
| `public/radio.js` | la radio: elenco, audio, riquadro e radio del tavolo |
| `public/lanci.js`, `public/facce.js` | gli oggetti lanciati e le facce dei bot |
| `public/felt.js`, `public/cards.js` | il panno animato; il mazzo disegnato in SVG |
| `public/aspetto.js`, `public/mazzi.js`, `public/panni.js` | la scelta di mazzo, panno e scacchiera; i mazzi regionali; le trame dei panni |
| `public/board.js`, `public/pieces.js` | la scacchiera di dama e scacchi; i pezzi disegnati in SVG |
| `public/biliardo.js`, `public/bilie.js` | il biliardo: mira, stecca, bilie in movimento; misure e disegni di tavolo e bilie |

## Come funziona, pezzo per pezzo

### Una mossa, in LAN

```mermaid
sequenceDiagram
  participant A as Browser di Ada
  participant S as Server
  participant D as SQLite
  participant B as Browser di Bruno
  A->>S: {t: "move", id: 7, card: 12}
  S->>S: tocca a lei? la carta si può giocare?
  S->>D: salva il tavolo
  S-->>A: evento "table" con la vista di Ada
  S-->>B: evento "table" con la vista di Bruno
  S-->>A: {re: 7, data: null}
```

Il protocollo è JSON su un solo WebSocket:

- **richiesta** `{t, id, ...}`, con risposta `{re, data}` oppure `{re, err}`
- **evento** `{ev, data}`, mandato dal server quando succede qualcosa: `lobby`, `table`, `talk`, `chat`, `invite`, `sign` e pochi altri

A ogni mossa il server rimanda la vista intera del tavolo, non le differenze. Sono pochi KB, e così chi si ricollega o ricarica la pagina è subito allineato senza logica apposta.

### Lo stato è JSON puro

Una carta è un numero da 0 a 39 (`seme = c / 10`, `valore = c % 10 + 1`) e lo stato di una partita è un oggetto senza classi né riferimenti. Da questa scelta ne vengono quattro cose:

- **ripresa**: a ogni mossa il tavolo finisce nella tabella `live`; se il server si riavvia, le partite sono ancora lì
- **moviola**: di ogni smazzata si salvano mazzo iniziale e mosse, e per rivederla la si rigioca con le stesse regole
- **bot**: per simulare basta copiare lo stato
- **test**: si gioca una partita intera senza rete né browser

### Le carte coperte restano sul server

`view()` in `match.js` è l'unico punto da cui passa lo stato della mano verso i browser: ognuno riceve le proprie carte e, degli altri, solo quante ne hanno. Dagli strumenti di sviluppo del browser non si vede altro. Un test lo controlla.

### I bot

Girano nel processo del server, che conosce tutte le carte, ma non le usano: `imagine()` distribuisce a caso le carte che il bot non ha visto, rispettando ciò che al tavolo si sa già (per esempio chi ha finito un seme). In ognuna di queste mani immaginate prova ogni mossa, gioca fino in fondo e sceglie quella che in media rende di più.

| Livello | Come gioca |
| --- | --- |
| tranquilli | d'istinto, e a volte a caso |
| svegli | 8 mani immaginate |
| spietati | fino a 400 mani, entro circa 110 ms |

Il calcolo blocca il processo per quel tempo, e online tiene in attesa gli altri comandi. Con pochi tavoli non si nota; con decine andrebbe ripensato.

Ogni bot ha un'**indole** da -1 (prudente) a 1 (rischia), in `caratteri.js`. Alle carte sposta il voto di ogni mossa di una piccola parte della sua variabilità (`AZZARDO`), quindi conta solo tra mosse quasi equivalenti; nella chiamata alza o abbassa la soglia dell'asta; a scacchi e a dama cambia l'ordine di preferenza a parità di valore, o quasi. Quanto è forte lo decide sempre il livello scelto aprendo il tavolo.

Battute e lanci sono eventi (`battuta`, `lancio`) mandati a chi è al tavolo in quel momento, con un ritardo `dopo` che il browser rispetta: così funzionano allo stesso modo online, dove il server non può aspettare.

### Il biliardo

Il browser manda solo il tiro: direzione, forza, effetto e, quando serve, dove mettere la bianca e la buca dichiarata. Il server calcola tutto il movimento in una volta (`simula`, pochi millisecondi), decide falli e turno e manda le traiettorie già pronte, che il browser anima soltanto. Così tutti vedono lo stesso tiro e nessuno può inventarsi una buca. Finché le bilie girano la partita è in fase `collect`, per la durata scritta in `pausa`.

Nella moviola ogni tiro conserva il suo **esito**: se un domani si ritocca la fisica, le partite vecchie finiscono comunque com'erano finite. Le misure del tavolo stanno in due file, `src/biliardo.js` e `public/bilie.js`, e un test controlla che siano uguali.

Il bot cerca i tiri diretti possibili, prova i migliori con la stessa fisica e poi sbaglia un po' la mira: di quanto lo decide il livello (`mano` e `polso`).

### Chi cade e chi se ne va

- **Cade la linea**: il browser si ricollega da solo. Se tocca a chi è caduto, dopo 25 secondi (online circa 75) gioca un bot finché non torna.
- **Si alza**: in due perde; in tre o quattro continua un bot al suo posto.
- **Non c'è più nessuno**: la partita si ferma e aspetta, fino a 12 ore.

### I dati

In LAN un file SQLite, con le tabelle create al primo avvio. Online le stesse tabelle su Postgres, più `stato` (inviti e numero dell'ultimo comando); gli accessi li tiene Supabase Auth.

| Tabella | Contenuto |
| --- | --- |
| `players`, `sessions` | giocatori e accessi |
| `matches`, `match_players` | partite finite, con le mosse, e chi c'era |
| `ratings` | punteggio Elo per giocatore e gioco (si parte da 1200) |
| `badges` | medaglie |
| `chat` | chat della sala; quella del tavolo sta con il tavolo |
| `live` | tavoli aperti, in JSON |

In LAN il file si chiama `circolo.db`, e nel browser le chiavi iniziano con `circolo.`, perché all'inizio il gioco si chiamava Il Circolo. Rinominarli farebbe perdere partite e accessi a chi già gioca.

### L'interfaccia

`h('div.classe', {proprietà}, figli)` crea un elemento, ogni pagina è una funzione o una classe che ne restituisce uno, e l'indirizzo dopo `#/` decide quale mostrare. Sul panno ogni carta è un elemento che resta lo stesso per tutta la mano: a ogni stato si ricalcola dove deve stare e il CSS anima lo spostamento.

![La sala](docs/sala.png)

## Sicurezza e limiti

**La versione LAN non va esposta su internet**: il traffico è in chiaro (HTTP), quindi il PIN non deve essere uno che usi altrove. Per giocare da fuori c'è la versione online.

La radio, in tutti e due i modi:

- il server riceve e distribuisce solo l'identificativo della stazione e un nome ripulito, mai un indirizzo: ogni browser lo chiede a Radio Browser per conto suo
- chi trasmette vede l'indirizzo di rete di chi ascolta; Radio Browser vede le ricerche e le stazioni accese, non il nome del giocatore

Online:

- HTTPS ovunque, password di almeno 8 caratteri con lettere e numeri, tenute da Supabase Auth
- la registrazione è aperta a chi ha l'indirizzo, con un limite di 30 nuovi giocatori ogni dieci minuti; si può chiudere
- le tabelle stanno in uno schema non esposto, senza permessi per i giocatori: ci arriva solo la funzione
- chi amministra il progetto Supabase può vedere tutto, comprese le carte delle partite in corso

In LAN:

- PIN salvati con scrypt e sale; dei token di sessione si salva solo l'hash
- un minuto di blocco dopo cinque PIN sbagliati
- ogni comando è controllato sul server: turno, posto, carta, opzioni
- limite ai messaggi per connessione e alla loro dimensione
- WebSocket rifiutato se la pagina viene da un altro sito, Content Security Policy, file serviti solo da `public/`

Cosa non c'è, in LAN:

- **HTTPS**
- **difesa da chi ospita**: ha il file dell'archivio, e lì ci sono anche le carte delle partite in corso
- **più server insieme**: i tavoli vivono nella memoria di un solo processo

## Metterci le mani

```sh
npm test                               # tutti i test
npm install                            # serve solo ai test della versione Supabase, che altrimenti si saltano
node --test test/motori.test.js        # solo regole e bot
node --watch server.js --data /tmp/x   # si riavvia a ogni modifica, archivio a parte
BARETTO_SPEED=0.2 node server.js       # tempi e pause più corti
```

I file in `public/` non richiedono riavvio: basta ricaricare la pagina.

I test coprono le regole, partite casuali fino in fondo per ogni gioco e formato, il segreto delle carte il server vero con client WebSocket, e la versione Supabase su un Postgres incorporato, permessi compresi. Non coprono l'interfaccia nel browser, che va provata a mano.

**Aggiungere un gioco**

1. Un motore in `src/` con le funzioni `create`, `legal`, `play`, `advance` e `result`. `scopa.js` è l'esempio più semplice. Se esporta anche `view`, `clean` e `choose`, usa la sua vista, il suo controllo delle mosse e il suo bot: così fanno `chiamata.js`, `dama.js`, `scacchi.js` e `biliardo.js`. Con `mescola` prepara lui quello che nelle carte è il mazzo (nel biliardo, l'ordine delle bilie nel triangolo).
2. Una voce in `GAMES` e la scelta del motore in `engine()`, in `match.js`; lì anche i campi da mostrare in `view()`.
3. L'istinto e il valore di una mano per i bot, in `bot.js`.
4. Nome e descrizione in `public/ui.js`, la disposizione delle carte in `public/felt.js`, le regole scritte in `public/pages.js`.

**Aggiungere un comando**: una funzione in `API`, in fondo a `baretto.js`, e `ask('nome', {...})` dal browser. `fail('messaggio')` arriva al giocatore come avviso.

## Licenze

`public/vendor/supabase.js` è [supabase-js](https://github.com/supabase/supabase-js) 2.121.0, licenza MIT. I caratteri Caprasimo e DM Sans sono distribuiti con licenza SIL OFL 1.1 (testi in `public/fonts/`). Carte, figure e icone sono originali.
