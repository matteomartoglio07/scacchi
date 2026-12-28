import type { Color } from './chesscom'

/** Valutazione dal punto di vista del Bianco: centesimi di pedone o mosse al matto. */
export type Score = { cp: number } | { mate: number }

export type Verdict =
  | 'brilliant' | 'great' | 'best' | 'excellent' | 'good' | 'book' | 'forced'
  | 'inaccuracy' | 'mistake' | 'miss' | 'blunder'

/** Errori su cui vale la pena fermarsi: le imprecisioni restano fuori. */
export const isSerious = (v: Verdict) => v === 'mistake' || v === 'miss' || v === 'blunder'
export const isError = (v: Verdict) => v === 'inaccuracy' || isSerious(v)
/** Momenti da mostrare nella revisione guidata. */
export const isKey = (v: Verdict) => isSerious(v) || v === 'brilliant' || v === 'great'

/** Probabilità di vittoria (0-100) per il colore indicato, con la formula di Lichess. */
export function winPercent(score: Score, color: Color): number {
  let white: number
  if ('mate' in score) white = score.mate > 0 ? 100 : 0
  else white = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * score.cp)) - 1)
  return color === 'white' ? white : 100 - white
}

export function classify(loss: number): Verdict {
  if (loss <= 2) return 'excellent'
  if (loss <= 5) return 'good'
  if (loss <= 10) return 'inaccuracy'
  if (loss <= 20) return 'mistake'
  return 'blunder'
}

export function moveAccuracy(loss: number): number {
  return Math.min(100, Math.max(0, 103.1668 * Math.exp(-0.04354 * Math.max(0, loss)) - 3.1669))
}

/** Stima della precisione di chess.com: retta ricavata da 36 partite con il valore ufficiale (scarto medio 3-4 punti). */
export function gameAccuracy(losses: number[]): number | null {
  if (losses.length === 0) return null
  const acc = losses.map(moveAccuracy)
  const mean = acc.reduce((a, b) => a + b, 0) / acc.length
  return Math.min(100, Math.max(0, 2.163 * mean - 114.65))
}

export function formatScore(score: Score): string {
  if ('mate' in score) return `${score.mate < 0 ? '−' : ''}M${Math.abs(score.mate)}`
  const pawns = Math.abs(score.cp / 100).toFixed(1).replace('.', ',')
  if (pawns === '0,0') return pawns
  return (score.cp > 0 ? '+' : '−') + pawns
}
