import { Chess, type Color as Side, type Move, type PieceSymbol, type Square } from 'chess.js'
import { forkTargets, materialSwing, playLine, sacrificed, VALUE } from './comment'

const RAYS: Partial<Record<PieceSymbol, [number, number][]>> = {
  r: [[1, 0], [-1, 0], [0, 1], [0, -1]],
  b: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
}
RAYS.q = [...RAYS.r!, ...RAYS.b!]
const worth = (p: PieceSymbol) => (p === 'k' ? 99 : VALUE[p])
const foe = (c: Side): Side => (c === 'w' ? 'b' : 'w')

/** I due pezzi nemici in fila davanti a un pezzo a lunga gittata: inchiodatura o infilata. */
function alignment(move: Move): 'pin' | 'skewer' | null {
  const piece = move.promotion ?? move.piece
  const board = new Chess(move.after)
  if (board.attackers(move.to, foe(move.color)).length > board.attackers(move.to, move.color).length) return null
  for (const [dx, dy] of RAYS[piece] ?? []) {
    const line: PieceSymbol[] = []
    let x = move.to.charCodeAt(0) + dx
    let y = Number(move.to[1]) + dy
    for (; x >= 97 && x <= 104 && y >= 1 && y <= 8 && line.length < 2; x += dx, y += dy) {
      const p = board.get((String.fromCharCode(x) + y) as Square)
      if (!p) continue
      if (p.color === move.color) break
      line.push(p.type)
    }
    if (line.length < 2 || line[0] === 'p') continue
    const [front, back] = line.map(worth)
    if (back > front && back > VALUE[piece]) return 'pin'
    if (front > back && front > VALUE[piece] && line[1] !== 'p') return 'skewer'
  }
  return null
}

/** Un pezzo che non si è mosso attacca all'improvviso un bersaglio importante. */
function discovers(move: Move): boolean {
  const before = new Chess(move.before)
  const after = new Chess(move.after)
  const enemy = foe(move.color)
  return after.board().flat().some((p) => {
    if (!p || p.color !== enemy || p.type === 'p') return false
    const old = before.attackers(p.square, move.color)
    return after.attackers(p.square, move.color).some((s) => {
      if (s === move.to || old.includes(s)) return false
      const by = after.get(s)!.type
      return RAYS[by] && (worth(p.type) > VALUE[by] || after.attackers(p.square, enemy).length === 0)
    })
  })
}

/** Matto sull'ultima traversa con il re chiuso dai propri pezzi (stessa definizione di Lichess). */
function backRank(mate: Move): boolean {
  const board = new Chess(mate.after)
  const enemy = foe(mate.color)
  const king = board.board().flat().find((p) => p?.type === 'k' && p.color === enemy)!
  if (king.square[1] !== (enemy === 'w' ? '1' : '8')) return false
  const front = enemy === 'w' ? '2' : '7'
  const shut = [-1, 0, 1].every((d) => {
    const file = king.square.charCodeAt(0) + d
    if (file < 97 || file > 104) return true
    const square = (String.fromCharCode(file) + front) as Square
    return board.get(square)?.color === enemy && board.attackers(square, mate.color).length === 0
  })
  return shut && board.attackers(king.square, mate.color).some((s) => s[1] === king.square[1])
}

/**
 * Temi tattici del seguito `line`, dal più caratteristico. Vuoto se non si guadagna niente di concreto.
 * Usa gli stessi nomi degli esercizi di Lichess.
 */
export function motifs(fen: string, line: string[]): string[] {
  const moves = playLine(fen, line)
  if (!moves.length) return []
  const side = moves[0].color
  const found: string[] = []
  const end = moves.findIndex((m) => m.san.endsWith('#'))
  if (end >= 0 && moves[end].color === side) {
    if (backRank(moves[end])) found.push('backRankMate')
    if (end <= 4) found.push(`mateIn${end / 2 + 1}`)
    if (sacrificed(moves[0])) found.push('sacrifice')
    return found.length ? found : ['mateIn3']
  }
  if (materialSwing(fen, line, side) < 2) return []
  const [first] = moves
  const reply = moves[1]
  const net = (first.captured ? VALUE[first.captured] : 0) - (reply?.captured && reply.to === first.to ? VALUE[first.piece] : 0)
  if (first.captured && first.captured !== 'p' && net >= 2) found.push('hangingPiece')
  for (const m of [moves[0], moves[2]]) {
    if (!m) continue
    if (forkTargets(m).length >= 2) found.push('fork')
    if (discovers(m)) found.push('discoveredAttack')
    const line = alignment(m)
    if (line) found.push(line)
  }
  if (moves.some((m) => m.color === side && m.promotion)) found.push('promotion')
  if (sacrificed(first)) found.push('sacrifice')
  return [...new Set(found)]
}
