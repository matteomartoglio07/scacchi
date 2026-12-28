import type { Color } from './chesscom'
import type { Candidate } from './engine'
import { winPercent, type Score } from './judge'
import { expectedAccuracy } from './performance'

/**
 * Quanto l'avversario si allontana dalla mossa migliore: più è alto, più sbaglia.
 * Tarato sulla precisione media che si ha a quel punteggio, giocando il computer contro sé stesso:
 * con 2 la precisione è 88, con 4 è 71, con 7 è 52.
 */
export function looseness(rating: number): number {
  const accuracy = expectedAccuracy(Math.max(100, rating), 'rapid')
  return accuracy > 71 ? 4 - (accuracy - 71) / 8.5 : 4 + (71 - accuracy) / 6.3
}

/** Sceglie come farebbe una persona di quel livello: di solito bene, ogni tanto male, quasi mai assurdo. */
export function chooseMove(list: Candidate[], color: Color, rating: number, random = Math.random, loose = looseness(rating)): string | undefined {
  if (!list.length) return undefined
  const best = winPercent(list[0].score, color)
  const mate = (s: Score) => ('mate' in s ? (color === 'white' ? s.mate : -s.mate) : 0)
  // Un matto vicino si vede anche a livello basso: senza questo peso la partita non finirebbe mai.
  const near = mate(list[0].score) > 0 && mate(list[0].score) <= 2
  const weights = list.map((c) => {
    const loss = Math.max(0, best - winPercent(c.score, color)) + (near && !(mate(c.score) > 0 && mate(c.score) <= 2) ? 15 : 0)
    return Math.exp(-loss / loose)
  })
  let left = random() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < list.length; i++) {
    left -= weights[i]
    if (left < 0) return list[i].uci
  }
  return list[0].uci
}
