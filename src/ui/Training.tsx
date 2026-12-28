import { useEffect, useRef, useState } from 'preact/hooks'
import { countDay, loadPuzzles, recordResult, type Progress } from '../lib/puzzles'
import { onScan, pauseScan, type ScanState } from '../lib/scan'
import { loadMistakes, loadProgress, loadScanned, loadTraining, recordTraining, saveProgress, updateMistake, type Profile } from '../lib/store'
import { buildSession, groupInfo, isDue, isMastered, reviewed, weaknesses, type Exercise, type Mistake, type Training as Results, type Weakness } from '../lib/training'
import { Icon } from './icons'
import { Solver } from './Solver'

const times = (n: number) => (n === 1 ? 'una volta' : `${n} volte`)

interface State { mistakes: Mistake[]; weak: Weakness[]; results: Results; scan: ScanState }

/** Errori e punti deboli, ricalcolati ogni volta che una partita è stata esaminata. */
export function useTraining(): State | null {
  const [state, setState] = useState<State | null>(null)
  useEffect(() => {
    let alive = true
    const off = onScan(async (scan) => {
      const [mistakes, scanned, results] = await Promise.all([loadMistakes(), loadScanned(), loadTraining()])
      if (alive) setState({ mistakes, results, scan, weak: weaknesses(mistakes, scanned, results) })
    })
    return () => { alive = false; off() }
  }, [])
  return state
}

function counts(w: Weakness): string {
  if (w.group === 'posizione') return times(w.total).replace(/^u/, 'U')
  return [
    w.allowed && `${times(w.allowed)} contro di te`,
    w.missed && (w.missed === 1 ? 'un’occasione persa' : `${w.missed} occasioni perse`),
  ].filter(Boolean).join(', ').replace(/^u/, 'U')
}
function trend({ trend: t }: Weakness): { text: string; good: boolean } | null {
  if (!t) return null
  const before = Math.round(t.before)
  if (Math.abs(before - t.now) < 2) return null
  return { good: t.now < before, text: `${t.now < before ? 'In calo' : 'In aumento'}: ${t.now} nelle ultime 10 partite, prima circa ${before} ogni 10.` }
}

/** Prima parte della pagina Tattiche: l'allenamento costruito sulle proprie partite. */
export function MadeForYou({ profile }: { profile: Profile }) {
  const data = useTraining()
  if (!data) return null
  const { mistakes, weak, results, scan } = data
  const known = mistakes.filter((m) => m.role)
  const due = known.filter((m) => isDue(m)).length
  const fixed = known.filter(isMastered).length
  const top = weak[0] && groupInfo(weak[0].group)

  return (
    <section class="made" aria-labelledby="made">
      <div class="made-head">
        <h2 id="made">Su misura per te</h2>
        {weak.length ? (
          <>
            <p>{known.length === 1 ? 'Un errore importante trovato' : `${known.length} errori importanti trovati`} nelle tue partite. Il punto su cui lavorare di più: <strong>{top!.name.toLowerCase()}</strong>.</p>
            <a class="primary" href="#/tattiche/allenamento">Comincia l'allenamento</a>
            <p class="quiet">8 esercizi: posizioni tue da correggere, tuoi errori visti dall'avversario e situazioni simili. {due ? `Errori ancora da correggere: ${due}, un po’ alla volta.` : 'Oggi nessun errore da ripassare.'}{fixed > 0 && ` Superati: ${fixed}.`}</p>
          </>
        ) : !profile.chesscom ? (
          <><p>Collega chess.com: cerco gli errori nelle tue partite e li trasformo in esercizi.</p><a class="primary" href="#/profilo">Collega chess.com</a></>
        ) : <p>{scan.total > 0 && scan.done === scan.total ? 'Nelle ultime partite non ho trovato errori importanti. Alla prossima partita ricontrollo.' : 'Sto cercando gli errori nelle tue partite: i primi esercizi arrivano tra poco.'}</p>}
      </div>
      {weak.length > 0 && (
        <ul class="weak">
          {weak.slice(0, 5).map((w) => {
            const t = trend(w)
            const done = results[w.group] ?? []
            return (
              <li key={w.group}>
                <a href={`#/tattiche/debole-${w.group}`}>
                  <strong>{groupInfo(w.group).name}</strong>
                  <span>{counts(w)}</span>
                  {t && <span class={t.good ? 'good-sign' : 'error'}>{t.text}</span>}
                  {done.length > 0 && <small>Esercizi riusciti: {done.filter(Boolean).length} su {done.length}</small>}
                </a>
              </li>
            )
          })}
        </ul>
      )}
      <ScanLine scan={scan} />
    </section>
  )
}

function ScanLine({ scan }: { scan: ScanState }) {
  if (!scan.total) return null
  if (scan.done === scan.total) return <p class="quiet">Ho esaminato le tue ultime {scan.total} partite. Le nuove le controllo da sola mentre l'app è aperta.</p>
  return (
    <div class="scan">
      <label for="scan">{scan.paused ? 'Ricerca in pausa' : 'Cerco errori nelle tue partite'}: {scan.done} di {scan.total}</label>
      <progress id="scan" value={scan.done} max={scan.total} />
      <button class="link" onClick={() => pauseScan(!scan.paused)}>{scan.paused ? 'Riprendi' : 'Metti in pausa'}</button>
    </div>
  )
}

/** Sessione di esercizi personali; con `only` allena un solo punto debole. */
export function Session({ profile, only }: { profile: Profile; only?: string }) {
  const [list, setList] = useState<Exercise[]>()
  const [at, setAt] = useState(0)
  const [results, setResults] = useState<boolean[]>([])
  const [error, setError] = useState(false)
  const progress = useRef<Progress | undefined>(undefined)

  const start = async () => {
    try {
      const [mistakes, scanned, training, puzzles, saved] = await Promise.all([loadMistakes(), loadScanned(), loadTraining(), loadPuzzles(), loadProgress(profile.startRating)])
      progress.current = saved
      setResults([])
      setAt(0)
      setList(buildSession({ mistakes, weak: weaknesses(mistakes, scanned, training), puzzles, progress: saved, only }))
    } catch {
      setError(true)
    }
  }
  useEffect(() => { start() }, [])

  const report = (exercise: Exercise, solved: boolean, helped: boolean) => {
    const won = solved && !helped
    setResults((r) => [...r, won])
    recordTraining(exercise.group, won)
    if (exercise.kind === 'correct') updateMistake(exercise.mistake!.id, (m) => reviewed(m, won))
    const old = progress.current!
    const next = exercise.kind === 'similar' ? recordResult(old, exercise.puzzle, solved) : solved ? countDay(old) : old
    progress.current = helped ? { ...next, rating: old.rating } : next
    saveProgress(progress.current)
  }

  const info = only ? groupInfo(only) : null
  const right = results.filter(Boolean).length
  const exercise = list?.[at]
  return (
    <div class="review">
      <header class="page-head">
        <a class="back" href="#/tattiche"><Icon name="back" />Tattiche</a>
        <h1>{info ? info.name : 'Allenamento su misura'}</h1>
        {info && <p class="quiet">{info.about}</p>}
        {list && list.length > 0 && (
          <ol class="trail" aria-label={`Esercizio ${Math.min(at + 1, list.length)} di ${list.length}`}>
            {list.map((_, i) => <li key={i} class={i < results.length ? (results[i] ? 'won' : 'lost') : i === at ? 'now' : ''} />)}
          </ol>
        )}
      </header>
      {error && <p class="error" role="alert">Gli esercizi non si sono caricati. Controlla la connessione e riapri la pagina.</p>}
      {list?.length === 0 && <><p>Non ho ancora trovato errori di questo tipo nelle tue partite. Intanto allenati con gli esercizi misti.</p><a class="primary" href="#/tattiche/mix">Esercizi misti</a></>}
      {exercise ? (
        <Solver key={`${at}-${exercise.id}`} task={exercise} report={(won, helped) => report(exercise, won, helped)}
          next={() => { setAt(at + 1); scrollTo(0, 0) }} nextLabel={at === list!.length - 1 ? 'Vedi com’è andata' : 'Prossimo esercizio'} />
      ) : list && list.length > 0 && (
        <section class="done">
          <h2>{right} su {list.length} al primo colpo</h2>
          <p>{right === list.length ? 'Tutti giusti. La prossima volta trovi posizioni un po’ più difficili.' : 'Le posizioni delle tue partite che non sono riuscite tornano presto. Quelle riuscite tornano tra qualche giorno, trasformate.'}</p>
          <div class="actions">
            <button class="primary" onClick={() => { setList(undefined); start() }}>Altri esercizi</button>
            <a class="secondary" href="#/tattiche">Torna alle tattiche</a>
          </div>
        </section>
      )}
    </div>
  )
}
