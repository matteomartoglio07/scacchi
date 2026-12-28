import type { Color } from './chesscom'
import { playLine } from './comment'
import type { Evaluator } from './engine'
import { winPercent, type Score } from './judge'

/** Vero se la mossa costa al massimo 5 punti di probabilità di vittoria rispetto alla posizione di partenza. */
export async function goodEnough(engine: Evaluator, fen: string, uci: string, before?: Score): Promise<boolean> {
  const move = playLine(fen, [uci])[0]
  if (!move) return false
  if (move.san.endsWith('#')) return true
  const color: Color = move.color === 'w' ? 'white' : 'black'
  const start = before ?? (await engine.evaluate(fen)).score
  const after = (await engine.evaluate(move.after)).score
  return winPercent(start, color) - winPercent(after, color) <= 5
}
