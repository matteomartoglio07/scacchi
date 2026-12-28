import { useEffect, useState } from 'preact/hooks'
import { BOOK_GAMES, pageIndex } from '../data/book'
import { Chess } from 'chess.js'
import { dayKey, type Progress } from '../lib/puzzles'
import { loadLibrary, loadNews, loadProgress, loadRead, loadReviewed, type Library, type Profile } from '../lib/store'
import { openingIt } from '../lib/openings'
import type { NewsGame } from '../lib/news'
import { Install } from './Install'
import { MiniBoard } from './Board'
import { onLibrary, refreshLibrary } from '../lib/sync'
import { groupInfo } from '../lib/training'
import { useTraining } from './Training'
import { refreshNews } from './Book'

const weekday = new Intl.DateTimeFormat('it', { weekday: 'short' })

interface Data { lib?: Library; reviewed: string[]; progress: Progress; read: string[]; news?: NewsGame }

export function Home({ profile }: { profile: Profile }) {
  const [data, setData] = useState<Data | null>(null)
  const training = useTraining()

  useEffect(() => {
    let alive = true
    ;(async () => {
      const [lib, reviewed, progress, read, news] = await Promise.all([
        profile.chesscom ? loadLibrary(profile.chesscom) : undefined, loadReviewed(),
        loadProgress(profile.startRating), loadRead(), loadNews(),
      ])
      if (!alive) return
      setData({ lib, reviewed, progress, read, news: news?.games[0] })
      // Aggiorna in silenzio: se manca la rete restano i dati salvati.
      if (profile.chesscom) refreshLibrary(profile.chesscom).catch(() => {})
      refreshNews().then((n) => alive && setData((d) => d && { ...d, news: n[0] })).catch(() => {})
    })()
    const off = onLibrary((lib) => alive && setData((d) => d && { ...d, lib }))
    return () => { alive = false; off() }
  }, [])

  if (!data) return null
  const today = data.progress.days[dayKey()] ?? 0
  const game = data.lib?.games.find((g) => !data.reviewed.includes(g.id)) ?? data.lib?.games[0]
  const fresh = game && !data.reviewed.includes(game.id)
  const story = BOOK_GAMES.find((g) => !data.read.includes(g.id)) ?? BOOK_GAMES[Math.floor(Date.now() / 864e5) % BOOK_GAMES.length]
  const chess = new Chess()
  chess.loadPgn(story.moves)
  const storyFen = chess.history({ verbose: true })[pageIndex(story.pages.at(-2)!.at) - 1].after
  const rival = game && (game.userColor === 'white' ? game.black : game.white)

  const weak = training?.weak[0]

  const week = Array.from({ length: 7 }, (_, i) => new Date(Date.now() - (6 - i) * 864e5))

  return (
    <>
      <h1>Ciao, {profile.name}</h1>
      <Install brief />
      {game && rival ? (
        <a class="hero" href={`#/partita/${game.id}`}>
          {game.fen && <MiniBoard fen={game.fen} orientation={game.userColor} />}
          <span class="hero-text">
            <span class={`outcome ${game.outcome}`}>{{ win: 'Vittoria', loss: 'Sconfitta', draw: 'Patta' }[game.outcome]}</span>
            <strong>Contro {rival.name}</strong>
            <span class="quiet">{openingIt(game.opening)}</span>
            {game.accuracy && <span class="quiet">La tua precisione: {game.accuracy[game.userColor].toFixed(1).replace('.', ',')}</span>}
            <span class="primary">{fresh ? 'Rivedi l’ultima partita' : 'Riguarda la partita'}</span>
          </span>
        </a>
      ) : (
        <div class="hero empty">
          <strong>Le tue partite, commentate</strong>
          <p>{profile.chesscom ? 'Quando finisci una partita su chess.com la trovi qui.' : 'Collega chess.com e qui troverai la tua ultima partita, pronta da rivedere.'}</p>
          {!profile.chesscom && <a class="primary" href="#/profilo">Collega chess.com</a>}
        </div>
      )}
      <div class="today">
        <section>
          <h2>Tattiche</h2>
          <ol class="week" aria-label="Esercizi risolti negli ultimi sette giorni">
            {week.map((d) => {
              const n = data.progress.days[dayKey(d)] ?? 0
              return <li key={d.getTime()} class={n ? 'done' : ''} aria-label={`${weekday.format(d)}: ${n}`}><b>{n || ''}</b><span>{weekday.format(d)}</span></li>
            })}
          </ol>
          <p>{today === 0 ? 'Oggi non hai ancora risolto esercizi.' : today === 1 ? 'Oggi hai risolto un esercizio.' : `Oggi hai risolto ${today} esercizi.`}{weak && <> Su cosa lavorare: <strong>{groupInfo(weak.group).name.toLowerCase()}</strong>.</>}</p>
          <div class="actions">
            {weak && <a class="primary" href="#/tattiche/allenamento">Allenati sui tuoi errori</a>}
            <a class={weak ? 'secondary' : 'primary'} href="#/tattiche/mix">Esercizi misti</a>
          </div>
        </section>
        <section>
          <h2>Da leggere</h2>
          <a class="feature" href={`#/libro/${story.id}`}>
            <MiniBoard fen={storyFen} orientation={story.result === '1-0' ? 'white' : 'black'} />
            <span><strong>{story.title}</strong><span class="quiet">{story.white} contro {story.black}, {story.year}</span><span class="go">Leggi la partita</span></span>
          </a>
          {data.news && <p class="headline"><small>Dai tornei</small><a href={`#/attualita/${data.news.id}`}>{data.news.title}</a></p>}
        </section>
      </div>
    </>
  )
}
