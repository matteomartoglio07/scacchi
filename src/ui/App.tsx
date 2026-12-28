import { useEffect, useState } from 'preact/hooks'
import type { Game } from '../lib/chesscom'
import { holdScan, startScan } from '../lib/scan'
import { isLive, loadProfile, saveProfile, type Profile } from '../lib/store'
import { onLibrary, watchGames } from '../lib/sync'
import { Book } from './Book'
import { Games } from './Games'
import { Home } from './Home'
import { Icon, type IconName } from './icons'
import { Live } from './Live'
import { isHandheld } from './useCamera'
import { Login } from './Login'
import { ProfilePage } from './Profile'
import { OpeningList, OpeningPage } from './Openings'
import { Replay, ReplayList } from './Replay'
import { Reader } from './Reader'
import { GameReview, NewsReview } from './Review'
import { Puzzles, Tactics } from './Tactics'
import { Session } from './Training'

const NAV: [string, string, IconName][] = [
  ['', 'Oggi', 'home'], ['partite', 'Partite', 'games'], ['tattiche', 'Tattiche', 'tactics'],
  ['libro', 'Libro', 'book'], ['dalvivo', 'Dal vivo', 'camera'], ['profilo', 'Profilo', 'profile'],
]
// La telecamera serve su telefono e tablet: sul PC la voce non compare.
const SECTIONS = NAV.filter(([path]) => path !== 'dalvivo' || isHandheld())
/** Pagine interne che appartengono a una sezione del menu. */
const PARENT: Record<string, string> = { partita: 'partite', attualita: 'libro', rigioca: 'tattiche', aperture: 'tattiche' }

/** Pagine che usano il motore o la telecamera: la ricerca in sottofondo aspetta. */
const HEAVY = ['partita', 'attualita', 'dalvivo', 'rigioca', 'aperture']
const DAY = 86400

const route = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent)

export function App() {
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined)
  const [[page, arg], setRoute] = useState(route)

  useEffect(() => {
    loadProfile().then((p) => setProfile(p ?? null))
    const onHash = () => {
      setRoute(route())
      scrollTo(0, 0)
    }
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])

  const user = profile?.chesscom
  const [arrived, setArrived] = useState<Game | null>(null)
  useEffect(() => {
    if (!user) return
    const stop = [
      startScan(user),
      onLibrary((_, fresh) => { if (fresh[0] && fresh[0].endTime > Date.now() / 1000 - DAY) setArrived(fresh[0]) }),
      watchGames(user),
    ]
    return () => { stop.forEach((f) => f()); setArrived(null) }
  }, [user])
  useEffect(() => { holdScan(HEAVY.includes(page)) }, [page])
  useEffect(() => { if (arrived && arg === arrived.id) setArrived(null) }, [arg, arrived])

  if (profile === undefined) return null
  const save = (p: Profile) => { saveProfile(p); setProfile(p) }
  if (profile === null) return <Login onDone={save} />

  const section = isLive(arg ?? '') ? 'dalvivo' : PARENT[page] ?? page
  return (
    <div class="shell">
      <nav class="menu" aria-label="Sezioni">
        <a class="brand" href="#/"><img src="./icon.svg" alt="" width="34" height="34" />Taccuino</a>
        {SECTIONS.map(([path, label, icon]) => (
          <a key={path} href={`#/${path}`} aria-current={section === path ? 'page' : undefined}><Icon name={icon} /><span>{label}</span></a>
        ))}
      </nav>
      <main>
        {page === 'partite' ? <Games key={profile.chesscom} profile={profile} tab={arg === 'andamento' ? 'andamento' : 'elenco'} />
          : page === 'partita' ? <GameReview key={arg} id={arg} user={profile.chesscom ?? ''} />
          : page === 'tattiche' ? (!arg ? <Tactics profile={profile} />
            : arg === 'allenamento' || arg === 'errori' ? <Session key={arg} profile={profile} />
            : arg.startsWith('debole-') ? <Session key={arg} profile={profile} only={arg.slice(7)} />
            : <Puzzles key={arg} theme={arg} profile={profile} />)
          : page === 'rigioca' ? (arg ? <Replay key={arg} id={arg} profile={profile} /> : <ReplayList profile={profile} />)
          : page === 'aperture' ? (arg ? <OpeningPage key={arg} id={arg} profile={profile} /> : <OpeningList profile={profile} />)
          : page === 'libro' ? (arg && arg !== 'tornei' ? <Reader key={arg} id={arg} /> : <Book tab={arg ? 'tornei' : 'classici'} />)
          : page === 'attualita' ? <NewsReview key={arg} id={arg} />
          : page === 'dalvivo' ? <Live />
          : page === 'profilo' ? <ProfilePage profile={profile} onSave={save} onLeave={() => { location.hash = ''; setProfile(null) }} />
          : <Home profile={profile} />}
      </main>
      {arrived && (
        <div class="arrived" role="status">
          <p><strong>Nuova partita</strong> contro {arrived[arrived.userColor === 'white' ? 'black' : 'white'].name}</p>
          <a class="primary" href={`#/partita/${arrived.id}`}>Rivedila</a>
          <button class="link" onClick={() => setArrived(null)}>Dopo</button>
        </div>
      )}
    </div>
  )
}
