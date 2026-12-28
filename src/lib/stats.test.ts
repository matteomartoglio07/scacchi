import { expect, it } from 'vitest'
import type { Game } from './chesscom'
import { seconds, thinkTimes } from './clock'
import { afterLoss, endingOf, errorsBySpeed, openings, points, report } from './stats'
import type { Mistake } from './training'

const game = (over: Partial<Game>): Game => ({
  id: 'g', url: '', white: { name: 'A', rating: 700 }, black: { name: 'B', rating: 710 }, userColor: 'white', outcome: 'win', timeClass: 'rapid', endTime: 0, opening: 'French Defense', pgn: '', ...over,
})
const clocks = (list: number[], control = '60+1') => `[TimeControl "${control}"]\n\n` + list.map((t) => `x {[%clk 0:00:${t}]}`).join(' ')

it('ricava il tempo di ogni mossa, con il recupero', () => {
  expect(thinkTimes(clocks([58, 57, 50, 56.5]))).toEqual([3, 4, 9, 1.5])
  expect(thinkTimes('[TimeControl "1/86400"]\n\n1. e4 {[%clk 23:00:00]}')).toEqual([])
  expect([seconds(2.5), seconds(4), seconds(42), seconds(75)]).toEqual(['2,5 s', '4 s', '42 s', '1 min 15 s'])
})
it('riconosce come finisce una partita', () => {
  expect(['A won by checkmate', 'A won on time', 'A won by resignation', 'A won - game abandoned', 'Game drawn by repetition'].map((t) => endingOf(`[Termination "${t}"]`)))
    .toEqual(['mate', 'time', 'resign', 'abandon', 'other'])
})
it('raggruppa le aperture per colore, senza varianti', () => {
  const rows = openings([game({}), game({ opening: 'French Defense Advance Variation', outcome: 'draw' }), game({ userColor: 'black' })])
  expect(rows).toHaveLength(1)
  expect(rows[0]).toMatchObject({ name: 'Difesa Francese', color: 'white', n: 2 })
  expect(points(rows[0])).toBe(75)
})
it('collega ogni errore al tempo di quella mossa', () => {
  const list = Array.from({ length: 24 }, (_, i) => 59 - i)
  const g = game({ pgn: clocks(list, '60') })
  // Mossa 6 del Bianco: undicesima semimossa, 2 secondi.
  const rows = errorsBySpeed([g, game({ id: 'mai-vista', pgn: g.pgn })], [{ gameId: 'g', fen: '8/8/8/8/8/8/8/8 w - - 0 6' }], new Set(['g']))
  expect(rows[0]).toMatchObject({ moves: 8, errors: 1 })
  expect(rows[1].moves).toBe(0)
})
it('separa le partite giocate subito dopo una sconfitta', () => {
  const t = afterLoss([game({ endTime: 9000, outcome: 'loss' }), game({ endTime: 0, outcome: 'loss' }), game({ endTime: 1000, outcome: 'loss' }), game({ endTime: 90000 })])
  expect([t.after.n, t.rest.n]).toEqual([1, 3])
})
it('dà consigli solo con abbastanza partite', () => {
  const few = [game({ outcome: 'loss', pgn: '[Termination "B won on time"]' })]
  expect(report(few, [] as Mistake[], new Set(), 'all').advice).toEqual([])
  const many = Array.from({ length: 10 }, (_, i) => game({ id: `${i}`, endTime: i * 1e5, outcome: 'loss', pgn: '[Termination "B won on time"]' }))
  expect(report(many, [], new Set(), 'all').advice[0]).toContain('10 sconfitte su 10')
  expect(report(many, [], new Set(), 'blitz').total.n).toBe(0)
})
