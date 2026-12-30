# PediaBaretto

Briscola, scopa e tressette in LAN. Uno ospita sul suo PC, gli altri entrano dal browser, anche dal telefono. Non serve internet e l'unica cosa da installare è Node, solo sul PC che ospita.

![Una partita di tressette in quattro](docs/tavolo.png)

- [Giocare](#giocare)
- [Che framework usa](#che-framework-usa)
- [Architettura](#architettura)
- [Come funziona, pezzo per pezzo](#come-funziona-pezzo-per-pezzo)
- [Sicurezza e limiti](#sicurezza-e-limiti)
- [Metterci le mani](#metterci-le-mani)

## Giocare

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

- **Quattro giochi**: briscola e scopa in 2, 3 o 4; tressette in 2 o 4; e il Trittico, una smazzata per gioco, vince chi ne prende due.
- **Tavoli**: pubblici o privati, con codice e QR, inviti anche a chi non è collegato, spettatori, tempo per mossa, varianti (accuse, napola, re bello, asso pigliatutto), rivincita.
- **Bot** su tre livelli, per riempire i posti o sostituire chi se ne va o perde la linea.
- **Come al bar**: i segni al compagno nella briscola a coppie, busso, striscio e volo a tressette, il pugno sul tavolo per chi dorme.
- **Storico**: partite, testa a testa, classifica per gioco (contano solo le partite tra umani), medaglie e moviola a carte scoperte.

## Che framework usa

Nessuno. In `package.json` non ci sono dipendenze: niente `npm install`, niente build, niente `node_modules`. Si clona e si avvia.

| Serve per | Di solito | Qui |
| --- | --- | --- |
| Server HTTP | Express, Fastify | `node:http` |
| Tempo reale | Socket.IO, ws | WebSocket scritto a mano, `src/ws.js` |
| Database | PostgreSQL, un ORM | SQLite incluso in Node, `node:sqlite` |
| Interfaccia | Angular, React | moduli ES nativi e una funzione `h()` che crea gli elementi |
| Build | webpack, Vite | nessuna: il browser carica i sorgenti |
| Codici QR | una libreria | `src/qr.js` |
| Grafica e suoni | immagini e file audio | SVG generati dal codice, WebAudio |
| Test | Jest, Karma | `node:test` |

**Perché.** Chi ospita deve poterlo avviare in un minuto, anche senza internet, e un gioco così piccolo non ha bisogno di altro. Niente dipendenze vuol dire anche niente aggiornamenti da inseguire.

**Quanto costa.** WebSocket e QR sono codice nostro da mantenere, e l'interfaccia aggiorna il DOM a mano. Per un prodotto vero, con più persone al lavoro, sceglieremmo un framework e librerie collaudate.

## Architettura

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
    REGOLE["tricks.js, scopa.js<br/>regole"]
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

1. **Regole** (`cards.js`, `tricks.js`, `scopa.js`): funzioni che lavorano sullo stato di una smazzata. Non sanno niente di rete, tempi o giocatori.
2. **Partita** (`match.js`): mette in fila le smazzate fino al traguardo e prepara quello che ciascuno può vedere.
3. **Sala** (`baretto.js`): persone, tavoli, inviti, timer, bot, salvataggi.

| File | Contenuto |
| --- | --- |
| `server.js` | avvio, opzioni, file statici, indirizzi di rete |
| `src/ws.js` | WebSocket (RFC 6455), solo messaggi di testo |
| `src/baretto.js` | la sala e tutti i comandi che il browser può mandare (oggetto `API`) |
| `src/match.js` | punteggio, vista di ciascun giocatore, moviola |
| `src/tricks.js`, `src/scopa.js` | regole: briscola e tressette, scopa |
| `src/bot.js` | i bot |
| `src/db.js`, `src/badges.js` | archivio, classifica, medaglie |
| `src/qr.js` | codici QR, in SVG e per il terminale |
| `public/app.js`, `public/net.js` | navigazione, stato, connessione |
| `public/pages.js`, `public/table.js` | le pagine; il tavolo e la moviola |
| `public/felt.js`, `public/cards.js` | il panno animato; il mazzo disegnato in SVG |

## Come funziona, pezzo per pezzo

### Una mossa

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

Il calcolo blocca il processo per quel tempo. Con pochi tavoli non si nota; con decine andrebbe spostato in un worker.

### Chi cade e chi se ne va

- **Cade la linea**: il browser si ricollega da solo. Se tocca a chi è caduto, dopo 25 secondi dalla disconnessione gioca un bot finché non torna.
- **Si alza**: in due perde; in tre o quattro continua un bot al suo posto.
- **Non c'è più nessuno**: la partita si ferma e aspetta, fino a 12 ore.

### I dati

Un file SQLite. Le tabelle si creano da sole al primo avvio.

| Tabella | Contenuto |
| --- | --- |
| `players`, `sessions` | giocatori e accessi |
| `matches`, `match_players` | partite finite, con le mosse, e chi c'era |
| `ratings` | punteggio Elo per giocatore e gioco (si parte da 1200) |
| `badges` | medaglie |
| `chat` | chat della sala; quella del tavolo sta con il tavolo |
| `live` | tavoli aperti, in JSON |

Il file si chiama `circolo.db`, e nel browser le chiavi iniziano con `circolo.`, perché all'inizio il gioco si chiamava Il Circolo. Rinominarli farebbe perdere partite e accessi a chi già gioca.

### L'interfaccia

`h('div.classe', {proprietà}, figli)` crea un elemento, ogni pagina è una funzione o una classe che ne restituisce uno, e l'indirizzo dopo `#/` decide quale mostrare. Sul panno ogni carta è un elemento che resta lo stesso per tutta la mano: a ogni stato si ricalcola dove deve stare e il CSS anima lo spostamento.

![La sala](docs/sala.png)

## Sicurezza e limiti

**È pensato per una rete di casa o d'ufficio: non va esposto su internet.** Il traffico è in chiaro (HTTP), quindi il PIN non deve essere uno che usi altrove.

Cosa c'è:

- PIN salvati con scrypt e sale; dei token di sessione si salva solo l'hash
- un minuto di blocco dopo cinque PIN sbagliati
- ogni comando è controllato sul server: turno, posto, carta, opzioni
- limite ai messaggi per connessione e alla loro dimensione
- WebSocket rifiutato se la pagina viene da un altro sito, Content Security Policy, file serviti solo da `public/`

Cosa non c'è:

- **HTTPS**: servirebbe un proxy davanti
- **difesa da chi ospita**: ha il file dell'archivio, e lì ci sono anche le carte delle partite in corso
- **più server insieme**: i tavoli vivono nella memoria di un solo processo

## Metterci le mani

```sh
npm test                               # tutti i test
node --test test/motori.test.js        # solo regole e bot
node --watch server.js --data /tmp/x   # si riavvia a ogni modifica, archivio a parte
BARETTO_SPEED=0.2 node server.js       # tempi e pause più corti
```

I file in `public/` non richiedono riavvio: basta ricaricare la pagina.

I test coprono le regole, partite casuali fino in fondo per ogni gioco e formato, il segreto delle carte e il server vero con client WebSocket. Non coprono l'interfaccia nel browser, che va provata a mano.

**Aggiungere un gioco**

1. Un motore in `src/` con le funzioni `create`, `legal`, `play`, `advance` e `result`. `scopa.js` è l'esempio più semplice.
2. Una voce in `GAMES` e la scelta del motore in `engine()`, in `match.js`; lì anche i campi da mostrare in `view()`.
3. L'istinto e il valore di una mano per i bot, in `bot.js`.
4. Nome e descrizione in `public/ui.js`, la disposizione delle carte in `public/felt.js`, le regole scritte in `public/pages.js`.

**Aggiungere un comando**: una funzione in `API`, in fondo a `baretto.js`, e `ask('nome', {...})` dal browser. `fail('messaggio')` arriva al giocatore come avviso.

## Licenze

I caratteri Caprasimo e DM Sans sono distribuiti con licenza SIL OFL 1.1 (testi in `public/fonts/`). Carte, figure e icone sono originali.
