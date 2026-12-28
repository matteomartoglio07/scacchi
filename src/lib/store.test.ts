import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const idb = vi.hoisted(() => ({ data: new Map<string, unknown>(), broken: false }))
vi.mock('idb-keyval', () => ({
  get: async (k: string) => { if (idb.broken) throw new Error('bloccato'); return idb.data.get(k) },
  set: async (k: string, v: unknown) => { if (idb.broken) throw new Error('bloccato'); idb.data.set(k, v) },
  update: async () => {},
  clear: async () => idb.data.clear(),
}))
import { eraseAll, loadProfile, saveProfile } from './store'

const profile = { name: 'Anna', chesscom: 'anna', startRating: 800 }
beforeEach(() => {
  const local = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => local.get(k) ?? null, setItem: (k: string, v: string) => local.set(k, v), removeItem: (k: string) => local.delete(k) })
  idb.data.clear()
  idb.broken = false
})
afterEach(() => vi.unstubAllGlobals())

it("l'accesso resta anche se l'archivio principale si svuota o non risponde", async () => {
  await saveProfile(profile)
  idb.data.clear()
  expect(await loadProfile()).toEqual(profile)
  idb.broken = true
  expect(await loadProfile()).toEqual(profile)
})
it('chi era già entrato riceve la copia di riserva', async () => {
  idb.data.set('profile', profile)
  await loadProfile()
  idb.data.clear()
  expect(await loadProfile()).toEqual(profile)
})
it('uscendo si cancella tutto', async () => {
  await saveProfile(profile)
  await eraseAll()
  expect(await loadProfile()).toBeUndefined()
})
