# Le mie partite: piano di lavoro

**Obiettivo:** app installabile che scarica le partite da chess.com e le commenta mossa per mossa.
**Specifica:** `docs/superpowers/specs/2026-12-27-allenatore-scacchi-design.md`
**Esecuzione:** nativa, nella stessa sessione, con commit per blocco.

## Attività
- [x] 1. `src/lib/chesscom.ts`: `parseGame(raw, user)`, `fetchArchives(user)`, `fetchMonth(url, user)`; errori in italiano.
- [x] 2. `src/lib/judge.ts`: `winPercent`, `moveAccuracy`, `gameAccuracy`, `classify`.
- [x] 3. `src/lib/engine.ts`: `parseInfo(line)`, classe `Engine` con `evaluate(fen)` e `dispose()`.
- [x] 4. `src/lib/comment.ts`: `sanIt`, `explain`; frasi neutre valide per entrambi i giocatori.
- [x] 5. `src/lib/analyse.ts`: `analyseGame(pgn, evaluator, onProgress)`.
- [x] 6. Interfaccia: accesso con nome utente, elenco partite, revisione.
- [ ] 7. Installazione sul telefono e pubblicazione su GitHub Pages.

## Casi da non sbagliare (ognuno ha un test)
- Nome utente con spazi o maiuscole.
- Partita senza mosse (abbandonata subito).
- Varianti come Chess960: escluse dall'elenco.
- Partita chiusa da matto o patta: la posizione finale non va al motore.
- Promozioni e mosse obbligate.
