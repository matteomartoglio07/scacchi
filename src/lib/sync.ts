import { fetchArchives, fetchMonth, type Game } from './chesscom'
import { loadLibrary, saveLibrary, type Library } from './store'

export const PAGE = 30
/** Ogni quanto cercare partite nuove mentre l'app è aperta. */
const EVERY = 60_000

type Listener = (lib: Library, fresh: Game[]) => void
const listeners = new Set<Listener>()
/** Avvisa a ogni aggiornamento dell'archivio; `fresh` sono le partite appena arrivate. */
export function onLibrary(f: Listener): () => void {
  listeners.add(f)
  return () => { listeners.delete(f) }
}

export const mergeGames = (a: Game[], b: Game[]) =>
  [...new Map([...a, ...b].map((g) => [g.id, g])).values()].sort((x, y) => y.endTime - x.endTime)

// Un lavoro alla volta: due aggiornamenti insieme si cancellerebbero le partite a vicenda.
let queue: Promise<unknown> = Promise.resolve()
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const run = queue.then(work, work)
  queue = run.catch(() => {})
  return run
}

async function fill(user: string, start: Library, want: number, keep: (g: Game) => boolean): Promise<Library> {
  let next = start
  while (next.games.filter(keep).length < want && next.pending.length > 0) {
    const [month, ...pending] = next.pending
    next = { games: mergeGames(next.games, await fetchMonth(month, user)), pending }
    await saveLibrary(user, next)
  }
  return next
}

/** Scarica mesi più vecchi finché ci sono almeno `want` partite che superano il filtro. */
export const loadOlder = (user: string, want: number, keep: (g: Game) => boolean) => inTurn(async () => {
  const lib = await fill(user, (await loadLibrary(user)) ?? { games: [], pending: await fetchArchives(user) }, want, keep)
  listeners.forEach((f) => f(lib, []))
  return lib
})

let running: { user: string; job: Promise<Library> } | null = null

/** Allinea l'archivio locale con chess.com. Le richieste contemporanee condividono lo stesso lavoro. */
export function refreshLibrary(user: string): Promise<Library> {
  if (running?.user === user) return running.job
  const job = inTurn(async () => {
    const saved = await loadLibrary(user)
    const archives = await fetchArchives(user)
    if (!saved) {
      const lib = await fill(user, { games: [], pending: archives }, PAGE, () => true)
      listeners.forEach((f) => f(lib, []))
      return lib
    }
    // Riscarica dal mese dell'ultima partita salvata in poi: può contenere partite nuove.
    const last = saved.games[0] ? new Date(saved.games[0].endTime * 1000) : new Date(0)
    const from = `${last.getUTCFullYear()}/${String(last.getUTCMonth() + 1).padStart(2, '0')}`
    let games = saved.games
    for (const month of archives.filter((a) => a.slice(-7) >= from && !saved.pending.includes(a))) {
      games = mergeGames(games, await fetchMonth(month, user))
    }
    const lib = { games, pending: saved.pending }
    await saveLibrary(user, lib)
    const old = new Set(saved.games.map((g) => g.id))
    const fresh = games.filter((g) => !old.has(g.id))
    listeners.forEach((f) => f(lib, fresh))
    return lib
  }).finally(() => { running = null })
  running = { user, job }
  return job
}

/** Tiene aggiornate le partite: subito, ogni minuto e quando si torna sull'app. */
export function watchGames(user: string): () => void {
  const check = () => { if (!document.hidden) refreshLibrary(user).catch(() => {}) }
  check()
  const timer = setInterval(check, EVERY)
  document.addEventListener('visibilitychange', check)
  addEventListener('online', check)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', check)
    removeEventListener('online', check)
  }
}
