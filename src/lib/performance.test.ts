import { expect, it } from 'vitest'
import { expectedAccuracy, gameRating, gameRatings } from './performance'

const base = { rating: 700, rival: 700, result: 0.5, timeClass: 'rapid' }

it('chi gioca come previsto per il suo livello ottiene circa il suo punteggio', () => {
  for (const r of [400, 700, 1200, 2000, 2800]) for (const timeClass of ['bullet', 'blitz', 'rapid']) {
    expect(Math.abs(gameRating({ accuracy: expectedAccuracy(r, timeClass), rating: r, rival: r, result: 0.5, timeClass }) - r)).toBeLessThanOrEqual(25)
  }
})
it('sale con la precisione, con l’esito e con la forza dell’avversario', () => {
  const g = (x: object) => gameRating({ ...base, accuracy: 72, ...x })
  expect(g({ accuracy: 90 })).toBeGreaterThan(g({}))
  expect(g({ result: 1 })).toBeGreaterThan(g({ result: 0 }))
  expect(g({ rival: 1100 })).toBeGreaterThan(g({}))
})
it('si avvicina agli esempi noti di chess.com', () => {
  const known: [number, number, number, number, number][] = [
    // precisione, punteggio, avversario, esito, stima di chess.com
    [83.3, 599, 507, 1, 1250], [77.2, 507, 599, 0, 100], [81.1, 400, 1200, 1, 1100], [74.9, 1200, 400, 0, 550],
    [79.3, 400, 1300, 1, 1100], [76.1, 1300, 400, 0, 600], [84, 750, 750, 1, 1200], [77, 750, 750, 0, 900], [95, 1450, 1450, 1, 2150],
  ]
  const gaps = known.map(([accuracy, rating, rival, result, est]) => Math.abs(gameRating({ accuracy, rating, rival, result, timeClass: 'rapid' }) - est))
  expect(gaps.reduce((a, b) => a + b) / gaps.length).toBeLessThan(170)
})
it('resta fra 100 e 3200, a passi di 50', () => {
  expect(gameRating({ ...base, accuracy: 5, result: 0 })).toBe(100)
  expect(gameRating({ accuracy: 100, rating: 3300, rival: 3300, result: 1, timeClass: 'rapid' })).toBe(3200)
  expect(gameRating({ ...base, accuracy: 81.3 }) % 50).toBe(0)
})
it('non inventa una stima senza punteggi, senza precisione o su partite troppo corte', () => {
  const m = { ratings: { white: 700, black: 720 }, accuracy: { white: 80, black: 70 }, moves: { white: 20, black: 20 }, winner: 'white' as const, timeClass: 'rapid' }
  expect(gameRatings(m)!.white).toBeGreaterThan(gameRatings(m)!.black)
  expect(gameRatings({ ...m, ratings: { white: 0, black: 720 } })).toBeNull()
  expect(gameRatings({ ...m, accuracy: { white: null, black: 70 } })).toBeNull()
  expect(gameRatings({ ...m, moves: { white: 5, black: 5 } })).toBeNull()
})
