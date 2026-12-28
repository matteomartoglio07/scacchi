import { Chess } from 'chess.js'
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Color, Game, Outcome } from '../lib/chesscom'
import { explain, playLine, sanIt, uciMove } from '../lib/comment'
import { Engine, type Evaluation } from '../lib/engine'
import { classify, winPercent } from '../lib/judge'
import { countDay } from '../lib/puzzles'
import { ENOUGH, goalOf, outcomeAt, reached, type Goal, type Replays } from '../lib/replay'
import { chooseMove } from '../lib/sparring'
import { loadLibrary, loadMistakes, loadProgress, loadReplays, saveProgress, saveReplay, type Profile } from '../lib/store'
import type { Mistake } from '../lib/training'
import { Board } from './Board'
import { Icon } from './icons'

const NODES = 200_000
/** Da qui in su una mossa merita un avviso. */
const WARN = 15
const GAP = 300
const LEVELS: [number, string][] = [[-GAP, 'Più facile'], [0, 'Al mio livello'], [GAP, 'Più difficile']]
const other = (c: Color): Color => (c === 'white' ? 'black' : 'white')
const ENDED: Record<Outcome, string> = { win: 'hai vinto', draw: 'è finita patta', loss: 'hai perso' }

interface Data { mistakes: Mistake[]; replays: Replays; games: Game[] }
function useData(profile: Profile) {
  const [data, setData] = useState<Data>()
  useEffect(() => {
    Promise.all([loadMistakes(), loadReplays(), profile.chesscom ? loadLibrary(profile.chesscom) : undefined])
      .then(([mistakes, replays, lib]) => setData({ mistakes: [...mistakes].reverse(), replays, games: lib?.games ?? [] }))
  }, [])
  return data
}

/** Prima le posizioni mai recuperate, dalla più recente. */
const nextOf = ({ mistakes, replays }: Data, not?: string) =>
  mistakes.find((m) => !replays[m.id] && m.id !== not) ?? mistakes.find((m) => !replays[m.id]?.won && m.id !== not)

export function ReplayList({ profile }: { profile: Profile }) {
  const data = useData(profile)
  if (!data) return null
  const next = nextOf(data)
  return (
    <>
      <header class="page-head">
        <a class="back" href="#/tattiche"><Icon name="back" />Tattiche</a>
        <h1>Rigioca i tuoi errori</h1>
      </header>
      {data.mistakes.length === 0 ? <p>Qui arrivano le posizioni in cui hai sbagliato. Rivedi una partita, oppure aspetta che l'app esamini le ultime.</p> : (
        <>
          <p>Riparti dalla posizione in cui hai sbagliato e gioca fino in fondo contro il computer, che gioca più o meno al tuo livello.</p>
          {next && <a class="primary" href={`#/rigioca/${next.id}`}>Comincia</a>}
          <ul class="list">
            {data.mistakes.slice(0, 30).map((m) => {
              const r = data.replays[m.id]
              return (
                <li key={m.id}><a class="story" href={`#/rigioca/${m.id}`}>
                  <span><strong>{m.played}</strong> contro {m.versus}</span>
                  <span class={r?.won ? 'good-sign' : 'state'}>{r?.won ? 'Recuperata' : r ? 'Da riprovare' : 'Da giocare'}</span>
                </a></li>
              )
            })}
          </ul>
        </>
      )}
    </>
  )
}

export function Replay({ id, profile }: { id: string; profile: Profile }) {
  const data = useData(profile)
  const [round, setRound] = useState(0)
  if (!data) return null
  const m = data.mistakes.find((x) => x.id === id)
  const game = m && data.games.find((g) => g.id === m.gameId)
  return (
    <div class="review">
      <header class="page-head">
        <a class="back" href="#/rigioca"><Icon name="back" />Rigioca i tuoi errori</a>
        <h1>{m ? `Contro ${m.versus}, un'altra volta` : 'Posizione non trovata'}</h1>
      </header>
      {m ? <Match key={round} m={m} game={game} rating={game?.[game.userColor].rating ?? profile.startRating} start={profile.startRating}
        again={() => setRound(round + 1)} next={nextOf(data, id)?.id} />
        : <p>Questo errore non è più tra quelli salvati. <a href="#/rigioca">Scegline un altro</a>.</p>}
    </div>
  )
}

type Status = 'play' | 'check' | 'warn' | 'reply' | 'end' | 'broken'

function Match({ m, game, rating, start, again, next }: { m: Mistake; game?: Game; rating: number; start: number; again: () => void; next?: string }) {
  const me: Color = m.fen.split(' ')[1] === 'w' ? 'white' : 'black'
  const chess = useRef(new Chess(m.fen)).current
  const engine = useRef<Engine | null>(null)
  /** Valutazione della posizione in cui tocca all'utente. Il motore fa un lavoro alla volta: va sempre attesa. */
  const base = useRef<Promise<Evaluation> | null>(null)
  const alive = useRef(true)
  const [goal, setGoal] = useState<Goal>()
  const [status, setStatus] = useState<Status>('play')
  const [level, setLevel] = useState(0)
  const [hint, setHint] = useState<string>()
  const [warning, setWarning] = useState({ title: '', text: '' })
  const [undone, setUndone] = useState(0)
  const [hints, setHints] = useState(0)
  const [result, setResult] = useState<{ outcome: Outcome; how: string }>()

  const broken = () => { if (alive.current) setStatus('broken') }
  const assess = () => {
    base.current = engine.current!.evaluate(chess.fen(), NODES)
    base.current.catch(broken)
    return base.current
  }
  useEffect(() => {
    engine.current = new Engine()
    assess().then((e) => { if (alive.current) setGoal(goalOf(e.score, me)) }, () => {})
    return () => { alive.current = false; engine.current?.dispose() }
  }, [])

  const history = chess.history({ verbose: true })
  const own = history.filter((h) => (h.color === 'w') === (me === 'white')).length

  const finish = async (outcome: Outcome, how: string) => {
    const won = reached(goal ?? 'hold', outcome)
    setResult({ outcome, how })
    setStatus('end')
    await saveReplay(m.id, won)
    if (won) saveProgress(countDay(await loadProgress(start)))
  }
  const over = () => {
    if (!chess.isGameOver()) return false
    if (chess.isCheckmate()) finish((chess.turn() === 'w') === (me === 'white') ? 'loss' : 'win', 'Scacco matto.')
    else finish('draw', chess.isStalemate() ? 'Stallo: chi deve muovere non può farlo e non è sotto scacco.' : chess.isThreefoldRepetition() ? 'La stessa posizione si è ripetuta tre volte.' : 'Nessuno può più vincere.')
    return true
  }

  const reply = async () => {
    setStatus('reply')
    try {
      const [list] = await Promise.all([engine.current!.candidates(chess.fen(), 40, 60_000), new Promise((r) => setTimeout(r, 500))])
      if (!alive.current) return
      const uci = chooseMove(list, other(me), rating + level)!
      chess.move(uciMove(uci))
      if (over()) return
      assess().catch(() => {})
      setStatus('play')
    } catch { broken() }
  }

  const move = async (uci: string) => {
    setHint(undefined)
    const first = own === 0
    const done = chess.move(uciMove(uci))
    if (over()) return
    setStatus('check')
    try {
      const before = await base.current!
      const now = await engine.current!.evaluate(chess.fen(), NODES)
      if (!alive.current) return
      const loss = winPercent(before.score, me) - winPercent(now.score, me)
      const same = first && uci === m.uci
      if (!same && loss < WARN) return reply()
      setWarning({
        title: same ? 'È la stessa mossa della partita' : 'Attenzione a questa mossa',
        text: explain({ move: done, verdict: classify(Math.max(loss, 11)), before: before.score, after: now.score, bestLine: [], replyLine: now.pv }).text,
      })
      setStatus('warn')
    } catch { broken() }
  }
  const undo = () => {
    chess.undo()
    setUndone(undone + 1)
    setStatus('play')
  }
  const help = async () => {
    const at = chess.fen()
    const best = await base.current?.catch(() => undefined)
    if (!alive.current || !best || chess.fen() !== at) return
    setHint(best.pv[0].slice(0, 2))
    setHints(hints + 1)
  }
  const stop = async () => {
    if (own < ENOUGH) return finish('loss', 'Partita interrotta prima della fine.')
    const now = await base.current?.catch(() => undefined)
    if (!alive.current || !now) return
    const outcome = outcomeAt(now.score, me)
    finish(outcome, outcome === 'win' ? 'La posizione è vinta.' : outcome === 'draw' ? 'La posizione è ancora in equilibrio.' : 'La posizione è persa.')
  }

  const last = history.at(-1)
  const won = result && reached(goal ?? 'hold', result.outcome)
  const thinking = status === 'check' || status === 'reply'
  const title = status === 'end' ? (won ? 'Recuperata' : 'Non ancora') : status === 'warn' ? warning.title : status === 'broken' ? 'Il computer si è fermato'
    : status === 'check' ? 'Guardo la tua mossa…' : status === 'reply' ? 'Il computer pensa…' : 'Tocca a te'
  const helps = [undone && (undone === 1 ? 'una mossa ripresa' : `${undone} mosse riprese`), hints && (hints === 1 ? 'un suggerimento' : `${hints} suggerimenti`)].filter(Boolean).join(' e ')

  return (
    <div class="desk">
      <div class="table">
        <Board fen={chess.fen()} orientation={me} last={last?.lan ?? m.last} hint={hint} tint={status === 'warn' ? 'wrong' : undefined}
          reset={undone} label={title} onMove={status === 'play' ? move : undefined} />
      </div>
      <div class="notes">
        <section class={`comment ${status === 'warn' ? 'v-mistake' : won ? 'v-best' : ''}`} aria-live="polite">
          <h2>{title}</h2>
          {status === 'warn' ? <p>{warning.text}</p>
            : status === 'broken' ? <p>Ricarica la pagina per ricominciare da questa posizione.</p>
            : result ? (
              <>
                <p>{result.how} {won ? 'Obiettivo raggiunto' : goal === 'win' ? 'Da qui si poteva vincere' : 'Da qui si poteva resistere'}{helps && `, con ${helps}`}.</p>
                {game && <p>Nella partita vera, dopo {m.played}, {ENDED[game.outcome]}.</p>}
              </>
            ) : own === 0 && status === 'play' ? (
              <p>In partita qui hai giocato {m.played}. {!goal ? 'Guardo la posizione…' : goal === 'win' ? 'Hai un vantaggio netto: portalo fino alla vittoria.' : 'Trova di meglio, poi continua: ti basta non perdere.'}</p>
            ) : <p>{goal === 'win' ? 'Obiettivo: vincere.' : 'Obiettivo: non perdere.'} {last && status === 'play' ? `L'avversario ha giocato ${sanIt(last.san)}.` : ''}</p>}
        </section>
        <div class="actions">
          {status === 'end' ? (
            <>
              {won && next ? <a class="primary" href={`#/rigioca/${next}`}>Un altro errore</a> : <button class="primary" onClick={again}>Riprova da capo</button>}
              {won ? <button class="secondary" onClick={again}>Rigiocala</button> : next && <a class="secondary" href={`#/rigioca/${next}`}>Un altro errore</a>}
              <a class="secondary" href={`#/partita/${m.gameId}`}>Rivedi la partita</a>
            </>
          ) : status === 'warn' ? (
            <>
              <button class="primary" onClick={undo}>Riprendi la mossa</button>
              <button class="secondary" onClick={reply}>Continua così</button>
            </>
          ) : status !== 'broken' && (
            <>
              <button class="secondary" disabled={thinking || !!hint} onClick={help}>Suggerimento</button>
              <button class="secondary" disabled={thinking || own === 0} onClick={stop}>{own < ENOUGH ? 'Abbandona' : 'Fermati qui'}</button>
            </>
          )}
        </div>
        {status !== 'end' && (
          <div class="filters" role="group" aria-label="Forza del computer">
            {LEVELS.map(([d, label]) => <button key={d} aria-pressed={level === d} onClick={() => setLevel(d)}>{label}</button>)}
          </div>
        )}
        {status !== 'end' && <p class="quiet">Il computer gioca all'incirca da {Math.max(100, Math.round((rating + level) / 50) * 50)} punti.</p>}
        {history.length > 0 && <p class="variation-text">{playLine(m.fen, history.map((h) => h.lan)).map((h) => sanIt(h.san)).join(' ')}</p>}
      </div>
    </div>
  )
}
