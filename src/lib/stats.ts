import type { Color, Game } from './chesscom'
import { thinkTimes } from './clock'
import { openingIt } from './openings'
import { phaseOf, type Phase } from './patterns'
import type { Mistake } from './training'

export interface Tally { n: number; win: number; draw: number; loss: number }
const empty = (): Tally => ({ n: 0, win: 0, draw: 0, loss: 0 })
const add = (t: Tally, g: Pick<Game, 'outcome'>) => { t.n++; t[g.outcome]++ }
/** Punti fatti su cento: una patta vale mezzo punto. */
export const points = (t: Tally) => (t.n ? ((t.win + t.draw / 2) / t.n) * 100 : 0)
const tally = (games: Pick<Game, 'outcome'>[]) => { const t = empty(); games.forEach((g) => add(t, g)); return t }

export type Ending = 'mate' | 'resign' | 'time' | 'abandon' | 'other'
export function endingOf(pgn: string): Ending {
  const t = /\[Termination "([^"]*)"\]/.exec(pgn)?.[1] ?? ''
  if (/checkmate/i.test(t)) return 'mate'
  if (/resign/i.test(t)) return 'resign'
  if (/on time|timeout/i.test(t)) return 'time'
  if (/abandon/i.test(t)) return 'abandon'
  return 'other'
}

export interface OpeningRow extends Tally { name: string; color: Color }
/** Aperture giocate più spesso, senza distinguere le varianti. */
export function openings(games: Game[]): OpeningRow[] {
  const rows = new Map<string, OpeningRow>()
  for (const g of games) {
    const name = openingIt(g.opening).split(', ')[0]
    if (!name) continue
    const key = `${g.userColor}:${name}`
    const row = rows.get(key) ?? { ...empty(), name, color: g.userColor }
    add(row, g)
    rows.set(key, row)
  }
  return [...rows.values()].filter((r) => r.n >= 2).sort((a, b) => b.n - a.n)
}

export const SPEEDS = [
  { max: 3, label: 'meno di 3 secondi' }, { max: 10, label: 'da 3 a 10 secondi' }, { max: 30, label: 'da 10 a 30 secondi' }, { max: Infinity, label: 'oltre 30 secondi' },
]
export interface SpeedRow { label: string; moves: number; errors: number; rate: number }
/** Le prime mosse si giocano a memoria: contarle farebbe sembrare sicure le mosse veloci. */
const SKIP = 8

/** Errori importanti ogni 100 mosse, secondo il tempo pensato. Conta solo le partite già esaminate. */
export function errorsBySpeed(games: Game[], mistakes: Pick<Mistake, 'gameId' | 'fen'>[], examined: Set<string>): SpeedRow[] {
  const rows = SPEEDS.map(({ label }) => ({ label, moves: 0, errors: 0, rate: 0 }))
  const slot = (t: number) => rows[SPEEDS.findIndex((s) => t < s.max)]
  const wrong = new Map<string, number[]>()
  for (const m of mistakes) {
    const [, turn, , , , full] = m.fen.split(' ')
    const ply = (Number(full) - 1) * 2 + (turn === 'b' ? 1 : 0)
    wrong.set(m.gameId, [...(wrong.get(m.gameId) ?? []), ply])
  }
  for (const g of games) {
    if (!examined.has(g.id)) continue
    const times = thinkTimes(g.pgn)
    const bad = wrong.get(g.id) ?? []
    for (let i = g.userColor === 'white' ? 0 : 1; i < times.length; i += 2) {
      if (i < SKIP) continue
      const row = slot(times[i])
      row.moves++
      if (bad.includes(i)) row.errors++
    }
  }
  rows.forEach((r) => { r.rate = r.moves ? (r.errors / r.moves) * 100 : 0 })
  return rows
}

export function errorsByPhase(mistakes: Pick<Mistake, 'fen'>[]): Record<Phase, number> {
  const out: Record<Phase, number> = { opening: 0, middle: 0, end: 0 }
  for (const m of mistakes) out[phaseOf(m.fen)]++
  return out
}

/** Partite finite entro un'ora dalla fine di una sconfitta, a confronto con tutte le altre. */
export function afterLoss(games: Game[]): { after: Tally; rest: Tally } {
  const list = [...games].sort((a, b) => a.endTime - b.endTime)
  const after = empty()
  const rest = empty()
  list.forEach((g, i) => add(i && list[i - 1].outcome === 'loss' && g.endTime - list[i - 1].endTime < 3600 ? after : rest, g))
  return { after, rest }
}

export const HOURS = [
  { from: 5, label: 'Mattina' }, { from: 12, label: 'Pomeriggio' }, { from: 18, label: 'Sera' }, { from: 23, label: 'Notte' },
]
export function byHour(games: Game[]): (Tally & { label: string })[] {
  const rows = HOURS.map(({ label }) => ({ ...empty(), label }))
  for (const g of games) {
    const h = new Date(g.endTime * 1000).getHours()
    add(rows[h >= 23 || h < 5 ? 3 : h >= 18 ? 2 : h >= 12 ? 1 : 0], g)
  }
  return rows
}

export interface Report {
  total: Tally
  white: Tally
  black: Tally
  openings: OpeningRow[]
  wins: Record<Ending, number>
  losses: Record<Ending, number>
  speed: SpeedRow[]
  phases: Record<Phase, number>
  tilt: { after: Tally; rest: Tally }
  hours: (Tally & { label: string })[]
  /** Punteggio dopo ogni partita, dalla più vecchia; solo se la cadenza è una. */
  ratings: number[]
  /** Consigli ricavati dai numeri, dal più netto. Compaiono solo con abbastanza partite. */
  advice: string[]
}

const round = Math.round

export function report(all: Game[], mistakes: Mistake[], examined: Set<string>, timeClass: string): Report {
  const games = all.filter((g) => timeClass === 'all' || g.timeClass === timeClass)
  const ids = new Set(games.map((g) => g.id))
  const own = mistakes.filter((m) => ids.has(m.gameId))
  const ends = (list: Game[]) => {
    const out: Record<Ending, number> = { mate: 0, resign: 0, time: 0, abandon: 0, other: 0 }
    list.forEach((g) => out[endingOf(g.pgn)]++)
    return out
  }
  const r: Report = {
    total: tally(games), white: tally(games.filter((g) => g.userColor === 'white')), black: tally(games.filter((g) => g.userColor === 'black')),
    openings: openings(games), wins: ends(games.filter((g) => g.outcome === 'win')), losses: ends(games.filter((g) => g.outcome === 'loss')),
    speed: errorsBySpeed(games, own, examined), phases: errorsByPhase(own), tilt: afterLoss(games), hours: byHour(games),
    ratings: timeClass === 'all' ? [] : [...games].sort((a, b) => a.endTime - b.endTime).map((g) => g[g.userColor].rating), advice: [],
  }

  const found: [number, string][] = []
  const moves = r.speed.reduce((s, x) => s + x.moves, 0)
  const errors = r.speed.reduce((s, x) => s + x.errors, 0)
  const mean = moves ? (errors / moves) * 100 : 0
  const worst = r.speed.filter((x) => x.moves >= 40 && x.errors >= 4).sort((a, b) => b.rate - a.rate)[0]
  if (worst && worst.rate >= mean * 1.3) {
    const fast = r.speed.indexOf(worst) === 0
    found.push([worst.rate / mean, `Sbagli di più quando pensi ${worst.label}: ${round(worst.rate)} errori importanti ogni 100 mosse, contro ${round(mean)} di media. ${fast ? 'Prima di muovere, conta fino a tre e controlla scacchi e catture.' : 'Sono le posizioni difficili: scegli due mosse candidate e confronta solo quelle.'}`])
  }
  const { after, rest } = r.tilt
  if (after.n >= 6 && rest.n >= 6 && points(rest) - points(after) >= 12) {
    found.push([1 + (points(rest) - points(after)) / 40, `Subito dopo una sconfitta fai ${round(points(after))} punti su 100, nelle altre partite ${round(points(rest))}. Quando perdi, fai una pausa prima di rigiocare.`])
  }
  if (r.total.loss >= 8 && r.losses.time / r.total.loss >= 0.25) {
    found.push([1 + r.losses.time / r.total.loss, `${r.losses.time} sconfitte su ${r.total.loss} arrivano per il tempo finito. Prova una cadenza più lunga, o una con qualche secondo in più a ogni mossa.`])
  }
  const gap = points(r.white) - points(r.black)
  if (r.white.n >= 8 && r.black.n >= 8 && Math.abs(gap) >= 15) {
    found.push([1 + Math.abs(gap) / 50, `Con il ${gap > 0 ? 'Nero' : 'Bianco'} fai molta più fatica: ${round(Math.min(points(r.white), points(r.black)))} punti su 100 contro ${round(Math.max(points(r.white), points(r.black)))}.`])
  }
  const weak = r.openings.filter((o) => o.n >= 5).sort((a, b) => points(a) - points(b))[0]
  if (weak && points(weak) <= Math.min(38, points(r.total) - 10)) {
    found.push([1.2, `L'apertura che ti costa di più è ${weak.name}, con il ${weak.color === 'white' ? 'Bianco' : 'Nero'}: ${round(points(weak))} punti su 100 in ${weak.n} partite.`])
  }
  r.advice = found.sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, text]) => text)
  return r
}
