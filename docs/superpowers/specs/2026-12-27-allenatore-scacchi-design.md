# Allenatore di scacchi: progetto

Approvato in conversazione il 2026-12-27.

## Scopo
Un allenatore personale di scacchi, installabile sul telefono, che offra gratis l'analisi commentata che chess.com riserva agli abbonati.

## Sezioni, in ordine di realizzazione
1. **Le mie partite**: scarica le partite finite da chess.com (solo nome utente), calcola precisione e grafico del vantaggio, giudica ogni mossa e la commenta in italiano indicando la mossa migliore.
2. **Tattiche**: esercizi dal database Lichess (CC0) adatti al livello, più esercizi ricavati dai propri errori.
3. **Partite commentate**: partite celebri spiegate mossa per mossa, con "indovina la mossa".
4. **Telecamera**: riconosce la posizione su una scacchiera vera, con correzione a mano. Modalità *Allenamento* (suggerimenti immediati) e *Partita* (registra in silenzio, commenta alla fine).

Ogni sezione ha un proprio piano ed è utilizzabile appena finita.

## Esclusioni
- Mai chiedere la password di chess.com.
- Nessun suggerimento durante partite online in corso o contro avversari ignari.
- Nessun servizio a pagamento e nessun server proprio.

## Approcci considerati
- **Tutto sul telefono (scelto)**: app web statica con Stockfish nel browser. Gratis, privata, funziona anche offline.
- **Server con motore potente**: analisi più profonde, ma costi e manutenzione.
- **Commenti di un'IA**: più naturali, ma a pagamento per ogni partita; si può aggiungere dopo.

## Scelte tecniche (del costruttore)
- Preact, TypeScript, Vite, PWA; pubblicazione su GitHub Pages con repository pubblico.
- Stockfish "lite" a thread singolo, perché GitHub Pages non consente i thread multipli.
- chess.js per le regole, chessground per la scacchiera. Licenza GPL-3.0, richiesta da Stockfish e chessground.
- Partite e analisi salvate solo sul dispositivo (IndexedDB).

## Giudizio delle mosse
Il vantaggio del motore diventa una probabilità di vittoria da 0 a 100 (formula Lichess). Punti persi dalla mossa: fino a 2 ottima, fino a 5 buona, fino a 10 imprecisione, fino a 20 errore, oltre 20 svista. La mossa preferita dal motore è "migliore". La precisione è una stima e non coincide con quella di chess.com.

## Aggiornamento del 27 dicembre 2026
Dopo la prima prova l'app è stata rifatta: accesso con nome chess.com o senza account, cinque sezioni (Oggi, Partite, Tattiche, Libro, Profilo), tre disposizioni per telefono, tablet e PC, revisione a colori. Il profilo è locale: un accesso con email richiederebbe un server e l'email non permette di trovare un account chess.com. Si pubblica su GitHub solo dopo l'approvazione.

### Telecamera
Il riconoscimento (`src/lib/vision.ts`) non identifica i pezzi: parte dalla posizione iniziale, raddrizza la scacchiera dai quattro angoli e cerca la mossa legale che spiega meglio i punti cambiati, tenendo conto della sagoma dei pezzi. Se non è sicuro chiede. Le prove usano una telecamera simulata (`src/testing/`): resta da verificare con scacchiere vere.
