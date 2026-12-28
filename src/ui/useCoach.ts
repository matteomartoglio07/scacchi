import { Chess } from 'chess.js'
import { useEffect, useRef, useState } from 'preact/hooks'
import { analyseGame, type Analysis } from '../lib/analyse'
import { Engine, type Evaluation, type Evaluator } from '../lib/engine'
import { loadOpenings } from '../lib/openings'

export interface Advice { moves: string; analysis?: Analysis; next?: Evaluation }

/** Analizza la partita mentre si gioca. Ogni posizione si valuta una volta sola. */
export function useCoach(moves: string[], enabled: boolean): Advice | undefined {
  const [advice, setAdvice] = useState<Advice>()
  const wanted = useRef(moves)
  const busy = useRef(false)
  const engine = useRef<Engine | null>(null)
  const alive = useRef(true)
  const known = useRef(new Map<string, Evaluation>())
  wanted.current = moves

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      engine.current?.dispose()
      engine.current = null
    }
  }, [])

  useEffect(() => {
    if (!enabled || busy.current) return
    busy.current = true
    const cached: Evaluator = {
      async evaluate(fen) {
        const old = known.current.get(fen)
        if (old) return old
        engine.current ??= new Engine()
        const e = await engine.current.evaluate(fen)
        known.current.set(fen, e)
        return e
      },
    }
    ;(async () => {
      const openings = await loadOpenings()
      let done: string | undefined
      while (alive.current && done !== wanted.current.join()) {
        const list = wanted.current
        const chess = new Chess()
        list.forEach((m) => chess.move(m))
        const analysis = list.length ? await analyseGame(chess.pgn(), cached, () => {}, openings) : undefined
        const next = chess.isGameOver() ? undefined : await cached.evaluate(chess.fen())
        done = list.join()
        if (alive.current && done === wanted.current.join()) setAdvice({ moves: done, analysis, next })
      }
    })().catch(() => {}).finally(() => { busy.current = false })
  }, [moves.join(), enabled])

  return advice?.moves === moves.join() ? advice : undefined
}
