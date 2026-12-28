import { useEffect, useRef, useState } from 'preact/hooks'
import type { Color } from '../lib/chesscom'
import { playLine, sanIt } from '../lib/comment'
import { Engine } from '../lib/engine'
import { THEMES, type Puzzle } from '../lib/puzzles'
import { goodEnough } from '../lib/retry'
import { groupInfo, groupOf, type Exercise } from '../lib/training'
import { Board } from './Board'

type Status = 'intro' | 'play' | 'check' | 'wrong' | 'reply' | 'solved' | 'shown'

export type Task = Partial<Omit<Exercise, 'puzzle'>> & { puzzle: Puzzle }

interface Props {
  task: Task
  /** Spiegazione mostrata prima della soluzione, per gli esercizi generali. */
  prompt?: string
  /** Chiamato una volta sola, al primo esito. */
  report: (won: boolean, helped: boolean) => void
  next: () => void
  nextLabel?: string
  footer?: (ended: boolean, helped: boolean) => string
}

const played = (task: Task) => task.mistake?.played ?? ''

function intro({ kind, mistake, recreated }: Task): string {
  if (kind === 'punish') return `Cambia lato: sei l'avversario. In partita contro ${mistake!.versus} hai appena giocato ${mistake!.played}. Come si punisce?`
  if (kind === 'correct') {
    return recreated
      ? 'Un tuo errore, ricreato in una posizione trasformata. Trova la mossa giusta.'
      : `Qui, contro ${mistake!.versus}, hai giocato ${mistake!.played}. Trova di meglio.`
  }
  return 'Una posizione che allena un tuo punto debole. Trova la mossa migliore.'
}

/** Che cosa era successo in partita, da mostrare a esercizio finito. */
function story(task: Task): string {
  const { mistake, kind } = task
  if (!mistake) return ''
  const name = groupInfo(groupOf(mistake)).name
  const what = mistake.role === 'allowed' ? `ha concesso una tattica all'avversario (${name.toLowerCase()})`
    : mistake.role === 'missed' ? `ha lasciato sfuggire un'occasione (${name.toLowerCase()})` : 'ha peggiorato la posizione'
  return kind === 'similar' ? `Te lo propongo perché contro ${mistake.versus} ${played(task)} ${what}.` : `In partita contro ${mistake.versus} la tua ${played(task)} ${what}.`
}

export function Solver({ task, prompt, report, next, nextLabel = 'Prossimo esercizio', footer }: Props) {
  const { puzzle, mistake, kind } = task
  // Nelle posizioni delle proprie partite vale ogni mossa buona quasi quanto la migliore.
  const own = kind === 'correct' || kind === 'punish'
  const line = useRef(playLine(puzzle.fen, puzzle.last ? [puzzle.last, ...puzzle.solution] : puzzle.solution)).current
  const first = puzzle.last ? 1 : 0
  const [at, setAt] = useState(0) // mosse di `line` già giocate
  const [status, setStatus] = useState<Status>(first ? 'intro' : 'play')
  const [trial, setTrial] = useState<{ fen: string; uci: string } | null>(null)
  const [failed, setFailed] = useState(false)
  const [hint, setHint] = useState(false)
  const [usedHint, setUsedHint] = useState(false)
  const [resets, setResets] = useState(0)
  const engine = useRef<Engine | null>(null)
  const alive = useRef(true)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const later = (ms: number, f: () => void) => { clearTimeout(timer.current); timer.current = setTimeout(f, ms) }
  useEffect(() => {
    if (first) later(kind === 'punish' ? 1100 : 600, () => { setAt(1); setStatus('play') })
    return () => {
      alive.current = false
      clearTimeout(timer.current)
      engine.current?.dispose()
    }
  }, [])

  const me: Color = line[first].color === 'w' ? 'white' : 'black'
  const fen = trial?.fen ?? (at ? line[at - 1].after : puzzle.fen)
  const last = trial?.uci ?? (at ? line[at - 1].lan : task.recreated ? undefined : mistake && own ? mistake.last : undefined)

  const advance = (to: number) => {
    setAt(to)
    if (to >= line.length) {
      setStatus('solved')
      if (!failed) report(true, usedHint)
      return
    }
    setStatus('reply')
    later(600, () => { setAt(to + 1); setStatus('play') })
  }
  const fail = () => {
    if (!failed) report(false, usedHint)
    setFailed(true)
  }
  const move = async (uci: string) => {
    setHint(false)
    const done = playLine(fen, [uci])[0]
    if (!done) return
    // Un matto diverso da quello previsto vale comunque.
    if (uci === line[at].lan || (done.san.endsWith('#') && at === line.length - 1)) {
      if (uci !== line[at].lan) line[at] = done
      return advance(at + 1)
    }
    if (own && !(kind === 'correct' && !task.recreated && sanIt(done.san) === mistake?.played)) {
      setTrial({ fen: done.after, uci })
      setStatus('check')
      engine.current ??= new Engine()
      const good = await goodEnough(engine.current, line[at].before, uci).catch(() => false)
      if (!alive.current) return
      if (good) {
        line[at] = done
        setTrial(null)
        return advance(at + 1)
      }
    }
    fail()
    setTrial({ fen: done.after, uci })
    setStatus('wrong')
    later(900, () => { setTrial(null); setResets((r) => r + 1); setStatus('play') })
  }
  const reveal = () => {
    fail()
    setStatus('shown')
    const play = (n: number) => {
      setAt(n)
      if (n < line.length) later(900, () => play(n + 1))
    }
    play(at + 1)
  }

  const ended = status === 'solved' || status === 'shown'
  const names = THEMES.filter((t) => puzzle.themes.includes(t.id))
  const heading = status === 'solved' ? (failed ? 'Trovata' : 'Risolto') : status === 'shown' ? 'Ecco la soluzione' : status === 'check' ? 'Controllo la mossa…' : status === 'wrong' ? 'Non è questa' : status === 'reply' ? 'Giusto, continua' : `Muove il ${me === 'white' ? 'Bianco' : 'Nero'}`
  // Se la mossa trovata è un'altra buona mossa, il seguito previsto non vale più.
  const full = task.line && task.line[0] === line[first].lan ? playLine(line[first].before, task.line) : line.slice(first)

  return (
    <div class="desk">
      <div class="table">
        <Board fen={fen} orientation={me} last={last} reset={resets} label={heading}
          tint={status === 'wrong' ? 'wrong' : status === 'solved' || status === 'reply' ? 'right' : undefined}
          hint={hint ? line[at]?.from : undefined} onMove={status === 'play' ? move : undefined} />
      </div>
      <div class="notes">
        <section class={`comment ${status === 'solved' ? 'v-best' : status === 'wrong' ? 'v-blunder' : ''}`} aria-live="polite">
          <h2>{heading}</h2>
          {status === 'wrong' ? <p>Cerca scacchi, catture e minacce prima di scegliere.</p>
            : ended ? (
              <>
                <p class="variation-text">{full.map((m) => sanIt(m.san)).join(' ')}</p>
                {names.map((t) => <p key={t.id}><strong>{t.name}.</strong> {t.about}</p>)}
                {mistake && <p>{story(task)} <a href={`#/partita/${mistake.gameId}`}>Rivedi la partita</a></p>}
              </>
            ) : <p>{prompt ?? intro(task)}</p>}
        </section>
        <div class="actions">
          {ended ? <button class="primary" onClick={next}>{nextLabel}</button> : null}
          {ended && kind === 'correct' && <a class="secondary" href={`#/rigioca/${mistake!.id}`}>Rigioca da qui</a>}
          {!ended && (
            <>
              <button class="secondary" disabled={status !== 'play' || hint} onClick={() => { setHint(true); setUsedHint(true) }}>Suggerimento</button>
              <button class="secondary" disabled={status !== 'play'} onClick={reveal}>Mostra la soluzione</button>
            </>
          )}
        </div>
        {footer && <p class="quiet">{footer(ended, usedHint && !failed)}</p>}
      </div>
    </div>
  )
}
