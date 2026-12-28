import { beforeEach, expect, it, vi } from 'vitest'

const idb = vi.hoisted(() => ({ data: new Map<string, unknown>(), full: false }))
vi.mock('idb-keyval', () => ({
  get: async (k: string) => idb.data.get(k), set: async (k: string, v: unknown) => { idb.data.set(k, v) },
  getMany: async (ks: string[]) => ks.map((k) => idb.data.get(k)),
  setMany: async (es: [string, unknown][]) => { if (idb.full) throw new Error('pieno'); es.forEach(([k, v]) => idb.data.set(k, structuredClone(v))) },
  update: async () => {}, clear: async () => idb.data.clear(),
}))
import { backupName, contents, createBackup, readBackup, restoreBackup } from './backup'
import { loadMistakes, loadProgress } from './store'

const mistake = { id: 'g-1', gameId: 'g', date: 5, fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', best: 'd1d8', played: 'h3', versus: 'Bea', role: 'missed', themes: ['mateIn1'], line: ['d1d8'], level: 2, due: 99 }
const full = {
  profile: { name: 'Anna', chesscom: 'anna', startRating: 800 }, progress: { rating: 850, done: { a: true, b: false }, streak: 1, best: 4, days: { '2026-12-28': 3 } },
  mistakes: [mistake], esaminate: { g: { at: 5, version: 5 } }, allenamento: { matto: [true] }, reviewed: ['g'], read: ['x'],
  dalvivo: [{ id: 'dalvivo-1', date: 1, mode: 'match', rival: 'Bea', moves: ['e2e4', 'e7e5'], result: '*' }], 'dalvivo-aperta': null, 'ricerca-ferma': false,
}
const load = (o: object) => Object.entries(structuredClone(o)).forEach(([k, v]) => idb.data.set(k, v))
const file = (v: unknown) => new Blob([typeof v === 'string' ? v : JSON.stringify(v)])
beforeEach(() => { idb.data.clear(); idb.full = false })

it('la copia ripristina tutto su un dispositivo nuovo, senza le partite scaricate', async () => {
  load({ ...full, 'library:anna': { games: [], pending: [] } })
  const copy = await createBackup(Date.UTC(2026, 11, 28, 12))
  expect(backupName(copy)).toBe('taccuino-scacchi-2026-12-28.json')
  expect(copy.data).not.toHaveProperty('library:anna')
  expect(contents(copy)).toEqual({ exercises: 1, mistakes: 1, live: 1 })
  const read = await readBackup(file(copy))
  idb.data.clear()
  await restoreBackup(read)
  for (const [k, v] of Object.entries(full)) expect(idb.data.get(k)).toEqual(v)
})
it('sostituisce i dati presenti, anche quelli che nella copia mancano', async () => {
  load({ profile: full.profile })
  const copy = await readBackup(file(await createBackup()))
  load(full)
  await restoreBackup(copy)
  expect(await loadMistakes()).toEqual([])
  expect((await loadProgress(800)).rating).toBe(800)
})
it('se manca spazio i dati di prima restano', async () => {
  load(full)
  const copy = await createBackup()
  idb.full = true
  await expect(restoreBackup({ ...copy, data: { ...copy.data, profile: { name: 'Altro', startRating: 1 } } })).rejects.toThrow('manca spazio')
  expect(idb.data.get('profile')).toEqual(full.profile)
})
it('senza dati non crea una copia vuota', async () => { await expect(createBackup()).rejects.toThrow('Non ci sono') })

const good = { app: 'taccuino-scacchi', version: 1, date: 1, data: full }
it.each<[string, unknown, string]>([
  ['testo qualsiasi', 'ciao', 'non è una copia'],
  ['altro programma', { a: 1 }, 'non è una copia'],
  ['vuoto', 'null', 'non è una copia'],
  ['versione futura', { ...good, version: 2 }, 'più nuova'],
  ['senza profilo', { ...good, data: { ...full, profile: undefined } }, 'rovinata'],
  ['posizione impossibile', { ...good, data: { ...full, mistakes: [{ ...mistake, fen: 'x' }] } }, 'rovinata'],
  ['progressi rovinati', { ...good, data: { ...full, progress: { rating: 'x' } } }, 'rovinata'],
  ['mosse impossibili', { ...good, data: { ...full, dalvivo: [{ ...full.dalvivo[0], moves: ['e2e5'] }] } }, 'rovinata'],
  ['immagine non sicura', { ...good, data: { ...full, profile: { ...full.profile, avatar: 'javascript:1' } } }, 'rovinata'],
])('rifiuta: %s', async (_, content, message) => { await expect(readBackup(file(content))).rejects.toThrow(message) })
