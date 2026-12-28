import { Chess, type Move, type Square } from 'chess.js'
import { forkTargets, materialSwing, playLine, sacrificed } from './comment'
import { alignment, discovery, foe, VALUE } from './patterns'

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
    if (discovery(m)) found.push('discoveredAttack')
    const row = alignment(m)
    if (row) found.push(row.kind)
  }
  if (moves.some((m) => m.color === side && m.promotion)) found.push('promotion')
  if (sacrificed(first)) found.push('sacrifice')
  return [...new Set(found)]
}
