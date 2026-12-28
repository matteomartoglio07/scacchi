import { Chess } from 'chess.js'
import { sanIt, uciMove } from './comment'
import type { Case, Guide, Line } from './guides'
import { openingIt, positionKey, type Openings } from './openings'
import { DEPTH, type Opening, type Spot } from './repertoire'
import { points } from './stats'
import type { Mistake } from './training'

/** Mosse e2e4 di una sequenza scritta in notazione inglese. */
export function uciOf(moves: string): string[] {
  const chess = new Chess()
  return moves.split(' ').map((m) => chess.move(m).lan)
}
const visits = (s?: Spot) => s?.moves.reduce((n, m) => n + m.t.n, 0) ?? 0
const keyAfter = (path: string[]) => {
  const chess = new Chess()
  path.forEach((u) => chess.move(uciMove(u)))
  return positionKey(chess.fen())
}

export interface Known<T> { item: T; path: string[]; times: number }

/** Varianti consigliate e quante volte l'utente le ha già giocate, contate dove si separano dalle altre. */
export function linesFor(guide: Guide, o: Opening): Known<Line>[] {
  const paths = guide.lines.map((l) => uciOf(l.moves))
  return guide.lines.map((item, i) => {
    let apart = 1
    while (apart < paths[i].length && paths.some((p, j) => j !== i && p.slice(0, apart).join() === paths[i].slice(0, apart).join())) apart++
    return { item, path: paths[i], times: visits(o.spots.get(keyAfter(paths[i].slice(0, apart)))) }
  })
}

/** Situazioni possibili, prima quelle già capitate. */
export function casesFor(guide: Guide, o: Opening): Known<Case>[] {
  return guide.cases
    .map((item) => { const path = uciOf(item.moves); return { item, path, times: visits(o.spots.get(keyAfter(path))) } })
    .sort((a, b) => b.times - a.times)
}

/** Per le aperture senza una guida scritta: le varianti con un nome che partono da quello che si gioca di solito. */
export function branches(o: Opening, book: Openings, max = 5): Line[] {
  const chess = new Chess()
  const sans: string[] = []
  for (let i = 0; i < 6; i++) {
    const usual = [...(o.spots.get(positionKey(chess.fen()))?.moves ?? [])].sort((a, b) => b.t.n - a.t.n)[0]
    if (!usual) break
    const move = chess.move(usual.san)
    if (!(positionKey(move.after) in book)) { chess.undo(); break }
    sans.push(move.san)
    if (openingIt(book[positionKey(move.after)]).split(', ')[0] === o.name) break
  }
  const found = new Map<string, Line>()
  // Si cerca a strati: prima le varianti più vicine, che sono anche le più comuni.
  let layer = [sans]
  for (let depth = 0; depth < 3 && found.size < max && sans.length; depth++) {
    const next: string[][] = []
    for (const line of layer) {
      const at = new Chess()
      line.forEach((s) => at.move(s))
      for (const m of at.moves({ verbose: true })) {
        const key = positionKey(m.after)
        if (!(key in book)) continue
        const moves = [...line, m.san]
        next.push(moves)
        const name = openingIt(book[key])
        if (name.startsWith(`${o.name}, `) && !found.has(name)) found.set(name, { name: name.split(', ')[1], moves: moves.join(' '), why: '' })
      }
    }
    layer = next.slice(0, 60)
  }
  return [...found.values()].slice(0, max)
}

export interface Tip { text: string; /** Errore da rigiocare. */ mistake?: string }

/** Consigli ricavati dalle partite dell'utente in questa apertura, dal più utile. */
export function improve(o: Opening, mistakes: Mistake[]): Tip[] {
  const tips: Tip[] = []
  const ids = new Set(o.games.map((g) => g.id))
  const early = mistakes.filter((m) => ids.has(m.gameId) && (Number(m.fen.split(' ')[5]) - 1) * 2 < DEPTH)
  const places = new Map<string, Mistake[]>()
  for (const m of early) places.set(positionKey(m.fen) + m.uci, [...(places.get(positionKey(m.fen) + m.uci) ?? []), m])
  const worst = [...places.values()].sort((a, b) => b.length - a.length || Number(a[0].fen.split(' ')[5]) - Number(b[0].fen.split(' ')[5]))
  for (const list of worst.slice(0, 2)) {
    const m = list.at(-1)!
    const [, turn, , , , full] = m.fen.split(' ')
    const best = new Chess(m.fen).move(uciMove(m.best))
    tips.push({ mistake: m.id, text: `Alla mossa ${full}${turn === 'w' ? '' : '…'} hai giocato ${m.played}${list.length > 1 ? ` in ${list.length} partite` : ` contro ${m.versus}`}: era meglio ${sanIt(best.san)}.` })
  }
  const long = o.games.filter((g) => g.long)
  const open = long.filter((g) => !g.castled).length
  if (open >= 2 && open * 2 >= long.length) tips.push({ text: `In ${open} partite su ${long.length} dopo dieci mosse non avevi ancora arroccato. Metti al sicuro il re prima di attaccare.` })
  const queen = o.games.filter((g) => g.queen).length
  if (o.name !== 'Difesa Scandinava' && queen >= 2 && queen * 2 >= o.t.n) tips.push({ text: `In ${queen} partite su ${o.t.n} hai mosso la donna nelle prime cinque mosse. Prima fai uscire cavalli e alfieri: la donna presa di mira ti fa perdere tempi.` })
  const weak = o.variants.filter((v) => v.t.n >= 2).sort((a, b) => points(a.t) - points(b.t))[0]
  if (weak && o.variants.length > 1 && points(weak.t) <= points(o.t) - 15) tips.push({ text: `La variante in cui fai meno punti è ${weak.name}: ${Math.round(points(weak.t))} su 100 in ${weak.t.n} partite. Comincia a ripassare da lì.` })
  return tips
}
