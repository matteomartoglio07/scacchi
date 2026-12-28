# Taccuino di scacchi

App web installabile per migliorare a scacchi, in italiano, per telefono, tablet e PC.

- **Partite**: scarica le partite finite da chess.com (basta il nome utente) e le commenta mossa per mossa, con un colore per ogni giudizio.
- **Tattiche su misura**: l'app esamina da sola le ultime 30 partite, classifica gli errori (tattica subita, occasione persa, scelta di posizione) e ne ricava sessioni da 8 esercizi: la tua posizione da correggere, il tuo errore visto dall'avversario e situazioni simili. Le posizioni riuscite tornano dopo 1, 3, 7 e 21 giorni, a colori invertiti o allo specchio.
- **Spiegazioni delle mosse** ricavate dalla posizione: pezzi in presa, difensori tolti, inchiodature, minacce, piani; con frecce e seguito da guardare.
- **Andamento**: risultati, aperture, errori secondo il tempo pensato, partite dopo una sconfitta, consigli.
- **Rigioca i tuoi errori**: si riparte dalla posizione sbagliata e si finisce la partita contro il computer, tarato sul proprio livello.
- **Le tue aperture**: ripasso delle prime mosse giocate davvero, con le risposte dei propri avversari; varianti riconosciute dalle posizioni, varianti da provare, situazioni possibili e consigli.
- **Elo stimato** della singola partita, da precisione, livello dei giocatori e risultato (stima propria: chess.com non pubblica la formula).
- **Copia di sicurezza**: dal Profilo si salvano i progressi in un file e si ripristinano, anche su un altro dispositivo.
- **Tattiche generali**: 5146 esercizi divisi per tema.
- **Aggiornamento**: con l'app aperta cerca partite nuove ogni minuto e quando ci torni sopra.
- **Dal vivo** (telefono e tablet): segue con la telecamera una partita su una scacchiera vera. Allenamento commenta e suggerisce subito; Partita registra in silenzio e commenta alla fine.
- **Libro**: 12 partite famose commentate a pagine, più le partite recenti dei tornei, aggiornate da Lichess.

L'analisi usa Stockfish sul dispositivo. Non c'è un server: profilo e progressi restano nel browser.

## Avvio
Serve Node.js.

    npm install
    npm run dev

`npm run telefono` la apre in https sulla rete di casa, per provarla dal telefono: usa l'indirizzo "Network" e accetta l'avviso sul certificato. `npm test` esegue i test, `npm run build` crea la versione da pubblicare in `dist`.

La precisione è una stima e può differire da quella di chess.com. Il progetto non è affiliato a chess.com.

## Fonti
Esercizi e nomi delle aperture vengono dai dati aperti di [Lichess](https://lichess.org). `scripts/fetch-puzzles.mjs` e `scripts/fetch-openings.mjs` li riscaricano.

## Licenza
GPL-3.0. Usa [Stockfish.js](https://github.com/nmrugg/stockfish.js), [chessground](https://github.com/lichess-org/chessground) e [chess.js](https://github.com/jhlywa/chess.js). Gli esercizi vengono da [Lichess](https://database.lichess.org/#puzzles) (CC0). Progetto indipendente, non affiliato a chess.com o Lichess.

## Precisione e giudizi
Se la partita è stata revisionata su chess.com, l'app mostra la precisione ufficiale (`accuracies` nell'API pubblica). Altrimenti la stima con una retta tarata su 36 partite revisionate (scarto medio 3-4 punti). I giudizi sulle singole mosse li calcola l'app con Stockfish a profondità 16, senza limiti di tempo, così il risultato è sempre lo stesso: chess.com non li pubblica.
