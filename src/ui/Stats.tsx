import { useEffect, useMemo, useState } from 'preact/hooks'
import { PHASES } from '../lib/review'
import { points, report, type Ending, type Tally } from '../lib/stats'
import { loadLibrary, loadMistakes, loadScanned, type Library, type Profile } from '../lib/store'
import { loadOlder, onLibrary } from '../lib/sync'
import type { Mistake } from '../lib/training'
import type { Phase } from '../lib/patterns'

const TIMES: [string, string][] = [['bullet', 'Bullet'], ['blitz', 'Blitz'], ['rapid', 'Rapid'], ['daily', 'Giornaliere']]
const ENDINGS: [Ending, string][] = [['mate', 'Scacco matto'], ['resign', 'Abbandono'], ['time', 'Tempo finito'], ['abandon', 'Partita lasciata'], ['other', 'Altro']]
const MORE = 100

const games = (n: number) => (n === 1 ? 'una partita' : `${n} partite`)

/** Vinte, patte e perse in una sola barra. */
function Split({ t }: { t: Tally }) {
  const part = (n: number, kind: string) => n > 0 && <span class={kind} style={{ flexGrow: n }}>{n}</span>
  return <div class="split" role="img" aria-label={`${t.win} vinte, ${t.draw} patte, ${t.loss} perse`}>{part(t.win, 'win')}{part(t.draw, 'draw')}{part(t.loss, 'loss')}</div>
}

function Row({ name, note, t }: { name: string; note?: string; t: Tally }) {
  return (
    <li><span class="what"><strong>{name}</strong> <small>{note ?? games(t.n)}</small></span><span class="much">{Math.round(points(t))}</span><Split t={t} /></li>
  )
}

function Bars({ rows, unit }: { rows: { label: string; value: number; note?: string }[]; unit?: string }) {
  const top = Math.max(...rows.map((r) => r.value), 1)
  return (
    <ul class="bars">
      {rows.map((r) => (
        <li key={r.label}><span class="what"><strong>{r.label}</strong> {r.note && <small>{r.note}</small>}</span><span class="much">{Math.round(r.value)}{unit}</span>
          <span class="bar"><span style={{ width: `${(r.value / top) * 100}%` }} /></span></li>
      ))}
    </ul>
  )
}

function Rating({ values }: { values: number[] }) {
  if (values.length < 5) return null
  const [low, high] = [Math.min(...values), Math.max(...values)]
  const span = Math.max(1, high - low)
  const line = values.map((v, i) => `${(i / (values.length - 1)) * 300},${76 - ((v - low) / span) * 72}`).join(' ')
  const change = values.at(-1)! - values[0]
  return (
    <section>
      <h2>Punteggio</h2>
      <p>Adesso {values.at(-1)}, {change === 0 ? 'come all’inizio' : `${Math.abs(change)} punti in ${change > 0 ? 'più' : 'meno'}`} rispetto alla prima di queste {values.length} partite.</p>
      <svg class="trend" viewBox="0 0 300 80" preserveAspectRatio="none" role="img" aria-label={`Punteggio da ${values[0]} a ${values.at(-1)}, minimo ${low}, massimo ${high}`}><polyline points={line} /></svg>
      <p class="quiet">Minimo {low}, massimo {high}.</p>
    </section>
  )
}

export function Stats({ profile }: { profile: Profile }) {
  const user = profile.chesscom!
  const [lib, setLib] = useState<Library | null>(null)
  const [marks, setMarks] = useState<{ mistakes: Mistake[]; examined: Set<string> }>()
  const [time, setTime] = useState('all')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    Promise.all([loadLibrary(user), loadMistakes(), loadScanned()]).then(([l, mistakes, scanned]) => {
      if (!alive) return
      setLib(l ?? null)
      setMarks({ mistakes, examined: new Set(Object.keys(scanned)) })
    })
    const off = onLibrary((next) => alive && setLib(next))
    return () => { alive = false; off() }
  }, [])

  const r = useMemo(() => lib && marks && report(lib.games, marks.mistakes, marks.examined, time), [lib, marks, time])
  if (!r || !lib) return <p class="quiet" role="status">Raccolgo le tue partite…</p>
  if (!lib.games.length) return <p>Quando avrai finito qualche partita su chess.com, qui vedrai come stai andando.</p>

  const more = async () => {
    setBusy(true)
    setError('')
    try {
      setLib(await loadOlder(user, lib.games.length + MORE, () => true))
    } catch {
      setError('Non riesco a scaricare altre partite. Controlla la connessione e riprova.')
    }
    setBusy(false)
  }
  const played = TIMES.filter(([id]) => lib.games.some((g) => g.timeClass === id))
  const speed = r.speed.filter((s) => s.moves >= 20)
  const mistakes = Object.values(r.phases).reduce((a, b) => a + b, 0)
  const { after, rest } = r.tilt

  return (
    <div class="stats">
      {played.length > 1 && (
        <div class="filters" role="group" aria-label="Cadenza">
          {[['all', 'Tutte'], ...played].map(([id, label]) => <button key={id} aria-pressed={time === id} onClick={() => setTime(id)}>{label}</button>)}
        </div>
      )}
      {r.advice.length > 0 && (
        <section class="advice">
          <h2>Da dove cominciare</h2>
          <ul>{r.advice.map((a) => <li key={a}>{a}</li>)}</ul>
        </section>
      )}
      <div class="stats-grid">
        <section>
          <h2>Risultati</h2>
          <p class="quiet">Il numero sono i punti ogni 100: una vittoria ne vale 100, una patta 50.</p>
          <ul class="bars">
            <Row name="Tutte" t={r.total} />
            {r.white.n > 0 && <Row name="Con il Bianco" t={r.white} />}
            {r.black.n > 0 && <Row name="Con il Nero" t={r.black} />}
          </ul>
        </section>
        <Rating values={r.ratings} />
        {speed.length > 1 && (
          <section>
            <h2>Tempo ed errori</h2>
            <p class="quiet">Errori importanti ogni 100 mosse, secondo quanto ci pensi. Le prime 4 mosse non contano.</p>
            <Bars rows={speed.map((s) => ({ label: `${s.label[0].toUpperCase()}${s.label.slice(1)}`, value: s.rate, note: `${s.moves} mosse` }))} />
          </section>
        )}
        {mistakes > 0 && (
          <section>
            <h2>Quando sbagli</h2>
            <p class="quiet">Errori importanti nelle partite esaminate, per fase.</p>
            <Bars rows={(Object.keys(PHASES) as Phase[]).map((p) => ({ label: PHASES[p], value: r.phases[p] }))} />
          </section>
        )}
        {r.openings.length > 0 && (
          <section>
            <h2>Aperture</h2>
            <ul class="bars">{r.openings.slice(0, 6).map((o) => <Row key={o.color + o.name} name={o.name} note={`${o.color === 'white' ? 'Bianco' : 'Nero'}, ${games(o.n)}`} t={o} />)}</ul>
            <a href="#/aperture">Ripassa le tue aperture</a>
          </section>
        )}
        {after.n >= 3 && rest.n >= 3 && (
          <section>
            <h2>Dopo una sconfitta</h2>
            <p class="quiet">Le partite giocate entro un'ora da una persa, a confronto con le altre.</p>
            <ul class="bars"><Row name="Dopo una sconfitta" t={after} /><Row name="Le altre" t={rest} /></ul>
          </section>
        )}
        {r.total.loss > 0 && (
          <section>
            <h2>Come perdi</h2>
            <Bars rows={ENDINGS.filter(([id]) => r.losses[id] > 0).map(([id, label]) => ({ label, value: r.losses[id] }))} />
          </section>
        )}
        {r.total.win > 0 && (
          <section>
            <h2>Come vinci</h2>
            <Bars rows={ENDINGS.filter(([id]) => r.wins[id] > 0).map(([id, label]) => ({ label, value: r.wins[id] }))} />
          </section>
        )}
        {r.hours.filter((h) => h.n >= 3).length > 1 && (
          <section>
            <h2>Momento della giornata</h2>
            <ul class="bars">{r.hours.filter((h) => h.n >= 3).map((h) => <Row key={h.label} name={h.label} t={h} />)}</ul>
          </section>
        )}
      </div>
      <p class="quiet">Calcolato su {games(r.total.n)}. Con poche partite i numeri cambiano molto da un giorno all'altro.</p>
      {error && <p class="error" role="alert">{error}</p>}
      {lib.pending.length > 0 && <button class="secondary" disabled={busy} onClick={more}>{busy ? 'Scarico…' : 'Aggiungi partite più vecchie'}</button>}
    </div>
  )
}
