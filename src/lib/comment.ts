import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js'
import type { Color } from './chesscom'
import { isError, isSerious, winPercent, type Score, type Verdict } from './judge'

export const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const PIECE: Record<PieceSymbol, string> = {
  p: 'un pedone', n: 'un cavallo', b: 'un alfiere', r: 'una torre', q: 'la donna', k: 'il re',
}
const THE: Record<PieceSymbol, string> = {
  p: 'il pedone', n: 'il cavallo', b: "l'alfiere", r: 'la torre', q: 'la donna', k: 'il re',
}
const LETTER: Record<string, string> = { K: 'R', Q: 'D', R: 'T', B: 'A', N: 'C' }

/** Notazione italiana: Nf3 diventa Cf3, Qxe5 diventa Dxe5. */
export const sanIt = (san: string) => san.replace(/[KQRBN]/g, (c) => LETTER[c])

export const uciMove = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })

/** Applica le mosse del motore e le restituisce in forma estesa; si ferma alla prima non valida. */
export function playLine(fen: string, line: string[]): Move[] {
  const chess = new Chess(fen)
  const moves: Move[] = []
  for (const uci of line) {
    try {
      moves.push(chess.move(uciMove(uci)))
    } catch {
      break
    }
  }
  return moves
}

function balance(fen: string, side: 'w' | 'b'): number {
  let total = 0
  for (const row of new Chess(fen).board()) {
    for (const p of row) if (p) total += p.color === side ? VALUE[p.type] : -VALUE[p.type]
  }
  return total
}

/** Materiale guadagnato (o perso) da `side` lungo il seguito, senza fermarsi a metà di uno scambio. */
export function materialSwing(fen: string, line: string[], side: 'w' | 'b'): number {
  const moves = playLine(fen, line.slice(0, 12))
  let end = 0
  while (end < moves.length && (end < 5 || moves[end].captured)) end++
  return end === 0 ? 0 : balance(moves[end - 1].after, side) - balance(fen, side)
}

function materialName(points: number): string {
  if (points >= 8) return 'la donna'
  if (points >= 5) return 'una torre'
  if (points >= 3) return 'un pezzo'
  if (points === 2) return 'due punti di materiale'
  return 'un pedone'
}

export function forkTargets(move: Move): PieceSymbol[] {
  const chess = new Chess(move.after)
  const enemy = move.color === 'w' ? 'b' : 'w'
  if (chess.attackers(move.to, enemy).length > 0) return []
  const mine = VALUE[move.promotion ?? move.piece]
  const targets: PieceSymbol[] = []
  for (const row of chess.board()) {
    for (const p of row) {
      if (!p || p.color !== enemy || p.type === 'p') continue
      if (!chess.attackers(p.square, move.color).includes(move.to)) continue
      const undefended = chess.attackers(p.square, enemy).length === 0
      if (p.type === 'k' || VALUE[p.type] > mine || undefended) targets.push(p.type)
    }
  }
  return targets
}

const HOME: Partial<Record<PieceSymbol, Square[]>> = {
  n: ['b1', 'g1', 'b8', 'g8'], b: ['c1', 'f1', 'c8', 'f8'],
}

const foe = (c: 'w' | 'b') => (c === 'w' ? 'b' : 'w')
const rank = (p: PieceSymbol) => (p === 'k' ? 99 : VALUE[p])

function forkText(move: Move): string {
  const targets = forkTargets(move).sort((x, y) => rank(y) - rank(x))
  if (targets.length < 2) return ''
  const [a, b] = targets
  return `attacca insieme ${THE[a]} e ${a === b ? 'un altro pezzo uguale' : THE[b]}`
}

/** Pezzo offerto al sacrificio dalla mossa, se l'avversario può prenderlo con guadagno di materiale. */
export function sacrificed(move: Move): PieceSymbol | null {
  const chess = new Chess(move.after)
  const gained = move.captured ? VALUE[move.captured] : 0
  let best: PieceSymbol | null = null
  for (const take of chess.moves({ verbose: true })) {
    if (!take.captured || take.captured === 'p') continue
    const defended = chess.attackers(take.to, move.color).length > 0
    const loss = VALUE[take.captured] - (defended ? VALUE[take.piece] : 0) - gained
    if (loss >= 2 && (!best || VALUE[take.captured] > VALUE[best])) best = take.captured
  }
  return best
}

/** Che cosa fa la mossa, in una frase con soggetto sottinteso. Vuota se non c'è un motivo evidente. */
export function reason(move: Move, previous?: Move): string {
  if (move.san.endsWith('#')) return 'dà scacco matto'
  if (move.promotion) return `promuove il pedone e ottiene ${PIECE[move.promotion]}`
  const fork = forkText(move)
  if (fork) return fork
  const enemy = foe(move.color)
  const after = new Chess(move.after)
  const safe = after.attackers(move.to, enemy).length === 0
  if (move.captured) {
    if (previous?.captured && previous.to === move.to) return 'riprende il pezzo'
    if (!safe && move.captured !== 'p' && VALUE[move.captured] === VALUE[move.piece]) {
      return move.piece === 'q' ? 'cambia le donne' : 'cambia i pezzi'
    }
    return safe ? `cattura ${PIECE[move.captured]} senza essere ripresa` : `cattura ${PIECE[move.captured]}`
  }
  if (move.san.startsWith('O-O')) return 'mette al sicuro il re e attiva la torre'
  if (move.san.endsWith('+')) return 'dà scacco e obbliga a rispondere'
  if (safe) {
    const targets = after.board().flat().filter((p) =>
      p && p.color === enemy && p.type !== 'p' && p.type !== 'k' && after.attackers(p.square, move.color).includes(move.to) &&
      (VALUE[p.type] > VALUE[move.piece] || after.attackers(p.square, enemy).length === 0))
    if (targets.length) return `attacca ${THE[targets[0]!.type]} in ${targets[0]!.square}`
  }
  const wasAttacked = new Chess(move.before).attackers(move.from, enemy).length > 0
  if (move.piece !== 'p' && move.piece !== 'k' && wasAttacked && safe) return 'toglie il pezzo da una casa attaccata'
  if (HOME[move.piece]?.includes(move.from)) return 'sviluppa un pezzo'
  if (move.piece === 'p' && /^[de][45]$/.test(move.to)) return 'occupa il centro'
  return ''
}

function standing(win: number): string {
  if (win >= 85) return 'vinta'
  if (win >= 62) return 'migliore'
  if (win > 38) return 'equilibrata'
  if (win > 15) return 'peggiore'
  return 'persa'
}

export interface CommentInput {
  move: Move
  /** Mossa precedente dell'avversario, per riconoscere le riprese. */
  previous?: Move
  verdict: Verdict
  before: Score
  after: Score
  /** Seguito migliore dalla posizione prima della mossa. */
  bestLine: string[]
  /** Risposta migliore dell'avversario e seguito, dopo la mossa giocata. */
  replyLine: string[]
  /** Nome dell'apertura, per le mosse di teoria. */
  opening?: string
}

export interface Comment {
  text: string
  /** Regola pratica da ricordare, solo per gli errori con una causa riconoscibile. */
  lesson: string
}

const LESSON = {
  mated: "Prima di muovere, controlla tutti gli scacchi che l'avversario può dare.",
  mateMissed: 'Quando il re avversario è scoperto, prova ogni scacco prima di altre mosse.',
  hanging: 'Prima di lasciare la mossa, controlla quali tuoi pezzi restano senza difesa.',
  fork: "Occhio alle case da cui un pezzo avversario può attaccarne due dei tuoi.",
  tactic: "Chiediti sempre: qual è la mossa più fastidiosa che l'avversario può giocare adesso?",
  capture: 'A ogni turno guarda prima gli scacchi, poi le catture, poi le minacce.',
}

const mateFor = (s: Score, color: Color) => ('mate' in s ? (color === 'white' ? s.mate : -s.mate) : 0)
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function explain(input: CommentInput): Comment {
  const { move, previous, verdict, before, after, bestLine, replyLine, opening } = input
  const plain = (text: string): Comment => ({ text, lesson: '' })
  if (move.san.endsWith('#')) return plain('Scacco matto.')
  if (verdict === 'forced') return plain("Era l'unica mossa possibile.")
  if (verdict === 'book') return plain(opening ? `Mossa di teoria: ${opening}.` : 'Mossa di teoria.')

  const color: Color = move.color === 'w' ? 'white' : 'black'
  const now = standing(winPercent(after, color))
  const why = reason(move, previous)

  if (verdict === 'brilliant') {
    const piece = sacrificed(move)
    return plain(`Un sacrificio che funziona: offre ${piece ? THE[piece] : 'materiale'} e la posizione resta ${now}. Guarda che cosa succede se l'avversario accetta.`)
  }
  if (verdict === 'great') {
    return plain(`${why ? `${capital(why)}. ` : ''}Era l'unica mossa buona: tutte le altre peggioravano molto la posizione.`)
  }
  if (!isError(verdict)) {
    if (why) return plain(`${capital(why)}.`)
    return plain(verdict === 'best' ? 'La scelta più forte in questa posizione.' : 'Mossa solida: l’equilibrio della partita non cambia.')
  }

  const best = playLine(move.before, bestLine.slice(0, 1))[0]
  const bestSan = best ? sanIt(best.san) : ''
  const bestWhy = best ? reason(best, previous) : ''
  const better = best ? `Meglio ${bestSan}${bestWhy ? `, che ${bestWhy}` : ''}.` : ''
  const reply = playLine(move.after, replyLine.slice(0, 1))[0]
  const replySan = reply ? sanIt(reply.san) : ''
  const lost = -materialSwing(move.before, [move.lan, ...replyLine], move.color)
  const missed = materialSwing(move.before, bestLine, move.color)
  const hadMate = mateFor(before, color)
  const getsMated = -mateFor(after, color)

  const parts: string[] = []
  let lesson = ''
  let namedBest = false

  if (getsMated > 0 && hadMate >= 0 && reply) {
    parts.push(getsMated === 1 ? `Permette ${replySan}, scacco matto.` : `Permette lo scacco matto in ${getsMated}, che comincia con ${replySan}.`)
    lesson = LESSON.mated
  } else if (hadMate > 0 && mateFor(after, color) <= 0) {
    parts.push(hadMate === 1 ? `C'era ${bestSan}, scacco matto.` : `C'era lo scacco matto in ${hadMate}, a partire da ${bestSan}.`)
    lesson = LESSON.mateMissed
    namedBest = true
  } else if (lost >= 1 && reply) {
    const free = reply.captured && new Chess(reply.after).attackers(reply.to, move.color).length === 0
    const fork = forkText(reply)
    if (fork) {
      parts.push(`Permette ${replySan}, che ${fork}.`)
      lesson = LESSON.fork
    } else if (reply.captured && free) {
      parts.push(`Lascia ${THE[reply.captured]} in ${reply.to} senza difesa: ${replySan} lo cattura gratis.`.replace(
        /(la torre|la donna)(.*) lo cattura/, '$1$2 la cattura'))
      lesson = LESSON.hanging
    } else {
      parts.push(`Perde ${materialName(lost)}: la risposta forte è ${replySan}.`)
      lesson = LESSON.tactic
    }
  } else if (missed >= 1 && best) {
    parts.push(`Con ${bestSan} c'era da guadagnare ${materialName(missed)}.`)
    lesson = LESSON.capture
    namedBest = true
  } else {
    parts.push(reply ? `Non perde materiale, ma dopo ${replySan} l'avversario gioca più facilmente.` : 'Peggiora la posizione.')
  }

  if (verdict === 'miss') parts.unshift("L'avversario aveva appena sbagliato, ma l'occasione sfuma.")
  const was = standing(winPercent(before, color))
  if (isSerious(verdict) && was !== now) parts.push(`La posizione passa da ${was} a ${now}.`)
  if (better && !namedBest) parts.push(better)
  return { text: parts.join(' '), lesson: isSerious(verdict) ? lesson : '' }
}
