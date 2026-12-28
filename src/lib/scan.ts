import { ANALYSIS_VERSION, analyseGame, type Analysis, type Ply } from './analyse'
import type { Color, Game } from './chesscom'
import { Engine, type Evaluator } from './engine'
import { classify, isSerious, winPercent } from './judge'
import { loadOpenings, type Openings } from './openings'
import { loadAnalysis, loadLibrary, loadScanned, loadScanPaused, mistakesOf, recordMistakes, saveScanPaused } from './store'
import { onLibrary, PAGE } from './sync'
import type { Mistake } from './training'

/** Prima passata veloce: basta a trovare i punti sospetti, poi ricontrollati a fondo. */
const QUICK = 40_000

export interface ScanState {
  /** Partite già esaminate e partite da esaminare in tutto. */
  done: number
  total: number
  working: boolean
  paused: boolean
}

let state: ScanState = { done: 0, total: 0, working: false, paused: false }
const listeners = new Set<(s: ScanState) => void>()
const publish = (next: Partial<ScanState>) => {
  state = { ...state, ...next }
  listeners.forEach((f) => f(state))
}
export function onScan(f: (s: ScanState) => void): () => void {
  listeners.add(f)
  f(state)
  return () => { listeners.delete(f) }
}

interface Deep extends Evaluator { evaluate(fen: string, nodes?: number): ReturnType<Evaluator['evaluate']> }

/** Trova gli errori gravi dell'utente in una partita non ancora rivista. */
export async function findMistakes(game: Pick<Game, 'id' | 'white' | 'black' | 'pgn' | 'endTime'>, color: Color, engine: Deep, openings: Openings = {}): Promise<Mistake[]> {
  const quick = await analyseGame(game.pgn, { evaluate: (fen) => engine.evaluate(fen, QUICK) }, undefined, openings)
  const plies: Ply[] = [...quick.plies]
  let startScore = quick.startScore
  for (const [i, p] of quick.plies.entries()) {
    if (p.color !== color || !isSerious(p.verdict)) continue
    const before = await engine.evaluate(p.fenBefore)
    // Una partita finita non si valuta: il matto subito è già certo.
    const after = p.replyLine.length ? await engine.evaluate(p.fen) : { score: p.score, pv: [] }
    const loss = before.pv[0] === p.uci ? 0 : winPercent(before.score, color) - winPercent(after.score, color)
    const verdict = classify(loss)
    plies[i] = { ...p, verdict, score: after.score, bestLine: before.pv.slice(0, 7), replyLine: after.pv.slice(0, 6) }
    if (i) plies[i - 1] = { ...plies[i - 1], score: before.score }
    else startScore = before.score
  }
  return mistakesOf(game, { ...quick, plies, startScore } as Analysis, color)
}

let blocked = false
let wake: () => void = () => {}
/** Lascia tutto il processore alla pagina aperta, per esempio durante la revisione di una partita. */
export function holdScan(on: boolean) {
  blocked = on
  if (!on) wake()
}
export function pauseScan(paused: boolean) {
  saveScanPaused(paused)
  publish({ paused })
  if (!paused) wake()
}

/** Esamina in sottofondo le ultime partite, dalla più recente, finché l'app è aperta. */
export function startScan(user: string): () => void {
  let alive = true
  let busy = false
  let engine: Engine | null = null
  const failed = new Set<string>()
  const stopped = () => !alive || blocked || state.paused || document.hidden

  const work = async () => {
    if (busy) return
    busy = true
    try {
      while (alive) {
        const [lib, scanned] = await Promise.all([loadLibrary(user), loadScanned()])
        const games = lib?.games.slice(0, PAGE) ?? []
        const todo = games.filter((g) => scanned[g.id]?.version !== ANALYSIS_VERSION && !failed.has(g.id))
        if (!alive) return
        publish({ done: games.length - todo.length, total: games.length, working: todo.length > 0 && !stopped() })
        const game = todo[0]
        if (!game || stopped()) return
        try {
          const saved = await loadAnalysis(game.id)
          if (saved) {
            await recordMistakes(game.id, game.endTime, mistakesOf(game, saved, game.userColor))
            continue
          }
          engine ??= new Engine()
          const motor = engine
          // Se serve il processore ci si ferma tra una posizione e l'altra; la partita riprenderà da capo.
          const polite: Deep = { evaluate: (fen, nodes) => { if (stopped()) throw new Stop(); return motor.evaluate(fen, nodes) } }
          const found = await findMistakes(game, game.userColor, polite, await loadOpenings().catch(() => ({})))
          if (alive) await recordMistakes(game.id, game.endTime, found)
        } catch (err) {
          if (err instanceof Stop) continue
          // Una partita illeggibile non deve bloccare le altre.
          failed.add(game.id)
          engine?.dispose()
          engine = null
        }
      }
    } finally {
      busy = false
      engine?.dispose()
      engine = null
      if (alive) publish({ working: false })
    }
  }
  wake = work
  const off = onLibrary(() => { work() })
  document.addEventListener('visibilitychange', work)
  loadScanPaused().then((paused) => { publish({ paused }); work() })
  return () => {
    alive = false
    wake = () => {}
    off()
    document.removeEventListener('visibilitychange', work)
    engine?.dispose()
    state = { done: 0, total: 0, working: false, paused: false }
  }
}
class Stop extends Error {}
