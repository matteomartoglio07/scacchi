import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const idb = vi.hoisted(() => new Map<string, unknown>())
vi.mock('idb-keyval', () => ({
  get: async (k: string) => idb.get(k), set: async (k: string, v: unknown) => { idb.set(k, v) },
  update: async (k: string, f: (v: unknown) => unknown) => { idb.set(k, f(idb.get(k))) }, clear: async () => idb.clear(),
}))
import type { Evaluation } from './engine'
import { findMistakes } from './scan'
import { loadLibrary, loadMistakes, loadScanned, recordReview } from './store'
import { onLibrary, refreshLibrary } from './sync'
import { Chess } from 'chess.js'

const raw = (n: number) => ({
  url: `https://www.chess.com/game/live/${n}`, pgn: '1. e4 e5 1-0', end_time: Date.UTC(2026, 11, 1) / 1000 + n, time_class: 'rapid', rules: 'chess',
  white: { username: 'anna', rating: 1, result: 'win' }, black: { username: 'bea', rating: 1, result: 'resigned' },
})
const MONTH = 'https://api.chess.com/pub/player/anna/games/2026/12'
let games: ReturnType<typeof raw>[]
let calls: number
beforeEach(() => {
  idb.clear()
  games = [raw(1)]
  calls = 0
  vi.stubGlobal('fetch', async (url: string) => { calls++; return { ok: true, status: 200, json: async () => (url.endsWith('archives') ? { archives: [MONTH] } : { games }) } })
})
afterEach(() => vi.unstubAllGlobals())

it('una partita appena finita compare e viene annunciata una volta sola', async () => {
  const seen: string[][] = []
  const off = onLibrary((_, fresh) => seen.push(fresh.map((g) => g.id)))
  await refreshLibrary('anna')
  games = [raw(1), raw(2)]
  await refreshLibrary('anna')
  await refreshLibrary('anna')
  off()
  expect(seen).toEqual([[], ['live-2'], []])
  expect((await loadLibrary('anna'))!.games.map((g) => g.id)).toEqual(['live-2', 'live-1'])
})
it('due richieste insieme scaricano una volta sola', async () => {
  await Promise.all([refreshLibrary('anna'), refreshLibrary('anna')])
  expect(calls).toBe(2)
})
it('trova gli errori con la passata veloce e scarta quelli non confermati a fondo', async () => {
  const pgn = '1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#'
  const c = new Chess()
  c.loadPgn(pgn)
  const h = c.history({ verbose: true })
  const deepSeen: string[] = []
  const engine = (confirm: boolean) => ({
    async evaluate(fen: string, nodes?: number): Promise<Evaluation> {
      if (nodes === undefined) deepSeen.push(fen)
      if (fen === h[5].after) return nodes !== undefined || confirm ? { score: { mate: 1 }, pv: ['h5f7'] } : { score: { cp: 20 }, pv: ['h5f3'] }
      const best = new Chess(fen).moves({ verbose: true }).find((m) => m.san === 'g6' || m.san === 'Nf3') ?? new Chess(fen).moves({ verbose: true })[0]
      return { score: { cp: 20 }, pv: [best.lan] }
    },
  })
  const game = { id: 'x', endTime: 5, pgn, white: { name: 'Anna', rating: 1 }, black: { name: 'Bea', rating: 1 } }
  const found = await findMistakes(game, 'black', engine(true))
  expect(found).toHaveLength(1)
  expect(found[0]).toMatchObject({ role: 'allowed', played: 'Cf6', best: 'g7g6', reply: ['h5f7'], versus: 'Anna' })
  expect(found[0].themes).toContain('mateIn1')
  expect(deepSeen).toHaveLength(2)
  expect(await findMistakes(game, 'black', engine(false))).toEqual([])
  await recordReview('x', 5, found)
  expect(await loadMistakes()).toHaveLength(1)
  expect(Object.keys(await loadScanned())).toEqual(['x'])
})
