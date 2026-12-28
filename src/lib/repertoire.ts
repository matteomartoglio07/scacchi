import { Chess } from 'chess.js'
import type { Color, Game } from './chesscom'
import { uciMove } from './comment'
import type { Candidate } from './engine'
import { winPercent } from './judge'
import { openingIt, positionKey, type Openings } from './openings'
import type { Tally } from './stats'

/** Semimosse considerate: oltre non è più apertura. */
export const DEPTH = 20
const DAY = 864e5
const WAIT = [1, 3, 7, 21]

export interface Habit { uci: string; san: string; t: Tally }
export interface Spot {
  fen: string
  /** Mosse per arrivarci, dalla posizione iniziale. */
  path: string[]
  moves: Habit[]
}
export interface Exit extends Habit { spot: Spot }
export interface Opening {
  id: string
  name: string
  color: Color
  t: Tally
  spots: Map<string, Spot>
  /** Dove l'utente lascia per primo le mosse conosciute, dal caso più frequente. */
  exits: Exit[]
}

const none = (): Tally => ({ n: 0, win: 0, draw: 0, loss: 0 })
const count = (t: Tally, g: Game) => { t.n++; t[g.outcome]++ }

/** Prime mosse di una partita, senza leggere note e varianti. */
export function firstMoves(pgn: string, max = DEPTH): string[] {
  return pgn.replace(/^\s*\[.*\]\s*$/gm, '').replace(/\{[^}]*\}/g, ' ').split(/\s+/)
    .map((w) => w.replace(/^\d+\.+/, '')).filter((w) => /^[a-hKQRBNO]/.test(w)).slice(0, max)
}

/** Aperture giocate dall'utente, ricostruite dalle sue partite: posizioni incontrate e mosse scelte. */
export function repertoire(games: Game[], book: Openings): Opening[] {
  const all = new Map<string, Opening>()
  for (const g of games) {
    const name = openingIt(g.opening).split(', ')[0]
    if (!name) continue
    const id = `${g.userColor}-${name}`
    const o: Opening = all.get(id) ?? { id, name, color: g.userColor, t: none(), spots: new Map(), exits: [] }
    all.set(id, o)
    count(o.t, g)
    const chess = new Chess()
    const path: string[] = []
    let known = true
    for (const san of firstMoves(g.pgn)) {
      const key = positionKey(chess.fen())
      const spot = o.spots.get(key) ?? { fen: chess.fen(), path: [...path], moves: [] }
      o.spots.set(key, spot)
      let move
      try { move = chess.move(san) } catch { break }
      let habit = spot.moves.find((m) => m.uci === move.lan)
      if (!habit) spot.moves.push(habit = { uci: move.lan, san: move.san, t: none() })
      count(habit.t, g)
      path.push(move.lan)
      const inBook = positionKey(move.after) in book
      if (known && !inBook) {
        known = false
        if ((move.color === 'w') === (g.userColor === 'white')) {
          const exit = o.exits.find((e) => e.spot === spot && e.uci === move.lan)
          if (!exit) o.exits.push({ ...habit, spot, t: none() })
          count((exit ?? o.exits.at(-1)!).t, g)
        }
      }
    }
  }
  const list = [...all.values()].sort((a, b) => b.t.n - a.t.n)
  list.forEach((o) => o.exits.sort((a, b) => b.t.n - a.t.n))
  return list
}

/* Ripasso */

export type Memory = Record<string, { level: number; due: number }>

/** Aggiorna il ripasso di una posizione: chi sbaglia ricomincia, chi indovina la rivede più tardi. */
export function remember(memory: Memory, fen: string, right: boolean, now = Date.now()): Memory {
  const key = positionKey(fen)
  const level = right ? Math.min((memory[key]?.level ?? 0) + 1, WAIT.length) : 0
  return { ...memory, [key]: { level, due: right ? now + WAIT[level - 1] * DAY : now } }
}

const mine = (o: Opening, fen: string) => (fen.split(' ')[1] === 'w') === (o.color === 'white')

/** Posizioni incontrate più di una volta e quante sono già sicure. */
export function mastery(o: Opening, memory: Memory): { known: number; total: number } {
  const spots = [...o.spots].filter(([, s]) => mine(o, s.fen) && s.moves.reduce((n, m) => n + m.t.n, 0) >= 2)
  return { total: spots.length, known: spots.filter(([key]) => (memory[key]?.level ?? 0) > 0).length }
}

/** Risposta dell'avversario presa dalle partite dell'utente, preferendo le posizioni da ripassare. */
export function rivalMove(o: Opening, fen: string, memory: Memory, now = Date.now(), random = Math.random): string | undefined {
  const spot = o.spots.get(positionKey(fen))
  if (!spot?.moves.length) return undefined
  const weights = spot.moves.map((m) => {
    const seen = memory[positionKey(after(fen, m.uci))]
    return m.t.n * (!seen ? 2 : seen.due <= now ? 3 : 1)
  })
  let left = random() * weights.reduce((a, b) => a + b, 0)
  return (spot.moves.find((_, i) => (left -= weights[i]) < 0) ?? spot.moves[0]).uci
}

const after = (fen: string, uci: string) => {
  const chess = new Chess(fen)
  chess.move(uciMove(uci))
  return chess.fen()
}
export const inBook = (book: Openings, fen: string, uci: string) => positionKey(after(fen, uci)) in book

/** Punti di probabilità di vittoria che una mossa costa rispetto alla migliore. */
export const costOf = (list: Candidate[], c: Candidate, color: Color) => Math.max(0, winPercent(list[0].score, color) - winPercent(c.score, color))
/** Fin qui una mossa d'apertura si può giocare senza problemi. */
export const FINE = 5

/** Mossa da imparare: quella abituale se regge, altrimenti una di teoria, altrimenti la migliore. */
export function teach(list: Candidate[], fen: string, habits: Habit[], book: Openings): string {
  const color: Color = fen.split(' ')[1] === 'w' ? 'white' : 'black'
  const good = list.filter((c) => costOf(list, c, color) <= FINE).map((c) => c.uci)
  const habit = [...habits].sort((a, b) => b.t.n - a.t.n).find((h) => good.includes(h.uci))
  return habit?.uci ?? good.find((u) => inBook(book, fen, u)) ?? list[0].uci
}
