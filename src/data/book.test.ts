import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { BOOK_GAMES, pageIndex } from './book'

describe('libro', () => {
  it.each(BOOK_GAMES.map((g) => [g.id, g] as const))('%s: mosse legali e pagine in ordine', (_, g) => {
    const chess = new Chess()
    chess.loadPgn(g.moves)
    const n = chess.history().length
    // loadPgn rifiuta le mosse illegali; qui si controlla che siano state lette tutte
    expect(n).toBe(g.moves.split(/\s+/).length)
    const stops = g.pages.map((p) => pageIndex(p.at))
    expect(stops).toEqual([...stops].sort((a, b) => a - b))
    expect(new Set(stops).size).toBe(stops.length)
    expect(stops.at(-1)).toBe(n)
    if (g.moves.endsWith('#')) expect(chess.isCheckmate()).toBe(true)
  })
})
