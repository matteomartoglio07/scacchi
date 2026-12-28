import type { Color, Outcome } from './chesscom'
import { winPercent, type Score } from './judge'

/** Che cosa bisogna ottenere, secondo la posizione di partenza. */
export type Goal = 'win' | 'hold'
export const goalOf = (score: Score, me: Color): Goal => (winPercent(score, me) >= 70 ? 'win' : 'hold')

/** Mosse proprie dopo cui ci si può fermare e far valutare la posizione. */
export const ENOUGH = 8

export const reached = (goal: Goal, outcome: Outcome) => outcome === 'win' || (goal === 'hold' && outcome === 'draw')

/** Esito attribuito a una partita interrotta. */
export function outcomeAt(score: Score, me: Color): Outcome {
  const p = winPercent(score, me)
  return p >= 80 ? 'win' : p >= 35 ? 'draw' : 'loss'
}

export type Replays = Record<string, { won: boolean; tries: number; at: number }>
export const recordReplay = (old: Replays, id: string, won: boolean, at = Date.now()): Replays =>
  ({ ...old, [id]: { won: won || !!old[id]?.won, tries: (old[id]?.tries ?? 0) + 1, at } })
