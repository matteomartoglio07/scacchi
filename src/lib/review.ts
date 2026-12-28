import type { Analysis, Ply } from './analyse'
import type { Color } from './chesscom'
import { explain, playLine, type Comment } from './comment'
import { gameAccuracy, isSerious, winPercent } from './judge'
import { phaseOf, type Phase } from './patterns'

type Plies = Pick<Analysis, 'plies' | 'startScore'>
const scoreBefore = ({ plies, startScore }: Plies, i: number) => (i ? plies[i - 1].score : startScore)

/** Spiegazione di una mossa. Si calcola quando serve, così vale anche per le partite già analizzate. */
export function commentOn(a: Plies, i: number): Comment {
  const p = a.plies[i]
  const move = playLine(p.fenBefore, [p.uci])[0]
  if (!move) return { text: '', lesson: '' }
  const last = i ? a.plies[i - 1] : undefined
  return explain({
    move, previous: last && playLine(last.fenBefore, [last.uci])[0], verdict: p.verdict, before: scoreBefore(a, i), after: p.score,
    bestLine: p.bestLine, replyLine: p.replyLine,
    // Le prime versioni salvavano il nome dell'apertura dentro il commento.
    opening: p.opening ?? /^Mossa di teoria: (.+)\.$/.exec(p.comment ?? '')?.[1],
  })
}

/** Punti di probabilità di vittoria persi da chi ha mosso. */
function lossOf(a: Plies, i: number): number {
  const p = a.plies[i]
  if (p.uci === p.bestLine[0] || p.san.endsWith('#')) return 0
  return Math.max(0, winPercent(scoreBefore(a, i), p.color) - winPercent(p.score, p.color))
}

export const PHASES: Record<Phase, string> = { opening: 'Apertura', middle: 'Mediogioco', end: 'Finale' }
/** Meno di così è troppo poco per giudicare una fase. */
const MIN_PHASE = 4

/** Fase di ogni mossa. Non si torna mai a una fase precedente. */
export function phasesOf(plies: Ply[]): Phase[] {
  const order: Phase[] = ['opening', 'middle', 'end']
  let at = 0
  return plies.map((p) => {
    at = Math.max(at, order.indexOf(phaseOf(p.fenBefore)))
    return order[at]
  })
}

export function phaseAccuracy(a: Plies): { phase: Phase; white: number | null; black: number | null }[] {
  const phase = phasesOf(a.plies)
  const of = (which: Phase, color: Color) => {
    const losses = a.plies.flatMap((p, i) => (phase[i] === which && p.color === color && p.verdict !== 'forced' ? [lossOf(a, i)] : []))
    return losses.length < MIN_PHASE ? null : gameAccuracy(losses)
  }
  return (['opening', 'middle', 'end'] as const)
    .map((p) => ({ phase: p, white: of(p, 'white'), black: of(p, 'black') }))
    .filter((r) => r.white !== null || r.black !== null)
}

export function gradeOf(accuracy: number): { label: string; v: 'best' | 'good' | 'inaccuracy' | 'blunder' } {
  if (accuracy >= 88) return { label: 'Ottima', v: 'best' }
  if (accuracy >= 72) return { label: 'Buona', v: 'good' }
  if (accuracy >= 50) return { label: 'Incerta', v: 'inaccuracy' }
  return { label: 'Difficile', v: 'blunder' }
}

export interface Overview {
  lines: string[]
  /** Mossa che ha deciso la partita, contata da 1. */
  turn?: number
}

/** Racconto della partita in poche righe, dal punto di vista dell'utente se la partita è sua. */
export function overview(a: Plies, { mine, winner, times = [] }: { mine?: Color; winner?: Color | null; times?: number[] }): Overview {
  const { plies } = a
  const side: Color = mine ?? 'white'
  const win = plies.map((p) => winPercent(p.score, side))
  const lines: string[] = []

  const phase = phasesOf(plies)
  const end = phase.findIndex((p) => p !== 'opening')
  if (end >= 10) {
    const w = win[end - 1]
    const how = w >= 62 ? 'in vantaggio' : w > 38 ? 'in equilibrio' : 'in difficoltà'
    lines.push(mine ? `Esci dall'apertura ${how}.` : `Il Bianco esce dall'apertura ${how}.`)
  }

  let lead = 0
  let changes = 0
  for (const w of win) {
    const now = w >= 65 ? 1 : w <= 35 ? -1 : 0
    if (now && lead && now !== lead) changes++
    if (now) lead = now
  }
  if (changes >= 2) lines.push(`Il vantaggio è passato di mano ${changes} volte.`)

  if (mine && winner !== undefined) {
    if (winner === mine && Math.min(...win) <= 12) lines.push('Eri in una posizione persa e l’hai ribaltata.')
    else if (winner !== mine && Math.max(...win.slice(0, -1)) >= 88) lines.push('Avevi una posizione vinta: qui il lavoro da fare è portarla a casa.')
  }

  const serious = plies.flatMap((p, i) => (isSerious(p.verdict) ? [{ i, loss: lossOf(a, i) }] : []))
  // La svolta è l'errore che ha spostato di più, a favore di chi poi ha vinto.
  const decisive = serious.filter(({ i }) => !winner || plies[i].color !== winner).sort((x, y) => y.loss - x.loss)[0]

  if (mine && times.length === plies.length) {
    const own = serious.filter(({ i }) => plies[i].color === mine)
    const quick = own.filter(({ i }) => times[i] < 3).length
    if (own.length >= 2 && quick * 2 >= own.length) lines.push(`${quick} dei tuoi ${own.length} errori sono arrivati in meno di 3 secondi.`)
  }
  return { lines, turn: decisive && decisive.loss >= 15 ? decisive.i + 1 : undefined }
}
