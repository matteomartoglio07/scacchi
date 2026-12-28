// Scarica da Lichess (dati CC0) esercizi per tema e difficoltà e li aggiunge a quelli già raccolti.
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'

const THEMES = ['hangingPiece', 'mateIn1', 'mateIn2', 'mateIn3', 'fork', 'pin', 'skewer', 'discoveredAttack',
  'deflection', 'attraction', 'backRankMate', 'sacrifice', 'promotion', 'endgame', 'trappedPiece', 'defensiveMove']
// Più giri sui livelli facili: servono soprattutto a chi comincia.
const LEVELS = ['easiest', 'easiest', 'easiest', 'easier', 'easier', 'normal']
const FILE = new URL('../public/data/puzzles.json', import.meta.url)
const found = new Map(JSON.parse(readFileSync(FILE, 'utf8')).map((p) => [p[0], p]))

for (const theme of THEMES) {
  for (const level of LEVELS) {
    const res = await fetch(`https://lichess.org/api/puzzle/batch/${theme}?nb=50&difficulty=${level}`)
    if (res.status === 429) { console.log('limite raggiunto, attendo'); await new Promise((r) => setTimeout(r, 61000)); continue }
    if (!res.ok) { console.log(theme, level, res.status); continue }
    for (const { game, puzzle } of (await res.json()).puzzles) {
      const chess = new Chess()
      game.pgn.split(' ').forEach((san) => chess.move(san))
      const last = chess.history({ verbose: true }).at(-1)
      const fen = chess.fen()
      puzzle.solution.forEach((u) => chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }))
      found.set(puzzle.id, [puzzle.id, last.before, last.lan, puzzle.solution.join(' '), puzzle.rating, puzzle.themes.filter((t) => THEMES.includes(t)).join(' '), fen.split(' ')[1]])
    }
    await new Promise((r) => setTimeout(r, 700))
  }
}
const list = [...found.values()].sort((a, b) => a[4] - b[4]).map((p) => p.slice(0, 6))
writeFileSync(FILE, JSON.stringify(list))
console.log(list.length, 'esercizi', Object.fromEntries(THEMES.map((t) => [t, list.filter((p) => p[5].split(' ').includes(t)).length])))
