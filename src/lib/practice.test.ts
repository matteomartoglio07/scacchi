import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import type { Game } from './chesscom'
import { positionKey, type Openings } from './openings'
import { goalOf, outcomeAt, reached, recordReplay } from './replay'
import { firstMoves, mastery, remember, repertoire, rivalMove, teach, type Memory } from './repertoire'
import { chooseMove, looseness } from './sparring'

const game = (pgn: string, over: Partial<Game> = {}): Game => ({
  id: pgn, url: '', white: { name: 'A', rating: 700 }, black: { name: 'B', rating: 710 }, userColor: 'black', outcome: 'loss', timeClass: 'rapid', endTime: 0, opening: 'French Defense', pgn, ...over,
})
const bookOf = (...lines: string[]): Openings => {
  const out: Openings = {}
  for (const l of lines) { const c = new Chess(); l.split(' ').forEach((m) => { c.move(m); out[positionKey(c.fen())] = '' }) }
  return out
}
const at = (line: string) => { const c = new Chess(); line.split(' ').forEach((m) => c.move(m)); return c.fen() }

describe('avversario', () => {
  const list = [{ uci: 'a2a3', score: { cp: 100 } }, { uci: 'b2b3', score: { cp: 60 } }, { uci: 'c2c3', score: { cp: -900 } }]
  const share = (rating: number, uci: string) => Array.from({ length: 1000 }, (_, i) => chooseMove(list, 'white', rating, () => i / 1000)).filter((u) => u === uci).length
  it('più è forte meno sbaglia, e non regala mai tutto', () => {
    expect(looseness(400)).toBeGreaterThan(looseness(1000))
    expect(looseness(3000)).toBeGreaterThan(0.4)
    expect(share(1800, 'a2a3')).toBeGreaterThan(share(300, 'a2a3'))
    expect(share(300, 'c2c3')).toBeLessThan(5)
  })
  it('vede quasi sempre un matto vicino, anche con il Nero', () => {
    const mate = [{ uci: 'h7h8', score: { mate: -1 } }, { uci: 'a7a6', score: { cp: -1500 } }]
    const seen = Array.from({ length: 100 }, (_, i) => chooseMove(mate, 'black', 400, () => i / 100)).filter((u) => u === 'h7h8').length
    expect(seen).toBeGreaterThan(90)
  })
  it('senza mosse non inventa', () => expect(chooseMove([], 'white', 800)).toBeUndefined())
})

describe('rigioca il tuo errore', () => {
  it('l’obiettivo dipende dalla posizione e dal colore', () => {
    expect([goalOf({ cp: 400 }, 'white'), goalOf({ cp: 400 }, 'black'), goalOf({ cp: 0 }, 'white'), goalOf({ mate: -3 }, 'black')]).toEqual(['win', 'hold', 'hold', 'win'])
    expect([reached('win', 'draw'), reached('hold', 'draw'), reached('hold', 'loss')]).toEqual([false, true, false])
    expect([outcomeAt({ cp: 600 }, 'white'), outcomeAt({ cp: 0 }, 'white'), outcomeAt({ cp: 600 }, 'black')]).toEqual(['win', 'draw', 'loss'])
  })
  it('un errore recuperato resta tale anche se poi si perde', () => {
    const r = recordReplay(recordReplay({}, 'x', true, 1), 'x', false, 2)
    expect(r.x).toEqual({ won: true, tries: 2, at: 2 })
  })
})

describe('aperture', () => {
  const book = bookOf('e4 e6 d4 d5 e5 c5', 'e4 e6 d4 d5 Nc3 Nf6')
  const games = [game('[Event "x"]\n\n1. e4 {[%clk 0:10:00]} 1... e6 2. d4 d5 3. e5 Nc6 4. Nf3 0-1'), game('1. e4 e6 2. d4 d5 3. e5 Nc6 4. c3', { id: '2', outcome: 'win' }), game('1. e4 e6 2. d4 d5 3. Nc3 Nf6 4. a3', { id: '3' })]
  const [o] = repertoire(games, book)
  it('legge solo le mosse', () => {
    expect(firstMoves(games[0].pgn)).toEqual(['e4', 'e6', 'd4', 'd5', 'e5', 'Nc6', 'Nf3'])
    expect(firstMoves('1. e4 e5 2. O-O 1-0', 3)).toEqual(['e4', 'e5', 'O-O'])
  })
  it('trova dove si esce dalla teoria, ma non quando esce l’avversario', () => {
    expect(o).toMatchObject({ id: 'black-Difesa Francese', t: { n: 3, win: 1, loss: 2 } })
    expect(o.exits).toHaveLength(1)
    expect(o.exits[0]).toMatchObject({ san: 'Nc6', t: { n: 2, win: 1, loss: 1 } })
    expect(o.exits[0].spot.path).toHaveLength(5)
  })
  it('una partita rovinata non ferma le altre', () => {
    expect(repertoire([game('1. e4 e6 2. Qh9 xx'), ...games], book)[0].t.n).toBe(4)
  })
  it('l’avversario segue le partite e insiste dove serve', () => {
    const fen = at('e4 e6 d4 d5')
    const often = (m: Memory) => Array.from({ length: 100 }, (_, i) => rivalMove(o, fen, m, 1000, () => i / 100)).filter((u) => u === 'b1c3').length
    const known = remember({}, at('e4 e6 d4 d5 e5'), true, 0)
    expect(often(known)).toBeGreaterThan(often({}))
    expect(rivalMove(o, at('a3'), {})).toBeUndefined()
  })
  it('tiene la mossa abituale se regge, altrimenti insegna quella di teoria', () => {
    const fen = at('e4 e6 d4 d5 e5')
    const habits = o.spots.get(positionKey(fen))!.moves
    const list = (c6: number) => [{ uci: 'a7a6', score: { cp: 0 } }, { uci: 'c7c5', score: { cp: 10 } }, { uci: 'b8c6', score: { cp: c6 } }]
    expect(teach(list(30), fen, habits, book)).toBe('b8c6')
    expect(teach(list(200), fen, habits, book)).toBe('c7c5')
    expect(teach([{ uci: 'a7a6', score: { cp: 0 } }], fen, [], book)).toBe('a7a6')
  })
  it('conta le posizioni sicure e le fa scadere dopo un errore', () => {
    expect(mastery(o, {}).known).toBe(0)
    const m = remember({}, at('e4'), true)
    expect(mastery(o, m).known).toBe(1)
    expect(mastery(o, remember(m, at('e4'), false)).known).toBe(0)
  })
})
