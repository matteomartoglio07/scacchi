import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { branches, casesFor, improve, linesFor, uciOf } from './advice'
import type { Game } from './chesscom'
import { GUIDES, guideFor } from './guides'
import type { Openings } from './openings'
import { recognise, repertoire } from './repertoire'
import type { Mistake } from './training'

const book: Openings = JSON.parse(readFileSync('public/data/openings.json', 'utf8'))
const game = (id: string, pgn: string, over: Partial<Game> = {}): Game => ({
  id, url: '', white: { name: 'A', rating: 700 }, black: { name: 'B', rating: 710 }, userColor: 'black', outcome: 'loss', timeClass: 'rapid', endTime: 0, opening: '', pgn, ...over,
})
const french = [
  game('1', '1. e4 e6 2. d4 d5 3. e5 c5 4. c3 Qb6 5. Nf3 Nc6 6. a3 a6 7. b4 c4 8. Be2 h6 9. O-O g6 10. h3 h5'),
  game('2', '1. e4 e6 2. d4 d5 3. e5 c5 4. c3 Nc6 5. Nf3 Qb6 6. a3 a6 7. b4 c4 8. Be2 h6 9. O-O g6 10. h3 h5'),
  game('3', '1. d4 e6 2. e4 d5 3. exd5 exd5', { outcome: 'win' }),
]

describe('guide', () => {
  it('ogni mossa è legale e ogni risposta tocca a chi usa la guida', () => {
    for (const { ids, guide } of GUIDES) {
      const me = ids[0].startsWith('white') ? 'w' : 'b'
      guide.lines.forEach((l) => expect(() => uciOf(l.moves), l.moves).not.toThrow())
      for (const c of guide.cases) {
        const chess = new Chess()
        c.moves.split(' ').forEach((m) => chess.move(m))
        expect(chess.turn(), c.moves).toBe(me)
        expect(() => chess.move(c.answer), c.moves).not.toThrow()
      }
    }
  })
})

describe('riconoscimento', () => {
  it('guarda le posizioni, non l’ordine delle mosse né il nome di chess.com', () => {
    expect(recognise(french[2].pgn, book)).toBe('Difesa Francese, variante di cambio')
    const [o] = repertoire(french, book)
    expect(o.id).toBe('black-Difesa Francese')
    expect(o.variants.map((v) => [v.name, v.t.n])).toEqual([['variante di avanzata', 2], ['variante di cambio', 1]])
  })
  it('senza posizioni note usa il nome di chess.com', () => {
    expect(repertoire([game('x', '1. e4 e6', { opening: 'French Defense' })], {})[0].name).toBe('Difesa Francese')
  })
})

describe('consigli', () => {
  const [o] = repertoire(french, book)
  const guide = guideFor(o.id)!
  it('distingue le varianti già giocate da quelle nuove', () => {
    const times = Object.fromEntries(linesFor(guide, o).map((l) => [l.item.name, l.times]))
    expect(times['Variante di avanzata']).toBe(2)
    expect(times['Variante Rubinstein']).toBe(0)
  })
  it('mette prima le situazioni già capitate', () => expect(casesFor(guide, o)[0]).toMatchObject({ times: 2, item: { answer: 'c5' } }))
  it('parte dagli errori veri, poi arrocco e donna', () => {
    const m = { id: '1-7', gameId: '1', fen: 'rnbqkbnr/pp3ppp/4p3/2ppP3/3P4/2P5/PP3PPP/RNBQKBNR b KQkq - 0 4', best: 'b8c6', uci: 'd8b6', played: 'Db6', versus: 'A' } as Mistake
    const tips = improve(o, [m, { ...m, id: 'altra', gameId: 'altra' }])
    expect(tips[0]).toEqual({ mistake: '1-7', text: 'Alla mossa 4… hai giocato Db6 contro A: era meglio Cc6.' })
    expect(tips.map((t) => t.text).join()).toContain('In 2 partite su 2 dopo dieci mosse non avevi ancora arroccato')
    expect(tips.map((t) => t.text).join()).toContain('In 2 partite su 3 hai mosso la donna')
  })
  it('a un inizio debole propone un’apertura solida', () => {
    const [w] = repertoire([game('w', '1. a4 e5 2. h4', { userColor: 'white' })], book)
    expect(guideFor(w.id)?.lines[0].name).toBe('Partita Italiana')
  })
  it('per un’apertura senza guida trova le varianti nei dati', () => {
    const [p] = repertoire([game('p', '1. e4 Nf6 2. e5 Nd5')], book)
    const list = branches(p, book)
    expect(guideFor(p.id)).toBeUndefined()
    expect(list.length).toBeGreaterThan(2)
    list.forEach((l) => expect(() => uciOf(l.moves)).not.toThrow())
  })
})
