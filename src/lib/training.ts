import type { Ply } from './analyse'
import type { Color, Game } from './chesscom'
import { materialSwing } from './comment'
import { isSerious, type Score } from './judge'
import { motifs } from './motifs'
import { THEMES, type Progress, type Puzzle } from './puzzles'

const DAY = 864e5
/** Giorni prima di rivedere una posizione corretta. Dopo l'ultimo passaggio l'errore è superato. */
const WAIT = [1, 3, 7, 21]
export const MASTERED = WAIT.length

/** Posizione in cui l'utente ha sbagliato, da ripassare come esercizio. */
export interface Mistake {
  id: string
  gameId: string
  /** Quando è finita la partita, in secondi. */
  date?: number
  fen: string
  last?: string
  best: string
  /** Mossa giocata, in notazione italiana. */
  played: string
  /** Mossa giocata, in notazione e2e4. */
  uci?: string
  versus: string
  /** Seguito migliore, dalla posizione dell'errore. */
  line?: string[]
  /** Come l'avversario poteva punire l'errore. */
  reply?: string[]
  /** Tattica concessa all'avversario, occasione non vista, oppure scelta di posizione. */
  role?: Role
  themes?: string[]
  /** Quante volte di fila è stata ripassata con successo. */
  level?: number
  /** Da quando va ripassata, in millisecondi. */
  due?: number
  /** Usato dalle prime versioni al posto di `level`. */
  solved?: boolean
}
export type Role = 'allowed' | 'missed' | 'quiet'
export type Scanned = Record<string, { at: number; version: number }>
export type Training = Record<string, boolean[]>

export const levelOf = (m: Mistake) => m.level ?? (m.solved ? 1 : 0)
export const isMastered = (m: Mistake) => levelOf(m) >= MASTERED
export const isDue = (m: Mistake, now = Date.now()) => !isMastered(m) && (m.due ?? 0) <= now

/** Sposta in avanti il ripasso se la mossa è stata trovata al primo tentativo, altrimenti ricomincia. */
export function reviewed(m: Mistake, won: boolean, now = Date.now()): Mistake {
  const level = won ? levelOf(m) + 1 : 0
  return { ...m, level, solved: undefined, due: won ? now + (WAIT[level - 1] ?? 0) * DAY : now + DAY / 2 }
}

const mateFor = (s: Score, color: Color) => ('mate' in s ? (color === 'white' ? s.mate : -s.mate) : 0)

/** Capisce che cosa è andato storto: una tattica subita, una non vista, o una scelta di posizione. */
export function diagnose(ply: Pick<Ply, 'color' | 'fenBefore' | 'fen' | 'uci' | 'score' | 'bestLine' | 'replyLine'>, before: Score): { role: Role; themes: string[] } {
  const side = ply.color === 'white' ? 'w' : 'b'
  const missed = () => motifs(ply.fenBefore, ply.bestLine)
  const allowed = () => motifs(ply.fen, ply.replyLine)
  const hadMate = mateFor(before, ply.color) > 0
  const getsMated = mateFor(ply.score, ply.color) < 0
  if (getsMated && mateFor(before, ply.color) >= 0) return { role: 'allowed', themes: allowed().length ? allowed() : ['mateIn3'] }
  if (hadMate && mateFor(ply.score, ply.color) <= 0) return { role: 'missed', themes: missed().length ? missed() : ['mateIn3'] }
  // Il conto parte da prima della mossa: una ripresa dopo uno scambio alla pari non è una tattica subita.
  if (materialSwing(ply.fenBefore, [ply.uci, ...ply.replyLine], side) <= -1) return { role: 'allowed', themes: allowed().length ? allowed() : ['calcolo'] }
  if (materialSwing(ply.fenBefore, ply.bestLine, side) >= 1) return { role: 'missed', themes: missed().length ? missed() : ['calcolo'] }
  return { role: 'quiet', themes: [] }
}

export function mistakeFrom(
  game: Pick<Game, 'id' | 'white' | 'black'> & { endTime?: number }, color: Color, plies: Ply[], i: number, startScore: Score,
): Mistake | null {
  const p = plies[i]
  if (!isSerious(p.verdict) || !p.bestLine[0]) return null
  return {
    id: `${game.id}-${i}`, gameId: game.id, date: game.endTime, fen: p.fenBefore, last: plies[i - 1]?.uci, best: p.bestLine[0],
    played: p.san, uci: p.uci, versus: game[color === 'white' ? 'black' : 'white'].name, line: p.bestLine, reply: p.replyLine,
    ...diagnose(p, plies[i - 1]?.score ?? startScore),
  }
}

export function mergeMistakes(old: Mistake[], gameId: string, found: Mistake[]): Mistake[] {
  const known = new Map(old.map((m) => [m.id, m]))
  const fresh = found.map((m) => {
    const was = known.get(m.id)
    return was ? { ...m, level: levelOf(was), due: was.due } : m
  })
  return [...old.filter((m) => m.gameId !== gameId), ...fresh].sort((a, b) => (a.date ?? 0) - (b.date ?? 0)).slice(-600)
}

/* Punti deboli */

const NAMES: Record<string, [string, string]> = {
  matto: ['Scacco matto', 'Vedere il matto, quando c’è e quando lo minaccia l’avversario.'],
  calcolo: ['Calcolo degli scambi', 'Contare chi guadagna alla fine di una serie di catture.'],
  posizione: ['Scelte di posizione', 'Nessun pezzo perso, ma la posizione peggiora.'],
}
export function groupInfo(group: string): { name: string; about: string } {
  const theme = THEMES.find((t) => t.id === group)
  const [name, about] = theme ? [theme.name, theme.about] : NAMES[group] ?? [group, '']
  return { name, about }
}

/** Punto debole a cui appartiene un errore. */
export function groupOf(m: Pick<Mistake, 'role' | 'themes'>): string {
  const first = m.themes?.[0]
  if (!m.role || m.role === 'quiet' || !first) return 'posizione'
  if (first.startsWith('mateIn')) return 'matto'
  // Un sacrificio senza altri temi si capisce solo contando le mosse.
  return first === 'sacrifice' ? 'calcolo' : first
}

/** Temi degli esercizi che allenano un punto debole. */
const THEMES_FOR: Record<string, string[]> = {
  matto: ['mateIn1', 'mateIn2', 'mateIn3'],
  calcolo: ['deflection', 'attraction', 'sacrifice', 'hangingPiece'],
  posizione: ['defensiveMove', 'endgame'],
}
const trains = (group: string) => THEMES_FOR[group] ?? [group]

export interface Weakness {
  group: string
  allowed: number
  missed: number
  total: number
  /** Importanza: contano di più gli errori recenti e i temi in cui gli esercizi non riescono ancora. */
  weight: number
  /** Errori ogni 10 partite, prima e adesso. Assente se le partite sono poche. */
  trend?: { before: number; now: number }
}

const RECENT = 10

export function weaknesses(mistakes: Mistake[], scanned: Scanned, training: Training = {}): Weakness[] {
  const order = Object.entries(scanned).sort(([, a], [, b]) => b.at - a.at).map(([id]) => id)
  const place = new Map(order.map((id, i) => [id, i]))
  const groups = new Map<string, Weakness & { now: number }>()
  for (const m of mistakes) {
    const at = place.get(m.gameId)
    if (!m.role || at === undefined) continue
    const group = groupOf(m)
    const w = groups.get(group) ?? { group, allowed: 0, missed: 0, total: 0, weight: 0, now: 0 }
    w.total++
    if (m.role === 'allowed') w.allowed++
    if (m.role === 'missed') w.missed++
    if (at < RECENT) w.now++
    w.weight += 0.95 ** at
    groups.set(group, w)
  }
  return [...groups.values()].map(({ now, ...w }): Weakness => {
    const results = training[w.group] ?? []
    const rate = results.length >= 5 ? results.filter(Boolean).length / results.length : 0
    // Le scelte di posizione si allenano peggio con gli esercizi: pesano meno.
    const weight = w.weight * (1 - rate / 2) * (w.group === 'posizione' ? 0.3 : 1)
    const older = order.length - RECENT
    const trend = older >= RECENT && w.total >= 4 ? { before: ((w.total - now) / older) * 10, now } : undefined
    return { ...w, weight, trend }
  }).sort((a, b) => b.weight - a.weight)
}

/* Posizioni ricreate */

const swapCase = (s: string) => s.replace(/[a-z]/gi, (c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()))
const mirrorFile = (f: string) => String.fromCharCode(201 - f.charCodeAt(0))

/** Stessa posizione a colori invertiti: il Bianco diventa il Nero e la scacchiera si ribalta. */
export function flipColors(fen: string): string {
  const [board, turn, castling, ep, half, full] = fen.split(' ')
  const rights = castling === '-' ? '-' : [...swapCase(castling)].sort().join('')
  return [
    swapCase(board.split('/').reverse().join('/')), turn === 'w' ? 'b' : 'w', rights,
    ep === '-' ? '-' : ep[0] + (9 - Number(ep[1])), half, full,
  ].join(' ')
}
/** Stessa posizione allo specchio, destra e sinistra scambiate. Impossibile finché si può arroccare. */
export function flipSides(fen: string): string | null {
  const [board, turn, castling, ep, half, full] = fen.split(' ')
  if (castling !== '-') return null
  return [
    board.split('/').map((r) => [...r].reverse().join('')).join('/'), turn, '-', ep === '-' ? '-' : mirrorFile(ep[0]) + ep[1], half, full,
  ].join(' ')
}
const mapMove = (uci: string, square: (s: string) => string) => square(uci.slice(0, 2)) + square(uci.slice(2, 4)) + uci.slice(4)
export const flipMoveColors = (uci: string) => mapMove(uci, (s) => s[0] + (9 - Number(s[1])))
export const flipMoveSides = (uci: string) => mapMove(uci, (s) => mirrorFile(s[0]) + s[1])

/* Sessione */

export type Kind = 'correct' | 'punish' | 'similar'
export interface Exercise {
  id: string
  kind: Kind
  group: string
  puzzle: Puzzle
  mistake?: Mistake
  /** Mosse da mostrare alla fine: il seguito completo. */
  line?: string[]
  /** La posizione è una versione trasformata di quella della partita. */
  recreated?: boolean
}

type View = { fen: string; move: (uci: string) => string }
/** A ogni ripasso la posizione cambia aspetto: così si ricorda l'idea e non la mossa. */
function viewOf(m: Mistake): View & { recreated: boolean } {
  const same: View = { fen: m.fen, move: (u) => u }
  const colors: View = { fen: flipColors(m.fen), move: flipMoveColors }
  const mirrored = flipSides(m.fen)
  const sides: View = mirrored ? { fen: mirrored, move: flipMoveSides } : colors
  const view = [same, colors, sides, same][levelOf(m)] ?? same
  return { ...view, recreated: view !== same }
}

export function correction(m: Mistake): Exercise {
  const v = viewOf(m)
  const line = (m.line ?? [m.best]).map(v.move)
  return {
    id: `correct-${m.id}-${levelOf(m)}`, kind: 'correct', group: groupOf(m), mistake: m, recreated: v.recreated, line,
    puzzle: { id: m.id, fen: v.fen, last: '', solution: [line[0]], rating: 0, themes: m.role === 'missed' ? m.themes ?? [] : [] },
  }
}

/** Dall'altra parte della scacchiera: punisci l'errore come avrebbe potuto fare l'avversario. */
export function punishment(m: Mistake): Exercise | null {
  if (m.role !== 'allowed' || !m.uci || !m.reply?.[0]) return null
  return {
    id: `punish-${m.id}`, kind: 'punish', group: groupOf(m), mistake: m, line: m.reply,
    puzzle: { id: `punish-${m.id}`, fen: m.fen, last: m.uci, solution: [m.reply[0]], rating: 0, themes: m.themes ?? [] },
  }
}

const pieces = (fen: string) => fen.split(' ')[0].replace(/[^a-z]/gi, '').length
const phase = (fen: string) => (pieces(fen) > 24 ? 0 : pieces(fen) > 12 ? 1 : 2)

/** Esercizi con lo stesso tema dell'errore, preferendo livello e fase della partita vicini. */
export function similar(all: Puzzle[], group: string, progress: Progress, like: Mistake | undefined, skip: Set<string>, random = Math.random): Exercise | null {
  const themes = trains(group)
  const pool = all.filter((p) => !skip.has(p.id) && p.themes.some((t) => themes.includes(t)))
  const fresh = pool.filter((p) => !(p.id in progress.done))
  const failed = pool.filter((p) => progress.done[p.id] === false)
  const from = fresh.length ? fresh : failed.length ? failed : pool
  if (!from.length) return null
  const cost = (p: Puzzle) => Math.abs(p.rating - progress.rating) + (like && phase(p.fen) !== phase(like.fen) ? 120 : 0)
  const near = from.map((p) => [cost(p), p] as const).sort((a, b) => a[0] - b[0]).slice(0, 10)
  const puzzle = near[Math.floor(random() * near.length)][1]
  return { id: puzzle.id, kind: 'similar', group, puzzle, mistake: like }
}

export const SESSION = 8

interface Plan {
  mistakes: Mistake[]
  weak: Weakness[]
  puzzles: Puzzle[]
  progress: Progress
  /** Allena un solo punto debole. */
  only?: string
  now?: number
  random?: () => number
}

/** Alterna posizioni delle proprie partite ed esercizi simili, partendo dai punti più deboli. */
export function buildSession({ mistakes, weak, puzzles, progress, only, now = Date.now(), random = Math.random }: Plan): Exercise[] {
  const rank = new Map(weak.map((w, i) => [w.group, i]))
  const mine = mistakes.filter((m) => m.role && (!only || groupOf(m) === only))
    .sort((a, b) => (rank.get(groupOf(a)) ?? 99) - (rank.get(groupOf(b)) ?? 99) || (b.date ?? 0) - (a.date ?? 0))
  const due = mine.filter((m) => isDue(m, now))
  // Prima i ripassi già avviati, poi un errore per ogni punto debole.
  const started = due.filter((m) => levelOf(m) > 0)
  const firsts = due.filter((m, i) => levelOf(m) === 0 && due.findIndex((x) => levelOf(x) === 0 && groupOf(x) === groupOf(m)) === i)
  const own = [...new Set([...started.slice(0, 2), ...firsts, ...due])].slice(0, 3)
  const rivals = mine.filter((m) => m.role === 'allowed' && !own.includes(m))
  const punish = rivals.slice(0, 10).sort(() => random() - 0.5).slice(0, 2).map(punishment).filter((e): e is Exercise => !!e)
  const personal: Exercise[] = []
  for (let i = 0; i < 3; i++) {
    if (own[i]) personal.push(correction(own[i]))
    if (punish[i]) personal.push(punish[i])
  }

  // Mentre le partite vengono riesaminate la classifica può mancare: bastano gli errori già noti.
  const ranked = [...new Set([...weak.map((w) => w.group), ...mine.map(groupOf)])]
  const tactical = ranked.filter((g) => g !== 'posizione')
  const groups = only ? [only] : (tactical.length ? tactical : ranked).slice(0, 3)
  const turns = groups.length > 1 ? [0, 1, 0, 2, 0, 1, 0, 2].map((i) => groups[Math.min(i, groups.length - 1)]) : Array(SESSION).fill(groups[0])
  const skip = new Set<string>()
  const session: Exercise[] = []
  for (let i = 0; session.length < SESSION; i++) {
    if (personal.length && i % 2 === 0) {
      session.push(personal.shift()!)
      continue
    }
    const group: string | undefined = turns[skip.size % turns.length]
    const next = group && similar(puzzles, group, progress, mine.find((m) => groupOf(m) === group), skip, random)
    if (next) {
      skip.add(next.puzzle.id)
      session.push(next)
    } else if (personal.length) session.push(personal.shift()!)
    else break
  }
  return session
}
