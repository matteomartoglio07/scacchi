import { Chess } from 'chess.js'
import { BOOK_GAMES } from '../data/book'
import { findWhite, flatten, homography, makeView, Tracker } from '../lib/vision'
import { corners, scene, shoot, type Scene } from './camera'

const START = new Chess().fen()

interface Options {
  game?: number
  limit?: number
  /** Errore, in punti, nel mettere gli angoli. */
  jitter?: number
  /** Ogni quante mosse la mano copre e se ne perde una. */
  skip?: number
}

/** Gioca una partita davanti alla telecamera finta e riferisce che cosa ha letto il riconoscimento. */
export function film(over: Partial<Scene>, { game = 0, limit = 34, jitter = 0, skip = 0 }: Options = {}) {
  const chess = new Chess()
  chess.loadPgn(BOOK_GAMES[game].moves)
  const list = chess.history({ verbose: true }).slice(0, limit)
  const base = scene(over)
  const m = homography(corners(base).map((p, i) => ({ x: p.x + jitter * (i % 2 ? 1 : -1), y: p.y + jitter * (i > 1 ? 1 : -1) })))
  let seed = 1
  const see = (fen: string, extra: Partial<Scene> = {}) => flatten(shoot(fen, scene({ ...over, ...extra, seed: seed++ })), m)
  const { rotation } = findWhite(see(START))
  const tracker = new Tracker(START, makeView(m, rotation, base.width, base.height))
  for (let i = 0; i < 6; i++) tracker.push(see(START))
  let asked = 0
  list.forEach((move, n) => {
    tracker.push(see(move.before, { hand: { x: base.width * 0.4, y: base.height * 0.45 } }))
    if (skip && n % skip === 0 && n < list.length - 1) return
    let unclear = false
    for (let i = 0; i < 32 && tracker.fen !== move.after; i++) {
      if (tracker.push(see(move.after)).state === 'unclear') { unclear = true; break }
    }
    if (tracker.fen === move.after) return
    if (!unclear) throw new Error(`${n + 1}. ${move.san}: letta una mossa sbagliata (${tracker.fen.split(" ")[0]})`)
    // Quando non è sicuro l'app chiede: chi gioca indica la mossa.
    asked++
    tracker.sync(move.after)
    for (let i = 0; i < 6; i++) tracker.push(see(move.after))
  })
  return { asked, moves: list.length }
}
