import { Chess, type Move } from 'chess.js'
import type { Color } from './chesscom'
import { explain, sacrificed, sanIt } from './comment'
import type { Evaluation, Evaluator } from './engine'
import { classify, gameAccuracy, winPercent, type Score, type Verdict } from './judge'
import { openingIt, positionKey, type Openings } from './openings'

export interface Ply {
  san: string
  uci: string
  color: Color
  fenBefore: string
  fen: string
  score: Score
  verdict: Verdict
  comment: string
  lesson: string
  /** Seguito migliore dalla posizione prima della mossa, in notazione e2e4. */
  bestLine: string[]
  /** Risposta migliore dell'avversario e seguito. */
  replyLine: string[]
}

export interface Analysis {
  version: number
  startFen: string
  startScore: Score
  plies: Ply[]
  accuracy: Record<Color, number | null>
  opening: string
}

/** Da aumentare quando cambiano giudizi o commenti: le analisi salvate vengono rifatte. */
export const ANALYSIS_VERSION = 5

function finalEvaluation(chess: Chess): Evaluation | null {
  if (chess.isCheckmate()) return { score: { mate: chess.turn() === 'b' ? 1 : -1 }, pv: [] }
  if (chess.isStalemate() || chess.isInsufficientMaterial()) return { score: { cp: 0 }, pv: [] }
  return null
}

interface JudgeInput {
  move: Move
  previous?: Move
  isBest: boolean
  loss: number
  /** Punti persi dall'avversario con la mossa precedente. */
  gift: number
  winBefore: number
  winAfter: number
  /** Probabilità di vittoria con la seconda scelta del motore. */
  winSecond?: number
}

export function judge({ move, previous, isBest, loss, gift, winBefore, winAfter, winSecond }: JudgeInput): Verdict {
  if (move.san.endsWith('#')) return 'best'
  const recapture = !!previous?.captured && previous.to === move.to
  if (loss <= 2 && !recapture) {
    // Un sacrificio conta solo se non si era già vinti e se la posizione resta buona.
    if (winBefore < 95 && winAfter >= 50 && sacrificed(move)) return 'brilliant'
    if (isBest && winSecond !== undefined && winBefore - winSecond >= 12 && winSecond < 85 && winAfter > 30) return 'great'
  }
  if (isBest) return 'best'
  const verdict = classify(loss)
  if (loss > 10 && gift > 10 && winAfter >= winBefore - gift - 5) return 'miss'
  // Chi butta via il vantaggio ma resta almeno in parità ha fatto un errore, non un errore grave.
  return verdict === 'blunder' && winAfter >= 45 ? 'mistake' : verdict
}

/** Toglie le note: Lichess ne mette due di fila e chess.js non le accetta. */
export const withoutNotes = (pgn: string) => pgn.replace(/^(?!\[).+$/gm, (line) => line.replace(/\{[^}]*\}/g, ' '))

export async function analyseGame(
  pgn: string,
  engine: Evaluator,
  onProgress: (done: number, total: number, fen: string) => void = () => {},
  openings: Openings = {},
): Promise<Analysis> {
  const game = new Chess()
  game.loadPgn(withoutNotes(pgn))
  const moves = game.history({ verbose: true })
  if (moves.length === 0) throw new Error('Questa partita non contiene mosse.')

  const fens = [moves[0].before, ...moves.map((m) => m.after)]
  const evals: Evaluation[] = []
  let next = 0
  let done = 0
  const work = async () => {
    while (next < fens.length) {
      const i = next++
      evals[i] = finalEvaluation(new Chess(fens[i])) ?? (await engine.evaluate(fens[i]))
      onProgress(++done, fens.length, fens[i])
    }
  }
  await Promise.all(Array.from({ length: engine.size ?? 1 }, work))

  const losses: Record<Color, number[]> = { white: [], black: [] }
  let gift = 0
  let inBook = true
  let opening = ''
  const plies = moves.map((move, i): Ply => {
    const color: Color = move.color === 'w' ? 'white' : 'black'
    const before = evals[i]
    const after = evals[i + 1]
    const isBest = before.pv[0] === move.lan || move.san.endsWith('#')
    const forced = new Chess(move.before).moves().length === 1
    const winBefore = winPercent(before.score, color)
    const winAfter = winPercent(after.score, color)
    const loss = isBest || forced ? 0 : Math.max(0, winBefore - winAfter)
    if (!forced) losses[color].push(loss)

    const known = openings[positionKey(move.after)]
    inBook = inBook && known !== undefined
    if (inBook && known) opening = openingIt(known)
    const verdict: Verdict = inBook && loss <= 10 ? 'book' : forced ? 'forced' : judge({
      move, previous: moves[i - 1], isBest, loss, gift, winBefore, winAfter,
      winSecond: before.second && winPercent(before.second, color),
    })
    gift = loss
    const comment = explain({
      move, previous: moves[i - 1], verdict, before: before.score, after: after.score,
      bestLine: before.pv, replyLine: after.pv, opening,
    })
    return {
      san: sanIt(move.san), uci: move.lan, color, fenBefore: move.before, fen: move.after, score: after.score, verdict,
      comment: comment.text, lesson: comment.lesson, bestLine: before.pv.slice(0, 7), replyLine: after.pv.slice(0, 6),
    }
  })

  return {
    version: ANALYSIS_VERSION,
    startFen: fens[0],
    startScore: evals[0].score,
    plies,
    accuracy: { white: gameAccuracy(losses.white), black: gameAccuracy(losses.black) },
    opening,
  }
}
