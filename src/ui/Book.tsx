import { useEffect, useState } from 'preact/hooks'
import { CHAPTERS } from '../data/book'
import { fetchNews, mergeNews, type NewsGame } from '../lib/news'
import { loadNews, loadRead, saveNews, type NewsStore } from '../lib/store'

const HOUR = 3600_000
const day = new Intl.DateTimeFormat('it', { day: 'numeric', month: 'long' })
const time = new Intl.DateTimeFormat('it', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

/** Cerca nuove partite al massimo una volta all'ora e le aggiunge all'archivio. */
let running: Promise<NewsGame[]> | undefined
export function refreshNews(force = false): Promise<NewsGame[]> {
  running ??= update(force).finally(() => { running = undefined })
  return running
}
async function update(force: boolean): Promise<NewsGame[]> {
  const old = await loadNews()
  if (old && !force && Date.now() - old.at < HOUR) return old.games
  const fresh = await fetchNews(old?.games)
  const next: NewsStore = { at: Date.now(), games: mergeNews(old?.games ?? [], fresh) }
  await saveNews(next)
  return next.games
}

export function Book({ tab }: { tab: 'classici' | 'tornei' }) {
  return (
    <>
      <h1>Il libro delle partite</h1>
      <nav class="filters" aria-label="Parti del libro">
        <a href="#/libro" aria-current={tab === 'classici' ? 'page' : undefined}>Partite famose</a>
        <a href="#/libro/tornei" aria-current={tab === 'tornei' ? 'page' : undefined}>Dai tornei</a>
      </nav>
      {tab === 'classici' ? <Classics /> : <News />}
    </>
  )
}

function Classics() {
  const [read, setRead] = useState<string[]>([])
  useEffect(() => { loadRead().then(setRead) }, [])
  return (
    <>
      {CHAPTERS.map((c) => (
        <section key={c.title} class="chapter">
          <h2>{c.title}</h2>
          <p>{c.about}</p>
          <ul class="list">
            {c.games.map((g) => (
              <li key={g.id}>
                <a class="story" href={`#/libro/${g.id}`}>
                  <strong>{g.title}</strong>
                  <span class="year">{g.year}</span>
                  <span class="quiet">{g.white} contro {g.black}</span>
                  <span class="state">{read.includes(g.id) ? 'Letta' : ''}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

function News() {
  const [store, setStore] = useState<NewsStore>()
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState(false)
  const load = async (force: boolean) => {
    setBusy(true)
    setError(false)
    const old = await loadNews()
    if (old) setStore(old)
    try {
      await refreshNews(force)
      setStore(await loadNews())
    } catch {
      setError(true)
    }
    setBusy(false)
  }
  useEffect(() => { load(false) }, [])

  const events = Map.groupBy(store?.games ?? [], (g) => `${g.event}, ${g.round.toLowerCase()}`)
  return (
    <>
      <p>Le partite più interessanti dei grandi tornei. Aprine una: l'app la analizza e la commenta mossa per mossa.</p>
      <p class="quiet" role="status">
        {busy ? 'Cerco nuove partite…' : store ? `Aggiornato il ${time.format(store.at)}. ` : ''}
        {!busy && <button class="link" onClick={() => load(true)}>Aggiorna adesso</button>}
      </p>
      {error && <p class="error" role="alert">I tornei non rispondono. Controlla la connessione e riprova.</p>}
      {[...events].map(([name, games]) => (
        <section key={name} class="chapter">
          <h2>{name}</h2>
          <p class="quiet">{[games[0].place, day.format(games[0].date)].filter(Boolean).join(', ')}</p>
          <ul class="list">
            {games.map((g) => (
              <li key={g.id}>
                <a class="story" href={`#/attualita/${g.id}`}>
                  <strong>{g.title}</strong>
                  <span class="year">{g.winner === 'white' ? '1-0' : g.winner === 'black' ? '0-1' : '½-½'}</span>
                  <span class="quiet">{g.white.name} contro {g.black.name}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
