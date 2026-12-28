/** Secondi pensati per ogni semimossa, letti dalle note di chess.com. Vuoto se la partita non li riporta. */
export function thinkTimes(pgn: string): number[] {
  const control = /\[TimeControl "(\d+)(?:\+(\d+(?:\.\d+)?))?"\]/.exec(pgn)
  if (!control) return []
  const [base, extra] = [Number(control[1]), Number(control[2] ?? 0)]
  const left = [...pgn.matchAll(/%clk (\d+):(\d+):(\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]))
  return left.map((t, i) => Math.max(0, (i < 2 ? base : left[i - 2]) - t + extra))
}

export function seconds(t: number): string {
  if (t < 10) return `${t.toFixed(1).replace('.', ',').replace(',0', '')} s`
  if (t < 60) return `${Math.round(t)} s`
  const s = Math.round(t)
  return `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`
}
