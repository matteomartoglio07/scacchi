// Costruisce l'indice posizione -> apertura dai dati CC0 di lichess-org/chess-openings.
import { writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'

const files = await Promise.all([...'abcde'].map(async (l) =>
  (await fetch(`https://raw.githubusercontent.com/lichess-org/chess-openings/master/${l}.tsv`)).text()))
const names = {}
const book = new Set()
for (const row of files.join('\n').split('\n')) {
  const [eco, name, pgn] = row.split('\t')
  if (!pgn || eco === 'eco') continue
  const chess = new Chess()
  chess.loadPgn(pgn.trim())
  const moves = chess.history({ verbose: true })
  const key = (fen) => fen.split(' ').slice(0, 3).join(' ')
  moves.forEach((m) => book.add(key(m.after)))
  names[key(chess.fen())] = name
}
const out = Object.fromEntries([...book].map((k) => [k, names[k] ?? '']))
writeFileSync(new URL('../public/data/openings.json', import.meta.url), JSON.stringify(out))
console.log(book.size, 'posizioni')
