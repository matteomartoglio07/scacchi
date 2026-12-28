import { Chess, type Color as Side, type Move, type PieceSymbol, type Square } from 'chess.js'

export const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
/** Come VALUE, ma il re viene prima di tutto. */
export const worth = (p: PieceSymbol) => (p === 'k' ? 99 : VALUE[p])
export const foe = (c: Side): Side => (c === 'w' ? 'b' : 'w')

export interface Target { type: PieceSymbol; square: Square }

const RAYS: Partial<Record<PieceSymbol, [number, number][]>> = {
  r: [[1, 0], [-1, 0], [0, 1], [0, -1]],
  b: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
}
RAYS.q = [...RAYS.r!, ...RAYS.b!]

export const pieces = (board: Chess, side: Side): Target[] =>
  board.board().flat().flatMap((p) => (p && p.color === side ? [{ type: p.type, square: p.square }] : []))

/** I due pezzi nemici in fila davanti a un pezzo a lunga gittata: inchiodatura o infilata. */
export function alignment(move: Move): { kind: 'pin' | 'skewer'; front: Target; back: Target } | null {
  const piece = move.promotion ?? move.piece
  const board = new Chess(move.after)
  if (board.attackers(move.to, foe(move.color)).length > board.attackers(move.to, move.color).length) return null
  for (const [dx, dy] of RAYS[piece] ?? []) {
    const line: Target[] = []
    let x = move.to.charCodeAt(0) + dx
    let y = Number(move.to[1]) + dy
    for (; x >= 97 && x <= 104 && y >= 1 && y <= 8 && line.length < 2; x += dx, y += dy) {
      const square = (String.fromCharCode(x) + y) as Square
      const p = board.get(square)
      if (!p) continue
      if (p.color === move.color) break
      line.push({ type: p.type, square })
    }
    if (line.length < 2 || line[0].type === 'p') continue
    const [front, back] = line
    if (worth(back.type) > worth(front.type) && worth(back.type) > VALUE[piece]) return { kind: 'pin', front, back }
    if (worth(front.type) > worth(back.type) && worth(front.type) > VALUE[piece] && back.type !== 'p') return { kind: 'skewer', front, back }
  }
  return null
}

/** Un pezzo che non si è mosso attacca all'improvviso un bersaglio importante. */
export function discovery(move: Move): { by: Target; target: Target } | null {
  const before = new Chess(move.before)
  const after = new Chess(move.after)
  const enemy = foe(move.color)
  for (const target of pieces(after, enemy)) {
    if (target.type === 'p') continue
    const old = before.attackers(target.square, move.color)
    for (const square of after.attackers(target.square, move.color)) {
      // Con l'arrocco si muove anche la torre: non è una scoperta.
      if (square === move.to || old.includes(square) || before.get(square)?.color !== move.color) continue
      const type = after.get(square)!.type
      if (RAYS[type] && (worth(target.type) > VALUE[type] || after.attackers(target.square, enemy).length === 0)) return { by: { type, square }, target }
    }
  }
  return null
}

/** Punti che `side` guadagna catturando in `square`, a scambio concluso. Zero se non conviene. */
function gainOn(board: Chess, square: Square, side: Side): number {
  const target = board.get(square)
  if (!target) return 0
  const from = board.attackers(square, side).sort((a, b) => worth(board.get(a)!.type) - worth(board.get(b)!.type))[0]
  if (!from) return 0
  const taker = board.get(from)!
  if (taker.type === 'k' && board.attackers(square, foe(side)).length > 0) return 0
  board.remove(from)
  board.remove(square)
  board.put(taker, square)
  const back = gainOn(board, square, foe(side))
  board.remove(square)
  board.put(target, square)
  board.put(taker, from)
  return Math.max(0, VALUE[target.type] - back)
}

export interface Loose extends Target { gain: number }

/** Pezzi di `owner` che l'avversario può catturare guadagnandoci, dal più prezioso. */
export function exposed(fen: string, owner: Side): Loose[] {
  const board = new Chess(fen)
  return pieces(board, owner)
    .filter((p) => p.type !== 'k')
    .map((p) => ({ ...p, gain: gainOn(board, p.square, foe(owner)) }))
    .filter((p) => p.gain > 0)
    .sort((a, b) => b.gain - a.gain)
}

/** Il matto che `side` darebbe se toccasse a lui muovere. */
export function mateThreat(fen: string, side: Side): Move | null {
  const f = fen.split(' ')
  f[1] = side
  f[3] = '-'
  try {
    const board = new Chess(f.join(' '))
    // Se è già sotto scacco chi deve subire la minaccia, la posizione girata non è regolare.
    if (board.attackers(pieces(board, foe(side)).find((p) => p.type === 'k')!.square, side).length) return null
    return board.moves({ verbose: true }).find((m) => m.san.endsWith('#')) ?? null
  } catch {
    return null
  }
}

/** Case raggiunte da un pezzo. */
export function reach(board: Chess, from: Square, side: Side): number {
  let n = 0
  for (let x = 97; x <= 104; x++) {
    for (let y = 1; y <= 8; y++) {
      const s = (String.fromCharCode(x) + y) as Square
      if (board.get(s)?.color !== side && board.attackers(s, side).includes(from)) n++
    }
  }
  return n
}

/** Nessun pedone nemico può più fermare o catturare questo pedone. */
export function isPassed(board: Chess, square: Square, side: Side): boolean {
  const file = square.charCodeAt(0)
  const rank = Number(square[1])
  return !pieces(board, foe(side)).some((p) => p.type === 'p' && Math.abs(p.square.charCodeAt(0) - file) <= 1 &&
    (side === 'w' ? Number(p.square[1]) > rank : Number(p.square[1]) < rank))
}

/** Pezzi grandi e piccoli rimasti in tutto: serve a riconoscere il finale. */
export const officers = (board: Chess) => board.board().flat().filter((p) => p && p.type !== 'p' && p.type !== 'k').length

export type Phase = 'opening' | 'middle' | 'end'
/** Fase della partita, con criteri semplici simili a quelli di Lichess. */
export function phaseOf(fen: string): Phase {
  const board = new Chess(fen)
  const left = officers(board)
  if (left <= 6) return 'end'
  if (left <= 10) return 'middle'
  const home = (rank: number, side: Side) => 'abcdefgh'.split('').filter((f) => { const p = board.get((f + rank) as Square); return p && p.color === side && p.type !== 'k' && p.type !== 'r' }).length
  // Apertura finché almeno uno dei due ha ancora più di un pezzo da sviluppare.
  return Number(fen.split(' ')[5]) <= 15 && Math.max(home(1, 'w'), home(8, 'b')) >= 2 ? 'opening' : 'middle'
}
