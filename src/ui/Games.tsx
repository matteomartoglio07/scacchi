import { useEffect, useRef, useState } from 'preact/hooks'
import { ChessComError, type Game, type Outcome } from '../lib/chesscom'
import { openingIt } from '../lib/openings'
import { loadLibrary, loadReviewed, type Library, type Profile } from '../lib/store'
import { Stats } from './Stats'
import { loadOlder, onLibrary, PAGE, refreshLibrary } from '../lib/sync'

export const OUTCOME: Record<Outcome, string> = { win: 'Vinta', loss: 'Persa', draw: 'Patta' }
const TIME: Record<string, string> = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapid', daily: 'Giornaliera' }
const date = new Intl.DateTimeFormat('it', { day: 'numeric', month: 'short' })

export function Games({ profile, tab }: { profile: Profile; tab: 'elenco' | 'andamento' }) {
  if (!profile.chesscom) {
    return <><h1>Le tue partite</h1><p>Collega il tuo account chess.com e qui troverai tutte le partite che hai finito, pronte da rivedere.</p><a class="primary" href="#/profilo">Collega chess.com</a></>
  }
  return (
    <>
      <h1>Le tue partite</h1>
      <nav class="filters" aria-label="Parti della sezione">
        <a href="#/partite" aria-current={tab === 'elenco' ? 'page' : undefined}>Elenco</a>
        <a href="#/partite/andamento" aria-current={tab === 'andamento' ? 'page' : undefined}>Andamento</a>
      </nav>
      {tab === 'andamento' ? <Stats profile={profile} /> : <List profile={profile} />}
    </>
  )
}

function List({ profile }: { profile: Profile }) {
  const user = profile.chesscom!
  const [lib, setLib] = useState<Library | null>(null)
  const [reviewed, setReviewed] = useState<string[]>([])
  const [filter, setFilter] = useState<Outcome | 'all'>('all')
  const [shown, setShown] = useState(PAGE)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const alive = useRef(true)

  const attempt = async (work: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await work()
    } catch (err) {
      if (alive.current) setError(err instanceof ChessComError ? err.message : 'Qualcosa non ha funzionato. Riprova.')
    }
    if (alive.current) setBusy(false)
  }
  const refresh = () => attempt(async () => {
    const saved = await loadLibrary(user)
    if (alive.current && saved) setLib(saved)
    const next = await refreshLibrary(user)
    if (alive.current) setLib(next)
  })

  useEffect(() => {
    alive.current = true
    loadReviewed().then((r) => alive.current && setReviewed(r))
    refresh()
    const off = onLibrary((next) => setLib(next))
    return () => { alive.current = false; off() }
  }, [])

  const keep = (g: Game) => filter === 'all' || g.outcome === filter
  const all = lib?.games.filter(keep) ?? []
  const games = all.slice(0, shown)
  const hasMore = !!lib && (all.length > shown || lib.pending.length > 0)
  const more = () => attempt(async () => {
    const next = await loadOlder(user, shown + PAGE, keep)
    if (!alive.current) return
    setLib(next)
    setShown(shown + PAGE)
  })

  return (
    <>
      <div class="filters" role="group" aria-label="Filtra per risultato">
        {([['all', 'Tutte'], ['win', 'Vinte'], ['loss', 'Perse'], ['draw', 'Patte']] as const).map(([v, label]) => (
          <button key={v} aria-pressed={filter === v} onClick={() => { setFilter(v); setShown(PAGE) }}>{label}</button>
        ))}
      </div>
      {error && <p class="error" role="alert">{error} <button class="link" onClick={refresh}>Riprova</button></p>}
      {games.length > 0 && (
        <ul class="list">
          {games.map((g) => {
            const rival = g.userColor === 'white' ? g.black : g.white
            const accuracy = g.accuracy?.[g.userColor]
            return (
              <li key={g.id}>
                <a class="game" href={`#/partita/${g.id}`}>
                  <span class={`result ${g.outcome}`} role="img" aria-label={OUTCOME[g.outcome]}>{{ win: '+', loss: '−', draw: '=' }[g.outcome]}</span>
                  <span class="rival">{rival.name} <small>{rival.rating}</small></span>
                  <span class="score">{accuracy !== undefined && <><strong>{accuracy.toFixed(1).replace('.', ',')}</strong> <small>precisione</small></>}</span>
                  <span class="opening">{openingIt(g.opening) || 'Apertura non indicata'}</span>
                  <span class="when">{TIME[g.timeClass] ?? g.timeClass}, {date.format(g.endTime * 1000)}</span>
                  <span class="state"><span class={`side ${g.userColor}`} aria-hidden="true" /> Con il {g.userColor === 'white' ? 'Bianco' : 'Nero'}{reviewed.includes(g.id) && ', rivista'}</span>
                </a>
              </li>
            )
          })}
        </ul>
      )}
      {!busy && !error && games.length === 0 && (
        <p>{filter === 'all' ? 'Nessuna partita da rivedere. Giocane una su chess.com: la troverai qui appena finisce.' : 'Nessuna partita con questo risultato tra quelle scaricate.'}</p>
      )}
      {busy && <p class="quiet" role="status">Aggiorno le partite da chess.com…</p>}
      {!busy && hasMore && <button class="secondary" onClick={more}>Mostra partite più vecchie</button>}
    </>
  )
}
