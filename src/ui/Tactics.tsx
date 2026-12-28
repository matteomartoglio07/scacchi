import { useEffect, useRef, useState } from 'preact/hooks'
import { dayKey, loadPuzzles, pickPuzzle, recordResult, THEMES, type Progress, type Puzzle } from '../lib/puzzles'
import { loadProgress, saveProgress, type Profile } from '../lib/store'
import { Icon } from './icons'
import { Solver } from './Solver'
import { MadeForYou } from './Training'

export function Tactics({ profile }: { profile: Profile }) {
  const [progress, setProgress] = useState<Progress>()
  const [puzzles, setPuzzles] = useState<Puzzle[]>([])
  useEffect(() => {
    loadProgress(profile.startRating).then(setProgress)
    loadPuzzles().then(setPuzzles).catch(() => {})
  }, [])
  if (!progress) return null
  const solved = (theme: string) => puzzles.filter((p) => p.themes.includes(theme) && progress.done[p.id]).length
  const today = progress.days[dayKey()] ?? 0

  return (
    <>
      <h1>Tattiche</h1>
      <MadeForYou profile={profile} />
      <div class="paths">
        <a class="path" href="#/rigioca"><strong>Rigioca i tuoi errori</strong><span>Riparti da dove hai sbagliato e finisci la partita contro il computer.</span></a>
        <a class="path" href="#/aperture"><strong>Le tue aperture</strong><span>Ripassa le prime mosse che giochi davvero, partendo da dove esci dalla teoria.</span></a>
      </div>
      <h2>Esercizi generali</h2>
      <dl class="scores">
        <div><dt>Punteggio</dt><dd>{progress.rating}</dd></div>
        <div><dt>Risolti oggi</dt><dd>{today}</dd></div>
        <div><dt>Serie attuale</dt><dd>{progress.streak}</dd></div>
      </dl>
      <a class="path" href="#/tattiche/mix"><strong>Esercizi misti</strong><span>Tutti i temi, al tuo livello. Come in partita, il tema non è indicato.</span></a>
      <ul class="themes">
        {THEMES.map((t) => (
          <li key={t.id}><a href={`#/tattiche/${t.id}`}><strong>{t.name}</strong><span>{t.about}</span>{solved(t.id) > 0 && <small>{solved(t.id)} risolti</small>}</a></li>
        ))}
      </ul>
    </>
  )
}

export function Puzzles({ theme, profile }: { theme: string; profile: Profile }) {
  const [progress, setProgress] = useState<Progress>()
  const [puzzle, setPuzzle] = useState<Puzzle>()
  const [error, setError] = useState(false)
  const latest = useRef<Progress | undefined>(undefined)
  latest.current = progress

  const next = async () => {
    try {
      const current = latest.current ?? (await loadProgress(profile.startRating))
      setPuzzle(pickPuzzle(await loadPuzzles(), theme, current))
      setProgress(current)
    } catch {
      setError(true)
    }
  }
  useEffect(() => { next() }, [])

  const report = (won: boolean, helped: boolean) => {
    if (!puzzle || !latest.current) return
    const result = recordResult(latest.current, puzzle, won)
    const saved = helped ? { ...result, rating: latest.current.rating } : result
    saveProgress(saved)
    setProgress(saved)
  }

  const info = THEMES.find((t) => t.id === theme)
  return (
    <div class="review">
      <header class="page-head">
        <a class="back" href="#/tattiche"><Icon name="back" />Tattiche</a>
        <h1>{info?.name ?? 'Esercizi misti'}</h1>
        {info && <p class="quiet">{info.about}</p>}
      </header>
      {error && <p class="error" role="alert">Gli esercizi non si sono caricati. Controlla la connessione e riapri la pagina.</p>}
      {puzzle && progress && (
        <Solver key={puzzle.id} task={{ puzzle }} report={report} next={next}
          prompt={info ? 'Trova la mossa che sfrutta il tema.' : 'Trova la mossa migliore.'}
          footer={(ended, helped) => `Il tuo punteggio: ${progress.rating}.${ended ? ` Difficoltà dell'esercizio: ${puzzle.rating}.` : ''}${helped ? ' Con il suggerimento il punteggio non cambia.' : ''}`} />
      )}
    </div>
  )
}
