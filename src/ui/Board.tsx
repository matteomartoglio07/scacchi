import { Chess } from 'chess.js'
import { Chessground } from 'chessground'
import type { Api } from 'chessground/api'
import type { Key } from 'chessground/types'
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Color } from '../lib/chesscom'
import type { Verdict } from '../lib/judge'
import { VERDICTS } from './verdicts'

export interface Arrow { uci: string; brush: 'green' | 'red' | 'blue' }
interface Props {
  fen: string
  orientation: Color
  last?: string
  /** Colora le case dell'ultima mossa e mostra il simbolo del giudizio. */
  verdict?: Verdict
  /** Colore semplice per gli esercizi. */
  tint?: 'right' | 'wrong'
  hint?: string
  arrows?: Arrow[]
  label: string
  /** Se presente, chi ha il turno può muovere. */
  onMove?: (uci: string) => void
  /** Cambia per rimettere i pezzi a posto dopo una mossa rifiutata. */
  reset?: number
}

const squares = (uci: string) => [uci.slice(0, 2), uci.slice(2, 4)] as [Key, Key]
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const PROMO = [['q', 'Donna'], ['r', 'Torre'], ['b', 'Alfiere'], ['n', 'Cavallo']] as const

export function place(square: string, orientation: Color) {
  const x = square.charCodeAt(0) - 97
  const y = Number(square[1]) - 1
  return orientation === 'white' ? { left: x, top: 7 - y } : { left: 7 - x, top: y }
}

export function Board({ fen, orientation, last, verdict, tint, hint, arrows = [], label, onMove, reset }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const api = useRef<Api | null>(null)
  const [promo, setPromo] = useState<string | null>(null)
  const handler = useRef(onMove)
  handler.current = onMove

  useEffect(() => {
    api.current = Chessground(el.current!, {
      coordinates: true, animation: { enabled: !reduced(), duration: 200 }, drawable: { enabled: false, visible: true },
      premovable: { enabled: false }, highlight: { lastMove: true, check: true },
    })
    return () => api.current?.destroy()
  }, [])

  useEffect(() => {
    const chess = new Chess(fen)
    const turn: Color = chess.turn() === 'w' ? 'white' : 'black'
    const dests = new Map<Key, Key[]>()
    if (onMove) for (const m of chess.moves({ verbose: true })) dests.set(m.from, [...(dests.get(m.from) ?? []), m.to])
    const custom = new Map<Key, string>()
    const kind = verdict ? `sq-${verdict}` : tint && `sq-${tint}`
    if (last && kind) squares(last).forEach((s) => custom.set(s, kind))
    if (hint) custom.set(hint as Key, 'sq-hint')
    setPromo(null)
    api.current?.set({
      fen, orientation, turnColor: turn, viewOnly: !onMove, check: chess.inCheck(),
      lastMove: last && !kind ? squares(last) : undefined,
      highlight: { custom },
      movable: {
        free: false, color: onMove ? turn : undefined, dests, showDests: true,
        events: {
          after: (from, to) => {
            const legal = chess.moves({ verbose: true }).filter((m) => m.from === from && m.to === to)
            if (legal[0]?.promotion) setPromo(from + to)
            else handler.current?.(from + to)
          },
        },
      },
    })
    api.current?.setAutoShapes(arrows.map(({ uci, brush }) => {
      const [orig, dest] = squares(uci)
      return { orig, dest, brush }
    }))
  }, [fen, orientation, last, verdict, tint, hint, !!onMove, reset, JSON.stringify(arrows)])

  const spot = verdict && last ? place(last.slice(2, 4), orientation) : null
  return (
    <div class="board" role={onMove ? 'group' : 'img'} aria-label={label}>
      <div ref={el} />
      {spot && verdict && (
        <span class={`badge on-board v-${verdict}${spot.left === 7 ? ' at-edge' : ''}${spot.top === 0 ? ' at-top' : ''}`} aria-hidden="true"
          style={{ left: `${(spot.left + 1) * 12.5}%`, top: `${spot.top * 12.5}%` }}>{VERDICTS[verdict].sign}</span>
      )}
      {promo && (
        <div class="promo" role="dialog" aria-label="Scegli la promozione">
          {PROMO.map(([p, name]) => <button key={p} onClick={() => { setPromo(null); handler.current?.(promo + p) }}>{name}</button>)}
        </div>
      )}
    </div>
  )
}

/** Miniatura non interattiva. */
export function MiniBoard({ fen, orientation = 'white', last }: { fen: string; orientation?: Color; last?: string }) {
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const cg = Chessground(el.current!, { fen, orientation, viewOnly: true, coordinates: false, animation: { enabled: false }, lastMove: last ? squares(last) : undefined })
    return () => cg.destroy()
  }, [fen, orientation, last])
  return <div class="board mini" aria-hidden="true"><div ref={el} /></div>
}
